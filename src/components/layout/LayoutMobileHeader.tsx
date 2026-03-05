import { Menu } from 'lucide-react'
import { triggerHaptic } from '@/utils/touchGestures'
import { NotificationBell } from '../notifications'

interface LayoutMobileHeaderProps {
  setSidebarOpen: (open: boolean) => void
  settings: { schoolLogo?: string; schoolName?: string } | null | undefined
}

export function LayoutMobileHeader({ setSidebarOpen, settings }: LayoutMobileHeaderProps) {
  return (
    <header className="lg:hidden h-14 bg-white border-b border-cream-400 flex items-center px-4 shrink-0 z-30 safe-area-inset-top">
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
          <img src={settings?.schoolLogo} alt="School Logo" className="w-8 h-8 object-contain" />
        ) : (
          <span className="text-xl">💡</span>
        )}
        <span className="font-bold text-gray-900">{settings?.schoolName || 'Светлинки'} CRM</span>
      </div>
      {/* Notification Bell */}
      <NotificationBell compact />
    </header>
  )
}
