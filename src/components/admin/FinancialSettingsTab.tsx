import { useState, useEffect } from 'react'
import { DollarSign, Percent, FileText, Calendar, Save, Wrench, Trash2 } from 'lucide-react'
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  collection,
  getDocs,
  updateDoc,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { useAuth } from '@/hooks/useAuth'
import { useStudents } from '@/hooks/useStudents'
import { useDiscounts } from '@/hooks/useDiscounts'
import toast from 'react-hot-toast'
import { cleanExpiredDiscounts } from '@/utils/cleanExpiredDiscounts'

interface FinancialSettings {
  // Currency
  defaultCurrency: 'BGN' | 'EUR'
  exchangeRateBGNToEUR: number
  exchangeRateEURToBGN: number
  showBothCurrencies: boolean
  lastExchangeRateUpdate?: Date

  // VAT
  vatRate: number
  vatEnabled: boolean
  companyVATNumber: string

  // Invoice
  invoicePrefix: string
  currentInvoiceNumber: number

  // Financial Year
  financialYearStart: string // ISO date
  financialYearEnd: string // ISO date

  // Metadata
  updatedBy?: string
  updatedAt?: any
}

const DEFAULT_SETTINGS: FinancialSettings = {
  defaultCurrency: 'BGN', // Primary currency is BGN (Bulgarian Lev)
  exchangeRateBGNToEUR: 1.95583, // Fixed rate by Bulgarian National Bank (1 EUR = 1.95583 BGN)
  exchangeRateEURToBGN: 0.5113,
  showBothCurrencies: true, // Show both currencies (BGN first, EUR in parentheses)
  vatRate: 20,
  vatEnabled: true,
  companyVATNumber: '',
  invoicePrefix: 'INV-',
  currentInvoiceNumber: 1,
  financialYearStart: new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0],
  financialYearEnd: new Date(new Date().getFullYear(), 11, 31).toISOString().split('T')[0],
}

export default function FinancialSettingsTab() {
  const { user } = useAuth()
  const { students } = useStudents()
  const { discounts } = useDiscounts()
  const [settings, setSettings] = useState<FinancialSettings>(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [repairing, setRepairing] = useState(false)

  useEffect(() => {
    void loadSettings()
  }, [])

  const loadSettings = async () => {
    try {
      const docRef = doc(db, 'settings', 'financial')
      const docSnap = await getDoc(docRef)

      if (docSnap.exists()) {
        setSettings({ ...DEFAULT_SETTINGS, ...docSnap.data() })
      }
    } catch (error) {
      console.error('Error loading financial settings:', error)
      toast.error('Грешка при зареждане на настройките')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    if (!user) {
      toast.error('Не сте влезли в системата')
      return
    }

    // Validation
    if (settings.exchangeRateBGNToEUR <= 0 || settings.exchangeRateEURToBGN <= 0) {
      toast.error('Валутните курсове трябва да са положителни числа')
      return
    }

    if (settings.vatRate < 0 || settings.vatRate > 100) {
      toast.error('ДДС ставката трябва да е между 0% и 100%')
      return
    }

    if (!settings.invoicePrefix.trim()) {
      toast.error('Префиксът на фактурите не може да е празен')
      return
    }

    if (settings.currentInvoiceNumber < 1) {
      toast.error('Номерът на фактурата трябва да е положително число')
      return
    }

    setSaving(true)
    try {
      // Save to settings/financial
      const docRef = doc(db, 'settings', 'financial')
      await setDoc(
        docRef,
        {
          ...settings,
          lastExchangeRateUpdate: serverTimestamp(),
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )

      // Also sync currency to system_config for useCurrencyFormatter hook
      const systemConfigRef = doc(db, COLLECTIONS.SYSTEM_CONFIG, 'dropdowns')
      await setDoc(
        systemConfigRef,
        {
          currency: {
            primaryCurrency: settings.defaultCurrency,
            bgnToEurRate: settings.exchangeRateBGNToEUR,
            showBothCurrencies: settings.showBothCurrencies,
          },
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )

      toast.success('Финансовите настройки бяха запазени успешно!')
    } catch (error) {
      console.error('Error saving financial settings:', error)
      toast.error('Грешка при запазване на настройките')
    } finally {
      setSaving(false)
    }
  }

  const handleExchangeRateChange = (field: 'BGNToEUR' | 'EURToBGN', value: number) => {
    if (field === 'BGNToEUR') {
      setSettings({
        ...settings,
        exchangeRateBGNToEUR: value,
        exchangeRateEURToBGN: value > 0 ? parseFloat((1 / value).toFixed(4)) : 0,
      })
    } else {
      setSettings({
        ...settings,
        exchangeRateEURToBGN: value,
        exchangeRateBGNToEUR: value > 0 ? parseFloat((1 / value).toFixed(4)) : 0,
      })
    }
  }

  const resetInvoiceCounter = () => {
    if (
      window.confirm(
        'Сигурни ли сте, че искате да нулирате брояча на фактурите? Това може да доведе до дублиращи се номера!'
      )
    ) {
      setSettings({ ...settings, currentInvoiceNumber: 1 })
      toast.success('Брояч на фактури нулиран')
    }
  }

  const handleLinkDiscounts = async () => {
    if (!user) {
      toast.error('Не сте влезли в системата')
      return
    }

    if (!students || students.length === 0) {
      toast.error('Няма ученици')
      return
    }

    if (!discounts || discounts.length === 0) {
      toast.error('Няма отстъпки')
      return
    }

    const confirmMessage =
      'Това ще прегледа всички отстъпки и ще ги свърже с учениците.\n\n' +
      'Ще добави discountId и baseFee към студентите които нямат тези полета.\n\n' +
      'Продължавате ли?'

    if (!window.confirm(confirmMessage)) {
      return
    }

    setRepairing(true)
    let linkedCount = 0
    let skippedCount = 0

    try {
      // Loop through all discounts
      for (const discount of discounts) {
        if (!discount.studentId) {
          console.warn(`Discount ${discount.id} has no studentId`)
          skippedCount++
          continue
        }

        // Find the student
        const student = students.find((s) => s.id === discount.studentId)
        if (!student) {
          console.warn(`Student ${discount.studentId} not found for discount ${discount.id}`)
          skippedCount++
          continue
        }

        // Check if student already has this discount linked
        if (
          student.discountId === discount.id &&
          student.baseFee &&
          student.baseFee > student.fee
        ) {
          console.log(`Student ${student.id} already has discount ${discount.id} linked`)
          continue
        }

        // CORRECT LOGIC: Current fee is the BASE price (before discount)
        // We need to APPLY the discount to calculate the new reduced fee
        const originalBaseFee = student.fee // Save original fee as baseFee
        let discountedFee = student.fee

        if (discount.type === 'Процент') {
          // Apply percentage discount: fee = baseFee * (1 - percentage/100)
          // Example: baseFee=100, discount=50% → fee = 100 * 0.5 = 50
          discountedFee = originalBaseFee * (1 - discount.value / 100)
        } else if (discount.type === 'Фиксирана сума') {
          // Apply fixed discount: fee = baseFee - fixedAmount
          // Example: baseFee=100, discount=20 → fee = 100 - 20 = 80
          discountedFee = originalBaseFee - discount.value
        }

        // Ensure fee doesn't go below 0
        discountedFee = Math.max(0, discountedFee)

        // Round to 2 decimal places
        discountedFee = Math.round(discountedFee * 100) / 100

        // Update student with discountId, baseFee (original), and new discounted fee
        const studentRef = doc(db, 'students', student.id)
        await updateDoc(studentRef, {
          discountId: discount.id,
          baseFee: originalBaseFee, // Store original price
          fee: discountedFee, // Store reduced price
          updatedAt: serverTimestamp(),
          updatedBy: user.uid,
        })

        console.log(
          `Linked discount ${discount.id} to student ${student.id}: baseFee=${originalBaseFee}, fee=${discountedFee}`
        )
        linkedCount++
      }

      if (linkedCount > 0) {
        toast.success(`🔗 Успешно свързани ${linkedCount} отстъпки с ученици!`)
      } else {
        toast.success('✅ Всички отстъпки са вече свързани')
      }

      if (skippedCount > 0) {
        toast.error(`⚠️ Пропуснати ${skippedCount} отстъпки`)
      }

      // Reload page to show updated data
      setTimeout(() => {
        window.location.reload()
      }, 2000)
    } catch (error) {
      console.error('Error linking discounts:', error)
      toast.error('Грешка при свързване на отстъпките')
    } finally {
      setRepairing(false)
    }
  }

  const handleCleanExpiredDiscounts = async () => {
    if (!user) {
      toast.error('Не сте влезли в системата')
      return
    }

    const confirmMessage =
      'Това ще премахне всички изтекли отстъпки и ще върне оригиналните цени.\n\n' +
      'Продължавате ли?'

    if (!window.confirm(confirmMessage)) {
      return
    }

    setRepairing(true)

    try {
      const result = await cleanExpiredDiscounts(user.uid)

      if (result.cleanedCount > 0) {
        toast.success(`🧹 Почистени ${result.cleanedCount} изтекли отстъпки!`)
      } else {
        toast.success('✅ Няма изтекли отстъпки за почистване')
      }

      if (result.errors.length > 0) {
        toast.error(`⚠️ ${result.errors.length} грешки при почистване`)
        console.error(`Cleanup completed with ${result.errors.length} errors`)
      }

      // Reload page to show updated data
      setTimeout(() => {
        window.location.reload()
      }, 2000)
    } catch (error) {
      console.error('Error cleaning expired discounts:', error)
      toast.error('Грешка при почистване на изтекли отстъпки')
    } finally {
      setRepairing(false)
    }
  }

  const handleRepairPrices = async () => {
    if (!user) {
      toast.error('Не сте влезли в системата')
      return
    }

    if (!students || students.length === 0) {
      toast.error('Няма ученици за поправка')
      return
    }

    if (!discounts || discounts.length === 0) {
      toast.error('Няма дефинирани отстъпки в системата')
      return
    }

    const confirmMessage =
      'Това ще прегледа всички ученици с активни отстъпки и ще коригира baseFee полето където е необходимо.\n\n' +
      'Операцията е безопасна и ще засегне само записи с некоректни данни.\n\n' +
      'Продължавате ли?'

    if (!window.confirm(confirmMessage)) {
      return
    }

    setRepairing(true)
    let repairedCount = 0
    let skippedCount = 0

    try {
      // Loop through all students
      for (const student of students) {
        // CHECK: Student has discount AND (baseFee == fee OR baseFee missing)
        if (student.discountId && (!student.baseFee || student.baseFee === student.fee)) {
          // Find the discount
          const discount = discounts.find((d) => d.id === student.discountId)

          if (!discount) {
            console.warn(`Student ${student.id} has invalid discountId: ${student.discountId}`)
            skippedCount++
            continue
          }

          // REVERSE CALCULATE the true Base Fee
          let calculatedBaseFee = student.fee

          if (discount.type === 'Процент') {
            // If percentage: baseFee = fee / (1 - percentage/100)
            // Example: fee = 80, discount = 20% => baseFee = 80 / (1 - 0.2) = 80 / 0.8 = 100
            calculatedBaseFee = student.fee / (1 - discount.value / 100)
          } else if (discount.type === 'Фиксирана сума') {
            // If fixed: baseFee = fee + fixedAmount
            // Example: fee = 80, discount = 20 => baseFee = 80 + 20 = 100
            calculatedBaseFee = student.fee + discount.value
          }

          // Round to 2 decimal places
          calculatedBaseFee = Math.round(calculatedBaseFee * 100) / 100

          // Update the student document
          const studentRef = doc(db, 'students', student.id)
          await updateDoc(studentRef, {
            baseFee: calculatedBaseFee,
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          })

          console.log(
            `Repaired student ${student.id}: fee=${student.fee}, baseFee=${calculatedBaseFee}`
          )
          repairedCount++
        }
      }

      if (repairedCount > 0) {
        toast.success(`🚑 Успешно поправени ${repairedCount} ученика!`)
      } else {
        toast.success('✅ Всички записи са коректни, няма нужда от поправка')
      }

      if (skippedCount > 0) {
        toast.error(`⚠️ Пропуснати ${skippedCount} ученика с невалидни отстъпки`)
      }

      // Reload page to show updated data
      setTimeout(() => {
        window.location.reload()
      }, 2000)
    } catch (error) {
      console.error('Error repairing prices:', error)
      toast.error('Грешка при поправка на цените')
    } finally {
      setRepairing(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане на настройки...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Currency Settings */}
      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
            <DollarSign className="w-6 h-6 text-green-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Валутни настройки</h3>
            <p className="text-sm text-gray-600">Основна валута и обменни курсове</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">Основна валута</label>
            <select
              value={settings.defaultCurrency}
              onChange={(e) =>
                setSettings({ ...settings, defaultCurrency: e.target.value as 'BGN' | 'EUR' })
              }
              className="input"
            >
              <option value="BGN">BGN (Български лев)</option>
              <option value="EUR">EUR (Евро)</option>
            </select>
          </div>

          <div>
            <label className="label">Курс BGN → EUR</label>
            <input
              type="number"
              step="0.0001"
              min="0"
              value={settings.exchangeRateBGNToEUR}
              onChange={(e) => handleExchangeRateChange('BGNToEUR', parseFloat(e.target.value))}
              className="input"
              placeholder="1.95583"
            />
            <p className="text-xs text-gray-500 mt-1">
              1 BGN = {settings.exchangeRateBGNToEUR} EUR
            </p>
          </div>

          <div>
            <label className="label">Курс EUR → BGN</label>
            <input
              type="number"
              step="0.0001"
              min="0"
              value={settings.exchangeRateEURToBGN}
              onChange={(e) => handleExchangeRateChange('EURToBGN', parseFloat(e.target.value))}
              className="input"
              placeholder="0.5102"
            />
            <p className="text-xs text-gray-500 mt-1">
              1 EUR = {settings.exchangeRateEURToBGN} BGN
            </p>
          </div>

          <div className="flex items-end">
            <button
              onClick={() => {
                handleExchangeRateChange('BGNToEUR', 1.95583)
                toast.success('Курсът е актуализиран към фиксирания курс на БНБ')
              }}
              className="btn btn-ghost w-full"
            >
              Фиксиран курс БНБ (1.95583)
            </button>
          </div>
        </div>

        {/* Show both currencies toggle */}
        <div className="mt-4 flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div>
            <p className="font-medium text-gray-900">Показвай и двете валути</p>
            <p className="text-sm text-gray-600">
              Показва суми в BGN и EUR едновременно в интерфейса
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={settings.showBothCurrencies}
              onChange={(e) => setSettings({ ...settings, showBothCurrencies: e.target.checked })}
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-light rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
          </label>
        </div>
      </div>

      {/* VAT Settings */}
      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
            <Percent className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">ДДС настройки</h3>
            <p className="text-sm text-gray-600">Управление на данък добавена стойност</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div>
              <p className="font-medium text-gray-900">Активиране на ДДС</p>
              <p className="text-sm text-gray-600">Включете ДДС в фактурите и плащанията</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={settings.vatEnabled}
                onChange={(e) => setSettings({ ...settings, vatEnabled: e.target.checked })}
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-light rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label">ДДС ставка (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={settings.vatRate}
                onChange={(e) => setSettings({ ...settings, vatRate: parseFloat(e.target.value) })}
                className="input"
                disabled={!settings.vatEnabled}
              />
              <p className="text-xs text-gray-500 mt-1">Стандартната ДДС ставка в България е 20%</p>
            </div>

            <div>
              <label className="label">ДДС номер на фирмата</label>
              <input
                type="text"
                value={settings.companyVATNumber}
                onChange={(e) => setSettings({ ...settings, companyVATNumber: e.target.value })}
                className="input"
                placeholder="BG123456789"
                disabled={!settings.vatEnabled}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Invoice Settings */}
      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
            <FileText className="w-6 h-6 text-purple-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Настройки на фактури</h3>
            <p className="text-sm text-gray-600">Номериране и формат на фактурите</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">Префикс на фактури</label>
            <input
              type="text"
              value={settings.invoicePrefix}
              onChange={(e) => setSettings({ ...settings, invoicePrefix: e.target.value })}
              className="input"
              placeholder="INV-"
            />
            <p className="text-xs text-gray-500 mt-1">
              Пример: {settings.invoicePrefix}
              {settings.currentInvoiceNumber.toString().padStart(4, '0')}
            </p>
          </div>

          <div>
            <label className="label">Текущ номер на фактура</label>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                value={settings.currentInvoiceNumber}
                onChange={(e) =>
                  setSettings({ ...settings, currentInvoiceNumber: parseInt(e.target.value) || 1 })
                }
                className="input flex-1"
              />
              <button onClick={resetInvoiceCounter} className="btn btn-ghost" title="Нулиране">
                Нулирай
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">Следващата фактура ще бъде с този номер</p>
          </div>
        </div>
      </div>

      {/* Financial Year */}
      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
            <Calendar className="w-6 h-6 text-orange-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Финансова година</h3>
            <p className="text-sm text-gray-600">Период за финансови отчети</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">Начало на финансова година</label>
            <input
              type="date"
              value={settings.financialYearStart}
              onChange={(e) => setSettings({ ...settings, financialYearStart: e.target.value })}
              className="input"
            />
          </div>

          <div>
            <label className="label">Край на финансова година</label>
            <input
              type="date"
              value={settings.financialYearEnd}
              onChange={(e) => setSettings({ ...settings, financialYearEnd: e.target.value })}
              className="input"
            />
          </div>
        </div>

        <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-sm text-blue-800">
            <strong>Текуща финансова година:</strong>{' '}
            {new Date(settings.financialYearStart).toLocaleDateString('bg-BG')} -{' '}
            {new Date(settings.financialYearEnd).toLocaleDateString('bg-BG')}
          </p>
        </div>
      </div>

      {/* 🔗 Link Discounts Tool */}
      <div className="card border-2 border-blue-200 bg-blue-50">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
            <Percent className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">🔗 Свързване на отстъпки</h3>
            <p className="text-sm text-gray-600">Автоматично свързва отстъпките с учениците</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="p-4 bg-white rounded-lg border border-blue-300">
            <h4 className="font-medium text-gray-900 mb-2">Какво прави този инструмент?</h4>
            <ul className="text-sm text-gray-700 space-y-2 list-disc list-inside">
              <li>Прегледа всички отстъпки в системата</li>
              <li>Намира учениците към които са създадени</li>
              <li>
                Добавя <code>discountId</code> и изчислява <code>baseFee</code> автоматично
              </li>
              <li>Пропуска ученици които вече имат свързана отстъпка</li>
            </ul>
          </div>

          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-sm text-amber-800">
              <strong>Стартирай това първо!</strong> Този инструмент свързва съществуващите отстъпки
              с учениците.
            </p>
          </div>

          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div>
              <p className="font-medium text-gray-900">Статус на данните</p>
              <p className="text-sm text-gray-600">
                {discounts?.length || 0} отстъпки •{' '}
                {students?.filter((s) => s.discountId).length || 0} свързани
              </p>
            </div>
            <button
              onClick={handleLinkDiscounts}
              disabled={repairing || !students || !discounts}
              className="btn btn-primary"
            >
              {repairing ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Свързване...
                </>
              ) : (
                <>
                  <Percent className="w-5 h-5" />
                  Свържи отстъпките
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 🧹 Clean Expired Discounts Tool */}
      <div className="card border-2 border-red-200 bg-red-50">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
            <Trash2 className="w-6 h-6 text-red-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">
              🧹 Почистване на изтекли отстъпки
            </h3>
            <p className="text-sm text-gray-600">
              Автоматично премахва изтеклите отстъпки и връща оригиналните цени
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="p-4 bg-white rounded-lg border border-red-300">
            <h4 className="font-medium text-gray-900 mb-2">Какво прави този инструмент?</h4>
            <ul className="text-sm text-gray-700 space-y-2 list-disc list-inside">
              <li>Проверява всички ученици с активни отстъпки</li>
              <li>Намира отстъпки с изтекъл краен срок</li>
              <li>
                Връща оригиналната <code>baseFee</code> цена като текуща <code>fee</code>
              </li>
              <li>
                Премахва връзката <code>discountId</code> от ученика
              </li>
              <li>
                Деактивира изтеклите отстъпки (<code>isActive: false</code>)
              </li>
            </ul>
          </div>

          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-sm text-amber-800">
              <strong>Препоръчително:</strong> Изпълнявайте периодично (месечно) за поддържане на
              чисти данни.
            </p>
          </div>

          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div>
              <p className="font-medium text-gray-900">Статус на данните</p>
              <p className="text-sm text-gray-600">
                {students?.filter((s) => s.discountId).length || 0} ученика с отстъпки
              </p>
            </div>
            <button
              onClick={handleCleanExpiredDiscounts}
              disabled={repairing || !students || !discounts}
              className="btn btn-danger"
            >
              {repairing ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Почистване...
                </>
              ) : (
                <>
                  <Trash2 className="w-5 h-5" />
                  Почисти изтеклите
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 🚑 Database Repair Tool */}
      <div className="card border-2 border-amber-200 bg-amber-50">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
            <Wrench className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">🚑 Поправка на базови цени</h3>
            <p className="text-sm text-gray-600">
              Инструмент за коригиране на некоректни baseFee записи
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="p-4 bg-white rounded-lg border border-amber-300">
            <h4 className="font-medium text-gray-900 mb-2">Какво прави този инструмент?</h4>
            <ul className="text-sm text-gray-700 space-y-2 list-disc list-inside">
              <li>
                Проверява всички ученици с активни отстъпки (<code>discountId</code>)
              </li>
              <li>
                Намира записи където <code>baseFee</code> == <code>fee</code> или липсва{' '}
                <code>baseFee</code>
              </li>
              <li>
                Обратно изчислява коректния <code>baseFee</code> на базата на дефинираната отстъпка
              </li>
              <li>Актуализира само некоректните записи в базата данни</li>
            </ul>
          </div>

          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-800">
              <strong>Стартирай това второ!</strong> Този инструмент поправя grешни baseFee
              стойности при вече свързани отстъпки.
            </p>
          </div>

          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div>
              <p className="font-medium text-gray-900">Статус на данните</p>
              <p className="text-sm text-gray-600">
                {students?.length || 0} ученика •{' '}
                {students?.filter((s) => s.discountId).length || 0} с отстъпки •{' '}
                {discounts?.length || 0} активни отстъпки
              </p>
            </div>
            <button
              onClick={handleRepairPrices}
              disabled={repairing || !students || !discounts}
              className="btn btn-warning"
            >
              {repairing ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Поправяне...
                </>
              ) : (
                <>
                  <Wrench className="w-5 h-5" />
                  Стартирай поправка
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end">
        <button onClick={handleSave} disabled={saving} className="btn btn-primary">
          {saving ? (
            <>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Запазване...
            </>
          ) : (
            <>
              <Save className="w-5 h-5" />
              Запази настройките
            </>
          )}
        </button>
      </div>
    </div>
  )
}
