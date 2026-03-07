/**
 * Parent Register Page
 * Registration page for parents with WHITELIST validation
 * Only parents pre-registered by admin can create accounts
 */

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore'
import { db, auth } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { useAuth } from '@/hooks/useAuth'
import type { Parent, ConsentPurpose } from '@/types'
import {
  Mail,
  Phone,
  ArrowLeft,
  CheckCircle,
  XCircle,
  Loader2,
  UserPlus,
  Lock,
  User,
  Shield,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { validatePassword } from '@/utils/security'
import SvetlinkiBackground from '@/components/parent/SvetlinkiBackground'
import { PRIVACY_POLICY_VERSION, CONSENT_PURPOSE_LABELS } from '@/constants/privacy'

type VerificationStatus = 'idle' | 'checking' | 'found' | 'not_found'

export default function ParentRegisterPage() {
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('idle')
  const [foundParentId, setFoundParentId] = useState<string | null>(null)
  const [foundParentData, setFoundParentData] = useState<Parent | null>(null)

  // GDPR Consent state
  const [consentEnrollment, setConsentEnrollment] = useState(false)
  const [consentPayments, setConsentPayments] = useState(false)
  const [consentCommunication, setConsentCommunication] = useState(false)
  const [consentGamification, setConsentGamification] = useState(false)
  const allMandatoryConsented = consentEnrollment && consentPayments && consentCommunication

  const { signUp } = useAuth()
  const navigate = useNavigate()

  const normalizePhone = (phoneNum: string) => {
    return phoneNum.replace(/[\s\-()]/g, '').replace(/^0/, '+359')
  }

  const checkWhitelist = async (): Promise<{
    found: boolean
    parentId?: string
    parentData?: Parent
  }> => {
    const parentsRef = collection(db, COLLECTIONS.PARENTS)

    if (email) {
      const emailQuery = query(parentsRef, where('email', '==', email.toLowerCase().trim()))
      const emailSnap = await getDocs(emailQuery)
      if (!emailSnap.empty) {
        const docData = emailSnap.docs[0]
        return {
          found: true,
          parentId: docData.id,
          parentData: { id: docData.id, ...docData.data() } as Parent,
        }
      }
    }

    if (phone) {
      const normalizedPhone = normalizePhone(phone)
      const phoneQuery = query(parentsRef, where('phone', '==', phone))
      const phoneSnap = await getDocs(phoneQuery)
      if (!phoneSnap.empty) {
        const docData = phoneSnap.docs[0]
        return {
          found: true,
          parentId: docData.id,
          parentData: { id: docData.id, ...docData.data() } as Parent,
        }
      }

      const normalizedQuery = query(parentsRef, where('phone', '==', normalizedPhone))
      const normalizedSnap = await getDocs(normalizedQuery)
      if (!normalizedSnap.empty) {
        const docData = normalizedSnap.docs[0]
        return {
          found: true,
          parentId: docData.id,
          parentData: { id: docData.id, ...docData.data() } as Parent,
        }
      }
    }

    return { found: false }
  }

  const handleVerify = async () => {
    if (!email && !phone) {
      toast.error('Въведете имейл или телефонен номер')
      return
    }

    setVerificationStatus('checking')
    try {
      const result = await checkWhitelist()
      if (result.found) {
        setVerificationStatus('found')
        setFoundParentId(result.parentId || null)
        setFoundParentData(result.parentData || null)
        // Предварително попълни името от parent профила
        if (result.parentData?.name) {
          setName(result.parentData.name)
        }
        toast.success('Профилът ви е намерен! Можете да се регистрирате.')
      } else {
        setVerificationStatus('not_found')
        setFoundParentId(null)
        setFoundParentData(null)
        toast.error('Не сте намерени в системата. Свържете се с училището.')
      }
    } catch (error) {
      console.error('Whitelist check error:', error)
      setVerificationStatus('idle')
      toast.error('Грешка при проверка. Опитайте отново.')
    }
  }

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault()

    if (verificationStatus !== 'found') {
      toast.error('Моля, първо проверете дали сте в системата')
      return
    }

    if (!email || !password || !name) {
      toast.error('Моля, попълнете всички полета')
      return
    }

    const passwordValidation = validatePassword(password)
    if (!passwordValidation.isValid) {
      toast.error(passwordValidation.errors[0])
      return
    }

    if (!foundParentId) {
      toast.error('Грешка: Не е намерен parent профил')
      return
    }

    try {
      setLoading(true)

      // 1. Създай Firebase Auth акаунт с връзка към parent документа
      await signUp(email, password, name, 'parent', {
        parentId: foundParentId,
        // Копирай studentIds от parent профила (ако има)
        studentIds: foundParentData?.studentIds || [],
      })

      // 2. Обнови parent документа с userId и hasAccount
      const currentUser = auth.currentUser
      if (currentUser && foundParentId) {
        const parentDocRef = doc(db, COLLECTIONS.PARENTS, foundParentId)
        await updateDoc(parentDocRef, {
          userId: currentUser.uid,
          hasAccount: true,
          updatedAt: serverTimestamp(),
        })

        // 3. Запиши GDPR consent log
        const purposes: ConsentPurpose[] = [
          ...(consentEnrollment ? (['enrollment'] as const) : []),
          ...(consentPayments ? (['payments'] as const) : []),
          ...(consentCommunication ? (['communication'] as const) : []),
          ...(consentGamification ? (['gamification'] as const) : []),
        ]
        const studentIds = foundParentData?.studentIds || []
        if (studentIds.length > 0) {
          for (const sid of studentIds) {
            await addDoc(collection(db, COLLECTIONS.CONSENT_LOGS), {
              parentId: currentUser.uid,
              studentId: sid,
              action: 'grant',
              purposes,
              policyVersion: PRIVACY_POLICY_VERSION,
              method: 'digital',
              createdAt: serverTimestamp(),
            })
          }
        } else {
          await addDoc(collection(db, COLLECTIONS.CONSENT_LOGS), {
            parentId: currentUser.uid,
            studentId: '',
            action: 'grant',
            purposes,
            policyVersion: PRIVACY_POLICY_VERSION,
            method: 'digital',
            createdAt: serverTimestamp(),
          })
        }
      }

      navigate('/link-student')
    } catch {
      // Error handled by useAuth
    } finally {
      setLoading(false)
    }
  }

  const handleEmailChange = (value: string) => {
    setEmail(value)
    if (verificationStatus !== 'idle') {
      setVerificationStatus('idle')
      setFoundParentId(null)
      setFoundParentData(null)
    }
  }

  const handlePhoneChange = (value: string) => {
    setPhone(value)
    if (verificationStatus !== 'idle') {
      setVerificationStatus('idle')
      setFoundParentId(null)
      setFoundParentData(null)
    }
  }

  return (
    <div className="h-dvh overflow-y-auto">
      <div className="min-h-full flex items-center justify-center p-4 relative dark-theme-inputs">
        <SvetlinkiBackground />

        <div className="max-w-md w-full relative z-10">
          {/* Back Button */}
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-white/60 hover:text-[#FDD649] mb-8 transition-colors font-medium group"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            Назад към начална страница
          </Link>

          {/* Card */}
          <div className="glass-panel rounded-3xl p-8 animate-slide-in">
            {/* Header */}
            <div className="text-center mb-8">
              <div className="w-20 h-20 bg-gradient-to-br from-[#FDD649] to-[#E85D26] rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-[#FDD649]/30">
                <UserPlus className="w-10 h-10 text-[#1A254F]" />
              </div>
              <h1 className="text-3xl font-bold text-white mb-2">Регистрация</h1>
              <p className="text-white/70">Само родители в системата могат да се регистрират</p>
            </div>

            {/* Step 1: Verification */}
            {verificationStatus !== 'found' && (
              <div className="space-y-5 mb-6">
                <div className="flex items-center gap-2 mb-4">
                  <span className="w-6 h-6 bg-[#FDD649] text-[#1A254F] rounded-full flex items-center justify-center text-sm font-bold">
                    1
                  </span>
                  <span className="text-white font-semibold">Проверете дали сте в системата</span>
                </div>

                <div className="group">
                  <label className="block text-sm font-medium text-white/80 mb-1.5 ml-1">
                    Имейл
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/50 group-focus-within:text-[#FDD649] transition-colors" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => handleEmailChange(e.target.value)}
                      placeholder="your@email.com"
                      className="w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-4 text-white placeholder-white/40 outline-none focus:border-[#FDD649] focus:ring-2 focus:ring-[#FDD649]/30 transition-all"
                      disabled={loading || verificationStatus === 'checking'}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex-1 h-px bg-white/20" />
                  <span className="text-white/50 text-sm font-medium">или</span>
                  <div className="flex-1 h-px bg-white/20" />
                </div>

                <div className="group">
                  <label className="block text-sm font-medium text-white/80 mb-1.5 ml-1">
                    Телефон
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/50 group-focus-within:text-[#FDD649] transition-colors" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      placeholder="0888 123 456"
                      className="w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-4 text-white placeholder-white/40 outline-none focus:border-[#FDD649] focus:ring-2 focus:ring-[#FDD649]/30 transition-all"
                      disabled={loading || verificationStatus === 'checking'}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleVerify}
                  disabled={verificationStatus === 'checking' || (!email && !phone)}
                  className="w-full bg-gradient-to-r from-[#FDD649] to-[#E85D26] hover:from-[#E85D26] hover:to-[#FDD649] text-[#1A254F] font-bold py-4 px-6 rounded-2xl shadow-lg shadow-[#FDD649]/30 hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {verificationStatus === 'checking' ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Проверка...
                    </>
                  ) : (
                    'Провери в системата'
                  )}
                </button>

                {verificationStatus === 'not_found' && (
                  <div className="flex items-center gap-3 p-4 bg-red-500/20 border border-red-500/30 rounded-2xl">
                    <XCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
                    <span className="text-white font-medium">
                      Не сте в системата. Обърнете се към училището.
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Registration Form (only if verified) */}
            {verificationStatus === 'found' && (
              <form onSubmit={handleEmailRegister} className="space-y-5">
                <div className="flex items-center gap-3 p-4 bg-green-500/20 border border-green-500/30 rounded-2xl mb-6">
                  <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0" />
                  <span className="text-white font-medium">Намерен! Създайте акаунт.</span>
                </div>

                <div className="flex items-center gap-2 mb-4">
                  <span className="w-6 h-6 bg-green-500 text-white rounded-full flex items-center justify-center text-sm font-bold">
                    2
                  </span>
                  <span className="text-white font-semibold">Създайте вашия акаунт</span>
                </div>

                <div className="group">
                  <label className="block text-sm font-medium text-white/80 mb-1.5 ml-1">Име</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/50 group-focus-within:text-[#FDD649] transition-colors" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Вашето име"
                      className="w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-4 text-white placeholder-white/40 outline-none focus:border-[#FDD649] focus:ring-2 focus:ring-[#FDD649]/30 transition-all"
                      disabled={loading}
                      autoFocus
                    />
                  </div>
                </div>

                <div className="group">
                  <label className="block text-sm font-medium text-white/80 mb-1.5 ml-1">
                    Имейл
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/30" />
                    <input
                      type="email"
                      value={email}
                      disabled
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-3.5 pl-12 pr-4 text-white/60 cursor-not-allowed"
                    />
                  </div>
                  <p className="text-white/50 text-xs mt-1 ml-1">Имейлът от проверката</p>
                </div>

                <div className="group">
                  <label className="block text-sm font-medium text-white/80 mb-1.5 ml-1">
                    Парола
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/50 group-focus-within:text-[#FDD649] transition-colors" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck="false"
                      className="w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-4 text-white placeholder-white/40 outline-none focus:border-[#FDD649] focus:ring-2 focus:ring-[#FDD649]/30 transition-all"
                      disabled={loading}
                    />
                  </div>
                  <p className="text-white/50 text-xs mt-1 ml-1">Минимум 6 символа</p>
                </div>

                {/* GDPR Consent Section */}
                <div className="p-4 bg-white/5 rounded-2xl border border-white/10 space-y-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Shield className="w-4 h-4 text-[#FDD649]" />
                    <span className="text-sm font-bold text-white">
                      Съгласие за обработка на лични данни
                    </span>
                  </div>
                  <p className="text-white/50 text-xs">
                    Съгласно ЗЗЛД чл.25в, като родител/настойник давате съгласие за обработка на
                    личните данни на вашето дете.
                  </p>

                  {/* Mandatory consents */}
                  <label className="flex items-start gap-3 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={consentEnrollment}
                      onChange={(e) => setConsentEnrollment(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-[#FDD649]"
                    />
                    <span className="text-sm text-white/80 group-hover:text-white transition">
                      {CONSENT_PURPOSE_LABELS.enrollment}
                    </span>
                  </label>
                  <label className="flex items-start gap-3 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={consentPayments}
                      onChange={(e) => setConsentPayments(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-[#FDD649]"
                    />
                    <span className="text-sm text-white/80 group-hover:text-white transition">
                      {CONSENT_PURPOSE_LABELS.payments}
                    </span>
                  </label>
                  <label className="flex items-start gap-3 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={consentCommunication}
                      onChange={(e) => setConsentCommunication(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-[#FDD649]"
                    />
                    <span className="text-sm text-white/80 group-hover:text-white transition">
                      {CONSENT_PURPOSE_LABELS.communication}
                    </span>
                  </label>

                  {/* Optional consent */}
                  <label className="flex items-start gap-3 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={consentGamification}
                      onChange={(e) => setConsentGamification(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-[#FDD649]"
                    />
                    <span className="text-sm text-white/80 group-hover:text-white transition">
                      {CONSENT_PURPOSE_LABELS.gamification}{' '}
                      <span className="text-white/40">(по избор)</span>
                    </span>
                  </label>

                  <a
                    href="/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-xs text-[#FDD649] hover:underline mt-1"
                  >
                    Прочетете нашата Политика за поверителност
                  </a>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setVerificationStatus('idle')
                      setFoundParentId(null)
                      setFoundParentData(null)
                      setName('')
                      setPassword('')
                    }}
                    className="flex-1 py-3.5 bg-white/10 text-white/80 rounded-2xl font-semibold hover:bg-white/20 transition"
                  >
                    Назад
                  </button>
                  <button
                    type="submit"
                    disabled={loading || !allMandatoryConsented}
                    className="flex-1 bg-gradient-to-r from-[#FDD649] to-[#E85D26] hover:from-[#E85D26] hover:to-[#FDD649] text-[#1A254F] font-bold py-3.5 px-6 rounded-2xl shadow-lg shadow-[#FDD649]/30 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <div className="w-5 h-5 border-3 border-[#1A254F]/30 border-t-[#1A254F] rounded-full animate-spin" />
                    ) : (
                      'Регистрация'
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Login Link */}
            <div className="mt-8 text-center text-sm text-white/70">
              Вече имате профил?{' '}
              <Link
                to="/login/parent"
                className="text-[#FDD649] hover:text-[#E85D26] font-bold hover:underline transition-all"
              >
                Влезте
              </Link>
            </div>
          </div>

          {/* Footer */}
          <p className="text-center text-xs text-white/40 mt-8">
            Светлинки CRM &bull; Родителски Портал
          </p>
        </div>
      </div>
    </div>
  )
}
