import { useState, useEffect, useRef, useCallback } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import {
  Plus,
  Search,
  Edit,
  Trash2,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Package,
  DollarSign,
  X,
  ChevronDown,
  MoreVertical,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import {
  useInventory,
  useDeleteInventoryItem,
  useInventoryStats,
  useLowStockItems,
} from '@/hooks/useInventory'
import { bgnToEur } from '@/utils/formatters'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { InventoryItem } from '@/types'
import InventoryModal from '@/components/InventoryModal'
import StockTransactionModal from '@/components/StockTransactionModal'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import PullToRefreshIndicator from '@/components/PullToRefresh'

export default function InventoryPage() {
  // 🔒 IMPORTANT: ALL hooks MUST be at the top, before any conditional returns
  const { userData, isAdmin } = useAuth()
  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()
  const { inventory, loading } = useInventory({ limit: 50 })
  const deleteItem = useDeleteInventoryItem()
  const stats = useInventoryStats()
  const { lowStockItems } = useLowStockItems()
  const [searchParams, setSearchParams] = useSearchParams()
  const highlightProcessed = useRef(false)

  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null)
  const [isStockModalOpen, setIsStockModalOpen] = useState(false)
  const [stockModalType, setStockModalType] = useState<'IN' | 'OUT'>('IN')
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null)

  // Pull-to-refresh for mobile
  const handleRefresh = useCallback(async () => {
    // Firestore uses real-time subscriptions - refresh provides visual feedback
    await new Promise((resolve) => setTimeout(resolve, 800))
  }, [])

  const {
    containerRef,
    pullProgress,
    isRefreshing,
    pullDistance,
  } = usePullToRefresh({ onRefresh: handleRefresh })

  // Handle highlight parameter from notification navigation
  useEffect(() => {
    if (loading || highlightProcessed.current) {return}

    const highlightId = searchParams.get('highlight')
    if (highlightId && inventory && inventory.length > 0) {
      const itemToHighlight = inventory.find(item => item.id === highlightId)
      if (itemToHighlight) {
        // Open the inventory item edit modal
        setEditingItem(itemToHighlight)
        setIsModalOpen(true)
        highlightProcessed.current = true
        // Clear the highlight parameter from URL
        setSearchParams({}, { replace: true })
      }
    }
  }, [loading, inventory, searchParams, setSearchParams])

  // Get unique categories
  const categories = Array.from(new Set(inventory?.map((item) => item?.category)))

  // Filter inventory
  const filteredInventory = inventory?.filter((item) => {
    const matchesSearch =
      item?.name.toLowerCase().includes(searchTerm?.toLowerCase()) ||
      item?.sku.toLowerCase().includes(searchTerm?.toLowerCase())
    const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter
    const matchesActive = item?.isActive

    return matchesSearch && matchesCategory && matchesActive
  })

  const handleEdit = (item: InventoryItem) => {
    setEditingItem(item)
    setIsModalOpen(true)
    setOpenDropdownId(null)
  }

  const handleDelete = async (itemId: string, itemName: string) => {
    if (window.confirm(`Сигурни ли сте, че искате да изтриете ${itemName}?`)) {
      await deleteItem?.mutateAsync(itemId)
    }
    setOpenDropdownId(null)
  }

  const handleAddStock = (item: InventoryItem) => {
    setSelectedItem(item)
    setStockModalType('IN')
    setIsStockModalOpen(true)
    setOpenDropdownId(null)
  }

  const handleRemoveStock = (item: InventoryItem) => {
    setSelectedItem(item)
    setStockModalType('OUT')
    setIsStockModalOpen(true)
    setOpenDropdownId(null)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingItem(null)
  }

  const handleCloseStockModal = () => {
    setIsStockModalOpen(false)
    setSelectedItem(null)
  }

  const handleClearAllFilters = () => {
    setSearchTerm('')
    setCategoryFilter('all')
  }

  const getStockStatus = (item: InventoryItem) => {
    if (item.currentStock === 0) {
      return { color: 'text-red-600 bg-red-50', text: 'Изчерпан' }
    } else if (item?.currentStock <= item?.minimumStock) {
      return { color: 'text-orange-600 bg-orange-50', text: 'Нисък запас' }
    } else {
      return { color: 'text-green-600 bg-green-50', text: 'В наличност' }
    }
  }

  // 🔒 All conditional returns MUST be after all hooks
  // 🔒 SECURITY: Only teachers and admins can view inventory
  if (userData?.role === 'parent') {
    return <Navigate to="/" replace />
  }

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане на склада...</p>
        </div>
      </div>
    )
  }

  const hasActiveFilters = searchTerm || categoryFilter !== 'all'

  return (
    <div
      ref={containerRef}
      className="p-6 space-y-6 animate-fade-in relative"
    >
      <PullToRefreshIndicator
        progress={pullProgress}
        isRefreshing={isRefreshing}
        pullDistance={pullDistance}
      />
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Складова база</h1>
          <p className="text-gray-600 mt-1">
            {isAdmin
              ? 'Управление на учебни материали и инвентар'
              : 'Преглед и продажба на учебни материали'}
          </p>
        </div>
        {isAdmin && (
          <button onClick={() => setIsModalOpen(true)} className="btn btn-primary">
            <Plus className="w-5 h-5" />
            Добави артикул
          </button>
        )}
      </div>

      {/* Stats - Bento Style */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Total Items */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 p-6 text-white shadow-lg shadow-blue-500/20">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <Package className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-blue-100">Общо артикули</p>
            <p className="mt-2 text-3xl font-bold">{stats?.totalItems || 0}</p>
            <p className="mt-1 text-sm text-blue-100">активни продукта</p>
          </div>
        </div>

        {/* Total Value */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 p-6 text-white shadow-lg shadow-green-500/20">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <DollarSign className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-green-100">Обща стойност</p>
            <p className="mt-2 text-3xl font-bold">{formatCurrency(stats?.totalValue || 0)}</p>
            <p className="mt-1 text-sm text-green-100">на склад</p>
          </div>
        </div>

        {/* Low Stock */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 p-6 text-white shadow-lg shadow-orange-500/20">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <AlertTriangle className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-orange-100">Нисък запас</p>
            <p className="mt-2 text-3xl font-bold">{stats?.lowStockCount || 0}</p>
            <p className="mt-1 text-sm text-orange-100">нуждаят се от зареждане</p>
          </div>
        </div>

        {/* Out of Stock */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 p-6 text-white shadow-lg shadow-red-500/20">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <Package className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-red-100">Изчерпани</p>
            <p className="mt-2 text-3xl font-bold">{stats?.outOfStockCount || 0}</p>
            <p className="mt-1 text-sm text-red-100">без наличност</p>
          </div>
        </div>
      </div>

      {/* Low Stock Alerts */}
      {lowStockItems?.length > 0 && (
        <div className="rounded-2xl border-l-4 border-orange-500 bg-gradient-to-r from-orange-50 to-amber-50 p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-orange-100 rounded-xl">
              <AlertTriangle className="w-6 h-6 text-orange-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900 mb-2">
                Внимание: {lowStockItems?.length} артикула с нисък запас
              </h3>
              <div className="flex flex-wrap gap-2">
                {lowStockItems?.map((item) => (
                  <span
                    key={item?.id}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-orange-700 border border-orange-200 text-sm font-medium shadow-sm"
                  >
                    {item?.name} ({item?.currentStock} бр.)
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Filters */}
      <div className="card rounded-2xl">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="w-full flex items-center justify-between p-4 text-left"
        >
          <div className="flex items-center gap-3">
            <Search className="w-5 h-5 text-gray-400" />
            <span className="font-medium text-gray-900">Филтри и търсене</span>
            {hasActiveFilters && (
              <span className="px-2 py-0.5 text-xs font-medium bg-primary text-white rounded-full">
                Активни
              </span>
            )}
          </div>
          <ChevronDown
            className={`w-5 h-5 text-gray-400 transition-transform ${showFilters ? 'rotate-180' : ''}`}
          />
        </button>

        {showFilters && (
          <div className="px-4 pb-4 border-t border-gray-100 pt-4 space-y-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Търсене по име или SKU код..."
                className="input pl-10 w-full"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e?.target.value)}
              />
            </div>

            {/* Category filter */}
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => setCategoryFilter('all')}
                className={`btn ${categoryFilter === 'all' ? 'btn-primary' : 'btn-ghost'}`}
              >
                Всички ({inventory?.filter((i) => i?.isActive).length})
              </button>
              {categories?.map((category) => (
                <button
                  key={category}
                  onClick={() => setCategoryFilter(category)}
                  className={`btn ${categoryFilter === category ? 'btn-primary' : 'btn-ghost'}`}
                >
                  {category} (
                  {inventory?.filter((i) => i.category === category && i?.isActive).length})
                </button>
              ))}
            </div>

            {/* Clear All Filters Button */}
            {hasActiveFilters && (
              <button
                onClick={handleClearAllFilters}
                className="btn btn-ghost text-gray-600"
                title="Изчисти всички филтри"
              >
                <X className="w-4 h-4" />
                Изчисти всички филтри
              </button>
            )}
          </div>
        )}
      </div>

      {/* Inventory Cards Grid */}
      {filteredInventory?.length === 0 ? (
        <div className="card rounded-2xl text-center py-12">
          <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Няма намерени артикули</h3>
          <p className="text-gray-600 mb-4">
            {searchTerm
              ? 'Опитайте с друг критерий за търсене'
              : isAdmin
                ? 'Започнете като добавите първия артикул'
                : 'Няма налични артикули в момента'}
          </p>
          {!searchTerm && isAdmin && (
            <button onClick={() => setIsModalOpen(true)} className="btn btn-primary">
              <Plus className="w-5 h-5" />
              Добави първи артикул
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredInventory?.map((item) => {
            const status = getStockStatus(item)
            const totalValue = item?.currentStock * item?.purchasePrice
            const profit = item?.salePrice - item?.purchasePrice
            const profitPercent = ((profit / item?.purchasePrice) * 100).toFixed(0)

            return (
              <div
                key={item?.id}
                className="card rounded-2xl hover:shadow-lg transition-all duration-200 border border-gray-100"
              >
                {/* Card Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900">{item?.name}</h3>
                    <p className="text-sm text-gray-500">SKU: {item?.sku}</p>
                  </div>
                  <div className="relative">
                    <button
                      onClick={() =>
                        setOpenDropdownId(openDropdownId === item?.id ? null : item?.id)
                      }
                      className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      <MoreVertical className="w-5 h-5 text-gray-400" />
                    </button>

                    {/* Dropdown Menu */}
                    {openDropdownId === item?.id && (
                      <>
                        <div
                          className="fixed inset-0 z-10"
                          onClick={() => setOpenDropdownId(null)}
                        />
                        <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-20">
                          <button
                            onClick={() => handleAddStock(item)}
                            className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2 text-green-600"
                          >
                            <TrendingUp className="w-4 h-4" />
                            Добави наличност
                          </button>
                          <button
                            onClick={() => handleRemoveStock(item)}
                            className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2 text-orange-600"
                          >
                            <TrendingDown className="w-4 h-4" />
                            Продай / Извади
                          </button>
                          {isAdmin && (
                            <>
                              <hr className="my-1 border-gray-100" />
                              <button
                                onClick={() => handleEdit(item)}
                                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2"
                              >
                                <Edit className="w-4 h-4" />
                                Редактиране
                              </button>
                              <button
                                onClick={() => handleDelete(item?.id, item?.name)}
                                className="w-full px-4 py-2 text-left text-sm hover:bg-red-50 flex items-center gap-2 text-red-600"
                              >
                                <Trash2 className="w-4 h-4" />
                                Изтриване
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Category Badge */}
                <div className="mb-4">
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-sm font-medium">
                    {item?.category}
                  </span>
                </div>

                {/* Stock Info */}
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-xs text-gray-500 mb-1">Наличност</p>
                    <p className="text-lg font-bold text-gray-900">{item?.currentStock} бр.</p>
                    <p className="text-xs text-gray-500">мин: {item?.minimumStock}</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-xs text-gray-500 mb-1">Стойност</p>
                    <p className="text-lg font-bold text-gray-900">{formatCurrency(totalValue)}</p>
                    <p className="text-xs text-gray-500">на склад</p>
                  </div>
                </div>

                {/* Prices */}
                <div className="flex items-center justify-between py-3 border-t border-gray-100">
                  <div>
                    <p className="text-xs text-gray-500">Покупна</p>
                    <p className="font-medium text-gray-600">
                      {formatCurrency(item?.purchasePrice)}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-green-600">Печалба</p>
                    <p className="font-medium text-green-600">+{profitPercent}%</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-500">Продажна</p>
                    <p className="font-bold text-gray-900">{formatCurrency(item?.salePrice)}</p>
                  </div>
                </div>

                {/* Status */}
                <div className="pt-3 border-t border-gray-100">
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${status?.color}`}>
                    {status?.text}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Inventory Modal */}
      {isModalOpen && <InventoryModal item={editingItem} onClose={handleCloseModal} />}

      {/* Stock Transaction Modal */}
      {isStockModalOpen && selectedItem && (
        <StockTransactionModal
          item={selectedItem}
          type={stockModalType}
          onClose={handleCloseStockModal}
        />
      )}
    </div>
  )
}
