/**
 * Parent Login Page
 * Login page for parents with email/password and Google Sign-In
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

  const { signInWithEmail, signInWithGoogle } = useAuth()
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

  const handleGoogleLogin = async () => {
    try {
      setLoading(true)
      await signInWithGoogle()
      navigate('/parent')
    } catch (error) {
      // Error handled by useAuth
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* Dark Animated Background from Parent Portal */}
      <SvetlinkiBackground />

      <div className="max-w-md w-full relative z-10">
        {/* Back Button */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-white/60 hover:text-[#FDD649] mb-8 transition-colors font-medium group"
        >
          <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
          Назад към начална страница
        </Link>

        {/* Card */}
        <div className="glass-panel rounded-3xl p-8 animate-slide-in">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-gradient-to-br from-[#FDD649] to-[#E85D26] rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-[#FDD649]/30 transform hover:scale-105 transition-transform duration-300">
              <Mail className="w-10 h-10 text-[#1A254F]" />
            </div>
            <h1 className="text-3xl font-bold text-white mb-3">Вход за Родител</h1>
            <p className="text-white/60 text-sm md:text-base">
              Влезте в профила си за достъп до информация за вашите деца
            </p>
          </div>

          {/* Google Sign-In */}
          <button
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full bg-white hover:bg-gray-100 text-gray-800 font-semibold py-3.5 px-6 rounded-2xl shadow-sm hover:shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all duration-300 flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed mb-8 group"
          >
            <svg className="w-5 h-5 group-hover:scale-110 transition-transform" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span className="font-semibold text-gray-700">Влезте с Google</span>
          </button>

          {/* Divider */}
          <div className="relative mb-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/20" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-[#1A254F] text-white/40 font-medium">или с имейл</span>
            </div>
          </div>

          {/* Email/Password Form */}
          <form onSubmit={handleEmailLogin} className="space-y-5">
            <div className="group">
              <label className="block text-sm font-medium text-white/60 mb-1.5 ml-1">Имейл</label>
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
              <label className="block text-sm font-medium text-white/60 mb-1.5 ml-1">Парола</label>
              <div className="relative transition-all duration-300 focus-within:scale-[1.01]">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40 group-focus-within:text-[#FDD649] transition-colors" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-12 text-white placeholder-white/40 outline-none focus:border-[#FDD649] focus:ring-2 focus:ring-[#FDD649]/30 transition-all duration-300"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40 hover:text-[#FDD649] transition-colors p-1"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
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
                <span className="text-white/60 group-hover:text-white transition-colors">Запомни ме</span>
              </label>
              <Link
                to="/forgot-password?role=parent"
                className="text-[#FDD649] hover:text-[#E85D26] font-semibold hover:underline"
              >
                Забравена парола?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-[#FDD649] to-[#E85D26] hover:from-[#E85D26] hover:to-[#FDD649] text-[#1A254F] font-bold py-4 px-6 rounded-2xl shadow-lg shadow-[#FDD649]/30 hover:shadow-xl hover:shadow-[#FDD649]/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed mt-2"
            >
              {loading ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-5 h-5 border-3 border-[#1A254F]/30 border-t-[#1A254F] rounded-full animate-spin" />
                  <span>Влизане...</span>
                </div>
              ) : 'Вход'}
            </button>
          </form>

          {/* Register Link */}
          <div className="mt-8 text-center text-sm text-white/60">
            Нямате профил?{' '}
            <Link to="/register/parent" className="text-[#FDD649] hover:text-[#E85D26] font-bold hover:underline transition-all">
              Регистрирайте се
            </Link>
          </div>
        </div>

        {/* Footer info */}
        <p className="text-center text-xs text-white/40 mt-8">
          Светлинки CRM &bull; Родителски Портал
        </p>
      </div>
    </div>
  )
}
