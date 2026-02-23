/**
 * 📹 Video Access System Hook
 *
 * Single hook for all video-related operations:
 * - Videos CRUD
 * - Video Access Profiles CRUD
 * - Video Settings
 * - Student accessible videos computation
 */

import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type {
  Video,
  VideoFormValues,
  VideoAccessProfile,
  VideoAccessProfileFormValues,
  VideoSettings,
  Student,
  StudentGameProfile,
} from '@/types'
import { useEffect, useState, useMemo } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from './useAuth'
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '@/constants/messages'
import { COLLECTIONS } from '@/lib/collections'
import { QUERY_KEYS } from '@/constants/queryKeys'

// Collection references
const videosCollection = collection(db, COLLECTIONS.VIDEOS)
const videoProfilesCollection = collection(db, COLLECTIONS.VIDEO_PROFILES)

// ============================================================================
// READ HOOKS
// ============================================================================

/**
 * Hook to get all videos with real-time updates
 * @returns Videos sorted by order
 */
export function useVideos() {
  const [videos, setVideos] = useState<Video[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    const q = query(videosCollection, orderBy('order', 'asc'))

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const videosData: Video[] = []
        snapshot.forEach((doc) => {
          videosData.push({ id: doc.id, ...doc.data() } as Video)
        })
        setVideos(videosData)
        setLoading(false)
        setError(null)
      },
      (err) => {
        console.error('Error fetching videos:', err)
        setError(err as Error)
        setLoading(false)
        toast.error(ERROR_MESSAGES.LOAD_VIDEOS_ERROR)
      }
    )

    return () => unsubscribe()
  }, [])

  return { videos, loading, error }
}

/**
 * Hook to get all video access profiles with real-time updates
 */
export function useVideoProfiles() {
  const [profiles, setProfiles] = useState<VideoAccessProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    const q = query(videoProfilesCollection, orderBy('name', 'asc'))

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const profilesData: VideoAccessProfile[] = []
        snapshot.forEach((doc) => {
          profilesData.push({ id: doc.id, ...doc.data() } as VideoAccessProfile)
        })
        setProfiles(profilesData)
        setLoading(false)
        setError(null)
      },
      (err) => {
        console.error('Error fetching video profiles:', err)
        setError(err as Error)
        setLoading(false)
        toast.error(ERROR_MESSAGES.LOAD_VIDEO_PROFILES_ERROR)
      }
    )

    return () => unsubscribe()
  }, [])

  return { profiles, loading, error }
}

/**
 * Hook to get video settings (default profile for new students)
 */
export function useVideoSettings() {
  const [settings, setSettings] = useState<VideoSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    const loadVideoSettings = async () => {
      try {
        const settingsDocRef = doc(db, COLLECTIONS.SETTINGS, 'video')
        const snapshot = await getDoc(settingsDocRef)

        if (snapshot.exists()) {
          setSettings(snapshot.data() as VideoSettings)
        } else {
          setSettings(null)
        }
        setError(null)
      } catch (err) {
        console.error('Error fetching video settings:', err)
        setError(err as Error)
      } finally {
        setLoading(false)
      }
    }

    void loadVideoSettings()
  }, [])

  return { settings, loading, error }
}

/**
 * Hook to compute accessible videos for a student
 * Based on their profile + any override videos
 * Supports progressive profiles based on lesson attendance
 */
export function useStudentAccessibleVideos(studentId: string | null) {
  const { videos, loading: videosLoading } = useVideos()
  const { profiles, loading: profilesLoading } = useVideoProfiles()
  const [student, setStudent] = useState<Student | null>(null)
  const [studentLoading, setStudentLoading] = useState(true)
  const [gameProfile, setGameProfile] = useState<StudentGameProfile | null>(null)
  const [gameProfileLoading, setGameProfileLoading] = useState(true)

  // Fetch student data
  useEffect(() => {
    if (!studentId) {
      setStudent(null)
      setStudentLoading(false)
      return
    }

    const studentDocRef = doc(db, COLLECTIONS.STUDENTS, studentId)
    const unsubscribe = onSnapshot(
      studentDocRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setStudent({ id: snapshot.id, ...snapshot.data() } as Student)
        } else {
          setStudent(null)
        }
        setStudentLoading(false)
      },
      (err) => {
        console.error('Error fetching student:', err)
        setStudentLoading(false)
      }
    )

    return () => unsubscribe()
  }, [studentId])

  // Fetch game profile for progressive video access
  useEffect(() => {
    if (!studentId) {
      setGameProfile(null)
      setGameProfileLoading(false)
      return
    }

    const gameProfileDocRef = doc(db, COLLECTIONS.STUDENTS, studentId, 'gameProfile', 'default')
    const unsubscribe = onSnapshot(
      gameProfileDocRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setGameProfile(snapshot.data() as StudentGameProfile)
        } else {
          setGameProfile(null)
        }
        setGameProfileLoading(false)
      },
      (err) => {
        console.error('Error fetching game profile:', err)
        setGameProfileLoading(false)
      }
    )

    return () => unsubscribe()
  }, [studentId])

  // Compute accessible videos
  const accessibleVideos = useMemo(() => {
    if (!student || videosLoading || profilesLoading) {
      return []
    }

    const activeVideos = videos.filter((v) => v.isActive).sort((a, b) => a.order - b.order)

    // Find student's profile
    const profile = profiles.find((p) => p.id === student.videoProfileId)

    let accessible: Video[] = []

    if (profile) {
      switch (profile.type) {
        case 'all':
          accessible = activeVideos
          break
        case 'range':
          if (profile.videoRange) {
            accessible = activeVideos.filter(
              (v) => v.order >= profile.videoRange!.from && v.order <= profile.videoRange!.to
            )
          }
          break
        case 'custom':
          if (profile.videoIds) {
            accessible = activeVideos.filter((v) => profile.videoIds!.includes(v.id))
          }
          break
        case 'progressive':
          if (profile.progressiveSettings) {
            const { startingVideos, lessonsPerUnlock, videosPerUnlock } =
              profile.progressiveSettings

            // Calculate total lessons completed (across all levels)
            let totalLessons = 0
            if (gameProfile) {
              const lessonsPerLevel = gameProfile.lessonsForNextLevel || 26 // Default to 26 if not set
              totalLessons =
                (gameProfile.currentLevel - 1) * lessonsPerLevel + gameProfile.lessonsCompleted
            }

            // Calculate how many videos should be unlocked
            const unlockedBatches =
              lessonsPerUnlock > 0 ? Math.floor(totalLessons / lessonsPerUnlock) : 0
            const totalUnlockedVideos = startingVideos + unlockedBatches * videosPerUnlock

            // Get videos by order up to the unlocked count
            accessible = activeVideos.slice(0, Math.min(totalUnlockedVideos, activeVideos.length))
          }
          break
      }
    }

    // Add override videos (additional access outside profile)
    if (student.videoOverride?.length) {
      const overrideVideos = activeVideos.filter(
        (v) => student.videoOverride!.includes(v.id) && !accessible.find((a) => a.id === v.id)
      )
      accessible = [...accessible, ...overrideVideos]
    }

    return accessible.sort((a, b) => a.order - b.order)
  }, [student, videos, profiles, videosLoading, profilesLoading, gameProfile])

  // Calculate progress info for UI
  const progressInfo = useMemo(() => {
    if (!student || !gameProfile) {
      return null
    }

    const profile = profiles.find((p) => p.id === student.videoProfileId)
    if (!profile || profile.type !== 'progressive' || !profile.progressiveSettings) {
      return null
    }

    const { startingVideos, lessonsPerUnlock, videosPerUnlock } = profile.progressiveSettings
    const activeVideos = videos.filter((v) => v.isActive)
    const totalVideos = activeVideos.length

    const lessonsPerLevel = gameProfile.lessonsForNextLevel || 26
    const totalLessons =
      (gameProfile.currentLevel - 1) * lessonsPerLevel + gameProfile.lessonsCompleted
    const unlockedBatches = lessonsPerUnlock > 0 ? Math.floor(totalLessons / lessonsPerUnlock) : 0
    const currentUnlocked = Math.min(
      startingVideos + unlockedBatches * videosPerUnlock,
      totalVideos
    )
    const lessonsToNextUnlock = lessonsPerUnlock - (totalLessons % lessonsPerUnlock)

    return {
      totalLessons,
      currentUnlocked,
      totalVideos,
      lessonsToNextUnlock: currentUnlocked < totalVideos ? lessonsToNextUnlock : 0,
      videosPerUnlock,
      isFullyUnlocked: currentUnlocked >= totalVideos,
    }
  }, [student, gameProfile, profiles, videos])

  return {
    accessibleVideos,
    student,
    gameProfile,
    progressInfo,
    loading: videosLoading || profilesLoading || studentLoading || gameProfileLoading,
  }
}

// ============================================================================
// VIDEO MUTATIONS
// ============================================================================

/**
 * Hook to add a new video
 */
export function useAddVideo() {
  const queryClient = useQueryClient()
  const { user, isAdmin } = useAuth()

  return useMutation({
    mutationFn: async (data: VideoFormValues) => {
      if (!user) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }
      if (!isAdmin) {
        throw new Error('Unauthorized: admin role required')
      }

      // Generate thumbnail URL from YouTube ID if not provided
      const thumbnailUrl =
        data.thumbnailUrl || `https://img.youtube.com/vi/${data.youtubeId}/hqdefault.jpg`

      const video = {
        ...data,
        thumbnailUrl,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      }

      const docRef = await addDoc(videosCollection, video)
      return docRef.id
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.videos })
      toast.success(SUCCESS_MESSAGES.VIDEO_ADDED)
    },
    onError: (error: Error) => {
      console.error('Error adding video:', error)
      toast.error(ERROR_MESSAGES.ADD_VIDEO_ERROR)
    },
  })
}

/**
 * Hook to update a video
 */
export function useUpdateVideo() {
  const queryClient = useQueryClient()
  const { isAdmin } = useAuth()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<VideoFormValues> }) => {
      if (!isAdmin) {
        throw new Error('Unauthorized: admin role required')
      }
      const docRef = doc(db, COLLECTIONS.VIDEOS, id)

      // Update thumbnail URL if YouTube ID changed
      const updateData: Record<string, unknown> = { ...data, updatedAt: serverTimestamp() }
      if (data.youtubeId && !data.thumbnailUrl) {
        updateData.thumbnailUrl = `https://img.youtube.com/vi/${data.youtubeId}/hqdefault.jpg`
      }

      await updateDoc(docRef, updateData)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.videos })
      toast.success(SUCCESS_MESSAGES.VIDEO_UPDATED)
    },
    onError: (error: Error) => {
      console.error('Error updating video:', error)
      toast.error(ERROR_MESSAGES.UPDATE_VIDEO_ERROR)
    },
  })
}

/**
 * Hook to delete a video
 */
export function useDeleteVideo() {
  const queryClient = useQueryClient()
  const { isAdmin } = useAuth()

  return useMutation({
    mutationFn: async (id: string) => {
      if (!isAdmin) {
        throw new Error('Unauthorized: admin role required')
      }
      await deleteDoc(doc(db, COLLECTIONS.VIDEOS, id))
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.videos })
      toast.success(SUCCESS_MESSAGES.VIDEO_DELETED)
    },
    onError: (error: Error) => {
      console.error('Error deleting video:', error)
      toast.error(ERROR_MESSAGES.DELETE_VIDEO_ERROR)
    },
  })
}

// ============================================================================
// VIDEO PROFILE MUTATIONS
// ============================================================================

/**
 * Hook to add a new video access profile
 */
export function useAddVideoProfile() {
  const queryClient = useQueryClient()
  const { user, isAdmin } = useAuth()

  return useMutation({
    mutationFn: async (data: VideoAccessProfileFormValues) => {
      if (!user) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }
      if (!isAdmin) {
        throw new Error('Unauthorized: admin role required')
      }

      // If this is default, unset other defaults first
      if (data.isDefault) {
        const existingDefaults = await getDocs(
          query(videoProfilesCollection, where('isDefault', '==', true))
        )
        const batch = writeBatch(db)
        existingDefaults.forEach((doc) => {
          batch.update(doc.ref, { isDefault: false })
        })
        await batch.commit()
      }

      const profile = {
        ...data,
        studentCount: 0,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      }

      const docRef = await addDoc(videoProfilesCollection, profile)
      return docRef.id
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.videoProfiles })
      toast.success(SUCCESS_MESSAGES.VIDEO_PROFILE_ADDED)
    },
    onError: (error: Error) => {
      console.error('Error adding video profile:', error)
      toast.error(ERROR_MESSAGES.ADD_VIDEO_PROFILE_ERROR)
    },
  })
}

/**
 * Hook to update a video access profile
 */
export function useUpdateVideoProfile() {
  const queryClient = useQueryClient()
  const { isAdmin } = useAuth()

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string
      data: Partial<VideoAccessProfileFormValues>
    }) => {
      if (!isAdmin) {
        throw new Error('Unauthorized: admin role required')
      }
      const docRef = doc(db, COLLECTIONS.VIDEO_PROFILES, id)

      // If setting as default, unset other defaults first
      if (data.isDefault) {
        const existingDefaults = await getDocs(
          query(videoProfilesCollection, where('isDefault', '==', true))
        )
        const batch = writeBatch(db)
        existingDefaults.forEach((d) => {
          if (d.id !== id) {
            batch.update(d.ref, { isDefault: false })
          }
        })
        await batch.commit()
      }

      await updateDoc(docRef, { ...data, updatedAt: serverTimestamp() })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.videoProfiles })
      toast.success(SUCCESS_MESSAGES.VIDEO_PROFILE_UPDATED)
    },
    onError: (error: Error) => {
      console.error('Error updating video profile:', error)
      toast.error(ERROR_MESSAGES.UPDATE_VIDEO_PROFILE_ERROR)
    },
  })
}

/**
 * Hook to delete a video access profile
 */
export function useDeleteVideoProfile() {
  const queryClient = useQueryClient()
  const { isAdmin } = useAuth()

  return useMutation({
    mutationFn: async (id: string) => {
      if (!isAdmin) {
        throw new Error('Unauthorized: admin role required')
      }
      // First, remove this profile from all students that have it
      const studentsWithProfile = await getDocs(
        query(collection(db, COLLECTIONS.STUDENTS), where('videoProfileId', '==', id))
      )

      if (studentsWithProfile.size > 0) {
        const batch = writeBatch(db)
        studentsWithProfile.forEach((doc) => {
          batch.update(doc.ref, { videoProfileId: null })
        })
        await batch.commit()
      }

      // Then delete the profile
      await deleteDoc(doc(db, COLLECTIONS.VIDEO_PROFILES, id))
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.videoProfiles })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.students })
      toast.success(SUCCESS_MESSAGES.VIDEO_PROFILE_DELETED)
    },
    onError: (error: Error) => {
      console.error('Error deleting video profile:', error)
      toast.error(ERROR_MESSAGES.DELETE_VIDEO_PROFILE_ERROR)
    },
  })
}

/**
 * Hook to assign a profile to multiple students (bulk operation)
 */
export function useAssignProfileToStudents() {
  const queryClient = useQueryClient()
  const { isAdmin, isTeacher } = useAuth()

  return useMutation({
    mutationFn: async ({ profileId, studentIds }: { profileId: string; studentIds: string[] }) => {
      if (!isAdmin && !isTeacher) {
        throw new Error('Unauthorized: admin or teacher role required')
      }
      if (studentIds.length === 0) {
        return 0
      }

      const batch = writeBatch(db)

      // Update all students with the new profile
      studentIds.forEach((studentId) => {
        const studentRef = doc(db, COLLECTIONS.STUDENTS, studentId)
        batch.update(studentRef, {
          videoProfileId: profileId,
          updatedAt: serverTimestamp(),
        })
      })

      await batch.commit()

      // Update profile studentCount
      await updateProfileStudentCounts()

      return studentIds.length
    },
    onSuccess: (count) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.students })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.videoProfiles })
      toast.success(SUCCESS_MESSAGES.VIDEO_PROFILE_ASSIGNED(count))
    },
    onError: (error: Error) => {
      console.error('Error assigning profile:', error)
      toast.error(ERROR_MESSAGES.ASSIGN_VIDEO_PROFILE_ERROR)
    },
  })
}

// ============================================================================
// VIDEO SETTINGS
// ============================================================================

/**
 * Hook to update video settings
 */
export function useUpdateVideoSettings() {
  const queryClient = useQueryClient()
  const { user, isAdmin } = useAuth()

  return useMutation({
    mutationFn: async (data: Partial<VideoSettings>) => {
      if (!user) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }
      if (!isAdmin) {
        throw new Error('Unauthorized: admin role required')
      }

      const settingsDocRef = doc(db, COLLECTIONS.SETTINGS, 'video')
      await setDoc(
        settingsDocRef,
        {
          ...data,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.videoSettings })
      toast.success(SUCCESS_MESSAGES.VIDEO_SETTINGS_UPDATED)
    },
    onError: (error: Error) => {
      console.error('Error updating video settings:', error)
      toast.error(ERROR_MESSAGES.UPDATE_SETTINGS_ERROR)
    },
  })
}

// ============================================================================
// HELPERS
// ============================================================================

/**
 * Recalculate studentCount for all profiles
 * Called after bulk operations
 */
async function updateProfileStudentCounts() {
  // Get all profiles
  const profilesSnapshot = await getDocs(videoProfilesCollection)
  const profileCounts = new Map<string, number>()

  profilesSnapshot.forEach((doc) => {
    profileCounts.set(doc.id, 0)
  })

  // Count students per profile
  const studentsSnapshot = await getDocs(
    query(collection(db, COLLECTIONS.STUDENTS), where('isDeleted', '!=', true))
  )

  studentsSnapshot.forEach((doc) => {
    const student = doc.data() as Student
    if (student.videoProfileId && profileCounts.has(student.videoProfileId)) {
      profileCounts.set(
        student.videoProfileId,
        (profileCounts.get(student.videoProfileId) || 0) + 1
      )
    }
  })

  // Update all profiles with new counts
  const batch = writeBatch(db)
  profileCounts.forEach((count, profileId) => {
    const profileRef = doc(db, COLLECTIONS.VIDEO_PROFILES, profileId)
    batch.update(profileRef, { studentCount: count })
  })

  await batch.commit()
}

/**
 * Get YouTube thumbnail URL from video ID
 */
export function getYouTubeThumbnail(
  youtubeId: string,
  quality: 'default' | 'hq' | 'mq' | 'sd' | 'maxres' = 'hq'
): string {
  const qualityMap = {
    default: 'default',
    mq: 'mqdefault',
    hq: 'hqdefault',
    sd: 'sddefault',
    maxres: 'maxresdefault',
  }
  return `https://img.youtube.com/vi/${youtubeId}/${qualityMap[quality]}.jpg`
}

/**
 * Extract YouTube video ID from various URL formats
 */
export function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/)([^&\n?#]+)/,
    /^[a-zA-Z0-9_-]{11}$/, // Direct video ID
  ]

  for (const pattern of patterns) {
    const match = url.match(pattern)
    if (match) {
      return match[1] || match[0]
    }
  }

  return null
}

/**
 * Format video duration from seconds to mm:ss or hh:mm:ss
 */
export function formatVideoDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`
}
