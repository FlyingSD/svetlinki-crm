import { useState } from 'react'
import { LogIn, Mail, Lock, User, Chrome } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'

export default function LoginPage() {
  const { signInWithEmail, signInWithGoogle, signUp, loading } = useAuth()
  const [isSignUp, setIsSignUp] = useState(false)
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    name: '',
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    if (isSignUp) {
      await signUp(formData?.email, formData?.password, formData?.name)
    } else {
      await signInWithEmail(formData?.email, formData?.password)
    }
  }

  const handleGoogleLogin = async () => {
    await signInWithGoogle()
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-cream-50 via-white to-amber-50 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background Animated Symbols */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[10%] left-[10%] text-amber-200 text-4xl font-bold animate-float opacity-50">+</div>
        <div className="absolute top-[20%] right-[15%] text-orange-200 text-3xl font-bold animate-float-delayed opacity-50">÷</div>
        <div className="absolute bottom-[15%] left-[20%] text-amber-300 text-5xl font-bold animate-float opacity-30">×</div>
        <div className="absolute bottom-[25%] right-[10%] text-orange-200 text-4xl font-bold animate-float-delayed opacity-40">−</div>
        <div className="absolute top-[40%] left-[5%] text-amber-100 text-6xl font-serif animate-float opacity-20">π</div>
        <div className="absolute top-[15%] right-[30%] text-orange-100 text-2xl font-bold animate-float opacity-60">∑</div>

        {/* Floating Particles */}
        <div className="absolute top-1/4 left-1/3 w-3 h-3 bg-amber-300 rounded-full animate-float opacity-20 blur-[1px]" />
        <div className="absolute bottom-1/3 right-1/4 w-4 h-4 bg-orange-300 rounded-full animate-float-delayed opacity-20 blur-[1px]" />
        <div className="absolute top-1/2 left-10 w-2 h-2 bg-amber-400 rounded-full animate-float opacity-10" />
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Logo & Title */}
        <div className="text-center mb-8 animate-fade-in">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-amber-400 to-orange-500 rounded-3xl mb-6 shadow-xl shadow-amber-500/20 transform hover:scale-105 transition-transform duration-300">
            <span className="text-4xl filter drop-shadow-md">💡</span>
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-3 tracking-tight">Светлинки CRM</h1>
          <p className="text-gray-500 text-lg">
            {isSignUp ? 'Създайте нов профил' : 'Добре дошли отново'}
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl shadow-amber-900/5 p-8 border border-white/50 animate-slide-in">
          {/* Tabs */}
          <div className="flex p-1.5 bg-gray-50/80 rounded-2xl mb-8 border border-gray-100">
            <button
              type="button"
              onClick={() => setIsSignUp(false)}
              data-testid="login-tab"
              className={`flex-1 py-3 px-4 rounded-xl font-semibold text-sm transition-all duration-300 ${!isSignUp
                  ? 'bg-white text-amber-600 shadow-sm ring-1 ring-black/5'
                  : 'text-gray-500 hover:text-gray-700'
                }`}
            >
              Вход
            </button>
            <button
              type="button"
              onClick={() => setIsSignUp(true)}
              data-testid="signup-tab"
              className={`flex-1 py-3 px-4 rounded-xl font-semibold text-sm transition-all duration-300 ${isSignUp
                  ? 'bg-white text-amber-600 shadow-sm ring-1 ring-black/5'
                  : 'text-gray-500 hover:text-gray-700'
                }`}
            >
              Регистрация
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {isSignUp && (
              <div className="group">
                <label className="block text-sm font-medium text-gray-700 mb-1.5 ml-1">Име</label>
                <div className="relative transition-all duration-300 focus-within:scale-[1.01]">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-amber-500 transition-colors">
                    <User className="w-5 h-5" />
                  </div>
                  <input
                    type="text"
                    required
                    data-testid="signup-name-input"
                    className="w-full bg-gray-50/50 border border-gray-200 rounded-2xl py-3.5 pl-12 pr-4 text-gray-900 placeholder-gray-400 outline-none focus:border-amber-400 focus:ring-4 focus:ring-amber-100 transition-all duration-300"
                    placeholder="Как се казвате?"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
              </div>
            )}

            <div className="group">
              <label className="block text-sm font-medium text-gray-700 mb-1.5 ml-1">Имейл</label>
              <div className="relative transition-all duration-300 focus-within:scale-[1.01]">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-amber-500 transition-colors">
                  <Mail className="w-5 h-5" />
                </div>
                <input
                  type="email"
                  required
                  data-testid="login-email-input"
                  className="w-full bg-gray-50/50 border border-gray-200 rounded-2xl py-3.5 pl-12 pr-4 text-gray-900 placeholder-gray-400 outline-none focus:border-amber-400 focus:ring-4 focus:ring-amber-100 transition-all duration-300"
                  placeholder="name@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
            </div>

            <div className="group">
              <label className="block text-sm font-medium text-gray-700 mb-1.5 ml-1">Парола</label>
              <div className="relative transition-all duration-300 focus-within:scale-[1.01]">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-amber-500 transition-colors">
                  <Lock className="w-5 h-5" />
                </div>
                <input
                  type="password"
                  required
                  data-testid="login-password-input"
                  className="w-full bg-gray-50/50 border border-gray-200 rounded-2xl py-3.5 pl-12 pr-4 text-gray-900 placeholder-gray-400 outline-none focus:border-amber-400 focus:ring-4 focus:ring-amber-100 transition-all duration-300"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              data-testid="login-submit-button"
              className="w-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600 text-white font-bold py-4 px-6 rounded-2xl shadow-lg shadow-amber-500/30 hover:shadow-xl hover:shadow-amber-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 border-3 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Обработка...</span>
                </div>
              ) : (
                <>
                  <LogIn className="w-5 h-5" />
                  {isSignUp ? 'Създай акаунт' : 'Вход в системата'}
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-100" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-gray-400 font-medium">или продължете с</span>
            </div>
          </div>

          {/* Google Sign In */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            data-testid="google-login-button"
            className="w-full bg-white hover:bg-gray-50 text-gray-800 font-semibold py-3.5 px-6 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all duration-300 flex items-center justify-center gap-3 group"
          >
            <Chrome className="w-5 h-5 text-gray-400 group-hover:text-blue-500 transition-colors" />
            <span className="group-hover:text-gray-900 transition-colors">
              Google
            </span>
          </button>

          {/* Demo Credentials */}
          {!isSignUp && (
            <div className="mt-8 p-5 bg-amber-50/50 rounded-2xl border border-amber-100/50 animate-fade-in">
              <h3 className="text-sm font-bold text-amber-800/80 mb-3 flex items-center gap-2 uppercase tracking-wide">
                <span className="text-lg">🔐</span>
                Демо достъп
              </h3>
              <div className="space-y-2 bg-white/50 p-3 rounded-xl border border-amber-100/30">
                <div className="flex items-center justify-between text-sm group cursor-pointer hover:bg-white p-1.5 rounded-lg transition-colors"
                  onClick={() => navigator.clipboard.writeText('admin@svetlinki.bg')}>
                  <span className="text-gray-500">Email:</span>
                  <code className="bg-amber-100/50 px-2 py-0.5 rounded text-amber-900 font-mono font-medium group-hover:bg-amber-200/50 transition-colors">admin@svetlinki.bg</code>
                </div>
                <div className="flex items-center justify-between text-sm group cursor-pointer hover:bg-white p-1.5 rounded-lg transition-colors"
                  onClick={() => navigator.clipboard.writeText('REDACTED_PASSWORD')}>
                  <span className="text-gray-500">Pass:</span>
                  <code className="bg-amber-100/50 px-2 py-0.5 rounded text-amber-900 font-mono font-medium group-hover:bg-amber-200/50 transition-colors">REDACTED_PASSWORD</code>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <p className="text-center text-sm text-gray-400 mt-8 font-medium">
          &copy; {new Date().getFullYear()} Светлинки CRM. Всички права запазени.
        </p>
      </div>
    </div>
  )
}
