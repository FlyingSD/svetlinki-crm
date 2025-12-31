import { useState, useEffect, memo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import {
  X,
  Save,
  Package,
  Tag,
  FileText,
  DollarSign,
  Layers,
  MapPin,
  Truck,
  ToggleLeft,
  TrendingUp,
} from 'lucide-react'
import { useAddInventoryItem, useUpdateInventoryItem } from '@/hooks/useInventory'
import { useAuth } from '@/hooks/useAuth'
import { useSystemConfig } from '@/hooks/useSystemConfig'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { InventoryItem, InventoryFormValues } from '@/types'

interface InventoryModalProps {
  item?: InventoryItem | null
  onClose: () => void
}

function InventoryModal({ item, onClose }: InventoryModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const { user } = useAuth()
  const addItem = useAddInventoryItem()
  const updateItem = useUpdateInventoryItem()
  const { config } = useSystemConfig()
  const { primaryCurrency, showBothCurrencies, toEur, toBgn } = useCurrencyFormatter()

  const [formData, setFormData] = useState<InventoryFormValues>({
    sku: '',
    name: '',
    category: config.inventoryCategories[0] || 'Други',
    description: '',
    purchasePrice: 0,
    salePrice: 0,
    currentStock: 0,
    minimumStock: 5,
    location: '',
    supplier: '',
    isActive: true,
  })

  // EUR prices for dual currency mode
  const [purchasePriceEUR, setPurchasePriceEUR] = useState(0)
  const [salePriceEUR, setSalePriceEUR] = useState(0)

  // Sync EUR prices when item changes
  useEffect(() => {
    if (item) {
      setPurchasePriceEUR(toEur(item.purchasePrice))
      setSalePriceEUR(toEur(item.salePrice))
    }
  }, [item, toEur])

  // Handle BGN purchase price change
  const handlePurchasePriceBGNChange = (value: number) => {
    setFormData({ ...formData, purchasePrice: value })
    setPurchasePriceEUR(toEur(value))
  }

  // Handle EUR purchase price change
  const handlePurchasePriceEURChange = (value: number) => {
    setPurchasePriceEUR(value)
    setFormData({ ...formData, purchasePrice: toBgn(value) })
  }

  // Handle BGN sale price change
  const handleSalePriceBGNChange = (value: number) => {
    setFormData({ ...formData, salePrice: value })
    setSalePriceEUR(toEur(value))
  }

  // Handle EUR sale price change
  const handleSalePriceEURChange = (value: number) => {
    setSalePriceEUR(value)
    setFormData({ ...formData, salePrice: toBgn(value) })
  }

  // Load item data if editing
  useEffect(() => {
    if (item) {
      setFormData({
        sku: item?.sku,
        name: item?.name,
        category: item?.category,
        description: item?.description || '',
        purchasePrice: item?.purchasePrice,
        salePrice: item?.salePrice,
        currentStock: item?.currentStock,
        minimumStock: item?.minimumStock,
        location: item?.location || '',
        supplier: item?.supplier || '',
        isActive: item?.isActive,
      })
    }
  }, [item])

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    if (!user) {
      return
    }

    if (item) {
      // Update existing item (don't update currentStock here, use stock transactions)
      const { currentStock, ...updateData } = formData
      await updateItem?.mutateAsync({
        id: item?.id,
        data: updateData,
      })
    } else {
      // Add new item
      await addItem?.mutateAsync(formData)
    }

    onClose()
  }

  const calculateProfit = () => {
    const profit = formData?.salePrice - formData?.purchasePrice
    const profitPercent =
      formData?.purchasePrice > 0 ? ((profit / formData?.purchasePrice) * 100).toFixed(1) : '0'
    return { profit, profitPercent }
  }

  const { profit, profitPercent } = calculateProfit()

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
        aria-labelledby="inventory-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl max-h-[90dvh] overflow-hidden animate-scale-in flex flex-col focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Header */}
        <div className="bg-gradient-to-r from-blue-500 to-indigo-500 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
              <Package className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 id="inventory-modal-title" className="text-xl font-bold text-white">
                {item ? 'Редактиране на артикул' : 'Нов артикул'}
              </h2>
              <p className="text-white/80 text-sm">
                {item ? 'Променете данните за артикула' : 'Добавете нов артикул в склада'}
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
              {/* Name */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Package className="w-4 h-4 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Име на артикул</h3>
                </div>
                <input
                  type="text"
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50"
                  placeholder="Абакус 13 реда"
                  value={formData?.name}
                  onChange={(e) => setFormData({ ...formData, name: e?.target.value })}
                />
              </div>

              {/* SKU */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                    <Tag className="w-4 h-4 text-purple-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">SKU код</h3>
                </div>
                <input
                  type="text"
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50"
                  placeholder="ABA-001"
                  value={formData?.sku}
                  onChange={(e) => setFormData({ ...formData, sku: e?.target.value })}
                />
                <p className="text-xs text-gray-500 mt-2">Уникален складов код</p>
              </div>

              {/* Category */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                    <Layers className="w-4 h-4 text-indigo-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Категория</h3>
                </div>
                <select
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50"
                  value={formData?.category}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      category: e.target.value,
                    })
                  }
                >
                  {config.inventoryCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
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
                    className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                  />
                  <div>
                    <span className="font-medium text-gray-700">Артикулът е активен</span>
                    <p className="text-xs text-gray-500">Неактивните не се показват в списъка</p>
                  </div>
                </label>
              </div>

              {/* Description - Full Width */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                    <FileText className="w-4 h-4 text-gray-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Описание</h3>
                </div>
                <textarea
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50 min-h-[80px] resize-y"
                  placeholder="Подробно описание на артикула..."
                  value={formData?.description}
                  onChange={(e) => setFormData({ ...formData, description: e?.target.value })}
                />
              </div>

              {/* Prices - Full Width */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                    <DollarSign className="w-4 h-4 text-emerald-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Цени</h3>
                </div>

                {showBothCurrencies ? (
                  <div className="space-y-4">
                    {/* Purchase Price - Dual */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Входна цена
                      </label>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="relative">
                          <input
                            type="number"
                            required
                            min="0"
                            step="0.01"
                            className="w-full px-4 py-3 pr-12 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50"
                            placeholder="0.00"
                            value={formData?.purchasePrice || ''}
                            onChange={(e) => handlePurchasePriceBGNChange(Number(e?.target.value))}
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium">
                            лв
                          </span>
                        </div>
                        <div className="relative">
                          <input
                            type="number"
                            required
                            min="0"
                            step="0.01"
                            className="w-full px-4 py-3 pr-10 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50"
                            placeholder="0.00"
                            value={purchasePriceEUR || ''}
                            onChange={(e) => handlePurchasePriceEURChange(Number(e?.target.value))}
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium">
                            €
                          </span>
                        </div>
                      </div>
                    </div>
                    {/* Sale Price - Dual */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Продажна цена
                      </label>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="relative">
                          <input
                            type="number"
                            required
                            min="0"
                            step="0.01"
                            className="w-full px-4 py-3 pr-12 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50"
                            placeholder="0.00"
                            value={formData?.salePrice || ''}
                            onChange={(e) => handleSalePriceBGNChange(Number(e?.target.value))}
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium">
                            лв
                          </span>
                        </div>
                        <div className="relative">
                          <input
                            type="number"
                            required
                            min="0"
                            step="0.01"
                            className="w-full px-4 py-3 pr-10 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50"
                            placeholder="0.00"
                            value={salePriceEUR || ''}
                            onChange={(e) => handleSalePriceEURChange(Number(e?.target.value))}
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium">
                            €
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Single Currency Mode */
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Входна цена ({primaryCurrency})
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          required
                          min="0"
                          step="0.01"
                          className="w-full px-4 py-3 pr-12 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50"
                          placeholder="0.00"
                          value={formData?.purchasePrice || ''}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              purchasePrice: Number(e?.target.value),
                            })
                          }
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium">
                          {primaryCurrency === 'EUR' ? '€' : 'лв'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Продажна цена ({primaryCurrency})
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          required
                          min="0"
                          step="0.01"
                          className="w-full px-4 py-3 pr-12 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50"
                          placeholder="0.00"
                          value={formData?.salePrice || ''}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              salePrice: Number(e?.target.value),
                            })
                          }
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium">
                          {primaryCurrency === 'EUR' ? '€' : 'лв'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Profit Calculation */}
                {formData?.purchasePrice > 0 && formData?.salePrice > 0 && (
                  <div className="mt-4 p-4 bg-gradient-to-r from-emerald-50 to-green-50 rounded-xl border border-emerald-200 flex items-center gap-3">
                    <TrendingUp className="w-5 h-5 text-emerald-600" />
                    <p className="text-sm text-gray-700">
                      <span className="font-semibold">Печалба:</span> {profit?.toFixed(2)}{' '}
                      {primaryCurrency === 'EUR' ? '€' : 'лв'} ({profitPercent}%)
                    </p>
                  </div>
                )}
              </div>

              {/* Stock Levels */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                    <Layers className="w-4 h-4 text-amber-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">
                    {item ? 'Наличност (преглед)' : 'Начална наличност'}
                  </h3>
                </div>
                <input
                  type="number"
                  required
                  min="0"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50 disabled:bg-gray-100 disabled:text-gray-500"
                  placeholder="0"
                  value={formData?.currentStock || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      currentStock: Number(e?.target.value),
                    })
                  }
                  disabled={!!item}
                />
                {item && (
                  <p className="text-xs text-gray-500 mt-2">
                    Използвайте бутоните "+" и "-" за промяна
                  </p>
                )}
              </div>

              {/* Minimum Stock */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                    <Layers className="w-4 h-4 text-red-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Минимален запас</h3>
                </div>
                <input
                  type="number"
                  required
                  min="0"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50"
                  placeholder="5"
                  value={formData?.minimumStock || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      minimumStock: Number(e?.target.value),
                    })
                  }
                />
                <p className="text-xs text-gray-500 mt-2">Известие при достигане на този брой</p>
              </div>

              {/* Location */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-cyan-100 rounded-lg flex items-center justify-center">
                    <MapPin className="w-4 h-4 text-cyan-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Локация в склада</h3>
                </div>
                <input
                  type="text"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50"
                  placeholder="Рафт А-3"
                  value={formData?.location}
                  onChange={(e) => setFormData({ ...formData, location: e?.target.value })}
                />
              </div>

              {/* Supplier */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
                    <Truck className="w-4 h-4 text-orange-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Доставчик</h3>
                </div>
                <input
                  type="text"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50"
                  placeholder="Име на доставчик"
                  value={formData?.supplier}
                  onChange={(e) => setFormData({ ...formData, supplier: e?.target.value })}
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
              disabled={addItem?.isPending || updateItem?.isPending}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-xl hover:from-blue-600 hover:to-indigo-600 transition-all font-medium shadow-lg shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {addItem?.isPending || updateItem?.isPending ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Запазване...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  {item ? 'Запази промените' : 'Добави артикул'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default memo(InventoryModal)
