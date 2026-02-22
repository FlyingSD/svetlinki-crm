/**
 * Reset Password Page
 * Page for entering new password after clicking reset link from email
 * Dark glassmorphism theme matching parent portal
 */

import { useState, useMemo } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { Lock, ArrowLeft, CheckCircle, Eye, EyeOff, KeyRound } from 'lucide-react'
import toast from 'react-hot-toast'
import { validatePassword } from '@/utils/security'
import SvetlinkiBackground from '@/components/parent/SvetlinkiBackground'
import { getFunctions, httpsCallable } from 'firebase/functions'

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams?.get('token')

  // Password validation using security.ts validatePassword()
  const validation = useMemo(() => {
    const result = validatePassword(password)
    return {
      minLength: password.length >= 8,
      hasUppercase: /[A-Z]/.test(password),
      hasNumber: /\d/.test(password),
      hasSpecial: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
      passwordsMatch: password === confirmPassword && confirmPassword.length > 0,
      isPasswordValid: result.isValid,
      errors: result.errors,
    }
  }, [password, confirmPassword])

  const isValid = validation.isPasswordValid && validation.passwordsMatch

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()
    setError(null)

    if (!token) {
      setError('Невалиден или липсващ токен. Моля, заявете нов линк за възстановяване.')
      return
    }

    if (!isValid) {
      toast?.error('Моля, изпълнете всички изисквания за паролата')
      return
    }

    try {
      setLoading(true)

      const functions = getFunctions(undefined, 'europe-west1')
      const resetPasswordWithToken = httpsCallable(functions, 'resetPasswordWithToken')

      await resetPasswordWithToken({ token, newPassword: password })
      setSuccess(true)
    } catch (err: unknown) {
      console.error('Password reset error:', err)
      const errorMessage =
        err instanceof Error && 'message' in err
          ? err.message
          : 'Грешка при смяна на паролата. Токенът може да е изтекъл.'
      setError(errorMessage)
      toast?.error('Грешка при смяна на паролата')
    } finally {
      setLoading(false)
    }
  }

  // No token provided
  if (!token && !success) {
    return (
      <div className="h-dvh overflow-y-auto">
        <div className="min-h-full flex items-center justify-center p-4 relative">
          <SvetlinkiBackground />
          <div className="max-w-md w-full relative z-10">
            <div className="glass-panel rounded-3xl p-8 text-center">
              <div className="w-20 h-20 bg-gradient-to-br from-red-400 to-red-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-red-500/30">
                <KeyRound className="w-10 h-10 text-white" />
              </div>
              <h1 className="text-2xl font-bold text-white mb-3">Невалиден линк</h1>
              <p className="text-white/70 mb-6">
                Линкът за възстановяване на парола е невалиден или липсва. Моля, заявете нов линк.
              </p>
              <Link
                to="/forgot-password"
                className="inline-flex items-center justify-center w-full bg-gradient-to-r from-[#FDD649] to-[#E85D26] hover:from-[#E85D26] hover:to-[#FDD649] text-[#1A254F] font-bold py-4 px-6 rounded-2xl shadow-lg shadow-[#FDD649]/30 transition-all"
              >
                Заяви нов линк
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="h-dvh overflow-y-auto">
      <div className="min-h-full flex items-center justify-center p-4 relative dark-theme-inputs">
        <SvetlinkiBackground />

        <div className="max-w-md w-full relative z-10">
          {/* Back Button */}
          <Link
            to="/login/parent"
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
                <h1 className="text-3xl font-bold text-white mb-3">Паролата е сменена!</h1>
                <p className="text-white/70 mb-8">
                  Вашата парола беше успешно променена. Вече можете да влезете с новата си парола.
                </p>
                <button
                  onClick={() => navigate('/login/parent')}
                  className="inline-flex items-center justify-center w-full bg-gradient-to-r from-[#FDD649] to-[#E85D26] hover:from-[#E85D26] hover:to-[#FDD649] text-[#1A254F] font-bold py-4 px-6 rounded-2xl shadow-lg shadow-[#FDD649]/30 transition-all"
                >
                  Влез в профила си
                </button>
              </div>
            ) : (
              // Form State
              <>
                {/* Header */}
                <div className="text-center mb-8">
                  <div className="w-20 h-20 bg-gradient-to-br from-[#FDD649] to-[#E85D26] rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-[#FDD649]/30">
                    <Lock className="w-10 h-10 text-[#1A254F]" />
                  </div>
                  <h1 className="text-3xl font-bold text-white mb-3">Нова парола</h1>
                  <p className="text-white/70">Въведете новата си парола</p>
                </div>

                {/* Error Message */}
                {error && (
                  <div className="mb-6 p-4 bg-red-500/20 border border-red-500/30 rounded-2xl">
                    <p className="text-red-300 text-sm">{error}</p>
                  </div>
                )}

                {/* Form */}
                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* New Password */}
                  <div className="group">
                    <label className="block text-sm font-medium text-white/80 mb-1.5 ml-1">
                      Нова парола
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/50 group-focus-within:text-[#FDD649] transition-colors" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e?.target.value)}
                        placeholder="Минимум 6 символа"
                        className="w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-12 text-white placeholder-white/40 outline-none focus:border-[#FDD649] focus:ring-2 focus:ring-[#FDD649]/30 transition-all"
                        disabled={loading}
                        autoComplete="new-password"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck="false"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-white/50 hover:text-[#FDD649] transition-colors"
                      >
                        {showPassword ? (
                          <EyeOff className="w-5 h-5" />
                        ) : (
                          <Eye className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Confirm Password */}
                  <div className="group">
                    <label className="block text-sm font-medium text-white/80 mb-1.5 ml-1">
                      Потвърди парола
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/50 group-focus-within:text-[#FDD649] transition-colors" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e?.target.value)}
                        placeholder="Повторете паролата"
                        className="w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-12 text-white placeholder-white/40 outline-none focus:border-[#FDD649] focus:ring-2 focus:ring-[#FDD649]/30 transition-all"
                        disabled={loading}
                        autoComplete="new-password"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck="false"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-white/50 hover:text-[#FDD649] transition-colors"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-5 h-5" />
                        ) : (
                          <Eye className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={loading || !isValid}
                    className="w-full bg-gradient-to-r from-[#FDD649] to-[#E85D26] hover:from-[#E85D26] hover:to-[#FDD649] text-[#1A254F] font-bold py-4 px-6 rounded-2xl shadow-lg shadow-[#FDD649]/30 hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <div className="w-5 h-5 border-3 border-[#1A254F]/30 border-t-[#1A254F] rounded-full animate-spin" />
                        Запазване...
                      </>
                    ) : (
                      'Запази новата парола'
                    )}
                  </button>
                </form>

                {/* Password Requirements */}
                <div className="mt-6 p-4 bg-white/5 border border-white/10 rounded-2xl">
                  <p className="text-sm font-medium text-white/80 mb-2">Изисквания за парола:</p>
                  <ul className="space-y-1">
                    <li
                      className={`text-sm flex items-center gap-2 ${validation.minLength ? 'text-green-400' : 'text-white/50'}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${validation.minLength ? 'bg-green-400' : 'bg-white/30'}`}
                      />
                      Минимум 8 символа
                    </li>
                    <li
                      className={`text-sm flex items-center gap-2 ${validation.hasUppercase ? 'text-green-400' : 'text-white/50'}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${validation.hasUppercase ? 'bg-green-400' : 'bg-white/30'}`}
                      />
                      Главна буква (A-Z)
                    </li>
                    <li
                      className={`text-sm flex items-center gap-2 ${validation.hasNumber ? 'text-green-400' : 'text-white/50'}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${validation.hasNumber ? 'bg-green-400' : 'bg-white/30'}`}
                      />
                      Цифра (0-9)
                    </li>
                    <li
                      className={`text-sm flex items-center gap-2 ${validation.hasSpecial ? 'text-green-400' : 'text-white/50'}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${validation.hasSpecial ? 'bg-green-400' : 'bg-white/30'}`}
                      />
                      Специален символ (!@#$%)
                    </li>
                    <li
                      className={`text-sm flex items-center gap-2 ${validation.passwordsMatch ? 'text-green-400' : 'text-white/50'}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${validation.passwordsMatch ? 'bg-green-400' : 'bg-white/30'}`}
                      />
                      Паролите съвпадат
                    </li>
                  </ul>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <p className="text-center text-xs text-white/40 mt-8">
            Светлинки CRM &bull; Родителски Портал
          </p>
        </div>
      </div>
    </div>
  )
}
