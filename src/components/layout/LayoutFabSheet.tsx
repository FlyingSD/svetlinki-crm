import type { LucideIcon } from 'lucide-react'
import { triggerHaptic } from '@/utils/touchGestures'

export interface FabShortcut {
  label: string
  description: string
  icon: LucideIcon
  color: string
  onClick: () => void
}

interface LayoutFabSheetProps {
  fabOpen: boolean
  setFabOpen: (open: boolean) => void
  fabShortcuts: FabShortcut[]
}

export function LayoutFabSheet({ fabOpen, setFabOpen, fabShortcuts }: LayoutFabSheetProps) {
  if (!fabOpen) {
    return null
  }

  return (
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
                  <span className="text-sm font-medium text-gray-700 block">{shortcut.label}</span>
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
  )
}
