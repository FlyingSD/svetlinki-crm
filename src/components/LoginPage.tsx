/**
 * Shared Login Page Component
 * Един компонент за Teacher и Parent login.
 * Визуалните разлики (цвят, иконка) се контролират чрез props.
 */

import { useState, useEffect, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { Mail, Lock, ArrowLeft, Eye, EyeOff, type LucideIcon } from 'lucide-react'
import toast from 'react-hot-toast'
import SvetlinkiBackground from '@/components/parent/SvetlinkiBackground'

type ColorTheme = 'blue' | 'yellow'

interface LoginPageProps {
  /** Accent color theme */
  color: ColorTheme
  /** Page title, e.g. "Вход за Учител" */
  title: string
  /** Subtitle text */
  subtitle: string
  /** Header icon */
  icon: LucideIcon
  /** localStorage prefix: 'teacher' | 'parent' */
  storagePrefix: string
  /** Where to navigate after login */
  redirectTo: string
  /** Role for forgot-password link */
  forgotPasswordRole: string
  /** Footer text */
  footerText: string
  /** Email placeholder */
  emailPlaceholder?: string
  /** autoFocus on email input */
  autoFocusEmail?: boolean
  /** Extra content after the form */
  extraContent?: ReactNode
}

// Full Tailwind class strings — no dynamic interpolation
const themes = {
  blue: {
    backLink:
      'inline-flex items-center gap-2 text-white/60 hover:text-blue-400 mb-8 transition-colors font-medium group',
    iconWrapper:
      'w-20 h-20 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-blue-500/30 transform hover:scale-105 transition-transform duration-300',
    iconColor: 'w-10 h-10 text-white',
    fieldIcon:
      'absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40 group-focus-within:text-blue-400 transition-colors',
    input:
      'w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-4 text-white placeholder-white/40 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30 transition-all duration-300',
    inputPassword:
      'w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-12 text-white placeholder-white/40 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30 transition-all duration-300',
    showPassword:
      'absolute right-4 top-1/2 -translate-y-1/2 text-white/40 hover:text-blue-400 transition-colors p-1',
    checkbox:
      'w-4 h-4 text-blue-500 bg-white/10 border-white/30 rounded focus:ring-blue-500 transition-all cursor-pointer',
    forgotLink: 'text-blue-400 hover:text-blue-300 font-semibold hover:underline',
    submitButton:
      'w-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-bold py-4 px-6 rounded-2xl shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed mt-2',
    spinner: 'w-5 h-5 border-3 border-white/30 border-t-white rounded-full animate-spin',
    label: 'block text-sm font-medium text-white/60 mb-1.5 ml-1',
    title: 'text-3xl font-bold text-white mb-3',
    subtitle: 'text-white/60 text-sm md:text-base',
    rememberMe: 'text-white/60 group-hover:text-white transition-colors',
    footer: 'text-center text-xs text-white/40 mt-8',
  },
  yellow: {
    backLink:
      'inline-flex items-center gap-2 text-white/70 hover:text-[#FDD649] mb-8 transition-colors font-semibold group',
    iconWrapper: 'relative w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-6',
    iconColor: 'w-8 h-8 sm:w-10 sm:h-10 text-[#1A254F]',
    fieldIcon:
      'absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40 group-focus-within:text-[#FDD649] transition-colors',
    input:
      'w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-4 text-white placeholder-white/40 outline-none focus:border-[#FDD649] focus:ring-2 focus:ring-[#FDD649]/30 transition-all duration-300',
    inputPassword:
      'w-full bg-white/10 border border-white/20 rounded-2xl py-3.5 pl-12 pr-12 text-white placeholder-white/40 outline-none focus:border-[#FDD649] focus:ring-2 focus:ring-[#FDD649]/30 transition-all duration-300',
    showPassword:
      'absolute right-4 top-1/2 -translate-y-1/2 text-white/40 hover:text-[#FDD649] transition-colors p-1',
    checkbox:
      'w-4 h-4 text-[#FDD649] bg-white/10 border-white/30 rounded focus:ring-[#FDD649] transition-all cursor-pointer',
    forgotLink: 'text-[#FDD649] hover:text-[#E85D26] font-semibold hover:underline',
    submitButton:
      'w-full bg-gradient-to-r from-[#FDD649] to-[#E85D26] hover:from-[#E85D26] hover:to-[#FDD649] text-[#1A254F] font-bold py-4 px-6 rounded-full shadow-lg shadow-[#FDD649]/30 hover:shadow-xl hover:shadow-[#FDD649]/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed mt-2',
    spinner: 'w-5 h-5 border-3 border-[#1A254F]/30 border-t-[#1A254F] rounded-full animate-spin',
    label: 'block text-sm font-semibold text-white/80 mb-1.5 ml-1',
    title: 'text-2xl sm:text-3xl font-extrabold text-white mb-3',
    subtitle: 'text-white/80 text-sm sm:text-base',
    rememberMe: 'text-white/70 group-hover:text-white transition-colors',
    footer: 'text-center text-xs text-white/50 mt-8',
  },
} as const

const textShadow = '0 1px 6px rgba(0,0,0,0.3)'
const textShadowLight = '0 1px 4px rgba(0,0,0,0.3)'

export default function LoginPage({
  color,
  title,
  subtitle,
  icon: Icon,
  storagePrefix,
  redirectTo,
  forgotPasswordRole,
  footerText,
  emailPlaceholder = 'your@email.com',
  autoFocusEmail,
  extraContent,
}: LoginPageProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)

  const { signInWithEmail } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    const savedEmail = localStorage.getItem(`${storagePrefix}_email`)
    const savedRememberMe = localStorage.getItem(`${storagePrefix}_remember_me`)

    if (savedEmail && savedRememberMe === 'true') {
      setEmail(savedEmail)
      setRememberMe(true)
    }
  }, [storagePrefix])

  const handleLogin = async (e: React.FormEvent) => {
    e?.preventDefault()

    if (!email || !password) {
      toast?.error('Моля, попълнете всички полета')
      return
    }

    try {
      setLoading(true)
      await signInWithEmail(email, password)

      if (rememberMe) {
        localStorage.setItem(`${storagePrefix}_email`, email)
        localStorage.setItem(`${storagePrefix}_remember_me`, 'true')
      } else {
        localStorage.removeItem(`${storagePrefix}_email`)
        localStorage.removeItem(`${storagePrefix}_remember_me`)
      }

      navigate(redirectTo)
    } catch {
      // Error handled by useAuth
    } finally {
      setLoading(false)
    }
  }

  const t = themes[color]
  const isYellow = color === 'yellow'

  return (
    <div className="h-dvh overflow-y-auto">
      <div className="min-h-full flex items-center justify-center p-4 relative dark-theme-inputs">
        <SvetlinkiBackground />

        <div className="max-w-md w-full relative z-10">
          {/* Back Button */}
          <Link to="/" className={t.backLink} style={isYellow ? { textShadow } : undefined}>
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            Назад към начална страница
          </Link>

          {/* Card */}
          {isYellow ? (
            <div className="relative rounded-3xl overflow-hidden animate-slide-in">
              <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-[#FDD649] to-[#E85D26] z-10" />
              <div className="absolute inset-0 bg-white/10 backdrop-blur-xl" />
              <div className="absolute inset-0 bg-gradient-to-br from-black/20 via-black/10 to-transparent" />
              <div className="relative p-8">
                <LoginFormContent
                  theme={t}
                  isYellow={isYellow}
                  title={title}
                  subtitle={subtitle}
                  icon={Icon}
                  email={email}
                  setEmail={setEmail}
                  password={password}
                  setPassword={setPassword}
                  showPassword={showPassword}
                  setShowPassword={setShowPassword}
                  rememberMe={rememberMe}
                  setRememberMe={setRememberMe}
                  loading={loading}
                  handleLogin={handleLogin}
                  forgotPasswordRole={forgotPasswordRole}
                  emailPlaceholder={emailPlaceholder}
                  autoFocusEmail={autoFocusEmail}
                  extraContent={extraContent}
                />
              </div>
            </div>
          ) : (
            <div className="glass-panel rounded-3xl p-8 animate-slide-in">
              <LoginFormContent
                theme={t}
                isYellow={isYellow}
                title={title}
                subtitle={subtitle}
                icon={Icon}
                email={email}
                setEmail={setEmail}
                password={password}
                setPassword={setPassword}
                showPassword={showPassword}
                setShowPassword={setShowPassword}
                rememberMe={rememberMe}
                setRememberMe={setRememberMe}
                loading={loading}
                handleLogin={handleLogin}
                forgotPasswordRole={forgotPasswordRole}
                emailPlaceholder={emailPlaceholder}
                autoFocusEmail={autoFocusEmail}
                extraContent={extraContent}
              />
            </div>
          )}

          {/* Footer */}
          <p
            className={t.footer}
            style={
              isYellow
                ? {
                    fontFamily: 'Quicksand, sans-serif',
                    fontWeight: 500,
                    textShadow: '0 1px 4px rgba(0,0,0,0.2)',
                  }
                : undefined
            }
          >
            {footerText}
          </p>
        </div>
      </div>
    </div>
  )
}

/** Inner form content — shared between both card styles */
function LoginFormContent({
  theme: t,
  isYellow,
  title,
  subtitle,
  icon: Icon,
  email,
  setEmail,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  rememberMe,
  setRememberMe,
  loading,
  handleLogin,
  forgotPasswordRole,
  emailPlaceholder,
  autoFocusEmail,
  extraContent,
}: {
  theme: (typeof themes)[ColorTheme]
  isYellow: boolean
  title: string
  subtitle: string
  icon: LucideIcon
  email: string
  setEmail: (v: string) => void
  password: string
  setPassword: (v: string) => void
  showPassword: boolean
  setShowPassword: (v: boolean) => void
  rememberMe: boolean
  setRememberMe: (v: boolean) => void
  loading: boolean
  handleLogin: (e: React.FormEvent) => void
  forgotPasswordRole: string
  emailPlaceholder?: string
  autoFocusEmail?: boolean
  extraContent?: ReactNode
}) {
  return (
    <>
      {/* Header */}
      <div className="text-center mb-8">
        {isYellow ? (
          <div className={t.iconWrapper}>
            <div className="absolute inset-0 bg-gradient-to-br from-[#FDD649] to-[#E85D26] rounded-xl sm:rounded-2xl blur-md opacity-60" />
            <div className="relative w-full h-full bg-gradient-to-br from-[#FDD649] to-[#E85D26] rounded-xl sm:rounded-2xl flex items-center justify-center shadow-lg hover:scale-105 transition-transform duration-300">
              <Icon className={t.iconColor} strokeWidth={2.5} />
            </div>
          </div>
        ) : (
          <div className={t.iconWrapper}>
            <Icon className={t.iconColor} strokeWidth={2.5} />
          </div>
        )}
        <h1
          className={t.title}
          style={
            isYellow
              ? {
                  fontFamily: 'Nunito, sans-serif',
                  textShadow: '0 2px 10px rgba(0,0,0,0.5), 0 1px 3px rgba(0,0,0,0.3)',
                }
              : undefined
          }
        >
          {title}
        </h1>
        <p
          className={t.subtitle}
          style={
            isYellow
              ? { fontFamily: 'Quicksand, sans-serif', fontWeight: 500, textShadow }
              : undefined
          }
        >
          {subtitle}
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleLogin} className="space-y-5">
        <div className="group">
          <label className={t.label} style={isYellow ? { textShadow: textShadowLight } : undefined}>
            Имейл
          </label>
          <div className="relative transition-all duration-300 focus-within:scale-[1.01]">
            <Mail className={t.fieldIcon} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={emailPlaceholder}
              className={t.input}
              disabled={loading}
              autoFocus={autoFocusEmail}
              data-testid="login-email-input"
            />
          </div>
        </div>

        <div className="group">
          <label className={t.label} style={isYellow ? { textShadow: textShadowLight } : undefined}>
            Парола
          </label>
          <div className="relative transition-all duration-300 focus-within:scale-[1.01]">
            <Lock className={t.fieldIcon} />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck="false"
              className={t.inputPassword}
              disabled={loading}
              data-testid="login-password-input"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className={t.showPassword}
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
              className={t.checkbox}
            />
            <span
              className={t.rememberMe}
              style={isYellow ? { textShadow: textShadowLight } : undefined}
            >
              Запомни ме
            </span>
          </label>
          <Link
            to={`/forgot-password?role=${forgotPasswordRole}`}
            className={t.forgotLink}
            style={isYellow ? { textShadow: textShadowLight } : undefined}
          >
            Забравена парола?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loading}
          className={t.submitButton}
          style={isYellow ? { fontFamily: 'Quicksand, sans-serif' } : undefined}
          data-testid="login-submit-button"
        >
          {loading ? (
            <div className="flex items-center justify-center gap-2">
              <div className={t.spinner} />
              <span>Влизане...</span>
            </div>
          ) : (
            'Вход'
          )}
        </button>
      </form>

      {extraContent}
    </>
  )
}
