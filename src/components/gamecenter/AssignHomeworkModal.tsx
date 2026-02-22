/**
 * AssignHomeworkModal - Директно задаване на домашно от GameCenter
 *
 * Workflow:
 * 1. Учител избира група
 * 2. Пише условие/бележка (description)
 * 3. Задава брой редове
 * 4. Задава краен срок
 * 5. Submit -> activeHomework се сетва на всички ученици от групата
 */

import { useState, useEffect, useMemo } from 'react'
import {
  X,
  Users,
  BookOpen,
  Minus,
  Plus,
  Save,
  Calendar,
  FileText,
  Flame,
  AlertCircle,
} from 'lucide-react'
import { doc, writeBatch, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { useGroups } from '@/hooks/useGroups'
import { useStudentsByGroup } from '@/hooks/useStudents'
import { useGameSettings } from '@/hooks/useGameSettings'
import { useAuth } from '@/hooks/useAuth'
import { COLLECTIONS } from '@/lib/collections'
import type { ActiveHomework, Group } from '@/types'
import toast from 'react-hot-toast'

interface AssignHomeworkModalProps {
  isOpen: boolean
  onClose: () => void
  onComplete?: () => void
}

export default function AssignHomeworkModal({
  isOpen,
  onClose,
  onComplete,
}: AssignHomeworkModalProps) {
  const { user, userData } = useAuth()
  const { groups, loading: groupsLoading } = useGroups()
  const { settings } = useGameSettings()

  // State
  const [selectedGroupId, setSelectedGroupId] = useState<string>('')
  const [description, setDescription] = useState('')
  const [homeworkRows, setHomeworkRows] = useState(30)
  const [dueDate, setDueDate] = useState(() => {
    const date = new Date()
    date.setDate(date.getDate() + 7) // Default: 7 дни напред
    return date.toISOString().split('T')[0]
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Get students for selected group
  const { students: groupStudents, loading: studentsLoading } = useStudentsByGroup(selectedGroupId)

  // Filter active groups only
  const activeGroups = useMemo(() => {
    return groups?.filter((g: Group) => g.status === 'active') || []
  }, [groups])

  // Selected group object
  const selectedGroup = useMemo(() => {
    return activeGroups.find((g: Group) => g.id === selectedGroupId || g.name === selectedGroupId)
  }, [activeGroups, selectedGroupId])

  // Calculate potential tokens
  const tokensPerRow = settings?.tokensPerHomeworkRow || 1
  const activeStudentsCount = groupStudents?.filter((s) => s.status === 'active').length || 0
  const potentialTokens = homeworkRows * tokensPerRow * activeStudentsCount

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedGroupId('')
      setDescription('')
      setHomeworkRows(30)
      const date = new Date()
      date.setDate(date.getDate() + 7)
      setDueDate(date.toISOString().split('T')[0])
    }
  }, [isOpen])

  const handleSubmit = async () => {
    if (!user || !userData) {
      toast.error('Не сте влезли в системата')
      return
    }

    if (!selectedGroupId) {
      toast.error('Моля изберете група')
      return
    }

    if (!description.trim()) {
      toast.error('Моля въведете условие за домашното')
      return
    }

    const activeStudents = groupStudents?.filter((s) => s.status === 'active') || []
    if (activeStudents.length === 0) {
      toast.error('Няма активни ученици в избраната група')
      return
    }

    setIsSubmitting(true)

    try {
      const today = new Date()
      const dueDateObj = new Date(dueDate)
      const batch = writeBatch(db)

      // Assign homework to each active student in the group
      for (const student of activeStudents) {
        const studentRef = doc(db, COLLECTIONS.STUDENTS, student.id)
        const homeworkId = `hw_${student.id}_${Date.now()}`

        const activeHomework: ActiveHomework = {
          id: homeworkId,
          title: `${homeworkRows} реда домашно`,
          description: description.trim(),
          totalRows: homeworkRows,
          markedRows: 0,
          assignedDate: today,
          dueDate: dueDateObj,
          lessonBefore: 0,
          lessonAfter: 1,
          groupId: selectedGroup?.id || selectedGroupId,
          groupName: selectedGroup?.name || selectedGroupId,
        }

        batch.update(studentRef, {
          activeHomework,
          updatedAt: serverTimestamp(),
        })
      }

      await batch.commit()

      toast.success(
        `Домашно зададено на ${activeStudents.length} ученика от ${selectedGroup?.name || selectedGroupId}!`
      )

      onComplete?.()
      onClose()
    } catch (error) {
      console.error('Error assigning homework:', error)
      toast.error('Грешка при задаване на домашното')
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
        <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-gradient-to-r from-orange-500 to-amber-500">
          <div className="flex items-center gap-3 text-white">
            <BookOpen className="w-6 h-6" />
            <div>
              <h2 className="text-lg font-semibold">Създай домашно</h2>
              <p className="text-sm text-orange-100">Задай домашно на група</p>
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
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent transition bg-gray-50"
              disabled={groupsLoading}
            >
              <option value="">-- Избери група --</option>
              {activeGroups.map((group: Group) => (
                <option key={group.id} value={group.name}>
                  {group.name} ({group.currentStudents || 0} ученика)
                </option>
              ))}
            </select>
          </div>

          {/* Students preview */}
          {selectedGroupId && (
            <div className="p-3 bg-blue-50 rounded-xl border border-blue-200">
              <div className="flex items-center gap-2 text-blue-800">
                <Users className="w-4 h-4" />
                <span className="text-sm font-medium">
                  {studentsLoading
                    ? 'Зареждане...'
                    : `${activeStudentsCount} активни ученика в групата`}
                </span>
              </div>
              {activeStudentsCount === 0 && !studentsLoading && (
                <p className="text-xs text-blue-600 mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  Няма активни ученици в тази група
                </p>
              )}
            </div>
          )}

          {/* Description (условие) */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <FileText className="w-4 h-4 text-purple-500" />
              Условие / Бележка
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Пример: За тази седмица трябва да решите 30 реда задачи от страница 45..."
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent transition bg-gray-50 min-h-[100px] resize-y"
            />
            <p className="text-xs text-gray-500">
              Това условие ще се показва на родителите в Parent Portal
            </p>
          </div>

          {/* Rows input */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <BookOpen className="w-4 h-4 text-orange-500" />
              Брой редове
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setHomeworkRows(Math.max(1, homeworkRows - 5))}
                className="w-10 h-10 flex items-center justify-center bg-gray-100 border border-gray-200 rounded-xl hover:bg-gray-200 transition"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="number"
                value={homeworkRows}
                onChange={(e) => setHomeworkRows(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-20 text-center font-bold text-xl border border-gray-200 rounded-xl py-2"
                min="1"
              />
              <button
                type="button"
                onClick={() => setHomeworkRows(homeworkRows + 5)}
                className="w-10 h-10 flex items-center justify-center bg-gray-100 border border-gray-200 rounded-xl hover:bg-gray-200 transition"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Due Date */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <Calendar className="w-4 h-4 text-green-500" />
              Краен срок
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent transition bg-gray-50"
            />
          </div>

          {/* Summary */}
          {selectedGroupId && activeStudentsCount > 0 && (
            <div className="p-4 bg-orange-50 rounded-xl border border-orange-200">
              <div className="flex items-center gap-2 text-orange-800">
                <Flame className="w-5 h-5" />
                <span className="font-medium">
                  {activeStudentsCount} ученика × {homeworkRows} реда = до {potentialTokens} токена
                </span>
              </div>
              <p className="text-xs text-orange-600 mt-1">+ streak бонуси при редовно решаване</p>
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
            disabled={
              isSubmitting || !selectedGroupId || !description.trim() || activeStudentsCount === 0
            }
            className="flex items-center gap-2 px-6 py-2 bg-orange-500 text-white rounded-xl hover:bg-orange-600 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-5 h-5" />
            {isSubmitting ? 'Задаване...' : 'Задай домашно'}
          </button>
        </div>
      </div>
    </div>
  )
}
