/**
 * Update Modal - Shows when a new app version is available
 *
 * Automatically detects Parent Portal (dark theme) vs Admin/Teacher (light theme)
 */
import { useLocation } from 'react-router-dom'
import { Rocket, RefreshCw, Clock } from 'lucide-react'
import { useUpdateStore } from '@/stores/updateStore'

// Get version from package.json (injected by Vite at build time)
const APP_VERSION = __APP_VERSION__

// ============================================================================
// ADMIN/TEACHER VERSION (Light Theme)
// ============================================================================

function AdminUpdateModal({ onClose, onUpdate }: { onClose: () => void; onUpdate: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-primary to-blue-600 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
              <Rocket className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Нова версия!</h2>
              <span className="text-white/80 text-sm">v{APP_VERSION}</span>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          <p className="text-gray-600 mb-6">
            Налична е нова версия на приложението. Обновете за да получите последните подобрения.
          </p>

          {/* Buttons */}
          <div className="flex flex-col gap-3">
            <button
              onClick={onUpdate}
              className="w-full px-4 py-3.5 rounded-xl bg-primary text-white font-semibold hover:bg-primary-hover transition-colors flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-5 h-5" />
              Обнови сега
            </button>
            <button
              onClick={onClose}
              className="w-full px-4 py-3.5 rounded-xl border border-gray-300 text-gray-600 font-semibold hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
            >
              <Clock className="w-5 h-5" />
              По-късно
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// PARENT PORTAL VERSION (Dark Theme)
// ============================================================================

function ParentUpdateModal({ onClose, onUpdate }: { onClose: () => void; onUpdate: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      <div
        className="w-full max-w-sm rounded-3xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        style={{
          background: 'linear-gradient(180deg, #1E2B5C 0%, #1A254F 100%)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.1)',
        }}
      >
        {/* Top glow */}
        <div
          className="h-1"
          style={{
            background: 'linear-gradient(90deg, #FDD649, #FF8C00, #FDD649)',
          }}
        />

        {/* Content */}
        <div className="p-6">
          {/* Icon and title */}
          <div className="flex flex-col items-center text-center mb-6">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
              style={{
                background: 'linear-gradient(135deg, #FDD649, #FF8C00)',
                boxShadow: '0 0 30px rgba(253, 214, 73, 0.4)',
              }}
            >
              <Rocket className="w-8 h-8 text-[#1A254F]" strokeWidth={2.5} />
            </div>
            <h2
              className="text-2xl font-bold text-white mb-2"
              style={{ fontFamily: 'Nunito, sans-serif' }}
            >
              Нова версия!
            </h2>
            <span
              className="px-3 py-1 rounded-full text-sm font-bold"
              style={{
                background: 'rgba(253, 214, 73, 0.2)',
                color: '#FDD649',
              }}
            >
              v{APP_VERSION}
            </span>
          </div>

          {/* Message */}
          <p
            className="text-center text-white/70 mb-6"
            style={{ fontFamily: 'Quicksand, sans-serif' }}
          >
            Налична е нова версия на приложението.
          </p>

          {/* Buttons */}
          <div className="flex flex-col gap-3">
            <button
              onClick={onUpdate}
              className="w-full py-4 rounded-2xl font-bold text-base transition-all active:scale-[0.98] flex items-center justify-center gap-3"
              style={{
                background: 'linear-gradient(135deg, #FDD649, #FF8C00)',
                color: '#1A254F',
                boxShadow: '0 4px 20px rgba(253, 214, 73, 0.4)',
                fontFamily: 'Nunito, sans-serif',
              }}
            >
              <RefreshCw className="w-5 h-5" />
              Обнови сега
            </button>
            <button
              onClick={onClose}
              className="w-full py-4 rounded-2xl font-bold text-base transition-all active:scale-[0.98] flex items-center justify-center gap-2"
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: 'rgba(255, 255, 255, 0.7)',
                fontFamily: 'Nunito, sans-serif',
              }}
            >
              <Clock className="w-5 h-5" />
              По-късно
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// MAIN EXPORT - Auto-detects theme based on route
// ============================================================================

export default function UpdateModal() {
  const { updateAvailable, hideUpdateModal, applyUpdate } = useUpdateStore()
  const location = useLocation()

  if (!updateAvailable) {
    return null
  }

  // Detect if on parent portal
  const isParentPortal = location.pathname.startsWith('/parent')

  if (isParentPortal) {
    return <ParentUpdateModal onClose={hideUpdateModal} onUpdate={applyUpdate} />
  }

  return <AdminUpdateModal onClose={hideUpdateModal} onUpdate={applyUpdate} />
}
