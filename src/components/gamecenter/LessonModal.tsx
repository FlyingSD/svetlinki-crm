/**
 * LessonModal Component - Per-Student Lesson Type Selection
 *
 * All-in-one lesson management for GameCenter:
 * - Lesson type per student (нов/повторен/прескочен/отсъстващ)
 * - Lesson progress (updated only for 'new' and 'skipped')
 * - Homework assignment (rows count)
 * - Saves lesson history to students/{id}/lessons subcollection
 *
 * Rules:
 * - 'new' = нов материал → +1 урок, може домашно
 * - 'repeat' = повторение → без промяна, може домашно
 * - 'skipped' = прескочен → +1 урок (с причина), може домашно
 * - 'absent' = отсъстващ → без промяна, БЕЗ домашно
 */

import { useState, useEffect, useMemo } from 'react'
import {
  X,
  Users,
  User,
  BookOpen,
  Minus,
  Plus,
  Save,
  Clock,
  Flame,
  ChevronDown,
  ChevronUp,
  Sparkles,
  RotateCcw,
  SkipForward,
  UserX,
} from 'lucide-react'
import { doc, writeBatch, serverTimestamp, collection, addDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { useStudentsByGroup, useStudents } from '@/hooks/useStudents'
import { useStudentGameProfile, useUpdateLessonProgress } from '@/hooks/useStudentGameProfile'
import { useAddAttendance } from '@/hooks/useAttendance'
import { useGameSettings } from '@/hooks/useGameSettings'
import { useAuth } from '@/hooks/useAuth'
import { COLLECTIONS, SUBCOLLECTIONS } from '@/lib/collections'
import type { TodaysLesson, Student, ActiveHomework, LessonType, Group } from '@/types'
import toast from 'react-hot-toast'

interface LessonModalProps {
  lesson?: TodaysLesson | null // Optional - if not provided, show group selector
  groups?: Group[] // Available groups for selection when no lesson
  isOpen: boolean
  onClose: () => void
  onComplete: () => void
}

interface StudentRowData {
  student: Student
  lessonType: LessonType
  currentLesson: number
}

// Lesson type options with icons and colors
const LESSON_TYPE_OPTIONS: {
  value: LessonType
  label: string
  shortLabel: string
  icon: typeof Sparkles
  color: string
  bgColor: string
  borderColor: string
  progressIncrement: number // 0 = no progress, 1 = normal, 2 = skip ahead
  canHaveHomework: boolean
}[] = [
  {
    value: 'new',
    label: 'Нов материал',
    shortLabel: 'Нов',
    icon: Sparkles,
    color: 'text-green-600',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-400',
    progressIncrement: 1,
    canHaveHomework: true,
  },
  {
    value: 'repeat',
    label: 'Повторение',
    shortLabel: 'Повт.',
    icon: RotateCcw,
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-400',
    progressIncrement: 0,
    canHaveHomework: true,
  },
  {
    value: 'skipped',
    label: 'Прескочен урок',
    shortLabel: 'Преск.',
    icon: SkipForward,
    color: 'text-orange-600',
    bgColor: 'bg-orange-50',
    borderColor: 'border-orange-400',
    progressIncrement: 2, // Skip ahead - advances by 2 lessons
    canHaveHomework: true,
  },
  {
    value: 'absent',
    label: 'Отсъстващ',
    shortLabel: 'Отс.',
    icon: UserX,
    color: 'text-gray-500',
    bgColor: 'bg-gray-100',
    borderColor: 'border-gray-300',
    progressIncrement: 0,
    canHaveHomework: false,
  },
]

// Helper to get option by value
const getOptionByValue = (value: LessonType) =>
  LESSON_TYPE_OPTIONS.find((o) => o.value === value) || LESSON_TYPE_OPTIONS[0]

// Sub-component to show student's current lesson from game profile
function StudentLessonBadge({ studentId }: { studentId: string }) {
  const { profile } = useStudentGameProfile(studentId)
  return <span className="text-xs text-gray-500">урок {profile?.lessonsCompleted || 0}</span>
}

export default function LessonModal({
  lesson,
  groups = [],
  isOpen,
  onClose,
  onComplete,
}: LessonModalProps) {
  const { user, userData } = useAuth()
  const { settings } = useGameSettings()

  // State for selection mode: 'group' or 'individual'
  const [selectionMode, setSelectionMode] = useState<'group' | 'individual'>('group')
  const [selectedGroupId, setSelectedGroupId] = useState<string>('')
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set())

  // Load ALL students for individual selection mode
  const { students: allStudents, loading: allStudentsLoading } = useStudents()
  const activeStudents = allStudents?.filter((s) => s.status === 'active') || []

  // Determine which group to use: from lesson or from manual selection
  const effectiveGroupId = lesson?.id || selectedGroupId
  const effectiveGroupName =
    lesson?.name ||
    groups.find((g) => g.id === selectedGroupId || g.name === selectedGroupId)?.name ||
    ''

  // Load students based on effective group (only used in group mode)
  const { students: groupStudents, loading: groupStudentsLoading } =
    useStudentsByGroup(effectiveGroupId)

  // Determine loading state and students list based on mode
  const studentsLoading = selectionMode === 'group' ? groupStudentsLoading : allStudentsLoading
  const addAttendance = useAddAttendance()
  const updateLessonProgress = useUpdateLessonProgress()

  // State
  const [studentData, setStudentData] = useState<Map<string, StudentRowData>>(new Map())
  const [homeworkEnabled, setHomeworkEnabled] = useState(true)
  const [homeworkRows, setHomeworkRows] = useState(30)
  const [homeworkDescription, setHomeworkDescription] = useState('')
  const [homeworkDueDate, setHomeworkDueDate] = useState(() => {
    const date = new Date()
    date.setDate(date.getDate() + 7) // Default: 7 дни напред
    return date.toISOString().split('T')[0]
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showHomeworkSection, setShowHomeworkSection] = useState(true)

  // Initialize student data when students load (group mode)
  useEffect(() => {
    if (selectionMode === 'group' && groupStudents.length > 0) {
      const initialData = new Map<string, StudentRowData>()
      groupStudents.forEach((student) => {
        initialData.set(student.id, {
          student,
          lessonType: 'new', // Default: new lesson
          currentLesson: 0,
        })
      })
      setStudentData(initialData)
    }
  }, [groupStudents, selectionMode])

  // Initialize student data for individual mode (based on selected students)
  useEffect(() => {
    if (selectionMode === 'individual') {
      const initialData = new Map<string, StudentRowData>()
      activeStudents
        .filter((s) => selectedStudentIds.has(s.id))
        .forEach((student) => {
          initialData.set(student.id, {
            student,
            lessonType: 'new',
            currentLesson: 0,
          })
        })
      setStudentData(initialData)
    }
  }, [selectionMode, selectedStudentIds, activeStudents])

  // Computed values
  const presentStudents = useMemo(() => {
    return Array.from(studentData.values()).filter((s) => s.lessonType !== 'absent')
  }, [studentData])

  const studentsWithHomework = useMemo(() => {
    return Array.from(studentData.values()).filter((s) => {
      const option = getOptionByValue(s.lessonType)
      return option.canHaveHomework
    })
  }, [studentData])

  const studentsWithProgressIncrement = useMemo(() => {
    return Array.from(studentData.values()).filter((s) => {
      const option = getOptionByValue(s.lessonType)
      return option.progressIncrement > 0
    })
  }, [studentData])

  const tokensPerRow = settings?.tokensPerHomeworkRow || 1
  const potentialTokens = homeworkEnabled
    ? homeworkRows * tokensPerRow * studentsWithHomework.length
    : 0

  // Handlers
  const setStudentLessonType = (studentId: string, lessonType: LessonType) => {
    setStudentData((prev) => {
      const newData = new Map(prev)
      const data = newData.get(studentId)
      if (data) {
        newData.set(studentId, { ...data, lessonType })
      }
      return newData
    })
  }

  const setAllToType = (lessonType: LessonType) => {
    setStudentData((prev) => {
      const newData = new Map(prev)
      newData.forEach((data, id) => {
        newData.set(id, { ...data, lessonType })
      })
      return newData
    })
  }

  const handleSubmit = async () => {
    if (!user || !userData) {
      toast.error('Не сте влезли в системата')
      return
    }

    // Validate selection based on mode
    if (!lesson) {
      if (selectionMode === 'group' && !effectiveGroupId) {
        toast.error('Моля изберете група')
        return
      }
      if (selectionMode === 'individual' && selectedStudentIds.size === 0) {
        toast.error('Моля изберете поне един ученик')
        return
      }
    }

    setIsSubmitting(true)

    // Determine if this is lesson mode or homework-only mode
    const isLessonMode = !!lesson

    try {
      const today = new Date()
      const batch = writeBatch(db)

      // Use due date from state (user can customize)
      const dueDate = new Date(homeworkDueDate)

      // Process each student
      for (const data of studentData.values()) {
        const { student, lessonType } = data
        const option = getOptionByValue(lessonType)

        // Only do lesson-related actions if we have a lesson
        if (isLessonMode) {
          // 1. Create attendance record
          const attendanceStatus = lessonType === 'absent' ? 'absent' : 'present'
          await addAttendance.mutateAsync({
            studentId: student.id,
            studentName: student.name,
            date: today,
            status: attendanceStatus,
            notes: `Урок: ${effectiveGroupName} (${option.label})`,
          })

          // 2. Save lesson record to subcollection
          const lessonRef = collection(db, COLLECTIONS.STUDENTS, student.id, SUBCOLLECTIONS.LESSONS)
          await addDoc(lessonRef, {
            studentId: student.id,
            studentName: student.name,
            date: today,
            lessonType: lessonType,
            lessonNumber: 0, // Will be filled from profile
            levelAtTime: 1,
            groupId: effectiveGroupId,
            groupName: effectiveGroupName,
            homeworkAssigned: option.canHaveHomework && homeworkEnabled ? homeworkRows : 0,
            teacherId: user.uid,
            teacherName: userData.name,
            createdAt: serverTimestamp(),
          })

          // 3. Update lesson progress if applicable
          if (option.progressIncrement > 0) {
            try {
              await updateLessonProgress.mutateAsync({
                studentId: student.id,
                increment: option.progressIncrement, // +1 for new, +2 for skipped
              })
            } catch (err) {
              console.warn(`No game profile for student ${student.id}, skipping lesson progress`)
            }
          }
        }

        // 4. Assign homework - works in both modes
        // In lesson mode: only for students who can have homework (not absent)
        // In homework-only mode: for all students (they're all treated as 'present')
        const canAssignHomework = isLessonMode ? option.canHaveHomework : true
        if (canAssignHomework && homeworkEnabled && homeworkRows > 0) {
          const studentRef = doc(db, COLLECTIONS.STUDENTS, student.id)
          const homeworkId = `hw_${student.id}_${Date.now()}`

          const activeHomework: ActiveHomework = {
            id: homeworkId,
            title: `${homeworkRows} реда домашно`,
            totalRows: homeworkRows,
            markedRows: 0,
            assignedDate: today,
            dueDate: dueDate,
            lessonBefore: 0,
            lessonAfter: 1,
            // Only include optional fields if they have values (Firestore doesn't allow undefined)
            ...(homeworkDescription ? { description: homeworkDescription } : {}),
            ...(effectiveGroupId ? { groupId: effectiveGroupId } : {}),
            ...(effectiveGroupName ? { groupName: effectiveGroupName } : {}),
          }

          batch.update(studentRef, {
            activeHomework,
            updatedAt: serverTimestamp(),
          })
        }
      }

      // Commit the batch
      await batch.commit()

      // Success message
      const stats = {
        total: studentData.size,
        present: presentStudents.length,
        absent: studentData.size - presentStudents.length,
        withProgress: studentsWithProgressIncrement.length,
        withHomework: isLessonMode ? studentsWithHomework.length : studentData.size,
      }

      let msg: string
      if (isLessonMode) {
        msg = `Урокът е записан! ${stats.present} присъстващи`
        if (stats.absent > 0) {
          msg += `, ${stats.absent} отсъстващи`
        }
        if (homeworkEnabled && homeworkRows > 0) {
          msg += `. Домашно: ${homeworkRows} реда за ${stats.withHomework} ученика.`
        }
      } else {
        msg = `Домашно зададено на ${stats.withHomework} ученика`
        if (effectiveGroupName) {
          msg += ` от ${effectiveGroupName}`
        }
        msg += '!'
      }

      toast.success(msg)
      onComplete()
    } catch (error) {
      console.error('Error:', error)
      toast.error(
        isLessonMode ? 'Грешка при записване на урока' : 'Грешка при задаване на домашното'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isOpen) {
    return null
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div
          className={`flex items-center justify-between p-4 border-b border-gray-100 bg-gradient-to-r ${lesson ? 'from-blue-500 to-blue-600' : 'from-orange-500 to-amber-500'}`}
        >
          <div className="flex items-center gap-3 text-white">
            {lesson ? (
              lesson.type === 'group' ? (
                <Users className="w-6 h-6" />
              ) : (
                <User className="w-6 h-6" />
              )
            ) : (
              <BookOpen className="w-6 h-6" />
            )}
            <div>
              <h2 className="text-lg font-semibold">{lesson ? lesson.name : 'Задай домашно'}</h2>
              <p
                className={`text-sm ${lesson ? 'text-blue-100' : 'text-orange-100'} flex items-center gap-2`}
              >
                {lesson ? (
                  <>
                    <Clock className="w-4 h-4" />
                    {lesson.time}
                    {lesson.endTime && ` - ${lesson.endTime}`}
                  </>
                ) : (
                  'Избери група и задай домашно'
                )}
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

        {/* Content - Single scroll area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Selection Mode - Only when no lesson provided */}
          {!lesson && (
            <div className="space-y-3">
              {/* Mode Toggle */}
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setSelectionMode('group')
                    setSelectedStudentIds(new Set())
                  }}
                  className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition ${
                    selectionMode === 'group'
                      ? 'bg-orange-500 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  По група
                </button>
                <button
                  onClick={() => {
                    setSelectionMode('individual')
                    setSelectedGroupId('')
                  }}
                  className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition ${
                    selectionMode === 'individual'
                      ? 'bg-orange-500 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  Избери ученици
                </button>
              </div>

              {/* Group Selector */}
              {selectionMode === 'group' && (
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                    <Users className="w-4 h-4 text-blue-500" />
                    Избери група
                  </label>
                  <select
                    value={selectedGroupId}
                    onChange={(e) => setSelectedGroupId(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent transition bg-gray-50"
                  >
                    <option value="">-- Избери група --</option>
                    {groups
                      .filter((g) => g.status === 'active')
                      .map((group) => (
                        <option key={group.id} value={group.name}>
                          {group.name} ({group.currentStudents || 0} ученика)
                        </option>
                      ))}
                  </select>
                  {groups.filter((g) => g.status === 'active').length === 0 && (
                    <p className="text-xs text-amber-600">
                      Няма активни групи. Използвай "Избери ученици".
                    </p>
                  )}
                </div>
              )}

              {/* Individual Student Selection */}
              {selectionMode === 'individual' && (
                <div className="space-y-2">
                  <label className="flex items-center justify-between text-sm font-medium text-gray-700">
                    <span className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-blue-500" />
                      Избери ученици ({selectedStudentIds.size} избрани)
                    </span>
                    <button
                      onClick={() => {
                        if (selectedStudentIds.size === activeStudents.length) {
                          setSelectedStudentIds(new Set())
                        } else {
                          setSelectedStudentIds(new Set(activeStudents.map((s) => s.id)))
                        }
                      }}
                      className="text-xs text-orange-600 hover:text-orange-800"
                    >
                      {selectedStudentIds.size === activeStudents.length
                        ? 'Премахни всички'
                        : 'Избери всички'}
                    </button>
                  </label>
                  <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-xl bg-gray-50">
                    {allStudentsLoading ? (
                      <div className="p-4 text-center text-gray-500">Зареждане...</div>
                    ) : activeStudents.length === 0 ? (
                      <div className="p-4 text-center text-gray-500">Няма активни ученици</div>
                    ) : (
                      activeStudents.map((student) => (
                        <label
                          key={student.id}
                          className="flex items-center gap-3 p-3 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                        >
                          <input
                            type="checkbox"
                            checked={selectedStudentIds.has(student.id)}
                            onChange={(e) => {
                              const newSet = new Set(selectedStudentIds)
                              if (e.target.checked) {
                                newSet.add(student.id)
                              } else {
                                newSet.delete(student.id)
                              }
                              setSelectedStudentIds(newSet)
                            }}
                            className="w-4 h-4 text-orange-500 rounded border-gray-300 focus:ring-orange-500"
                          />
                          <span className="font-medium text-gray-800">{student.name}</span>
                          {student.group && (
                            <span className="text-xs text-gray-500">({student.group})</span>
                          )}
                        </label>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Quick Actions - Only when there's a lesson (for lesson type selection) */}
          {lesson && effectiveGroupId && (
            <div className="flex flex-wrap gap-2">
              <span className="text-sm text-gray-500 mr-2">Всички:</span>
              {LESSON_TYPE_OPTIONS.map((option) => {
                const Icon = option.icon
                return (
                  <button
                    key={option.value}
                    onClick={() => setAllToType(option.value)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border transition ${option.bgColor} ${option.borderColor} ${option.color} hover:opacity-80`}
                  >
                    <Icon className="w-4 h-4" />
                    {option.shortLabel}
                  </button>
                )
              })}
            </div>
          )}

          {/* Student List - Show when group is selected OR individual students are selected */}
          {(effectiveGroupId ||
            (selectionMode === 'individual' && selectedStudentIds.size > 0)) && (
            <div className="space-y-2">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-500" />
                Ученици ({studentData.size})
              </h3>

              {studentsLoading ? (
                <div className="text-center py-8 text-gray-500">Зареждане...</div>
              ) : studentData.size === 0 ? (
                <div className="text-center py-8 text-gray-500">Няма ученици в групата</div>
              ) : (
                <div className="space-y-2">
                  {Array.from(studentData.values()).map(({ student, lessonType }) => {
                    const option = getOptionByValue(lessonType)
                    const Icon = option.icon

                    return (
                      <div
                        key={student.id}
                        className={`flex items-center gap-3 p-3 rounded-xl border-2 transition ${
                          lesson
                            ? `${option.bgColor} ${option.borderColor}`
                            : 'bg-gray-50 border-gray-200'
                        }`}
                      >
                        {/* Student info */}
                        <div className="flex-1 min-w-0">
                          <span className="font-medium block text-gray-900">{student.name}</span>
                          <StudentLessonBadge studentId={student.id} />
                        </div>

                        {/* Lesson type selector - only in lesson mode */}
                        {lesson && (
                          <>
                            <div className="flex gap-1">
                              {LESSON_TYPE_OPTIONS.map((opt) => {
                                const OptIcon = opt.icon
                                const isSelected = lessonType === opt.value

                                return (
                                  <button
                                    key={opt.value}
                                    onClick={() => setStudentLessonType(student.id, opt.value)}
                                    title={opt.label}
                                    className={`w-9 h-9 flex items-center justify-center rounded-lg transition ${
                                      isSelected
                                        ? `${opt.bgColor} ${opt.borderColor} border-2 ${opt.color}`
                                        : 'bg-white border border-gray-200 text-gray-400 hover:bg-gray-50'
                                    }`}
                                  >
                                    <OptIcon className="w-4 h-4" />
                                  </button>
                                )
                              })}
                            </div>

                            {/* Status badge */}
                            <div
                              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium ${option.bgColor} ${option.color}`}
                            >
                              <Icon className="w-3 h-3" />
                              {option.progressIncrement > 0 ? `+${option.progressIncrement}` : '—'}
                            </div>
                          </>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* Homework Section */}
          <div className="border-t border-gray-100 pt-4">
            <button
              onClick={() => setShowHomeworkSection(!showHomeworkSection)}
              className="w-full flex items-center justify-between p-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition"
            >
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-orange-500" />
                <span className="font-semibold text-gray-900">Домашно</span>
                {homeworkEnabled && homeworkRows > 0 && (
                  <span className="text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full">
                    {homeworkRows} реда
                  </span>
                )}
              </div>
              {showHomeworkSection ? (
                <ChevronUp className="w-5 h-5 text-gray-400" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-400" />
              )}
            </button>

            {showHomeworkSection && (
              <div className="mt-3 p-4 bg-gray-50 rounded-xl space-y-4">
                {/* Toggle */}
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-sm text-gray-700">Задай домашно на присъстващите</span>
                  <div
                    className={`relative w-12 h-6 rounded-full transition-colors ${
                      homeworkEnabled ? 'bg-orange-500' : 'bg-gray-300'
                    }`}
                    onClick={() => setHomeworkEnabled(!homeworkEnabled)}
                  >
                    <div
                      className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                        homeworkEnabled ? 'translate-x-7' : 'translate-x-1'
                      }`}
                    />
                  </div>
                </label>

                {homeworkEnabled && (
                  <>
                    {/* Rows input */}
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-700">Брой редове:</span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setHomeworkRows(Math.max(1, homeworkRows - 5))}
                          className="w-8 h-8 flex items-center justify-center bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          value={homeworkRows}
                          onChange={(e) =>
                            setHomeworkRows(Math.max(1, parseInt(e.target.value) || 1))
                          }
                          className="w-16 text-center font-bold text-lg border border-gray-200 rounded-lg py-1"
                        />
                        <button
                          onClick={() => setHomeworkRows(homeworkRows + 5)}
                          className="w-8 h-8 flex items-center justify-center bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Description / Условие */}
                    <div className="space-y-1">
                      <span className="text-sm text-gray-700">Условие / Бележка:</span>
                      <textarea
                        value={homeworkDescription}
                        onChange={(e) => setHomeworkDescription(e.target.value)}
                        placeholder="Пример: Решете задачи от страница 45-47..."
                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition bg-white min-h-[60px] resize-y"
                      />
                      <p className="text-[10px] text-gray-400">
                        Показва се на родителите в Parent Portal
                      </p>
                    </div>

                    {/* Due Date / Краен срок */}
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-700">Краен срок:</span>
                      <input
                        type="date"
                        value={homeworkDueDate}
                        onChange={(e) => setHomeworkDueDate(e.target.value)}
                        min={new Date().toISOString().split('T')[0]}
                        className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition bg-white"
                      />
                    </div>

                    {/* Summary */}
                    <div className="p-3 bg-orange-50 rounded-lg border border-orange-200">
                      <div className="flex items-center gap-2 text-orange-800">
                        <Flame className="w-4 h-4" />
                        <span className="text-sm font-medium">
                          {lesson ? studentsWithHomework.length : studentData.size} ученика ×{' '}
                          {homeworkRows} реда = до{' '}
                          {lesson
                            ? potentialTokens
                            : homeworkRows * tokensPerRow * studentData.size}{' '}
                          токена
                        </span>
                      </div>
                      <p className="text-xs text-orange-600 mt-1">
                        + streak бонуси при редовно решаване (Пон-Пет)
                      </p>
                    </div>

                    {/* Note about absent students - only in lesson mode */}
                    {lesson && studentData.size - studentsWithHomework.length > 0 && (
                      <p className="text-xs text-gray-500 flex items-center gap-1">
                        <UserX className="w-3 h-3" />
                        {studentData.size - studentsWithHomework.length} отсъстващи няма да получат
                        домашно
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-gray-100 bg-gray-50">
          <div className="text-sm text-gray-500">
            {lesson ? (
              <>
                <span className="font-medium text-green-600">
                  {studentsWithProgressIncrement.length}
                </span>{' '}
                +урок,{' '}
                <span className="font-medium text-gray-600">
                  {presentStudents.length - studentsWithProgressIncrement.length}
                </span>{' '}
                без промяна,{' '}
                <span className="font-medium text-gray-400">
                  {studentData.size - presentStudents.length}
                </span>{' '}
                отс.
              </>
            ) : (
              <span className="font-medium text-orange-600">
                {studentData.size} ученика ще получат домашно
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-600 hover:text-gray-900 transition"
            >
              Отказ
            </button>
            <button
              onClick={handleSubmit}
              disabled={
                isSubmitting ||
                studentData.size === 0 ||
                (lesson && !effectiveGroupId) ||
                (!lesson && selectionMode === 'group' && !effectiveGroupId) ||
                (!lesson && selectionMode === 'individual' && selectedStudentIds.size === 0)
              }
              className={`flex items-center gap-2 px-6 py-2 text-white rounded-xl transition disabled:opacity-50 disabled:cursor-not-allowed ${
                lesson ? 'bg-green-500 hover:bg-green-600' : 'bg-orange-500 hover:bg-orange-600'
              }`}
            >
              <Save className="w-5 h-5" />
              {isSubmitting ? 'Записване...' : lesson ? 'Завърши урока' : 'Задай домашно'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
