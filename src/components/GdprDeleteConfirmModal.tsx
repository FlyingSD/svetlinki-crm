/**
 * GdprDeleteConfirmModal — потвърждение за окончателно изтриване (GDPR чл.17)
 *
 * Изисква въвеждане на точното име на ученика преди изтриване.
 * Показва списък какво ще бъде изтрито/анонимизирано.
 */

import { useState } from 'react'
import { AlertTriangle, Trash2, X, Shield, CheckCircle } from 'lucide-react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import { useGdprHardDelete } from '@/hooks/useGdprHardDelete'
import type { Student, GdprDeleteResult } from '@/types'

interface GdprDeleteConfirmModalProps {
  student: Student
  onClose: () => void
  deletionRequestId?: string
}

export default function GdprDeleteConfirmModal({
  student,
  onClose,
  deletionRequestId,
}: GdprDeleteConfirmModalProps) {
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })
  const gdprDelete = useGdprHardDelete()

  const [confirmName, setConfirmName] = useState('')
  const [reason, setReason] = useState('')
  const [result, setResult] = useState<GdprDeleteResult | null>(null)

  const isNameMatch = confirmName.trim() === student.name.trim()
  const isProcessing = gdprDelete.isPending

  const handleDelete = async () => {
    if (!isNameMatch) {
      return
    }

    try {
      const deleteResult = await gdprDelete.mutateAsync({
        studentId: student.id,
        reason: reason.trim() || undefined,
        deletionRequestId,
      })
      setResult(deleteResult)
    } catch {
      // Error handled in hook
    }
  }

  // Success view
  if (result) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
        <div
          ref={modalRef}
          className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-green-600 to-emerald-600 px-6 py-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-6 h-6 text-white" />
                <h2 className="text-xl font-bold text-white">Изтриването завърши</h2>
              </div>
              <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-lg transition">
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
          </div>

          {/* Summary */}
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(result.summary).map(([key, value]) => (
                <div key={key} className="flex justify-between p-2 bg-gray-50 rounded-lg">
                  <span className="text-sm text-gray-600">{key}</span>
                  <span className="text-sm font-bold text-gray-900">{value}</span>
                </div>
              ))}
            </div>

            {result.errors.length > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
                <p className="text-sm font-medium text-amber-800 mb-1">Предупреждения:</p>
                {result.errors.map((err, i) => (
                  <p key={i} className="text-xs text-amber-700">
                    {err}
                  </p>
                ))}
              </div>
            )}

            <button
              onClick={onClose}
              className="w-full py-3 bg-gray-900 text-white rounded-xl font-medium hover:bg-gray-800 transition"
            >
              Затвори
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        ref={modalRef}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden"
      >
        {/* Gradient header (danger) */}
        <div className="bg-gradient-to-r from-red-600 to-orange-600 px-6 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Shield className="w-6 h-6 text-white" />
              <h2 className="text-xl font-bold text-white">GDPR изтриване</h2>
            </div>
            <button
              onClick={onClose}
              disabled={isProcessing}
              className="p-1 hover:bg-white/20 rounded-lg transition disabled:opacity-50"
            >
              <X className="w-5 h-5 text-white" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
          {/* Warning */}
          <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl">
            <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-bold text-red-800 mb-1">Това действие е НЕОБРАТИМО!</p>
              <p className="text-red-700">
                Всички данни на <strong>{student.name}</strong> ще бъдат окончателно изтрити или
                анонимизирани съгласно GDPR чл.17.
              </p>
            </div>
          </div>

          {/* What will be deleted */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider">
              Ще бъде изтрито:
            </h3>
            <ul className="text-sm text-gray-600 space-y-1.5 pl-4">
              <li className="flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5 text-red-400" />
                Присъствия, домашни, оценки
              </li>
              <li className="flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5 text-red-400" />
                Токени, отстъпки, планове за плащане
              </li>
              <li className="flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5 text-red-400" />
                Прикачени файлове (Storage)
              </li>
              <li className="flex items-center gap-2">
                <Trash2 className="w-3.5 h-3.5 text-red-400" />
                Игрови профил и урочна история
              </li>
            </ul>

            <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider mt-3">
              Ще бъде анонимизирано:
            </h3>
            <ul className="text-sm text-gray-600 space-y-1.5 pl-4">
              <li className="flex items-center gap-2">
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                Плащания (име → &quot;[ИЗТРИТ]&quot;)
              </li>
              <li className="flex items-center gap-2">
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                Журнал на действията
              </li>
            </ul>
          </div>

          {/* Confirm name input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Въведете името на ученика: <strong>{student.name}</strong>
            </label>
            <input
              type="text"
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              disabled={isProcessing}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500/20 focus:border-red-500 disabled:opacity-50"
              placeholder={student.name}
              autoFocus
            />
          </div>

          {/* Reason (optional) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Причина (по избор)
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={isProcessing}
              rows={2}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500/20 focus:border-red-500 disabled:opacity-50 resize-none"
              placeholder="GDPR заявка от родител..."
            />
          </div>
        </div>

        {/* Sticky footer */}
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex gap-3">
          <button
            onClick={onClose}
            disabled={isProcessing}
            className="flex-1 py-3 bg-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-300 transition disabled:opacity-50"
          >
            Отказ
          </button>
          <button
            onClick={handleDelete}
            disabled={!isNameMatch || isProcessing}
            className="flex-1 py-3 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isProcessing ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                Изтрий окончателно
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
