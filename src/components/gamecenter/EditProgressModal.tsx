/**
 * EditProgressModal - Ръчна корекция на game progress от админ
 *
 * Позволява на админ да редактира:
 * - Ниво (currentLevel)
 * - Урок в нивото (lessonsCompleted)
 * - Токени (tokens)
 * - Streak (currentStreak)
 *
 * @security 🔒 Само за админи
 */

import { useState, useEffect, useMemo } from 'react'
import {
  X,
  Edit3,
  GraduationCap,
  BookOpen,
  Coins,
  Flame,
  Minus,
  Plus,
  Save,
  RotateCcw,
  AlertTriangle,
  Search,
  Users,
  ChevronRight,
} from 'lucide-react'
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS, SUBCOLLECTIONS } from '@/lib/collections'
import { useStudentGameProfile } from '@/hooks/useStudentGameProfile'
import { useStudents } from '@/hooks/useStudents'
import { useAuth } from '@/hooks/useAuth'
import { useGameSettings } from '@/hooks/useGameSettings'
import { getLessonsForLevel } from '@/utils/gamification'
import toast from 'react-hot-toast'

interface EditProgressModalProps {
  isOpen: boolean
  onClose: () => void
  studentId?: string // Optional - if not provided, shows student selector
  studentName?: string
}

export default function EditProgressModal({
  isOpen,
  onClose,
  studentId: initialStudentId,
  studentName: initialStudentName,
}: EditProgressModalProps) {
  const { user, userData, isAdmin } = useAuth()

  // Student selection state
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudentId || '')
  const [selectedStudentName, setSelectedStudentName] = useState(initialStudentName || '')
  const [searchTerm, setSearchTerm] = useState('')

  // Get all students for selector
  const { students: allStudents, loading: studentsLoading } = useStudents()
  const activeStudents = useMemo(
    () => allStudents?.filter((s) => s.status === 'active') || [],
    [allStudents]
  )

  // Filter students by search
  const filteredStudents = useMemo(() => {
    if (!searchTerm) {
      return activeStudents
    }
    return activeStudents.filter((s) => s.name.toLowerCase().includes(searchTerm.toLowerCase()))
  }, [activeStudents, searchTerm])

  // Update selection when props change
  useEffect(() => {
    if (initialStudentId) {
      setSelectedStudentId(initialStudentId)
      setSelectedStudentName(initialStudentName || '')
    }
  }, [initialStudentId, initialStudentName])

  // Reset on close
  useEffect(() => {
    if (!isOpen) {
      if (!initialStudentId) {
        setSelectedStudentId('')
        setSelectedStudentName('')
      }
      setSearchTerm('')
    }
  }, [isOpen, initialStudentId])

  const { profile, loading: profileLoading } = useStudentGameProfile(selectedStudentId)
  const { settings } = useGameSettings()

  // Form state
  const [currentLevel, setCurrentLevel] = useState(1)
  const [lessonsCompleted, setLessonsCompleted] = useState(0)
  const [tokens, setTokens] = useState(0)
  const [currentStreak, setCurrentStreak] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Sync form with loaded profile
  useEffect(() => {
    if (profile) {
      setCurrentLevel(profile.currentLevel || 1)
      setLessonsCompleted(profile.lessonsCompleted || 0)
      setTokens(profile.tokens || 0)
      setCurrentStreak(profile.currentStreak || 0)
    }
  }, [profile])

  // Calculate lessons needed for current level
  const lessonsForLevel = profile
    ? getLessonsForLevel(currentLevel, profile.studyAgeGroup, settings || undefined)
    : 26

  // Calculate progress percentage
  const progressPercent = Math.min(100, Math.round((lessonsCompleted / lessonsForLevel) * 100))

  // Check if values changed
  const hasChanges =
    profile &&
    (currentLevel !== profile.currentLevel ||
      lessonsCompleted !== profile.lessonsCompleted ||
      tokens !== profile.tokens ||
      currentStreak !== profile.currentStreak)

  // Handlers for +/- buttons
  const handleLevelChange = (delta: number) => {
    const newLevel = Math.max(1, Math.min(10, currentLevel + delta))
    setCurrentLevel(newLevel)
    // Reset lessons if level changed
    if (delta !== 0) {
      setLessonsCompleted(0)
    }
  }

  const handleLessonsChange = (delta: number) => {
    const newLessons = Math.max(0, Math.min(lessonsForLevel, lessonsCompleted + delta))
    setLessonsCompleted(newLessons)
  }

  const handleTokensChange = (value: string) => {
    const numValue = parseInt(value, 10)
    if (!isNaN(numValue) && numValue >= 0) {
      setTokens(numValue)
    }
  }

  const handleStreakChange = (delta: number) => {
    const newStreak = Math.max(0, Math.min(365, currentStreak + delta))
    setCurrentStreak(newStreak)
  }

  const handleResetStreak = () => {
    setCurrentStreak(0)
  }

  // Save changes
  const handleSave = async () => {
    if (!user || !userData || !isAdmin) {
      toast.error('Нямате права за тази операция')
      return
    }

    if (!profile) {
      toast.error('Профилът не е зареден')
      return
    }

    setIsSubmitting(true)

    try {
      const profileRef = doc(
        db,
        COLLECTIONS.STUDENTS,
        selectedStudentId,
        SUBCOLLECTIONS.GAME_PROFILE,
        'default'
      )

      // Calculate new lessonsForNextLevel based on new level
      const newLessonsForNextLevel = getLessonsForLevel(
        currentLevel,
        profile.studyAgeGroup,
        settings || undefined
      )

      // Update with audit info
      await updateDoc(profileRef, {
        currentLevel,
        lessonsCompleted,
        lessonsForNextLevel: newLessonsForNextLevel,
        tokens,
        currentStreak,
        // Update totalEarned if tokens increased
        ...(tokens > profile.tokens && {
          totalEarned: profile.totalEarned + (tokens - profile.tokens),
        }),
        updatedAt: serverTimestamp(),
        // Audit trail
        lastAdminEdit: {
          editedBy: user.uid,
          editedByName: userData.name || userData.email,
          editedAt: serverTimestamp(),
          previousValues: {
            currentLevel: profile.currentLevel,
            lessonsCompleted: profile.lessonsCompleted,
            tokens: profile.tokens,
            currentStreak: profile.currentStreak,
          },
        },
      })

      toast.success('Прогресът е актуализиран')
      onClose()
    } catch (error) {
      console.error('Error updating progress:', error)
      toast.error('Грешка при запазване')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isOpen) {
    return null
  }

  // Only admins can use this modal
  if (!isAdmin) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
        <div className="bg-white rounded-2xl p-6 text-center">
          <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <p className="text-gray-700">Само админи могат да редактират прогреса</p>
          <button
            onClick={onClose}
            className="mt-4 px-6 py-2 bg-gray-100 rounded-xl hover:bg-gray-200 transition"
          >
            Затвори
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50">
      {/* Mobile: slide from bottom, Desktop: centered */}
      <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full sm:max-w-md max-h-[90vh] overflow-hidden flex flex-col animate-slide-up sm:animate-none">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-gradient-to-r from-violet-600 to-purple-600">
          <div className="flex items-center gap-3 text-white">
            <Edit3 className="w-6 h-6" />
            <div>
              <h2 className="text-lg font-semibold">Редактирай напредък</h2>
              <p className="text-sm text-white/80 truncate max-w-[200px]">
                {selectedStudentName || 'Избери ученик'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Student Selector - show when no student selected */}
          {!selectedStudentId ? (
            <div className="space-y-3">
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Търси ученик..."
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent"
                />
              </div>

              {/* Student List */}
              {studentsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-500" />
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">Няма намерени ученици</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[50vh] overflow-y-auto">
                  {filteredStudents.map((student) => (
                    <button
                      key={student.id}
                      onClick={() => {
                        setSelectedStudentId(student.id)
                        setSelectedStudentName(student.name)
                      }}
                      className="w-full flex items-center justify-between p-3 bg-gray-50 hover:bg-violet-50 rounded-xl transition group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-violet-400 to-purple-500 rounded-full flex items-center justify-center text-white font-bold">
                          {student.name.charAt(0)}
                        </div>
                        <div className="text-left">
                          <p className="font-medium text-gray-900">{student.name}</p>
                          <p className="text-xs text-gray-500">{student.group || 'Без група'}</p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-violet-600 transition" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : profileLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-500" />
            </div>
          ) : !profile ? (
            <div className="text-center py-8">
              <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
              <p className="text-gray-600">Ученикът няма game profile</p>
              <button
                onClick={() => {
                  setSelectedStudentId('')
                  setSelectedStudentName('')
                }}
                className="mt-4 px-4 py-2 text-violet-600 hover:bg-violet-50 rounded-lg transition"
              >
                ← Избери друг ученик
              </button>
            </div>
          ) : (
            <>
              {/* Level Section */}
              <section className="bg-gradient-to-br from-indigo-50 to-violet-50 rounded-2xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <GraduationCap className="w-5 h-5 text-indigo-600" />
                  <h3 className="font-semibold text-gray-900">Ниво</h3>
                </div>
                <div className="flex items-center justify-center gap-4">
                  <button
                    onClick={() => handleLevelChange(-1)}
                    disabled={currentLevel <= 1}
                    className="w-12 h-12 flex items-center justify-center bg-white rounded-xl shadow-sm border border-gray-200 disabled:opacity-40 active:scale-95 transition"
                  >
                    <Minus className="w-5 h-5 text-gray-600" />
                  </button>
                  <div className="text-center">
                    <span className="text-4xl font-bold text-indigo-600">{currentLevel}</span>
                    <p className="text-xs text-gray-500 mt-1">от 10</p>
                  </div>
                  <button
                    onClick={() => handleLevelChange(1)}
                    disabled={currentLevel >= 10}
                    className="w-12 h-12 flex items-center justify-center bg-white rounded-xl shadow-sm border border-gray-200 disabled:opacity-40 active:scale-95 transition"
                  >
                    <Plus className="w-5 h-5 text-gray-600" />
                  </button>
                </div>
              </section>

              {/* Lessons Section */}
              <section className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-2xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <BookOpen className="w-5 h-5 text-emerald-600" />
                  <h3 className="font-semibold text-gray-900">Урок в нивото</h3>
                </div>
                <div className="flex items-center justify-center gap-4 mb-3">
                  <button
                    onClick={() => handleLessonsChange(-1)}
                    disabled={lessonsCompleted <= 0}
                    className="w-12 h-12 flex items-center justify-center bg-white rounded-xl shadow-sm border border-gray-200 disabled:opacity-40 active:scale-95 transition"
                  >
                    <Minus className="w-5 h-5 text-gray-600" />
                  </button>
                  <div className="text-center">
                    <span className="text-4xl font-bold text-emerald-600">{lessonsCompleted}</span>
                    <p className="text-xs text-gray-500 mt-1">от {lessonsForLevel}</p>
                  </div>
                  <button
                    onClick={() => handleLessonsChange(1)}
                    disabled={lessonsCompleted >= lessonsForLevel}
                    className="w-12 h-12 flex items-center justify-center bg-white rounded-xl shadow-sm border border-gray-200 disabled:opacity-40 active:scale-95 transition"
                  >
                    <Plus className="w-5 h-5 text-gray-600" />
                  </button>
                </div>
                {/* Progress bar */}
                <div className="relative h-3 bg-white rounded-full overflow-hidden shadow-inner">
                  <div
                    className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-400 to-green-500 rounded-full transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <p className="text-center text-sm text-gray-500 mt-2">
                  {lessonsForLevel - lessonsCompleted} урока до следващо ниво
                </p>
              </section>

              {/* Tokens Section */}
              <section className="bg-gradient-to-br from-amber-50 to-yellow-50 rounded-2xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Coins className="w-5 h-5 text-amber-600" />
                  <h3 className="font-semibold text-gray-900">Токени</h3>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="0"
                    value={tokens}
                    onChange={(e) => handleTokensChange(e.target.value)}
                    className="flex-1 px-4 py-3 text-xl font-semibold text-center border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                  />
                </div>
                <div className="flex justify-between mt-3 text-sm text-gray-500">
                  <span>Общо спечелени: {profile.totalEarned}</span>
                  <span>Похарчени: {profile.totalSpent}</span>
                </div>
              </section>

              {/* Streak Section */}
              <section className="bg-gradient-to-br from-orange-50 to-red-50 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Flame className="w-5 h-5 text-orange-600" />
                    <h3 className="font-semibold text-gray-900">Streak</h3>
                  </div>
                  <button
                    onClick={handleResetStreak}
                    className="flex items-center gap-1 px-2 py-1 text-xs text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Нулирай
                  </button>
                </div>
                <div className="flex items-center justify-center gap-4">
                  <button
                    onClick={() => handleStreakChange(-1)}
                    disabled={currentStreak <= 0}
                    className="w-12 h-12 flex items-center justify-center bg-white rounded-xl shadow-sm border border-gray-200 disabled:opacity-40 active:scale-95 transition"
                  >
                    <Minus className="w-5 h-5 text-gray-600" />
                  </button>
                  <div className="text-center">
                    <span className="text-4xl font-bold text-orange-600">{currentStreak}</span>
                    <p className="text-xs text-gray-500 mt-1">дни</p>
                  </div>
                  <button
                    onClick={() => handleStreakChange(1)}
                    className="w-12 h-12 flex items-center justify-center bg-white rounded-xl shadow-sm border border-gray-200 active:scale-95 transition"
                  >
                    <Plus className="w-5 h-5 text-gray-600" />
                  </button>
                </div>
                <p className="text-center text-sm text-gray-500 mt-2">
                  Рекорд: {profile.longestStreak} дни
                </p>
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white border-t border-gray-100 p-4 flex gap-3">
          {selectedStudentId && profile ? (
            <>
              {/* Back button - only when editing */}
              {!initialStudentId && (
                <button
                  onClick={() => {
                    setSelectedStudentId('')
                    setSelectedStudentName('')
                  }}
                  className="py-3.5 px-4 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 active:scale-98 transition"
                >
                  ← Назад
                </button>
              )}
              <button
                onClick={onClose}
                className="flex-1 py-3.5 px-4 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 active:scale-98 transition"
              >
                Отказ
              </button>
              <button
                onClick={handleSave}
                disabled={isSubmitting || profileLoading || !hasChanges}
                className="flex-1 py-3.5 px-4 bg-gradient-to-r from-violet-600 to-purple-600 text-white font-medium rounded-xl hover:from-violet-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed active:scale-98 transition flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                ) : (
                  <>
                    <Save className="w-5 h-5" />
                    Запази
                  </>
                )}
              </button>
            </>
          ) : (
            <button
              onClick={onClose}
              className="flex-1 py-3.5 px-4 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 active:scale-98 transition"
            >
              Затвори
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
