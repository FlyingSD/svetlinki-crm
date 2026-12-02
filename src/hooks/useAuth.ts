import { useState, useEffect } from 'react'
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  deleteUser,
  User as FirebaseUser,
} from 'firebase/auth'
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  updateDoc,
} from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { COLLECTIONS } from '@/lib/collections'
import { auth, db, googleProvider, functions } from '@/lib/firebase'
import { User, UserRole } from '@/types'
import { useViewAs } from './useViewAs'
import toast from 'react-hot-toast'
import {
  preloadParentChunks,
  prefetchChildrenData,
  clearChildrenCache,
} from '@/utils/parentPrefetch'

export function useAuth() {
  const [user, setUser] = useState<FirebaseUser | null>(null)
  const [userData, setUserData] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [userDataLoading, setUserDataLoading] = useState(false)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser)

      if (firebaseUser) {
        setUserDataLoading(true)

        try {
          // Fetch user data from Firestore
          const userDocRef = doc(db, 'users', firebaseUser?.uid)
          const userDoc = await getDoc(userDocRef)

          if (userDoc?.exists()) {
            const data = userDoc.data() as User

            // Self-healing: ensure user doc's studentIds matches actual student
            // parentIds, then sync custom claims. This fixes cases where the user
            // doc was created without studentIds or they drifted out of sync.
            if (data.role === 'parent') {
              try {
                let docStudentIds: string[] = (data.studentIds as string[]) || []

                // If user doc has no studentIds, query students by parentIds
                if (docStudentIds.length === 0 && firebaseUser.uid) {
                  const studentsQuery = query(
                    collection(db, COLLECTIONS.STUDENTS),
                    where('parentIds', 'array-contains', firebaseUser.uid)
                  )
                  const studentsSnap = await getDocs(studentsQuery)
                  const foundIds = studentsSnap.docs
                    .filter((d) => !d.data().isDeleted)
                    .map((d) => d.id)

                  if (foundIds.length > 0) {
                    // Fix user doc — add missing studentIds
                    const userDocRef = doc(db, COLLECTIONS.USERS, firebaseUser.uid)
                    await updateDoc(userDocRef, { studentIds: foundIds })
                    docStudentIds = foundIds
                    data.studentIds = foundIds
                  }
                }

                // Check if token claims have studentIds
                const tokenResult = await firebaseUser.getIdTokenResult(true)
                const tokenStudentIds = tokenResult.claims.studentIds as string[] | undefined

                // If user doc has studentIds but token claims don't — force sync
                if (
                  docStudentIds.length > 0 &&
                  (!tokenStudentIds || tokenStudentIds.length === 0)
                ) {
                  const refreshClaims = httpsCallable(functions, 'refreshCustomClaims')
                  await refreshClaims({})
                  await firebaseUser.getIdToken(true)
                }
              } catch {
                // Claims sync failed (e.g. offline) — continue with cached token
              }
            }

            setUserData(data)

            // Prefetch parent portal data during auth loading (parallel with logo screen)
            if (data?.role === 'parent' && data?.studentIds?.length) {
              preloadParentChunks()
              void prefetchChildrenData(firebaseUser.uid) // Fire and forget - don't block auth
            }
          } else {
            // Create user document if it doesn't exist
            // New users get 'parent' role by default (admin must promote manually)
            const newUser = {
              id: firebaseUser?.uid,
              email: firebaseUser?.email!,
              name: firebaseUser?.displayName || firebaseUser?.email!.split('@')[0],
              role: 'parent', // Default role for new users (safest option)
              createdAt: serverTimestamp(),
              lastLogin: serverTimestamp(),
            }
            await setDoc(userDocRef, newUser)
            setUserData(newUser as User)
          }
        } catch (error) {
          console.error('Error loading user data:', error)
          // Sign out on permission error to avoid stuck loading state
          toast.error('Грешка при зареждане на потребителски данни. Моля, влезте отново.')
          await firebaseSignOut(auth)
          setUserData(null)
        }

        setUserDataLoading(false)
        // Only set loading=false AFTER userData is loaded
        // This prevents hooks from re-subscribing when userData changes from null to actual data
        setLoading(false)
      } else {
        setUserData(null)
        // For logged-out users, set loading=false immediately
        setLoading(false)
      }
    })

    return () => unsubscribe()
  }, [])

  const signInWithEmail = async (email: string, password: string) => {
    try {
      setLoading(true)
      const result = await signInWithEmailAndPassword(auth, email, password)

      // Update last login
      const userDocRef = doc(db, 'users', result?.user.uid)
      await setDoc(userDocRef, { lastLogin: serverTimestamp() }, { merge: true })

      toast?.success('Влизането беше успешно!')
      return result?.user
    } catch (error: unknown) {
      console.error('Sign in error:', error)

      // User-friendly error messages (unified to prevent user enumeration)
      const err = error as { code?: string; message?: string }
      if (
        err.code === 'auth/user-not-found' ||
        err.code === 'auth/wrong-password' ||
        err.code === 'auth/invalid-credential'
      ) {
        toast?.error('Невалиден имейл или парола')
      } else if (err.code === 'auth/invalid-email') {
        toast?.error('Невалиден имейл адрес')
      } else if (err.code === 'auth/too-many-requests') {
        toast?.error('Твърде много опити. Опитайте по-късно')
      } else {
        toast?.error('Грешка при влизане. Моля, опитайте отново.')
      }

      throw error
    } finally {
      setLoading(false)
    }
  }

  const signInWithGoogle = async () => {
    try {
      setLoading(true)
      const result = await signInWithPopup(auth, googleProvider)

      // Check if user document exists, if not create it
      const userDocRef = doc(db, 'users', result?.user.uid)
      const userDoc = await getDoc(userDocRef)

      if (!userDoc?.exists()) {
        // 🔧 FIX: Build user object WITHOUT undefined fields
        const newUser = {
          id: result?.user.uid,
          email: result?.user.email!,
          name: result?.user?.displayName || result?.user?.email!.split('@')[0],
          role: 'parent' as const, // Default role for Google sign-in (parents register via Google)
          createdAt: serverTimestamp(),
          lastLogin: serverTimestamp(),
          studentIds: [], // Initialize empty studentIds for parents
        }
        await setDoc(userDocRef, newUser)
      } else {
        // Update last login
        await setDoc(userDocRef, { lastLogin: serverTimestamp() }, { merge: true })
      }

      toast?.success('Влизането с Google беше успешно!')
      return result?.user
    } catch (error: unknown) {
      console.error('Google sign in error:', error)

      const err = error as { code?: string; message?: string }
      if (err.code === 'auth/popup-closed-by-user') {
        toast?.error('Влизането беше отменено')
      } else if (err.code === 'auth/popup-blocked') {
        toast?.error('Popup прозорецът беше блокиран от браузъра')
      } else {
        toast?.error('Грешка при влизане с Google. Моля, опитайте отново.')
      }

      throw error
    } finally {
      setLoading(false)
    }
  }

  const signUp = async (
    email: string,
    password: string,
    name: string,
    role: UserRole = 'parent',
    additionalData?: Partial<User>
  ) => {
    try {
      setLoading(true)
      const result = await createUserWithEmailAndPassword(auth, email, password)

      // 🔧 FIX: Build user object WITHOUT undefined fields
      const baseUser: Record<string, any> = {
        id: result?.user.uid,
        email: email,
        name: name,
        role: role,
        createdAt: serverTimestamp(),
        lastLogin: serverTimestamp(),
      }

      // Add studentIds for parents
      if (role === 'parent') {
        baseUser.studentIds = []
      }

      // 🔧 FIX: Only add additionalData fields if they have valid values (not undefined)
      const cleanAdditionalData: Record<string, any> = {}
      if (additionalData) {
        Object.keys(additionalData).forEach((key) => {
          const value = additionalData[key as keyof User]
          if (value !== undefined) {
            cleanAdditionalData[key] = value
          }
        })
      }

      const newUser = {
        ...baseUser,
        ...cleanAdditionalData,
      }

      const userDocRef = doc(db, 'users', result?.user.uid)
      await setDoc(userDocRef, newUser)

      toast?.success('Регистрацията беше успешна!')
      return result?.user
    } catch (error: unknown) {
      console.error('Sign up error:', error)

      const err = error as { code?: string; message?: string }
      if (err.code === 'auth/email-already-in-use') {
        toast?.error('Имейлът вече е използван')
      } else if (err.code === 'auth/weak-password') {
        toast?.error('Паролата трябва да е поне 6 символа')
      } else if (err.code === 'auth/invalid-email') {
        toast?.error('Невалиден имейл адрес')
      } else {
        toast?.error('Грешка при регистрация. Моля, опитайте отново.')
      }

      throw error
    } finally {
      setLoading(false)
    }
  }

  const resetPassword = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email)
      toast?.success('Имейл за възстановяване на парола беше изпратен')
    } catch (error: unknown) {
      console.error('Password reset error:', error)

      const err = error as { code?: string; message?: string }
      if (err.code === 'auth/user-not-found') {
        toast?.error('Потребителят не е намерен')
      } else if (err.code === 'auth/invalid-email') {
        toast?.error('Невалиден имейл адрес')
      } else {
        toast?.error('Грешка при изпращане на имейл. Моля, опитайте отново.')
      }

      throw error
    }
  }

  const changePassword = async (currentPassword: string, newPassword: string) => {
    try {
      if (!user) {
        throw new Error('Не сте влезли в системата')
      }

      // Reauthenticate first
      const credential = EmailAuthProvider.credential(user.email!, currentPassword)
      await reauthenticateWithCredential(user, credential)

      // Update password
      await updatePassword(user, newPassword)
      toast?.success('Паролата беше сменена успешно!')
    } catch (error: unknown) {
      console.error('Change password error:', error)

      const err = error as { code?: string; message?: string }
      if (err.code === 'auth/wrong-password') {
        toast?.error('Грешна текуща парола')
      } else if (err.code === 'auth/weak-password') {
        toast?.error('Новата парола трябва да е поне 6 символа')
      } else if (err.code === 'auth/requires-recent-login') {
        toast?.error('Моля, излезте и влезте отново преди смяна на паролата')
      } else {
        toast?.error('Грешка при смяна на парола. Моля, опитайте отново.')
      }

      throw error
    }
  }

  const deleteAccount = async (password: string) => {
    try {
      if (!user) {
        throw new Error('Не сте влезли в системата')
      }

      // Reauthenticate first
      const credential = EmailAuthProvider.credential(user.email!, password)
      await reauthenticateWithCredential(user, credential)

      // Get user data before deleting (to get parentId)
      const userDocRef = doc(db, 'users', user.uid)
      const userDocSnap = await getDoc(userDocRef)
      const userDataToDelete = userDocSnap.exists() ? userDocSnap.data() : null

      // If user has parentId, clear userId and hasAccount from parents document
      // This allows the parent to re-register if needed
      if (userDataToDelete?.parentId) {
        const parentDocRef = doc(db, 'parents', userDataToDelete.parentId)
        await setDoc(
          parentDocRef,
          {
            userId: null,
            hasAccount: false,
          },
          { merge: true }
        )
      }

      // Delete user document from Firestore
      await deleteDoc(userDocRef)

      // Delete Firebase Auth user
      await deleteUser(user)

      toast?.success('Акаунтът беше изтрит успешно')
    } catch (error: unknown) {
      console.error('Delete account error:', error)

      const err = error as { code?: string; message?: string }
      if (err.code === 'auth/wrong-password') {
        toast?.error('Грешна парола')
      } else if (err.code === 'auth/requires-recent-login') {
        toast?.error('Моля, излезте и влезте отново преди изтриване на акаунта')
      } else {
        toast?.error('Грешка при изтриване на акаунт. Моля, опитайте отново.')
      }

      throw error
    }
  }

  const signOut = async () => {
    try {
      // Clear parent portal cache before logout
      clearChildrenCache()
      await firebaseSignOut(auth)
      toast?.success('Излязохте успешно')
    } catch (error: unknown) {
      console.error('Sign out error:', error)
      toast?.error('Грешка при излизане')
      throw error
    }
  }

  const updateUserProfile = async (data: { name?: string; phone?: string }) => {
    try {
      if (!user) {
        throw new Error('Не сте влезли в системата')
      }

      // Update users collection
      // Note: Legacy parents in 'parents' collection are managed separately by admin
      // Portal parents are stored in 'users' collection and synced via useParents hook
      const userDocRef = doc(db, 'users', user.uid)
      await setDoc(
        userDocRef,
        {
          ...data,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )

      // Update local state
      if (userData) {
        setUserData({
          ...userData,
          ...data,
        })
      }

      toast?.success('Профилът беше обновен успешно!')
    } catch (error: unknown) {
      console.error('Update profile error:', error)
      toast?.error('Грешка при обновяване на профила')
      throw error
    }
  }

  // Get "View As" functionality for role simulation
  const { getEffectiveRole } = useViewAs()

  // Helper functions for role checking
  // IMPORTANT: Uses effective role to support "View As" feature
  const effectiveRole = userData?.role ? getEffectiveRole(userData.role) : null
  const isAdmin = effectiveRole === 'admin'
  const isTeacher = effectiveRole === 'teacher' // Teacher ONLY (not admin viewing as teacher)
  const isTeacherOrAbove = effectiveRole === 'teacher' || effectiveRole === 'admin'
  const isParent = effectiveRole === 'parent'

  return {
    user,
    userData,
    loading,
    userDataLoading, // 🚀 PERF: For components that need to know if user data is still loading
    signInWithEmail,
    signInWithGoogle,
    signUp,
    signOut,
    resetPassword,
    changePassword,
    deleteAccount,
    updateUserProfile,
    isAdmin,
    isTeacher,
    isTeacherOrAbove, // NEW: Use this for teacher OR admin access
    isParent,
  }
}
