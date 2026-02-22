import { useState } from 'react'
import {
  Edit,
  CreditCard,
  DollarSign,
  Calendar,
  Package,
  TrendingDown,
  Users,
  UserPlus,
  AlertTriangle,
  Trash2,
  Loader2,
} from 'lucide-react'
import { collection, getDocs, writeBatch } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { useSystemConfig, SystemConfig } from '@/hooks/useSystemConfig'
import SystemConfigModal from './SystemConfigModal'
import toast from 'react-hot-toast'

// Collections that can be cleared (test data)
const CLEARABLE_COLLECTIONS = [
  { key: COLLECTIONS.STUDENTS, label: 'Ученици', icon: Users },
  { key: COLLECTIONS.PARENTS, label: 'Родители', icon: UserPlus },
  { key: COLLECTIONS.PAYMENTS, label: 'Плащания', icon: CreditCard },
  { key: COLLECTIONS.PAYMENT_ITEMS, label: 'Артикули в плащания', icon: Package },
  { key: COLLECTIONS.PAYMENT_PLANS, label: 'Планове за плащане', icon: Calendar },
  { key: COLLECTIONS.EXPENSES, label: 'Разходи', icon: DollarSign },
  { key: COLLECTIONS.INVENTORY, label: 'Складови артикули', icon: Package },
  { key: COLLECTIONS.STOCK_TRANSACTIONS, label: 'Складови движения', icon: TrendingDown },
  { key: COLLECTIONS.GROUPS, label: 'Групи', icon: Users },
  { key: COLLECTIONS.EVENTS, label: 'Събития', icon: Calendar },
  { key: COLLECTIONS.HOMEWORK, label: 'Домашни', icon: Calendar },
  { key: COLLECTIONS.ATTENDANCE, label: 'Присъствия', icon: Users },
  { key: COLLECTIONS.DISCOUNTS, label: 'Отстъпки', icon: DollarSign },
]

type ConfigKey = keyof Omit<SystemConfig, 'id' | 'updatedBy' | 'updatedAt'>

interface ConfigCategory {
  key: ConfigKey
  title: string
  description: string
  icon: any
  color: string
}

const CONFIG_CATEGORIES: ConfigCategory[] = [
  {
    key: 'paymentMethods',
    title: 'Методи на плащане',
    description: 'Методи, използвани при плащания от ученици/родители',
    icon: CreditCard,
    color: 'blue',
  },
  {
    key: 'paymentArticles',
    title: 'Артикули за плащане',
    description: 'Видове артикули, които могат да се продават',
    icon: Package,
    color: 'green',
  },
  {
    key: 'expenseCategories',
    title: 'Категории разходи',
    description: 'Категории за разходи на центъра',
    icon: DollarSign,
    color: 'red',
  },
  {
    key: 'eventTypes',
    title: 'Типове събития',
    description: 'Типове събития в календара',
    icon: Calendar,
    color: 'purple',
  },
  {
    key: 'inventoryCategories',
    title: 'Категории артикули',
    description: 'Категории за складови артикули',
    icon: Package,
    color: 'orange',
  },
  {
    key: 'stockReasons',
    title: 'Причини за складови движения',
    description: 'Причини за вход/изход от склад',
    icon: TrendingDown,
    color: 'cyan',
  },
  {
    key: 'studyTypes',
    title: 'Типове обучение',
    description: 'Типове обучение за ученици (групово/индивидуално)',
    icon: Users,
    color: 'indigo',
  },
  {
    key: 'relationshipTypes',
    title: 'Типове родство',
    description: 'Родство между родители и ученици',
    icon: UserPlus,
    color: 'pink',
  },
]

// Color mappings for Tailwind classes (must be static for purging)
const COLOR_CLASSES: Record<string, { bg: string; text: string; bgLight: string }> = {
  blue: { bg: 'bg-blue-100', text: 'text-blue-600', bgLight: 'bg-blue-50' },
  green: { bg: 'bg-green-100', text: 'text-green-600', bgLight: 'bg-green-50' },
  red: { bg: 'bg-red-100', text: 'text-red-600', bgLight: 'bg-red-50' },
  purple: { bg: 'bg-purple-100', text: 'text-purple-600', bgLight: 'bg-purple-50' },
  orange: { bg: 'bg-orange-100', text: 'text-orange-600', bgLight: 'bg-orange-50' },
  cyan: { bg: 'bg-cyan-100', text: 'text-cyan-600', bgLight: 'bg-cyan-50' },
  indigo: { bg: 'bg-indigo-100', text: 'text-indigo-600', bgLight: 'bg-indigo-50' },
  pink: { bg: 'bg-pink-100', text: 'text-pink-600', bgLight: 'bg-pink-50' },
}

export default function SystemConfigTab() {
  const { config, loading, updateConfig } = useSystemConfig()
  const [editingCategory, setEditingCategory] = useState<ConfigCategory | null>(null)

  // Clear data state
  const [selectedCollections, setSelectedCollections] = useState<Set<string>>(new Set())
  const [confirmText, setConfirmText] = useState('')
  const [isClearing, setIsClearing] = useState(false)
  const [showClearSection, setShowClearSection] = useState(false)

  const handleEdit = (category: ConfigCategory) => {
    setEditingCategory(category)
  }

  const handleSave = async (newValues: string[]) => {
    if (!editingCategory) {
      return
    }

    await updateConfig({
      [editingCategory.key]: newValues,
    })
  }

  const toggleCollection = (key: string) => {
    const newSelected = new Set(selectedCollections)
    if (newSelected.has(key)) {
      newSelected.delete(key)
    } else {
      newSelected.add(key)
    }
    setSelectedCollections(newSelected)
  }

  const selectAllCollections = () => {
    if (selectedCollections.size === CLEARABLE_COLLECTIONS.length) {
      setSelectedCollections(new Set())
    } else {
      setSelectedCollections(new Set(CLEARABLE_COLLECTIONS.map((c) => c.key)))
    }
  }

  const handleClearData = async () => {
    if (confirmText !== 'ИЗТРИЙ') {
      toast.error('Моля, напишете "ИЗТРИЙ" за потвърждение')
      return
    }

    if (selectedCollections.size === 0) {
      toast.error('Моля, изберете поне една колекция')
      return
    }

    setIsClearing(true)
    let totalDeleted = 0

    try {
      for (const collectionKey of selectedCollections) {
        const collectionRef = collection(db, collectionKey)
        const snapshot = await getDocs(collectionRef)

        if (snapshot.empty) {
          continue
        }

        // Delete in batches of 500 (Firestore limit)
        const batchSize = 500
        let batch = writeBatch(db)
        let count = 0

        for (const docSnap of snapshot.docs) {
          batch.delete(docSnap.ref)
          count++
          totalDeleted++

          if (count >= batchSize) {
            await batch.commit()
            batch = writeBatch(db)
            count = 0
          }
        }

        // Commit remaining
        if (count > 0) {
          await batch.commit()
        }
      }

      toast.success(
        `Успешно изтрити ${totalDeleted} записа от ${selectedCollections.size} колекции!`
      )
      setSelectedCollections(new Set())
      setConfirmText('')
      setShowClearSection(false)
    } catch (error) {
      console.error('Error clearing data:', error)
      toast.error('Грешка при изтриване на данни')
    } finally {
      setIsClearing(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане на конфигурация...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Info Section */}
      <div className="card bg-blue-50 border-blue-200">
        <h3 className="text-lg font-semibold text-blue-900 mb-2">Системна конфигурация</h3>
        <p className="text-sm text-blue-700">
          Тук можете да управлявате всички dropdown опции в системата. Промените ще се отразят
          веднага във всички формуляри и филтри.
        </p>
      </div>

      {/* Config Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {CONFIG_CATEGORIES.map((category) => {
          const Icon = category.icon
          const colors = COLOR_CLASSES[category.color] || COLOR_CLASSES.blue
          const values = config[category.key] as string[]

          return (
            <div
              key={category.key}
              className="card hover:shadow-lg transition-shadow border border-gray-200"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-start gap-3">
                  <div className={`p-3 ${colors.bg} rounded-xl`}>
                    <Icon className={`w-6 h-6 ${colors.text}`} />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-900">{category.title}</h4>
                    <p className="text-sm text-gray-600 mt-1">{category.description}</p>
                  </div>
                </div>
                <button
                  onClick={() => handleEdit(category)}
                  className="btn btn-ghost text-sm px-3 py-2"
                  title="Редактирай"
                >
                  <Edit className="w-4 h-4" />
                </button>
              </div>

              {/* Values */}
              <div className="space-y-2">
                <div className="text-xs text-gray-500 font-medium uppercase tracking-wide">
                  Стойности ({values?.length || 0})
                </div>
                <div className="flex flex-wrap gap-2">
                  {values && values.length > 0 ? (
                    values.map((value, index) => (
                      <span
                        key={index}
                        className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${colors.bgLight} ${colors.text} border border-${category.color}-200`}
                      >
                        {value || '(празно)'}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-gray-400 italic">Няма стойности</span>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Danger Zone - Clear Test Data */}
      <div className="card border-2 border-red-200 bg-red-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-red-100 rounded-xl">
              <AlertTriangle className="w-6 h-6 text-red-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-red-900">Опасна зона</h3>
              <p className="text-sm text-red-700">Изчистване на тестови данни</p>
            </div>
          </div>
          <button
            onClick={() => setShowClearSection(!showClearSection)}
            className="btn btn-ghost text-red-600 hover:bg-red-100"
          >
            {showClearSection ? 'Скрий' : 'Покажи'}
          </button>
        </div>

        {showClearSection && (
          <div className="mt-6 space-y-4">
            <div className="p-4 bg-red-100 rounded-lg border border-red-300">
              <p className="text-sm text-red-800 font-medium">
                ⚠️ ВНИМАНИЕ: Тази операция е необратима! Всички избрани данни ще бъдат изтрити
                завинаги.
              </p>
            </div>

            {/* Select Collections */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-medium text-gray-700">
                  Изберете колекции за изчистване:
                </label>
                <button
                  onClick={selectAllCollections}
                  className="text-sm text-red-600 hover:text-red-800"
                >
                  {selectedCollections.size === CLEARABLE_COLLECTIONS.length
                    ? 'Премахни всички'
                    : 'Избери всички'}
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                {CLEARABLE_COLLECTIONS.map((col) => {
                  const Icon = col.icon
                  const isSelected = selectedCollections.has(col.key)
                  return (
                    <label
                      key={col.key}
                      className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-red-100 border-red-400 text-red-900'
                          : 'bg-white border-gray-200 hover:border-red-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleCollection(col.key)}
                        className="w-4 h-4 text-red-600 rounded focus:ring-red-500"
                      />
                      <Icon className="w-4 h-4" />
                      <span className="text-sm font-medium">{col.label}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            {/* Confirmation */}
            {selectedCollections.size > 0 && (
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-2">
                    За потвърждение напишете <span className="font-bold text-red-600">ИЗТРИЙ</span>:
                  </label>
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    className="input border-red-300 focus:border-red-500 focus:ring-red-500"
                    placeholder="ИЗТРИЙ"
                  />
                </div>

                <button
                  onClick={handleClearData}
                  disabled={isClearing || confirmText !== 'ИЗТРИЙ'}
                  className="btn w-full bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isClearing ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Изтриване...
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-5 h-5" />
                      Изтрий {selectedCollections.size} колекции
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingCategory && (
        <SystemConfigModal
          title={editingCategory.title}
          values={(config[editingCategory.key] as string[]) || []}
          onClose={() => setEditingCategory(null)}
          onSave={handleSave}
        />
      )}
    </div>
  )
}
