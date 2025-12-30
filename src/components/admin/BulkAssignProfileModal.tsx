/**
 * 📹 BulkAssignProfileModal - Assign video profile to multiple students
 *
 * Features:
 * - Filter by group, age, current profile
 * - Search by name
 * - Select all / deselect all
 * - Bulk assign with progress
 */

import { useState, useMemo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import { X, Users, Search, Filter, Check, CheckSquare, Square } from 'lucide-react'
import { useAssignProfileToStudents, useVideoProfiles } from '@/hooks/useVideoSystem'
import { useStudents } from '@/hooks/useStudents'
import { useGroups } from '@/hooks/useGroups'
import type { VideoAccessProfile } from '@/types'

interface BulkAssignProfileModalProps {
  profile: VideoAccessProfile
  onClose: () => void
}

export default function BulkAssignProfileModal({ profile, onClose }: BulkAssignProfileModalProps) {
  // Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const assignProfile = useAssignProfileToStudents()
  const { students, loading: studentsLoading } = useStudents()
  const { groups, loading: groupsLoading } = useGroups()
  const { profiles } = useVideoProfiles()

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedGroup, setSelectedGroup] = useState<string>('')
  const [selectedCurrentProfile, setSelectedCurrentProfile] = useState<string>('')

  // Selected students
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set())

  // Get active students only
  const activeStudents = useMemo(() => {
    return students.filter((s) => !s.isDeleted && s.status === 'active')
  }, [students])

  // Filter students
  const filteredStudents = useMemo(() => {
    let filtered = activeStudents

    // Search by name
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtered = filtered.filter((s) => s.name.toLowerCase().includes(term))
    }

    // Filter by group
    if (selectedGroup) {
      filtered = filtered.filter((s) => s.groups?.includes(selectedGroup) || s.group === selectedGroup)
    }

    // Filter by current profile
    if (selectedCurrentProfile === 'none') {
      filtered = filtered.filter((s) => !s.videoProfileId)
    } else if (selectedCurrentProfile) {
      filtered = filtered.filter((s) => s.videoProfileId === selectedCurrentProfile)
    }

    return filtered.sort((a, b) => a.name.localeCompare(b.name, 'bg'))
  }, [activeStudents, searchTerm, selectedGroup, selectedCurrentProfile])

  // Get profile name by ID
  const getProfileName = (profileId: string | undefined) => {
    if (!profileId) {return 'Няма профил'}
    const p = profiles.find((pr) => pr.id === profileId)
    return p?.name || 'Неизвестен'
  }

  // Get group name
  const getGroupName = (groupId: string) => {
    const g = groups.find((gr) => gr.id === groupId)
    return g?.name || groupId
  }

  // Toggle student selection
  const toggleStudent = (studentId: string) => {
    setSelectedStudentIds((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(studentId)) {
        newSet.delete(studentId)
      } else {
        newSet.add(studentId)
      }
      return newSet
    })
  }

  // Select all filtered
  const selectAll = () => {
    setSelectedStudentIds(new Set(filteredStudents.map((s) => s.id)))
  }

  // Deselect all
  const deselectAll = () => {
    setSelectedStudentIds(new Set())
  }

  // Handle submit
  const handleSubmit = async () => {
    if (selectedStudentIds.size === 0) {return}

    await assignProfile.mutateAsync({
      profileId: profile.id,
      studentIds: Array.from(selectedStudentIds),
    })

    onClose()
  }

  const isLoading = assignProfile.isPending || studentsLoading || groupsLoading

  const allSelected = filteredStudents.length > 0 && filteredStudents.every((s) => selectedStudentIds.has(s.id))

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-assign-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl max-h-[90dvh] overflow-hidden animate-scale-in flex flex-col focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Header */}
        <div className="bg-gradient-to-r from-violet-500 to-purple-500 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
              <Users className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 id="bulk-assign-modal-title" className="text-xl font-bold text-white">
                Приложи профил към ученици
              </h2>
              <p className="text-white/80 text-sm">
                Профил: <strong>{profile.name}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-xl transition-colors"
          >
            <X className="w-6 h-6 text-white" />
          </button>
        </div>

        {/* Filters */}
        <div className="p-4 bg-white border-b border-gray-200 space-y-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Търси по име..."
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all bg-gray-50"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Filter Dropdowns */}
          <div className="flex flex-wrap gap-3">
            {/* Group Filter */}
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-400" />
              <select
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:border-transparent bg-white"
                value={selectedGroup}
                onChange={(e) => setSelectedGroup(e.target.value)}
              >
                <option value="">Всички групи</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Current Profile Filter */}
            <select
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:border-transparent bg-white"
              value={selectedCurrentProfile}
              onChange={(e) => setSelectedCurrentProfile(e.target.value)}
            >
              <option value="">Всички профили</option>
              <option value="none">Без профил</option>
              {profiles
                .filter((p) => p.id !== profile.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </div>
        </div>

        {/* Student List */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* Select All / Stats */}
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={allSelected ? deselectAll : selectAll}
              className="flex items-center gap-2 text-sm text-violet-600 hover:text-violet-700 font-medium"
            >
              {allSelected ? (
                <>
                  <CheckSquare className="w-5 h-5" />
                  Размаркирай всички
                </>
              ) : (
                <>
                  <Square className="w-5 h-5" />
                  Избери всички ({filteredStudents.length})
                </>
              )}
            </button>
            <span className="text-sm text-gray-500">
              {selectedStudentIds.size} избрани
            </span>
          </div>

          {/* Students Grid */}
          {studentsLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Users className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>Няма намерени ученици</p>
              <p className="text-sm mt-1">Опитайте с различни филтри</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredStudents.map((student) => {
                const isSelected = selectedStudentIds.has(student.id)
                const hasCurrentProfile = student.videoProfileId === profile.id

                return (
                  <label
                    key={student.id}
                    className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                      hasCurrentProfile
                        ? 'bg-emerald-50 border-emerald-200 opacity-75'
                        : isSelected
                        ? 'bg-violet-50 border-violet-300'
                        : 'bg-white border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected || hasCurrentProfile}
                      disabled={hasCurrentProfile}
                      onChange={() => toggleStudent(student.id)}
                      className="w-5 h-5 text-violet-500 rounded focus:ring-violet-500 disabled:opacity-50"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-900 truncate">{student.name}</span>
                        {hasCurrentProfile && (
                          <span className="flex items-center gap-1 px-2 py-0.5 bg-emerald-100 text-emerald-700 text-xs rounded-full">
                            <Check className="w-3 h-3" />
                            Вече има този профил
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-gray-500">
                        {student.groups?.length > 0 && (
                          <span>{student.groups.map((g) => getGroupName(g)).join(', ')}</span>
                        )}
                        {student.group && !student.groups?.includes(student.group) && (
                          <span>{getGroupName(student.group)}</span>
                        )}
                        <span className="text-gray-300">|</span>
                        <span
                          className={
                            student.videoProfileId
                              ? 'text-violet-600'
                              : 'text-gray-400 italic'
                          }
                        >
                          {getProfileName(student.videoProfileId)}
                        </span>
                      </div>
                    </div>
                  </label>
                )
              })}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="sticky bottom-0 z-20 bg-white border-t border-gray-200 px-6 py-4 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium"
          >
            Отказ
          </button>
          <button
            onClick={handleSubmit}
            disabled={isLoading || selectedStudentIds.size === 0}
            className="flex-1 px-6 py-3 bg-gradient-to-r from-violet-500 to-purple-500 text-white rounded-xl hover:from-violet-600 hover:to-purple-600 transition-all font-medium shadow-lg shadow-violet-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {assignProfile.isPending ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Приложи...
              </>
            ) : (
              <>
                <Check className="w-5 h-5" />
                Приложи на {selectedStudentIds.size} ученика
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
