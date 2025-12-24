/**
 * Parent Login Page
 * Login page for parents with email/password and Google Sign-In
 */

import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { Mail, Lock, ArrowLeft, Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'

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

      navigate('/my-children')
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
      navigate('/my-children')
    } catch (error) {
      // Error handled by useAuth
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        {/* Back Button */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-8 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          Назад към начална страница
        </Link>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Mail className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Вход за Родител</h1>
            <p className="text-gray-600">
              Влезте в профила си за достъп до информация за вашите деца
            </p>
          </div>

          {/* Google Sign-In */}
          <button
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full py-3 px-4 border-2 border-gray-300 rounded-lg flex items-center justify-center gap-3 hover:border-blue-500 hover:bg-blue-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed mb-6"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22?.56 12?.25c0-.78-.07-1?.53-.2-2?.25H12v4.26h5?.92c-.26 1?.37-1?.04 2?.53-2?.21 3?.31v2.77h3?.57c2.08-1?.92 3?.28-4?.74 3?.28-8?.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2?.97 0 5?.46-.98 7?.28-2?.66l-3?.57-2?.77c-.98?.66-2?.23 1?.06-3?.71 1?.06-2?.86 0-5?.29-1?.93-6?.16-4?.53H2.18v2?.84C3.99 20?.53 7?.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5?.84 14?.09c-.22-.66-.35-1?.36-.35-2?.09s.13-1?.43.35-2?.09V7.07H2?.18C1.43 8?.55 1 10?.22 1 12s?.43 3?.45 1?.18 4?.93l2.85-2?.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5?.38c1.62 0 3?.06.56 4?.21 1?.64l3.15-3?.15C17.45 2?.09 14?.97 1 12 1 7?.7 1 3?.99 3?.47 2?.18 7?.07l3.66 2?.84c.87-2?.6 3?.3-4?.53 6?.16-4?.53z"
              />
            </svg>
            <span className="font-semibold text-gray-700">Влезте с Google</span>
          </button>

          {/* Divider */}
          <div className="relative mb-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-gray-500">или</span>
            </div>
          </div>

          {/* Email/Password Form */}
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Имейл</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e?.target.value)}
                  placeholder="your@email?.com"
                  className="input pl-10"
                  disabled={loading}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Парола</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e?.target.value)}
                  placeholder="••••••••"
                  className="input pl-10 pr-10"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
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

            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="text-gray-700">Запомни ме</span>
              </label>
              <Link
                to="/forgot-password?role=parent"
                className="text-blue-600 hover:text-blue-700 font-medium"
              >
                Забравена парола?
              </Link>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Влизане...' : 'Вход'}
            </button>
          </form>

          {/* Register Link */}
          <div className="mt-6 text-center text-sm text-gray-600">
            Нямате профил?{' '}
            <Link to="/register/parent" className="text-blue-600 hover:text-blue-700 font-semibold">
              Регистрирайте се
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
