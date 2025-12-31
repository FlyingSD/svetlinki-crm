import { useState, lazy, Suspense } from 'react'
import {
  Shield,
  Users,
  Settings,
  Download,
  Activity,
  Database,
  DollarSign,
  Sliders,
  BarChart3,
  FileSpreadsheet,
  Heart,
  Key,
  PieChart,
  Bell,
  Video,
  Loader2,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { isAdmin } from '@/utils/permissions'
import ExitImpersonateBanner from '@/components/admin/ExitImpersonateBanner'

// Lazy load tab components - only loads the active tab (~200KB saved on initial load)
const UserManagementTab = lazy(() => import('@/components/admin/UserManagementTab'))
const GeneralSettingsTab = lazy(() => import('@/components/admin/GeneralSettingsTab'))
const PermissionsTab = lazy(() => import('@/components/admin/PermissionsTab'))
const SystemConfigTab = lazy(() => import('@/components/admin/SystemConfigTab'))
const FinancialSettingsTab = lazy(() => import('@/components/admin/FinancialSettingsTab'))
const FinancialReportsTab = lazy(() => import('@/components/admin/FinancialReportsTab'))
const ExportTab = lazy(() => import('@/components/admin/ExportTab'))
const AuditLogTab = lazy(() => import('@/components/admin/AuditLogTab'))
const DataExplorerTab = lazy(() => import('@/components/admin/DataExplorerTab'))
const SystemHealthTab = lazy(() => import('@/components/admin/SystemHealthTab'))
const NotificationSettingsTab = lazy(() => import('@/components/admin/NotificationSettingsTab'))
const VideoSettingsTab = lazy(() => import('@/components/admin/VideoSettingsTab'))

// Loading fallback for tabs
function TabLoader() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="w-8 h-8 text-primary animate-spin" />
    </div>
  )
}

type TabId =
  | 'users'
  | 'settings'
  | 'permissions'
  | 'sysconfig'
  | 'financial'
  | 'reports'
  | 'notifications'
  | 'videos'
  | 'export'
  | 'audit'
  | 'templates'
  | 'health'
  | 'explorer'

export default function AdministrativeSettingsPage() {
  const { userData, loading } = useAuth()
  const [activeTab, setActiveTab] = useState<TabId>('users')

  // Show loading screen while fetching user data
  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане...</p>
        </div>
      </div>
    )
  }

  // Protect admin panel - only admins can access
  if (!userData || !isAdmin(userData)) {
    return (
      <div className="p-6">
        <div className="card bg-red-50 border-red-200">
          <h2 className="text-xl font-bold text-red-900 mb-2">Достъп отказан</h2>
          <p className="text-red-700">
            Само администратори имат достъп до тази страница.
            {userData && <div className="mt-2 text-sm">Вашата роля: {userData.role}</div>}
          </p>
        </div>
      </div>
    )
  }

  const tabs = [
    {
      id: 'users' as const,
      name: 'Потребители',
      icon: Users,
      description: 'CRUD, роли, импърсонация',
    },
    {
      id: 'settings' as const,
      name: 'Общи настройки',
      icon: Settings,
      description: 'Информация за училището, регионални настройки',
    },
    {
      id: 'permissions' as const,
      name: 'Права за достъп',
      icon: Key,
      description: 'Разрешения за учители и родители',
    },
    {
      id: 'sysconfig' as const,
      name: 'Системна конфигурация',
      icon: Sliders,
      description: 'Падащи менюта, типове данни',
    },
    {
      id: 'financial' as const,
      name: 'Финансови настройки',
      icon: DollarSign,
      description: 'Валути, ДДС, фактури',
    },
    {
      id: 'reports' as const,
      name: 'Финансови отчети',
      icon: PieChart,
      description: 'Графики, таблици, анализи',
    },
    {
      id: 'notifications' as const,
      name: 'Нотификации',
      icon: Bell,
      description: 'Настройки за известия',
    },
    {
      id: 'videos' as const,
      name: 'Видео достъп',
      icon: Video,
      description: 'Управление на видеа и профили',
    },
    {
      id: 'export' as const,
      name: 'Експорт & Backup',
      icon: Download,
      description: 'Експорт, backup, възстановяване',
    },
    {
      id: 'audit' as const,
      name: 'Audit Log',
      icon: Activity,
      description: 'Дневник на действия',
    },
    {
      id: 'templates' as const,
      name: 'Шаблони',
      icon: FileSpreadsheet,
      description: 'Email, SMS, PDF шаблони',
      badge: 'Скоро',
    },
    {
      id: 'health' as const,
      name: 'System Health',
      icon: Heart,
      description: 'Статус, метрики, ресурси',
    },
    {
      id: 'explorer' as const,
      name: 'Data Explorer',
      icon: BarChart3,
      description: 'Преглед на сурови данни',
    },
  ]

  return (
    <>
      {/* Impersonate Banner */}
      <ExitImpersonateBanner />

      <div className="p-6 space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-orange-500 rounded-xl flex items-center justify-center shadow-lg">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Административни настройки</h1>
              <p className="text-gray-600">Пълен контрол върху системата</p>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="hidden lg:flex gap-4">
            <div className="stat-card flex-row gap-3 min-w-[140px]">
              <Database className="w-8 h-8 text-blue-600" />
              <div>
                <div className="text-sm text-gray-600">База данни</div>
                <div className="text-xl font-bold text-green-600">Активна</div>
              </div>
            </div>
            <div className="stat-card flex-row gap-3 min-w-[140px]">
              <Shield className="w-8 h-8 text-green-600" />
              <div>
                <div className="text-sm text-gray-600">Сигурност</div>
                <div className="text-xl font-bold text-green-600">OK</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            const isDisabled = tab.badge === 'Скоро'

            return (
              <button
                key={tab.id}
                onClick={() => !isDisabled && setActiveTab(tab.id)}
                disabled={isDisabled}
                className={`
                  relative p-4 rounded-xl border-2 transition-all text-left
                  ${
                    isActive
                      ? 'border-primary bg-primary-light shadow-md'
                      : isDisabled
                        ? 'border-gray-200 bg-gray-50 opacity-60 cursor-not-allowed'
                        : 'border-gray-200 hover:border-primary hover:shadow-md'
                  }
                `}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`
                    w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0
                    ${isActive ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600'}
                  `}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3
                      className={`font-semibold mb-1 ${isActive ? 'text-primary' : 'text-gray-900'}`}
                    >
                      {tab.name}
                    </h3>
                    <p className="text-sm text-gray-600 line-clamp-1">{tab.description}</p>
                  </div>
                </div>

                {/* Badge */}
                {tab.badge && (
                  <span className="absolute top-2 right-2 px-2 py-1 text-xs font-medium bg-yellow-100 text-yellow-800 rounded-full">
                    {tab.badge}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Tab Content - Lazy loaded */}
        <div className="mt-8">
          <Suspense fallback={<TabLoader />}>
            {activeTab === 'users' && <UserManagementTab />}
            {activeTab === 'settings' && <GeneralSettingsTab />}
            {activeTab === 'permissions' && <PermissionsTab />}
            {activeTab === 'sysconfig' && <SystemConfigTab />}
            {activeTab === 'financial' && <FinancialSettingsTab />}
            {activeTab === 'reports' && <FinancialReportsTab />}
            {activeTab === 'notifications' && <NotificationSettingsTab />}
            {activeTab === 'videos' && <VideoSettingsTab />}
            {activeTab === 'export' && <ExportTab />}
            {activeTab === 'audit' && <AuditLogTab />}

            {/* Placeholder for upcoming features */}
            {activeTab === 'templates' && <ComingSoonPlaceholder feature="Templates Editor" />}
            {activeTab === 'health' && <SystemHealthTab />}
            {activeTab === 'explorer' && <DataExplorerTab />}
          </Suspense>
        </div>
      </div>
    </>
  )
}

// Placeholder component for features coming soon
function ComingSoonPlaceholder({ feature }: { feature: string }) {
  return (
    <div className="card text-center py-16">
      <div className="w-20 h-20 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full flex items-center justify-center mx-auto mb-4">
        <Settings className="w-10 h-10 text-white animate-spin-slow" />
      </div>
      <h3 className="text-2xl font-bold text-gray-900 mb-2">{feature}</h3>
      <p className="text-gray-600 max-w-md mx-auto">
        Тази функционалност в момента се разработва и ще бъде налична скоро.
      </p>
      <div className="mt-6 flex items-center justify-center gap-2 text-sm text-gray-500">
        <Activity className="w-4 h-4" />
        <span>Планирано за следващата версия</span>
      </div>
    </div>
  )
}
