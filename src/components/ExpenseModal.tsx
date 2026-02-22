import { useState, useEffect, memo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import { X, Save, Calendar, Receipt, FileText, DollarSign, Tag } from 'lucide-react'
import { useAddExpense, useUpdateExpense } from '@/hooks/useExpenses'
import { useSystemConfig } from '@/hooks/useSystemConfig'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { Expense, ExpenseFormValues } from '@/types'
import { Timestamp } from 'firebase/firestore'

interface ExpenseModalProps {
  expense?: Expense | null
  onClose: () => void
}

function ExpenseModal({ expense, onClose }: ExpenseModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const addExpense = useAddExpense()
  const updateExpense = useUpdateExpense()
  const { config } = useSystemConfig()
  const { primaryCurrency, showBothCurrencies, toEur, toBgn } = useCurrencyFormatter()

  const [formData, setFormData] = useState<ExpenseFormValues>({
    category: config.expenseCategories[0] || 'Материали',
    amount: 0,
    amountEUR: 0,
    description: '',
    date: new Date(),
    receiptNumber: '',
  })

  // Load expense data if editing
  useEffect(() => {
    if (expense) {
      setFormData({
        category: expense?.category,
        amount: expense?.amount,
        amountEUR: expense?.amountEUR || toEur(expense?.amount),
        description: expense?.description,
        date: expense?.date instanceof Timestamp ? expense?.date.toDate() : expense?.date,
        receiptNumber: expense?.receiptNumber || '',
      })
    }
  }, [expense, toEur])

  // Handle BGN amount change - auto-sync EUR
  const handleBGNChange = (value: number) => {
    setFormData({
      ...formData,
      amount: value,
      amountEUR: toEur(value),
    })
  }

  // Handle EUR amount change - auto-sync BGN
  const handleEURChange = (value: number) => {
    setFormData({
      ...formData,
      amount: toBgn(value),
      amountEUR: value,
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    if (expense) {
      // Update existing expense
      await updateExpense?.mutateAsync({
        id: expense?.id,
        data: formData,
      })
    } else {
      // Add new expense
      await addExpense?.mutateAsync(formData)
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
        aria-labelledby="expense-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90dvh] overflow-hidden animate-scale-in flex flex-col focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Header */}
        <div className="bg-gradient-to-r from-red-500 to-orange-500 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
              <Receipt className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 id="expense-modal-title" className="text-xl font-bold text-white">
                {expense ? 'Редактиране на разход' : 'Нов разход'}
              </h2>
              <p className="text-white/80 text-sm">
                {expense ? 'Променете данните за разхода' : 'Добавете нов разход'}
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
              {/* Category Section */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                    <Tag className="w-4 h-4 text-red-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Категория</h3>
                </div>
                <select
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all bg-gray-50"
                  value={formData?.category}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      category: e.target.value,
                    })
                  }
                >
                  {config.expenseCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Amount Section */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                    <DollarSign className="w-4 h-4 text-green-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Сума</h3>
                </div>

                {showBothCurrencies ? (
                  <div className="grid grid-cols-2 gap-3">
                    {/* BGN Amount */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        BGN <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-medium">
                          лв
                        </span>
                        <input
                          type="number"
                          required
                          min="0"
                          step="0.01"
                          className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all bg-gray-50"
                          placeholder="0.00"
                          value={formData?.amount || ''}
                          onChange={(e) => handleBGNChange(Number(e?.target.value))}
                        />
                      </div>
                    </div>
                    {/* EUR Amount */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        EUR <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-medium">
                          €
                        </span>
                        <input
                          type="number"
                          required
                          min="0"
                          step="0.01"
                          className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all bg-gray-50"
                          placeholder="0.00"
                          value={formData?.amountEUR || ''}
                          onChange={(e) => handleEURChange(Number(e?.target.value))}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Single Currency Mode */
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Сума ({primaryCurrency}) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-medium">
                        {primaryCurrency === 'EUR' ? '€' : 'лв'}
                      </span>
                      <input
                        type="number"
                        required
                        min="0"
                        step="0.01"
                        className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all bg-gray-50"
                        placeholder="0.00"
                        value={formData?.amount || ''}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            amount: Number(e?.target.value),
                          })
                        }
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Date Section */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Calendar className="w-4 h-4 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Дата</h3>
                </div>
                <input
                  type="date"
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all bg-gray-50"
                  value={
                    formData?.date instanceof Date && !isNaN(formData?.date.getTime())
                      ? formData?.date.toISOString().split('T')[0]
                      : ''
                  }
                  onChange={(e) => {
                    const dateValue = e?.target.value
                    if (!dateValue) {
                      return
                    }
                    const newDate = new Date(dateValue)
                    if (isNaN(newDate.getTime())) {
                      return
                    }
                    setFormData({ ...formData, date: newDate })
                  }}
                />
              </div>

              {/* Receipt Number Section */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                    <FileText className="w-4 h-4 text-purple-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Номер на документ</h3>
                </div>
                <input
                  type="text"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all bg-gray-50"
                  placeholder="INV-001, БЛ-123, и т.н."
                  value={formData?.receiptNumber}
                  onChange={(e) => setFormData({ ...formData, receiptNumber: e?.target.value })}
                />
                <p className="text-xs text-gray-500 mt-2">
                  Номер на фактура, касова бележка или друг документ
                </p>
              </div>

              {/* Description Section - Full Width */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
                    <FileText className="w-4 h-4 text-orange-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Описание</h3>
                </div>
                <textarea
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all bg-gray-50 min-h-[100px] resize-y"
                  placeholder="Подробно описание на разхода..."
                  value={formData?.description}
                  onChange={(e) => setFormData({ ...formData, description: e?.target.value })}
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
              disabled={addExpense?.isPending || updateExpense?.isPending}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-red-500 to-orange-500 text-white rounded-xl hover:from-red-600 hover:to-orange-600 transition-all font-medium shadow-lg shadow-red-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {addExpense?.isPending || updateExpense?.isPending ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Запазване...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  {expense ? 'Запази промените' : 'Добави разход'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// PERFORMANCE FIX: Wrap in React.memo to prevent unnecessary re-renders
export default memo(ExpenseModal)
