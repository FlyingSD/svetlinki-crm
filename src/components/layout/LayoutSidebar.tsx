import { NavLink } from 'react-router-dom'
import { X, LogOut } from 'lucide-react'
import { getRoleDisplayName } from '@/utils/permissions'
import { triggerHaptic } from '@/utils/touchGestures'
import { NotificationBell } from '../notifications'
import type { NavItem } from './layoutNavigation'

interface LayoutSidebarProps {
  navigation: NavItem[]
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  userData: { name?: string; email?: string }
  userRole: string
  settings: { schoolLogo?: string; schoolName?: string } | null | undefined
  hasNotifications: boolean
  total: number
  onSignOut: () => void
}

export function LayoutSidebar({
  navigation,
  sidebarOpen,
  setSidebarOpen,
  userData,
  userRole,
  settings,
  hasNotifications,
  total,
  onSignOut,
}: LayoutSidebarProps) {
  return (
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
            <p className="text-sm font-medium text-gray-900 truncate">{userData?.name || 'User'}</p>
            <div className="flex items-center gap-2">
              <p className="text-xs text-gray-500 truncate">{userData?.email}</p>
              <span className="px-2 py-0.5 text-xs font-medium bg-cream-200 text-gray-700 rounded-full">
                {getRoleDisplayName(userRole)}
              </span>
            </div>
          </div>
        </div>
        <button
          onClick={onSignOut}
          className="w-full flex items-center justify-start gap-2 px-4 py-2 rounded-xl text-gray-700 hover:bg-cream-200 transition touch-manipulation"
        >
          <LogOut className="w-5 h-5" />
          Изход
        </button>
      </div>
    </aside>
  )
}
