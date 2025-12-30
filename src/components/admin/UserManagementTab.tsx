import { useState } from 'react'
import {
  Search,
  Plus,
  Edit,
  Trash2,
  Key,
  UserCog,
  CheckCircle,
  XCircle,
  Eye,
} from 'lucide-react'
import {
  useUsers,
  useCreateUser,
  useUpdateUser,
  useDeleteUser,
  useResetPassword,
  useChangeRole,
  useToggleUserActive,
  useImpersonateUser,
} from '@/hooks/useUsers'
import { useAuth } from '@/hooks/useAuth'
import { User, UserRole } from '@/types'
import { formatDate } from '@/utils/formatters'
import { getRoleDisplayName, getRoleBadgeColor } from '@/utils/permissions'
import { usePagination } from '@/hooks/usePagination'
import Pagination from '@/components/Pagination'

export default function UserManagementTab() {
  const { userData, isAdmin } = useAuth()
  const { users, loading, error } = useUsers()
  const createUser = useCreateUser()
  const updateUser = useUpdateUser()
  const deleteUser = useDeleteUser()
  const resetPassword = useResetPassword()
  const changeRole = useChangeRole()
  const toggleActive = useToggleUserActive()
  const impersonate = useImpersonateUser()

  const [searchTerm, setSearchTerm] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)

  // Filter users
  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesRole = roleFilter === 'all' || user.role === roleFilter

    return matchesSearch && matchesRole
  })

  // Pagination
  const {
    paginatedItems: paginatedUsers,
    currentPage,
    totalPages,
    goToPage,
    itemsPerPage,
    totalItems,
  } = usePagination(filteredUsers, 10)

  // Stats
  const adminCount = users.filter((u) => u.role === 'admin').length
  const teacherCount = users.filter((u) => u.role === 'teacher').length
  const parentCount = users.filter((u) => u.role === 'parent').length

  const handleCreateUser = async (data: {
    email: string
    password: string
    name: string
    role: UserRole
    phone?: string
  }) => {
    await createUser.mutateAsync(data)
    setIsCreateModalOpen(false)
  }

  const handleUpdateUser = async (userId: string, data: Partial<User>) => {
    await updateUser.mutateAsync({ userId, data })
    setEditingUser(null)
  }

  const handleDeleteUser = async (userId: string, userName: string) => {
    if (window.confirm(`Сигурни ли сте, че искате да изтриете ${userName}?`)) {
      await deleteUser.mutateAsync(userId)
    }
  }

  const handleResetPassword = async (email: string, userName: string) => {
    if (
      window.confirm(
        `Изпрати имейл за reset на парола на ${userName} (${email})?`
      )
    ) {
      await resetPassword.mutateAsync(email)
    }
  }

  const handleChangeRole = async (userId: string, newRole: UserRole, userName: string) => {
    if (newRole === 'admin') {
      if (
        !window.confirm(
          `ВНИМАНИЕ: Давате администраторски права на ${userName}. Сигурни ли сте?`
        )
      ) {
        return
      }
    }

    await changeRole.mutateAsync({ userId, newRole })
  }

  const handleToggleActive = async (userId: string, currentStatus: boolean) => {
    await toggleActive.mutateAsync({ userId, isActive: !currentStatus })
  }

  const handleImpersonate = async (userId: string, userName: string) => {
    if (
      window.confirm(
        `Влезте в системата като ${userName}? Ще видите това, което вижда този потребител.`
      )
    ) {
      await impersonate.mutateAsync(userId)
    }
  }

  // Security check
  if (!isAdmin) {
    return (
      <div className="p-6">
        <div className="alert alert-error">
          <XCircle className="w-5 h-5" />
          <span>Само администратори имат достъп до User Management</span>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане на потребители...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="alert alert-error">
          <XCircle className="w-5 h-5" />
          <span>Грешка при зареждане: {error.message}</span>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">User Management</h2>
          <p className="text-gray-600 mt-1">Управление на потребители и роли</p>
        </div>
        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="btn btn-primary"
        >
          <Plus className="w-5 h-5" />
          Добави потребител
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="card">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-purple-100 rounded-xl">
              <UserCog className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Общо потребители</p>
              <p className="text-xl font-bold text-gray-900">{users.length}</p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-red-100 rounded-xl">
              <UserCog className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Администратори</p>
              <p className="text-xl font-bold text-gray-900">{adminCount}</p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-100 rounded-xl">
              <UserCog className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Учители</p>
              <p className="text-xl font-bold text-gray-900">{teacherCount}</p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-green-100 rounded-xl">
              <UserCog className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Родители</p>
              <p className="text-xl font-bold text-gray-900">{parentCount}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Търсене по име или имейл..."
              className="input pl-10 w-full"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Role filter */}
          <div className="flex gap-2">
            <button
              onClick={() => setRoleFilter('all')}
              className={`btn ${roleFilter === 'all' ? 'btn-primary' : 'btn-ghost'}`}
            >
              Всички ({users.length})
            </button>
            <button
              onClick={() => setRoleFilter('admin')}
              className={`btn ${roleFilter === 'admin' ? 'btn-primary' : 'btn-ghost'}`}
            >
              Админи ({adminCount})
            </button>
            <button
              onClick={() => setRoleFilter('teacher')}
              className={`btn ${roleFilter === 'teacher' ? 'btn-primary' : 'btn-ghost'}`}
            >
              Учители ({teacherCount})
            </button>
            <button
              onClick={() => setRoleFilter('parent')}
              className={`btn ${roleFilter === 'parent' ? 'btn-primary' : 'btn-ghost'}`}
            >
              Родители ({parentCount})
            </button>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="card overflow-hidden">
        {filteredUsers.length === 0 ? (
          <div className="text-center py-12">
            <UserCog className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Няма намерени потребители
            </h3>
            <p className="text-gray-600">Опитайте с друг критерий за търсене</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Име</th>
                    <th>Имейл</th>
                    <th>Телефон</th>
                    <th>Роля</th>
                    <th>Статус</th>
                    <th>Последно влизане</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedUsers.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gradient-to-br from-primary to-accent rounded-full flex items-center justify-center text-white font-bold">
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{user.name}</p>
                            {user.id === userData?.id && (
                              <span className="text-xs text-purple-600 font-medium">
                                (Вие)
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="text-sm text-gray-600">{user.email}</td>
                      <td className="text-sm text-gray-600">{user.phone || '-'}</td>
                      <td>
                        <select
                          value={user.role}
                          onChange={(e) =>
                            handleChangeRole(
                              user.id,
                              e.target.value as UserRole,
                              user.name
                            )
                          }
                          disabled={user.id === userData?.id}
                          className={`select select-sm ${getRoleBadgeColor(user.role)}`}
                        >
                          <option value="admin">Администратор</option>
                          <option value="teacher">Учител</option>
                          <option value="parent">Родител</option>
                        </select>
                      </td>
                      <td>
                        <button
                          onClick={() =>
                            handleToggleActive(user.id, user.isActive ?? true)
                          }
                          className={`badge ${
                            user.isActive !== false
                              ? 'badge-success'
                              : 'badge-error'
                          } cursor-pointer hover:opacity-80`}
                          disabled={user.id === userData?.id}
                        >
                          {user.isActive !== false ? (
                            <>
                              <CheckCircle className="w-3 h-3 mr-1" />
                              Активен
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3 h-3 mr-1" />
                              Неактивен
                            </>
                          )}
                        </button>
                      </td>
                      <td className="text-sm text-gray-600">
                        {user.lastLogin ? formatDate(user.lastLogin) : 'Никога'}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleResetPassword(user.email, user.name)}
                            className="p-2 hover:bg-orange-50 rounded-lg transition-colors"
                            title="Reset Password"
                          >
                            <Key className="w-4 h-4 text-orange-600" />
                          </button>
                          <button
                            onClick={() => setEditingUser(user)}
                            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                            title="Редактиране"
                          >
                            <Edit className="w-4 h-4 text-gray-600" />
                          </button>
                          {user.id !== userData?.id && (
                            <>
                              <button
                                onClick={() => handleImpersonate(user.id, user.name)}
                                className="p-2 hover:bg-purple-50 rounded-lg transition-colors"
                                title="Влез като този потребител"
                              >
                                <Eye className="w-4 h-4 text-purple-600" />
                              </button>
                              <button
                                onClick={() => handleDeleteUser(user.id, user.name)}
                                className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                                title="Изтриване"
                              >
                                <Trash2 className="w-4 h-4 text-red-600" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={goToPage}
              itemsPerPage={itemsPerPage}
              totalItems={totalItems}
            />
          </>
        )}
      </div>

      {/* Create User Modal */}
      {isCreateModalOpen && (
        <CreateUserModal
          onClose={() => setIsCreateModalOpen(false)}
          onSubmit={handleCreateUser}
          isLoading={createUser.isPending}
        />
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <EditUserModal
          user={editingUser}
          onClose={() => setEditingUser(null)}
          onSubmit={(data) => handleUpdateUser(editingUser.id, data)}
          isLoading={updateUser.isPending}
        />
      )}
    </div>
  )
}

// Create User Modal Component
function CreateUserModal({
  onClose,
  onSubmit,
  isLoading,
}: {
  onClose: () => void
  onSubmit: (data: {
    email: string
    password: string
    name: string
    role: UserRole
    phone?: string
  }) => void
  isLoading: boolean
}) {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: '',
    role: 'teacher' as UserRole,
    phone: '',
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(formData)
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" role="presentation">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full">
        <div className="p-6 border-b">
          <h3 className="text-xl font-bold text-gray-900">Добави потребител</h3>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="label">Име</label>
            <input
              type="text"
              className="input w-full"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="label">Имейл</label>
            <input
              type="email"
              className="input w-full"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="label">Парола</label>
            <input
              type="password"
              className="input w-full"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
              minLength={6}
            />
            <p className="text-xs text-gray-500 mt-1">Минимум 6 символа</p>
          </div>

          <div>
            <label className="label">Телефон (опционално)</label>
            <input
              type="tel"
              className="input w-full"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            />
          </div>

          <div>
            <label className="label">Роля</label>
            <select
              className="select w-full"
              value={formData.role}
              onChange={(e) =>
                setFormData({ ...formData, role: e.target.value as UserRole })
              }
            >
              <option value="teacher">Учител</option>
              <option value="parent">Родител</option>
              <option value="admin">Администратор</option>
            </select>
          </div>

          <div className="flex gap-3 pt-4">
            <button type="button" onClick={onClose} className="btn flex-1">
              Откажи
            </button>
            <button type="submit" className="btn btn-primary flex-1" disabled={isLoading}>
              {isLoading ? 'Създаване...' : 'Създай'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// Edit User Modal Component
function EditUserModal({
  user,
  onClose,
  onSubmit,
  isLoading,
}: {
  user: User
  onClose: () => void
  onSubmit: (data: Partial<User>) => void
  isLoading: boolean
}) {
  const [formData, setFormData] = useState({
    name: user.name,
    phone: user.phone || '',
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(formData)
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" role="presentation">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full">
        <div className="p-6 border-b">
          <h3 className="text-xl font-bold text-gray-900">Редактирай потребител</h3>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="label">Име</label>
            <input
              type="text"
              className="input w-full"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="label">Имейл (не може да се променя)</label>
            <input type="email" className="input w-full" value={user.email} disabled />
          </div>

          <div>
            <label className="label">Телефон</label>
            <input
              type="tel"
              className="input w-full"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button type="button" onClick={onClose} className="btn flex-1">
              Откажи
            </button>
            <button type="submit" className="btn btn-primary flex-1" disabled={isLoading}>
              {isLoading ? 'Запазване...' : 'Запази'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
