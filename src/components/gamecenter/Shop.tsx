/**
 * Shop Component - Token Redemption
 *
 * Allows teachers to redeem (spend) student tokens for physical rewards.
 * The rewards are given physically - this just tracks the token deduction.
 *
 * Features:
 * - Filter by group or individual students
 * - Search by name
 * - Show all students (not just those with tokens)
 * - Fetch token balances directly from game profiles
 *
 * @security Only teachers and admins can redeem tokens
 */

import { useState, useMemo, useEffect } from 'react'
import {
  Coins,
  Search,
  Minus,
  Plus,
  Check,
  X,
  Gift,
  Sparkles,
  Users,
  AlertCircle,
  User,
  ChevronDown,
  Filter,
} from 'lucide-react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { useStudents } from '@/hooks/useStudents'
import { getStudentGroups } from '@/hooks/studentHelpers'
import { useGroups } from '@/hooks/useGroups'
import { useSpendTokens } from '@/hooks/useTokenTransactions'
import { COLLECTIONS, SUBCOLLECTIONS } from '@/lib/collections'
import type { Student, StudentGameProfile } from '@/types'

// Type for student with token data
interface StudentWithTokens extends Student {
  tokens: number
  hasGameProfile: boolean
}

export default function Shop() {
  const { students, loading: studentsLoading } = useStudents()
  const { groups, loading: groupsLoading } = useGroups()
  const spendTokens = useSpendTokens()

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedGroup, setSelectedGroup] = useState<string>('all') // 'all', 'individual', or group name
  const [selectedStudent, setSelectedStudent] = useState<StudentWithTokens | null>(null)
  const [redeemAmount, setRedeemAmount] = useState(10)
  const [rewardNote, setRewardNote] = useState('')
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [showGroupDropdown, setShowGroupDropdown] = useState(false)

  // Token balances cache
  const [tokenBalances, setTokenBalances] = useState<Record<string, number>>({})
  const [loadingTokens, setLoadingTokens] = useState(true)

  // Fetch token balances for all active students
  useEffect(() => {
    const fetchTokenBalances = async () => {
      if (!students || students.length === 0) {
        setLoadingTokens(false)
        return
      }

      setLoadingTokens(true)
      const balances: Record<string, number> = {}

      const activeStudents = students.filter((s) => s.status === 'active' && !s.isDeleted)

      // Fetch in parallel (batches of 10 to avoid overwhelming)
      const batchSize = 10
      for (let i = 0; i < activeStudents.length; i += batchSize) {
        const batch = activeStudents.slice(i, i + batchSize)
        await Promise.all(
          batch.map(async (student) => {
            try {
              const profileRef = doc(
                db,
                COLLECTIONS.STUDENTS,
                student.id,
                SUBCOLLECTIONS.GAME_PROFILE,
                'default'
              )
              const profileSnap = await getDoc(profileRef)
              if (profileSnap.exists()) {
                const data = profileSnap.data() as StudentGameProfile
                balances[student.id] = data.tokens || 0
              } else {
                balances[student.id] = 0
              }
            } catch (error) {
              console.error(`Error fetching tokens for ${student.id}:`, error)
              balances[student.id] = 0
            }
          })
        )
      }

      setTokenBalances(balances)
      setLoadingTokens(false)
    }

    void fetchTokenBalances()
  }, [students])

  // Get unique group names from groups collection
  const groupNames = useMemo(() => {
    if (!groups) {
      return []
    }
    return groups
      .filter((g) => g.status === 'active')
      .map((g) => g.name)
      .sort((a, b) => a.localeCompare(b, 'bg'))
  }, [groups])

  // Filter students by search and group
  const filteredStudents = useMemo(() => {
    if (!students) {
      return []
    }

    let result: StudentWithTokens[] = students
      .filter((s) => s.status === 'active' && !s.isDeleted)
      .map((s) => ({
        ...s,
        tokens: tokenBalances[s.id] || 0,
        hasGameProfile: tokenBalances[s.id] !== undefined,
      }))

    // Filter by group
    if (selectedGroup === 'individual') {
      result = result.filter((s) => getStudentGroups(s).length === 0)
    } else if (selectedGroup !== 'all') {
      result = result.filter((s) => getStudentGroups(s).includes(selectedGroup))
    }

    // Filter by search
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim()
      result = result.filter((s) => s.name.toLowerCase().includes(term))
    }

    // Sort: students with tokens first, then by name
    result.sort((a, b) => {
      if (a.tokens > 0 && b.tokens === 0) {
        return -1
      }
      if (a.tokens === 0 && b.tokens > 0) {
        return 1
      }
      return a.name.localeCompare(b.name, 'bg')
    })

    return result
  }, [students, tokenBalances, selectedGroup, searchTerm])

  // Count students per filter option
  const studentCounts = useMemo((): Record<string, number> => {
    if (!students) {
      return { all: 0, individual: 0 }
    }

    const activeStudents = students.filter((s) => s.status === 'active' && !s.isDeleted)
    const individualCount = activeStudents.filter((s) => getStudentGroups(s).length === 0).length

    const counts: Record<string, number> = {
      all: activeStudents.length,
      individual: individualCount,
    }

    groupNames.forEach((name) => {
      counts[name] = activeStudents.filter((s) => getStudentGroups(s).includes(name)).length
    })

    return counts
  }, [students, groupNames])

  // Current student's tokens
  const studentTokens = selectedStudent?.tokens ?? 0
  const canRedeem = selectedStudent && redeemAmount > 0 && redeemAmount <= studentTokens

  // Handle redemption
  const handleRedeem = async () => {
    if (!selectedStudent || !canRedeem) {
      return
    }

    try {
      await spendTokens.mutateAsync({
        studentId: selectedStudent.id,
        studentName: selectedStudent.name,
        amount: redeemAmount,
        itemName: rewardNote || 'Награда',
      })

      // Update local token balance
      setTokenBalances((prev) => ({
        ...prev,
        [selectedStudent.id]: (prev[selectedStudent.id] || 0) - redeemAmount,
      }))

      // Reset
      setShowConfirmation(false)
      setRedeemAmount(10)
      setRewardNote('')
      setSelectedStudent(null)
    } catch {
      // Error handled by hook
    }
  }

  // Quick amount buttons
  const quickAmounts = [5, 10, 25, 50]

  // Get display name for current filter
  const getFilterDisplayName = () => {
    if (selectedGroup === 'all') {
      return 'Всички ученици'
    }
    if (selectedGroup === 'individual') {
      return 'Индивидуални'
    }
    return selectedGroup
  }

  const isLoading = studentsLoading || groupsLoading || loadingTokens

  return (
    <div className="space-y-4">
      {/* Info Banner */}
      <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <Gift className="w-5 h-5 text-purple-600 mt-0.5" />
          <div>
            <h3 className="font-medium text-purple-900">Осребряване на токени</h3>
            <p className="text-sm text-purple-700 mt-1">
              Избери ученик и въведи брой токени за награда. Наградата се дава физически.
            </p>
          </div>
        </div>
      </div>

      {/* Student Selection */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-gray-500" />
            Избери ученик
          </h3>
        </div>

        <div className="p-4 space-y-3">
          {/* Filter by Group Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowGroupDropdown(!showGroupDropdown)}
              className="w-full flex items-center justify-between px-4 py-2.5 bg-gray-50 rounded-xl border border-gray-200 hover:border-gray-300 transition"
            >
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-gray-500" />
                <span className="font-medium text-gray-900">{getFilterDisplayName()}</span>
                <span className="text-sm text-gray-500">({studentCounts[selectedGroup] || 0})</span>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-gray-400 transition-transform ${showGroupDropdown ? 'rotate-180' : ''}`}
              />
            </button>

            {showGroupDropdown && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowGroupDropdown(false)} />
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-20 max-h-64 overflow-y-auto">
                  {/* All Students */}
                  <button
                    onClick={() => {
                      setSelectedGroup('all')
                      setShowGroupDropdown(false)
                    }}
                    className={`w-full px-4 py-2.5 text-left hover:bg-gray-50 flex items-center justify-between ${
                      selectedGroup === 'all' ? 'bg-purple-50 text-purple-700' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      <span>Всички ученици</span>
                    </div>
                    <span className="text-sm text-gray-500">{studentCounts.all}</span>
                  </button>

                  {/* Individual Students */}
                  <button
                    onClick={() => {
                      setSelectedGroup('individual')
                      setShowGroupDropdown(false)
                    }}
                    className={`w-full px-4 py-2.5 text-left hover:bg-gray-50 flex items-center justify-between border-t border-gray-100 ${
                      selectedGroup === 'individual' ? 'bg-purple-50 text-purple-700' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4" />
                      <span>Индивидуални</span>
                    </div>
                    <span className="text-sm text-gray-500">{studentCounts.individual}</span>
                  </button>

                  {/* Divider */}
                  {groupNames.length > 0 && (
                    <div className="px-4 py-2 text-xs font-medium text-gray-500 uppercase tracking-wider bg-gray-50 border-t border-gray-100">
                      Групи
                    </div>
                  )}

                  {/* Groups */}
                  {groupNames.map((groupName) => (
                    <button
                      key={groupName}
                      onClick={() => {
                        setSelectedGroup(groupName)
                        setShowGroupDropdown(false)
                      }}
                      className={`w-full px-4 py-2.5 text-left hover:bg-gray-50 flex items-center justify-between ${
                        selectedGroup === groupName ? 'bg-purple-50 text-purple-700' : ''
                      }`}
                    >
                      <span>{groupName}</span>
                      <span className="text-sm text-gray-500">{studentCounts[groupName] || 0}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Търси по име..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 rounded-xl border border-gray-200 focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            />
          </div>

          {/* Student List */}
          {isLoading ? (
            <div className="text-center py-8">
              <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <p className="text-gray-500">Зареждане...</p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="text-center py-8">
              <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">
                {searchTerm ? 'Няма намерени ученици' : 'Няма ученици в тази група'}
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {filteredStudents.map((student) => {
                const isSelected = selectedStudent?.id === student.id

                return (
                  <button
                    key={student.id}
                    onClick={() => {
                      setSelectedStudent(student)
                      setRedeemAmount(Math.min(10, student.tokens || 1))
                    }}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl transition ${
                      isSelected
                        ? 'bg-purple-100 border-2 border-purple-500'
                        : 'bg-gray-50 border-2 border-transparent hover:bg-gray-100'
                    }`}
                  >
                    {/* Avatar */}
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white ${
                        isSelected
                          ? 'bg-purple-500'
                          : 'bg-gradient-to-br from-amber-400 to-orange-500'
                      }`}
                    >
                      {student.name.charAt(0)}
                    </div>

                    {/* Info */}
                    <div className="flex-1 text-left min-w-0">
                      <p className="font-medium text-gray-900 truncate">{student.name}</p>
                      <p className="text-xs text-gray-500 truncate">
                        {student.group || 'Индивидуален'}
                      </p>
                    </div>

                    {/* Token Balance */}
                    <div
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold ${
                        student.tokens > 0
                          ? isSelected
                            ? 'bg-purple-200 text-purple-800'
                            : 'bg-amber-100 text-amber-700'
                          : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      <Coins className="w-4 h-4" />
                      {student.tokens}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Redemption Form - Only shows when student is selected */}
      {selectedStudent && (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-gray-100 bg-gradient-to-r from-amber-50 to-orange-50">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-gray-900">{selectedStudent.name}</h3>
                <p className="text-sm text-gray-600">Налични токени</p>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 bg-amber-100 rounded-xl">
                <Coins className="w-5 h-5 text-amber-600" />
                <span className="text-2xl font-bold text-amber-700">{studentTokens}</span>
              </div>
            </div>
          </div>

          {studentTokens === 0 ? (
            <div className="p-6 text-center">
              <AlertCircle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">Този ученик няма токени за осребряване</p>
            </div>
          ) : (
            <div className="p-4 space-y-4">
              {/* Quick Amount Buttons */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Бърз избор</label>
                <div className="flex gap-2 flex-wrap">
                  {quickAmounts.map((amount) => (
                    <button
                      key={amount}
                      onClick={() => setRedeemAmount(Math.min(amount, studentTokens))}
                      disabled={amount > studentTokens}
                      className={`px-4 py-2 rounded-lg font-medium transition ${
                        redeemAmount === amount
                          ? 'bg-purple-500 text-white'
                          : amount > studentTokens
                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {amount} 🪙
                    </button>
                  ))}
                  <button
                    onClick={() => setRedeemAmount(studentTokens)}
                    className={`px-4 py-2 rounded-lg font-medium transition ${
                      redeemAmount === studentTokens
                        ? 'bg-purple-500 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    Всички
                  </button>
                </div>
              </div>

              {/* Custom Amount */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Брой токени за осребряване
                </label>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setRedeemAmount(Math.max(1, redeemAmount - 5))}
                    className="w-12 h-12 flex items-center justify-center bg-gray-100 rounded-xl hover:bg-gray-200 transition"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <input
                    type="number"
                    value={redeemAmount}
                    onChange={(e) =>
                      setRedeemAmount(
                        Math.min(studentTokens, Math.max(1, parseInt(e.target.value) || 1))
                      )
                    }
                    className="flex-1 text-center text-2xl font-bold py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                  <button
                    onClick={() => setRedeemAmount(Math.min(studentTokens, redeemAmount + 5))}
                    className="w-12 h-12 flex items-center justify-center bg-gray-100 rounded-xl hover:bg-gray-200 transition"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-center text-sm text-gray-500 mt-2">
                  Остатък след осребряване: <strong>{studentTokens - redeemAmount}</strong> токена
                </p>
              </div>

              {/* Reward Note (optional) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Бележка за наградата (незадължително)
                </label>
                <input
                  type="text"
                  value={rewardNote}
                  onChange={(e) => setRewardNote(e.target.value)}
                  placeholder="Напр. Стикери, Бонбон, Игра..."
                  className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>

              {/* Insufficient tokens warning */}
              {redeemAmount > studentTokens && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700">
                  <AlertCircle className="w-5 h-5" />
                  <span className="text-sm">Недостатъчно токени!</span>
                </div>
              )}

              {/* Redeem Button */}
              <button
                onClick={() => setShowConfirmation(true)}
                disabled={!canRedeem || spendTokens.isPending}
                className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-purple-500 to-violet-600 text-white font-semibold rounded-xl hover:from-purple-600 hover:to-violet-700 transition disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-500/25"
              >
                <Sparkles className="w-5 h-5" />
                {spendTokens.isPending ? 'Обработване...' : `Осребри ${redeemAmount} токена`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Empty State - No student selected */}
      {!selectedStudent && !isLoading && filteredStudents.length > 0 && (
        <div className="bg-gray-50 rounded-xl p-8 text-center border-2 border-dashed border-gray-200">
          <Gift className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">Избери ученик от списъка за осребряване</p>
        </div>
      )}

      {/* Confirmation Modal */}
      {showConfirmation && selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="p-6 text-center">
              {/* Icon */}
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-purple-500 to-violet-600 flex items-center justify-center">
                <Gift className="w-8 h-8 text-white" />
              </div>

              {/* Title */}
              <h3 className="text-xl font-bold text-gray-900 mb-2">Потвърди осребряване</h3>

              {/* Details */}
              <div className="bg-gray-50 rounded-xl p-4 mb-4 text-left">
                <div className="flex justify-between mb-2">
                  <span className="text-gray-600">Ученик:</span>
                  <span className="font-medium">{selectedStudent.name}</span>
                </div>
                <div className="flex justify-between mb-2">
                  <span className="text-gray-600">Токени:</span>
                  <span className="font-bold text-purple-600">-{redeemAmount} 🪙</span>
                </div>
                {rewardNote && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Награда:</span>
                    <span className="font-medium">{rewardNote}</span>
                  </div>
                )}
                <div className="border-t border-gray-200 mt-3 pt-3 flex justify-between">
                  <span className="text-gray-600">Нов баланс:</span>
                  <span className="font-bold text-amber-600">
                    {studentTokens - redeemAmount} 🪙
                  </span>
                </div>
              </div>

              {/* Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={() => setShowConfirmation(false)}
                  className="flex-1 px-4 py-2.5 border-2 border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 transition flex items-center justify-center gap-2"
                >
                  <X className="w-4 h-4" />
                  Отказ
                </button>
                <button
                  onClick={handleRedeem}
                  disabled={spendTokens.isPending}
                  className="flex-1 px-4 py-2.5 bg-purple-500 text-white rounded-xl hover:bg-purple-600 transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  {spendTokens.isPending ? '...' : 'Потвърди'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
