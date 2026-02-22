/**
 * Teacher Login Page
 * Login page for teachers with email/password only
 * Teachers cannot self-register - only Admin creates teacher accounts
 */

import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { Mail, Lock, ArrowLeft, GraduationCap, Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'
import SvetlinkiBackground from '@/components/parent/SvetlinkiBackground'

export default function TeacherLoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)

  const { signInWithEmail } = useAuth()
  const navigate = useNavigate()

  // Load saved credentials from localStorage
  useEffect(() => {
    const savedEmail = localStorage.getItem('teacher_email')
    const savedRememberMe = localStorage.getItem('teacher_remember_me')

    if (savedEmail && savedRememberMe === 'true') {
      setEmail(savedEmail)
      setRememberMe(true)
    }
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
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
        localStorage.setItem('teacher_email', email)
        localStorage.setItem('teacher_remember_me', 'true')
      } else {
        localStorage.removeItem('teacher_email')
        localStorage.removeItem('teacher_remember_me')
      }

      navigate('/dashboard')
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
            className="inline-flex items-center gap-2 text-white/60 hover:text-blue-400 mb-8 transition-colors font-medium group"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            Назад към начална страница
          </Link>

          {/* Card */}
          <div className="glass-panel rounded-3xl p-8 animate-slide-in">
            {/* Header */}
            <div className="text-center mb-8">
              <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-blue-500/30 transform hover:scale-105 transition-transform duration-300">
                <GraduationCap className="w-10 h-10 text-white" />
              </div>
              <h1 className="text-3xl font-bold text-white mb-3">Вход за Учител</h1>
              <p className="text-white/60 text-sm md:text-base">
                Влезте в профила си за достъп до вашите групи и ученици
              </p>
            </div>

            {/* Email/Password Form */}
            <form onSubmit={handleLogin} className="space-y-5">
              <div className="group">
                <label className="block text-sm font-medium text-white/60 mb-1.5 ml-1">Имейл</label>
                <div className="relative transition-all duration-300 focus-within:scale-[1.01]">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40 group-focus-within:text-blue-400 transition-colors" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="teacher@school.com"
                    className="w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-4 text-white placeholder-white/40 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30 transition-all duration-300"
                    disabled={loading}
                    autoFocus
                    data-testid="login-email-input"
                  />
                </div>
              </div>

              <div className="group">
                <label className="block text-sm font-medium text-white/60 mb-1.5 ml-1">
                  Парола
                </label>
                <div className="relative transition-all duration-300 focus-within:scale-[1.01]">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40 group-focus-within:text-blue-400 transition-colors" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck="false"
                    className="w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-12 text-white placeholder-white/40 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30 transition-all duration-300"
                    disabled={loading}
                    data-testid="login-password-input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40 hover:text-blue-400 transition-colors p-1"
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
                    className="w-4 h-4 text-blue-500 bg-white/10 border-white/30 rounded focus:ring-blue-500 transition-all cursor-pointer"
                  />
                  <span className="text-white/60 group-hover:text-white transition-colors">
                    Запомни ме
                  </span>
                </label>
                <Link
                  to="/forgot-password?role=teacher"
                  className="text-blue-400 hover:text-blue-300 font-semibold hover:underline"
                >
                  Забравена парола?
                </Link>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-bold py-4 px-6 rounded-2xl shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed mt-2"
                data-testid="login-submit-button"
              >
                {loading ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-5 h-5 border-3 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Влизане...</span>
                  </div>
                ) : (
                  'Вход'
                )}
              </button>
            </form>

            {/* Info Box */}
            <div className="mt-8 p-5 bg-blue-500/10 rounded-2xl border border-blue-500/20">
              <p className="text-sm text-blue-300 leading-relaxed">
                <strong>Забележка:</strong> Учителските профили се създават от администратор. Ако
                нямате профил, моля свържете се с администратора.
              </p>
            </div>
          </div>

          {/* Footer info */}
          <p className="text-center text-xs text-white/40 mt-8">
            Светлинки CRM &bull; Учителски Портал
          </p>
        </div>
      </div>
    </div>
  )
}
