import { NavLink, useLocation } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { Plus, Search, MoreHorizontal } from 'lucide-react'
import { triggerHaptic } from '@/utils/touchGestures'

export interface MobileNavItem {
  name: string
  href: string
  icon: LucideIcon
  type: string
}

interface LayoutMobileNavProps {
  mobileNavigation: MobileNavItem[]
  searchOpen: boolean
  fabOpen: boolean
  addMenuOpen: boolean
  setSearchOpen: (open: boolean) => void
  setFabOpen: (open: boolean) => void
  setAddMenuOpen: (open: boolean) => void
  hasNotifications: boolean
  total: number
}

export function LayoutMobileNav({
  mobileNavigation,
  searchOpen,
  fabOpen,
  addMenuOpen,
  setSearchOpen,
  setFabOpen,
  setAddMenuOpen,
  hasNotifications,
  total,
}: LayoutMobileNavProps) {
  const location = useLocation()

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-cream-400 z-40 safe-area-inset-bottom">
      <div className={`grid h-16 ${mobileNavigation.length === 4 ? 'grid-cols-4' : 'grid-cols-5'}`}>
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
  )
}
