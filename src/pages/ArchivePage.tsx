import { useState, useMemo } from 'react'
import {
  Archive,
  Search,
  RotateCcw,
  Eye,
  Calendar,
  Users,
  Trash2,
  CheckCircle,
  XCircle,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useDeletedStudents, useRestoreStudent } from '@/hooks/useStudents'
import { formatDate } from '@/utils/formatters'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { usePendingDeletionRequests, useProcessDeletionRequest } from '@/hooks/useDeletionRequests'
import StudentProfileModal from '@/components/StudentProfileModal'
import GdprDeleteConfirmModal from '@/components/GdprDeleteConfirmModal'
import { Student } from '@/types'
import toast from 'react-hot-toast'

export default function ArchivePage() {
  const { isAdmin } = useAuth()
  const { user } = useAuth()
  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()
  const { students: deletedStudents, loading } = useDeletedStudents()
  const restoreStudent = useRestoreStudent()
  const { requests: pendingRequests } = usePendingDeletionRequests()
  const processRequest = useProcessDeletionRequest()

  const [searchQuery, setSearchQuery] = useState('')
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false)
  const [hardDeletingStudent, setHardDeletingStudent] = useState<Student | null>(null)
  const [deletionRequestIdForModal, setDeletionRequestIdForModal] = useState<string | undefined>(
    undefined
  )

  // Filter deleted students based on search query
  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim()) {
      return deletedStudents
    }

    const query = searchQuery.toLowerCase()
    return deletedStudents.filter(
      (student) =>
        student.name.toLowerCase().includes(query) ||
        student.studentCode.toLowerCase().includes(query) ||
        student.group?.toLowerCase().includes(query)
    )
  }, [deletedStudents, searchQuery])

  const handleRestore = async (studentId: string, studentName: string) => {
    if (
      !window.confirm(
        `Сигурни ли сте, че искате да възстановите ${studentName}?\n\nУченикът ще бъде възстановен и ще стане отново активен.`
      )
    ) {
      return
    }

    try {
      await restoreStudent.mutateAsync(studentId)
      toast.success(`${studentName} е възстановен успешно`)
    } catch (error) {
      console.error('Error restoring student:', error)
    }
  }

  const handleView = (student: Student) => {
    setViewingStudent(student)
    setIsProfileModalOpen(true)
  }

  const handleCloseProfileModal = () => {
    setIsProfileModalOpen(false)
    setViewingStudent(null)
  }

  const handleHardDelete = (student: Student) => {
    setHardDeletingStudent(student)
    setDeletionRequestIdForModal(undefined)
  }

  const handleCloseHardDeleteModal = () => {
    setHardDeletingStudent(null)
    setDeletionRequestIdForModal(undefined)
  }

  const handleApproveRequest = (requestId: string, studentId: string) => {
    const student = deletedStudents.find((s) => s.id === studentId)
    if (student) {
      setHardDeletingStudent(student)
      setDeletionRequestIdForModal(requestId)
    } else {
      toast.error('Ученикът не е намерен в архива')
    }
  }

  const handleRejectRequest = async (requestId: string) => {
    if (!user) {
      return
    }
    const reason = window.prompt('Причина за отхвърляне (по избор):')
    await processRequest.mutateAsync({
      requestId,
      action: 'rejected',
      processedBy: user.uid,
      rejectionReason: reason || undefined,
    })
  }

  // Only admins can access this page
  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Archive className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Достъп отказан</h2>
          <p className="text-gray-600">Само администратори могат да разглеждат архива</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <Archive className="w-8 h-8 text-gray-600" />
            Архив на изтрити ученици
          </h1>
          <p className="text-gray-600 mt-2">
            Преглед и възстановяване на изтрити студенти. Данните се съхраняват за история и
            счетоводство.
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Търсене по име, код или група..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Изтрити ученици</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{deletedStudents.length}</p>
            </div>
            <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
              <Archive className="w-6 h-6 text-gray-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Резултати от търсене</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{filteredStudents.length}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <Search className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Възстановими</p>
              <p className="text-3xl font-bold text-green-600 mt-1">{filteredStudents.length}</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <RotateCcw className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Pending Deletion Requests */}
      {pendingRequests.length > 0 && (
        <div className="bg-amber-50 rounded-xl border border-amber-200 p-6">
          <h2 className="text-lg font-bold text-amber-800 mb-4 flex items-center gap-2">
            <Trash2 className="w-5 h-5" />
            Заявки за изтриване на данни ({pendingRequests.length})
          </h2>
          <div className="space-y-3">
            {pendingRequests.map((request) => (
              <div
                key={request.id}
                className="flex items-center justify-between bg-white rounded-lg p-4 border border-amber-100"
              >
                <div>
                  <p className="font-medium text-gray-900">{request.studentName}</p>
                  <p className="text-sm text-gray-500">
                    Заявка от {request.parentName} ({request.parentEmail})
                  </p>
                  <p className="text-xs text-gray-400">
                    {request.requestedAt ? formatDate(request.requestedAt) : ''}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleApproveRequest(request.id, request.studentId)}
                    className="p-2 bg-green-50 hover:bg-green-100 rounded-lg transition"
                    title="Одобри и изтрий"
                  >
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  </button>
                  <button
                    onClick={() => handleRejectRequest(request.id)}
                    disabled={processRequest.isPending}
                    className="p-2 bg-red-50 hover:bg-red-100 rounded-lg transition disabled:opacity-50"
                    title="Отхвърли"
                  >
                    <XCircle className="w-5 h-5 text-red-600" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Deleted Students Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-600">Зареждане на архива...</p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-12 text-center">
            <Archive className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {searchQuery ? 'Няма резултати' : 'Архивът е празен'}
            </h3>
            <p className="text-gray-600">
              {searchQuery
                ? 'Опитайте с друга заявка за търсене'
                : 'Няма изтрити ученици в момента'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ученик
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Код
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Група
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Такса
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Изтрит на
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Изтрит от
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Действия
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredStudents.map((student) => (
                  <tr key={student.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center text-sm font-medium text-gray-600">
                          {student.name.charAt(0)}
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">{student.name}</div>
                          <div className="text-sm text-gray-500">{student.studyType}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-gray-900 font-mono">{student.studentCode}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center text-sm text-gray-900">
                        <Users className="w-4 h-4 mr-2 text-gray-400" />
                        {student.group || 'Няма'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-gray-900">{formatCurrency(student.fee)}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center text-sm text-gray-500">
                        <Calendar className="w-4 h-4 mr-2 text-gray-400" />
                        {student.deletedAt ? formatDate(student.deletedAt) : 'Неизвестна'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-gray-500">
                        {student.deletedByName || student.deletedBy || 'Неизвестен'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleView(student)}
                          className="p-2 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Преглед на профил"
                        >
                          <Eye className="w-4 h-4 text-blue-600" />
                        </button>
                        <button
                          onClick={() => handleRestore(student.id, student.name)}
                          className="p-2 hover:bg-green-50 rounded-lg transition-colors"
                          title="Възстановяване"
                          disabled={restoreStudent.isPending}
                        >
                          <RotateCcw className="w-4 h-4 text-green-600" />
                        </button>
                        <button
                          onClick={() => handleHardDelete(student)}
                          className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                          title="Изтрий окончателно (GDPR)"
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Student Profile Modal */}
      {isProfileModalOpen && viewingStudent && (
        <StudentProfileModal student={viewingStudent} onClose={handleCloseProfileModal} />
      )}

      {/* GDPR Delete Confirm Modal */}
      {hardDeletingStudent && (
        <GdprDeleteConfirmModal
          student={hardDeletingStudent}
          onClose={handleCloseHardDeleteModal}
          deletionRequestId={deletionRequestIdForModal}
        />
      )}
    </div>
  )
}
