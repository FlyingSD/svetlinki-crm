/**
 * Parent Login Page
 * Login page for parents with email/password authentication
 */

import { Link } from 'react-router-dom'
import { Mail } from 'lucide-react'
import LoginPage from '@/components/LoginPage'

export default function ParentLoginPage() {
  return (
    <LoginPage
      color="yellow"
      title="Вход за Родител"
      subtitle="Влезте в профила си за достъп до информация за вашите деца"
      icon={Mail}
      storagePrefix="parent"
      redirectTo="/parent"
      forgotPasswordRole="parent"
      footerText="Светлинки · Родителски Портал"
      extraContent={
        <>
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
        </>
      }
    />
  )
}
