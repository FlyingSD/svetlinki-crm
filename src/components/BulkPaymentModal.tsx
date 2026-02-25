import { useState, useMemo, memo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import {
  X,
  DollarSign,
  CheckCircle,
  Users,
  FileText,
  Calendar,
  CreditCard,
  Search,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useStudents } from '@/hooks/useStudents'
import { useBulkAddPayments } from '@/hooks/usePayments'
import { useSystemConfig } from '@/hooks/useSystemConfig'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { useDiscounts } from '@/hooks/useDiscounts'
import { STUDENT_STATUS } from '@/constants/appConstants'
import { Discount } from '@/types'

interface BulkPaymentModalProps {
  onClose: () => void
}

function BulkPaymentModal({ onClose }: BulkPaymentModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const { students } = useStudents()
  const bulkAddPayments = useBulkAddPayments()
  const { config: systemConfig } = useSystemConfig()
  const {
    primaryCurrency,
    showBothCurrencies,
    toEur,
    toBgn,
    format: formatCurrency,
  } = useCurrencyFormatter()

  const { discounts: allDiscounts } = useDiscounts()

  // PERFORMANCE FIX: Memoize activeStudents filter to prevent re-computation on every render
  const activeStudents = useMemo(
    () => students?.filter((s) => s.status === STUDENT_STATUS?.ACTIVE) || [],
    [students]
  )

  // Build a map of studentId -> best active discount
  const studentDiscountMap = useMemo(() => {
    const now = new Date()
    const map = new Map<string, Discount>()

    if (!allDiscounts?.length) {
      return map
    }

    allDiscounts.forEach((discount) => {
      if (!discount.isActive) {
        return
      }

      const endDate =
        discount.endDate instanceof Date ? discount.endDate : discount.endDate.toDate()
      const startDate =
        discount.startDate instanceof Date ? discount.startDate : discount.startDate.toDate()

      if (now < startDate || now > endDate) {
        return
      }

      const existing = map.get(discount.studentId)
      if (!existing) {
        map.set(discount.studentId, discount)
      } else {
        // Keep the one with highest discount value (simplified comparison)
        if (discount.value > existing.value) {
          map.set(discount.studentId, discount)
        }
      }
    })

    return map
  }, [allDiscounts])

  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set())
  const [amount, setAmount] = useState<number>(0)
  const [amountEUR, setAmountEUR] = useState<number>(0)
  const [item, setItem] = useState('Месечна такса')
  const [method, setMethod] = useState<string>(systemConfig.paymentMethods[0] || 'Кеш')
  const [date, setDate] = useState(new Date())
  const [notes, setNotes] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  // Handle BGN amount change - auto-sync EUR
  const handleAmountBGNChange = (value: number) => {
    setAmount(value)
    setAmountEUR(toEur(value))
  }

  // Handle EUR amount change - auto-sync BGN
  const handleAmountEURChange = (value: number) => {
    setAmountEUR(value)
    setAmount(toBgn(value))
  }

  const handleToggleStudent = (studentId: string) => {
    const newSelected = new Set(selectedStudentIds)
    if (newSelected?.has(studentId)) {
      newSelected?.delete(studentId)
    } else {
      newSelected?.add(studentId)
    }
    setSelectedStudentIds(newSelected)
  }

  const handleSelectAll = () => {
    if (selectedStudentIds.size === filteredStudents?.length) {
      setSelectedStudentIds(new Set())
    } else {
      setSelectedStudentIds(new Set(filteredStudents?.map((s) => s?.id)))
    }
  }

  // Filter students by search query
  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim()) {
      return activeStudents
    }
    const query = searchQuery.toLowerCase()
    return activeStudents.filter(
      (s) => s.name?.toLowerCase().includes(query) || s.group?.toLowerCase().includes(query)
    )
  }, [activeStudents, searchQuery])

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    if (selectedStudentIds.size === 0) {
      toast.error('Моля изберете поне един ученик')
      return
    }

    if (amount <= 0) {
      toast.error('Моля въведете валидна сума')
      return
    }

    const selectedStudents = activeStudents?.filter((s) => selectedStudentIds?.has(s?.id))

    const paymentsToAdd = selectedStudents?.map((student) => {
      const discount = studentDiscountMap.get(student.id)

      // Calculate discount if applicable
      let finalAmount = amount
      let discountAmount = 0

      if (discount) {
        if (discount.type === 'Процент') {
          discountAmount = amount * (discount.value / 100)
        } else {
          discountAmount = discount.value
        }
        discountAmount = Math.round(discountAmount * 100) / 100
        finalAmount = Math.max(0, Math.round((amount - discountAmount) * 100) / 100)
      }

      return {
        studentId: student?.id,
        studentName: student?.name,
        amount: finalAmount,
        amountEUR: toEur(finalAmount),
        article: '' as '' | 'Абакус' | 'Учебна тетрадка' | 'Други',
        item,
        method: method as 'Кеш' | 'ПОС' | 'Банков път' | 'Фактура',
        date,
        notes,
        documentNumber: '',
        // Discount audit trail
        ...(discount
          ? {
              discountId: discount.id,
              originalAmount: amount,
              discountAmount,
            }
          : {}),
      }
    })

    try {
      await bulkAddPayments?.mutateAsync(paymentsToAdd)
      onClose()
    } catch (error) {
      console.error('Error adding bulk payments:', error)
      toast.error('Грешка при добавяне на плащания')
    }
  }

  // Calculate totals considering discounts
  const { totalAmount, totalDiscount, studentsWithDiscount } = useMemo(() => {
    let total = 0
    let discount = 0
    let withDiscount = 0

    selectedStudentIds.forEach((id) => {
      const d = studentDiscountMap.get(id)
      if (d && amount > 0) {
        let da = 0
        if (d.type === 'Процент') {
          da = amount * (d.value / 100)
        } else {
          da = d.value
        }
        da = Math.round(da * 100) / 100
        const final = Math.max(0, Math.round((amount - da) * 100) / 100)
        total += final
        discount += da
        withDiscount++
      } else {
        total += amount
      }
    })

    return {
      totalAmount: Math.round(total * 100) / 100,
      totalDiscount: Math.round(discount * 100) / 100,
      studentsWithDiscount: withDiscount,
    }
  }, [amount, selectedStudentIds, studentDiscountMap])

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto"
      role="presentation"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-payment-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl xl:max-w-4xl my-4 sm:my-8 overflow-hidden focus:outline-none"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-green-600 px-6 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
                <DollarSign className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 id="bulk-payment-modal-title" className="text-xl font-bold text-white">
                  Групово плащане
                </h2>
                <p className="text-emerald-100 text-sm">
                  Добавете плащане за множество ученици наведнъж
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
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-6 max-h-[calc(100vh-200px)] overflow-y-auto"
        >
          {/* Payment Details Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                <CreditCard className="w-4 h-4 text-emerald-600" />
              </div>
              <h3 className="font-semibold text-gray-900">Детайли на плащането</h3>
            </div>
            <div className="p-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Артикул *</label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                    value={item}
                    onChange={(e) => setItem(e?.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Метод на плащане
                  </label>
                  <select
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                    value={method}
                    onChange={(e) => setMethod(e?.target.value)}
                  >
                    {systemConfig.paymentMethods?.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                {showBothCurrencies ? (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Сума (BGN) *
                      </label>
                      <input
                        type="number"
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                        value={amount}
                        onChange={(e) => handleAmountBGNChange(parseFloat(e?.target.value) || 0)}
                        min="0"
                        step="0.01"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Сума (EUR)
                      </label>
                      <input
                        type="number"
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                        value={amountEUR}
                        onChange={(e) => handleAmountEURChange(parseFloat(e?.target.value) || 0)}
                        min="0"
                        step="0.01"
                      />
                    </div>
                  </>
                ) : (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Сума ({primaryCurrency}) *
                    </label>
                    <input
                      type="number"
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                      value={amount}
                      onChange={(e) => setAmount(parseFloat(e?.target.value) || 0)}
                      min="0"
                      step="0.01"
                      required
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Дата</label>
                  <div className="relative">
                    <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="date"
                      className="w-full pl-11 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                      value={date?.toISOString().split('T')[0]}
                      onChange={(e) => setDate(new Date(e?.target.value))}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Notes Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                <FileText className="w-4 h-4 text-gray-600" />
              </div>
              <h3 className="font-semibold text-gray-900">Бележки</h3>
              <span className="text-sm text-gray-500">(опционално)</span>
            </div>
            <div className="p-5">
              <textarea
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all resize-none"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e?.target.value)}
                placeholder="Допълнителна информация..."
              />
            </div>
          </div>

          {/* Student Selection Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Users className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">Избор на ученици</h3>
                  <p className="text-sm text-gray-500">
                    {selectedStudentIds?.size} от {activeStudents?.length} избрани
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSelectAll}
                className="px-4 py-2 text-sm font-medium text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
              >
                {selectedStudentIds.size === filteredStudents?.length
                  ? 'Премахни всички'
                  : 'Избери всички'}
              </button>
            </div>

            {/* Search input */}
            <div className="px-5 py-3 border-b border-gray-100">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  className="w-full pl-11 pr-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all text-sm"
                  placeholder="Търсене по име или група..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto">
              {filteredStudents.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <Users className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                  <p>{searchQuery ? 'Няма намерени ученици' : 'Няма активни ученици'}</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {filteredStudents?.map((student) => {
                    const isSelected = selectedStudentIds?.has(student?.id)
                    return (
                      <label
                        key={student?.id}
                        className={`flex items-center gap-4 p-4 cursor-pointer hover:bg-gray-50 transition-colors ${
                          isSelected ? 'bg-emerald-50' : ''
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleStudent(student?.id)}
                          className="w-5 h-5 text-emerald-600 rounded-lg focus:ring-emerald-500 border-gray-300"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-gray-900">{student?.name}</p>
                            {studentDiscountMap.has(student.id) && (
                              <span className="text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded-md font-medium">
                                {studentDiscountMap.get(student.id)!.type === 'Процент'
                                  ? `−${studentDiscountMap.get(student.id)!.value}%`
                                  : `−${formatCurrency(studentDiscountMap.get(student.id)!.value)}`}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-500 truncate">
                            {student?.group} • Такса: {formatCurrency(student?.fee)}
                          </p>
                        </div>
                        {isSelected && (
                          <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                        )}
                      </label>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Summary Section */}
          {selectedStudentIds?.size > 0 && (
            <div className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-2xl border border-emerald-200 p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                </div>
                <h3 className="font-semibold text-gray-900">Обобщение</h3>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Брой ученици:</span>
                  <span className="font-medium text-gray-900">{selectedStudentIds?.size}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Сума на ученик:</span>
                  <span className="font-medium text-gray-900">{formatCurrency(amount)}</span>
                </div>
                {studentsWithDiscount > 0 && (
                  <div className="flex justify-between text-sm text-orange-600">
                    <span>Отстъпки ({studentsWithDiscount} уч.):</span>
                    <span className="font-medium">-{formatCurrency(totalDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold border-t border-emerald-200 pt-3">
                  <span className="text-gray-900">ОБЩО:</span>
                  <span className="text-emerald-600">{formatCurrency(totalAmount)}</span>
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
            className="flex-1 px-6 py-3 bg-gradient-to-r from-emerald-600 to-green-600 text-white rounded-xl font-medium hover:from-emerald-700 hover:to-green-700 transition-all shadow-lg shadow-emerald-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={bulkAddPayments?.isPending || selectedStudentIds.size === 0}
          >
            {bulkAddPayments?.isPending
              ? 'Записване...'
              : `Добави ${selectedStudentIds?.size} плащания`}
          </button>
        </div>
      </div>
    </div>
  )
}

// PERFORMANCE FIX: Wrap in React.memo to prevent unnecessary re-renders
export default memo(BulkPaymentModal)
