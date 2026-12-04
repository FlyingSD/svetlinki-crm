import { useState, useEffect, useMemo, memo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import {
  X,
  Save,
  Calendar,
  Tag,
  AlertCircle,
  Package,
  ShoppingCart,
  CreditCard,
  User,
  FileText,
  Wallet,
} from 'lucide-react'
import { useAddPayment, useUpdatePayment } from '@/hooks/usePayments'
import { useStudents } from '@/hooks/useStudents'
import { useDiscountsByStudent } from '@/hooks/useDiscounts'
import { useInventory, useAddStockTransaction } from '@/hooks/useInventory'
import { useSystemConfig } from '@/hooks/useSystemConfig'
import { StudentPayment, StudentPaymentFormValues, Discount, InventoryItem } from '@/types'
import { bgnToEur, eurToBgn, timestampToDate } from '@/utils/formatters'
import { CURRENCY } from '@/constants/appConstants'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { Timestamp } from 'firebase/firestore'
import ErrorAlert from '@/components/ErrorAlert'
import { ValidationErrors, ErrorMessage } from '@/utils/errorMessages'
import toast from 'react-hot-toast'

interface PaymentModalProps {
  payment?: StudentPayment | null
  onClose: () => void
  preselectedStudentId?: string // Pre-select student when opening from StudentProfileModal
}

// 🆕 Material Item Interface for selected materials
interface SelectedMaterial {
  inventoryItemId: string
  name: string
  quantity: number
  unitPrice: number
  stockAvailable: number
}

function PaymentModal({ payment, onClose, preselectedStudentId }: PaymentModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const addPayment = useAddPayment()
  const updatePayment = useUpdatePayment()
  const { students } = useStudents()
  const { inventory, loading: loadingInventory } = useInventory()
  const addStockTransaction = useAddStockTransaction()
  const { config: systemConfig } = useSystemConfig()
  const {
    showBothCurrencies,
    primaryCurrency,
    formatWithConfig: formatCurrency,
  } = useCurrencyFormatter()

  // PERFORMANCE FIX: Memoize active students filter to prevent re-computation on every render
  const activeStudents = useMemo(
    () => students?.filter((s) => s.status === 'active') || [],
    [students]
  )

  const [formData, setFormData] = useState<StudentPaymentFormValues>({
    studentId: preselectedStudentId || '',
    studentName: '',
    amount: 0,
    amountEUR: 0,
    article: '',
    method: systemConfig.paymentMethods[0] || 'Кеш',
    date: new Date(),
    notes: '',
    receiptNumber: '',
  })

  const [warnings, setWarnings] = useState<ErrorMessage[]>([])
  const [errors, setErrors] = useState<ErrorMessage[]>([])

  // Discount state
  const [baseAmount, setBaseAmount] = useState<number>(0) // Original amount before discount
  const [appliedDiscount, setAppliedDiscount] = useState<Discount | null>(null)
  const [discountOverride, setDiscountOverride] = useState<boolean>(false) // Allow manual override

  // 🔧 FIX: Track if user has manually edited the amount (prevents auto-refill)
  const [userHasEditedAmount, setUserHasEditedAmount] = useState<boolean>(false)

  // 🆕 Materials state
  const [selectedMaterials, setSelectedMaterials] = useState<SelectedMaterial[]>([])
  const [customMaterialName, setCustomMaterialName] = useState<string>('')
  const [customMaterialPrice, setCustomMaterialPrice] = useState<number>(0)

  // 🆕 Payment Type Selection - Clear distinction between tuition and materials
  const [paymentType, setPaymentType] = useState<{
    includeTuition: boolean
    includeMaterials: boolean
  }>({
    includeTuition: true, // Default to tuition payment
    includeMaterials: false,
  })

  // Fetch discounts for selected student
  const { discounts: studentDiscounts, loading: loadingDiscounts } = useDiscountsByStudent(
    formData?.studentId
  )

  // Load payment data if editing
  useEffect(() => {
    if (payment) {
      setFormData({
        studentId: payment?.studentId,
        studentName: payment?.studentName,
        amount: payment?.amount,
        amountEUR: payment?.amountEUR || 0,
        article: payment?.article,
        method: payment?.method,
        date: payment?.date instanceof Timestamp ? payment?.date.toDate() : payment?.date,
        notes: payment?.notes || '',
        receiptNumber: payment?.receiptNumber || '',
      })
      // When editing, the amount is already discounted, so set it as base
      setBaseAmount(payment?.amount)
    }
  }, [payment])

  // Set student name when preselectedStudentId is provided
  useEffect(() => {
    if (preselectedStudentId && students && !payment) {
      const student = students.find((s) => s.id === preselectedStudentId)
      if (student) {
        setFormData((prev) => ({
          ...prev,
          studentId: student.id,
          studentName: student.name,
        }))
      }
    }
  }, [preselectedStudentId, students, payment])

  // Filter active discounts for current date
  const activeDiscounts = useMemo(() => {
    if (!studentDiscounts || studentDiscounts.length === 0) {
      return []
    }

    const now = new Date()
    return studentDiscounts.filter((discount) => {
      if (!discount.isActive) {
        return false
      }

      const startDate = timestampToDate(discount.startDate)
      const endDate = timestampToDate(discount.endDate)

      return now >= startDate && now <= endDate
    })
  }, [studentDiscounts])

  // Find the best discount (highest discount amount)
  const bestDiscount = useMemo(() => {
    if (activeDiscounts.length === 0 || !baseAmount || baseAmount === 0) {
      return null
    }

    let maxDiscountAmount = 0
    let bestDiscount: Discount | null = null

    activeDiscounts.forEach((discount) => {
      let discountAmount = 0

      if (discount.type === 'Процент') {
        discountAmount = baseAmount * (discount.value / 100)
      } else if (discount.type === 'Фиксирана сума') {
        discountAmount = discount.value
      }

      if (discountAmount > maxDiscountAmount) {
        maxDiscountAmount = discountAmount
        bestDiscount = discount
      }
    })

    return bestDiscount
  }, [activeDiscounts, baseAmount])

  // Calculate discount details
  const discountCalculation = useMemo(() => {
    // 🔧 SAFETY CHECK: Only apply discounts to tuition payments (empty article = "Месечна такса")
    // Materials (Абакус, Учебна тетрадка, etc.) should NOT get tuition discounts
    const isTuitionPayment = !formData?.article || formData?.article === ''

    if (!appliedDiscount || !baseAmount || discountOverride || !isTuitionPayment) {
      return {
        discountAmount: 0,
        finalAmount: baseAmount,
        finalAmountEUR: bgnToEur(baseAmount),
      }
    }

    let discountAmount = 0

    if (appliedDiscount.type === 'Процент') {
      discountAmount = baseAmount * (appliedDiscount.value / 100)
    } else if (appliedDiscount.type === 'Фиксирана сума') {
      discountAmount = appliedDiscount.value
    }

    // Ensure final amount is not negative
    const finalAmount = Math.max(0, baseAmount - discountAmount)

    return {
      discountAmount: Math.round(discountAmount * 100) / 100,
      finalAmount: Math.round(finalAmount * 100) / 100,
      finalAmountEUR: bgnToEur(finalAmount),
    }
  }, [appliedDiscount, baseAmount, discountOverride, formData?.article])

  // 🆕 Calculate materials total
  const materialsTotal = useMemo(() => {
    const total = selectedMaterials.reduce(
      (sum, material) => sum + material.quantity * material.unitPrice,
      0
    )
    return Math.round(total * 100) / 100
  }, [selectedMaterials])

  // 🆕 Calculate GRAND TOTAL (tuition + materials)
  const grandTotal = useMemo(() => {
    const tuitionAmount = discountCalculation.finalAmount
    const total = tuitionAmount + materialsTotal
    return {
      totalBGN: Math.round(total * 100) / 100,
      totalEUR: bgnToEur(total),
    }
  }, [discountCalculation.finalAmount, materialsTotal])

  // 🆕 Filter available inventory items (active items with stock)
  const availableMaterials = useMemo(() => {
    if (!inventory) {
      return []
    }
    // Show all active inventory items regardless of category
    return inventory.filter((item) => item.isActive && item.currentStock > 0)
  }, [inventory])

  // 🆕 Handle material selection toggle
  const toggleMaterial = (item: InventoryItem) => {
    const existing = selectedMaterials.find((m) => m.inventoryItemId === item.id)

    if (existing) {
      // Remove material
      setSelectedMaterials(selectedMaterials.filter((m) => m.inventoryItemId !== item.id))
    } else {
      // Add material with quantity 1
      setSelectedMaterials([
        ...selectedMaterials,
        {
          inventoryItemId: item.id,
          name: item.name,
          quantity: 1,
          unitPrice: item.salePrice,
          stockAvailable: item.currentStock,
        },
      ])
    }
  }

  // 🆕 Update material quantity
  const updateMaterialQuantity = (inventoryItemId: string, newQuantity: number) => {
    setSelectedMaterials(
      selectedMaterials.map((m) =>
        m.inventoryItemId === inventoryItemId ? { ...m, quantity: Math.max(1, newQuantity) } : m
      )
    )
  }

  // Auto-apply best discount when base amount changes or discounts are loaded
  useEffect(() => {
    if (!payment && bestDiscount && !discountOverride) {
      setAppliedDiscount(bestDiscount)
    }
  }, [bestDiscount, discountOverride, payment])

  // Auto-fill base amount with student's fee when student is selected
  // 🔧 FIX: Only auto-fill if user wants to pay tuition AND hasn't manually edited
  useEffect(() => {
    if (!payment && formData?.studentId && paymentType.includeTuition && !userHasEditedAmount) {
      const selectedStudent = students?.find((s) => s.id === formData?.studentId)
      if (selectedStudent && baseAmount === 0) {
        // 🔧 CRITICAL FIX: Use baseFee (original price) if available
        // Student with discount: baseFee=160, fee=80 → Load 160, apply 50% → Result: 80 ✅
        // Student without discount: fee=100 → Load 100 ✅
        const initialAmount = selectedStudent.baseFee || selectedStudent.fee
        if (initialAmount) {
          setBaseAmount(initialAmount)
        }
      }
    } else if (!payment && !paymentType.includeTuition) {
      // If user unchecks tuition, clear the amount and reset edit flag
      setBaseAmount(0)
      setUserHasEditedAmount(false)
    }
  }, [
    formData?.studentId,
    students,
    payment,
    baseAmount,
    paymentType.includeTuition,
    userHasEditedAmount,
  ])

  // Update form amount when discount calculation changes
  useEffect(() => {
    if (!payment && discountCalculation) {
      const newFormData = {
        ...formData,
        amount: discountCalculation.finalAmount,
        amountEUR: discountCalculation.finalAmountEUR,
      }
      setFormData(newFormData)
      validateForm(newFormData)
    }
  }, [discountCalculation, payment])

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    // Get student name from selected student
    const selectedStudent = students?.find((s) => s.id === formData?.studentId)
    if (!selectedStudent && !payment) {
      toast.error('Моля изберете ученик')
      return
    }

    // 🔧 VALIDATION: Ensure at least one payment type is selected
    if (!payment && !paymentType.includeTuition && !paymentType.includeMaterials) {
      toast.error('Моля изберете тип плащане: Месечна такса ИЛИ Материали', { duration: 5000 })
      return
    }

    // Validate that selected payment types have data
    // 🔧 FIX: Check for both 0 and empty/NaN values
    if (
      !payment &&
      paymentType.includeTuition &&
      (baseAmount === 0 || isNaN(baseAmount) || baseAmount === null)
    ) {
      toast.error('Моля въведете валидна сума за месечна такса (не може да е 0 или празно)', {
        duration: 5000,
      })
      return
    }

    if (!payment && paymentType.includeMaterials && selectedMaterials.length === 0) {
      toast.error('Моля изберете материали за продажба', { duration: 5000 })
      return
    }

    const dataToSubmit: any = {
      ...formData,
      studentName: selectedStudent?.name || formData?.studentName,
    }

    // 🔧 FINANCIAL AUDIT FIX: Ensure discount audit trail is always saved
    if (!payment && appliedDiscount && !discountOverride && baseAmount > 0) {
      // NEW payment with active discount - save full audit trail
      dataToSubmit.discountId = appliedDiscount.id
      dataToSubmit.originalAmount = baseAmount
      dataToSubmit.discountAmount = discountCalculation.discountAmount
      // formData.amount already contains the final discounted amount
    } else if (payment) {
      // EDITING existing payment - preserve original discount audit fields if they exist
      if (payment.discountId) {
        dataToSubmit.discountId = payment.discountId
      }
      if (payment.originalAmount) {
        dataToSubmit.originalAmount = payment.originalAmount
      }
      if (payment.discountAmount) {
        dataToSubmit.discountAmount = payment.discountAmount
      }
    }

    if (payment) {
      // Update existing payment (no changes for edit mode)
      await updatePayment?.mutateAsync({
        id: payment?.id,
        data: dataToSubmit,
      })
    } else {
      // 🆕 NEW LOGIC: Three payment scenarios
      // Scenario 1: Materials only (NO tuition payment)
      // Scenario 2: Tuition + Materials (BOTH)
      // Scenario 3: Tuition only (NO materials)

      const hasTuition = baseAmount > 0
      const hasMaterials = selectedMaterials.length > 0

      // 🔍 DEBUG: Log payment submission details
      console.log('🔍 DEBUG PaymentModal handleSubmit:', {
        baseAmount,
        hasTuition,
        hasMaterials,
        studentId: formData.studentId,
        includeTuition: paymentType.includeTuition,
        willSendShouldUpdateDueDate: hasTuition ? 'YES' : 'NO',
      })

      if (hasMaterials) {
        // ⚠️ VALIDATION: Check stock availability before creating payments
        const stockValidation = selectedMaterials.map((material) => {
          const inventoryItem = inventory?.find((item) => item.id === material.inventoryItemId)
          if (!inventoryItem) {
            return { valid: false, error: `Материалът "${material.name}" не е намерен в склада` }
          }
          if (inventoryItem.currentStock < material.quantity) {
            return {
              valid: false,
              error: `Недостатъчна наличност за "${material.name}". Налични: ${inventoryItem.currentStock} бр, Поръчани: ${material.quantity} бр`,
            }
          }
          return { valid: true }
        })

        const invalidItems = stockValidation.filter((v) => !v.valid)
        if (invalidItems.length > 0) {
          toast.error(invalidItems[0].error || 'Грешка при валидация', { duration: 5000 })
          return // Don't close modal
        }

        try {
          // Step 1: Create tuition payment ONLY if baseAmount > 0
          if (hasTuition) {
            await addPayment?.mutateAsync({
              ...dataToSubmit,
              shouldUpdateDueDate: true, // ✅ Update dueDate for next month
            })
          }

          // Step 2: Create material payments in parallel and capture their IDs
          const materialPaymentsData = selectedMaterials.map((material) => ({
            studentId: formData.studentId,
            studentName: selectedStudent?.name || formData?.studentName,
            amount: Math.round(material.quantity * material.unitPrice * 100) / 100,
            amountEUR: bgnToEur(material.quantity * material.unitPrice),
            article: material.name as any,
            method: formData.method,
            date: formData.date,
            notes: `Продажба на материал: ${material.name} x${material.quantity} бр (${formatCurrency(material.unitPrice)}/бр)`,
            receiptNumber: formData.receiptNumber || null,
            shouldUpdateDueDate: false, // ❌ Materials don't update dueDate
          }))

          // Create all material payments in parallel and get their IDs
          const createdPayments = await Promise.all(
            materialPaymentsData.map((p) => addPayment?.mutateAsync(p as any))
          )

          // Step 3: Create stock transactions for each material (deduct from inventory)
          // This links payments to inventory movements and decrements stock automatically
          await Promise.all(
            selectedMaterials.map((material, index) => {
              const inventoryItem = inventory?.find((item) => item.id === material.inventoryItemId)
              if (!inventoryItem) {
                console.warn(
                  `Inventory item ${material.inventoryItemId} not found, skipping stock transaction`
                )
                return Promise.resolve()
              }

              return addStockTransaction.mutateAsync({
                data: {
                  inventoryItemId: material.inventoryItemId,
                  type: 'OUT',
                  quantity: material.quantity,
                  pricePerUnit: material.unitPrice,
                  totalPrice: material.quantity * material.unitPrice,
                  reason: 'Друго', // Use 'Друго' to avoid auto-payment creation (payment already created above)
                  relatedStudentId: formData.studentId,
                  relatedPaymentId: createdPayments[index], // 🔗 Link to payment (ID is string, not object)
                  notes: `Продажба на материал към ученик: ${material.name} x${material.quantity} бр`,
                },
                inventoryItem: inventoryItem,
              })
            })
          )

          // Success notification with breakdown
          const totalPayments = (hasTuition ? 1 : 0) + selectedMaterials.length
          if (hasTuition && hasMaterials) {
            // Both tuition and materials
            toast.success(
              `✅ Платени ${formatCurrency(grandTotal.totalBGN)}\n` +
                `Месечна такса: ${formatCurrency(discountCalculation.finalAmount)}\n` +
                `Материали: ${formatCurrency(materialsTotal)}\n` +
                `Общо ${totalPayments} плащания`,
              { duration: 5000 }
            )
          } else if (hasMaterials) {
            // Materials only
            toast.success(
              `✅ Закупени материали: ${formatCurrency(materialsTotal)}\n` +
                `Общо ${totalPayments} плащания (само материали, без месечна такса)`,
              { duration: 5000 }
            )
          }
        } catch (error) {
          console.error('Error creating multiple payments:', error)
          toast.error('Грешка при създаване на плащанията. Моля опитайте отново.')
          return // Don't close modal on error
        }
      } else if (hasTuition) {
        // Scenario 3: Tuition only (existing behavior)
        await addPayment?.mutateAsync({
          ...dataToSubmit,
          shouldUpdateDueDate: true, // ✅ Update dueDate for next month
        })
      }
    }

    onClose()
  }

  const handleAmountChange = (value: number, currency: 'BGN' | 'EUR') => {
    // 🔧 FIX: Mark that user has manually edited the amount (prevents auto-refill)
    setUserHasEditedAmount(true)

    // When editing a payment, directly set the amount
    if (payment) {
      let newFormData
      if (currency === 'BGN') {
        newFormData = {
          ...formData,
          amount: value,
          amountEUR: bgnToEur(value),
        }
      } else {
        newFormData = {
          ...formData,
          amountEUR: value,
          amount: eurToBgn(value),
        }
      }
      setFormData(newFormData)
      validateForm(newFormData)
      return
    }

    // When creating new payment, this is the base amount
    // The discount will be applied automatically
    if (currency === 'BGN') {
      setBaseAmount(value)
    } else {
      setBaseAmount(eurToBgn(value))
    }
  }

  // Validate form data and show warnings/errors
  const validateForm = (data: StudentPaymentFormValues) => {
    const newWarnings: ErrorMessage[] = []
    const newErrors: ErrorMessage[] = []

    // Check amount
    // 🔧 FIX: Only show warning for high amounts, validation errors are shown on submit
    if (data?.amount < 0) {
      newWarnings?.push({
        title: 'Невалидна сума',
        message: 'Сумата не може да е отрицателна',
        solution: 'Въведете положителна сума',
        type: 'warning',
      })
    } else if (data?.amount > 1000) {
      newWarnings?.push(ValidationErrors?.AMOUNT_TOO_LARGE)
    }
    // Note: Zero/empty amount validation moved to handleSubmit for better UX

    // Check if discount exceeds base amount
    if (
      !payment &&
      appliedDiscount &&
      !discountOverride &&
      discountCalculation.discountAmount > baseAmount
    ) {
      newWarnings?.push({
        title: 'Отстъпката е по-голяма от сумата',
        message: 'Отстъпката надвишава базовата сума. Крайната цена е 0 лв.',
        solution: 'Проверете дали отстъпката е правилна или въведете по-голяма базова сума',
        type: 'warning',
      })
    }

    // Check currency mismatch
    if (data?.amount && data?.amountEUR) {
      const expectedEUR = data?.amount / CURRENCY.BGN_TO_EUR_RATE
      const difference = Math?.abs(data?.amountEUR - expectedEUR)
      if (difference > 0.5) {
        newWarnings?.push({
          ...ValidationErrors?.CURRENCY_MISMATCH,
          solution: `Очакваната стойност в EUR е ${expectedEUR?.toFixed(2)}. Коригирайте сумите`,
        })
      }
    }

    // Check date
    if (data?.date) {
      const date = data?.date instanceof Date ? data?.date : new Date(data?.date as any)
      if (date > new Date()) {
        newErrors?.push(ValidationErrors?.DATE_FUTURE)
      }

      const twoYearsAgo = new Date()
      twoYearsAgo?.setFullYear(twoYearsAgo?.getFullYear() - 2)
      if (date < twoYearsAgo) {
        newWarnings?.push(ValidationErrors?.DATE_TOO_OLD)
      }
    }

    setWarnings(newWarnings)
    setErrors(newErrors)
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
        aria-labelledby="payment-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl max-h-[90dvh] overflow-hidden animate-scale-in flex flex-col focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Header */}
        <div className="bg-gradient-to-r from-emerald-500 to-green-500 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
              <CreditCard className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 id="payment-modal-title" className="text-xl font-bold text-white">
                {payment ? 'Редактиране на плащане' : 'Ново плащане'}
              </h2>
              <p className="text-white/80 text-sm">
                {payment ? 'Променете данните за плащането' : 'Добавете ново плащане за ученик'}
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
            {/* Errors */}
            {errors?.length > 0 && (
              <div className="space-y-2">
                {errors?.map((error, index) => (
                  <ErrorAlert
                    key={`error-${index}`}
                    error={error}
                    onClose={() => setErrors(errors?.filter((_, i) => i !== index))}
                  />
                ))}
              </div>
            )}

            {/* Warnings */}
            {warnings?.length > 0 && (
              <div className="space-y-2">
                {warnings?.map((warning, index) => (
                  <ErrorAlert
                    key={`warning-${index}`}
                    error={warning}
                    onClose={() => setWarnings(warnings?.filter((_, i) => i !== index))}
                  />
                ))}
              </div>
            )}

            {/* Bento Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Student Selection */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                    <User className="w-4 h-4 text-emerald-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Ученик</h3>
                </div>
                <select
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all bg-gray-50"
                  value={formData?.studentId}
                  onChange={(e) => {
                    setFormData({ ...formData, studentId: e?.target.value })
                    // 🔧 FIX: Reset amount editing flag when student changes (to allow auto-fill for new student)
                    setUserHasEditedAmount(false)
                    setBaseAmount(0)
                  }}
                  disabled={!!payment}
                >
                  <option value="">Избери ученик</option>
                  {activeStudents.map((student) => (
                    <option key={student?.id} value={student?.id}>
                      {student?.name} - {student?.group}
                    </option>
                  ))}
                </select>
                {payment && (
                  <p className="text-xs text-gray-500 mt-2">Ученикът не може да бъде променен</p>
                )}
              </div>

              {/* Date */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Calendar className="w-4 h-4 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Дата на плащане</h3>
                </div>
                <input
                  type="date"
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all bg-gray-50"
                  value={
                    formData?.date instanceof Date && !isNaN(formData?.date.getTime())
                      ? formData?.date.toISOString().split('T')[0]
                      : ''
                  }
                  onChange={(e) => {
                    const dateValue = e?.target.value
                    if (!dateValue) {
                      return
                    } // Don't update if empty

                    const newDate = new Date(dateValue)
                    if (isNaN(newDate.getTime())) {
                      return
                    } // Don't update if invalid date

                    const newFormData = { ...formData, date: newDate }
                    setFormData(newFormData)
                    validateForm(newFormData)
                  }}
                />
              </div>

              {/* 🆕 Payment Type Selection - Full Width */}
              {!payment && formData?.studentId && (
                <div className="lg:col-span-2 bg-gradient-to-r from-blue-50 to-green-50 rounded-2xl p-5 shadow-sm border-2 border-blue-200">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                      <Wallet className="w-4 h-4 text-blue-600" />
                    </div>
                    <h3 className="font-semibold text-gray-900">Какво иска да плати ученикът?</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <label
                      className={`flex items-start gap-3 p-4 bg-white rounded-xl border-2 cursor-pointer transition-all ${
                        paymentType.includeTuition
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-gray-200 hover:border-emerald-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={paymentType.includeTuition}
                        onChange={(e) =>
                          setPaymentType({ ...paymentType, includeTuition: e.target.checked })
                        }
                        className="mt-1 w-5 h-5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-gray-900">Месечна такса</span>
                          {(() => {
                            const selectedStudent = students?.find(
                              (s) => s.id === formData?.studentId
                            )
                            return selectedStudent ? (
                              <span className="font-semibold text-emerald-600">
                                {formatCurrency(selectedStudent?.fee, 'BGN')}
                              </span>
                            ) : null
                          })()}
                        </div>
                        <p className="text-sm text-gray-600 mt-1">
                          Плащане на месечната такса за обучение
                        </p>
                      </div>
                    </label>

                    <label
                      className={`flex items-start gap-3 p-4 bg-white rounded-xl border-2 cursor-pointer transition-all ${
                        paymentType.includeMaterials
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-blue-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={paymentType.includeMaterials}
                        onChange={(e) =>
                          setPaymentType({ ...paymentType, includeMaterials: e.target.checked })
                        }
                        className="mt-1 w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <div className="flex-1">
                        <div className="font-medium text-gray-900">Материали</div>
                        <p className="text-sm text-gray-600 mt-1">
                          Закупуване на учебни материали (абакуси, тетрадки)
                        </p>
                      </div>
                    </label>
                  </div>

                  {!paymentType.includeTuition && !paymentType.includeMaterials && (
                    <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                      <p className="text-sm text-amber-800 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4" />
                        Моля изберете поне един тип плащане
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Discount Information - Full Width */}
              {!payment &&
                activeDiscounts.length > 0 &&
                formData?.studentId &&
                paymentType.includeTuition && (
                  <div
                    className={`lg:col-span-2 rounded-2xl p-5 shadow-sm border ${
                      formData?.article
                        ? 'bg-amber-50 border-amber-200'
                        : 'bg-green-50 border-green-200'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          formData?.article ? 'bg-amber-100' : 'bg-green-100'
                        }`}
                      >
                        <Tag
                          className={`w-4 h-4 ${formData?.article ? 'text-amber-600' : 'text-green-600'}`}
                        />
                      </div>
                      <div className="flex-1">
                        {formData?.article ? (
                          <div>
                            <h4 className="font-semibold text-amber-900 mb-2">
                              Отстъпките не се прилагат
                            </h4>
                            <p className="text-sm text-amber-800 flex items-center gap-1">
                              <AlertCircle className="w-4 h-4" />
                              Отстъпките се прилагат само към месечни такси, не към материали.
                            </p>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center justify-between mb-2">
                              <h4 className="font-semibold text-green-900">Активна отстъпка</h4>
                              <label className="flex items-center gap-2 text-sm">
                                <input
                                  type="checkbox"
                                  checked={discountOverride}
                                  onChange={(e) => {
                                    setDiscountOverride(e.target.checked)
                                    if (e.target.checked) {
                                      setAppliedDiscount(null)
                                    } else {
                                      setAppliedDiscount(bestDiscount)
                                    }
                                  }}
                                  className="rounded border-gray-300"
                                />
                                <span className="text-gray-700">Без отстъпка</span>
                              </label>
                            </div>

                            {appliedDiscount && !discountOverride ? (
                              <div className="space-y-2">
                                <div className="text-sm text-green-800">
                                  <strong>{appliedDiscount.reason}</strong>
                                  <span className="mx-2">•</span>
                                  <span>
                                    {appliedDiscount.type === 'Процент'
                                      ? `${appliedDiscount.value}%`
                                      : `${formatCurrency(appliedDiscount.value)}`}
                                  </span>
                                </div>

                                {activeDiscounts.length > 1 && (
                                  <p className="text-xs text-green-700 flex items-center gap-1">
                                    <AlertCircle className="w-3 h-3" />
                                    Налични са {activeDiscounts.length} отстъпки. Прилага се
                                    най-изгодната.
                                  </p>
                                )}
                              </div>
                            ) : (
                              <p className="text-sm text-gray-600">
                                Отстъпката е деактивирана. Ще се използва пълната сума.
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}

              {/* Amount Section - Full Width (only if tuition selected) */}
              {(payment || paymentType.includeTuition) && (
                <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                      <Wallet className="w-4 h-4 text-green-600" />
                    </div>
                    <h3 className="font-semibold text-gray-900">
                      {!payment && appliedDiscount && !discountOverride
                        ? 'Базова сума (преди отстъпка)'
                        : 'Месечна такса'}
                    </h3>
                  </div>

                  {showBothCurrencies ? (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">BGN</label>
                        <div className="relative">
                          <input
                            type="number"
                            required
                            min="0"
                            step="0.01"
                            className="w-full px-4 py-3 pr-12 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all bg-gray-50"
                            placeholder="0.00"
                            value={payment ? formData?.amount || '' : baseAmount || ''}
                            onChange={(e) => handleAmountChange(Number(e?.target.value), 'BGN')}
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium">
                            лв
                          </span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">EUR</label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            className="w-full px-4 py-3 pr-10 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all bg-gray-50"
                            placeholder="0.00"
                            value={payment ? formData?.amountEUR || '' : bgnToEur(baseAmount) || ''}
                            onChange={(e) => handleAmountChange(Number(e?.target.value), 'EUR')}
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium">
                            €
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="relative">
                      <input
                        type="number"
                        required
                        min="0"
                        step="0.01"
                        className="w-full px-4 py-3 pr-16 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all bg-gray-50"
                        placeholder="0.00"
                        value={payment ? formData?.amount || '' : baseAmount || ''}
                        onChange={(e) => handleAmountChange(Number(e?.target.value), 'BGN')}
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium">
                        {primaryCurrency}
                      </span>
                    </div>
                  )}

                  {/* Discount Breakdown */}
                  {!payment && appliedDiscount && !discountOverride && baseAmount > 0 && (
                    <div className="mt-4 p-4 bg-gray-50 rounded-xl border border-gray-200">
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between text-gray-700">
                          <span>Базова сума:</span>
                          <span className="font-medium">{formatCurrency(baseAmount)}</span>
                        </div>
                        <div className="flex justify-between text-green-700">
                          <span>
                            Отстъпка (
                            {appliedDiscount.type === 'Процент'
                              ? `${appliedDiscount.value}%`
                              : 'фиксирана'}
                            ):
                          </span>
                          <span className="font-medium">
                            -{formatCurrency(discountCalculation.discountAmount)}
                          </span>
                        </div>
                        <div className="border-t border-gray-300 pt-2 flex justify-between text-gray-900 font-semibold">
                          <span>Крайна сума:</span>
                          <span>{formatCurrency(discountCalculation.finalAmount)}</span>
                        </div>
                        {discountCalculation.finalAmount === 0 && baseAmount > 0 && (
                          <div className="flex items-start gap-2 text-xs text-orange-700 bg-orange-50 p-2 rounded-lg">
                            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            <span>Отстъпката покрива изцяло сумата. Крайната цена е 0 лв.</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-gray-500 mt-3">
                    {!payment && appliedDiscount && !discountOverride
                      ? 'Въведете базовата сума. Отстъпката ще се приложи автоматично.'
                      : 'Промените в една валута автоматично обновяват другата'}
                  </p>
                </div>
              )}

              {/* Materials Selection - Full Width */}
              {!payment && formData?.studentId && paymentType.includeMaterials && (
                <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-blue-200">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                      <ShoppingCart className="w-4 h-4 text-blue-600" />
                    </div>
                    <h3 className="font-semibold text-gray-900">Избор на материали за продажба</h3>
                  </div>

                  {loadingInventory ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      <span className="ml-3 text-gray-600">Зареждане на материали...</span>
                    </div>
                  ) : availableMaterials.length === 0 ? (
                    <div className="text-center py-8">
                      <Package className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                      <p className="text-gray-500">Няма налични материали за продажба</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {availableMaterials.map((item) => {
                        const isSelected = selectedMaterials.some(
                          (m) => m.inventoryItemId === item.id
                        )
                        const selectedMaterial = selectedMaterials.find(
                          (m) => m.inventoryItemId === item.id
                        )
                        const isOutOfStock = item.currentStock === 0

                        return (
                          <div
                            key={item.id}
                            className={`rounded-xl p-4 transition-all ${
                              isSelected
                                ? 'border-2 border-blue-400 bg-blue-50'
                                : isOutOfStock
                                  ? 'border border-gray-200 bg-gray-50 opacity-60'
                                  : 'border border-gray-200 bg-white hover:border-blue-300'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <input
                                type="checkbox"
                                id={`material-${item.id}`}
                                checked={isSelected}
                                disabled={isOutOfStock}
                                onChange={() => toggleMaterial(item)}
                                className="mt-1 w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                              />

                              <div className="flex-1">
                                <label
                                  htmlFor={`material-${item.id}`}
                                  className={`font-medium ${isOutOfStock ? 'text-gray-500' : 'text-gray-900'} cursor-pointer`}
                                >
                                  {item.name}
                                </label>
                                <div className="flex items-center gap-3 mt-1 text-xs">
                                  <span className="text-gray-600">{item.category}</span>
                                  <span className="text-gray-400">•</span>
                                  <span
                                    className={`font-medium ${
                                      isOutOfStock
                                        ? 'text-red-600'
                                        : item.currentStock <= item.minimumStock
                                          ? 'text-orange-600'
                                          : 'text-green-600'
                                    }`}
                                  >
                                    {isOutOfStock ? 'Изчерпан' : `${item.currentStock} бр налични`}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-3">
                                <span className="text-sm font-semibold text-blue-900">
                                  {formatCurrency(item.salePrice)} / бр
                                </span>

                                {isSelected && selectedMaterial && (
                                  <div className="flex items-center gap-2">
                                    <label className="text-xs text-gray-600">Брой:</label>
                                    <input
                                      type="number"
                                      min="1"
                                      max={item.currentStock}
                                      value={selectedMaterial.quantity}
                                      onChange={(e) =>
                                        updateMaterialQuantity(item.id, Number(e.target.value))
                                      }
                                      className="w-16 px-2 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                    />
                                  </div>
                                )}
                              </div>
                            </div>

                            {isSelected && selectedMaterial && (
                              <div className="mt-3 pt-3 border-t border-blue-200 flex justify-end">
                                <span className="text-sm font-medium text-blue-900">
                                  Сума:{' '}
                                  {formatCurrency(
                                    selectedMaterial.quantity * selectedMaterial.unitPrice
                                  )}
                                </span>
                              </div>
                            )}
                          </div>
                        )
                      })}

                      {/* Materials Summary */}
                      {selectedMaterials.length > 0 && (
                        <div className="border-t-2 border-blue-300 pt-4 mt-4">
                          <div className="space-y-2">
                            {selectedMaterials.map((material) => (
                              <div
                                key={material.inventoryItemId}
                                className="flex justify-between text-sm"
                              >
                                <span className="text-gray-700">
                                  {material.name} x{material.quantity}
                                </span>
                                <span className="font-medium text-gray-900">
                                  {formatCurrency(material.quantity * material.unitPrice)}
                                </span>
                              </div>
                            ))}
                            <div className="border-t border-blue-200 pt-2 flex justify-between font-semibold text-blue-900">
                              <span>Общо материали:</span>
                              <span>{formatCurrency(materialsTotal)}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <p className="text-xs text-gray-500 mt-3 flex items-center gap-1">
                    <Package className="w-3 h-3" />
                    Изберете материали които ученикът иска да закупи
                  </p>
                </div>
              )}

              {/* Grand Total Preview - Full Width */}
              {!payment && (paymentType.includeTuition || paymentType.includeMaterials) && (
                <div className="lg:col-span-2 bg-gradient-to-r from-emerald-50 to-green-50 rounded-2xl p-5 shadow-sm border-2 border-emerald-500">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                      <ShoppingCart className="w-4 h-4 text-emerald-600" />
                    </div>
                    <h3 className="font-bold text-emerald-900">
                      {paymentType.includeTuition && paymentType.includeMaterials
                        ? 'ОБЩО ЗА ПЛАЩАНЕ'
                        : paymentType.includeTuition
                          ? 'ПЛАЩАНЕ НА ТАКСА'
                          : 'ПЛАЩАНЕ САМО ЗА МАТЕРИАЛИ'}
                    </h3>
                  </div>
                  <div className="space-y-2 text-sm">
                    {paymentType.includeTuition && baseAmount > 0 && (
                      <>
                        <div className="flex justify-between text-gray-700">
                          <span>Месечна такса:</span>
                          <span className="font-medium">
                            {formatCurrency(discountCalculation.finalAmount)}
                          </span>
                        </div>
                        {appliedDiscount && !discountOverride && (
                          <div className="flex justify-between text-green-700 text-xs">
                            <span className="italic">
                              (базова сума {formatCurrency(baseAmount)} - отстъпка{' '}
                              {formatCurrency(discountCalculation.discountAmount)})
                            </span>
                          </div>
                        )}
                      </>
                    )}
                    {paymentType.includeMaterials && selectedMaterials.length > 0 && (
                      <div className="flex justify-between text-gray-700">
                        <span>Материали:</span>
                        <span className="font-medium">{formatCurrency(materialsTotal)}</span>
                      </div>
                    )}
                    <div className="border-t-2 border-emerald-600 pt-2 flex justify-between font-bold text-emerald-900 text-lg">
                      <span>TOTAL:</span>
                      <span>
                        {formatCurrency(
                          paymentType.includeTuition && paymentType.includeMaterials
                            ? grandTotal.totalBGN
                            : paymentType.includeTuition
                              ? discountCalculation.finalAmount
                              : materialsTotal
                        )}{' '}
                        (
                        {formatCurrency(
                          paymentType.includeTuition && paymentType.includeMaterials
                            ? grandTotal.totalEUR
                            : paymentType.includeTuition
                              ? discountCalculation.finalAmountEUR
                              : bgnToEur(materialsTotal),
                          'EUR'
                        )}
                        )
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-emerald-800 mt-3 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {paymentType.includeTuition && paymentType.includeMaterials ? (
                      <>
                        Ще бъдат създадени {1 + selectedMaterials.length} плащания: 1 за такса +{' '}
                        {selectedMaterials.length} за материали
                      </>
                    ) : paymentType.includeTuition ? (
                      <>Ще бъде създадено 1 плащане за месечна такса</>
                    ) : (
                      <>
                        Ще бъдат създадени {selectedMaterials.length} плащания само за материали
                        (без месечна такса)
                      </>
                    )}
                  </p>
                </div>
              )}

              {/* Payment Method - Full Width */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                    <CreditCard className="w-4 h-4 text-purple-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Метод на плащане</h3>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {systemConfig.paymentMethods?.map((method) => (
                    <label
                      key={method}
                      className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                        formData.method === method
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-gray-200 hover:border-gray-300 bg-gray-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="method"
                        value={method}
                        checked={formData.method === method}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            method: e?.target.value,
                          })
                        }
                        className="sr-only"
                      />
                      <span className="text-sm font-medium">{method}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Receipt Number */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
                    <FileText className="w-4 h-4 text-orange-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Номер на документ</h3>
                </div>
                <input
                  type="text"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all bg-gray-50"
                  placeholder="INV-2024-001"
                  value={formData?.receiptNumber}
                  onChange={(e) => setFormData({ ...formData, receiptNumber: e?.target.value })}
                />
                <p className="text-xs text-gray-500 mt-2">
                  Номер на фактура или касова бележка (опционално)
                </p>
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
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all bg-gray-50 min-h-[80px] resize-y"
                  placeholder="Допълнителна информация..."
                  value={formData?.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e?.target.value })}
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
              disabled={addPayment?.isPending || updatePayment?.isPending || errors?.length > 0}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-emerald-500 to-green-500 text-white rounded-xl hover:from-emerald-600 hover:to-green-600 transition-all font-medium shadow-lg shadow-emerald-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {addPayment?.isPending || updatePayment?.isPending ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Запазване...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  {payment ? 'Запази промените' : 'Добави плащане'}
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
export default memo(PaymentModal)
