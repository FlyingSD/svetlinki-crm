/**
 * ParentLayout Component
 *
 * Mobile-first layout for the Parent Portal with:
 * - Svetlinki animated background
 * - Header with child switcher
 * - Bottom navigation bar
 * - FAB button for quick actions
 */

import { useState, useEffect, useMemo, Suspense } from 'react'
import { Outlet, useNavigate, useLocation, useOutletContext } from 'react-router-dom'
import {
  Home,
  Plus,
  MessageSquare,
  User,
  Bell,
  Settings,
  ChevronDown,
  Check,
  UserPlus,
  X,
  CreditCard,
  Calendar,
  Wallet,
  Coins,
  TrendingUp,
  TrendingDown,
  CalendarDays,
  AlertCircle,
  QrCode,
  Video,
  Shield,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useStudents } from '@/hooks/useStudents'
import { useGroups } from '@/hooks/useGroups'
import { useStudentGameProfile } from '@/hooks/useStudentGameProfile'
import { usePaymentsByStudent } from '@/hooks/usePayments'
import { useTokenTransactions } from '@/hooks/useTokenTransactions'
import { useEventsByGroup } from '@/hooks/useEvents'
import { useNotificationCenter } from '@/hooks/useNotificationCenter'
import { formatDate } from '@/utils/formatters'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import SvetlinkiBackground from './SvetlinkiBackground'
import { ParentHomeSkeleton } from '@/components/ui/Skeleton'
import { NotesSheet } from './ui'
import ParentSettingsSheet from './ParentSettingsSheet'
import {
  doc,
  updateDoc,
  serverTimestamp,
  onSnapshot,
  addDoc,
  collection,
  query,
  where,
  orderBy,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import type { ConsentLog, ConsentPurpose } from '@/types'
import { getChildrenWithoutConsent } from '@/utils/consent'
import toast from 'react-hot-toast'
import {
  PRIVACY_POLICY_VERSION,
  CONSENT_PURPOSE_LABELS,
  CONSENT_PURPOSES,
} from '@/constants/privacy'

type NavItem = 'home' | 'history' | 'chat' | 'profile'

// ============================================================================
// CHILD CONTEXT - Type-safe context for child pages
// ============================================================================

import type { StudentGameProfile, ActiveHomework, Group } from '@/types'

/**
 * Context interface passed to child routes via Outlet
 *
 * @description Contains selected child data, game profile, and schedule.
 * Use the useChildContext() hook to access this in child pages.
 */
export interface ChildContext {
  selectedChildId: string | null
  selectedChild: {
    id: string
    name: string
    group?: string
    studyType?: string
    fee?: number
    dueDate?: Date | { toDate: () => Date }
    status?: string
    level: number
    tokens: number
    streak: number
    pendingTokens: number
    activeHomework: ActiveHomework | null
  } | null
  gameProfile: StudentGameProfile | null
  groupSchedule: Group['schedule'] | null
}

/**
 * Custom hook to access child context in parent portal pages
 *
 * @description Provides type-safe access to the selected child's data.
 * This hook should be used in all child pages of ParentLayout.
 *
 * @example
 * ```tsx
 * import { useChildContext } from '@/components/parent/ParentLayout'
 *
 * function ParentHomePage() {
 *   const { selectedChild, gameProfile } = useChildContext()
 *
 *   if (!selectedChild) {
 *     return <div>Изберете дете</div>
 *   }
 *
 *   return <div>{selectedChild.name}</div>
 * }
 * ```
 */
export function useChildContext() {
  return useOutletContext<ChildContext>()
}

// Character colors for Svetlinki theming (matching NotesSheet)
const characterColors = [
  {
    name: 'Искрица',
    color: '#FFD832',
    border: '#FFE566',
    glow: 'rgba(255, 216, 50, 0.3)',
    symbol: '★',
  },
  {
    name: 'Жара',
    color: '#FF8C00',
    border: '#FFA033',
    glow: 'rgba(255, 140, 0, 0.3)',
    symbol: '◆',
  },
  {
    name: 'Лъчко',
    color: '#00CDB8',
    border: '#33D9C7',
    glow: 'rgba(0, 205, 184, 0.3)',
    symbol: '○',
  },
  {
    name: 'Сияна',
    color: '#6E8EF0',
    border: '#8BA5F5',
    glow: 'rgba(110, 142, 240, 0.3)',
    symbol: '△',
  },
]

const mathDoodles = ['∞', 'π', '√', '∑', '△', '○', '÷', '×', '≈', '≠']

// Sub-component to show child in switcher with their game profile - ENHANCED
function ChildSwitcherItem({
  childId,
  childName,
  isSelected,
  onSelect,
}: {
  childId: string
  childName: string
  isSelected: boolean
  onSelect: () => void
}) {
  const { profile } = useStudentGameProfile(childId)

  // Color theme based on level
  const colorTheme = profile?.currentLevel
    ? characterColors[(profile.currentLevel - 1) % characterColors.length]
    : characterColors[0]

  return (
    <button
      onClick={onSelect}
      className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${
        isSelected ? 'glass-panel' : 'hover:bg-white/5 opacity-70 hover:opacity-100'
      }`}
      style={
        isSelected
          ? {
              borderLeft: `3px solid ${colorTheme.color}`,
              boxShadow: `0 4px 16px rgba(0, 0, 0, 0.2), 0 0 0 1px ${colorTheme.glow} inset`,
            }
          : {}
      }
    >
      <div
        className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
        style={{
          background: `linear-gradient(135deg, ${colorTheme.color}, ${colorTheme.border})`,
          boxShadow: `0 0 15px ${colorTheme.glow}`,
          color: '#1A254F',
          fontFamily: 'Nunito, sans-serif',
        }}
      >
        {childName.charAt(0)}
      </div>
      <div className="text-left flex-1 min-w-0">
        <div
          className="font-bold text-white text-sm"
          style={{ fontFamily: 'Quicksand, sans-serif' }}
        >
          {childName}
        </div>
        <div
          className="text-xs"
          style={{
            fontFamily: 'Quicksand, sans-serif',
            color: colorTheme.color,
          }}
        >
          {profile ? (
            <>
              Ниво {profile.currentLevel} • {profile.tokens} токена
            </>
          ) : (
            <span className="text-white/40">Няма профил</span>
          )}
        </div>
      </div>
      {isSelected && (
        <Check className="ml-auto text-white w-5 h-5 flex-shrink-0" strokeWidth={2.5} />
      )}
    </button>
  )
}

export default function ParentLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, userData } = useAuth() // Get user data for tracking read notes
  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()

  // Fetch real children data - useStudents automatically filters by parent's studentIds
  const { students: children, loading: childrenLoading } = useStudents()

  const [showChildSwitcher, setShowChildSwitcher] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [showMagicMenu, setShowMagicMenu] = useState(false)
  const [showPayments, setShowPayments] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  const [showNotes, setShowNotes] = useState(false) // 📬 Notes sheet state
  const [selectedChildId, setSelectedChildId] = useState<string | null>(() => {
    // Restore last selected child from localStorage
    return localStorage.getItem('parentPortal_selectedChildId')
  })
  const [historyTab, setHistoryTab] = useState<'payments' | 'tokens'>('payments')
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null)
  const [notesMarkedAsRead, setNotesMarkedAsRead] = useState(false) // Optimistic UI for notes badge

  // GDPR Consent state
  const [consentLogs, setConsentLogs] = useState<ConsentLog[]>([])
  const [consentBannerConsents, setConsentBannerConsents] = useState({
    enrollment: false,
    payments: false,
    communication: false,
    gamification: false,
  })
  const [submittingConsent, setSubmittingConsent] = useState(false)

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

  const childrenWithoutConsent = getChildrenWithoutConsent(
    consentLogs,
    children.map((c) => c.id)
  )

  const allBannerMandatory =
    consentBannerConsents.enrollment &&
    consentBannerConsents.payments &&
    consentBannerConsents.communication

  const handleConsentBannerSubmit = async () => {
    if (!user?.uid || !allBannerMandatory) {
      return
    }
    setSubmittingConsent(true)
    try {
      const purposes: ConsentPurpose[] = [
        ...(consentBannerConsents.enrollment ? (['enrollment'] as const) : []),
        ...(consentBannerConsents.payments ? (['payments'] as const) : []),
        ...(consentBannerConsents.communication ? (['communication'] as const) : []),
        ...(consentBannerConsents.gamification ? (['gamification'] as const) : []),
      ]
      for (const sid of childrenWithoutConsent) {
        await addDoc(collection(db, COLLECTIONS.CONSENT_LOGS), {
          parentId: user.uid,
          studentId: sid,
          action: 'grant',
          purposes,
          policyVersion: PRIVACY_POLICY_VERSION,
          method: 'digital',
          createdAt: serverTimestamp(),
        })
      }
      toast.success('Съгласието е записано успешно')
      setConsentBannerConsents({
        enrollment: false,
        payments: false,
        communication: false,
        gamification: false,
      })
    } catch {
      toast.error('Грешка при записване на съгласието')
    } finally {
      setSubmittingConsent(false)
    }
  }

  // Set initial selected child when data loads
  useEffect(() => {
    // Wait for children to finish loading before validating
    if (childrenLoading) {
      return
    }

    if (children.length > 0 && !selectedChildId) {
      // No saved selection - use first child
      setSelectedChildId(children[0].id)
    } else if (children.length > 0 && selectedChildId) {
      // Validate saved selection exists in children list
      const savedChildExists = children.some((c) => c.id === selectedChildId)
      if (!savedChildExists) {
        setSelectedChildId(children[0].id)
      }
    }
  }, [children, selectedChildId, childrenLoading])

  // Persist selected child to localStorage
  useEffect(() => {
    if (selectedChildId) {
      localStorage.setItem('parentPortal_selectedChildId', selectedChildId)
    }
  }, [selectedChildId])

  // Get game profile for selected child
  const { profile: gameProfile } = useStudentGameProfile(selectedChildId || '')

  // Get payments for selected child
  const { payments, loading: paymentsLoading } = usePaymentsByStudent(selectedChildId || '')

  // Get token transactions for selected child
  const { transactions: tokenTransactions, loading: tokensLoading } = useTokenTransactions({
    studentId: selectedChildId || '',
  })

  // Get notifications from Firestore
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    refresh: refreshNotifications,
  } = useNotificationCenter()

  // Auto-mark notifications as read after 1.5s when sheet is open
  useEffect(() => {
    if (showNotifications && unreadCount > 0) {
      const timer = setTimeout(() => {
        void markAllAsRead()
      }, 1500)
      return () => clearTimeout(timer)
    }
  }, [showNotifications, unreadCount, markAllAsRead])

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { signOut } = useAuth()

  // Find selected child from real data (used for events and notifications)
  const selectedChildForEvents = children.find((c) => c.id === selectedChildId) || children[0]

  // Fetch group for selected child (for schedule display)
  const { groups } = useGroups({ groupName: selectedChildForEvents?.group })

  // Get events for selected child's group
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { events: groupEvents } = useEventsByGroup(selectedChildForEvents?.group || '')

  // Check if homework was logged today (for FAB pulsing)
  const loggedTodayForFab = useMemo(() => {
    if (!gameProfile?.lastHomeworkDate) {
      return false
    }

    const lastDate =
      gameProfile.lastHomeworkDate instanceof Date
        ? gameProfile.lastHomeworkDate
        : 'toDate' in gameProfile.lastHomeworkDate
          ? gameProfile.lastHomeworkDate.toDate()
          : null

    if (!lastDate) {
      return false
    }

    const today = new Date()
    return (
      lastDate.getDate() === today.getDate() &&
      lastDate.getMonth() === today.getMonth() &&
      lastDate.getFullYear() === today.getFullYear()
    )
  }, [gameProfile?.lastHomeworkDate])

  // Check if there's active homework (for FAB pulsing logic)
  const hasActiveHomework = useMemo(() => {
    return (
      selectedChildForEvents?.activeHomework !== null &&
      selectedChildForEvents?.activeHomework !== undefined
    )
  }, [selectedChildForEvents?.activeHomework])

  // Should FAB pulse? Only if there's active homework and not logged today
  const shouldFabPulse = hasActiveHomework && !loggedTodayForFab

  // Find group schedule for selected child (by group name)
  const groupSchedule = useMemo(() => {
    if (!selectedChildForEvents?.group || !groups) {
      return null
    }
    const group = groups.find((g) => g.name === selectedChildForEvents.group)
    return group?.schedule || null
  }, [selectedChildForEvents?.group, groups])

  // Group payments by month
  const paymentsByMonth = useMemo(() => {
    if (!payments || payments.length === 0) {
      return []
    }

    const months: Record<
      string,
      { key: string; label: string; total: number; payments: typeof payments }
    > = {}

    payments.forEach((payment) => {
      const date =
        payment.date instanceof Date
          ? payment.date
          : 'toDate' in payment.date
            ? payment.date.toDate()
            : new Date()

      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      const monthLabel = date.toLocaleDateString('bg-BG', { month: 'long', year: 'numeric' })

      if (!months[monthKey]) {
        months[monthKey] = { key: monthKey, label: monthLabel, total: 0, payments: [] }
      }
      months[monthKey].total += payment.amount
      months[monthKey].payments.push(payment)
    })

    // Sort by date descending (newest first)
    return Object.values(months).sort((a, b) => b.key.localeCompare(a.key))
  }, [payments])

  // Get selected month's payments
  const selectedMonthData = useMemo(() => {
    if (!selectedMonth) {
      return null
    }
    return paymentsByMonth.find((m) => m.key === selectedMonth) || null
  }, [selectedMonth, paymentsByMonth])

  // Calculate pending payment for current month
  const pendingPayment = useMemo(() => {
    if (!selectedChildForEvents?.fee) {
      return { amount: 0, isOverdue: false, isPaid: true, isDueSoon: false }
    }

    const now = new Date()
    now.setHours(0, 0, 0, 0) // Normalize to start of day
    const thisMonth = now.getMonth()
    const thisYear = now.getFullYear()

    const thisMonthPayments =
      payments
        ?.filter((p) => {
          const paymentDate = p.date instanceof Date ? p.date : p.date.toDate()
          return paymentDate.getMonth() === thisMonth && paymentDate.getFullYear() === thisYear
        })
        .reduce((sum, p) => sum + p.amount, 0) || 0

    // Calculate due date - handle both Timestamp and number (day of month)
    let dueDate: Date
    const rawDueDate = selectedChildForEvents.dueDate
    if (rawDueDate instanceof Date) {
      dueDate = new Date(rawDueDate)
    } else if (rawDueDate && typeof rawDueDate === 'object' && 'toDate' in rawDueDate) {
      dueDate = rawDueDate.toDate()
    } else if (typeof rawDueDate === 'number') {
      // Legacy: dueDate is day of month
      dueDate = new Date(thisYear, thisMonth, rawDueDate)
    } else {
      // No due date set - default to end of month (never overdue)
      dueDate = new Date(thisYear, thisMonth + 1, 0)
    }
    dueDate.setHours(0, 0, 0, 0) // Normalize to start of day

    const isPaid = thisMonthPayments >= selectedChildForEvents.fee
    const isOverdue = dueDate < now && !isPaid
    const amountDue = isPaid ? 0 : selectedChildForEvents.fee - thisMonthPayments

    // Check if due within 1 day
    const msPerDay = 24 * 60 * 60 * 1000
    const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / msPerDay)
    const isDueSoon = !isPaid && !isOverdue && daysUntilDue <= 1 && daysUntilDue >= 0

    return { amount: amountDue, isOverdue, isPaid, isDueSoon }
  }, [selectedChildForEvents, payments])

  // Show badge on payment button when attention needed
  const hasPaymentAlert = pendingPayment.isOverdue || pendingPayment.isDueSoon

  // Determine active nav item from route
  const getActiveNav = (): NavItem => {
    const path = location.pathname
    if (path.includes('/history')) {
      return 'history'
    }
    if (path.includes('/chat')) {
      return 'chat'
    }
    if (path.includes('/profile')) {
      return 'profile'
    }
    return 'home'
  }

  const activeNav = getActiveNav()

  // Find selected child from real data
  const selectedChild = children.find((c) => c.id === selectedChildId) || children[0]

  // Enrich selected child with game profile data AND student info
  const enrichedChild = selectedChild
    ? {
        id: selectedChild.id,
        name: selectedChild.name,
        // Student info for display
        group: selectedChild.group,
        // Note: Student doesn't have groupId, use group name for lookup
        studyType: selectedChild.studyType,
        fee: selectedChild.fee,
        dueDate: selectedChild.dueDate,
        status: selectedChild.status,
        // Game profile data
        level: gameProfile?.currentLevel || 1,
        tokens: gameProfile?.tokens || 0,
        streak: gameProfile?.currentStreak || 0,
        pendingTokens: gameProfile?.pendingTokens || 0,
        // Active homework (from Student document)
        activeHomework: selectedChild.activeHomework || null,
      }
    : null

  // Mark notes as read for current child
  const markNotesAsRead = async () => {
    if (!user || !selectedChildId) {
      return
    }

    // Optimistic UI update - immediately hide the badge
    setNotesMarkedAsRead(true)

    try {
      const userRef = doc(db, COLLECTIONS.USERS, user.uid)
      await updateDoc(userRef, {
        [`lastNotesViewedAt.${selectedChildId}`]: serverTimestamp(),
      })
    } catch (error) {
      console.error('Error marking notes as read:', error)
      // Revert optimistic update on error
      setNotesMarkedAsRead(false)
    }
  }

  // Calculate unread notes count
  const unreadNotesCount = useMemo(() => {
    // Optimistic: if notes were marked as read, return 0 immediately
    if (notesMarkedAsRead) {
      return 0
    }

    if (!selectedChildForEvents?.parentNotes || selectedChildForEvents.parentNotes.length === 0) {
      return 0
    }

    // Get last viewed timestamp for this child
    const lastViewed = userData?.lastNotesViewedAt?.[selectedChildId || '']
    if (!lastViewed) {
      // Never viewed - all notes are unread
      return selectedChildForEvents.parentNotes.length
    }

    // Convert Firestore timestamp to Date
    const lastViewedDate = 'toDate' in lastViewed ? lastViewed.toDate() : lastViewed

    // Count notes created after last viewed time
    const unreadCount = selectedChildForEvents.parentNotes.filter((note) => {
      const noteDate =
        note.createdAt instanceof Date
          ? note.createdAt
          : 'toDate' in note.createdAt
            ? note.createdAt.toDate()
            : new Date(0)

      return noteDate > lastViewedDate
    }).length

    return unreadCount
  }, [
    selectedChildForEvents?.parentNotes,
    userData?.lastNotesViewedAt,
    selectedChildId,
    notesMarkedAsRead,
  ])

  // Reset optimistic flag when child changes (new child may have unread notes)
  useEffect(() => {
    setNotesMarkedAsRead(false)
  }, [selectedChildId])

  // Auto-mark notes as read after 1.5s when sheet is open
  useEffect(() => {
    if (showNotes && unreadNotesCount > 0) {
      const timer = setTimeout(() => {
        void markNotesAsRead()
      }, 1500)
      return () => clearTimeout(timer)
    }
  }, [showNotes, unreadNotesCount])

  const handleNavClick = (nav: NavItem) => {
    switch (nav) {
      case 'home':
        navigate('/parent')
        break
      case 'history':
        setShowPayments(true)
        break
      case 'profile':
        setShowProfile(true)
        break
      case 'chat':
        setShowNotes(true) // 📬 Open notes sheet
        void markNotesAsRead() // Mark notes as read when opening
        break
    }
  }

  return (
    <div className="min-h-screen max-h-screen flex flex-col select-none overflow-hidden dark-theme-inputs">
      {/* Animated Background */}
      <SvetlinkiBackground />

      {/* Header */}
      <header className="pt-6 px-4 pb-2 z-20 flex justify-between items-center text-white/90">
        {/* Child Switcher */}
        <button
          onClick={() => setShowChildSwitcher(true)}
          className="flex items-center gap-2 active:scale-95 transition-transform"
          disabled={childrenLoading || children.length === 0}
        >
          <div className="w-8 h-8 rounded-full bg-white/20 overflow-hidden border border-white/30 flex items-center justify-center">
            <span className="text-sm font-bold">
              {childrenLoading ? '...' : enrichedChild?.name?.charAt(0) || '?'}
            </span>
          </div>
          <div className="font-bold text-lg flex items-center gap-1">
            {childrenLoading ? 'Зареждане...' : enrichedChild?.name?.split(' ')[0] || 'Изберете'}
            {children.length > 1 && <ChevronDown className="w-4 h-4 opacity-70" />}
          </div>
        </button>

        {/* Right Actions */}
        <div className="flex gap-4 items-center">
          <button
            onClick={() => setShowNotifications(true)}
            className="relative active:scale-95 transition-transform"
          >
            <Bell className="w-6 h-6" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-orange-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center animate-bounce">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setShowProfile(true)}
            className="active:scale-95 transition-transform"
          >
            <Settings className="w-6 h-6" />
          </button>
        </div>
      </header>

      {/* GDPR Retroactive Consent Banner */}
      {!childrenLoading && childrenWithoutConsent.length > 0 && (
        <div className="mx-4 mt-2 p-4 bg-amber-500/20 border border-amber-500/30 rounded-2xl z-20 relative">
          <div className="flex items-center gap-2 mb-2">
            <Shield className="w-5 h-5 text-amber-400" />
            <span className="text-white font-bold text-sm">Необходимо е вашето съгласие</span>
          </div>
          <p className="text-white/70 text-xs mb-3">
            За да продължим да обработваме данните на вашето дете съгласно ЗЗЛД чл.25в, моля
            потвърдете съгласието си.
          </p>
          <div className="space-y-2 mb-3">
            {CONSENT_PURPOSES.MANDATORY.map((purpose) => (
              <label key={purpose} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentBannerConsents[purpose]}
                  onChange={(e) =>
                    setConsentBannerConsents((prev) => ({ ...prev, [purpose]: e.target.checked }))
                  }
                  className="w-4 h-4 rounded accent-[#FDD649]"
                />
                <span className="text-xs text-white/80">{CONSENT_PURPOSE_LABELS[purpose]}</span>
              </label>
            ))}
            {CONSENT_PURPOSES.OPTIONAL.map((purpose) => (
              <label key={purpose} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentBannerConsents[purpose]}
                  onChange={(e) =>
                    setConsentBannerConsents((prev) => ({ ...prev, [purpose]: e.target.checked }))
                  }
                  className="w-4 h-4 rounded accent-[#FDD649]"
                />
                <span className="text-xs text-white/80">
                  {CONSENT_PURPOSE_LABELS[purpose]}{' '}
                  <span className="text-white/40">(по избор)</span>
                </span>
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <a
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-[#FDD649] hover:underline"
            >
              Политика за поверителност
            </a>
            <button
              onClick={handleConsentBannerSubmit}
              disabled={!allBannerMandatory || submittingConsent}
              className="px-4 py-2 bg-[#FDD649] text-[#1A254F] text-sm font-bold rounded-xl disabled:opacity-50 transition"
            >
              {submittingConsent ? 'Записване...' : 'Приемам'}
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-4 pt-4 pb-28 z-10 relative">
        {childrenLoading ? (
          <ParentHomeSkeleton />
        ) : children.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-white/60 gap-4">
            <UserPlus className="w-16 h-16 opacity-40" />
            <p className="text-lg font-bold">Няма свързани деца</p>
            <button
              onClick={() => navigate('/link-student')}
              className="px-6 py-3 bg-[#FDD649] text-[#1A254F] font-bold rounded-xl"
            >
              Свържи дете
            </button>
          </div>
        ) : (
          <Suspense fallback={<ParentHomeSkeleton />}>
            <Outlet
              context={{
                selectedChildId,
                selectedChild: enrichedChild,
                gameProfile,
                groupSchedule,
              }}
            />
          </Suspense>
        )}
      </main>

      {/* Bottom Navigation */}
      <div className="fixed bottom-0 w-full px-2 pb-6 pt-4 z-50 pointer-events-none">
        <nav className="glass-nav rounded-full h-16 mx-auto max-w-sm flex items-center justify-around shadow-[0_10px_40px_rgba(0,0,0,0.5)] pointer-events-auto">
          {/* Home */}
          <button
            onClick={() => handleNavClick('home')}
            className={`flex flex-col items-center gap-1 transition-all active:scale-95 w-12 ${
              activeNav === 'home' ? 'text-[#FDD649]' : 'text-white/40'
            }`}
          >
            <Home className="w-5 h-5" />
          </button>

          {/* History / Payments */}
          <button
            onClick={() => handleNavClick('history')}
            className={`flex flex-col items-center gap-1 transition-all active:scale-95 w-12 relative ${
              activeNav === 'history' ? 'text-[#FDD649]' : 'text-white/40'
            }`}
          >
            <CreditCard className="w-5 h-5" />
            {hasPaymentAlert && (
              <span
                className={`absolute -top-1 -right-1 w-3 h-3 rounded-full animate-pulse ${
                  pendingPayment.isOverdue ? 'bg-red-500' : 'bg-orange-400'
                }`}
              />
            )}
          </button>

          {/* FAB Button */}
          <div className="relative -top-6">
            <button
              onClick={() => setShowMagicMenu(!showMagicMenu)}
              className={`w-14 h-14 rounded-full bg-gradient-to-tr from-[#FDD649] to-[#E85D26] flex items-center justify-center text-white border-4 border-[#1A254F] active:scale-90 transition-transform ${
                showMagicMenu ? 'rotate-45' : ''
              } ${shouldFabPulse && !showMagicMenu ? 'fab-pulse' : 'shadow-[0_0_20px_rgba(253,214,73,0.4)] hover:shadow-[0_0_30px_rgba(253,214,73,0.6)]'}`}
            >
              <Plus className="w-8 h-8 transition-transform duration-300" />
            </button>
          </div>

          {/* Chat */}
          <button
            onClick={() => handleNavClick('chat')}
            className={`flex flex-col items-center gap-1 transition-all active:scale-95 w-12 relative ${
              activeNav === 'chat' ? 'text-[#FDD649]' : 'text-white/40'
            }`}
          >
            <MessageSquare className="w-5 h-5" />
            {/* Notification badge for unread notes */}
            {unreadNotesCount > 0 && (
              <div
                className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-extrabold"
                style={{
                  background: '#FF4444',
                  boxShadow: '0 0 8px rgba(255, 68, 68, 0.8)',
                  color: 'white',
                  fontFamily: 'Nunito, sans-serif',
                }}
              >
                {unreadNotesCount}
              </div>
            )}
          </button>

          {/* Profile */}
          <button
            onClick={() => handleNavClick('profile')}
            className={`flex flex-col items-center gap-1 transition-all active:scale-95 w-12 ${
              activeNav === 'profile' ? 'text-[#FDD649]' : 'text-white/40'
            }`}
          >
            <User className="w-5 h-5" />
          </button>
        </nav>
      </div>

      {/* Child Switcher Modal - ENHANCED */}
      {showChildSwitcher && children.length > 0 && (
        <div
          className="fixed inset-0 z-[70] flex items-start pt-20 justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setShowChildSwitcher(false)}
        >
          <div
            className="glass-panel w-full max-w-xs rounded-3xl p-5 text-center animate-fade-in bg-[#1A254F]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              className="text-sm font-bold text-white/60 mb-4 uppercase tracking-wider"
              style={{ fontFamily: 'Quicksand, sans-serif' }}
            >
              Избери профил
            </h3>
            <div className="space-y-2">
              {children.map((child) => (
                <ChildSwitcherItem
                  key={child.id}
                  childId={child.id}
                  childName={child.name}
                  isSelected={selectedChildId === child.id}
                  onSelect={() => {
                    setSelectedChildId(child.id)
                    setShowChildSwitcher(false)
                  }}
                />
              ))}
              <div className="pt-3 border-t border-white/10 mt-3">
                <button
                  onClick={() => {
                    setShowChildSwitcher(false)
                    navigate('/link-student')
                  }}
                  className="w-full py-2.5 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all bg-white/10 text-white/70 hover:bg-white/20 hover:text-white"
                  style={{ fontFamily: 'Quicksand, sans-serif' }}
                >
                  <UserPlus className="w-4 h-4" /> Добави дете
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Magic Menu (FAB actions) - ENHANCED */}
      {showMagicMenu && (
        <div
          className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm"
          onClick={() => setShowMagicMenu(false)}
        >
          <div className="absolute bottom-24 left-0 right-0 px-8 flex flex-col gap-3 items-center">
            <button
              onClick={() => {
                setShowMagicMenu(false)
                navigate('/link-student')
              }}
              className="flex items-center gap-4 w-full glass-panel p-4 rounded-2xl active:scale-95 transition-all bg-[#1A254F]/90 animate-slide-up"
              style={{ animationDelay: '0.1s' }}
            >
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0"
                style={{
                  background: 'linear-gradient(135deg, #6E8EF0, #8BA5F5)',
                  boxShadow: '0 0 15px rgba(110, 142, 240, 0.4)',
                }}
              >
                <QrCode className="w-5 h-5 text-white" strokeWidth={2.5} />
              </div>
              <div
                className="font-bold text-lg text-white"
                style={{ fontFamily: 'Quicksand, sans-serif' }}
              >
                Сканирай QR код
              </div>
            </button>
            <button
              onClick={() => {
                setShowMagicMenu(false)
                navigate('/parent/videos')
              }}
              className="flex items-center gap-4 w-full glass-panel p-4 rounded-2xl active:scale-95 transition-all bg-[#1A254F]/90 animate-slide-up"
              style={{ animationDelay: '0.05s' }}
            >
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0"
                style={{
                  background: 'linear-gradient(135deg, #FF6B8A, #FF8C42)',
                  boxShadow: '0 0 15px rgba(255, 107, 138, 0.4)',
                }}
              >
                <Video className="w-5 h-5 text-white" strokeWidth={2.5} />
              </div>
              <div
                className="font-bold text-lg text-white"
                style={{ fontFamily: 'Quicksand, sans-serif' }}
              >
                Видео уроци
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Notifications Sheet - ENHANCED */}
      {showNotifications && (
        <div
          className="fixed inset-0 z-[60] flex items-end bg-black/60 backdrop-blur-sm"
          onClick={() => setShowNotifications(false)}
        >
          <div
            className="w-full bg-[#1A254F] rounded-t-[30px] border-t border-white/20 p-6 pb-24 shadow-2xl glass-panel min-h-[50vh] animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mb-6" />
            <div className="flex items-center justify-between mb-6">
              <h2
                className="text-2xl font-bold text-white flex items-center gap-3"
                style={{ fontFamily: 'Nunito, sans-serif' }}
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{
                    background: 'linear-gradient(135deg, #6E8EF0, #8BA5F5)',
                    boxShadow: '0 0 20px rgba(110, 142, 240, 0.4)',
                  }}
                >
                  <Bell className="w-5 h-5 text-white" strokeWidth={2.5} />
                </div>
                Известия
              </h2>
              <button onClick={() => setShowNotifications(false)}>
                <X className="w-6 h-6 text-white/50 hover:text-white/80 transition-colors" />
              </button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto no-scrollbar">
              {notifications.length > 0 ? (
                notifications.map((notif, index) => {
                  // Map notification type to character theme
                  const getColorTheme = () => {
                    switch (notif.type) {
                      case 'homework_verified':
                      case 'homework':
                        return characterColors[2] // Лъчко (Teal/Green)
                      case 'tokens_awarded':
                        return characterColors[0] // Искрица (Yellow)
                      case 'teacher_note':
                      case 'lesson':
                      case 'event':
                        return characterColors[3] // Сияна (Blue)
                      case 'payment_reminder':
                      case 'payment_overdue':
                        return characterColors[1] // Жара (Orange/Red)
                      default:
                        return characterColors[0] // Искрица (Yellow)
                    }
                  }

                  // Map notification type to icon
                  const getIcon = () => {
                    switch (notif.type) {
                      case 'homework_verified':
                        return Check
                      case 'tokens_awarded':
                        return Coins
                      case 'teacher_note':
                        return MessageSquare
                      case 'lesson':
                      case 'event':
                        return CalendarDays
                      case 'payment_reminder':
                      case 'payment_overdue':
                        return AlertCircle
                      default:
                        return Bell
                    }
                  }

                  const colorTheme = getColorTheme()
                  const IconComponent = getIcon()
                  const doodle = mathDoodles[index % mathDoodles.length]

                  return (
                    <button
                      key={notif.id}
                      onClick={() => {
                        if (!notif.isRead) {
                          void markAsRead(notif.id)
                        }
                      }}
                      className={`relative glass-panel p-4 rounded-2xl overflow-hidden w-full text-left transition-all ${
                        !notif.isRead ? 'ring-2 ring-white/20' : 'opacity-70'
                      }`}
                      style={{
                        borderLeft: `3px solid ${colorTheme.color}`,
                        boxShadow: `0 4px 16px rgba(0, 0, 0, 0.2), 0 0 0 1px ${colorTheme.glow} inset`,
                      }}
                    >
                      {/* Unread indicator */}
                      {!notif.isRead && (
                        <div
                          className="absolute top-3 right-3 w-2 h-2 rounded-full"
                          style={{
                            background: colorTheme.color,
                            boxShadow: `0 0 8px ${colorTheme.color}`,
                          }}
                        />
                      )}

                      {/* Math doodle decoration */}
                      <div
                        className="absolute top-2 right-8 text-xl opacity-10 select-none"
                        style={{
                          color: colorTheme.color,
                          fontFamily: 'Nunito, sans-serif',
                          fontWeight: 900,
                        }}
                      >
                        {doodle}
                      </div>

                      <div className="flex gap-3 relative z-10">
                        <div
                          className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${colorTheme.color}, ${colorTheme.border})`,
                            boxShadow: `0 0 15px ${colorTheme.glow}`,
                          }}
                        >
                          <IconComponent className="w-5 h-5 text-white" strokeWidth={2.5} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div
                            className="font-bold text-white text-sm mb-1"
                            style={{ fontFamily: 'Quicksand, sans-serif' }}
                          >
                            {notif.title}
                          </div>
                          <div
                            className="text-sm text-white/70 leading-snug"
                            style={{ fontFamily: 'Quicksand, sans-serif' }}
                          >
                            {notif.body}
                          </div>
                        </div>
                      </div>
                    </button>
                  )
                })
              ) : (
                <div className="text-center py-12 text-white/40">
                  <div
                    className="w-20 h-20 rounded-full mx-auto mb-4 flex items-center justify-center"
                    style={{
                      background: 'rgba(110, 142, 240, 0.1)',
                      border: '2px dashed rgba(110, 142, 240, 0.3)',
                    }}
                  >
                    <Bell className="w-10 h-10 text-[#6E8EF0]/40" />
                  </div>
                  <p
                    className="font-bold text-white/60"
                    style={{ fontFamily: 'Nunito, sans-serif' }}
                  >
                    Няма нови известия
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* History Sheet (Payments & Token Transactions) - ENHANCED */}
      {showPayments && (
        <div
          className="fixed inset-0 z-[60] flex items-end bg-black/60 backdrop-blur-sm"
          onClick={() => setShowPayments(false)}
        >
          <div
            className="w-full bg-[#1A254F] rounded-t-[30px] border-t border-white/20 p-6 pb-24 shadow-2xl glass-panel min-h-[60vh] max-h-[85vh] animate-slide-up overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mb-6" />
            <div className="flex items-center justify-between mb-4">
              <h2
                className="text-2xl font-bold text-white flex items-center gap-3"
                style={{ fontFamily: 'Nunito, sans-serif' }}
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{
                    background: 'linear-gradient(135deg, #00CDB8, #33D9C7)',
                    boxShadow: '0 0 20px rgba(0, 205, 184, 0.4)',
                  }}
                >
                  <CreditCard className="w-5 h-5 text-white" strokeWidth={2.5} />
                </div>
                История
              </h2>
              <button onClick={() => setShowPayments(false)}>
                <X className="w-6 h-6 text-white/50 hover:text-white/80 transition-colors" />
              </button>
            </div>

            {/* Tabs - ENHANCED */}
            <div className="flex gap-2 mb-4">
              <button
                onClick={() => setHistoryTab('payments')}
                style={{
                  fontFamily: 'Quicksand, sans-serif',
                  ...(historyTab === 'payments' && {
                    background: 'linear-gradient(135deg, #00CDB8, #33D9C7)',
                    boxShadow: '0 0 20px rgba(0, 205, 184, 0.4)',
                  }),
                }}
                className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${
                  historyTab === 'payments'
                    ? 'text-white'
                    : 'bg-white/10 text-white/60 hover:bg-white/20'
                }`}
              >
                <Wallet className="w-4 h-4" />
                Плащания
              </button>
              <button
                onClick={() => setHistoryTab('tokens')}
                style={{
                  fontFamily: 'Quicksand, sans-serif',
                  ...(historyTab === 'tokens' && {
                    background: 'linear-gradient(135deg, #FFD832, #FF8C00)',
                    boxShadow: '0 0 20px rgba(255, 216, 50, 0.4)',
                  }),
                }}
                className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${
                  historyTab === 'tokens'
                    ? 'text-[#1A254F]'
                    : 'bg-white/10 text-white/60 hover:bg-white/20'
                }`}
              >
                <Coins className="w-4 h-4" />
                Токени
              </button>
            </div>

            {/* Selected Child Info */}
            {enrichedChild && (
              <div className="mb-4 p-3 bg-white/5 rounded-xl border border-white/10">
                <p className="text-white/60 text-sm">
                  {historyTab === 'payments' ? 'Плащания за:' : 'Токени за:'}
                </p>
                <p className="text-white font-bold">{enrichedChild.name}</p>
              </div>
            )}

            {/* Payments Tab - Grouped by Month */}
            {historyTab === 'payments' && (
              <>
                {/* Fee Summary Card - Parent-only financial info */}
                {enrichedChild && (
                  <div className="mb-4 p-4 bg-white/5 rounded-2xl border border-white/10">
                    <div className="grid grid-cols-2 gap-3 mb-3">
                      {/* Monthly Fee */}
                      <div>
                        <div className="flex items-center gap-1.5 text-xs text-white/60 mb-1">
                          <Wallet className="w-3 h-3" />
                          <span>Месечна такса</span>
                        </div>
                        <div className="text-xl font-bold text-white">
                          {enrichedChild.fee ? formatCurrency(enrichedChild.fee) : '—'}
                        </div>
                      </div>
                      {/* Due Date */}
                      <div>
                        <div className="flex items-center gap-1.5 text-xs text-white/60 mb-1">
                          <Calendar className="w-3 h-3" />
                          <span>Падеж</span>
                        </div>
                        <div className="text-xl font-bold text-white">
                          {enrichedChild.dueDate
                            ? formatDate(
                                enrichedChild.dueDate instanceof Date
                                  ? enrichedChild.dueDate
                                  : 'toDate' in enrichedChild.dueDate
                                    ? enrichedChild.dueDate.toDate()
                                    : new Date()
                              )
                            : '—'}
                        </div>
                      </div>
                    </div>
                    {/* Payment Status */}
                    <div
                      className={`flex items-center gap-2 p-2.5 rounded-xl ${
                        pendingPayment.isPaid
                          ? 'bg-green-500/20 border border-green-500/30'
                          : pendingPayment.isOverdue
                            ? 'bg-red-500/20 border border-red-500/30'
                            : 'bg-orange-500/20 border border-orange-500/30'
                      }`}
                    >
                      {pendingPayment.isPaid ? (
                        <>
                          <Check className="w-5 h-5 text-green-400" />
                          <span className="font-bold text-green-400">Платено</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle
                            className={`w-5 h-5 ${pendingPayment.isOverdue ? 'text-red-400' : 'text-orange-400'}`}
                          />
                          <span
                            className={`font-bold ${pendingPayment.isOverdue ? 'text-red-400' : 'text-orange-400'}`}
                          >
                            {pendingPayment.isOverdue ? 'Просрочено: ' : 'Дължимо: '}
                            {formatCurrency(pendingPayment.amount)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex-1 overflow-y-auto space-y-3">
                  {paymentsLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="w-8 h-8 border-4 border-[#FDD649] border-t-transparent rounded-full animate-spin" />
                    </div>
                  ) : paymentsByMonth.length > 0 ? (
                    paymentsByMonth.map((month) => (
                      <button
                        key={month.key}
                        onClick={() => setSelectedMonth(month.key)}
                        className="w-full flex items-center gap-4 p-4 bg-white/5 rounded-2xl border border-white/10 hover:bg-white/10 transition-all active:scale-[0.98]"
                      >
                        <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center text-green-400">
                          <Calendar className="w-6 h-6" />
                        </div>
                        <div className="flex-1 text-left">
                          <div className="font-bold text-white capitalize">{month.label}</div>
                          <div className="text-sm text-white/50">
                            {month.payments.length}{' '}
                            {month.payments.length === 1 ? 'плащане' : 'плащания'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-green-400 text-lg">
                            {formatCurrency(month.total)}
                          </div>
                          <ChevronDown className="w-4 h-4 text-white/30 ml-auto -rotate-90" />
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="text-center py-8 text-white/40">
                      <CreditCard className="w-12 h-12 mx-auto mb-3 opacity-40" />
                      <p>Няма записани плащания</p>
                    </div>
                  )}
                </div>

                {/* Total */}
                {payments && payments.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-white/10">
                    <div className="flex justify-between items-center">
                      <span className="text-white/60">Общо платено:</span>
                      <span className="text-xl font-bold text-[#FDD649]">
                        {formatCurrency(payments.reduce((sum, p) => sum + p.amount, 0))}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Tokens Tab */}
            {historyTab === 'tokens' && (
              <>
                <div className="flex-1 overflow-y-auto space-y-3">
                  {tokensLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="w-8 h-8 border-4 border-[#FDD649] border-t-transparent rounded-full animate-spin" />
                    </div>
                  ) : tokenTransactions && tokenTransactions.length > 0 ? (
                    tokenTransactions.map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center gap-4 p-4 bg-white/5 rounded-2xl border border-white/5"
                      >
                        <div
                          className={`w-12 h-12 rounded-full flex items-center justify-center ${
                            tx.amount > 0
                              ? 'bg-green-500/20 text-green-400'
                              : 'bg-red-500/20 text-red-400'
                          }`}
                        >
                          {tx.amount > 0 ? (
                            <TrendingUp className="w-6 h-6" />
                          ) : (
                            <TrendingDown className="w-6 h-6" />
                          )}
                        </div>
                        <div className="flex-1">
                          <div className="font-bold text-white text-sm">
                            {tx.description || tx.type}
                          </div>
                          <div className="text-xs text-white/60 flex items-center gap-2">
                            <Calendar className="w-3 h-3" />
                            {tx.createdAt &&
                              formatDate(
                                tx.createdAt instanceof Date
                                  ? tx.createdAt
                                  : 'toDate' in tx.createdAt
                                    ? tx.createdAt.toDate()
                                    : new Date()
                              )}
                          </div>
                        </div>
                        <div className="text-right">
                          <div
                            className={`font-bold text-lg ${tx.amount > 0 ? 'text-green-400' : 'text-red-400'}`}
                          >
                            {tx.amount > 0 ? '+' : ''}
                            {tx.amount} 🪙
                          </div>
                          <div className="text-xs text-white/40">Баланс: {tx.balance}</div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-white/40">
                      <Coins className="w-12 h-12 mx-auto mb-3 opacity-40" />
                      <p>Няма транзакции с токени</p>
                    </div>
                  )}
                </div>

                {/* Token Summary */}
                {tokenTransactions && tokenTransactions.length > 0 && enrichedChild && (
                  <div className="mt-4 pt-4 border-t border-white/10">
                    <div className="flex justify-between items-center">
                      <span className="text-white/60">Текущ баланс:</span>
                      <span className="text-xl font-bold text-[#FDD649]">
                        {enrichedChild.tokens} 🪙
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Settings Sheet */}
      <ParentSettingsSheet
        isOpen={showProfile}
        onClose={() => setShowProfile(false)}
        linkedChildren={children}
      />

      {/* Month Detail Popup */}
      {selectedMonth && selectedMonthData && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70"
          onClick={() => setSelectedMonth(null)}
        >
          <div
            className="w-full max-w-md bg-[#1A254F] rounded-3xl border border-white/20 shadow-2xl animate-fade-in overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 border-b border-white/10 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-white capitalize">
                  {selectedMonthData.label}
                </h3>
                <p className="text-sm text-white/50">
                  {selectedMonthData.payments.length}{' '}
                  {selectedMonthData.payments.length === 1 ? 'плащане' : 'плащания'}
                </p>
              </div>
              <button
                onClick={() => setSelectedMonth(null)}
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
              >
                <X className="w-5 h-5 text-white/60" />
              </button>
            </div>

            {/* Payments List */}
            <div className="p-4 max-h-[50vh] overflow-y-auto space-y-3">
              {selectedMonthData.payments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/5"
                >
                  <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center text-green-400">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-white text-sm truncate">
                      {payment.article || 'Месечна такса'}
                    </div>
                    <div className="text-xs text-white/50 flex items-center gap-1">
                      {formatDate(payment.date)}
                      <span className="text-white/30">•</span>
                      {payment.method}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-green-400">{formatCurrency(payment.amount)}</div>
                    {payment.amountEUR && (
                      <div className="text-[10px] text-white/40">
                        {formatCurrency(payment.amountEUR, 'EUR')}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Footer - Month Total */}
            <div className="p-4 border-t border-white/10 bg-white/5">
              <div className="flex justify-between items-center">
                <span className="text-white/60 font-medium">Общо за месеца:</span>
                <span className="text-xl font-bold text-[#FDD649]">
                  {formatCurrency(selectedMonthData.total)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 📬 Notes Sheet - Teacher messages to parents */}
      <NotesSheet
        isOpen={showNotes}
        onClose={() => setShowNotes(false)}
        notes={selectedChildForEvents?.parentNotes || []}
        childName={selectedChildForEvents?.name}
      />
    </div>
  )
}
