import { useState, useMemo } from 'react'
import { Navigate } from 'react-router-dom'
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Eye,
  Users as UsersIcon,
  Phone,
  Mail,
  Video,
  Upload,
  X,
  FileDown,
  Heart,
  Link2,
  CreditCard,
  Building2,
  MapPin,
  Calendar,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import PullToRefreshIndicator from '@/components/PullToRefresh'
import {
  useParents,
  useDeleteParent,
  useUploadVideoToParent,
  useDeleteVideoFromParent,
} from '@/hooks/useParents'
import { useStudents } from '@/hooks/useStudents'
import { getStudentGroups } from '@/hooks/studentHelpers'
import { usePayments } from '@/hooks/usePayments'
import { exportParentsToExcel } from '@/utils/excelExport'
import { formatDate } from '@/utils/formatters'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { usePagination } from '@/hooks/usePagination'
import { Parent, Student } from '@/types'
import ParentModal from '@/components/ParentModal'
import StudentProfileModal from '@/components/StudentProfileModal'
import PaymentModal from '@/components/PaymentModal'
import Pagination from '@/components/Pagination'

export default function ParentsPage() {
  const { userData } = useAuth()
  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()
  const { parents, loading } = useParents({ limit: 50 })
  const { students } = useStudents()
  const { payments } = usePayments()
  const deleteParent = useDeleteParent()
  const uploadVideo = useUploadVideoToParent()
  const deleteVideo = useDeleteVideoFromParent()

  const [searchTerm, setSearchTerm] = useState('')
  const [filterGroup, setFilterGroup] = useState<string>('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingParent, setEditingParent] = useState<Parent | null>(null)
  const [viewingParent, setViewingParent] = useState<Parent | null>(null)
  const [uploadingVideoFor, setUploadingVideoFor] = useState<string | null>(null)

  // Student Profile Modal state
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null)
  const [isStudentProfileModalOpen, setIsStudentProfileModalOpen] = useState(false)

  // Payment Modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const [studentIdForPayment, setStudentIdForPayment] = useState<string | null>(null)

  // Pull-to-refresh
  const { isRefreshing, pullDistance, pullProgress, containerRef } = usePullToRefresh({
    onRefresh: async () => {
      await new Promise((resolve) => setTimeout(resolve, 500))
    },
    disabled: loading,
  })

  // Handle click on child name to open student profile
  const handleChildClick = (student: Student) => {
    setViewingStudent(student)
    setIsStudentProfileModalOpen(true)
  }

  const handleCloseStudentProfileModal = () => {
    setIsStudentProfileModalOpen(false)
    setViewingStudent(null)
  }

  // Handle payment from profile modal
  const handleAddPaymentFromProfile = () => {
    if (viewingStudent) {
      setStudentIdForPayment(viewingStudent.id)
      setIsStudentProfileModalOpen(false)
      setIsPaymentModalOpen(true)
    }
  }

  const handleClosePaymentModal = () => {
    setIsPaymentModalOpen(false)
    setStudentIdForPayment(null)
  }

  // Get payments for viewing parent's children
  const childrenPayments = useMemo(() => {
    if (!viewingParent || !payments) {
      return []
    }
    return payments
      .filter((p) => viewingParent.studentIds?.includes(p.studentId))
      .sort((a, b) => {
        const dateA = a.date instanceof Date ? a.date : a.date.toDate()
        const dateB = b.date instanceof Date ? b.date : b.date.toDate()
        return dateB.getTime() - dateA.getTime()
      })
      .slice(0, 10) // Show last 10 payments
  }, [viewingParent, payments])

  // Calculate total paid by parent's children
  const totalPaidByChildren = useMemo(() => {
    if (!viewingParent || !payments) {
      return 0
    }
    return payments
      .filter((p) => viewingParent.studentIds?.includes(p.studentId))
      .reduce((sum, p) => sum + p.amount, 0)
  }, [viewingParent, payments])

  // Get unique groups from students
  const uniqueGroups = Array.from(
    new Set(students?.flatMap((s) => getStudentGroups(s)).filter(Boolean))
  ).sort()

  // Filter parents
  const filteredParents = parents?.filter((parent) => {
    const term = searchTerm?.toLowerCase()
    const matchesSearch =
      parent?.name.toLowerCase().includes(term) ||
      parent?.phone?.toLowerCase().includes(term) ||
      parent?.phone2?.toLowerCase().includes(term) ||
      parent?.email?.toLowerCase().includes(term)

    // Group filter - check if parent has children in selected group
    let matchesGroup = true
    if (filterGroup !== 'all') {
      const parentChildren = students?.filter((s) => parent.studentIds?.includes(s.id))
      matchesGroup = parentChildren?.some((child) => child.group === filterGroup)
    }

    return matchesSearch && matchesGroup
  })

  // Pagination
  const {
    paginatedItems: paginatedParents,
    currentPage,
    totalPages,
    goToPage,
    itemsPerPage,
    totalItems,
  } = usePagination(filteredParents, 20)

  // 🔒 SECURITY: Only teachers and admins can view all parents (GDPR protection)
  // Moved after all hooks to comply with Rules of Hooks
  if (userData?.role === 'parent') {
    return <Navigate to="/" replace />
  }

  // Stats
  const parentsWithMultipleChildren = parents?.filter((p) => p?.studentIds.length > 1).length
  const totalStudentLinks = parents?.reduce((sum, p) => sum + p?.studentIds.length, 0)

  // Get student names for a parent
  const getStudentNames = (parent: Parent) => {
    return parent?.studentIds
      .map((studentId) => {
        const student = students?.find((s) => s.id === studentId)
        return student?.name || 'Неизвестен'
      })
      .join(', ')
  }

  const handleEdit = (parent: Parent) => {
    setEditingParent(parent)
    setIsModalOpen(true)
  }

  const handleDelete = async (parentId: string, parentName: string) => {
    if (window.confirm(`Сигурни ли сте, че искате да изтриете ${parentName}?`)) {
      await deleteParent?.mutateAsync(parentId)
    }
  }

  const handleViewDetails = (parent: Parent) => {
    setViewingParent(parent)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingParent(null)
  }

  const handleCloseDetailsModal = () => {
    setViewingParent(null)
  }

  const handleVideoUpload = async (parentId: string, file: File) => {
    try {
      await uploadVideo?.mutateAsync({ parentId, videoFile: file })
    } catch (error) {
      console.error('Error uploading video:', error)
    }
  }

  const handleVideoDelete = async (parentId: string, videoUrl: string) => {
    if (window.confirm('Сигурни ли сте, че искате да изтриете това видео?')) {
      try {
        await deleteVideo?.mutateAsync({ parentId, videoUrl })
      } catch (error) {
        console.error('Error deleting video:', error)
      }
    }
  }

  const handleVideoFileSelect = (e: React.ChangeEvent<HTMLInputElement>, parentId: string) => {
    const file = e?.target?.files?.[0]
    if (file) {
      void handleVideoUpload(parentId, file)
    }
    setUploadingVideoFor(null)
  }

  if (loading) {
    return (
      <div className="min-h-screen p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-500">Зареждане на родители...</p>
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="min-h-screen p-4 md:p-6 relative">
      {/* Pull-to-refresh indicator */}
      <PullToRefreshIndicator
        progress={pullProgress}
        isRefreshing={isRefreshing}
        pullDistance={pullDistance}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Родители</h1>
          <p className="text-gray-500 mt-1">Управление на родители и техните контакти</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => exportParentsToExcel(parents)}
            className="bg-cream-100 hover:bg-cream-200 text-gray-900 px-4 py-2.5 rounded-xl font-medium transition flex items-center gap-2"
            disabled={parents.length === 0}
          >
            <FileDown className="w-5 h-5" />
            Експорт
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-gradient-to-r from-amber-400 to-orange-500 text-gray-900 px-5 py-2.5 rounded-xl font-semibold hover:shadow-lg hover:shadow-amber-500/25 transition flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Добави
          </button>
        </div>
      </div>

      {/* Stats Grid - Bento Style */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* Total Parents - Blue */}
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-5 shadow-lg shadow-blue-500/20">
          <div className="flex items-center justify-between mb-3">
            <span className="text-blue-100 text-sm font-medium">Общо родители</span>
            <UsersIcon className="w-5 h-5 text-blue-200" />
          </div>
          <p className="text-gray-900 text-2xl md:text-3xl font-bold">{parents?.length}</p>
        </div>

        {/* Multiple Children - Purple */}
        <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl p-5 shadow-lg shadow-purple-500/20">
          <div className="flex items-center justify-between mb-3">
            <span className="text-purple-100 text-sm font-medium">С няколко деца</span>
            <Heart className="w-5 h-5 text-purple-200" />
          </div>
          <p className="text-gray-900 text-2xl md:text-3xl font-bold">
            {parentsWithMultipleChildren}
          </p>
        </div>

        {/* Student Links - Amber */}
        <div className="bg-gradient-to-br from-amber-400 to-yellow-500 rounded-2xl p-5 shadow-lg shadow-amber-500/20">
          <div className="flex items-center justify-between mb-3">
            <span className="text-amber-900 text-sm font-medium">Връзки с ученици</span>
            <Link2 className="w-5 h-5 text-amber-700" />
          </div>
          <p className="text-amber-900 text-2xl md:text-3xl font-bold">{totalStudentLinks}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-cream-400 rounded-2xl p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-5 h-5" />
            <input
              type="text"
              placeholder="Търсене по име, телефон или имейл..."
              className="w-full bg-cream-100/50 border border-cream-400 rounded-xl pl-10 pr-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-amber-400 transition"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e?.target.value)}
            />
          </div>

          {/* Group filter */}
          <select
            className="bg-cream-100/50 border border-cream-400 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:border-amber-400 transition md:w-48"
            value={filterGroup}
            onChange={(e) => setFilterGroup(e?.target.value)}
          >
            <option value="all">Всички групи</option>
            {uniqueGroups?.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>

          {/* Clear All Filters Button */}
          {(searchTerm || filterGroup !== 'all') && (
            <button
              onClick={() => {
                setSearchTerm('')
                setFilterGroup('all')
              }}
              className="px-4 py-2 bg-cream-100 hover:bg-cream-200 text-gray-600 rounded-xl text-sm font-medium transition flex items-center gap-2"
            >
              <X className="w-4 h-4" />
              Изчисти
            </button>
          )}
        </div>
      </div>

      {/* Parents Bento Grid */}
      {filteredParents.length === 0 ? (
        <div className="bg-white border border-gray-100 rounded-2xl text-center py-16">
          <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <UsersIcon className="w-10 h-10 text-gray-300" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Няма намерени родители</h3>
          <p className="text-gray-500 mb-6 max-w-md mx-auto">
            {searchTerm
              ? 'Опитайте с друг критерий за търсене'
              : 'Започнете като добавите първия родител'}
          </p>
          {!searchTerm && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-gradient-to-r from-amber-400 to-orange-500 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-lg hover:shadow-amber-500/25 transition inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Добави първи родител
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Parents Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            {paginatedParents?.map((parent) => {
              const parentChildren =
                parent?.studentIds
                  ?.map((id) => students?.find((s) => s.id === id))
                  .filter(Boolean) || []

              return (
                <div
                  key={parent?.id}
                  className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-amber-200 transition-all duration-300 overflow-hidden group"
                >
                  {/* Card Header with gradient */}
                  <div className="bg-gradient-to-r from-amber-400 to-orange-500 p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center text-white font-bold text-lg">
                          {parent?.name?.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="font-bold text-white text-lg">{parent?.name}</h3>
                          {parent?.relationship && (
                            <span className="text-white/80 text-sm">{parent?.relationship}</span>
                          )}
                        </div>
                      </div>
                      {/* Quick action buttons */}
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleViewDetails(parent)}
                          className="p-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
                          title="Преглед"
                        >
                          <Eye className="w-4 h-4 text-white" />
                        </button>
                        <button
                          onClick={() => handleEdit(parent)}
                          className="p-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
                          title="Редактиране"
                        >
                          <Edit className="w-4 h-4 text-white" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 space-y-4">
                    {/* Contact Info */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                        <Phone className="w-4 h-4 text-blue-500" />
                        <a
                          href={`tel:${parent?.phone}`}
                          className="text-gray-900 font-medium hover:text-blue-600 transition"
                        >
                          {parent?.phone}
                        </a>
                      </div>
                      {parent?.email && (
                        <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                          <Mail className="w-4 h-4 text-purple-500" />
                          <a
                            href={`mailto:${parent?.email}`}
                            className="text-gray-600 text-sm hover:text-purple-600 transition truncate"
                          >
                            {parent?.email}
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Children Section */}
                    <div>
                      <p className="text-xs text-gray-400 uppercase tracking-wider mb-2 font-medium">
                        Деца ({parentChildren.length})
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {parentChildren.length > 0 ? (
                          parentChildren.map((student) => (
                            <button
                              key={student?.id}
                              onClick={() => student && handleChildClick(student)}
                              className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-amber-50 to-orange-50 hover:from-amber-100 hover:to-orange-100 rounded-xl transition-all group/child"
                            >
                              <div className="w-6 h-6 bg-gradient-to-br from-amber-400 to-orange-500 rounded-lg flex items-center justify-center text-white text-xs font-bold">
                                {student?.name?.charAt(0)}
                              </div>
                              <span className="text-gray-900 text-sm font-medium group-hover/child:text-amber-600 transition">
                                {student?.name}
                              </span>
                            </button>
                          ))
                        ) : (
                          <span className="text-gray-400 text-sm italic">Няма добавени деца</span>
                        )}
                      </div>
                    </div>

                    {/* Footer with meta info */}
                    <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                      <div className="flex items-center gap-3">
                        {parent?.videoUrls && parent?.videoUrls.length > 0 && (
                          <span className="flex items-center gap-1 text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-lg">
                            <Video className="w-3 h-3" />
                            {parent?.videoUrls.length}
                          </span>
                        )}
                        {parent?.companyName && (
                          <span className="flex items-center gap-1 text-xs text-purple-600 bg-purple-50 px-2 py-1 rounded-lg">
                            <Building2 className="w-3 h-3" />
                            Фирма
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => handleDelete(parent?.id, parent?.name)}
                        className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                        title="Изтриване"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Pagination */}
          <div className="bg-white border border-gray-100 rounded-2xl p-4">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={goToPage}
              itemsPerPage={itemsPerPage}
              totalItems={totalItems}
            />
          </div>
        </>
      )}

      {/* Parent Modal */}
      {isModalOpen && <ParentModal parent={editingParent} onClose={handleCloseModal} />}

      {/* Parent Details Modal with Bento Grid UI */}
      {viewingParent && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          role="presentation"
        >
          <div className="bg-gray-50 rounded-2xl max-w-5xl w-full max-h-[90dvh] overflow-y-auto shadow-2xl">
            {/* Header with gradient */}
            <div className="bg-gradient-to-r from-amber-500 to-orange-500 p-6 flex items-center justify-between sticky top-0 z-10 rounded-t-2xl">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                  <Heart className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-white">{viewingParent?.name}</h2>
                  <p className="text-white/80">{viewingParent?.relationship || 'Родител'}</p>
                </div>
              </div>
              <button
                onClick={handleCloseDetailsModal}
                className="p-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
              >
                <X className="w-6 h-6 text-white" />
              </button>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-6 -mt-4">
              <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-4 shadow-lg shadow-blue-500/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-blue-100 text-xs font-medium uppercase tracking-wider">
                    Деца
                  </span>
                  <UsersIcon className="w-4 h-4 text-blue-200" />
                </div>
                <p className="text-white text-2xl font-bold">
                  {viewingParent?.studentIds?.length || 0}
                </p>
              </div>
              <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-2xl p-4 shadow-lg shadow-emerald-500/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-emerald-100 text-xs font-medium uppercase tracking-wider">
                    Платено
                  </span>
                  <CreditCard className="w-4 h-4 text-emerald-200" />
                </div>
                <p className="text-white text-2xl font-bold">
                  {formatCurrency(totalPaidByChildren)}
                </p>
              </div>
              <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl p-4 shadow-lg shadow-purple-500/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-purple-100 text-xs font-medium uppercase tracking-wider">
                    Плащания
                  </span>
                  <Calendar className="w-4 h-4 text-purple-200" />
                </div>
                <p className="text-white text-2xl font-bold">{childrenPayments.length}</p>
              </div>
              <div className="bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl p-4 shadow-lg shadow-amber-500/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-amber-900/80 text-xs font-medium uppercase tracking-wider">
                    Видеа
                  </span>
                  <Video className="w-4 h-4 text-amber-800" />
                </div>
                <p className="text-amber-900 text-2xl font-bold">
                  {viewingParent?.videoUrls?.length || 0}
                </p>
              </div>
            </div>

            {/* Bento Grid Content */}
            <div className="p-6 pt-0 grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Contact Info */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Phone className="w-4 h-4 text-blue-600" />
                  </div>
                  <h3 className="font-bold text-gray-900">Контакти</h3>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                    <Phone className="w-4 h-4 text-gray-400" />
                    <span className="font-medium text-gray-900">{viewingParent?.phone}</span>
                  </div>
                  {viewingParent?.phone2 && (
                    <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                      <Phone className="w-4 h-4 text-gray-400" />
                      <span className="font-medium text-gray-900">{viewingParent?.phone2}</span>
                    </div>
                  )}
                  {viewingParent?.email && (
                    <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                      <Mail className="w-4 h-4 text-gray-400" />
                      <span className="font-medium text-gray-900">{viewingParent?.email}</span>
                    </div>
                  )}
                  {viewingParent?.address && (
                    <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                      <MapPin className="w-4 h-4 text-gray-400" />
                      <span className="font-medium text-gray-900">{viewingParent?.address}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Company Info */}
              {viewingParent?.companyName ? (
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                      <Building2 className="w-4 h-4 text-purple-600" />
                    </div>
                    <h3 className="font-bold text-gray-900">Фирма</h3>
                  </div>
                  <div className="space-y-3">
                    <div className="p-2 bg-gray-50 rounded-xl">
                      <p className="text-xs text-gray-500 uppercase tracking-wider">Име</p>
                      <p className="font-medium text-gray-900">{viewingParent?.companyName}</p>
                    </div>
                    {viewingParent?.companyVAT && (
                      <div className="p-2 bg-gray-50 rounded-xl">
                        <p className="text-xs text-gray-500 uppercase tracking-wider">
                          ЕИК/БУЛСТАТ
                        </p>
                        <p className="font-medium text-gray-900">{viewingParent?.companyVAT}</p>
                      </div>
                    )}
                    {viewingParent?.companyAddress && (
                      <div className="p-2 bg-gray-50 rounded-xl">
                        <p className="text-xs text-gray-500 uppercase tracking-wider">Адрес</p>
                        <p className="font-medium text-gray-900">{viewingParent?.companyAddress}</p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Children - takes full width if no company */
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                      <UsersIcon className="w-4 h-4 text-amber-600" />
                    </div>
                    <h3 className="font-bold text-gray-900">
                      Деца ({viewingParent?.studentIds?.length})
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {viewingParent?.studentIds?.map((studentId) => {
                      const student = students?.find((s) => s.id === studentId)
                      return (
                        <div
                          key={studentId}
                          className="flex items-center gap-3 p-3 bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl hover:from-amber-100 hover:to-orange-100 cursor-pointer transition-all group"
                          onClick={() => student && handleChildClick(student)}
                        >
                          <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center text-white font-bold shadow-md">
                            {student?.name?.charAt(0) || '?'}
                          </div>
                          <div className="flex-1">
                            <p className="font-semibold text-gray-900 group-hover:text-amber-600 transition">
                              {student?.name || 'Неизвестен'}
                            </p>
                            {student && <p className="text-sm text-gray-500">{student?.group}</p>}
                          </div>
                        </div>
                      )
                    })}
                    {viewingParent?.studentIds?.length === 0 && (
                      <p className="text-gray-400 text-center py-4">Няма добавени ученици</p>
                    )}
                  </div>
                </div>
              )}

              {/* Children - if company exists */}
              {viewingParent?.companyName && (
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                      <UsersIcon className="w-4 h-4 text-amber-600" />
                    </div>
                    <h3 className="font-bold text-gray-900">
                      Деца ({viewingParent?.studentIds?.length})
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {viewingParent?.studentIds?.map((studentId) => {
                      const student = students?.find((s) => s.id === studentId)
                      return (
                        <div
                          key={studentId}
                          className="flex items-center gap-3 p-3 bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl hover:from-amber-100 hover:to-orange-100 cursor-pointer transition-all group"
                          onClick={() => student && handleChildClick(student)}
                        >
                          <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center text-white font-bold shadow-md">
                            {student?.name?.charAt(0) || '?'}
                          </div>
                          <div className="flex-1">
                            <p className="font-semibold text-gray-900 group-hover:text-amber-600 transition">
                              {student?.name || 'Неизвестен'}
                            </p>
                            {student && <p className="text-sm text-gray-500">{student?.group}</p>}
                          </div>
                        </div>
                      )
                    })}
                    {viewingParent?.studentIds?.length === 0 && (
                      <p className="text-gray-400 text-center py-4">Няма добавени ученици</p>
                    )}
                  </div>
                </div>
              )}

              {/* Payments Section - NEW! */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                    <CreditCard className="w-4 h-4 text-emerald-600" />
                  </div>
                  <h3 className="font-bold text-gray-900">Последни плащания</h3>
                </div>
                <div className="space-y-2 max-h-[250px] overflow-y-auto">
                  {childrenPayments.length > 0 ? (
                    childrenPayments.map((payment) => {
                      const paymentDate =
                        payment.date instanceof Date ? payment.date : payment.date.toDate()
                      return (
                        <div
                          key={payment.id}
                          className="flex items-center justify-between p-3 bg-gradient-to-r from-emerald-50 to-green-50 rounded-xl"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center">
                              <CreditCard className="w-5 h-5 text-emerald-600" />
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">{payment.studentName}</p>
                              <p className="text-xs text-gray-500">
                                {formatDate(paymentDate)} • {payment.method}
                              </p>
                            </div>
                          </div>
                          <p className="font-bold text-emerald-600">
                            {formatCurrency(payment.amount)}
                          </p>
                        </div>
                      )
                    })
                  ) : (
                    <div className="text-center py-8">
                      <CreditCard className="w-12 h-12 text-gray-200 mx-auto mb-2" />
                      <p className="text-gray-400">Няма плащания</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Videos - Full width */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 md:col-span-2">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-rose-100 rounded-lg flex items-center justify-center">
                      <Video className="w-4 h-4 text-rose-600" />
                    </div>
                    <h3 className="font-bold text-gray-900">
                      Видео клипове ({viewingParent?.videoUrls?.length || 0})
                    </h3>
                  </div>
                  <label className="bg-gradient-to-r from-amber-400 to-orange-500 text-white px-4 py-2 rounded-xl font-medium cursor-pointer hover:shadow-lg hover:shadow-amber-500/25 transition flex items-center gap-2 text-sm">
                    <Upload className="w-4 h-4" />
                    Качи
                    <input
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={(e) => handleVideoFileSelect(e, viewingParent?.id)}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {viewingParent?.videoUrls && viewingParent?.videoUrls.length > 0 ? (
                    viewingParent?.videoUrls.map((videoUrl, index) => (
                      <div
                        key={index}
                        className="relative group rounded-xl overflow-hidden shadow-sm"
                      >
                        <video
                          src={videoUrl}
                          controls
                          className="w-full aspect-video object-cover"
                        />
                        <button
                          onClick={() => handleVideoDelete(viewingParent?.id, videoUrl)}
                          className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="col-span-full text-center py-8">
                      <Video className="w-12 h-12 text-gray-200 mx-auto mb-2" />
                      <p className="text-gray-400">Няма качени видео клипове</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Notes */}
              {viewingParent?.notes && (
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 md:col-span-2">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                      <FileDown className="w-4 h-4 text-gray-600" />
                    </div>
                    <h3 className="font-bold text-gray-900">Бележки</h3>
                  </div>
                  <p className="text-gray-600 bg-gray-50 p-4 rounded-xl">{viewingParent?.notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Student Profile Modal - for viewing child details */}
      {isStudentProfileModalOpen && viewingStudent && (
        <StudentProfileModal
          student={viewingStudent}
          onClose={handleCloseStudentProfileModal}
          onPay={handleAddPaymentFromProfile}
        />
      )}

      {/* Payment Modal - allows paying directly */}
      {isPaymentModalOpen && studentIdForPayment && (
        <PaymentModal
          onClose={handleClosePaymentModal}
          preselectedStudentId={studentIdForPayment}
        />
      )}
    </div>
  )
}
