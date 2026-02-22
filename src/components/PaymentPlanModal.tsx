import { useState, useEffect, memo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import {
  X,
  Plus,
  Trash2,
  Calendar as Cal,
  CreditCard,
  User,
  FileText,
  ListOrdered,
  DollarSign,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAddPaymentPlan } from '@/hooks/usePaymentPlans'
import { useStudents } from '@/hooks/useStudents'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { PaymentPlan, Installment } from '@/types'
import { timestampToDate } from '@/utils/formatters'

interface PaymentPlanModalProps {
  isOpen: boolean
  onClose: () => void
  studentId?: string
}

function PaymentPlanModal({ isOpen, onClose, studentId }: PaymentPlanModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen, onClose })

  const { students } = useStudents()
  const addPaymentPlan = useAddPaymentPlan()
  const {
    primaryCurrency,
    showBothCurrencies,
    toEur,
    toBgn,
    format: formatCurrency,
  } = useCurrencyFormatter()

  const [formData, setFormData] = useState({
    studentId: studentId || '',
    totalAmount: 0,
    numberOfInstallments: 3,
    frequency: 'monthly' as 'weekly' | 'monthly' | 'custom',
    startDate: new Date().toISOString().split('T')[0],
    description: '',
    notes: '',
  })

  // EUR amount for dual currency mode
  const [totalAmountEUR, setTotalAmountEUR] = useState(0)

  // Handle BGN amount change
  const handleAmountBGNChange = (value: number) => {
    setFormData({ ...formData, totalAmount: value })
    setTotalAmountEUR(toEur(value))
  }

  // Handle EUR amount change
  const handleAmountEURChange = (value: number) => {
    setTotalAmountEUR(value)
    setFormData({ ...formData, totalAmount: toBgn(value) })
  }

  const [installments, setInstallments] = useState<Installment[]>([])

  // Auto-generate installments when settings change
  useEffect(() => {
    if (formData?.totalAmount > 0 && formData?.numberOfInstallments > 0) {
      generateInstallments()
    }
  }, [
    formData?.totalAmount,
    formData?.numberOfInstallments,
    formData?.startDate,
    formData?.frequency,
  ])

  const generateInstallments = () => {
    const { totalAmount, numberOfInstallments, startDate, frequency } = formData
    const amountPerInstallment = totalAmount / numberOfInstallments
    const start = new Date(startDate)

    const newInstallments: Installment[] = []

    for (let i = 0; i < numberOfInstallments; i++) {
      const dueDate = new Date(start)

      if (frequency === 'monthly') {
        dueDate?.setMonth(start?.getMonth() + i)
      } else if (frequency === 'weekly') {
        dueDate?.setDate(start?.getDate() + i * 7)
      }

      newInstallments?.push({
        installmentNumber: i + 1,
        dueDate,
        amount: Math?.round(amountPerInstallment * 100) / 100, // Round to 2 decimals
        status: 'pending',
        notes: '',
      })
    }

    setInstallments(newInstallments)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    if (!formData?.studentId) {
      toast.error('Моля изберете ученик')
      return
    }

    const student = students?.find((s) => s.id === formData?.studentId)
    if (!student) {
      toast.error('Ученикът не е намерен')
      return
    }

    try {
      await addPaymentPlan?.mutateAsync({
        studentId: formData?.studentId,
        studentName: student?.name,
        totalAmount: formData?.totalAmount,
        numberOfInstallments: formData?.numberOfInstallments,
        frequency: formData?.frequency,
        startDate: new Date(formData?.startDate),
        installments,
        status: 'active',
        description: formData?.description || `План за ${formData?.numberOfInstallments} вноски`,
        notes: formData?.notes,
      } as Omit<PaymentPlan, 'id' | 'createdAt' | 'createdBy'>)

      onClose()
      resetForm()
    } catch (error) {
      console.error('Error creating payment plan:', error)
    }
  }

  const resetForm = () => {
    setFormData({
      studentId: studentId || '',
      totalAmount: 0,
      numberOfInstallments: 3,
      frequency: 'monthly',
      startDate: new Date().toISOString().split('T')[0],
      description: '',
      notes: '',
    })
    setInstallments([])
  }

  if (!isOpen) {
    return null
  }

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
      role="presentation"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-plan-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl xl:max-w-4xl my-4 sm:my-8 overflow-hidden focus:outline-none"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600 to-violet-600 px-6 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
                <CreditCard className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 id="payment-plan-modal-title" className="text-xl font-bold text-white">
                  Създай план за плащане
                </h2>
                <p className="text-purple-100 text-sm">Разпределете плащане на вноски</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/20 rounded-xl transition-colors"
            >
              <X className="w-6 h-6 text-white" />
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-6 max-h-[calc(100vh-200px)] overflow-y-auto"
        >
          {/* Student Selection Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                <User className="w-4 h-4 text-purple-600" />
              </div>
              <h3 className="font-semibold text-gray-900">Избор на ученик</h3>
            </div>
            <div className="p-5">
              <select
                value={formData?.studentId}
                onChange={(e) => setFormData({ ...formData, studentId: e?.target.value })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all"
                required
                disabled={!!studentId}
              >
                <option value="">Избери ученик</option>
                {students?.map((student) => (
                  <option key={student?.id} value={student?.id}>
                    {student?.name} - {student?.group}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Plan Settings Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div className="w-8 h-8 bg-violet-100 rounded-lg flex items-center justify-center">
                <DollarSign className="w-4 h-4 text-violet-600" />
              </div>
              <h3 className="font-semibold text-gray-900">Настройки на плана</h3>
            </div>
            <div className="p-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Total Amount - Dual Currency Mode */}
                {showBothCurrencies ? (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Обща сума (BGN) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        value={formData?.totalAmount || ''}
                        onChange={(e) => handleAmountBGNChange(parseFloat(e?.target.value) || 0)}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all"
                        min="0"
                        step="0.01"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Обща сума (EUR)
                      </label>
                      <input
                        type="number"
                        value={totalAmountEUR || ''}
                        onChange={(e) => handleAmountEURChange(parseFloat(e?.target.value) || 0)}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all"
                        min="0"
                        step="0.01"
                      />
                    </div>
                  </>
                ) : (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Обща сума ({primaryCurrency}) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      value={formData?.totalAmount || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, totalAmount: parseFloat(e?.target.value) || 0 })
                      }
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all"
                      min="0"
                      step="0.01"
                      required
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Брой вноски <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={formData?.numberOfInstallments}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        numberOfInstallments: parseInt(e?.target.value) || 1,
                      })
                    }
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all"
                    min="1"
                    max="24"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Честота <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData?.frequency}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        frequency: e?.target.value as 'weekly' | 'monthly' | 'custom',
                      })
                    }
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all"
                    required
                  >
                    <option value="weekly">Седмично</option>
                    <option value="monthly">Месечно</option>
                    <option value="custom">Персонализирано</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Начална дата <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Cal className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="date"
                      value={formData?.startDate}
                      onChange={(e) => setFormData({ ...formData, startDate: e?.target.value })}
                      className="w-full pl-11 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all"
                      required
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Description & Notes Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                <FileText className="w-4 h-4 text-gray-600" />
              </div>
              <h3 className="font-semibold text-gray-900">Допълнителна информация</h3>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Описание</label>
                <input
                  type="text"
                  value={formData?.description}
                  onChange={(e) => setFormData({ ...formData, description: e?.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all"
                  placeholder="План за заплащане на такси..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Бележки</label>
                <textarea
                  value={formData?.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e?.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all resize-none"
                  rows={2}
                  placeholder="Допълнителна информация..."
                />
              </div>
            </div>
          </div>

          {/* Installments Preview Section */}
          {installments?.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                    <ListOrdered className="w-4 h-4 text-green-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">Преглед на вноските</h3>
                    <p className="text-sm text-gray-500">{installments?.length} вноски</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-500">Обща сума</p>
                  <p className="font-bold text-purple-600">
                    {formatCurrency(formData.totalAmount)}
                  </p>
                </div>
              </div>
              <div className="max-h-60 overflow-y-auto divide-y divide-gray-100">
                {installments?.map((inst) => (
                  <div
                    key={inst?.installmentNumber}
                    className="flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-violet-500 text-white rounded-xl flex items-center justify-center text-sm font-bold shadow-lg shadow-purple-500/25">
                        {inst?.installmentNumber}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">
                          Вноска #{inst?.installmentNumber}
                        </p>
                        <p className="text-sm text-gray-500 flex items-center gap-1">
                          <Cal className="w-3 h-3" />
                          {timestampToDate(inst?.dueDate).toLocaleDateString('bg-BG')}
                        </p>
                      </div>
                    </div>
                    <p className="text-lg font-bold text-green-600">
                      {formatCurrency(inst?.amount)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Summary Banner */}
          {installments?.length > 0 && (
            <div className="bg-gradient-to-br from-purple-50 to-violet-50 rounded-2xl border border-purple-200 p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Планирано плащане</p>
                    <p className="font-bold text-gray-900">
                      {installments?.length} вноски по {formatCurrency(installments[0]?.amount)}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-500">Обща сума</p>
                  <p className="text-2xl font-bold text-purple-600">
                    {formatCurrency(formData.totalAmount)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-6 py-4 bg-white border-t border-gray-200 flex gap-3 sticky bottom-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors"
          >
            Отказ
          </button>
          <button
            type="submit"
            onClick={handleSubmit}
            disabled={addPaymentPlan?.isPending || installments.length === 0}
            className="flex-1 px-6 py-3 bg-gradient-to-r from-purple-600 to-violet-600 text-white rounded-xl font-medium hover:from-purple-700 hover:to-violet-700 transition-all shadow-lg shadow-purple-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {addPaymentPlan?.isPending ? 'Създаване...' : 'Създай план'}
          </button>
        </div>
      </div>
    </div>
  )
}

// PERFORMANCE FIX: Wrap in React.memo to prevent unnecessary re-renders
export default memo(PaymentPlanModal)
