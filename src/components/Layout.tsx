import { useState, useMemo, lazy, Suspense } from 'react'
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  CreditCard,
  Calendar,
  Percent,
  FileText,
  Menu,
  X,
  LogOut,
  Shield,
  Package,
  AlertTriangle,
  TrendingDown,
  Settings,
  UserCheck,
  BookOpen,
  Archive,
  Plus,
  UserPlus,
  CalendarPlus,
  Search,
  Home,
  QrCode,
  FileBarChart,
  UsersRound,
  MoreHorizontal,
  Gamepad2,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { useFeaturePermissions } from '@/hooks/useFeaturePermissions'
import { useLabels } from '@/hooks/useLabels'
import { useSettings } from '@/hooks/useSettings'
import { useViewAs } from '@/hooks/useViewAs'
import { useStudents } from '@/hooks/useStudents'
import { useParents } from '@/hooks/useParents'
import { useGroups } from '@/hooks/useGroups'
import { useDebounce } from '@/hooks/useDebounce'
import { isAdmin, getRoleDisplayName, getRoleBadgeColor } from '@/utils/permissions'
import { triggerHaptic } from '@/utils/touchGestures'
import { FeatureName } from '@/types'
import ViewAsSwitcher from './admin/ViewAsSwitcher'
import { NotificationBell } from './notifications'

// Lazy load modal components - only loaded when user opens Add menu
const StudentModal = lazy(() => import('./StudentModal'))
const PaymentModal = lazy(() => import('./PaymentModal'))
const HomeworkModal = lazy(() => import('./HomeworkModal'))
const EventModal = lazy(() => import('./EventModal'))
const ExpenseModal = lazy(() => import('./ExpenseModal'))
const InventoryModal = lazy(() => import('./InventoryModal'))
const GroupModal = lazy(() => import('./GroupModal'))
const ParentModal = lazy(() => import('./ParentModal'))
const DiscountModal = lazy(() => import('./DiscountModal'))
const StudentProfileModal = lazy(() => import('./StudentProfileModal'))

// Navigation item type
interface NavItem {
  name: string
  href: string
  icon: any
  roles: string[]
  feature?: FeatureName // Optional feature name for permission check
}

// Main navigation items generator (Admin & Teacher)
const getMainNavigation = (labels: any): NavItem[] => [
  {
    name: labels?.navigation.dashboard,
    href: '/dashboard',
    icon: LayoutDashboard,
    roles: ['admin', 'teacher'],
    feature: 'dashboard',
  },
  {
    name: labels?.navigation.students,
    href: '/students',
    icon: Users,
    roles: ['admin', 'teacher'],
    feature: 'students',
  },
  {
    name: labels?.navigation.groups,
    href: '/groups',
    icon: Users,
    roles: ['admin', 'teacher'],
    feature: 'groups',
  },
  {
    name: labels?.navigation.homework,
    href: '/homework',
    icon: BookOpen,
    roles: ['admin', 'teacher'],
    feature: 'homework',
  },
  {
    name: labels?.navigation.parents,
    href: '/parents',
    icon: Users,
    roles: ['admin', 'teacher'],
    feature: 'parents',
  },
  {
    name: labels?.navigation.payments,
    href: '/payments',
    icon: CreditCard,
    roles: ['admin', 'teacher', 'parent'],
    feature: 'payments',
  },
  {
    name: labels?.navigation.expenses,
    href: '/expenses',
    icon: TrendingDown,
    roles: ['admin', 'teacher'],
    feature: 'expenses',
  },
  {
    name: labels?.navigation.inventory,
    href: '/inventory',
    icon: Package,
    roles: ['admin', 'teacher'],
    feature: 'inventory',
  },
  {
    name: labels?.navigation.attendance,
    href: '/attendance',
    icon: UserCheck,
    roles: ['admin', 'teacher'],
    feature: 'attendance',
  },
  {
    name: labels?.navigation.events,
    href: '/events',
    icon: Calendar,
    roles: ['admin', 'teacher', 'parent'],
    feature: 'events',
  },
  {
    name: labels?.navigation.gameCenter,
    href: '/game-center',
    icon: Gamepad2,
    roles: ['admin', 'teacher'],
    feature: 'game-center',
  },
  {
    name: labels?.navigation.discounts,
    href: '/discounts',
    icon: Percent,
    roles: ['admin', 'teacher'],
    feature: 'discounts',
  },
  {
    name: labels?.navigation.reports,
    href: '/reports',
    icon: FileText,
    roles: ['admin', 'teacher'],
    feature: 'reports',
  },
  {
    name: labels?.navigation.errors,
    href: '/errors',
    icon: AlertTriangle,
    roles: ['admin', 'teacher'],
    feature: 'errors',
  },
]

// Parent-specific navigation generator
const getParentNavigation = (labels: any): NavItem[] => [
  {
    name: labels?.navigation.dashboard,
    href: '/dashboard',
    icon: LayoutDashboard,
    roles: ['parent'],
    feature: 'dashboard',
  },
  {
    name: labels?.navigation.myChildren,
    href: '/my-children',
    icon: Users,
    roles: ['parent'],
    feature: 'my-children',
  },
  {
    name: labels?.navigation.payments,
    href: '/payments',
    icon: CreditCard,
    roles: ['parent'],
    feature: 'payments',
  },
  {
    name: labels?.navigation.events,
    href: '/events',
    icon: Calendar,
    roles: ['parent'],
    feature: 'events',
  },
]

// Admin-only navigation generator
const getAdminNavigation = (labels: any): NavItem[] => [
  {
    name: 'Административни настройки',
    href: '/administrative-settings',
    icon: Settings,
    roles: ['admin'],
  },
  { name: 'Архив на изтрити ученици', href: '/archive', icon: Archive, roles: ['admin'] },
]

export default function Layout() {
  const { userData, signOut, loading: authLoading } = useAuth()
  const { total, hasNotifications } = useNotifications()
  const { hasFeatureAccess, loading: permissionsLoading } = useFeaturePermissions()
  const { labels } = useLabels()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [fabOpen, setFabOpen] = useState(false)
  const [addMenuOpen, setAddMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const debouncedSearch = useDebounce(searchQuery, 300) // Debounce search for performance

  // Modal states for direct opening from Add menu
  const [studentModalOpen, setStudentModalOpen] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [homeworkModalOpen, setHomeworkModalOpen] = useState(false)
  const [eventModalOpen, setEventModalOpen] = useState(false)
  const [expenseModalOpen, setExpenseModalOpen] = useState(false)
  const [inventoryModalOpen, setInventoryModalOpen] = useState(false)
  const [groupModalOpen, setGroupModalOpen] = useState(false)
  const [parentModalOpen, setParentModalOpen] = useState(false)
  const [discountModalOpen, setDiscountModalOpen] = useState(false)

  // Search result selection (for opening profile modal)
  const [selectedStudent, setSelectedStudent] = useState<(typeof students)[0] | null>(null)

  const location = useLocation()
  const navigate = useNavigate()

  // Load system settings for logo (HIGH PRIORITY FIX: Extracted direct Firestore query)
  const { settings } = useSettings()

  // View As functionality
  const { getEffectiveRole, isViewingAs } = useViewAs()

  // Data for global search (uses TanStack Query cache)
  const { students } = useStudents()
  const { parents } = useParents()
  const { groups } = useGroups()

  // Global search results (uses debounced value to reduce re-renders)
  const searchResults = useMemo(() => {
    const q = debouncedSearch.toLowerCase().trim()
    if (q.length < 2) {
      return { students: [], parents: [], groups: [] }
    }

    const filteredStudents = (students || [])
      .filter(
        (s) =>
          s.name?.toLowerCase().includes(q) ||
          s.group?.toLowerCase().includes(q) ||
          s.studentCode?.toLowerCase().includes(q) ||
          s.studyType?.toLowerCase().includes(q) ||
          s.notes?.toLowerCase().includes(q)
      )
      .slice(0, 5)

    const filteredParents = (parents || [])
      .filter(
        (p) =>
          p.name?.toLowerCase().includes(q) ||
          p.email?.toLowerCase().includes(q) ||
          p.phone?.toLowerCase().includes(q)
      )
      .slice(0, 5)

    const filteredGroups = (groups || [])
      .filter((g) => g.name?.toLowerCase().includes(q) || g.teacherName?.toLowerCase().includes(q))
      .slice(0, 5)

    return {
      students: filteredStudents,
      parents: filteredParents,
      groups: filteredGroups,
    }
  }, [debouncedSearch, students, parents, groups])

  // Get effective role (actual role or view-as role for admins)
  const actualRole = userData?.role || 'parent'
  const userRole = getEffectiveRole(actualRole)

  // Generate navigation items with labels
  const mainNavigation = getMainNavigation(labels)
  const parentNavigation = getParentNavigation(labels)
  const adminNavigation = getAdminNavigation(labels)

  // Filter navigation based on user role and feature permissions
  const getNavigation = () => {
    if (userRole === 'parent') {
      // Filter parent navigation by feature permissions
      return parentNavigation?.filter((item) => {
        if (!item?.feature) {
          return true
        } // No feature check needed
        return hasFeatureAccess(item?.feature, userRole)
      })
    }

    // For admin and teacher, filter by role AND feature permissions
    const nav = mainNavigation?.filter((item) => {
      // First check if role is allowed
      if (!item?.roles.includes(userRole)) {
        return false
      }

      // Then check feature permission (admins always pass this check)
      if (!item?.feature) {
        return true
      } // No feature check needed (e?.g., Settings)
      return hasFeatureAccess(item?.feature, userRole)
    })

    if (userRole === 'admin') {
      return [...nav, ...adminNavigation]
    }

    return nav
  }

  const navigation = getNavigation()

  // Mobile navigation also filtered by role
  const getMobileNavigation = () => {
    if (userRole === 'parent') {
      return [
        { name: 'Начало', href: '/dashboard', icon: Home, type: 'link' },
        { name: 'Търси', href: '#search', icon: Search, type: 'search' },
        { name: 'Деца', href: '/my-children', icon: Users, type: 'link' },
        { name: labels?.navigation.payments, href: '/payments', icon: CreditCard, type: 'link' },
      ]
    }

    return [
      { name: 'Начало', href: '/dashboard', icon: Home, type: 'link' },
      { name: 'Търси', href: '#search', icon: Search, type: 'search' },
      { name: '', href: '#fab', icon: Plus, type: 'fab' },
      { name: labels?.navigation.payments, href: '/payments', icon: CreditCard, type: 'link' },
      { name: 'Още', href: '#add', icon: MoreHorizontal, type: 'add' },
    ]
  }

  const mobileNavigation = getMobileNavigation()

  // FAB shortcuts - NAVIGATION ONLY (hard-to-reach pages)
  const fabShortcuts = [
    {
      label: 'QR код',
      description: 'Покажи QR за ученик',
      icon: QrCode,
      color: 'bg-indigo-500',
      onClick: () => {
        setFabOpen(false)
        navigate('/students', { state: { showQrCodes: true } })
      },
    },
    {
      label: 'Групи',
      description: 'Управление на класове',
      icon: UsersRound,
      color: 'bg-cyan-500',
      onClick: () => {
        setFabOpen(false)
        navigate('/groups')
      },
    },
    {
      label: 'Присъствия',
      description: 'Отбелязване',
      icon: UserCheck,
      color: 'bg-teal-500',
      onClick: () => {
        setFabOpen(false)
        navigate('/attendance')
      },
    },
    {
      label: 'Отчети',
      description: 'Справки и статистики',
      icon: FileBarChart,
      color: 'bg-slate-600',
      onClick: () => {
        setFabOpen(false)
        navigate('/reports')
      },
    },
  ]

  // ALL ADD ACTIONS - Every modal in the app (opens modals directly)
  const allAddActions = [
    {
      label: 'Ученик',
      icon: UserPlus,
      color: 'bg-blue-500',
      onClick: () => {
        setAddMenuOpen(false)
        setStudentModalOpen(true)
      },
    },
    {
      label: 'Плащане',
      icon: CreditCard,
      color: 'bg-emerald-500',
      onClick: () => {
        setAddMenuOpen(false)
        setPaymentModalOpen(true)
      },
    },
    {
      label: 'Домашно',
      icon: BookOpen,
      color: 'bg-orange-500',
      onClick: () => {
        setAddMenuOpen(false)
        setHomeworkModalOpen(true)
      },
    },
    {
      label: 'Събитие',
      icon: CalendarPlus,
      color: 'bg-violet-500',
      onClick: () => {
        setAddMenuOpen(false)
        setEventModalOpen(true)
      },
    },
    {
      label: 'Разход',
      icon: TrendingDown,
      color: 'bg-red-500',
      onClick: () => {
        setAddMenuOpen(false)
        setExpenseModalOpen(true)
      },
    },
    {
      label: 'Инвентар',
      icon: Package,
      color: 'bg-amber-600',
      onClick: () => {
        setAddMenuOpen(false)
        setInventoryModalOpen(true)
      },
    },
    {
      label: 'Група',
      icon: UsersRound,
      color: 'bg-cyan-600',
      onClick: () => {
        setAddMenuOpen(false)
        setGroupModalOpen(true)
      },
    },
    {
      label: 'Родител',
      icon: Users,
      color: 'bg-pink-500',
      onClick: () => {
        setAddMenuOpen(false)
        setParentModalOpen(true)
      },
    },
    {
      label: 'Отстъпка',
      icon: Percent,
      color: 'bg-purple-500',
      onClick: () => {
        setAddMenuOpen(false)
        setDiscountModalOpen(true)
      },
    },
  ]

  const handleSignOut = async () => {
    triggerHaptic('medium')
    await signOut()
  }

  // 🔧 FIX: Wait for auth data to load before rendering
  // This prevents the race condition where userData.role is undefined during navigation
  if (authLoading || !userData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-cream-50 via-cream-100 to-cream-200">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-600">Зареждане...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-cream-50 via-cream-100 to-cream-200 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0 transition-colors duration-300 overflow-x-hidden">
      {/* Skip link for keyboard navigation */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-indigo-600 focus:text-white focus:rounded-lg focus:shadow-lg focus:outline-none"
      >
        Прескочи към съдържанието
      </a>

      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/70 z-40 lg:hidden backdrop-blur-sm"
          role="presentation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Desktop Sidebar */}
      <aside
        className={`fixed top-0 left-0 h-full w-64 bg-white border-r border-cream-400 z-50 transform transition-transform duration-300 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0`}
      >
        {/* Logo */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-cream-400">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-yellow-500 rounded-xl flex items-center justify-center overflow-hidden">
              {settings?.schoolLogo ? (
                <img
                  src={settings?.schoolLogo}
                  alt="School Logo"
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <span className="text-2xl">💡</span>
              )}
            </div>
            <div>
              <h1 className="font-bold text-gray-900">{settings?.schoolName || 'Светлинки'}</h1>
              <p className="text-xs text-gray-500">CRM System</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {/* Notification Bell (Desktop) */}
            <div className="hidden lg:block">
              <NotificationBell />
            </div>
            <button
              onClick={() => {
                triggerHaptic('tap')
                setSidebarOpen(false)
              }}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-cream-200 rounded-lg transition-colors text-gray-500"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto scrollbar-thin h-[calc(100dvh-180px)]">
          {navigation?.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item?.name}
                to={item?.href}
                end={item.href === '/dashboard'}
                onClick={() => {
                  triggerHaptic('light')
                  setSidebarOpen(false)
                }}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all touch-manipulation min-h-[44px] ${
                    isActive
                      ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-900 shadow-lg shadow-amber-500/20'
                      : 'text-gray-700 hover:bg-cream-200 active:bg-cream-300'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span className="flex-1">{item?.name}</span>
                {/* Show notification badge for "Моите деца" */}
                {item.href === '/my-children' && hasNotifications && (
                  <span className="ml-auto px-2 py-0.5 bg-red-500 text-white text-xs font-bold rounded-full min-w-[20px] text-center">
                    {total}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* User info & logout */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-cream-400 bg-white">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center text-white font-bold">
              {userData?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">
                {userData?.name || 'User'}
              </p>
              <div className="flex items-center gap-2">
                <p className="text-xs text-gray-500 truncate">{userData?.email}</p>
                <span className="px-2 py-0.5 text-xs font-medium bg-cream-200 text-gray-700 rounded-full">
                  {getRoleDisplayName(userRole)}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="w-full flex items-center justify-start gap-2 px-4 py-2 rounded-xl text-gray-700 hover:bg-cream-200 transition touch-manipulation"
          >
            <LogOut className="w-5 h-5" />
            Изход
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-64 lg:h-screen lg:flex lg:flex-col">
        {/* Mobile header */}
        <header className="lg:hidden h-14 bg-white border-b border-cream-400 flex items-center px-4 sticky top-0 z-30 safe-area-inset-top">
          <button
            onClick={() => {
              triggerHaptic('tap')
              setSidebarOpen(true)
            }}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-cream-200 rounded-lg active:bg-cream-300 touch-manipulation -ml-2 text-gray-700"
          >
            <Menu className="w-6 h-6" />
          </button>
          <div className="flex-1 flex items-center justify-center gap-2">
            {settings?.schoolLogo ? (
              <img
                src={settings?.schoolLogo}
                alt="School Logo"
                className="w-8 h-8 object-contain"
              />
            ) : (
              <span className="text-xl">💡</span>
            )}
            <span className="font-bold text-gray-900">
              {settings?.schoolName || 'Светлинки'} CRM
            </span>
          </div>
          {/* Notification Bell */}
          <NotificationBell compact />
        </header>

        {/* Page content */}
        <main
          id="main-content"
          className="min-h-[calc(100dvh-3.5rem-4rem)] lg:flex-1 lg:overflow-y-auto lg:min-h-0"
        >
          {/* View As Switcher (only for admins) */}
          {actualRole === 'admin' && (
            <div className="p-4 bg-cream-100 border-b border-cream-400">
              <ViewAsSwitcher />
            </div>
          )}

          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-cream-400 z-40 safe-area-inset-bottom">
        <div
          className={`grid h-16 ${mobileNavigation.length === 4 ? 'grid-cols-4' : 'grid-cols-5'}`}
        >
          {mobileNavigation?.map((item, index) => {
            const Icon = item.icon
            const isActive = location.pathname === item?.href

            // Center FAB button - raised, prominent (NAVIGATION)
            if (item.type === 'fab') {
              return (
                <button
                  key="fab"
                  onClick={() => {
                    triggerHaptic('tap')
                    setFabOpen(true)
                  }}
                  className="flex items-center justify-center touch-manipulation -mt-4"
                >
                  <div
                    className={`w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-all active:scale-95 ${
                      fabOpen
                        ? 'bg-amber-500 shadow-amber-500/30'
                        : 'bg-gradient-to-br from-indigo-500 to-violet-600 shadow-indigo-500/30'
                    }`}
                  >
                    <Plus className="w-7 h-7 text-white" />
                  </div>
                </button>
              )
            }

            // Search button - opens search overlay
            if (item.type === 'search') {
              return (
                <button
                  key="search"
                  onClick={() => {
                    triggerHaptic('tap')
                    setSearchOpen(true)
                  }}
                  className={`flex flex-col items-center justify-center gap-1 touch-manipulation transition-colors min-h-[56px] ${
                    searchOpen ? 'text-amber-600' : 'text-gray-500 active:bg-cream-200'
                  }`}
                >
                  <Search className="w-5 h-5" />
                  <span className="text-xs font-medium">{item?.name}</span>
                </button>
              )
            }

            // Add button - opens ALL add actions (More menu)
            if (item.type === 'add') {
              return (
                <button
                  key="add"
                  onClick={() => {
                    triggerHaptic('tap')
                    setAddMenuOpen(true)
                  }}
                  className={`flex flex-col items-center justify-center gap-1 touch-manipulation transition-colors min-h-[56px] ${
                    addMenuOpen ? 'text-amber-600' : 'text-gray-500 active:bg-cream-200'
                  }`}
                >
                  <MoreHorizontal className="w-5 h-5" />
                  <span className="text-xs font-medium">{item?.name}</span>
                </button>
              )
            }

            // Regular navigation link
            return (
              <NavLink
                key={item?.name || index}
                to={item?.href}
                onClick={() => triggerHaptic('tap')}
                className={`flex flex-col items-center justify-center gap-1 touch-manipulation transition-colors min-h-[56px] ${
                  isActive ? 'text-amber-600' : 'text-gray-500 active:bg-cream-200'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {/* Show notification badge for "Деца" (my-children) */}
                  {item.href === '/my-children' && hasNotifications && (
                    <span className="absolute -top-2 -right-2 px-1.5 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[16px] text-center">
                      {total}
                    </span>
                  )}
                </div>
                <span className="text-xs font-medium">{item?.name}</span>
              </NavLink>
            )
          })}
        </div>
      </nav>

      {/* FAB Bottom Sheet - NAVIGATION SHORTCUTS */}
      {fabOpen && (
        <>
          <div
            className="lg:hidden fixed inset-0 bg-black/50 z-50 backdrop-blur-sm animate-fade-in"
            role="presentation"
            onClick={() => setFabOpen(false)}
          />
          <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white rounded-t-3xl shadow-2xl safe-area-inset-bottom animate-slide-up">
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-10 h-1 bg-gray-300 rounded-full" />
            </div>
            <div className="px-6 pb-3">
              <h3 className="text-lg font-bold text-gray-900">Бърз достъп</h3>
              <p className="text-sm text-gray-500">Къде искате да отидете?</p>
            </div>
            <div className="px-4 pb-4 grid grid-cols-2 gap-3">
              {fabShortcuts.map((shortcut) => {
                const Icon = shortcut.icon
                return (
                  <button
                    key={shortcut.label}
                    onClick={() => {
                      triggerHaptic('medium')
                      shortcut.onClick()
                    }}
                    className="flex flex-col items-center gap-2 p-4 rounded-2xl bg-gray-50 hover:bg-gray-100 active:scale-95 transition-all touch-manipulation"
                  >
                    <div className={`p-3 rounded-xl ${shortcut.color} text-white shadow-lg`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="text-center">
                      <span className="text-sm font-medium text-gray-700 block">
                        {shortcut.label}
                      </span>
                      <span className="text-xs text-gray-400">{shortcut.description}</span>
                    </div>
                  </button>
                )
              })}
            </div>
            <div className="px-4 pb-4">
              <button
                onClick={() => setFabOpen(false)}
                className="w-full py-3 rounded-xl bg-gray-100 text-gray-600 font-medium hover:bg-gray-200 active:scale-[0.98] transition-all touch-manipulation"
              >
                Затвори
              </button>
            </div>
          </div>
        </>
      )}

      {/* ADD MENU Bottom Sheet - ALL ADD MODALS */}
      {addMenuOpen && (
        <>
          <div
            className="lg:hidden fixed inset-0 bg-black/50 z-50 backdrop-blur-sm animate-fade-in"
            role="presentation"
            onClick={() => setAddMenuOpen(false)}
          />
          <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white rounded-t-3xl shadow-2xl safe-area-inset-bottom animate-slide-up max-h-[80vh] flex flex-col">
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-10 h-1 bg-gray-300 rounded-full" />
            </div>
            <div className="px-6 pb-3">
              <h3 className="text-lg font-bold text-gray-900">Добави ново</h3>
              <p className="text-sm text-gray-500">Изберете какво искате да добавите</p>
            </div>
            {/* Scrollable grid for all add actions */}
            <div className="px-4 pb-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-3 gap-3">
                {allAddActions.map((action) => {
                  const Icon = action.icon
                  return (
                    <button
                      key={action.label}
                      onClick={() => {
                        triggerHaptic('medium')
                        action.onClick()
                      }}
                      className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-gray-50 hover:bg-gray-100 active:scale-95 transition-all touch-manipulation"
                    >
                      <div className={`p-2.5 rounded-xl ${action.color} text-white shadow-md`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-medium text-gray-700 text-center">
                        {action.label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
            {/* Full Menu Link */}
            <div className="px-4 pb-2 border-t border-gray-100 pt-3">
              <button
                onClick={() => {
                  setAddMenuOpen(false)
                  setSidebarOpen(true)
                }}
                className="w-full py-2.5 rounded-xl bg-indigo-50 text-indigo-600 font-medium hover:bg-indigo-100 active:scale-[0.98] transition-all touch-manipulation flex items-center justify-center gap-2"
              >
                <Menu className="w-4 h-4" />
                Пълно меню
              </button>
            </div>
            <div className="px-4 pb-4">
              <button
                onClick={() => setAddMenuOpen(false)}
                className="w-full py-3 rounded-xl bg-gray-100 text-gray-600 font-medium hover:bg-gray-200 active:scale-[0.98] transition-all touch-manipulation"
              >
                Затвори
              </button>
            </div>
          </div>
        </>
      )}

      {/* Search Overlay */}
      {searchOpen && (
        <>
          <div
            className="lg:hidden fixed inset-0 bg-black/50 z-50 backdrop-blur-sm animate-fade-in"
            role="presentation"
            onClick={() => {
              setSearchOpen(false)
              setSearchQuery('')
            }}
          />
          <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-white safe-area-inset-top animate-slide-down">
            <div className="p-4">
              <div className="flex items-center gap-3">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Търси ученици, плащания, събития..."
                    autoFocus
                    className="w-full pl-10 pr-4 py-3 bg-gray-100 rounded-xl text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <button
                  onClick={() => {
                    setSearchOpen(false)
                    setSearchQuery('')
                  }}
                  className="px-4 py-3 text-gray-600 font-medium"
                >
                  Откажи
                </button>
              </div>
              {/* Search Results */}
              {searchQuery.length >= 2 ? (
                <div className="mt-4 max-h-[60vh] overflow-y-auto">
                  {/* Students */}
                  {searchResults.students.length > 0 && (
                    <div className="mb-4">
                      <p className="text-xs font-medium text-gray-400 uppercase mb-2 flex items-center gap-2">
                        <Users className="w-3 h-3" /> Ученици
                      </p>
                      <div className="space-y-1">
                        {searchResults.students.map((student) => (
                          <button
                            key={student.id}
                            onClick={() => {
                              setSelectedStudent(student)
                              setSearchOpen(false)
                              setSearchQuery('')
                            }}
                            className="w-full text-left p-3 bg-gray-50 hover:bg-indigo-50 rounded-xl transition-colors"
                          >
                            <p className="font-medium text-gray-900">{student.name}</p>
                            <p className="text-sm text-gray-500">
                              {student.group || 'Без група'} • {student.studyType}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Parents */}
                  {searchResults.parents.length > 0 && (
                    <div className="mb-4">
                      <p className="text-xs font-medium text-gray-400 uppercase mb-2 flex items-center gap-2">
                        <UserCheck className="w-3 h-3" /> Родители
                      </p>
                      <div className="space-y-1">
                        {searchResults.parents.map((parent) => (
                          <button
                            key={parent.id}
                            onClick={() => {
                              setSearchOpen(false)
                              setSearchQuery('')
                              navigate('/parents', { state: { highlightParentId: parent.id } })
                            }}
                            className="w-full text-left p-3 bg-gray-50 hover:bg-emerald-50 rounded-xl transition-colors"
                          >
                            <p className="font-medium text-gray-900">
                              {parent.name || parent.email}
                            </p>
                            <p className="text-sm text-gray-500">
                              {parent.email} {parent.phone && `• ${parent.phone}`}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Groups */}
                  {searchResults.groups.length > 0 && (
                    <div className="mb-4">
                      <p className="text-xs font-medium text-gray-400 uppercase mb-2 flex items-center gap-2">
                        <UsersRound className="w-3 h-3" /> Групи
                      </p>
                      <div className="space-y-1">
                        {searchResults.groups.map((group) => (
                          <button
                            key={group.id}
                            onClick={() => {
                              setSearchOpen(false)
                              setSearchQuery('')
                              navigate('/groups', { state: { highlightGroupId: group.id } })
                            }}
                            className="w-full text-left p-3 bg-gray-50 hover:bg-cyan-50 rounded-xl transition-colors"
                          >
                            <p className="font-medium text-gray-900">{group.name}</p>
                            <p className="text-sm text-gray-500">
                              {group.teacherName || 'Без учител'}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* No results */}
                  {searchResults.students.length === 0 &&
                    searchResults.parents.length === 0 &&
                    searchResults.groups.length === 0 && (
                      <div className="text-center py-8 text-gray-500">
                        <Search className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p>Няма резултати за "{searchQuery}"</p>
                      </div>
                    )}
                </div>
              ) : (
                <div className="mt-4">
                  <p className="text-xs font-medium text-gray-400 uppercase mb-2">Бързо търсене</p>
                  <div className="flex flex-wrap gap-2">
                    {['Ученици', 'Плащания', 'Групи', 'Домашни'].map((term) => (
                      <button
                        key={term}
                        onClick={() => {
                          setSearchOpen(false)
                          navigate(
                            `/${term === 'Ученици' ? 'students' : term === 'Плащания' ? 'payments' : term === 'Групи' ? 'groups' : 'homework'}`
                          )
                        }}
                        className="px-3 py-1.5 bg-gray-100 rounded-full text-sm text-gray-600 hover:bg-gray-200"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ============================================= */}
      {/* MODAL COMPONENTS - Lazy loaded from Add menu */}
      {/* ============================================= */}
      <Suspense fallback={null}>
        {studentModalOpen && <StudentModal onClose={() => setStudentModalOpen(false)} />}

        {paymentModalOpen && <PaymentModal onClose={() => setPaymentModalOpen(false)} />}

        {homeworkModalOpen && <HomeworkModal onClose={() => setHomeworkModalOpen(false)} />}

        {eventModalOpen && <EventModal onClose={() => setEventModalOpen(false)} />}

        {expenseModalOpen && <ExpenseModal onClose={() => setExpenseModalOpen(false)} />}

        {inventoryModalOpen && <InventoryModal onClose={() => setInventoryModalOpen(false)} />}

        {groupModalOpen && <GroupModal onClose={() => setGroupModalOpen(false)} />}

        {parentModalOpen && <ParentModal onClose={() => setParentModalOpen(false)} />}

        {discountModalOpen && <DiscountModal onClose={() => setDiscountModalOpen(false)} />}

        {/* Search Result Modals */}
        {selectedStudent && (
          <StudentProfileModal
            student={selectedStudent}
            onClose={() => setSelectedStudent(null)}
            onEdit={() => {
              setSelectedStudent(null)
              // Navigate to students page with edit mode
              navigate('/students', { state: { editStudentId: selectedStudent.id } })
            }}
            onPay={() => {
              setSelectedStudent(null)
              setPaymentModalOpen(true)
            }}
          />
        )}
      </Suspense>
    </div>
  )
}
