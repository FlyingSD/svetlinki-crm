import type { LucideIcon } from 'lucide-react'
import {
  LayoutDashboard,
  Users,
  CreditCard,
  Calendar,
  Percent,
  FileText,
  TrendingDown,
  Package,
  UserCheck,
  BookOpen,
  AlertTriangle,
  Settings,
  Archive,
  Gamepad2,
} from 'lucide-react'
import type { FeatureName } from '@/types'

export interface NavItem {
  name: string
  href: string
  icon: LucideIcon
  roles: string[]
  feature?: FeatureName
}

interface LayoutLabels {
  navigation: Record<string, string>
}

export const getMainNavigation = (labels: LayoutLabels | null | undefined): NavItem[] => [
  {
    name: labels?.navigation.dashboard ?? '',
    href: '/dashboard',
    icon: LayoutDashboard,
    roles: ['admin', 'teacher'],
    feature: 'dashboard',
  },
  {
    name: labels?.navigation.students ?? '',
    href: '/students',
    icon: Users,
    roles: ['admin', 'teacher'],
    feature: 'students',
  },
  {
    name: labels?.navigation.groups ?? '',
    href: '/groups',
    icon: Users,
    roles: ['admin', 'teacher'],
    feature: 'groups',
  },
  {
    name: labels?.navigation.homework ?? '',
    href: '/homework',
    icon: BookOpen,
    roles: ['admin', 'teacher'],
    feature: 'homework',
  },
  {
    name: labels?.navigation.parents ?? '',
    href: '/parents',
    icon: Users,
    roles: ['admin', 'teacher'],
    feature: 'parents',
  },
  {
    name: labels?.navigation.payments ?? '',
    href: '/payments',
    icon: CreditCard,
    roles: ['admin', 'teacher', 'parent'],
    feature: 'payments',
  },
  {
    name: labels?.navigation.expenses ?? '',
    href: '/expenses',
    icon: TrendingDown,
    roles: ['admin', 'teacher'],
    feature: 'expenses',
  },
  {
    name: labels?.navigation.inventory ?? '',
    href: '/inventory',
    icon: Package,
    roles: ['admin', 'teacher'],
    feature: 'inventory',
  },
  {
    name: labels?.navigation.attendance ?? '',
    href: '/attendance',
    icon: UserCheck,
    roles: ['admin', 'teacher'],
    feature: 'attendance',
  },
  {
    name: labels?.navigation.events ?? '',
    href: '/events',
    icon: Calendar,
    roles: ['admin', 'teacher', 'parent'],
    feature: 'events',
  },
  {
    name: labels?.navigation.gameCenter ?? '',
    href: '/game-center',
    icon: Gamepad2,
    roles: ['admin', 'teacher'],
    feature: 'game-center',
  },
  {
    name: labels?.navigation.discounts ?? '',
    href: '/discounts',
    icon: Percent,
    roles: ['admin', 'teacher'],
    feature: 'discounts',
  },
  {
    name: labels?.navigation.reports ?? '',
    href: '/reports',
    icon: FileText,
    roles: ['admin', 'teacher'],
    feature: 'reports',
  },
  {
    name: labels?.navigation.errors ?? '',
    href: '/errors',
    icon: AlertTriangle,
    roles: ['admin', 'teacher'],
    feature: 'errors',
  },
]

export const getParentNavigation = (labels: LayoutLabels | null | undefined): NavItem[] => [
  {
    name: labels?.navigation.dashboard ?? '',
    href: '/dashboard',
    icon: LayoutDashboard,
    roles: ['parent'],
    feature: 'dashboard',
  },
  {
    name: labels?.navigation.myChildren ?? '',
    href: '/my-children',
    icon: Users,
    roles: ['parent'],
    feature: 'my-children',
  },
  {
    name: labels?.navigation.payments ?? '',
    href: '/payments',
    icon: CreditCard,
    roles: ['parent'],
    feature: 'payments',
  },
  {
    name: labels?.navigation.events ?? '',
    href: '/events',
    icon: Calendar,
    roles: ['parent'],
    feature: 'events',
  },
]

export const getAdminNavigation = (_labels: LayoutLabels | null | undefined): NavItem[] => [
  {
    name: 'Административни настройки',
    href: '/administrative-settings',
    icon: Settings,
    roles: ['admin'],
  },
  { name: 'Архив на изтрити ученици', href: '/archive', icon: Archive, roles: ['admin'] },
]
