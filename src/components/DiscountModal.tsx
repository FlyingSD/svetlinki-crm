import { useState, useEffect, memo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import { X, Save, Calendar, Percent, User, FileText, ToggleLeft, DollarSign } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAddDiscount, useUpdateDiscount } from '@/hooks/useDiscounts'
import { useStudents } from '@/hooks/useStudents'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { Discount, DiscountFormValues } from '@/types'
import { Timestamp } from 'firebase/firestore'

interface DiscountModalProps {
  discount?: Discount | null
  onClose: () => void
}

function DiscountModal({ discount, onClose }: DiscountModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const addDiscount = useAddDiscount()
  const updateDiscount = useUpdateDiscount()
  const { students } = useStudents()
  const { primaryCurrency, showBothCurrencies, toEur, toBgn } = useCurrencyFormatter()

  // EUR value for dual currency mode (only used for fixed amounts)
  const [valueEUR, setValueEUR] = useState(0)

  // Handle BGN value change for fixed amount
  const handleValueBGNChange = (value: number) => {
    setFormData({ ...formData, value })
    setValueEUR(toEur(value))
  }

  // Handle EUR value change for fixed amount
  const handleValueEURChange = (value: number) => {
    setValueEUR(value)
    setFormData({ ...formData, value: toBgn(value) })
  }

  const [formData, setFormData] = useState<DiscountFormValues>({
    studentId: '',
    studentName: '',
    type: 'Процент',
    value: 0,
    reason: '',
    startDate: new Date(),
    endDate: new Date(Date?.now() + 30 * 24 * 60 * 60 * 1000), // +30 days
    isActive: true,
  })

  // Load discount data if editing
  useEffect(() => {
    if (discount) {
      setFormData({
        studentId: discount?.studentId,
        studentName: discount?.studentName,
        type: discount?.type,
        value: discount?.value,
        reason: discount?.reason,
        startDate:
          discount?.startDate instanceof Timestamp
            ? discount?.startDate.toDate()
            : discount?.startDate,
        endDate:
          discount?.endDate instanceof Timestamp ? discount?.endDate.toDate() : discount?.endDate,
        isActive: discount?.isActive,
      })
      // Sync EUR value for fixed amounts
      if (discount?.type === 'Фиксирана сума') {
        setValueEUR(toEur(discount?.value))
      }
    }
  }, [discount, toEur])

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    // Get student name from selected student
    const selectedStudent = students?.find((s) => s.id === formData?.studentId)
    if (!selectedStudent && !discount) {
      toast.error('Моля изберете ученик')
      return
    }

    const dataToSubmit = {
      ...formData,
      studentName: selectedStudent?.name || formData?.studentName,
    }

    if (discount) {
      // Update existing discount
      await updateDiscount?.mutateAsync({
        id: discount?.id,
        data: dataToSubmit,
      })
    } else {
      // Add new discount
      await addDiscount?.mutateAsync(dataToSubmit)
    }

    onClose()
  }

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
        aria-labelledby="discount-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90dvh] overflow-hidden animate-scale-in flex flex-col focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Header */}
        <div className="bg-gradient-to-r from-yellow-500 to-amber-500 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
              <Percent className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 id="discount-modal-title" className="text-xl font-bold text-white">
                {discount ? 'Редактиране на отстъпка' : 'Нова отстъпка'}
              </h2>
              <p className="text-white/80 text-sm">
                {discount ? 'Променете данните за отстъпката' : 'Добавете нова отстъпка за ученик'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-xl transition-colors">
            <X className="w-6 h-6 text-white" />
          </button>
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-4">
            {/* Bento Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Student Selection */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center">
                    <User className="w-4 h-4 text-yellow-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Ученик</h3>
                </div>
                <select
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all bg-gray-50"
                  value={formData?.studentId}
                  onChange={(e) => setFormData({ ...formData, studentId: e?.target.value })}
                  disabled={!!discount} // Can't change student when editing
                >
                  <option value="">Избери ученик</option>
                  {students
                    .filter((s) => s.status === 'active')
                    .map((student) => (
                      <option key={student?.id} value={student?.id}>
                        {student?.name} - {student?.group}
                      </option>
                    ))}
                </select>
                {discount && (
                  <p className="text-xs text-gray-500 mt-2">Ученикът не може да бъде променен</p>
                )}
              </div>

              {/* Active Status */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                    <ToggleLeft className="w-4 h-4 text-green-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Статус</h3>
                </div>
                <label className="flex items-center gap-3 cursor-pointer p-3 bg-gray-50 rounded-xl border border-gray-200 hover:bg-gray-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={formData?.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e?.target.checked })}
                    className="w-5 h-5 text-yellow-500 rounded focus:ring-yellow-500"
                  />
                  <div>
                    <span className="font-medium text-gray-700">Отстъпката е активна</span>
                    <p className="text-xs text-gray-500">Деактивирайте за временно спиране</p>
                  </div>
                </label>
              </div>

              {/* Type Selection - Full Width */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                    <Percent className="w-4 h-4 text-amber-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Тип на отстъпка</h3>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <label
                    className={`flex items-center justify-center gap-2 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      formData.type === 'Процент'
                        ? 'border-yellow-500 bg-yellow-50'
                        : 'border-gray-200 hover:border-gray-300 bg-gray-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="type"
                      value="Процент"
                      checked={formData.type === 'Процент'}
                      onChange={(e) => setFormData({ ...formData, type: 'Процент' })}
                      className="sr-only"
                    />
                    <Percent className="w-5 h-5" />
                    <span className="font-medium">Процент</span>
                  </label>

                  <label
                    className={`flex items-center justify-center gap-2 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      formData.type === 'Фиксирана сума'
                        ? 'border-yellow-500 bg-yellow-50'
                        : 'border-gray-200 hover:border-gray-300 bg-gray-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="type"
                      value="Фиксирана сума"
                      checked={formData.type === 'Фиксирана сума'}
                      onChange={(e) => setFormData({ ...formData, type: 'Фиксирана сума' })}
                      className="sr-only"
                    />
                    <DollarSign className="w-5 h-5" />
                    <span className="font-medium">Фиксирана сума</span>
                  </label>
                </div>

                {/* Value Input */}
                <div className="mt-4">
                  {formData.type === 'Фиксирана сума' && showBothCurrencies ? (
                    /* Dual Currency Mode for Fixed Amount */
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">BGN</label>
                        <div className="relative">
                          <input
                            type="number"
                            required
                            min="0"
                            step="0.01"
                            className="w-full px-4 py-3 pr-12 border border-gray-200 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all bg-gray-50"
                            placeholder="50.00"
                            value={formData?.value || ''}
                            onChange={(e) => handleValueBGNChange(Number(e?.target.value))}
                          />
                          <div className="absolute right-3 top-1/2 -translate-y-1/2 font-medium text-gray-600">
                            лв.
                          </div>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">EUR</label>
                        <div className="relative">
                          <input
                            type="number"
                            required
                            min="0"
                            step="0.01"
                            className="w-full px-4 py-3 pr-10 border border-gray-200 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all bg-gray-50"
                            placeholder="25.00"
                            value={valueEUR || ''}
                            onChange={(e) => handleValueEURChange(Number(e?.target.value))}
                          />
                          <div className="absolute right-3 top-1/2 -translate-y-1/2 font-medium text-gray-600">
                            €
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Single Currency Mode or Percent */
                    <div className="relative">
                      <input
                        type="number"
                        required
                        min="0"
                        step={formData.type === 'Процент' ? '1' : '0.01'}
                        max={formData.type === 'Процент' ? '100' : undefined}
                        className="w-full px-4 py-3 pr-16 border border-gray-200 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all bg-gray-50"
                        placeholder={formData.type === 'Процент' ? '10' : '50.00'}
                        value={formData?.value || ''}
                        onChange={(e) =>
                          setFormData({ ...formData, value: Number(e?.target.value) })
                        }
                      />
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 font-medium text-gray-600">
                        {formData.type === 'Процент'
                          ? '%'
                          : primaryCurrency === 'EUR'
                            ? '€'
                            : 'лв.'}
                      </div>
                    </div>
                  )}
                  <p className="text-xs text-gray-500 mt-2">
                    {formData.type === 'Процент'
                      ? 'Процент от месечната такса (0-100%)'
                      : showBothCurrencies
                        ? 'Фиксирана сума (въведете в BGN или EUR)'
                        : `Фиксирана сума в ${primaryCurrency}`}
                  </p>
                </div>
              </div>

              {/* Start Date */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Calendar className="w-4 h-4 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Начална дата</h3>
                </div>
                <input
                  type="date"
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all bg-gray-50"
                  value={
                    formData?.startDate instanceof Date
                      ? formData?.startDate?.toISOString().split('T')[0]
                      : ''
                  }
                  onChange={(e) =>
                    setFormData({ ...formData, startDate: new Date(e?.target.value) })
                  }
                />
              </div>

              {/* End Date */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
                    <Calendar className="w-4 h-4 text-orange-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Крайна дата</h3>
                </div>
                <input
                  type="date"
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all bg-gray-50"
                  value={
                    formData?.endDate instanceof Date
                      ? formData?.endDate?.toISOString().split('T')[0]
                      : ''
                  }
                  onChange={(e) => setFormData({ ...formData, endDate: new Date(e?.target.value) })}
                />
              </div>

              {/* Reason - Full Width */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                    <FileText className="w-4 h-4 text-purple-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Причина</h3>
                </div>
                <textarea
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all bg-gray-50 min-h-[80px] resize-y"
                  placeholder="Многодетно семейство, Промоция за нов ученик, и т.н."
                  value={formData?.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e?.target.value })}
                />
              </div>
            </div>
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
              type="submit"
              disabled={addDiscount?.isPending || updateDiscount?.isPending}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-yellow-500 to-amber-500 text-white rounded-xl hover:from-yellow-600 hover:to-amber-600 transition-all font-medium shadow-lg shadow-yellow-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {addDiscount?.isPending || updateDiscount?.isPending ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Запазване...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  {discount ? 'Запази промените' : 'Добави отстъпка'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default memo(DiscountModal)
