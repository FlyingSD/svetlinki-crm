/**
 * ManualEmailModal - Modal for sending manual emails
 *
 * @description Allows admins to:
 * - Select recipients (users, groups, roles, or manual emails)
 * - Choose a notification template or write custom text
 * - Preview before sending
 */

import { useState, useMemo } from 'react'
import {
  Mail,
  X,
  Send,
  Search,
  Users,
  User,
  FileText,
  Eye,
  Loader2,
  Check,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Plus,
} from 'lucide-react'
import { useUsers } from '@/hooks/useUsers'
import { useGroups } from '@/hooks/useGroups'
import { useStudents } from '@/hooks/useStudents'
import { useTemplates } from '@/hooks/useTemplates'
import { httpsCallable } from 'firebase/functions'
import { functions } from '@/lib/firebase'
import toast from 'react-hot-toast'

interface ManualEmailModalProps {
  isOpen: boolean
  onClose: () => void
}

type RecipientType = 'users' | 'group' | 'role' | 'manual'

// Sample variables for preview
const SAMPLE_VARIABLES: Record<string, string> = {
  studentName: 'Иван Иванов',
  groupName: 'Група A',
  time: '14:00',
  amount: '80 лв',
  dueDate: '15.01.2026',
  teacherName: 'г-жа Петрова',
  schoolName: 'Светлинки',
}

export default function ManualEmailModal({ isOpen, onClose }: ManualEmailModalProps) {
  const { users } = useUsers()
  const { groups } = useGroups()
  const { students } = useStudents()
  const { templates, getNotificationTemplatesArray, previewTemplate } = useTemplates()

  // Form state
  const [recipientType, setRecipientType] = useState<RecipientType>('users')
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([])
  const [selectedGroupId, setSelectedGroupId] = useState<string>('')
  const [selectedRole, setSelectedRole] = useState<'parent' | 'teacher' | 'all'>('parent')
  const [manualEmails, setManualEmails] = useState<string[]>([])
  const [newManualEmail, setNewManualEmail] = useState('')

  const [useTemplate, setUseTemplate] = useState(true)
  const [selectedTemplateKey, setSelectedTemplateKey] = useState<string>('')
  const [customSubject, setCustomSubject] = useState('')
  const [customBody, setCustomBody] = useState('')

  const [showPreview, setShowPreview] = useState(false)
  const [sending, setSending] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [showUserDropdown, setShowUserDropdown] = useState(false)

  // Get templates array with email enabled
  const emailTemplates = useMemo(() => {
    return getNotificationTemplatesArray().filter((t) => t.channels.email)
  }, [templates.notificationTemplates])

  // Filter users for selection
  const filteredUsers = useMemo(() => {
    if (!users || !searchQuery) {
      return []
    }
    return users
      .filter(
        (u) =>
          u.email &&
          (u.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            u.email?.toLowerCase().includes(searchQuery.toLowerCase()))
      )
      .slice(0, 10)
  }, [users, searchQuery])

  // Get selected users
  const selectedUsers = useMemo(() => {
    if (!users) {
      return []
    }
    return users.filter((u) => selectedUserIds.includes(u.id))
  }, [users, selectedUserIds])

  // Get recipient count
  const recipientCount = useMemo(() => {
    switch (recipientType) {
      case 'users':
        return selectedUserIds.length
      case 'group': {
        if (!selectedGroupId || !students || !users) {
          return 0
        }
        // Get student IDs who belong to this group
        const studentIdsInGroup = students
          .filter((s) => s.groups?.includes(selectedGroupId) && !s.isDeleted)
          .map((s) => s.id)
        if (studentIdsInGroup.length === 0) {
          return 0
        }
        // Count parents of students in group
        return users.filter(
          (u) =>
            u.role === 'parent' &&
            u.email &&
            u.studentIds?.some((sid) => studentIdsInGroup.includes(sid))
        ).length
      }
      case 'role':
        if (!users) {
          return 0
        }
        if (selectedRole === 'all') {
          return users.filter((u) => u.email && (u.role === 'parent' || u.role === 'teacher'))
            .length
        }
        return users.filter((u) => u.email && u.role === selectedRole).length
      case 'manual':
        return manualEmails.length
      default:
        return 0
    }
  }, [recipientType, selectedUserIds, selectedGroupId, selectedRole, manualEmails, students, users])

  // Get selected template
  const selectedTemplate = useMemo(() => {
    if (!selectedTemplateKey) {
      return null
    }
    return templates.notificationTemplates[selectedTemplateKey]
  }, [templates.notificationTemplates, selectedTemplateKey])

  // Preview content
  const previewContent = useMemo(() => {
    if (useTemplate && selectedTemplate) {
      const subject = selectedTemplate.emailSubject || selectedTemplate.title
      return {
        subject: previewTemplate(subject, SAMPLE_VARIABLES),
        body: previewTemplate(selectedTemplate.body, SAMPLE_VARIABLES),
      }
    } else {
      return {
        subject: previewTemplate(customSubject, SAMPLE_VARIABLES),
        body: previewTemplate(customBody, SAMPLE_VARIABLES),
      }
    }
  }, [useTemplate, selectedTemplate, customSubject, customBody, previewTemplate])

  const handleAddUser = (userId: string) => {
    if (!selectedUserIds.includes(userId)) {
      setSelectedUserIds([...selectedUserIds, userId])
    }
    setSearchQuery('')
    setShowUserDropdown(false)
  }

  const handleRemoveUser = (userId: string) => {
    setSelectedUserIds(selectedUserIds.filter((id) => id !== userId))
  }

  const handleAddManualEmail = () => {
    const email = newManualEmail.trim().toLowerCase()
    if (!email) {
      return
    }

    // Simple email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      toast.error('Невалиден имейл адрес')
      return
    }

    if (!manualEmails.includes(email)) {
      setManualEmails([...manualEmails, email])
    }
    setNewManualEmail('')
  }

  const handleRemoveManualEmail = (email: string) => {
    setManualEmails(manualEmails.filter((e) => e !== email))
  }

  const handleSend = async () => {
    if (recipientCount === 0) {
      toast.error('Моля, изберете поне един получател')
      return
    }

    const subject = useTemplate
      ? selectedTemplate?.emailSubject || selectedTemplate?.title || ''
      : customSubject

    const body = useTemplate ? selectedTemplate?.body || '' : customBody

    if (!subject || !body) {
      toast.error('Моля, попълнете тема и съдържание')
      return
    }

    setSending(true)
    try {
      const sendManualEmail = httpsCallable(functions, 'sendManualEmail')
      await sendManualEmail({
        recipientType,
        recipients: {
          userIds: recipientType === 'users' ? selectedUserIds : undefined,
          groupId: recipientType === 'group' ? selectedGroupId : undefined,
          role: recipientType === 'role' ? selectedRole : undefined,
          emails: recipientType === 'manual' ? manualEmails : undefined,
        },
        email: {
          subject,
          body,
          templateKey: useTemplate ? selectedTemplateKey : undefined,
        },
      })

      toast.success(`Имейлите бяха изпратени успешно до ${recipientCount} получателя`)
      onClose()
    } catch (error: any) {
      console.error('Error sending manual email:', error)
      toast.error('Грешка при изпращане на имейли. Моля, опитайте отново.')
    } finally {
      setSending(false)
    }
  }

  if (!isOpen) {
    return null
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-500 to-indigo-500 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Mail className="w-6 h-6 text-white" />
            <h2 className="text-xl font-bold text-white">Изпращане на имейл</h2>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Recipients Section */}
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-gray-600" />
              Получатели
            </h3>

            {/* Recipient type selector */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {[
                { id: 'users', label: 'Конкретни потребители', icon: User },
                { id: 'group', label: 'Родители на група', icon: Users },
                { id: 'role', label: 'По роля', icon: Users },
                { id: 'manual', label: 'Ръчно въведени', icon: Mail },
              ].map((type) => {
                const Icon = type.icon
                return (
                  <button
                    key={type.id}
                    onClick={() => setRecipientType(type.id as RecipientType)}
                    className={`p-3 rounded-lg border-2 text-left transition-all ${
                      recipientType === type.id
                        ? 'border-primary bg-primary-light'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 mb-1 ${recipientType === type.id ? 'text-primary' : 'text-gray-500'}`}
                    />
                    <p
                      className={`text-sm font-medium ${recipientType === type.id ? 'text-primary' : 'text-gray-700'}`}
                    >
                      {type.label}
                    </p>
                  </button>
                )
              })}
            </div>

            {/* Recipient type specific controls */}
            {recipientType === 'users' && (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    className="input pl-9"
                    placeholder="Търсене на потребител..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value)
                      setShowUserDropdown(true)
                    }}
                    onFocus={() => setShowUserDropdown(true)}
                  />
                  {showUserDropdown && searchQuery && filteredUsers.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                      {filteredUsers.map((u) => (
                        <button
                          key={u.id}
                          onClick={() => handleAddUser(u.id)}
                          className="w-full px-3 py-2 text-left hover:bg-gray-50 flex items-center gap-2"
                        >
                          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white text-sm font-medium">
                            {u.name?.charAt(0) || u.email?.charAt(0) || '?'}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{u.name || 'Без име'}</p>
                            <p className="text-sm text-gray-500">{u.email}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {selectedUsers.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedUsers.map((u) => (
                      <span
                        key={u.id}
                        className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-sm"
                      >
                        {u.name || u.email}
                        <button
                          onClick={() => handleRemoveUser(u.id)}
                          className="hover:text-blue-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {recipientType === 'group' && (
              <select
                className="input"
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
              >
                <option value="">Изберете група</option>
                {groups?.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            )}

            {recipientType === 'role' && (
              <select
                className="input"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as 'parent' | 'teacher' | 'all')}
              >
                <option value="parent">Всички родители</option>
                <option value="teacher">Всички учители</option>
                <option value="all">Всички (родители + учители)</option>
              </select>
            )}

            {recipientType === 'manual' && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input
                    type="email"
                    className="input flex-1"
                    placeholder="example@email.com"
                    value={newManualEmail}
                    onChange={(e) => setNewManualEmail(e.target.value)}
                    onKeyDown={(e) =>
                      e.key === 'Enter' && (e.preventDefault(), handleAddManualEmail())
                    }
                  />
                  <button onClick={handleAddManualEmail} className="btn btn-secondary">
                    <Plus className="w-4 h-4" />
                    Добави
                  </button>
                </div>
                {manualEmails.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {manualEmails.map((email) => (
                      <span
                        key={email}
                        className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-700 rounded-full text-sm"
                      >
                        {email}
                        <button
                          onClick={() => handleRemoveManualEmail(email)}
                          className="hover:text-gray-900"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Recipient count */}
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Check className="w-4 h-4 text-green-500" />
              <span>
                {recipientCount} {recipientCount === 1 ? 'получател' : 'получатели'}
              </span>
            </div>
          </div>

          {/* Content Section */}
          <div className="space-y-4 pt-4 border-t">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-gray-600" />
              Съдържание
            </h3>

            {/* Template or custom toggle */}
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="contentType"
                  checked={useTemplate}
                  onChange={() => setUseTemplate(true)}
                  className="w-4 h-4 text-primary"
                />
                <span className="text-sm">Използвай шаблон</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="contentType"
                  checked={!useTemplate}
                  onChange={() => setUseTemplate(false)}
                  className="w-4 h-4 text-primary"
                />
                <span className="text-sm">Персонализирано съобщение</span>
              </label>
            </div>

            {useTemplate ? (
              <div>
                <label className="label">Изберете шаблон</label>
                <select
                  className="input"
                  value={selectedTemplateKey}
                  onChange={(e) => setSelectedTemplateKey(e.target.value)}
                >
                  <option value="">Изберете шаблон</option>
                  {emailTemplates.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.name}
                    </option>
                  ))}
                </select>
                {emailTemplates.length === 0 && (
                  <p className="text-sm text-amber-600 mt-2">
                    <AlertCircle className="w-4 h-4 inline mr-1" />
                    Няма шаблони с активиран Email канал. Редактирайте шаблоните, за да включите
                    Email.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="label">Тема</label>
                  <input
                    type="text"
                    className="input"
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    placeholder="Тема на имейла"
                  />
                </div>
                <div>
                  <label className="label">Съдържание</label>
                  <textarea
                    className="input min-h-[150px]"
                    value={customBody}
                    onChange={(e) => setCustomBody(e.target.value)}
                    placeholder="Текст на имейла. Можете да използвате {placeholder} за динамични стойности."
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Налични placeholders: {'{'}studentName{'}'}, {'{'}groupName{'}'}, {'{'}time{'}'}
                    , {'{'}amount{'}'}, {'{'}schoolName{'}'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Preview Section */}
          {(selectedTemplateKey || (!useTemplate && (customSubject || customBody))) && (
            <div className="space-y-4 pt-4 border-t">
              <button
                onClick={() => setShowPreview(!showPreview)}
                className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-gray-900"
              >
                <Eye className="w-4 h-4" />
                {showPreview ? 'Скрий преглед' : 'Покажи преглед'}
                {showPreview ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showPreview && (
                <div className="p-4 bg-gray-50 rounded-lg space-y-3">
                  <div>
                    <label className="text-xs font-medium text-gray-500 uppercase">Тема</label>
                    <p className="font-medium text-gray-900">{previewContent.subject || '—'}</p>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-500 uppercase">
                      Съдържание
                    </label>
                    <div className="p-3 bg-white rounded border whitespace-pre-wrap text-gray-700">
                      {previewContent.body || '—'}
                    </div>
                  </div>
                  <p className="text-xs text-gray-500">
                    * Примерни стойности са използвани за преглед. Реалните стойности ще бъдат
                    заменени автоматично.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white border-t px-6 py-4 flex items-center justify-between">
          <div className="text-sm text-gray-600">
            {recipientCount > 0 && (
              <span>
                Ще бъдат изпратени <strong>{recipientCount}</strong>{' '}
                {recipientCount === 1 ? 'имейл' : 'имейла'}
              </span>
            )}
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Отказ
            </button>
            <button
              type="button"
              onClick={handleSend}
              disabled={
                sending ||
                recipientCount === 0 ||
                (useTemplate ? !selectedTemplateKey : !customSubject || !customBody)
              }
              className="btn btn-primary"
            >
              {sending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Изпращане...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Изпрати
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
