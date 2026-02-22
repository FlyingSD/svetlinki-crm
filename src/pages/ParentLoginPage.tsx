/**
 * Parent Login Page
 * Login page for parents with email/password authentication
 */

import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { Mail, Lock, ArrowLeft, Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'
import SvetlinkiBackground from '@/components/parent/SvetlinkiBackground'

export default function ParentLoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)

  const { signInWithEmail } = useAuth()
  const navigate = useNavigate()

  // Load saved credentials from localStorage
  useEffect(() => {
    const savedEmail = localStorage.getItem('parent_email')
    const savedRememberMe = localStorage.getItem('parent_remember_me')

    if (savedEmail && savedRememberMe === 'true') {
      setEmail(savedEmail)
      setRememberMe(true)
    }
  }, [])

  const handleEmailLogin = async (e: React.FormEvent) => {
    e?.preventDefault()

    if (!email || !password) {
      toast?.error('Моля, попълнете всички полета')
      return
    }

    try {
      setLoading(true)
      await signInWithEmail(email, password)

      // Save email if "Remember Me" is checked
      if (rememberMe) {
        localStorage.setItem('parent_email', email)
        localStorage.setItem('parent_remember_me', 'true')
      } else {
        localStorage.removeItem('parent_email')
        localStorage.removeItem('parent_remember_me')
      }

      navigate('/parent')
    } catch (error) {
      // Error handled by useAuth
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="h-dvh overflow-y-auto">
      <div className="min-h-full flex items-center justify-center p-4 relative dark-theme-inputs">
        {/* Dark Animated Background from Parent Portal */}
        <SvetlinkiBackground />

        <div className="max-w-md w-full relative z-10">
          {/* Back Button */}
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-white/70 hover:text-[#FDD649] mb-8 transition-colors font-semibold group"
            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.3)' }}
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            Назад към начална страница
          </Link>

          {/* Card */}
          <div className="relative rounded-3xl overflow-hidden animate-slide-in">
            {/* Left accent border */}
            <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-[#FDD649] to-[#E85D26] z-10" />

            {/* Glass background with dark overlay */}
            <div className="absolute inset-0 bg-white/10 backdrop-blur-xl" />
            <div className="absolute inset-0 bg-gradient-to-br from-black/20 via-black/10 to-transparent" />

            {/* Content */}
            <div className="relative p-8">
              {/* Header */}
              <div className="text-center mb-8">
                {/* Icon with glow */}
                <div className="relative w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-6">
                  <div className="absolute inset-0 bg-gradient-to-br from-[#FDD649] to-[#E85D26] rounded-xl sm:rounded-2xl blur-md opacity-60" />
                  <div className="relative w-full h-full bg-gradient-to-br from-[#FDD649] to-[#E85D26] rounded-xl sm:rounded-2xl flex items-center justify-center shadow-lg hover:scale-105 transition-transform duration-300">
                    <Mail className="w-8 h-8 sm:w-10 sm:h-10 text-[#1A254F]" strokeWidth={2.5} />
                  </div>
                </div>
                <h1
                  className="text-2xl sm:text-3xl font-extrabold text-white mb-3"
                  style={{
                    fontFamily: 'Nunito, sans-serif',
                    textShadow: '0 2px 10px rgba(0,0,0,0.5), 0 1px 3px rgba(0,0,0,0.3)',
                  }}
                >
                  Вход за Родител
                </h1>
                <p
                  className="text-white/80 text-sm sm:text-base"
                  style={{
                    fontFamily: 'Quicksand, sans-serif',
                    fontWeight: 500,
                    textShadow: '0 1px 6px rgba(0,0,0,0.3)',
                  }}
                >
                  Влезте в профила си за достъп до информация за вашите деца
                </p>
              </div>

              {/* Email/Password Form */}
              <form onSubmit={handleEmailLogin} className="space-y-5">
                <div className="group">
                  <label
                    className="block text-sm font-semibold text-white/80 mb-1.5 ml-1"
                    style={{ textShadow: '0 1px 4px rgba(0,0,0,0.3)' }}
                  >
                    Имейл
                  </label>
                  <div className="relative transition-all duration-300 focus-within:scale-[1.01]">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40 group-focus-within:text-[#FDD649] transition-colors" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your@email.com"
                      className="w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-4 text-white placeholder-white/40 outline-none focus:border-[#FDD649] focus:ring-2 focus:ring-[#FDD649]/30 transition-all duration-300"
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="group">
                  <label
                    className="block text-sm font-semibold text-white/80 mb-1.5 ml-1"
                    style={{ textShadow: '0 1px 4px rgba(0,0,0,0.3)' }}
                  >
                    Парола
                  </label>
                  <div className="relative transition-all duration-300 focus-within:scale-[1.01]">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40 group-focus-within:text-[#FDD649] transition-colors" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck="false"
                      className="w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-12 text-white placeholder-white/40 outline-none focus:border-[#FDD649] focus:ring-2 focus:ring-[#FDD649]/30 transition-all duration-300"
                      disabled={loading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40 hover:text-[#FDD649] transition-colors p-1"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-sm pt-1">
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 text-[#FDD649] bg-white/10 border-white/30 rounded focus:ring-[#FDD649] transition-all cursor-pointer"
                    />
                    <span
                      className="text-white/70 group-hover:text-white transition-colors"
                      style={{ textShadow: '0 1px 4px rgba(0,0,0,0.3)' }}
                    >
                      Запомни ме
                    </span>
                  </label>
                  <Link
                    to="/forgot-password?role=parent"
                    className="text-[#FDD649] hover:text-[#E85D26] font-semibold hover:underline"
                    style={{ textShadow: '0 1px 4px rgba(0,0,0,0.3)' }}
                  >
                    Забравена парола?
                  </Link>
                </div>

                {/* Submit Button - Pill Style */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-[#FDD649] to-[#E85D26] hover:from-[#E85D26] hover:to-[#FDD649] text-[#1A254F] font-bold py-4 px-6 rounded-full shadow-lg shadow-[#FDD649]/30 hover:shadow-xl hover:shadow-[#FDD649]/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed mt-2"
                  style={{ fontFamily: 'Quicksand, sans-serif' }}
                >
                  {loading ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-5 h-5 border-3 border-[#1A254F]/30 border-t-[#1A254F] rounded-full animate-spin" />
                      <span>Влизане...</span>
                    </div>
                  ) : (
                    'Вход'
                  )}
                </button>
              </form>

              {/* Divider */}
              <div className="relative mt-8 mb-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-white/20" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span
                    className="px-4 text-white/60 bg-transparent"
                    style={{
                      fontFamily: 'Quicksand, sans-serif',
                      fontWeight: 500,
                      textShadow: '0 1px 4px rgba(0,0,0,0.3)',
                    }}
                  >
                    или
                  </span>
                </div>
              </div>

              {/* Register Section */}
              <div className="text-center">
                <p
                  className="text-white/80 text-base mb-4 font-semibold"
                  style={{
                    fontFamily: 'Quicksand, sans-serif',
                    textShadow: '0 1px 4px rgba(0,0,0,0.3)',
                  }}
                >
                  Нямате профил? Регистрирайте се безплатно!
                </p>
                <Link
                  to="/register/parent"
                  className="inline-flex items-center justify-center gap-2 w-full bg-white/10 hover:bg-white/20 border-2 border-[#FDD649] text-[#FDD649] hover:text-white font-bold py-4 px-6 rounded-full shadow-lg hover:shadow-xl hover:shadow-[#FDD649]/20 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 text-lg"
                  style={{ fontFamily: 'Quicksand, sans-serif' }}
                >
                  <span className="text-xl">✨</span>
                  Регистрация за Родител
                </Link>
              </div>
            </div>
          </div>

          {/* Footer info */}
          <p
            className="text-center text-xs text-white/50 mt-8"
            style={{
              fontFamily: 'Quicksand, sans-serif',
              fontWeight: 500,
              textShadow: '0 1px 4px rgba(0,0,0,0.2)',
            }}
          >
            Светлинки · Родителски Портал
          </p>
        </div>
      </div>
    </div>
  )
}
