import { useState, useEffect, memo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import {
  X,
  Save,
  User,
  Phone,
  Mail,
  Building2,
  MapPin,
  CreditCard,
  Heart,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { useAddParent, useUpdateParent } from '@/hooks/useParents'
import { useSystemConfig } from '@/hooks/useSystemConfig'
import { Parent, ParentFormValues } from '@/types'

interface ParentModalProps {
  parent?: Parent | null
  onClose: () => void
  onParentCreated?: (parentId: string) => void
}

function ParentModal({ parent, onClose, onParentCreated }: ParentModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const addParent = useAddParent()
  const updateParent = useUpdateParent()
  const { config: systemConfig } = useSystemConfig()

  const [formData, setFormData] = useState<ParentFormValues>({
    name: '',
    phone: '',
    phone2: '',
    email: '',
    address: '',
    city: '',
    relationship: undefined,
    paymentMethod: undefined,
    companyName: '',
    companyVAT: '',
    companyAddress: '',
    notes: '',
  })

  const [showCompanyFields, setShowCompanyFields] = useState(false)

  // Load parent data if editing
  useEffect(() => {
    if (parent) {
      setFormData({
        name: parent?.name,
        phone: parent?.phone,
        phone2: parent?.phone2 || '',
        email: parent?.email || '',
        address: parent?.address || '',
        city: parent?.city || '',
        relationship: parent?.relationship,
        paymentMethod: parent?.paymentMethod,
        companyName: parent?.companyName || '',
        companyVAT: parent?.companyVAT || '',
        companyAddress: parent?.companyAddress || '',
        notes: parent?.notes || '',
      })
      setShowCompanyFields(!!(parent?.companyName || parent?.companyVAT || parent?.companyAddress))
    }
  }, [parent])

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    if (parent) {
      // Update existing parent
      await updateParent?.mutateAsync({
        id: parent?.id,
        data: formData,
      })
      onClose()
    } else {
      // Add new parent
      const newParentId = await addParent?.mutateAsync(formData)

      // Call onParentCreated callback if provided
      if (onParentCreated && newParentId) {
        onParentCreated(newParentId)
      } else {
        onClose()
      }
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="parent-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[95dvh] sm:max-h-[90dvh] overflow-y-auto animate-scale-in focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Header - Bento Style */}
        <div className="bg-gradient-to-r from-amber-500 to-orange-500 p-4 sm:p-6 flex items-center justify-between sticky top-0 z-10 rounded-t-2xl">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-10 h-10 sm:w-14 sm:h-14 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
              <Heart className="w-5 h-5 sm:w-7 sm:h-7 text-white" />
            </div>
            <div>
              <h2 id="parent-modal-title" className="text-lg sm:text-2xl font-bold text-white">
                {parent ? 'Редактиране на родител' : 'Нов родител'}
              </h2>
              {parent && <p className="text-white/80 text-sm">{parent.phone}</p>}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
          >
            <X className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6">
          {/* Bento Grid Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Section: Основна информация */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                  <User className="w-4 h-4 text-amber-600" />
                </div>
                <h3 className="font-bold text-gray-900">Основна информация</h3>
              </div>

              <div className="space-y-4">
                {/* Name */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Име и фамилия <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    data-testid="parent-name-input"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all text-gray-900"
                    placeholder="Иван Петров"
                    value={formData?.name}
                    onChange={(e) => setFormData({ ...formData, name: e?.target.value })}
                  />
                </div>

                {/* Relationship */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Родство
                  </label>
                  <select
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all text-gray-900"
                    value={formData?.relationship || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        relationship: e.target.value || undefined,
                      })
                    }
                  >
                    <option value="">Изберете...</option>
                    {systemConfig.relationshipTypes?.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Payment Method */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Метод на плащане
                  </label>
                  <select
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all text-gray-900"
                    value={formData?.paymentMethod || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        paymentMethod: e.target.value || undefined,
                      })
                    }
                  >
                    <option value="">Изберете...</option>
                    {systemConfig.paymentMethods?.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Section: Контакти */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Phone className="w-4 h-4 text-blue-600" />
                </div>
                <h3 className="font-bold text-gray-900">Контакти</h3>
              </div>

              <div className="space-y-4">
                {/* Phone */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Телефон <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    data-testid="parent-phone-input"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900"
                    placeholder="+359 888 123 456"
                    value={formData?.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e?.target.value })}
                  />
                </div>

                {/* Phone 2 */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Втори телефон
                  </label>
                  <input
                    type="tel"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900"
                    placeholder="+359 888 123 456"
                    value={formData?.phone2}
                    onChange={(e) => setFormData({ ...formData, phone2: e?.target.value })}
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Имейл
                  </label>
                  <input
                    type="email"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900"
                    placeholder="ivan.petrov@example.com"
                    value={formData?.email}
                    onChange={(e) => setFormData({ ...formData, email: e?.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Section: Адрес */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                </div>
                <h3 className="font-bold text-gray-900">Адрес</h3>
              </div>

              <div className="space-y-4">
                {/* Address */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Улица и номер
                  </label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-900"
                    placeholder="ул. Цар Борис III №15"
                    value={formData?.address}
                    onChange={(e) => setFormData({ ...formData, address: e?.target.value })}
                  />
                </div>

                {/* City */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Град
                  </label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-900"
                    placeholder="София"
                    value={formData?.city}
                    onChange={(e) => setFormData({ ...formData, city: e?.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Section: Фирмена информация (Collapsible) */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100">
              <button
                type="button"
                onClick={() => setShowCompanyFields(!showCompanyFields)}
                className="w-full flex items-center justify-between mb-4"
              >
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                    <Building2 className="w-4 h-4 text-purple-600" />
                  </div>
                  <h3 className="font-bold text-gray-900">Фирмена информация</h3>
                </div>
                {showCompanyFields ? (
                  <ChevronUp className="w-5 h-5 text-gray-400" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-400" />
                )}
              </button>

              {showCompanyFields ? (
                <div className="space-y-4">
                  {/* Company Name */}
                  <div>
                    <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                      Име на фирма
                    </label>
                    <input
                      type="text"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-gray-900"
                      placeholder="ООД Пример"
                      value={formData?.companyName}
                      onChange={(e) => setFormData({ ...formData, companyName: e?.target.value })}
                    />
                  </div>

                  {/* Company VAT */}
                  <div>
                    <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                      ЕИК/БУЛСТАТ
                    </label>
                    <input
                      type="text"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-gray-900"
                      placeholder="123456789"
                      value={formData?.companyVAT}
                      onChange={(e) => setFormData({ ...formData, companyVAT: e?.target.value })}
                    />
                    <p className="text-xs text-gray-500 mt-1">За издаване на фактури</p>
                  </div>

                  {/* Company Address */}
                  <div>
                    <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                      Адрес за фактури
                    </label>
                    <input
                      type="text"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-gray-900"
                      placeholder="гр. София, ул. Бизнес №1"
                      value={formData?.companyAddress}
                      onChange={(e) =>
                        setFormData({ ...formData, companyAddress: e?.target.value })
                      }
                    />
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-400">Натиснете за добавяне на фирмени данни</p>
              )}
            </div>

            {/* Section: Бележки - Full Width */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100 lg:col-span-2">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-cyan-100 rounded-lg flex items-center justify-center">
                  <Save className="w-4 h-4 text-cyan-600" />
                </div>
                <h3 className="font-bold text-gray-900">Бележки</h3>
              </div>
              <textarea
                className="w-full h-24 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl resize-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all text-gray-900"
                placeholder="Допълнителна информация, предпочитания, специални условия..."
                value={formData?.notes}
                onChange={(e) => setFormData({ ...formData, notes: e?.target.value })}
              />
            </div>
          </div>

          {/* Sticky Footer Actions */}
          <div className="sticky bottom-0 z-20 mt-4 -mx-4 sm:-mx-6 px-4 sm:px-6 py-4 bg-gray-50 border-t border-gray-200 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 bg-white border border-gray-300 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
            >
              Отказ
            </button>
            <button
              type="submit"
              disabled={addParent?.isPending || updateParent?.isPending}
              data-testid="parent-submit-button"
              className="flex-1 py-3 px-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-amber-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {addParent?.isPending || updateParent?.isPending ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Запазване...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  {parent ? 'Запази' : 'Добави родител'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default memo(ParentModal)
