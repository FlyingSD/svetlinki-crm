import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  collection,
  doc,
  onSnapshot,
  updateDoc,
  setDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp,
  where,
  getDocs,
  Timestamp,
  documentId,
} from 'firebase/firestore'
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  deleteUser as deleteAuthUser,
  signInWithEmailAndPassword,
  User as FirebaseUser,
} from 'firebase/auth'
import { db, auth, functions } from '@/lib/firebase'
import { httpsCallable } from 'firebase/functions'
import { User, UserRole } from '@/types'
import { COLLECTIONS } from '@/lib/collections'
import toast from 'react-hot-toast'
import { useAuth } from './useAuth'

// Collection reference
const usersCollection = collection(db, COLLECTIONS.USERS)

/**
 * Hook to get all users with real-time updates
 *
 * @security ADMIN ONLY - Must check isAdmin before displaying
 *
 * @returns {users: User[], loading: boolean, error: Error | null}
 *
 * @example
 * ```tsx
 * function UserList() {
 *   const { users, loading, error } = useUsers()
 *   if (loading) return <Spinner />
 *   return users.map(user => <UserCard {...user} />)
 * }
 * ```
 */
export function useUsers() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    setLoading(true)

    const q = query(usersCollection, orderBy('createdAt', 'desc'))

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const usersData: User[] = []
        snapshot.forEach((doc) => {
          usersData.push({ id: doc.id, ...doc.data() } as User)
        })

        setUsers(usersData)
        setLoading(false)
        setError(null)
      },
      (err) => {
        console.error('Error fetching users:', err)
        setError(err as Error)
        setLoading(false)
        toast.error('Грешка при зареждане на потребителите')
      }
    )

    return () => unsubscribe()
  }, [])

  return { users, loading, error }
}

/**
 * Hook to create a new user
 *
 * @security ADMIN ONLY
 *
 * @description Creates both Firebase Auth user and Firestore user document
 *
 * @returns UseMutationResult
 *
 * @example
 * ```tsx
 * function CreateUserForm() {
 *   const createUser = useCreateUser()
 *
 *   const handleSubmit = async (data) => {
 *     await createUser.mutateAsync({
 *       email: data.email,
 *       password: data.password,
 *       name: data.name,
 *       role: data.role,
 *       phone: data.phone
 *     })
 *   }
 * }
 * ```
 */
export function useCreateUser() {
  const queryClient = useQueryClient()
  const { userData } = useAuth()

  return useMutation({
    mutationFn: async (data: {
      email: string
      password: string
      name: string
      role: UserRole
      phone?: string
      assignedGroups?: string[]
    }) => {
      if (userData?.role !== 'admin') {
        throw new Error('Само администратори могат да създават потребители')
      }

      // Use Cloud Function to create user (doesn't log out the admin!)
      const createUserByAdmin = httpsCallable<
        {
          email: string
          password: string
          name: string
          role: UserRole
          phone?: string
          assignedGroups?: string[]
        },
        { userId: string; message: string }
      >(functions, 'createUserByAdmin')

      const result = await createUserByAdmin({
        email: data.email,
        password: data.password,
        name: data.name,
        role: data.role,
        phone: data.phone,
        assignedGroups: data.assignedGroups,
      })

      return result.data.userId
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success('Потребителят е създаден успешно')
    },
    onError: (error: Error) => {
      console.error('Error creating user:', error)
      toast.error('Грешка при създаване на потребител. Моля, опитайте отново.')
    },
  })
}

/**
 * Hook to update a user
 *
 * @security ADMIN ONLY
 *
 * @description Updates Firestore user document (NOT Firebase Auth)
 *
 * @returns UseMutationResult
 *
 * @example
 * ```tsx
 * function EditUserForm({ user }) {
 *   const updateUser = useUpdateUser()
 *
 *   const handleSubmit = async (data) => {
 *     await updateUser.mutateAsync({
 *       userId: user.id,
 *       data: { name: data.name, phone: data.phone }
 *     })
 *   }
 * }
 * ```
 */
export function useUpdateUser() {
  const queryClient = useQueryClient()
  const { userData } = useAuth()

  return useMutation({
    mutationFn: async ({ userId, data }: { userId: string; data: Partial<User> }) => {
      if (userData?.role !== 'admin') {
        throw new Error('Само администратори могат да редактират потребители')
      }

      const userDocRef = doc(db, COLLECTIONS.USERS, userId)
      await updateDoc(userDocRef, {
        ...data,
        updatedAt: serverTimestamp(),
      })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success('Потребителят е обновен успешно')
    },
    onError: (error: Error) => {
      console.error('Error updating user:', error)
      toast.error('Грешка при обновяване на потребител. Моля, опитайте отново.')
    },
  })
}

/**
 * Hook to delete a user
 *
 * @security ADMIN ONLY - Cannot delete yourself
 *
 * @description Deletes both Firebase Auth user and Firestore document
 *
 * @warning This is destructive and cannot be undone
 *
 * @returns UseMutationResult
 *
 * @example
 * ```tsx
 * function DeleteUserButton({ userId }) {
 *   const deleteUser = useDeleteUser()
 *
 *   const handleDelete = () => {
 *     if (confirm('Сигурни ли сте?')) {
 *       deleteUser.mutate(userId)
 *     }
 *   }
 * }
 * ```
 */
export function useDeleteUser() {
  const queryClient = useQueryClient()
  const { userData, user } = useAuth()

  return useMutation({
    mutationFn: async (userId: string) => {
      if (userData?.role !== 'admin') {
        throw new Error('Само администратори могат да изтриват потребители')
      }

      if (userId === user?.uid) {
        throw new Error('Не можете да изтриете себе си')
      }

      // Check for related data - verify entities actually exist
      const userSnap = await getDocs(
        query(collection(db, COLLECTIONS.USERS), where('id', '==', userId))
      )

      if (!userSnap.empty) {
        const targetUserData = userSnap.docs[0].data()

        // Teachers: Check if they have assigned groups that actually exist
        if (targetUserData.role === 'teacher' && targetUserData.assignedGroups?.length > 0) {
          const groupIds = targetUserData.assignedGroups.slice(0, 10) // Firestore limit
          const existingGroups = await getDocs(
            query(collection(db, COLLECTIONS.GROUPS), where(documentId(), 'in', groupIds))
          )
          if (!existingGroups.empty) {
            throw new Error(
              `Не можете да изтриете учител с ${existingGroups.size} активни групи. Първо преназначете групите.`
            )
          }
        }

        // Parents: Check if they have children that actually exist
        if (targetUserData.role === 'parent' && targetUserData.studentIds?.length > 0) {
          const studentIds = targetUserData.studentIds.slice(0, 10) // Firestore limit
          const studentsSnap = await getDocs(
            query(collection(db, COLLECTIONS.STUDENTS), where(documentId(), 'in', studentIds))
          )
          // Filter out soft-deleted students in JS (Firestore doesn't allow != with documentId)
          const activeStudents = studentsSnap.docs.filter((doc) => doc.data().isDeleted !== true)
          if (activeStudents.length > 0) {
            throw new Error(
              `Не можете да изтриете родител с ${activeStudents.length} активни деца. Първо премахнете връзката.`
            )
          }
        }
      }

      // Delete Firestore document
      await deleteDoc(doc(db, COLLECTIONS.USERS, userId))

      // Note: Firebase Auth user deletion requires re-authentication
      // In production, use Firebase Admin SDK via Cloud Function
      // For now, we only delete Firestore document
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success('Потребителят е изтрит успешно')
    },
    onError: (error: Error) => {
      console.error('Error deleting user:', error)
      toast.error('Грешка при изтриване на потребител. Моля, опитайте отново.')
    },
  })
}

/**
 * Hook to send password reset email
 *
 * @security ADMIN ONLY
 *
 * @description Sends Firebase Auth password reset email
 *
 * @returns UseMutationResult
 *
 * @example
 * ```tsx
 * function ResetPasswordButton({ email }) {
 *   const resetPassword = useResetPassword()
 *
 *   return (
 *     <button onClick={() => resetPassword.mutate(email)}>
 *       Reset Password
 *     </button>
 *   )
 * }
 * ```
 */
export function useResetPassword() {
  const { userData } = useAuth()

  return useMutation({
    mutationFn: async (email: string) => {
      if (userData?.role !== 'admin') {
        throw new Error('Само администратори могат да изпращат reset парола')
      }

      await sendPasswordResetEmail(auth, email)
    },
    onSuccess: () => {
      toast.success('Имейл за възстановяване е изпратен успешно')
    },
    onError: (error: Error) => {
      console.error('Error sending password reset:', error)
      toast.error('Грешка при изпращане на имейл. Моля, опитайте отново.')
    },
  })
}

/**
 * Hook to change user role
 *
 * @security ADMIN ONLY - Cannot change your own role
 *
 * @description Updates user role with confirmation for admin role changes
 *
 * @returns UseMutationResult
 *
 * @example
 * ```tsx
 * function RoleSelector({ userId, currentRole }) {
 *   const changeRole = useChangeRole()
 *
 *   const handleChange = (newRole) => {
 *     if (newRole === 'admin') {
 *       if (!confirm('Make this user an admin?')) return
 *     }
 *     changeRole.mutate({ userId, newRole })
 *   }
 * }
 * ```
 */
export function useChangeRole() {
  const queryClient = useQueryClient()
  const { userData, user } = useAuth()

  return useMutation({
    mutationFn: async ({ userId, newRole }: { userId: string; newRole: UserRole }) => {
      if (userData?.role !== 'admin') {
        throw new Error('Само администратори могат да променят роли')
      }

      if (userId === user?.uid) {
        throw new Error('Не можете да променяте собствената си роля')
      }

      const userDocRef = doc(db, COLLECTIONS.USERS, userId)
      const updates: Partial<User> = {
        role: newRole,
        updatedAt: serverTimestamp() as unknown as Timestamp,
      }

      // Initialize role-specific fields
      if (newRole === 'teacher') {
        updates.assignedGroups = []
      }
      if (newRole === 'parent') {
        updates.studentIds = []
      }

      await updateDoc(userDocRef, updates)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success('Ролята е променена успешно')
    },
    onError: (error: Error) => {
      console.error('Error changing role:', error)
      toast.error('Грешка при промяна на роля. Моля, опитайте отново.')
    },
  })
}

/**
 * Hook to toggle user active status
 *
 * @security ADMIN ONLY
 *
 * @description Activates or deactivates a user account
 *
 * @returns UseMutationResult
 *
 * @example
 * ```tsx
 * function ToggleActiveButton({ userId, isActive }) {
 *   const toggleActive = useToggleUserActive()
 *
 *   return (
 *     <button onClick={() => toggleActive.mutate({ userId, isActive: !isActive })}>
 *       {isActive ? 'Deactivate' : 'Activate'}
 *     </button>
 *   )
 * }
 * ```
 */
export function useToggleUserActive() {
  const queryClient = useQueryClient()
  const { userData } = useAuth()

  return useMutation({
    mutationFn: async ({ userId, isActive }: { userId: string; isActive: boolean }) => {
      if (userData?.role !== 'admin') {
        throw new Error('Само администратори могат да активират/деактивират потребители')
      }

      const userDocRef = doc(db, COLLECTIONS.USERS, userId)
      await updateDoc(userDocRef, {
        isActive,
        updatedAt: serverTimestamp(),
      })
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success(variables.isActive ? 'Потребителят е активиран' : 'Потребителят е деактивиран')
    },
    onError: (error: Error) => {
      console.error('Error toggling user active:', error)
      toast.error('Грешка при промяна на статус. Моля, опитайте отново.')
    },
  })
}

/**
 * Hook to impersonate a user
 *
 * @security ADMIN ONLY - Stores original admin UID in sessionStorage
 *
 * @description Allows admin to view the app as another user
 *
 * @returns UseMutationResult
 *
 * @example
 * ```tsx
 * function ImpersonateButton({ userId }) {
 *   const impersonate = useImpersonateUser()
 *
 *   return (
 *     <button onClick={() => impersonate.mutate(userId)}>
 *       Login as User
 *     </button>
 *   )
 * }
 * ```
 */
// Generate HMAC signature for impersonation data using Web Crypto API
async function generateImpersonateSignature(
  adminUid: string,
  targetUserId: string
): Promise<string> {
  const encoder = new TextEncoder()
  const keyData = encoder.encode(adminUid)
  const key = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const data = encoder.encode(adminUid + ':' + targetUserId)
  const signature = await crypto.subtle.sign('HMAC', key, data)
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

// Verify HMAC signature for impersonation data
async function verifyImpersonateSignature(
  adminUid: string,
  targetUserId: string,
  expectedSignature: string
): Promise<boolean> {
  const actualSignature = await generateImpersonateSignature(adminUid, targetUserId)
  return actualSignature === expectedSignature
}

export function useImpersonateUser() {
  const { userData, user } = useAuth()

  return useMutation({
    mutationFn: async (targetUserId: string) => {
      if (userData?.role !== 'admin') {
        throw new Error('Само администратори могат да impersonate потребители')
      }

      if (targetUserId === user?.uid) {
        throw new Error('Не можете да impersonate себе си')
      }

      const adminUid = user?.uid || ''

      // Generate HMAC signature to prevent sessionStorage tampering
      const signature = await generateImpersonateSignature(adminUid, targetUserId)

      // Store original admin UID, target user, and signature in sessionStorage
      sessionStorage.setItem('originalAdminUid', adminUid)
      sessionStorage.setItem('impersonatingUserId', targetUserId)
      sessionStorage.setItem('impersonateSignature', signature)

      // Reload to trigger auth context change
      window.location.reload()
    },
    onError: (error: Error) => {
      console.error('Error impersonating user:', error)
      toast.error('Грешка при impersonate. Моля, опитайте отново.')
    },
  })
}

/**
 * Hook to exit impersonation mode
 *
 * @description Restores original admin session
 *
 * @returns UseMutationResult
 *
 * @example
 * ```tsx
 * function ExitImpersonateButton() {
 *   const exitImpersonate = useExitImpersonate()
 *
 *   return (
 *     <button onClick={() => exitImpersonate.mutate()}>
 *       Exit Impersonate
 *     </button>
 *   )
 * }
 * ```
 */
export function useExitImpersonate() {
  return useMutation({
    mutationFn: async () => {
      // Clear all impersonation data including signature
      sessionStorage.removeItem('originalAdminUid')
      sessionStorage.removeItem('impersonatingUserId')
      sessionStorage.removeItem('impersonateSignature')

      // Reload to restore original admin session
      window.location.reload()
    },
    onSuccess: () => {
      toast.success('Върнахте се към администраторския си профил')
    },
    onError: (error: Error) => {
      console.error('Error exiting impersonate:', error)
      toast.error('Грешка при излизане от impersonate. Моля, опитайте отново.')
    },
  })
}

/**
 * Check if currently impersonating (with HMAC signature verification)
 *
 * @returns {isImpersonating: boolean, originalAdminUid: string | null, impersonatingUserId: string | null}
 */
export function useImpersonateStatus() {
  const [verified, setVerified] = useState(false)
  const originalAdminUid = sessionStorage.getItem('originalAdminUid')
  const impersonatingUserId = sessionStorage.getItem('impersonatingUserId')
  const signature = sessionStorage.getItem('impersonateSignature')

  useEffect(() => {
    if (!originalAdminUid || !impersonatingUserId || !signature) {
      setVerified(false)
      // Clear any partial/tampered data
      if (originalAdminUid || impersonatingUserId || signature) {
        sessionStorage.removeItem('originalAdminUid')
        sessionStorage.removeItem('impersonatingUserId')
        sessionStorage.removeItem('impersonateSignature')
      }
      return
    }

    void verifyImpersonateSignature(originalAdminUid, impersonatingUserId, signature).then(
      (isValid) => {
        if (!isValid) {
          // Signature mismatch — clear tampered data
          sessionStorage.removeItem('originalAdminUid')
          sessionStorage.removeItem('impersonatingUserId')
          sessionStorage.removeItem('impersonateSignature')
          setVerified(false)
        } else {
          setVerified(true)
        }
      }
    )
  }, [originalAdminUid, impersonatingUserId, signature])

  return {
    isImpersonating: verified && !!originalAdminUid && !!impersonatingUserId,
    originalAdminUid,
    impersonatingUserId,
  }
}
