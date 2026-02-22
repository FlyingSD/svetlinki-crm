/**
 * LessonTokensModal - Начисляване на токени по време на урок
 *
 * @description Позволява на учителя да дава токени на ученици:
 * - Групов режим: еднакъв брой токени за всички
 * - Индивидуален режим: различен брой за всеки ученик
 *
 * @features
 * - Избор на група или индивидуални ученици
 * - Два режима: групово / индивидуално
 * - Real-time калкулация на общо токени
 * - Batch операция за performance
 */

import { useState, useEffect, useMemo } from 'react'
import { X, Users, User, Coins, Minus, Plus, Save, Sparkles, Target, Zap } from 'lucide-react'
import { useStudentsByGroup, useStudents } from '@/hooks/useStudents'
import { useGroups } from '@/hooks/useGroups'
import { useAddTokenTransaction } from '@/hooks/useTokenTransactions'
import { useAuth } from '@/hooks/useAuth'
import type { Student, Group } from '@/types'
import toast from 'react-hot-toast'

interface LessonTokensModalProps {
  isOpen: boolean
  onClose: () => void
  onComplete?: () => void
}

interface StudentTokenEntry {
  student: Student
  tokens: number
}

export default function LessonTokensModal({ isOpen, onClose, onComplete }: LessonTokensModalProps) {
  const { user, userData } = useAuth()
  const { groups } = useGroups()
  const addTokenTransaction = useAddTokenTransaction()

  // State
  const [selectedGroupId, setSelectedGroupId] = useState<string>('')
  const [mode, setMode] = useState<'bulk' | 'individual'>('bulk')
  const [bulkTokens, setBulkTokens] = useState(10)
  const [studentTokens, setStudentTokens] = useState<Map<string, StudentTokenEntry>>(new Map())
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [reason, setReason] = useState('')

  // Load students for selected group
  const { students: groupStudents, loading: studentsLoading } = useStudentsByGroup(selectedGroupId)

  // Active groups only
  const activeGroups = useMemo(() => {
    return groups?.filter((g: Group) => g.status === 'active') || []
  }, [groups])

  // Selected group object
  const selectedGroup = useMemo(() => {
    return activeGroups.find((g: Group) => g.id === selectedGroupId || g.name === selectedGroupId)
  }, [activeGroups, selectedGroupId])

  // Active students in the group
  const activeStudents = useMemo(() => {
    return groupStudents?.filter((s) => s.status === 'active') || []
  }, [groupStudents])

  // Initialize student tokens when group changes
  useEffect(() => {
    if (activeStudents.length > 0) {
      const initial = new Map<string, StudentTokenEntry>()
      activeStudents.forEach((student) => {
        initial.set(student.id, { student, tokens: 0 })
      })
      setStudentTokens(initial)
    } else {
      setStudentTokens(new Map())
    }
  }, [activeStudents])

  // Calculate totals
  const totalTokens = useMemo(() => {
    if (mode === 'bulk') {
      return bulkTokens * activeStudents.length
    }
    return Array.from(studentTokens.values()).reduce((sum, entry) => sum + entry.tokens, 0)
  }, [mode, bulkTokens, activeStudents.length, studentTokens])

  const studentsWithTokens = useMemo(() => {
    if (mode === 'bulk') {
      return bulkTokens > 0 ? activeStudents.length : 0
    }
    return Array.from(studentTokens.values()).filter((e) => e.tokens > 0).length
  }, [mode, bulkTokens, activeStudents.length, studentTokens])

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedGroupId('')
      setMode('bulk')
      setBulkTokens(10)
      setReason('')
      setStudentTokens(new Map())
    }
  }, [isOpen])

  // Update individual student tokens
  const setStudentTokenValue = (studentId: string, tokens: number) => {
    setStudentTokens((prev) => {
      const newMap = new Map(prev)
      const entry = newMap.get(studentId)
      if (entry) {
        newMap.set(studentId, { ...entry, tokens: Math.max(0, tokens) })
      }
      return newMap
    })
  }

  // Quick set for individual mode
  const setAllToValue = (value: number) => {
    setStudentTokens((prev) => {
      const newMap = new Map(prev)
      newMap.forEach((entry, key) => {
        newMap.set(key, { ...entry, tokens: value })
      })
      return newMap
    })
  }

  const handleSubmit = async () => {
    if (!user || !userData) {
      toast.error('Не сте влезли в системата')
      return
    }

    if (!selectedGroupId) {
      toast.error('Моля изберете група')
      return
    }

    if (totalTokens === 0) {
      toast.error('Моля въведете токени за поне един ученик')
      return
    }

    setIsSubmitting(true)

    try {
      const description = reason.trim() || 'Токени от урок'
      let successCount = 0

      if (mode === 'bulk') {
        // Bulk mode - same tokens for everyone
        for (const student of activeStudents) {
          if (bulkTokens > 0) {
            await addTokenTransaction.mutateAsync({
              studentId: student.id,
              studentName: student.name,
              type: 'teacher_bonus',
              amount: bulkTokens,
              description: `${description} (${selectedGroup?.name || 'Урок'})`,
            })
            successCount++
          }
        }
      } else {
        // Individual mode - different tokens per student
        for (const entry of studentTokens.values()) {
          if (entry.tokens > 0) {
            await addTokenTransaction.mutateAsync({
              studentId: entry.student.id,
              studentName: entry.student.name,
              type: 'teacher_bonus',
              amount: entry.tokens,
              description: `${description} (${selectedGroup?.name || 'Урок'})`,
            })
            successCount++
          }
        }
      }

      toast.success(`Начислени ${totalTokens} токена на ${successCount} ученика!`)
      onComplete?.()
      onClose()
    } catch (error) {
      console.error('Error adding tokens:', error)
      toast.error('Грешка при начисляване на токените')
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
        <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-gradient-to-r from-amber-500 to-yellow-500">
          <div className="flex items-center gap-3 text-white">
            <Coins className="w-6 h-6" />
            <div>
              <h2 className="text-lg font-semibold">Токени от урок</h2>
              <p className="text-sm text-amber-100">Награди ученици с токени</p>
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
          {/* Group Selection */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <Users className="w-4 h-4 text-blue-500" />
              Избери група
            </label>
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent transition bg-gray-50"
            >
              <option value="">-- Избери група --</option>
              {activeGroups.map((group: Group) => (
                <option key={group.id} value={group.name}>
                  {group.name} ({group.currentStudents || 0} ученика)
                </option>
              ))}
            </select>
          </div>

          {/* Mode Toggle - only show if group selected */}
          {selectedGroupId && activeStudents.length > 0 && (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Режим</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setMode('bulk')}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-medium transition ${
                      mode === 'bulk'
                        ? 'bg-amber-500 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    Групово
                  </button>
                  <button
                    onClick={() => setMode('individual')}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-medium transition ${
                      mode === 'individual'
                        ? 'bg-amber-500 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    <User className="w-4 h-4" />
                    Индивидуално
                  </button>
                </div>
              </div>

              {/* Reason/Description */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                  <Target className="w-4 h-4 text-purple-500" />
                  Причина (опционално)
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Пример: Отлична работа по математика"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent transition bg-gray-50"
                />
              </div>

              {/* Bulk Mode */}
              {mode === 'bulk' && (
                <div className="space-y-3 p-4 bg-amber-50 rounded-xl border border-amber-200">
                  <label className="flex items-center gap-2 text-sm font-medium text-amber-800">
                    <Sparkles className="w-4 h-4" />
                    Токени за всички
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setBulkTokens(Math.max(0, bulkTokens - 5))}
                      className="w-10 h-10 flex items-center justify-center bg-white border border-amber-200 rounded-xl hover:bg-amber-100 transition"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      value={bulkTokens}
                      onChange={(e) => setBulkTokens(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-24 text-center font-bold text-2xl border border-amber-200 rounded-xl py-2 bg-white"
                      min="0"
                    />
                    <button
                      type="button"
                      onClick={() => setBulkTokens(bulkTokens + 5)}
                      className="w-10 h-10 flex items-center justify-center bg-white border border-amber-200 rounded-xl hover:bg-amber-100 transition"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    <span className="text-amber-600 font-medium">токена</span>
                  </div>
                  <p className="text-sm text-amber-700">
                    {activeStudents.length} ученика × {bulkTokens} ={' '}
                    <strong>{totalTokens} токена</strong>
                  </p>
                </div>
              )}

              {/* Individual Mode */}
              {mode === 'individual' && (
                <div className="space-y-3">
                  {/* Quick set buttons */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm text-gray-500">Бързо:</span>
                    {[5, 10, 15, 20].map((value) => (
                      <button
                        key={value}
                        onClick={() => setAllToValue(value)}
                        className="px-3 py-1 text-xs font-medium bg-gray-100 hover:bg-gray-200 rounded-lg transition"
                      >
                        Всички +{value}
                      </button>
                    ))}
                    <button
                      onClick={() => setAllToValue(0)}
                      className="px-3 py-1 text-xs font-medium bg-gray-100 hover:bg-red-100 text-red-600 rounded-lg transition"
                    >
                      Изчисти
                    </button>
                  </div>

                  {/* Student list with individual inputs */}
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {studentsLoading ? (
                      <div className="text-center py-8 text-gray-500">Зареждане...</div>
                    ) : (
                      Array.from(studentTokens.values()).map(({ student, tokens }) => (
                        <div
                          key={student.id}
                          className={`flex items-center gap-3 p-3 rounded-xl border-2 transition ${
                            tokens > 0
                              ? 'bg-amber-50 border-amber-300'
                              : 'bg-gray-50 border-gray-200'
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <span className="font-medium text-gray-900 block truncate">
                              {student.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setStudentTokenValue(student.id, tokens - 1)}
                              className="w-8 h-8 flex items-center justify-center bg-white border border-gray-200 rounded-lg hover:bg-gray-100 transition"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              value={tokens}
                              onChange={(e) =>
                                setStudentTokenValue(student.id, parseInt(e.target.value) || 0)
                              }
                              className="w-16 text-center font-bold border border-gray-200 rounded-lg py-1 bg-white"
                              min="0"
                            />
                            <button
                              type="button"
                              onClick={() => setStudentTokenValue(student.id, tokens + 1)}
                              className="w-8 h-8 flex items-center justify-center bg-white border border-gray-200 rounded-lg hover:bg-gray-100 transition"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          {tokens > 0 && (
                            <span className="text-amber-600 font-medium text-sm">+{tokens}</span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Summary */}
              {totalTokens > 0 && (
                <div className="p-4 bg-gradient-to-r from-amber-100 to-yellow-100 rounded-xl border border-amber-200">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-500 rounded-lg">
                      <Zap className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <span className="text-lg font-bold text-amber-800">{totalTokens} токена</span>
                      <p className="text-sm text-amber-600">
                        за {studentsWithTokens} ученика от {selectedGroup?.name}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* No students message */}
          {selectedGroupId && !studentsLoading && activeStudents.length === 0 && (
            <div className="p-4 bg-gray-50 rounded-xl text-center text-gray-500">
              Няма активни ученици в тази група
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-gray-100 bg-gray-50">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:text-gray-900 transition"
          >
            Отказ
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || !selectedGroupId || totalTokens === 0}
            className="flex items-center gap-2 px-6 py-2 bg-amber-500 text-white rounded-xl hover:bg-amber-600 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Coins className="w-5 h-5" />
            {isSubmitting
              ? 'Начисляване...'
              : `Начисли ${totalTokens > 0 ? totalTokens : ''} токена`}
          </button>
        </div>
      </div>
    </div>
  )
}
