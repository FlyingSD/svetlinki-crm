import { useState, useEffect, useMemo, memo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import {
  X,
  Calendar,
  Users,
  CreditCard,
  Package,
  Printer,
  Edit,
  Trash2,
  FileText,
  GraduationCap,
  Phone,
  Mail,
  Heart,
  Clock,
  BookOpen,
  QrCode,
  StickyNote,
  Download,
  Copy,
  Check,
  Save,
  MessageSquare,
  Send,
} from 'lucide-react'
import { Student, StudentPayment, ParentNote } from '@/types'
import { formatDate } from '@/utils/formatters'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { useAuth } from '@/hooks/useAuth'
import { usePaymentsByStudent } from '@/hooks/usePayments'
import { useDeleteStudent, useUpdateStudent } from '@/hooks/useStudents'
import { useParents } from '@/hooks/useParents'
import { generateQRCodeDataUrl, downloadQRCode } from '@/utils/qrCode'
import toast from 'react-hot-toast'

interface StudentProfileModalProps {
  student: Student
  onClose: () => void
  onEdit?: () => void // Callback to open edit modal
  onPay?: () => void // Callback to open payment modal with this student pre-selected
}

/**
 * Student Profile Modal - Bento Grid Design
 *
 * @description Displays student information in a modern bento grid layout
 *
 * @features
 * - Gradient header with student name
 * - Stats row (group, fee, due date, status)
 * - Bento grid sections (Info, Parents, Payments, Materials, Notes)
 * - Payment history grouped by month
 * - Print functionality
 * - Edit/Delete actions (admin only)
 */
function StudentProfileModal({ student, onClose, onEdit, onPay }: StudentProfileModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const { isAdmin, userData } = useAuth()
  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()
  const { payments, loading: loadingPayments } = usePaymentsByStudent(student.id)
  const { parents, loading: loadingParents } = useParents()
  const deleteStudent = useDeleteStudent()
  const updateStudent = useUpdateStudent()

  // Notes state (inline editing)
  const [notes, setNotes] = useState(student.notes || '')
  const [isSavingNotes, setIsSavingNotes] = useState(false)

  // 📬 Parent Notes state
  const [parentNotes, setParentNotes] = useState<ParentNote[]>(student.parentNotes || [])
  const [newNoteText, setNewNoteText] = useState('')
  const [isSavingParentNote, setIsSavingParentNote] = useState(false)

  // QR Code state
  const [showQR, setShowQR] = useState(false)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [qrLoading, setQrLoading] = useState(false)
  const [codeCopied, setCodeCopied] = useState(false)

  // Generate QR code when shown
  useEffect(() => {
    if (showQR && !qrDataUrl && student.studentCode) {
      setQrLoading(true)
      generateQRCodeDataUrl(student.studentCode, { width: 250 })
        .then((url) => {
          setQrDataUrl(url)
          setQrLoading(false)
        })
        .catch((err) => {
          console.error('Error generating QR:', err)
          setQrLoading(false)
          toast.error('Грешка при генериране на QR код')
        })
    }
  }, [showQR, qrDataUrl, student.studentCode])

  // Handle copy student code
  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(student.studentCode)
      setCodeCopied(true)
      toast.success('Кодът е копиран!')
      setTimeout(() => setCodeCopied(false), 2000)
    } catch (err) {
      toast.error('Грешка при копиране')
    }
  }

  // Handle download QR
  const handleDownloadQR = async () => {
    try {
      await downloadQRCode(student.studentCode, student.name)
      toast.success('QR кодът е изтеглен!')
    } catch (err) {
      toast.error('Грешка при изтегляне')
    }
  }

  // Get student's parents
  const studentParents = useMemo(() => {
    if (!parents || !student.parentIds || student.parentIds.length === 0) {
      return []
    }
    return parents.filter((p) => student.parentIds?.includes(p.id))
  }, [parents, student.parentIds])

  // Calculate totals
  const totalPaid = useMemo(() => {
    if (!payments) {
      return 0
    }
    return payments.reduce((sum, p) => sum + p.amount, 0)
  }, [payments])

  // Group payments by month
  const paymentsByMonth = useMemo(() => {
    if (!payments) {
      return {}
    }

    const groups: Record<string, StudentPayment[]> = {}

    payments.forEach((payment) => {
      const date = payment.date instanceof Date ? payment.date : payment.date.toDate()
      const monthKey = date.toLocaleDateString('bg-BG', { year: 'numeric', month: 'long' })

      if (!groups[monthKey]) {
        groups[monthKey] = []
      }
      groups[monthKey].push(payment)
    })

    return groups
  }, [payments])

  // Get materials purchased (payments with article field - non-empty means materials)
  const materialsPurchased = useMemo(() => {
    if (!payments) {
      return []
    }
    // Filter payments where article is one of the material types (not empty)
    return payments.filter((p) => p.article)
  }, [payments])

  const handleDelete = async () => {
    if (
      !window.confirm(
        `Сигурни ли сте, че искате да изтриете ${student.name}?\n\nУченикът ще бъде маркиран като изтрит, но данните ще се запазят в архива.`
      )
    ) {
      return
    }

    try {
      await deleteStudent.mutateAsync(student.id)
      toast.success(`${student.name} е изтрит успешно`)
      onClose()
    } catch (error) {
      console.error('Error deleting student:', error)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  // Handle save notes
  const handleSaveNotes = async () => {
    setIsSavingNotes(true)
    try {
      await updateStudent.mutateAsync({
        id: student.id,
        data: { notes },
      })
      toast.success('Бележките са запазени')
    } catch (error) {
      console.error('Error saving notes:', error)
      toast.error('Грешка при запазване')
    }
    setIsSavingNotes(false)
  }

  // 📬 Handle adding a new parent note
  const handleAddParentNote = async () => {
    if (!newNoteText.trim()) {
      toast.error('Моля, въведете текст на бележката')
      return
    }

    setIsSavingParentNote(true)

    const newNote: ParentNote = {
      id: `note_${Date.now()}`,
      text: newNoteText.trim(),
      createdAt: new Date(),
      createdBy: userData?.id || 'unknown',
      createdByName: userData?.name || 'Учител',
    }

    const updatedNotes = [...parentNotes, newNote]

    try {
      await updateStudent.mutateAsync({
        id: student.id,
        data: { parentNotes: updatedNotes },
      })
      setParentNotes(updatedNotes)
      setNewNoteText('')
      toast.success('Бележката е добавена')
    } catch (error) {
      console.error('Error adding parent note:', error)
      toast.error('Грешка при добавяне')
    }
    setIsSavingParentNote(false)
  }

  // 📬 Handle removing a parent note
  const handleRemoveParentNote = async (noteId: string) => {
    const updatedNotes = parentNotes.filter((n) => n.id !== noteId)

    try {
      await updateStudent.mutateAsync({
        id: student.id,
        data: { parentNotes: updatedNotes },
      })
      setParentNotes(updatedNotes)
      toast.success('Бележката е премахната')
    } catch (error) {
      console.error('Error removing parent note:', error)
      toast.error('Грешка при премахване')
    }
  }

  // Calculate if payment is overdue
  const isOverdue = useMemo(() => {
    if (!student.dueDate) {
      return false
    }
    const dueDate = student.dueDate instanceof Date ? student.dueDate : student.dueDate.toDate()
    return dueDate < new Date()
  }, [student.dueDate])

  return (
    <>
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 print:hidden"
        role="presentation"
        onClick={onClose}
      >
        <div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-profile-modal-title"
          tabIndex={-1}
          className="print-container bg-gray-50 rounded-2xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl md:max-w-3xl lg:max-w-4xl xl:max-w-5xl max-h-[90dvh] overflow-y-auto overflow-x-hidden focus:outline-none"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header with gradient */}
          <div className="bg-gradient-to-r from-blue-500 to-cyan-500 p-6 flex items-center justify-between sticky top-0 z-10 rounded-t-2xl">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                <GraduationCap className="w-7 h-7 text-white" />
              </div>
              <div>
                <h2 id="student-profile-modal-title" className="text-2xl font-bold text-white">
                  {student.name}
                </h2>
                <p className="text-white/80">Код: {student.studentCode}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrint}
                className="p-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
                title="Принтирай"
              >
                <Printer className="w-5 h-5 text-white" />
              </button>
              {onPay && (
                <button
                  onClick={onPay}
                  className="p-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
                  title="Добави плащане"
                >
                  <CreditCard className="w-5 h-5 text-white" />
                </button>
              )}
              {isAdmin && onEdit && (
                <button
                  onClick={onEdit}
                  className="p-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
                  title="Редактиране"
                >
                  <Edit className="w-5 h-5 text-white" />
                </button>
              )}
              {isAdmin && !student.isDeleted && (
                <button
                  onClick={handleDelete}
                  className="p-2 bg-white/20 hover:bg-red-400/50 rounded-xl transition-colors"
                  title="Изтриване"
                  disabled={deleteStudent.isPending}
                >
                  <Trash2 className="w-5 h-5 text-white" />
                </button>
              )}
              <button
                onClick={onClose}
                className="p-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
              >
                <X className="w-6 h-6 text-white" />
              </button>
            </div>
          </div>

          {/* Print Header (hidden on screen) */}
          <div className="hidden print:block p-6 border-b">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">{student.name}</h1>
            <p className="text-gray-600">Профил на ученик • Код: {student.studentCode}</p>
            <p className="text-sm text-gray-500 mt-2">
              Генериран: {new Date().toLocaleString('bg-BG')}
            </p>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4 p-3 sm:p-6 -mt-4 overflow-hidden">
            <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-4 shadow-lg shadow-blue-500/20">
              <div className="flex items-center justify-between mb-2">
                <span className="text-blue-100 text-xs font-medium uppercase tracking-wider">
                  Група
                </span>
                <Users className="w-4 h-4 text-blue-200" />
              </div>
              <p className="text-white text-lg font-bold truncate">{student.group}</p>
            </div>
            <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-2xl p-4 shadow-lg shadow-emerald-500/20">
              <div className="flex items-center justify-between mb-2">
                <span className="text-emerald-100 text-xs font-medium uppercase tracking-wider">
                  Месечна такса
                </span>
                <CreditCard className="w-4 h-4 text-emerald-200" />
              </div>
              <p className="text-white text-xl font-bold">{formatCurrency(student.fee)}</p>
            </div>
            <div
              className={`bg-gradient-to-br ${isOverdue ? 'from-red-500 to-red-600' : 'from-purple-500 to-purple-600'} rounded-2xl p-4 shadow-lg ${isOverdue ? 'shadow-red-500/20' : 'shadow-purple-500/20'}`}
            >
              <div className="flex items-center justify-between mb-2">
                <span
                  className={`${isOverdue ? 'text-red-100' : 'text-purple-100'} text-xs font-medium uppercase tracking-wider`}
                >
                  Следващо плащане
                </span>
                <Clock className={`w-4 h-4 ${isOverdue ? 'text-red-200' : 'text-purple-200'}`} />
              </div>
              <p className="text-white text-lg font-bold">{formatDate(student.dueDate)}</p>
            </div>
            <div
              className={`bg-gradient-to-br ${student.status === 'active' && !student.isDeleted ? 'from-amber-400 to-orange-500' : 'from-gray-400 to-gray-500'} rounded-2xl p-4 shadow-lg ${student.status === 'active' ? 'shadow-amber-500/20' : 'shadow-gray-500/20'}`}
            >
              <div className="flex items-center justify-between mb-2">
                <span
                  className={`${student.status === 'active' && !student.isDeleted ? 'text-amber-900/80' : 'text-gray-100'} text-xs font-medium uppercase tracking-wider`}
                >
                  Статус
                </span>
                <GraduationCap
                  className={`w-4 h-4 ${student.status === 'active' && !student.isDeleted ? 'text-amber-800' : 'text-gray-200'}`}
                />
              </div>
              <p
                className={`${student.status === 'active' && !student.isDeleted ? 'text-amber-900' : 'text-white'} text-xl font-bold`}
              >
                {student.isDeleted
                  ? 'Изтрит'
                  : student.status === 'active'
                    ? 'Активен'
                    : 'Неактивен'}
              </p>
            </div>
          </div>

          {/* Bento Grid Content */}
          <div className="p-6 pt-0 grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Student Info */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <BookOpen className="w-4 h-4 text-blue-600" />
                </div>
                <h3 className="font-bold text-gray-900">Информация</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                  <GraduationCap className="w-4 h-4 text-gray-400" />
                  <div>
                    <p className="text-xs text-gray-500 uppercase tracking-wider">Тип обучение</p>
                    <p className="font-medium text-gray-900">{student.studyType}</p>
                  </div>
                </div>
                {student.dateOfBirth && (
                  <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                    <Calendar className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wider">
                        Дата на раждане
                      </p>
                      <p className="font-medium text-gray-900">{formatDate(student.dateOfBirth)}</p>
                    </div>
                  </div>
                )}
                <button
                  onClick={() => setShowQR(!showQR)}
                  className="w-full flex items-center gap-3 p-2 bg-gradient-to-r from-cyan-50 to-blue-50 hover:from-cyan-100 hover:to-blue-100 rounded-xl transition-all group"
                >
                  <QrCode className="w-4 h-4 text-cyan-600" />
                  <div className="flex-1 text-left">
                    <p className="text-xs text-cyan-600 uppercase tracking-wider">Код на ученик</p>
                    <p className="font-medium text-gray-900 font-mono">{student.studentCode}</p>
                  </div>
                  <span className="text-xs text-cyan-600 group-hover:text-cyan-700">
                    {showQR ? 'Скрий QR' : 'Покажи QR'}
                  </span>
                </button>

                {/* QR Code Display */}
                {showQR && (
                  <div className="mt-3 p-4 bg-white border-2 border-cyan-200 rounded-xl">
                    <div className="flex flex-col items-center">
                      {qrLoading ? (
                        <div className="w-[200px] h-[200px] flex items-center justify-center">
                          <div className="w-10 h-10 border-3 border-cyan-500 border-t-transparent rounded-full animate-spin" />
                        </div>
                      ) : qrDataUrl ? (
                        <img
                          src={qrDataUrl}
                          alt={`QR код за ${student.name}`}
                          className="w-[200px] h-[200px] rounded-lg"
                        />
                      ) : null}

                      <p className="mt-3 text-sm text-gray-600 text-center">
                        Сканирайте този код, за да свържете родител с ученика
                      </p>

                      <div className="flex gap-2 mt-3">
                        <button
                          onClick={handleCopyCode}
                          className="flex items-center gap-2 px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium text-gray-700 transition"
                        >
                          {codeCopied ? (
                            <Check className="w-4 h-4 text-green-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                          {codeCopied ? 'Копирано!' : 'Копирай код'}
                        </button>
                        <button
                          onClick={handleDownloadQR}
                          className="flex items-center gap-2 px-3 py-2 bg-cyan-100 hover:bg-cyan-200 rounded-lg text-sm font-medium text-cyan-700 transition"
                        >
                          <Download className="w-4 h-4" />
                          Изтегли QR
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {student.feeEUR && (
                  <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                    <CreditCard className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wider">Такса в EUR</p>
                      <p className="font-medium text-gray-900">
                        {formatCurrency(student.feeEUR, 'EUR')}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Parents Section */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                  <Heart className="w-4 h-4 text-amber-600" />
                </div>
                <h3 className="font-bold text-gray-900">Родители ({studentParents.length})</h3>
              </div>
              <div className="space-y-2">
                {loadingParents ? (
                  <div className="flex items-center justify-center py-4">
                    <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : studentParents.length > 0 ? (
                  studentParents.map((parent) => (
                    <div
                      key={parent.id}
                      className="flex items-center gap-3 p-3 bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl"
                    >
                      <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center text-white font-bold shadow-md">
                        {parent.name?.charAt(0) || '?'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gray-900">{parent.name}</p>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {parent.phone && (
                            <a
                              href={`tel:${parent.phone}`}
                              className="flex items-center gap-1 text-xs text-gray-500 hover:text-blue-600 transition"
                            >
                              <Phone className="w-3 h-3" />
                              {parent.phone}
                            </a>
                          )}
                          {parent.email && (
                            <a
                              href={`mailto:${parent.email}`}
                              className="flex items-center gap-1 text-xs text-gray-500 hover:text-purple-600 transition truncate"
                            >
                              <Mail className="w-3 h-3" />
                              {parent.email}
                            </a>
                          )}
                        </div>
                      </div>
                      {parent.relationship && (
                        <span className="text-xs text-amber-600 bg-amber-100 px-2 py-1 rounded-lg">
                          {parent.relationship}
                        </span>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-gray-400 text-center py-4">Няма добавени родители</p>
                )}
              </div>
            </div>

            {/* Payment Summary */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                </div>
                <h3 className="font-bold text-gray-900">Плащания</h3>
              </div>
              <div className="space-y-3">
                <div className="p-4 bg-gradient-to-r from-emerald-50 to-green-50 rounded-xl">
                  <p className="text-xs text-emerald-600 uppercase tracking-wider mb-1">
                    Общо платено
                  </p>
                  <p className="text-2xl font-bold text-emerald-700">{formatCurrency(totalPaid)}</p>
                  <p className="text-sm text-emerald-600 mt-1">{payments?.length || 0} плащания</p>
                </div>
                {onPay && (
                  <button
                    onClick={onPay}
                    className="w-full py-3 bg-gradient-to-r from-emerald-500 to-green-500 text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-emerald-500/25 transition-all flex items-center justify-center gap-2"
                  >
                    <CreditCard className="w-5 h-5" />
                    Добави плащане
                  </button>
                )}
              </div>
            </div>

            {/* Materials Purchased */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                  <Package className="w-4 h-4 text-purple-600" />
                </div>
                <h3 className="font-bold text-gray-900">Материали ({materialsPurchased.length})</h3>
              </div>
              <div className="space-y-2 max-h-[200px] overflow-y-auto">
                {materialsPurchased.length > 0 ? (
                  materialsPurchased.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex items-center justify-between p-3 bg-gradient-to-r from-purple-50 to-fuchsia-50 rounded-xl"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                          <Package className="w-4 h-4 text-purple-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{payment.article}</p>
                          <p className="text-xs text-gray-500">{formatDate(payment.date)}</p>
                        </div>
                      </div>
                      <span className="font-semibold text-purple-700">
                        {formatCurrency(payment.amount)}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-gray-400 text-center py-4">Няма закупени материали</p>
                )}
              </div>
            </div>

            {/* Notes Section - Inline Editable (Internal for Teachers) */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 md:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-cyan-100 rounded-lg flex items-center justify-center">
                    <StickyNote className="w-4 h-4 text-cyan-600" />
                  </div>
                  <h3 className="font-bold text-gray-900">Вътрешни бележки</h3>
                  <span className="text-xs text-gray-400">(само за учители)</span>
                </div>
                <button
                  onClick={handleSaveNotes}
                  disabled={isSavingNotes || notes === (student.notes || '')}
                  className="flex items-center gap-2 px-3 py-2 bg-cyan-500 hover:bg-cyan-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
                >
                  <Save className="w-4 h-4" />
                  {isSavingNotes ? 'Запазване...' : 'Запази'}
                </button>
              </div>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Добавете бележки за този ученик... (здравни проблеми, алергии, специални нужди, и т.н.)"
                className="w-full h-32 p-4 bg-gray-50 border border-gray-200 rounded-xl resize-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
              />
            </div>

            {/* 📬 Parent Notes Section - Visible to Parents */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 md:col-span-2">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-gradient-to-br from-violet-500 to-purple-600 rounded-lg flex items-center justify-center">
                  <MessageSquare className="w-4 h-4 text-white" />
                </div>
                <h3 className="font-bold text-gray-900">Бележки за родител</h3>
                <span className="text-xs text-violet-500 bg-violet-100 px-2 py-0.5 rounded-full">
                  {parentNotes.length} {parentNotes.length === 1 ? 'бележка' : 'бележки'}
                </span>
              </div>

              {/* Input for new note */}
              <div className="flex gap-2 mb-4">
                <input
                  type="text"
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  placeholder="Напишете бележка за родителя..."
                  className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void handleAddParentNote()
                    }
                  }}
                />
                <button
                  onClick={handleAddParentNote}
                  disabled={isSavingParentNote || !newNoteText.trim()}
                  className="px-4 py-3 bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 disabled:from-gray-300 disabled:to-gray-400 disabled:cursor-not-allowed text-white rounded-xl transition-all shadow-lg shadow-violet-500/25 disabled:shadow-none"
                >
                  {isSavingParentNote ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Send className="w-5 h-5" />
                  )}
                </button>
              </div>

              {/* Notes List */}
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {parentNotes.length > 0 ? (
                  [...parentNotes]
                    .sort((a, b) => {
                      const dateA = a.createdAt instanceof Date ? a.createdAt : a.createdAt.toDate()
                      const dateB = b.createdAt instanceof Date ? b.createdAt : b.createdAt.toDate()
                      return dateB.getTime() - dateA.getTime() // Newest first in admin view
                    })
                    .map((note) => {
                      const noteDate =
                        note.createdAt instanceof Date ? note.createdAt : note.createdAt.toDate()
                      return (
                        <div
                          key={note.id}
                          className="group flex items-start gap-3 p-3 bg-gradient-to-r from-violet-50 to-purple-50 rounded-xl hover:from-violet-100 hover:to-purple-100 transition-colors"
                        >
                          <div className="w-8 h-8 bg-gradient-to-br from-violet-500 to-purple-600 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                            {note.createdByName?.charAt(0) || 'У'}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium text-gray-900 text-sm">
                                {note.createdByName}
                              </span>
                              <span className="text-xs text-gray-400">
                                {noteDate.toLocaleDateString('bg-BG', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                                {' в '}
                                {noteDate.toLocaleTimeString('bg-BG', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="text-gray-700 break-words">{note.text}</p>
                          </div>
                          <button
                            onClick={() => handleRemoveParentNote(note.id)}
                            className="opacity-0 group-hover:opacity-100 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-100 rounded-lg transition-all"
                            title="Изтрий бележката"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )
                    })
                ) : (
                  <div className="text-center py-8">
                    <MessageSquare className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-400">Няма бележки за родителя</p>
                    <p className="text-xs text-gray-300 mt-1">Добавете първата бележка горе</p>
                  </div>
                )}
              </div>
            </div>

            {/* Deleted Info */}
            {student.isDeleted && (
              <div className="bg-red-50 rounded-2xl p-5 shadow-sm border border-red-200 md:col-span-2">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                    <Trash2 className="w-4 h-4 text-red-600" />
                  </div>
                  <h3 className="font-bold text-red-900">Информация за изтриване</h3>
                </div>
                <p className="text-red-700">
                  Изтрит на: {student.deletedAt ? formatDate(student.deletedAt) : 'Неизвестна дата'}
                  {student.deletedByName && ` от ${student.deletedByName}`}
                </p>
              </div>
            )}

            {/* Payment History */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 md:col-span-2">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <FileText className="w-4 h-4 text-blue-600" />
                </div>
                <h3 className="font-bold text-gray-900">История на плащания</h3>
              </div>

              {loadingPayments ? (
                <div className="flex items-center justify-center py-8">
                  <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  <span className="ml-3 text-gray-600">Зареждане...</span>
                </div>
              ) : payments && payments.length > 0 ? (
                <div className="space-y-4 max-h-[400px] overflow-y-auto">
                  {Object.entries(paymentsByMonth).map(([month, monthPayments]) => (
                    <div key={month}>
                      <h4 className="font-medium text-gray-700 mb-2 sticky top-0 bg-white py-1">
                        {month}
                      </h4>
                      <div className="space-y-2">
                        {monthPayments.map((payment) => (
                          <div
                            key={payment.id}
                            className="flex items-center justify-between p-3 bg-gradient-to-r from-blue-50 to-cyan-50 rounded-xl"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                                <CreditCard className="w-5 h-5 text-blue-600" />
                              </div>
                              <div>
                                <p className="font-medium text-gray-900">
                                  {payment.article || 'Месечна такса'}
                                </p>
                                <p className="text-sm text-gray-500">
                                  {formatDate(payment.date)} • {payment.method}
                                  {payment.receiptNumber && ` • №${payment.receiptNumber}`}
                                </p>
                                {payment.notes && (
                                  <p className="text-xs text-gray-600 mt-1">{payment.notes}</p>
                                )}
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="font-semibold text-blue-700">
                                {formatCurrency(payment.amount)}
                              </p>
                              {payment.amountEUR && (
                                <p className="text-xs text-gray-500">
                                  {formatCurrency(payment.amountEUR, 'EUR')}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-400 text-center py-8">Няма записани плащания</p>
              )}
            </div>
          </div>

          {/* Footer (print only) */}
          <div className="hidden print:block p-6 border-t text-center text-sm text-gray-500">
            <p>Светлинки CRM System • {new Date().getFullYear()}</p>
          </div>
        </div>
      </div>

      {/* Print Styles */}
      <style>{`
        @media print {
          /* Hide everything except the modal content */
          body > *:not(.print-container) {
            display: none !important;
          }

          /* Show only the modal content for printing */
          .print-container {
            position: static !important;
            background: white !important;
            box-shadow: none !important;
            max-width: 100% !important;
            max-height: none !important;
            overflow: visible !important;
            padding: 20px !important;
          }

          /* Hide interactive elements */
          .print\\:hidden {
            display: none !important;
          }

          /* Show print-only elements */
          .print\\:block {
            display: block !important;
          }

          /* Page break settings */
          .print-container {
            page-break-inside: avoid;
          }
        }
      `}</style>
    </>
  )
}

export default memo(StudentProfileModal)
