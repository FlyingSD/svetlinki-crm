import { useState, useMemo } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import {
  Home,
  Search,
  Plus,
  CreditCard,
  MoreHorizontal,
  Users,
  QrCode,
  UsersRound,
  UserCheck,
  FileBarChart,
  UserPlus,
  BookOpen,
  CalendarPlus,
  TrendingDown,
  Package,
  Percent,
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
import { triggerHaptic } from '@/utils/touchGestures'
import type { Student } from '@/types'
import ViewAsSwitcher from './admin/ViewAsSwitcher'
import {
  getMainNavigation,
  getParentNavigation,
  getAdminNavigation,
} from './layout/layoutNavigation'
import { useLayoutModals, LayoutModals } from './layout/useLayoutModals'
import { LayoutSidebar } from './layout/LayoutSidebar'
import { LayoutMobileHeader } from './layout/LayoutMobileHeader'
import { LayoutMobileNav } from './layout/LayoutMobileNav'
import type { MobileNavItem } from './layout/LayoutMobileNav'
import { LayoutFabSheet } from './layout/LayoutFabSheet'
import type { FabShortcut } from './layout/LayoutFabSheet'
import { LayoutAddMenu } from './layout/LayoutAddMenu'
import type { AddAction } from './layout/LayoutAddMenu'
import { LayoutSearchOverlay } from './layout/LayoutSearchOverlay'

export default function Layout() {
  const { userData, signOut, loading: authLoading } = useAuth()
  const { total, hasNotifications } = useNotifications()
  const { hasFeatureAccess } = useFeaturePermissions()
  const { labels } = useLabels()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [fabOpen, setFabOpen] = useState(false)
  const [addMenuOpen, setAddMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const debouncedSearch = useDebounce(searchQuery, 300)

  const modals = useLayoutModals()
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null)

  const navigate = useNavigate()

  const { settings } = useSettings()
  const { getEffectiveRole } = useViewAs()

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
  const actualRole = userData?.role
  const userRole = actualRole ? getEffectiveRole(actualRole) : null

  // Generate navigation items with labels
  const mainNavigation = getMainNavigation(labels)
  const parentNavigation = getParentNavigation(labels)
  const adminNavigation = getAdminNavigation(labels)

  // Filter navigation based on user role and feature permissions
  const getNavigation = () => {
    if (userRole === 'parent') {
      return parentNavigation?.filter((item) => {
        if (!item?.feature) {
          return true
        }
        return hasFeatureAccess(item?.feature, userRole)
      })
    }

    const nav = mainNavigation?.filter((item) => {
      if (!item?.roles.includes(userRole!)) {
        return false
      }
      if (!item?.feature) {
        return true
      }
      return hasFeatureAccess(item?.feature, userRole!)
    })

    if (userRole === 'admin') {
      return [...nav, ...adminNavigation]
    }

    return nav
  }

  const navigation = getNavigation()

  // Mobile navigation also filtered by role
  const getMobileNavigation = (): MobileNavItem[] => {
    if (userRole === 'parent') {
      return [
        { name: 'Начало', href: '/dashboard', icon: Home, type: 'link' },
        { name: 'Търси', href: '#search', icon: Search, type: 'search' },
        { name: 'Деца', href: '/my-children', icon: Users, type: 'link' },
        {
          name: labels?.navigation.payments ?? '',
          href: '/payments',
          icon: CreditCard,
          type: 'link',
        },
      ]
    }

    return [
      { name: 'Начало', href: '/dashboard', icon: Home, type: 'link' },
      { name: 'Търси', href: '#search', icon: Search, type: 'search' },
      { name: '', href: '#fab', icon: Plus, type: 'fab' },
      {
        name: labels?.navigation.payments ?? '',
        href: '/payments',
        icon: CreditCard,
        type: 'link',
      },
      { name: 'Още', href: '#add', icon: MoreHorizontal, type: 'add' },
    ]
  }

  const mobileNavigation = getMobileNavigation()

  // FAB shortcuts - NAVIGATION ONLY (hard-to-reach pages)
  const fabShortcuts: FabShortcut[] = [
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
  const allAddActions: AddAction[] = [
    {
      label: 'Ученик',
      icon: UserPlus,
      color: 'bg-blue-500',
      onClick: () => {
        setAddMenuOpen(false)
        modals.setStudentModalOpen(true)
      },
    },
    {
      label: 'Плащане',
      icon: CreditCard,
      color: 'bg-emerald-500',
      onClick: () => {
        setAddMenuOpen(false)
        modals.setPaymentModalOpen(true)
      },
    },
    {
      label: 'Домашно',
      icon: BookOpen,
      color: 'bg-orange-500',
      onClick: () => {
        setAddMenuOpen(false)
        modals.setHomeworkModalOpen(true)
      },
    },
    {
      label: 'Събитие',
      icon: CalendarPlus,
      color: 'bg-violet-500',
      onClick: () => {
        setAddMenuOpen(false)
        modals.setEventModalOpen(true)
      },
    },
    {
      label: 'Разход',
      icon: TrendingDown,
      color: 'bg-red-500',
      onClick: () => {
        setAddMenuOpen(false)
        modals.setExpenseModalOpen(true)
      },
    },
    {
      label: 'Инвентар',
      icon: Package,
      color: 'bg-amber-600',
      onClick: () => {
        setAddMenuOpen(false)
        modals.setInventoryModalOpen(true)
      },
    },
    {
      label: 'Група',
      icon: UsersRound,
      color: 'bg-cyan-600',
      onClick: () => {
        setAddMenuOpen(false)
        modals.setGroupModalOpen(true)
      },
    },
    {
      label: 'Родител',
      icon: Users,
      color: 'bg-pink-500',
      onClick: () => {
        setAddMenuOpen(false)
        modals.setParentModalOpen(true)
      },
    },
    {
      label: 'Отстъпка',
      icon: Percent,
      color: 'bg-purple-500',
      onClick: () => {
        setAddMenuOpen(false)
        modals.setDiscountModalOpen(true)
      },
    },
  ]

  const handleSignOut = async () => {
    triggerHaptic('medium')
    await signOut()
  }

  if (authLoading || !userData || !userRole) {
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
    <div className="h-[100dvh] bg-gradient-to-br from-cream-50 via-cream-100 to-cream-200 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0 transition-colors duration-300">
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

      <LayoutSidebar
        navigation={navigation}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        userData={userData}
        userRole={userRole}
        settings={settings}
        hasNotifications={hasNotifications}
        total={total}
        onSignOut={handleSignOut}
      />

      {/* Main content */}
      <div className="lg:pl-64 h-full flex flex-col">
        <LayoutMobileHeader setSidebarOpen={setSidebarOpen} settings={settings} />

        {/* Page content */}
        <main id="main-content" className="flex-1 overflow-y-auto min-h-0">
          {/* View As Switcher (only for admins) */}
          {actualRole === 'admin' && (
            <div className="p-4 bg-cream-100 border-b border-cream-400">
              <ViewAsSwitcher />
            </div>
          )}

          <Outlet />
        </main>
      </div>

      <LayoutMobileNav
        mobileNavigation={mobileNavigation}
        searchOpen={searchOpen}
        fabOpen={fabOpen}
        addMenuOpen={addMenuOpen}
        setSearchOpen={setSearchOpen}
        setFabOpen={setFabOpen}
        setAddMenuOpen={setAddMenuOpen}
        hasNotifications={hasNotifications}
        total={total}
      />

      <LayoutFabSheet fabOpen={fabOpen} setFabOpen={setFabOpen} fabShortcuts={fabShortcuts} />

      <LayoutAddMenu
        addMenuOpen={addMenuOpen}
        setAddMenuOpen={setAddMenuOpen}
        setSidebarOpen={setSidebarOpen}
        allAddActions={allAddActions}
      />

      <LayoutSearchOverlay
        searchOpen={searchOpen}
        setSearchOpen={setSearchOpen}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        searchResults={searchResults}
        onStudentSelect={setSelectedStudent}
      />

      <LayoutModals
        modals={modals}
        selectedStudent={selectedStudent}
        onCloseStudentProfile={() => setSelectedStudent(null)}
        onEditStudent={() => {
          const id = selectedStudent?.id
          setSelectedStudent(null)
          navigate('/students', { state: { editStudentId: id } })
        }}
        onPayStudent={() => {
          setSelectedStudent(null)
          modals.setPaymentModalOpen(true)
        }}
      />
    </div>
  )
}
