import { useState } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import { X, Save, Plus, Trash2, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'

interface SystemConfigModalProps {
  title: string
  values: string[]
  onClose: () => void
  onSave: (newValues: string[]) => Promise<void>
}

export default function SystemConfigModal({
  title,
  values,
  onClose,
  onSave,
}: SystemConfigModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  // Filter out empty strings from initial values (defensive measure)
  const [items, setItems] = useState<string[]>(values.filter((v) => v && v.trim() !== ''))
  const [newItem, setNewItem] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const handleAddItem = () => {
    const trimmedItem = newItem.trim()

    // Validation
    if (!trimmedItem) {
      return
    }

    // Check for duplicates
    if (items.includes(trimmedItem)) {
      toast.error('Тази стойност вече съществува!')
      return
    }

    setItems([...items, trimmedItem])
    setNewItem('')
  }

  const handleDeleteItem = (index: number) => {
    if (items.length === 1) {
      toast.error('Не можете да изтриете последната стойност!')
      return
    }

    const confirmDelete = window.confirm(
      `Сигурни ли сте, че искате да изтриете "${items[index]}"?\n\nВнимание: Ако тази стойност се използва в системата, това може да причини проблеми.`
    )

    if (confirmDelete) {
      setItems(items.filter((_, i) => i !== index))
    }
  }

  const handleSave = async () => {
    if (items.length === 0) {
      toast.error('Трябва да има поне една стойност!')
      return
    }

    setIsSaving(true)
    try {
      await onSave(items)
      onClose()
    } catch (error) {
      console.error('Error saving config:', error)
      // Error toast is handled by the hook
    } finally {
      setIsSaving(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleAddItem()
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      role="presentation"
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="system-config-modal-title"
        tabIndex={-1}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90dvh] overflow-y-auto animate-scale-in focus:outline-none"
      >
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 id="system-config-modal-title" className="text-2xl font-bold text-gray-900">
            Редактиране: {title}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Info Alert */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <h4 className="font-semibold text-blue-900">Внимание</h4>
              <p className="text-sm text-blue-700">
                Промените в тези настройки ще се отразят на всички dropdown менюта в системата.
                Внимавайте при изтриване на стойности, които може да се използват в съществуващи
                записи.
              </p>
            </div>
          </div>

          {/* Add New Item */}
          <div>
            <label className="label">Добавяне на нова стойност</label>
            <div className="flex gap-2">
              <input
                type="text"
                className="input flex-1"
                placeholder="Въведете нова стойност..."
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                onKeyPress={handleKeyPress}
              />
              <button
                type="button"
                onClick={handleAddItem}
                disabled={!newItem.trim()}
                className="btn btn-primary px-4"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Current Items */}
          <div>
            <label className="label">Текущи стойности ({items.length})</label>
            <div className="space-y-2 max-h-[400px] overflow-y-auto border border-gray-200 rounded-lg p-3">
              {items.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p>Няма стойности</p>
                  <p className="text-sm">Добавете поне една стойност</p>
                </div>
              ) : (
                items.map((item, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors group"
                  >
                    <div className="flex items-center gap-3 flex-1">
                      <div className="w-8 h-8 bg-primary-light rounded-full flex items-center justify-center text-primary font-semibold text-sm">
                        {index + 1}
                      </div>
                      <span className="text-gray-900 font-medium">{item}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(index)}
                      className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                      title="Изтрий"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="sticky bottom-0 z-20 bg-white border-t border-gray-200 px-6 py-4 flex gap-3">
          <button type="button" onClick={onClose} className="btn btn-secondary flex-1">
            Отказ
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || items.length === 0}
            className="btn btn-primary flex-1"
          >
            {isSaving ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Запазване...
              </>
            ) : (
              <>
                <Save className="w-5 h-5" />
                Запази промените
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
