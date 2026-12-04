/**
 * ParentSettingsSheet - Settings sheet for Parent Portal
 *
 * @description Full settings sheet with tabs for:
 * - Profile editing (name, phone)
 * - Password change
 * - Account deletion
 */

import { useState, useEffect } from 'react'
import {
  X,
  User,
  Lock,
  Trash2,
  Eye,
  EyeOff,
  AlertTriangle,
  Check,
  ChevronRight,
  LogOut,
  FileDown,
  Shield,
} from 'lucide-react'
import {
  onSnapshot,
  addDoc,
  collection,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { useAuth } from '@/hooks/useAuth'
import { useChildDataExport } from '@/hooks/useChildDataExport'
import { useRequestDeletion, useMyDeletionRequests } from '@/hooks/useDeletionRequests'
import type { Student, ConsentLog, ConsentPurpose } from '@/types'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { getActiveConsents } from '@/utils/consent'
import {
  CONSENT_PURPOSE_LABELS,
  CONSENT_PURPOSES,
  PRIVACY_POLICY_VERSION,
} from '@/constants/privacy'

type SettingsTab = 'profile' | 'security'

interface ParentSettingsSheetProps {
  isOpen: boolean
  onClose: () => void
  linkedChildren: Student[]
}

export default function ParentSettingsSheet({
  isOpen,
  onClose,
  linkedChildren,
}: ParentSettingsSheetProps) {
  const navigate = useNavigate()
  const { user, userData, signOut, updateUserProfile, changePassword, deleteAccount } = useAuth()
  const { exportChildData, isExporting } = useChildDataExport()
  const requestDeletion = useRequestDeletion()
  const { requests: myDeletionRequests } = useMyDeletionRequests(user?.uid)

  const [activeTab, setActiveTab] = useState<SettingsTab>('profile')
  const [exportingChildId, setExportingChildId] = useState<string | null>(null)

  // Profile form state
  const [name, setName] = useState(userData?.name || '')
  const [phone, setPhone] = useState(userData?.phone || '')
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [isSavingProfile, setIsSavingProfile] = useState(false)

  // Password form state
  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [isChangingPassword, setIsChangingPassword] = useState(false)

  // GDPR Consent state
  const [consentLogs, setConsentLogs] = useState<ConsentLog[]>([])
  const [togglingConsent, setTogglingConsent] = useState(false)

  // Delete account state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  // Reset form when userData changes
  useEffect(() => {
    if (userData) {
      setName(userData.name || '')
      setPhone(userData.phone || '')
    }
  }, [userData])

  // Reset state when sheet opens
  useEffect(() => {
    if (isOpen) {
      setActiveTab('profile')
      setIsEditingProfile(false)
      setShowPasswordForm(false)
      setShowDeleteConfirm(false)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setDeletePassword('')
    }
  }, [isOpen])

  // GDPR Consent logs listener
  useEffect(() => {
    if (!user?.uid) {
      return
    }
    const q = query(
      collection(db, COLLECTIONS.CONSENT_LOGS),
      where('parentId', '==', user.uid),
      orderBy('createdAt', 'asc')
    )
    return onSnapshot(q, (snap) => {
      setConsentLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ConsentLog))
    })
  }, [user?.uid])

  const handleSaveProfile = async () => {
    if (!name.trim()) {
      toast.error('Името е задължително')
      return
    }

    setIsSavingProfile(true)
    try {
      await updateUserProfile({ name: name.trim(), phone: phone.trim() || undefined })
      setIsEditingProfile(false)
    } catch {
      // Error handled in hook
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handleChangePassword = async () => {
    if (!currentPassword) {
      toast.error('Въведете текущата парола')
      return
    }
    if (!newPassword || newPassword.length < 6) {
      toast.error('Новата парола трябва да е поне 6 символа')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('Паролите не съвпадат')
      return
    }

    setIsChangingPassword(true)
    try {
      await changePassword(currentPassword, newPassword)
      setShowPasswordForm(false)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch {
      // Error handled in hook
    } finally {
      setIsChangingPassword(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (!deletePassword) {
      toast.error('Въведете паролата за потвърждение')
      return
    }

    setIsDeleting(true)
    try {
      await deleteAccount(deletePassword)
      onClose()
      navigate('/login/parent')
    } catch {
      // Error handled in hook
    } finally {
      setIsDeleting(false)
    }
  }

  const handleSignOut = async () => {
    onClose()
    await signOut()
    navigate('/login/parent')
  }

  if (!isOpen) {
    return null
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end bg-black/60" onClick={onClose}>
      <div
        className="w-full bg-[#1A254F] rounded-t-[30px] border-t border-white/20 shadow-2xl glass-panel min-h-[70vh] max-h-[90vh] animate-slide-up flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Handle */}
        <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mt-3 mb-4" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 mb-4">
          <h2 className="text-2xl font-bold text-white flex items-center gap-3">
            <User className="w-7 h-7 text-[#FDD649]" />
            Настройки
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition">
            <X className="w-6 h-6 text-white/50" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 px-6 mb-4">
          <button
            onClick={() => setActiveTab('profile')}
            className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${
              activeTab === 'profile'
                ? 'bg-[#FDD649] text-[#1A254F]'
                : 'bg-white/10 text-white/60 hover:bg-white/20'
            }`}
          >
            <User className="w-4 h-4" />
            Профил
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${
              activeTab === 'security'
                ? 'bg-[#FDD649] text-[#1A254F]'
                : 'bg-white/10 text-white/60 hover:bg-white/20'
            }`}
          >
            <Lock className="w-4 h-4" />
            Сигурност
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 pb-6">
          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              {/* Profile Info */}
              <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-white/50 uppercase tracking-wider">
                    Моят профил
                  </h3>
                  {!isEditingProfile && (
                    <button
                      onClick={() => setIsEditingProfile(true)}
                      className="text-[#FDD649] text-sm font-medium"
                    >
                      Редактирай
                    </button>
                  )}
                </div>

                {isEditingProfile ? (
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs text-white/50 mb-1 block">Име</label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/30 focus:outline-none focus:border-[#FDD649]"
                        placeholder="Вашето име"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-white/50 mb-1 block">Телефон</label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/30 focus:outline-none focus:border-[#FDD649]"
                        placeholder="0888 123 456"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-white/50 mb-1 block">Имейл</label>
                      <input
                        type="email"
                        value={userData?.email || ''}
                        disabled
                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white/50 cursor-not-allowed"
                      />
                      <p className="text-xs text-white/30 mt-1">Имейлът не може да се променя</p>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button
                        onClick={() => {
                          setIsEditingProfile(false)
                          setName(userData?.name || '')
                          setPhone(userData?.phone || '')
                        }}
                        className="flex-1 py-2.5 bg-white/10 text-white/70 rounded-xl font-medium hover:bg-white/20 transition"
                      >
                        Отказ
                      </button>
                      <button
                        onClick={handleSaveProfile}
                        disabled={isSavingProfile}
                        className="flex-1 py-2.5 bg-[#FDD649] text-[#1A254F] rounded-xl font-bold hover:bg-[#FDD649]/90 transition disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {isSavingProfile ? (
                          <div className="w-5 h-5 border-2 border-[#1A254F] border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <>
                            <Check className="w-4 h-4" />
                            Запази
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex justify-between items-center py-2 border-b border-white/10">
                      <span className="text-white/50">Име</span>
                      <span className="text-white font-medium">{userData?.name || '—'}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-white/10">
                      <span className="text-white/50">Телефон</span>
                      <span className="text-white font-medium">{userData?.phone || '—'}</span>
                    </div>
                    <div className="flex justify-between items-center py-2">
                      <span className="text-white/50">Имейл</span>
                      <span className="text-white font-medium">{userData?.email || '—'}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Children List */}
              <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                <h3 className="text-sm font-bold text-white/50 uppercase tracking-wider mb-3">
                  Моите деца
                </h3>
                <div className="space-y-2">
                  {linkedChildren.length > 0 ? (
                    linkedChildren.map((child) => (
                      <div
                        key={child.id}
                        className="flex items-center gap-3 p-3 bg-white/5 rounded-xl"
                      >
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#FDD649]/20 to-[#E85D26]/20 flex items-center justify-center text-sm font-bold text-[#FDD649]">
                          {child.name.charAt(0)}
                        </div>
                        <span className="text-white font-medium">{child.name}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-white/40 text-sm text-center py-4">Няма свързани деца</p>
                  )}
                </div>
              </div>

              {/* GDPR Data Export */}
              {linkedChildren.length > 0 && (
                <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                  <h3 className="text-sm font-bold text-white/50 uppercase tracking-wider mb-3">
                    Лични данни (GDPR)
                  </h3>
                  <p className="text-white/60 text-sm mb-4">
                    Изтеглете справка с всички данни, които съхраняваме за вашето дете.
                  </p>
                  <div className="space-y-2">
                    {linkedChildren.map((child) => {
                      const isThisChildExporting = isExporting && exportingChildId === child.id
                      return (
                        <button
                          key={child.id}
                          onClick={async () => {
                            setExportingChildId(child.id)
                            try {
                              await exportChildData(child)
                              toast.success(`Данните за ${child.name} бяха изтеглени`)
                            } catch {
                              toast.error('Грешка при изтегляне на данните')
                            } finally {
                              setExportingChildId(null)
                            }
                          }}
                          disabled={isExporting}
                          className="w-full flex items-center justify-between p-3 bg-white/5 hover:bg-white/10 rounded-xl transition disabled:opacity-50"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center">
                              <FileDown className="w-5 h-5 text-green-400" />
                            </div>
                            <span className="text-white font-medium">
                              Изтегли данни за {child.name}
                            </span>
                          </div>
                          {isThisChildExporting ? (
                            <div className="w-5 h-5 border-2 border-white/50 border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <ChevronRight className="w-5 h-5 text-white/30" />
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Security Tab */}
          {activeTab === 'security' && (
            <div className="space-y-4">
              {/* Change Password */}
              <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                <button
                  onClick={() => setShowPasswordForm(!showPasswordForm)}
                  className="w-full flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                      <Lock className="w-5 h-5 text-blue-400" />
                    </div>
                    <div className="text-left">
                      <div className="font-bold text-white">Смяна на парола</div>
                      <div className="text-sm text-white/50">Променете паролата си</div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-5 h-5 text-white/30 transition-transform ${showPasswordForm ? 'rotate-90' : ''}`}
                  />
                </button>

                {showPasswordForm && (
                  <div className="mt-4 pt-4 border-t border-white/10 space-y-3">
                    <div className="relative">
                      <input
                        type={showCurrentPassword ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="w-full px-4 py-3 pr-12 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/30 focus:outline-none focus:border-[#FDD649]"
                        placeholder="Текуща парола"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50"
                      >
                        {showCurrentPassword ? (
                          <EyeOff className="w-5 h-5" />
                        ) : (
                          <Eye className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full px-4 py-3 pr-12 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/30 focus:outline-none focus:border-[#FDD649]"
                        placeholder="Нова парола (мин. 6 символа)"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50"
                      >
                        {showNewPassword ? (
                          <EyeOff className="w-5 h-5" />
                        ) : (
                          <Eye className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/30 focus:outline-none focus:border-[#FDD649]"
                      placeholder="Потвърди новата парола"
                    />
                    <button
                      onClick={handleChangePassword}
                      disabled={isChangingPassword}
                      className="w-full py-3 bg-blue-500 text-white rounded-xl font-bold hover:bg-blue-600 transition disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isChangingPassword ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        'Смени паролата'
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Logout */}
              <button
                onClick={handleSignOut}
                className="w-full p-4 bg-white/5 rounded-2xl border border-white/10 flex items-center gap-3 hover:bg-white/10 transition"
              >
                <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center">
                  <LogOut className="w-5 h-5 text-orange-400" />
                </div>
                <div className="text-left">
                  <div className="font-bold text-white">Изход</div>
                  <div className="text-sm text-white/50">Излезте от профила си</div>
                </div>
              </button>

              {/* GDPR Consent Management */}
              {linkedChildren.length > 0 && (
                <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                  <h3 className="text-sm font-bold text-white/50 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#FDD649]" />
                    Съгласия (GDPR)
                  </h3>
                  <div className="space-y-4">
                    {linkedChildren.map((child) => {
                      const activeConsents = getActiveConsents(consentLogs, child.id)
                      const hasGamification = activeConsents.has('gamification')

                      const handleToggleGamification = async () => {
                        if (!user) {
                          return
                        }
                        setTogglingConsent(true)
                        try {
                          await addDoc(collection(db, COLLECTIONS.CONSENT_LOGS), {
                            parentId: user.uid,
                            studentId: child.id,
                            action: hasGamification ? 'withdraw' : 'grant',
                            purposes: ['gamification'] as ConsentPurpose[],
                            policyVersion: PRIVACY_POLICY_VERSION,
                            method: 'digital',
                            createdAt: serverTimestamp(),
                          })
                          toast.success(
                            hasGamification
                              ? 'Съгласието за геймификация е оттеглено'
                              : 'Съгласието за геймификация е дадено'
                          )
                        } catch {
                          toast.error('Грешка при промяна на съгласието')
                        } finally {
                          setTogglingConsent(false)
                        }
                      }

                      return (
                        <div key={child.id} className="p-3 bg-white/5 rounded-xl space-y-2">
                          <p className="text-white font-medium text-sm">{child.name}</p>

                          {/* Mandatory consents - read-only badges */}
                          <div className="flex flex-wrap gap-1.5">
                            {CONSENT_PURPOSES.MANDATORY.map((purpose) => (
                              <span
                                key={purpose}
                                className={`text-xs px-2 py-1 rounded-lg ${
                                  activeConsents.has(purpose)
                                    ? 'bg-green-500/20 text-green-400'
                                    : 'bg-white/10 text-white/40'
                                }`}
                              >
                                {CONSENT_PURPOSE_LABELS[purpose]}{' '}
                                {activeConsents.has(purpose) ? '✓' : '—'}
                              </span>
                            ))}
                          </div>

                          {/* Gamification toggle */}
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-xs text-white/60">
                              {CONSENT_PURPOSE_LABELS.gamification}
                            </span>
                            <button
                              onClick={handleToggleGamification}
                              disabled={togglingConsent}
                              className={`relative w-11 h-6 rounded-full transition-colors ${
                                hasGamification ? 'bg-green-500' : 'bg-white/20'
                              }`}
                            >
                              <span
                                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                                  hasGamification ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <p className="text-white/40 text-xs mt-3">
                    За оттегляне на задължителни съгласия, поискайте изтриване на данните на детето.
                  </p>
                  <a
                    href="/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-xs text-[#FDD649] hover:underline mt-2"
                  >
                    Политика за поверителност
                  </a>
                </div>
              )}

              {/* GDPR Data Deletion Request */}
              {linkedChildren.length > 0 && (
                <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                  <h3 className="text-sm font-bold text-white/50 uppercase tracking-wider mb-3">
                    Изтриване на данни (GDPR)
                  </h3>
                  <p className="text-white/60 text-sm mb-4">
                    Подайте заявка за окончателно изтриване на данните на вашето дете (чл.17 GDPR).
                  </p>
                  <div className="space-y-2">
                    {linkedChildren.map((child) => {
                      const pendingRequest = myDeletionRequests.find(
                        (r) => r.studentId === child.id && r.status === 'pending'
                      )
                      return (
                        <div
                          key={child.id}
                          className="flex items-center justify-between p-3 bg-white/5 rounded-xl"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center">
                              <Trash2 className="w-5 h-5 text-red-400" />
                            </div>
                            <span className="text-white font-medium">{child.name}</span>
                          </div>
                          {pendingRequest ? (
                            <span className="text-xs text-amber-400 font-medium px-3 py-1.5 bg-amber-500/10 rounded-lg">
                              Заявка в обработка
                            </span>
                          ) : (
                            <button
                              onClick={() => {
                                if (
                                  !user ||
                                  !userData ||
                                  !window.confirm(
                                    `Сигурни ли сте, че искате да поискате изтриване на данните за ${child.name}?\n\nТова действие е необратимо след одобрение от администратор.`
                                  )
                                ) {
                                  return
                                }
                                requestDeletion.mutate({
                                  parentId: user.uid,
                                  parentName: userData.name,
                                  parentEmail: userData.email || '',
                                  studentId: child.id,
                                  studentName: child.name,
                                })
                              }}
                              disabled={requestDeletion.isPending}
                              className="text-xs text-red-400 font-medium px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 rounded-lg transition disabled:opacity-50"
                            >
                              Поискай изтриване
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Delete Account */}
              <div className="p-4 bg-red-500/10 rounded-2xl border border-red-500/20">
                <button
                  onClick={() => setShowDeleteConfirm(!showDeleteConfirm)}
                  className="w-full flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center">
                      <Trash2 className="w-5 h-5 text-red-400" />
                    </div>
                    <div className="text-left">
                      <div className="font-bold text-red-400">Изтриване на акаунт</div>
                      <div className="text-sm text-white/50">Премахнете достъпа си до портала</div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-5 h-5 text-red-400/50 transition-transform ${showDeleteConfirm ? 'rotate-90' : ''}`}
                  />
                </button>

                {showDeleteConfirm && (
                  <div className="mt-4 pt-4 border-t border-red-500/20 space-y-3">
                    <div className="flex items-start gap-3 p-3 bg-red-500/10 rounded-xl">
                      <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                      <div className="text-sm text-white/70">
                        <p className="font-bold text-red-400 mb-1">Внимание!</p>
                        <p>
                          Това ще премахне достъпа ви до портала. Данните за детето ви остават в
                          системата.
                        </p>
                      </div>
                    </div>
                    <input
                      type="password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      className="w-full px-4 py-3 bg-white/10 border border-red-500/30 rounded-xl text-white placeholder-white/30 focus:outline-none focus:border-red-500"
                      placeholder="Въведете паролата за потвърждение"
                    />
                    <button
                      onClick={handleDeleteAccount}
                      disabled={isDeleting}
                      className="w-full py-3 bg-red-500 text-white rounded-xl font-bold hover:bg-red-600 transition disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isDeleting ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <Trash2 className="w-4 h-4" />
                          Изтрий акаунта ми
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
