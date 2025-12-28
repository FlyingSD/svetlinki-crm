/**
 * VerificationModal Component
 *
 * Modal for homework verification with two modes:
 * - "All OK" - Quick verify with parent's marked rows
 * - "Custom" - Teacher enters actual verified rows
 *
 * Calculates streak bonus and awards tokens.
 */

import { useState, useMemo } from 'react'
import {
  X,
  CheckCircle2,
  Coins,
  Flame,
  User,
  BookOpen,
  Minus,
  Plus,
  Edit3,
} from 'lucide-react'
import { doc, updateDoc, serverTimestamp, increment } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { useAuth } from '@/hooks/useAuth'
import { useGameSettings } from '@/hooks/useGameSettings'
import { useAddTokenTransaction } from '@/hooks/useTokenTransactions'
import { COLLECTIONS, SUBCOLLECTIONS } from '@/lib/collections'
import { calculateStreakBonus } from '@/utils/gamification'
import { formatDate } from '@/utils/formatters'
import type { PendingStudentVerification } from './PendingVerifications'
import toast from 'react-hot-toast'

interface VerificationModalProps {
  item: PendingStudentVerification | null
  isOpen: boolean
  onClose: () => void
  onComplete?: () => void
}

type Mode = 'select' | 'custom'

export default function VerificationModal({
  item,
  isOpen,
  onClose,
  onComplete,
}: VerificationModalProps) {
  const { user, userData } = useAuth()
  const { settings } = useGameSettings()
  const addTransaction = useAddTokenTransaction()

  const [mode, setMode] = useState<Mode>('select')
  const [customRows, setCustomRows] = useState<number>(0)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Reset state when modal opens
  const handleClose = () => {
    setMode('select')
    setCustomRows(0)
    onClose()
  }

  // Get data from item
  const student = item?.student
  const homework = item?.activeHomework
  const gameProfile = item?.gameProfile

  // Calculate tokens and bonuses
  const tokensPerRow = settings?.tokensPerHomeworkRow ?? 1
  const markedRows = homework?.markedRows ?? 0
  const bonusRows = homework?.bonusRows ?? 0
  const totalRows = homework?.totalRows ?? 0
  const totalMarked = markedRows + bonusRows // Total rows marked by parent (regular + bonus)
  const currentStreak = gameProfile?.currentStreak ?? 0

  // Calculate streak bonus based on current streak
  const streakBonus = useMemo(() => {
    if (!settings || currentStreak < 2) {return 0}
    return calculateStreakBonus(currentStreak, settings)
  }, [currentStreak, settings])

  // Calculate tokens for "all OK" mode (includes bonus rows)
  const allOkTokens = totalMarked * tokensPerRow
  const allOkTotal = allOkTokens + streakBonus

  // Calculate tokens for custom mode
  const customTokens = customRows * tokensPerRow
  const customTotal = customTokens + (customRows > 0 ? streakBonus : 0)

  // Handle "All OK" verification
  const handleAllOk = async () => {
    await handleVerification(totalMarked)
  }

  // Handle custom verification
  const handleCustomVerify = async () => {
    await handleVerification(customRows)
  }

  // Main verification logic
  const handleVerification = async (verifiedRows: number) => {
    if (!student || !homework || !user || !userData) {
      toast.error('Липсват данни')
      return
    }

    setIsSubmitting(true)

    try {
      const tokensEarned = verifiedRows * tokensPerRow
      const bonus = verifiedRows > 0 ? streakBonus : 0
      const totalTokens = tokensEarned + bonus

      // 1. Update student's game profile - clear pending tokens only
      // NOTE: Do NOT increment tokens here! addTransaction does that automatically.
      // Previously this caused DOUBLE token awarding.
      const profileRef = doc(
        db,
        COLLECTIONS.STUDENTS,
        student.id,
        SUBCOLLECTIONS.GAME_PROFILE,
        'default'
      )

      await updateDoc(profileRef, {
        // tokens: increment(totalTokens), // ← REMOVED: addTransaction already does this!
        pendingTokens: increment(-totalMarked), // Remove ALL pending tokens (regular + bonus)
        // totalEarned: increment(totalTokens), // ← REMOVED: addTransaction already does this!
        updatedAt: serverTimestamp(),
      })

      // 2. Clear activeHomework from student document
      const studentRef = doc(db, COLLECTIONS.STUDENTS, student.id)
      await updateDoc(studentRef, {
        activeHomework: null,
        updatedAt: serverTimestamp(),
      })

      // 3. Create token transaction record
      await addTransaction.mutateAsync({
        studentId: student.id,
        studentName: student.name,
        type: 'homework_row_completed',
        amount: totalTokens,
        description: `Домашно: ${verifiedRows}/${totalRows} реда${bonus > 0 ? ` + ${bonus} streak бонус` : ''}`,
        relatedHomeworkId: homework.id,
      })

      toast.success(`${student.name} получи ${totalTokens} токена! 🎉`)
      handleClose()
      onComplete?.()
    } catch (error) {
      console.error('Verification error:', error)
      toast.error('Грешка при верификация')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isOpen || !item || !student || !homework) {return null}

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-gradient-to-r from-amber-400 to-yellow-500">
          <div className="flex items-center gap-3 text-amber-900">
            <BookOpen className="w-6 h-6" />
            <h2 className="text-lg font-semibold">Проверка на домашно</h2>
          </div>
          <button
            onClick={handleClose}
            className="p-2 text-amber-900/80 hover:text-amber-900 hover:bg-white/20 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Student Info */}
          <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
            <div className="w-12 h-12 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full flex items-center justify-center text-white font-bold text-lg">
              {student.name.charAt(0)}
            </div>
            <div className="flex-1">
              <p className="font-medium text-gray-900">{student.name}</p>
              {student.group && (
                <p className="text-sm text-gray-500 flex items-center gap-1">
                  <User className="w-3 h-3" />
                  {student.group}
                </p>
              )}
            </div>
            {currentStreak > 0 && (
              <div className="flex items-center gap-1 px-2 py-1 bg-orange-100 rounded-lg text-orange-600">
                <Flame className="w-4 h-4 fill-orange-500" />
                <span className="font-bold">{currentStreak}</span>
              </div>
            )}
          </div>

          {/* Homework Info */}
          <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
            <p className="font-medium text-gray-800">{homework.title}</p>
            <div className="flex items-center justify-between mt-2">
              <span className="text-sm text-gray-600">Родител маркира:</span>
              <div className="text-right">
                <span className="font-bold text-amber-700">{markedRows}/{totalRows} реда</span>
                {bonusRows > 0 && (
                  <span className="ml-2 px-2 py-0.5 bg-purple-100 text-purple-700 text-xs rounded-full font-medium">
                    +{bonusRows} бонус
                  </span>
                )}
              </div>
            </div>
            {homework.dueDate && (
              <p className="text-xs text-gray-500 mt-1">
                Срок: {formatDate(homework.dueDate)}
              </p>
            )}
          </div>

          {/* Mode Selection */}
          {mode === 'select' && (
            <div className="space-y-3 pt-2">
              {/* All OK Button */}
              <button
                onClick={handleAllOk}
                disabled={isSubmitting}
                className="w-full p-4 bg-green-50 border-2 border-green-300 rounded-xl hover:border-green-500 hover:bg-green-100 transition disabled:opacity-50"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-8 h-8 text-green-600" />
                    <div className="text-left">
                      <p className="font-semibold text-green-700">
                        ✓ {markedRows}/{totalRows} РЕШЕНО
                        {bonusRows > 0 && (
                          <span className="text-purple-600"> +{bonusRows}</span>
                        )}
                      </p>
                      <p className="text-sm text-green-600">
                        Потвърди всичко
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center gap-1 text-amber-600">
                      <Coins className="w-5 h-5" />
                      <span className="text-xl font-bold">{allOkTotal}</span>
                    </div>
                    {(streakBonus > 0 || bonusRows > 0) && (
                      <p className="text-xs text-green-600">
                        {allOkTokens} реда{streakBonus > 0 ? ` + ${streakBonus} streak` : ''}
                      </p>
                    )}
                  </div>
                </div>
              </button>

              {/* Custom Button */}
              <button
                onClick={() => {
                  setCustomRows(totalMarked)
                  setMode('custom')
                }}
                className="w-full p-4 bg-gray-50 border-2 border-gray-200 rounded-xl hover:border-gray-400 hover:bg-gray-100 transition"
              >
                <div className="flex items-center gap-3">
                  <Edit3 className="w-6 h-6 text-gray-600" />
                  <div className="text-left">
                    <p className="font-semibold text-gray-700">✎ ДРУГ БРОЙ</p>
                    <p className="text-sm text-gray-500">
                      Въведи реално решени редове
                    </p>
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Custom Mode */}
          {mode === 'custom' && (
            <div className="space-y-4 pt-2">
              {/* Row counter */}
              <div className="p-4 bg-gray-50 rounded-xl">
                <p className="text-sm font-medium text-gray-700 mb-3">
                  Реално решени редове:
                </p>
                <div className="flex items-center justify-center gap-4">
                  <button
                    onClick={() => setCustomRows(Math.max(0, customRows - 1))}
                    className="w-12 h-12 flex items-center justify-center bg-white rounded-xl border-2 border-gray-200 hover:border-gray-400 transition"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <div className="w-20 h-14 flex items-center justify-center bg-white rounded-xl border-2 border-amber-400">
                    <span className="text-3xl font-bold text-gray-800">{customRows}</span>
                  </div>
                  <button
                    onClick={() => setCustomRows(Math.min(totalMarked, customRows + 1))}
                    className="w-12 h-12 flex items-center justify-center bg-white rounded-xl border-2 border-gray-200 hover:border-gray-400 transition"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-center text-sm text-gray-500 mt-2">
                  от {totalMarked} маркирани{bonusRows > 0 ? ` (вкл. ${bonusRows} бонус)` : ''}
                </p>
              </div>

              {/* Token calculation */}
              <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
                <div className="flex items-center justify-between">
                  <span className="text-gray-700">Редове × 1 токен:</span>
                  <span className="font-bold">{customTokens}</span>
                </div>
                {streakBonus > 0 && customRows > 0 && (
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-gray-700 flex items-center gap-1">
                      <Flame className="w-4 h-4 text-orange-500" />
                      Streak бонус ({currentStreak} дни):
                    </span>
                    <span className="font-bold text-orange-600">+{streakBonus}</span>
                  </div>
                )}
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-amber-300">
                  <span className="font-semibold text-gray-800">ОБЩО:</span>
                  <span className="text-xl font-bold text-amber-600">{customTotal} 🪙</span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setMode('select')}
                  className="flex-1 px-4 py-2.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition"
                >
                  Назад
                </button>
                <button
                  onClick={handleCustomVerify}
                  disabled={isSubmitting || customRows === 0}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-green-500 text-white rounded-lg hover:bg-green-600 transition disabled:opacity-50"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  {isSubmitting ? 'Запазване...' : `Потвърди ${customTotal} 🪙`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
