import { useState, useEffect } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import {
  X,
  Plus,
  Trash2,
  Save,
  FileText,
  User,
  Building2,
  Calendar,
  CreditCard,
  Percent,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAddInvoice, useUpdateInvoice } from '@/hooks/useInvoices'
import { useSystemConfig } from '@/hooks/useSystemConfig'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { Invoice, InvoiceItem } from '@/types'
import { formatDate } from '@/utils/formatters'

interface InvoiceModalProps {
  invoice: Invoice | null
  onClose: () => void
}

interface InvoiceFormValues {
  type: 'Фактура' | 'Касова бележка' | 'Разписка'
  status: 'Чернова' | 'Издадена' | 'Анулирана'
  clientType: 'Физическо лице' | 'Фирма'
  clientName: string
  clientAddress: string
  clientVAT: string
  clientPhone: string
  clientEmail: string
  items: InvoiceItem[]
  vatRate: number
  paymentMethod: 'Кеш' | 'ПОС' | 'Банков път'
  issueDate: Date
  dueDate: Date | null
  notes: string
}

export default function InvoiceModal({ invoice, onClose }: InvoiceModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const addInvoice = useAddInvoice()
  const updateInvoice = useUpdateInvoice()
  const { config } = useSystemConfig()
  const {
    primaryCurrency,
    showBothCurrencies,
    toEur,
    format: formatCurrency,
  } = useCurrencyFormatter()

  // Filter payment methods for invoices (exclude 'Фактура' from payment methods)
  const invoicePaymentMethods = config.paymentMethods.filter((m) => m !== 'Фактура')

  const [formData, setFormData] = useState<InvoiceFormValues>({
    type: 'Фактура',
    status: 'Издадена',
    clientType: 'Физическо лице',
    clientName: '',
    clientAddress: '',
    clientVAT: '',
    clientPhone: '',
    clientEmail: '',
    items: [
      {
        description: '',
        quantity: 1,
        unitPrice: 0,
        total: 0,
      },
    ],
    vatRate: 20,
    paymentMethod: (invoicePaymentMethods[0] || 'Кеш') as InvoiceFormValues['paymentMethod'],
    issueDate: new Date(),
    dueDate: null,
    notes: '',
  })

  useEffect(() => {
    if (invoice) {
      setFormData({
        type: invoice?.type,
        status: invoice?.status,
        clientType: invoice?.clientType,
        clientName: invoice?.clientName,
        clientAddress: invoice?.clientAddress || '',
        clientVAT: invoice?.clientVAT || '',
        clientPhone: invoice?.clientPhone || '',
        clientEmail: invoice?.clientEmail || '',
        items: invoice?.items,
        vatRate: invoice?.vatRate,
        paymentMethod: invoice?.paymentMethod,
        issueDate:
          invoice?.issueDate instanceof Date ? invoice?.issueDate : invoice?.issueDate.toDate(),
        dueDate: invoice?.dueDate
          ? invoice?.dueDate instanceof Date
            ? invoice?.dueDate
            : invoice?.dueDate.toDate()
          : null,
        notes: invoice?.notes || '',
      })
    }
  }, [invoice])

  const handleItemChange = (index: number, field: keyof InvoiceItem, value: string | number) => {
    const newItems = [...formData?.items]
    newItems[index] = {
      ...newItems[index],
      [field]: value,
    }

    // Recalculate total for this item
    if (field === 'quantity' || field === 'unitPrice') {
      newItems[index].total = newItems[index].quantity * newItems[index].unitPrice
    }

    setFormData({ ...formData, items: newItems })
  }

  const addItem = () => {
    setFormData({
      ...formData,
      items: [
        ...formData?.items,
        {
          description: '',
          quantity: 1,
          unitPrice: 0,
          total: 0,
        },
      ],
    })
  }

  const removeItem = (index: number) => {
    if (formData.items.length === 1) {
      return
    }
    const newItems = formData?.items.filter((_, i) => i !== index)
    setFormData({ ...formData, items: newItems })
  }

  const calculateTotals = () => {
    const subtotal = formData?.items.reduce((sum, item) => sum + item?.total, 0)
    const vatAmount = (subtotal * formData?.vatRate) / 100
    const total = subtotal + vatAmount
    return { subtotal, vatAmount, total }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    // Validation
    if (!formData?.clientName.trim()) {
      toast.error('Моля въведете име на клиент')
      return
    }

    if (formData?.items.some((item) => !item?.description.trim())) {
      toast.error('Моля попълнете описание на всички артикули')
      return
    }

    const { subtotal, vatAmount, total } = calculateTotals()

    const invoiceData = {
      ...formData,
      invoiceNumber: invoice?.invoiceNumber || '0000001',
      subtotal,
      vatAmount,
      total,
      isPaid: false,
    }

    try {
      if (invoice) {
        await updateInvoice?.mutateAsync({
          id: invoice?.id,
          data: invoiceData as any,
        })
      } else {
        await addInvoice?.mutateAsync(invoiceData as any)
      }
      onClose()
    } catch (error) {
      console.error('Error saving invoice:', error)
      toast.error('Грешка при запазване на документа')
    }
  }

  const { subtotal, vatAmount, total } = calculateTotals()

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
        aria-labelledby="invoice-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl xl:max-w-4xl max-h-[90dvh] overflow-hidden animate-scale-in flex flex-col focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Header */}
        <div className="bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
              <FileText className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 id="invoice-modal-title" className="text-xl font-bold text-white">
                {invoice ? 'Редактиране на документ' : 'Нов документ'}
              </h2>
              <p className="text-white/80 text-sm">
                {invoice
                  ? 'Променете данните за документа'
                  : 'Създайте нова фактура, касова бележка или разписка'}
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
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Document Type */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                    <FileText className="w-4 h-4 text-indigo-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Тип документ</h3>
                </div>
                <select
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50"
                  value={formData?.type}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      type: e?.target.value as InvoiceFormValues['type'],
                    })
                  }
                  required
                >
                  <option value="Фактура">Фактура</option>
                  <option value="Касова бележка">Касова бележка</option>
                  <option value="Разписка">Разписка</option>
                </select>
              </div>

              {/* Status */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                    <FileText className="w-4 h-4 text-green-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Статус</h3>
                </div>
                <select
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50"
                  value={formData?.status}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      status: e?.target.value as InvoiceFormValues['status'],
                    })
                  }
                >
                  <option value="Чернова">Чернова</option>
                  <option value="Издадена">Издадена</option>
                  <option value="Анулирана">Анулирана</option>
                </select>
              </div>

              {/* Client Type */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                    {formData.clientType === 'Фирма' ? (
                      <Building2 className="w-4 h-4 text-purple-600" />
                    ) : (
                      <User className="w-4 h-4 text-purple-600" />
                    )}
                  </div>
                  <h3 className="font-semibold text-gray-900">Тип клиент</h3>
                </div>
                <select
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50"
                  value={formData?.clientType}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      clientType: e?.target.value as InvoiceFormValues['clientType'],
                    })
                  }
                >
                  <option value="Физическо лице">Физическо лице</option>
                  <option value="Фирма">Фирма</option>
                </select>
              </div>
            </div>

            {/* Client Information - Full Width */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <User className="w-4 h-4 text-blue-600" />
                </div>
                <h3 className="font-semibold text-gray-900">Информация за клиент</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {formData.clientType === 'Фирма' ? 'Име на фирма' : 'Име и фамилия'} *
                  </label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50"
                    value={formData?.clientName}
                    onChange={(e) => setFormData({ ...formData, clientName: e?.target.value })}
                    required
                  />
                </div>

                {formData.clientType === 'Фирма' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      ЕИК/БУЛСТАТ
                    </label>
                    <input
                      type="text"
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50"
                      value={formData?.clientVAT}
                      onChange={(e) => setFormData({ ...formData, clientVAT: e?.target.value })}
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Адрес</label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50"
                    value={formData?.clientAddress}
                    onChange={(e) => setFormData({ ...formData, clientAddress: e?.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Телефон</label>
                  <input
                    type="tel"
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50"
                    value={formData?.clientPhone}
                    onChange={(e) => setFormData({ ...formData, clientPhone: e?.target.value })}
                  />
                </div>

                <div className={formData.clientType === 'Фирма' ? '' : 'md:col-span-2'}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Имейл</label>
                  <input
                    type="email"
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50"
                    value={formData?.clientEmail}
                    onChange={(e) => setFormData({ ...formData, clientEmail: e?.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Invoice Items - Full Width */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                    <FileText className="w-4 h-4 text-amber-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Артикули</h3>
                </div>
                <button
                  type="button"
                  onClick={addItem}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Добави артикул
                </button>
              </div>

              <div className="space-y-3">
                {formData?.items.map((item, index) => (
                  <div key={index} className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                      <div className="md:col-span-5">
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          Описание *
                        </label>
                        <input
                          type="text"
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-white"
                          value={item?.description}
                          onChange={(e) => handleItemChange(index, 'description', e?.target.value)}
                          required
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          Количество
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-white"
                          value={item?.quantity}
                          onChange={(e) =>
                            handleItemChange(index, 'quantity', parseFloat(e?.target.value) || 1)
                          }
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          Ед. цена ({primaryCurrency})
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-white"
                          value={item?.unitPrice}
                          onChange={(e) =>
                            handleItemChange(index, 'unitPrice', parseFloat(e?.target.value) || 0)
                          }
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          Стойност
                        </label>
                        <input
                          type="text"
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-100 text-gray-700 font-medium"
                          value={item?.total.toFixed(2)}
                          readOnly
                        />
                      </div>

                      <div className="md:col-span-1 flex items-end justify-center">
                        <button
                          type="button"
                          onClick={() => removeItem(index)}
                          className="p-2 hover:bg-red-100 rounded-lg transition-colors disabled:opacity-30"
                          disabled={formData.items.length === 1}
                        >
                          <Trash2 className="w-5 h-5 text-red-600" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals - Full Width */}
            <div className="bg-gradient-to-r from-indigo-50 to-violet-50 rounded-2xl p-5 shadow-sm border border-indigo-200">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                  <FileText className="w-4 h-4 text-indigo-600" />
                </div>
                <h3 className="font-semibold text-gray-900">Сума за плащане</h3>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Сума без ДДС:</span>
                  <span className="font-medium">
                    {formatCurrency(subtotal)}
                    {showBothCurrencies && (
                      <span className="text-gray-500 ml-1">
                        ({formatCurrency(toEur(subtotal), 'EUR')})
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">ДДС ({formData?.vatRate}%):</span>
                  <span className="font-medium">
                    {formatCurrency(vatAmount)}
                    {showBothCurrencies && (
                      <span className="text-gray-500 ml-1">
                        ({formatCurrency(toEur(vatAmount), 'EUR')})
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-lg font-bold border-t border-indigo-300 pt-3 mt-2">
                  <span className="text-indigo-900">ОБЩО:</span>
                  <span className="text-indigo-600">
                    {formatCurrency(total)}
                    {showBothCurrencies && (
                      <span className="text-gray-500 text-sm ml-1">
                        ({formatCurrency(toEur(total), 'EUR')})
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Payment & Dates */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Payment Method */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                    <CreditCard className="w-4 h-4 text-emerald-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Метод на плащане</h3>
                </div>
                <select
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50"
                  value={formData?.paymentMethod}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      paymentMethod: e?.target.value as InvoiceFormValues['paymentMethod'],
                    })
                  }
                >
                  {invoicePaymentMethods.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </div>

              {/* Issue Date */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Calendar className="w-4 h-4 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Дата на издаване</h3>
                </div>
                <input
                  type="date"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50"
                  value={formatDate(formData?.issueDate, 'yyyy-MM-dd')}
                  onChange={(e) =>
                    setFormData({ ...formData, issueDate: new Date(e?.target.value) })
                  }
                />
              </div>

              {/* Due Date */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
                    <Calendar className="w-4 h-4 text-orange-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Падеж</h3>
                </div>
                <input
                  type="date"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50"
                  value={formData?.dueDate ? formatDate(formData?.dueDate, 'yyyy-MM-dd') : ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      dueDate: e?.target.value ? new Date(e?.target.value) : null,
                    })
                  }
                />
                <p className="text-xs text-gray-500 mt-2">Опционално</p>
              </div>
            </div>

            {/* VAT Rate & Notes */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* VAT Rate */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                    <Percent className="w-4 h-4 text-red-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">ДДС ставка</h3>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    className="w-full px-4 py-3 pr-12 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50"
                    value={formData?.vatRate}
                    onChange={(e) =>
                      setFormData({ ...formData, vatRate: parseFloat(e?.target.value) || 0 })
                    }
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">
                    %
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-2">Стандартна ставка за България: 20%</p>
              </div>

              {/* Notes */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                    <FileText className="w-4 h-4 text-gray-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Бележки</h3>
                </div>
                <textarea
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50 min-h-[80px] resize-y"
                  value={formData?.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e?.target.value })}
                  placeholder="Допълнителна информация..."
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
              disabled={addInvoice?.isPending || updateInvoice?.isPending}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-indigo-500 to-violet-500 text-white rounded-xl hover:from-indigo-600 hover:to-violet-600 transition-all font-medium shadow-lg shadow-indigo-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {addInvoice?.isPending || updateInvoice?.isPending ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Записване...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  {invoice ? 'Запази промените' : 'Създай документ'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
