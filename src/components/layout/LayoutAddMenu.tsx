import type { LucideIcon } from 'lucide-react'
import { Menu } from 'lucide-react'
import { triggerHaptic } from '@/utils/touchGestures'

export interface AddAction {
  label: string
  icon: LucideIcon
  color: string
  onClick: () => void
}

interface LayoutAddMenuProps {
  addMenuOpen: boolean
  setAddMenuOpen: (open: boolean) => void
  setSidebarOpen: (open: boolean) => void
  allAddActions: AddAction[]
}

export function LayoutAddMenu({
  addMenuOpen,
  setAddMenuOpen,
  setSidebarOpen,
  allAddActions,
}: LayoutAddMenuProps) {
  if (!addMenuOpen) {
    return null
  }

  return (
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
  )
}
