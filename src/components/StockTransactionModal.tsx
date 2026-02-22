import { useState, memo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import {
  X,
  Save,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  Package,
  FileText,
  DollarSign,
  Hash,
  ClipboardList,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAddStockTransaction } from '@/hooks/useInventory'
import { useAuth } from '@/hooks/useAuth'
import { useSystemConfig } from '@/hooks/useSystemConfig'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { InventoryItem, StockTransaction, StockTransactionFormValues } from '@/types'

interface StockTransactionModalProps {
  item: InventoryItem
  type: 'IN' | 'OUT'
  onClose: () => void
}

function StockTransactionModal({ item, type, onClose }: StockTransactionModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const { user } = useAuth()
  const addTransaction = useAddStockTransaction()
  const { config } = useSystemConfig()
  const {
    primaryCurrency,
    showBothCurrencies,
    toEur,
    toBgn,
    format: formatCurrency,
  } = useCurrencyFormatter()

  // Get default reasons from config
  const inReasons = config.stockReasons.filter(
    (r) =>
      ['Покупка от доставчик', 'Инвентаризация', 'Друго'].includes(r) ||
      !['Продажба на ученик', 'Брак'].includes(r)
  )
  const outReasons = config.stockReasons.filter(
    (r) =>
      ['Продажба на ученик', 'Брак', 'Инвентаризация', 'Друго'].includes(r) ||
      !['Покупка от доставчик'].includes(r)
  )
  const defaultInReason = inReasons[0] || config.stockReasons[0] || 'Покупка от доставчик'
  const defaultOutReason =
    outReasons.find((r) => r === 'Продажба на ученик') ||
    outReasons[0] ||
    config.stockReasons[0] ||
    'Продажба на ученик'

  const defaultPrice = type === 'IN' ? item?.purchasePrice : item?.salePrice

  const [formData, setFormData] = useState<StockTransactionFormValues>({
    inventoryItemId: item?.id,
    type: type,
    quantity: 1,
    pricePerUnit: defaultPrice,
    totalPrice: defaultPrice * 1,
    reason: type === 'IN' ? defaultInReason : defaultOutReason,
    notes: '',
  })

  // EUR price for dual currency mode
  const [pricePerUnitEUR, setPricePerUnitEUR] = useState(toEur(defaultPrice))

  // Handle BGN price change
  const handlePriceBGNChange = (value: number) => {
    setFormData({ ...formData, pricePerUnit: value, totalPrice: value * formData.quantity })
    setPricePerUnitEUR(toEur(value))
  }

  // Handle EUR price change
  const handlePriceEURChange = (value: number) => {
    setPricePerUnitEUR(value)
    const bgnValue = toBgn(value)
    setFormData({ ...formData, pricePerUnit: bgnValue, totalPrice: bgnValue * formData.quantity })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    if (!user) {
      return
    }

    // Validation: Check if OUT quantity exceeds current stock
    if (type === 'OUT' && formData?.quantity > item?.currentStock) {
      toast.error(`Недостатъчна наличност! Налично: ${item?.currentStock} бр.`)
      return
    }

    await addTransaction?.mutateAsync({
      data: formData,
      inventoryItem: item,
    })

    onClose()
  }

  const totalPrice = formData?.quantity * formData?.pricePerUnit
  const newStock =
    type === 'IN'
      ? item?.currentStock + formData?.quantity
      : item?.currentStock - formData?.quantity

  const isLowStock = newStock <= item?.minimumStock
  const isOutOfStock = newStock === 0

  // Dynamic colors based on transaction type
  const gradientFrom = type === 'IN' ? 'from-green-600' : 'from-orange-500'
  const gradientTo = type === 'IN' ? 'to-emerald-600' : 'to-amber-500'
  const accentColor = type === 'IN' ? 'green' : 'orange'
  const shadowColor = type === 'IN' ? 'shadow-green-500/25' : 'shadow-orange-500/25'

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto"
      role="presentation"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-transaction-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-3xl shadow-2xl w-full max-w-2xl my-8 overflow-hidden focus:outline-none"
      >
        {/* Header */}
        <div className={`bg-gradient-to-r ${gradientFrom} ${gradientTo} px-6 py-5`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
                {type === 'IN' ? (
                  <TrendingUp className="w-6 h-6 text-white" />
                ) : (
                  <TrendingDown className="w-6 h-6 text-white" />
                )}
              </div>
              <div>
                <h2 id="stock-transaction-modal-title" className="text-xl font-bold text-white">
                  {type === 'IN' ? 'Добавяне на наличност' : 'Изписване от склад'}
                </h2>
                <p className={`text-sm ${type === 'IN' ? 'text-green-100' : 'text-orange-100'}`}>
                  {item?.name}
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
          {/* Current Stock Info Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div
                className={`w-8 h-8 bg-${accentColor}-100 rounded-lg flex items-center justify-center`}
              >
                <Package className={`w-4 h-4 text-${accentColor}-600`} />
              </div>
              <h3 className="font-semibold text-gray-900">Информация за наличност</h3>
            </div>
            <div className="p-5">
              <div className="grid grid-cols-2 gap-6">
                <div className="text-center p-4 bg-gray-50 rounded-xl">
                  <p className="text-sm text-gray-600 mb-1">Текуща наличност</p>
                  <p className="text-3xl font-bold text-gray-900">
                    {item?.currentStock}{' '}
                    <span className="text-lg font-normal text-gray-500">бр.</span>
                  </p>
                </div>
                <div
                  className={`text-center p-4 rounded-xl ${
                    isOutOfStock ? 'bg-red-50' : isLowStock ? 'bg-orange-50' : 'bg-green-50'
                  }`}
                >
                  <p className="text-sm text-gray-600 mb-1">След операцията</p>
                  <p
                    className={`text-3xl font-bold ${
                      isOutOfStock
                        ? 'text-red-600'
                        : isLowStock
                          ? 'text-orange-600'
                          : 'text-green-600'
                    }`}
                  >
                    {newStock} <span className="text-lg font-normal opacity-70">бр.</span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Warning for low stock */}
          {(isLowStock || isOutOfStock) && type === 'OUT' && (
            <div
              className={`p-4 rounded-2xl border flex items-start gap-3 ${
                isOutOfStock ? 'bg-red-50 border-red-200' : 'bg-orange-50 border-orange-200'
              }`}
            >
              <AlertCircle
                className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
                  isOutOfStock ? 'text-red-600' : 'text-orange-600'
                }`}
              />
              <div className="flex-1">
                <p className={`font-semibold ${isOutOfStock ? 'text-red-900' : 'text-orange-900'}`}>
                  {isOutOfStock ? 'Внимание: Артикулът ще се изчерпи!' : 'Внимание: Нисък запас!'}
                </p>
                <p className={`text-sm ${isOutOfStock ? 'text-red-700' : 'text-orange-700'}`}>
                  {isOutOfStock
                    ? 'След тази операция артикулът няма да е наличен.'
                    : `Минималният запас е ${item?.minimumStock} бр.`}
                </p>
              </div>
            </div>
          )}

          {/* Quantity Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                <Hash className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="font-semibold text-gray-900">Количество</h3>
            </div>
            <div className="p-5">
              <input
                type="number"
                required
                min="1"
                max={type === 'OUT' ? item?.currentStock : undefined}
                className={`w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-${accentColor}-500 focus:border-${accentColor}-500 transition-all text-lg font-medium`}
                placeholder="0"
                value={formData?.quantity || ''}
                onChange={(e) => {
                  const newQuantity = Number(e?.target.value)
                  setFormData({
                    ...formData,
                    quantity: newQuantity,
                    totalPrice: newQuantity * formData.pricePerUnit,
                  })
                }}
              />
              {type === 'OUT' && (
                <p className="text-sm text-gray-500 mt-2">Максимум: {item?.currentStock} бр.</p>
              )}
            </div>
          </div>

          {/* Price Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                <DollarSign className="w-4 h-4 text-emerald-600" />
              </div>
              <h3 className="font-semibold text-gray-900">Цена за единица</h3>
            </div>
            <div className="p-5">
              {showBothCurrencies ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Цена (BGN) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      className={`w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-${accentColor}-500 focus:border-${accentColor}-500 transition-all`}
                      placeholder="0.00"
                      value={formData?.pricePerUnit || ''}
                      onChange={(e) => handlePriceBGNChange(Number(e?.target.value))}
                    />
                    <p className="text-xs text-gray-500 mt-2">
                      Предложена: {formatCurrency(defaultPrice, 'BGN')}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Цена (EUR)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className={`w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-${accentColor}-500 focus:border-${accentColor}-500 transition-all`}
                      placeholder="0.00"
                      value={pricePerUnitEUR || ''}
                      onChange={(e) => handlePriceEURChange(Number(e?.target.value))}
                    />
                    <p className="text-xs text-gray-500 mt-2">
                      Предложена: {formatCurrency(toEur(defaultPrice), 'EUR')}
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Цена ({primaryCurrency}) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    className={`w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-${accentColor}-500 focus:border-${accentColor}-500 transition-all`}
                    placeholder="0.00"
                    value={formData?.pricePerUnit || ''}
                    onChange={(e) => {
                      const newPrice = Number(e?.target.value)
                      setFormData({
                        ...formData,
                        pricePerUnit: newPrice,
                        totalPrice: newPrice * formData.quantity,
                      })
                    }}
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    Предложена: {formatCurrency(defaultPrice)}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Total Price Banner */}
          <div
            className={`bg-gradient-to-br ${type === 'IN' ? 'from-green-50 to-emerald-50 border-green-200' : 'from-orange-50 to-amber-50 border-orange-200'} rounded-2xl border p-5`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 ${type === 'IN' ? 'bg-green-100' : 'bg-orange-100'} rounded-xl flex items-center justify-center`}
                >
                  <DollarSign
                    className={`w-5 h-5 ${type === 'IN' ? 'text-green-600' : 'text-orange-600'}`}
                  />
                </div>
                <span className="text-gray-700 font-medium">Обща стойност</span>
              </div>
              <p
                className={`text-2xl font-bold ${type === 'IN' ? 'text-green-600' : 'text-orange-600'}`}
              >
                {formatCurrency(totalPrice)}
              </p>
            </div>
          </div>

          {/* Reason Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                <ClipboardList className="w-4 h-4 text-purple-600" />
              </div>
              <h3 className="font-semibold text-gray-900">Причина</h3>
            </div>
            <div className="p-5">
              <select
                required
                className={`w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-${accentColor}-500 focus:border-${accentColor}-500 transition-all`}
                value={formData?.reason}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    reason: e.target.value,
                  })
                }
              >
                {config.stockReasons.map((reason) => (
                  <option key={reason} value={reason}>
                    {reason}
                  </option>
                ))}
              </select>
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
                className={`w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-${accentColor}-500 focus:border-${accentColor}-500 transition-all resize-none`}
                rows={3}
                placeholder="Допълнителна информация..."
                value={formData?.notes}
                onChange={(e) => setFormData({ ...formData, notes: e?.target.value })}
              />
            </div>
          </div>

          {/* Summary Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div
                className={`w-8 h-8 ${type === 'IN' ? 'bg-green-100' : 'bg-orange-100'} rounded-lg flex items-center justify-center`}
              >
                {type === 'IN' ? (
                  <TrendingUp className={`w-4 h-4 text-green-600`} />
                ) : (
                  <TrendingDown className={`w-4 h-4 text-orange-600`} />
                )}
              </div>
              <h3 className="font-semibold text-gray-900">Обобщение</h3>
            </div>
            <div className="p-5 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Операция:</span>
                <span
                  className={`font-medium ${type === 'IN' ? 'text-green-600' : 'text-orange-600'}`}
                >
                  {type === 'IN' ? 'Добавяне (+)' : 'Изписване (-)'}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Количество:</span>
                <span className="font-medium text-gray-900">{formData?.quantity} бр.</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Текуща наличност:</span>
                <span className="font-medium text-gray-900">{item?.currentStock} бр.</span>
              </div>
              <div className="flex justify-between text-lg font-bold border-t border-gray-200 pt-3">
                <span className="text-gray-900">Нова наличност:</span>
                <span
                  className={`${
                    isOutOfStock
                      ? 'text-red-600'
                      : isLowStock
                        ? 'text-orange-600'
                        : 'text-green-600'
                  }`}
                >
                  {newStock} бр.
                </span>
              </div>
            </div>
          </div>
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
            disabled={addTransaction?.isPending}
            className={`flex-1 px-6 py-3 bg-gradient-to-r ${gradientFrom} ${gradientTo} text-white rounded-xl font-medium hover:opacity-90 transition-all shadow-lg ${shadowColor} disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2`}
          >
            {addTransaction?.isPending ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Запазване...
              </>
            ) : (
              <>
                <Save className="w-5 h-5" />
                {type === 'IN' ? 'Добави наличност' : 'Изпиши от склада'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

// PERFORMANCE FIX: Wrap in React.memo to prevent unnecessary re-renders
export default memo(StockTransactionModal)
