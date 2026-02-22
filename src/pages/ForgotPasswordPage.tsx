/**
 * Forgot Password Page
 * Password reset page for parents and teachers
 * Dark glassmorphism theme matching parent portal
 * Uses custom Cloud Function to send emails via Trigger Email extension
 * (avoids Firebase's default password reset emails going to spam)
 */

import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Mail, ArrowLeft, CheckCircle, KeyRound } from 'lucide-react'
import toast from 'react-hot-toast'
import SvetlinkiBackground from '@/components/parent/SvetlinkiBackground'
import { getFunctions, httpsCallable } from 'firebase/functions'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  const [searchParams] = useSearchParams()
  const role = searchParams?.get('role') || 'parent'

  const isParent = role === 'parent'
  const loginPath = isParent ? '/login/parent' : '/login/teacher'
  const roleText = isParent ? 'Родител' : 'Учител'

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    if (!email) {
      toast?.error('Моля, въведете имейл адрес')
      return
    }

    try {
      setLoading(true)

      // Use custom Cloud Function for password reset
      // This sends emails via Trigger Email extension (avoids spam folder)
      const functions = getFunctions(undefined, 'europe-west1')
      const requestPasswordReset = httpsCallable(functions, 'requestPasswordReset')

      await requestPasswordReset({ email })
      setSuccess(true)
    } catch (error) {
      console.error('Password reset error:', error)
      toast?.error('Грешка при изпращане на имейл. Моля, опитайте отново.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="h-dvh overflow-y-auto">
      <div className="min-h-full flex items-center justify-center p-4 relative dark-theme-inputs">
        <SvetlinkiBackground />

        <div className="max-w-md w-full relative z-10">
          {/* Back Button */}
          <Link
            to={loginPath}
            className="inline-flex items-center gap-2 text-white/60 hover:text-[#FDD649] mb-8 transition-colors font-medium group"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            Назад към вход
          </Link>

          {/* Card */}
          <div className="glass-panel rounded-3xl p-8 animate-slide-in">
            {success ? (
              // Success State
              <div className="text-center">
                <div className="w-20 h-20 bg-gradient-to-br from-green-400 to-emerald-500 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-green-500/30">
                  <CheckCircle className="w-10 h-10 text-white" />
                </div>
                <h1 className="text-3xl font-bold text-white mb-3">Имейлът е изпратен!</h1>
                <p className="text-white/70 mb-8">
                  Проверете пощата си за инструкции как да възстановите паролата си. Ако не видите
                  имейла, проверете и папка "Спам".
                </p>
                <Link
                  to={loginPath}
                  className="inline-flex items-center justify-center w-full bg-gradient-to-r from-[#FDD649] to-[#E85D26] hover:from-[#E85D26] hover:to-[#FDD649] text-[#1A254F] font-bold py-4 px-6 rounded-2xl shadow-lg shadow-[#FDD649]/30 transition-all"
                >
                  Назад към вход
                </Link>
              </div>
            ) : (
              // Form State
              <>
                {/* Header */}
                <div className="text-center mb-8">
                  <div className="w-20 h-20 bg-gradient-to-br from-[#FDD649] to-[#E85D26] rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-[#FDD649]/30">
                    <KeyRound className="w-10 h-10 text-[#1A254F]" />
                  </div>
                  <h1 className="text-3xl font-bold text-white mb-3">Забравена парола</h1>
                  <p className="text-white/70">
                    Въведете имейл адреса си и ще ви изпратим инструкции за възстановяване
                  </p>
                </div>

                {/* Role Badge */}
                <div className="mb-6 p-3 bg-white/10 border border-white/20 rounded-2xl text-center">
                  <p className="text-sm font-medium text-white/80">
                    Възстановяване за: <span className="text-[#FDD649] font-bold">{roleText}</span>
                  </p>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="group">
                    <label className="block text-sm font-medium text-white/80 mb-1.5 ml-1">
                      Имейл
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/50 group-focus-within:text-[#FDD649] transition-colors" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e?.target.value)}
                        placeholder="your@email.com"
                        className="w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-4 text-white placeholder-white/40 outline-none focus:border-[#FDD649] focus:ring-2 focus:ring-[#FDD649]/30 transition-all"
                        disabled={loading}
                        autoFocus
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-[#FDD649] to-[#E85D26] hover:from-[#E85D26] hover:to-[#FDD649] text-[#1A254F] font-bold py-4 px-6 rounded-2xl shadow-lg shadow-[#FDD649]/30 hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <div className="w-5 h-5 border-3 border-[#1A254F]/30 border-t-[#1A254F] rounded-full animate-spin" />
                        Изпращане...
                      </>
                    ) : (
                      'Изпрати имейл'
                    )}
                  </button>
                </form>

                {/* Back to Login Link */}
                <div className="mt-8 text-center text-sm text-white/70">
                  Спомнихте си паролата?{' '}
                  <Link
                    to={loginPath}
                    className="text-[#FDD649] hover:text-[#E85D26] font-bold hover:underline transition-all"
                  >
                    Влезте в профила си
                  </Link>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <p className="text-center text-xs text-white/40 mt-8">
            Светлинки CRM &bull; {roleText === 'Родител' ? 'Родителски Портал' : 'Учителски Портал'}
          </p>
        </div>
      </div>
    </div>
  )
}
