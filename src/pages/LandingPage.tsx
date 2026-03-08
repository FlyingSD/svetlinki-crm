/**
 * Landing Page
 * Entry point for unauthenticated users
 * Shows login options for Parent and Teacher
 * Hidden admin access: double tap on copyright text → /sys
 */

import { useRef, useState, Suspense, lazy } from 'react'
import { Link } from 'react-router-dom'
import { Users, GraduationCap } from 'lucide-react'
import SvetlinkiBackground from '@/components/parent/SvetlinkiBackground'
import PWAInstallPrompt from '@/components/PWAInstallPrompt'

const AdminLoginPage = lazy(() => import('@/pages/AdminLoginPage'))

export default function LandingPage() {
  const lastTapRef = useRef<number>(0)
  const [showAdminLogin, setShowAdminLogin] = useState(false)

  // Double tap handler for hidden admin access
  const handleFooterTap = () => {
    const now = Date.now()
    const DOUBLE_TAP_DELAY = 400 // ms

    if (now - lastTapRef.current < DOUBLE_TAP_DELAY) {
      setShowAdminLogin(true)
    }
    lastTapRef.current = now
  }

  if (showAdminLogin) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-cream-50" />}>
        <AdminLoginPage />
      </Suspense>
    )
  }

  return (
    <div className="h-dvh overflow-y-auto">
      <div className="min-h-full flex items-center justify-center p-4 sm:p-6 relative">
        {/* Dark Animated Background from Parent Portal */}
        <SvetlinkiBackground />

        {/* PWA Install Prompt */}
        <PWAInstallPrompt />

        <div className="max-w-4xl w-full relative z-10">
          {/* Header */}
          <header className="text-center mb-10 sm:mb-14">
            {/* Logo with subtle glow */}
            <div
              className="relative inline-block mb-4 animate-fade-in"
              style={{ animationDuration: '0.6s' }}
            >
              <div className="absolute inset-0 bg-[#FDD649]/20 blur-3xl rounded-full scale-150" />
              <img
                src="https://firebasestorage.googleapis.com/v0/b/your-firebase-project.firebasestorage.app/o/assets%2FLogo%20Malko.png?alt=media"
                alt="Светлинки"
                className="w-28 h-28 sm:w-36 sm:h-36 mx-auto relative drop-shadow-2xl object-contain"
              />
            </div>

            {/* Subtitle - Учебен Център */}
            <p
              className="text-sm sm:text-base font-semibold text-white/80 tracking-[0.3em] uppercase mb-3 animate-fade-in"
              style={{
                fontFamily: 'Quicksand, sans-serif',
                animationDelay: '0.05s',
                animationDuration: '0.4s',
              }}
            >
              Учебен Център
            </p>

            {/* Main Title - СВЕТЛИНКИ */}
            <h1
              className="text-4xl sm:text-5xl md:text-6xl font-black text-white mb-5 tracking-tight animate-fade-in"
              style={{
                fontFamily: 'Nunito, sans-serif',
                animationDelay: '0.08s',
                animationDuration: '0.4s',
                textShadow: '0 4px 30px rgba(253, 214, 73, 0.25)',
              }}
            >
              СВЕТЛИНКИ
            </h1>

            {/* Description */}
            <p
              className="text-base sm:text-lg text-white/70 max-w-md mx-auto leading-relaxed animate-fade-in"
              style={{
                fontFamily: 'Quicksand, sans-serif',
                fontWeight: 500,
                animationDelay: '0.1s',
                animationDuration: '0.4s',
              }}
            >
              Добре дошли! Изберете вашия профил за достъп до системата.
            </p>
          </header>

          {/* Login Options */}
          <div className="grid md:grid-cols-2 gap-5 sm:gap-8 max-w-3xl mx-auto px-2">
            {/* Parent Login */}
            <Link
              to="/login/parent"
              className="group relative rounded-2xl sm:rounded-3xl overflow-hidden transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_20px_50px_-12px_rgba(253,214,73,0.3)] animate-slide-up"
              style={{ animationDelay: '0.12s', animationFillMode: 'backwards' }}
              data-testid="parent-login-button"
            >
              {/* Left accent border */}
              <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-[#FDD649] to-[#E85D26] z-10" />

              {/* Glass background with dark overlay for text readability */}
              <div className="absolute inset-0 bg-white/10 backdrop-blur-xl" />
              <div className="absolute inset-0 bg-gradient-to-br from-black/20 via-black/10 to-transparent" />

              {/* Content */}
              <div className="relative p-6 sm:p-8">
                {/* Icon Container with glow */}
                <div className="relative w-14 h-14 sm:w-16 sm:h-16 mb-5">
                  <div className="absolute inset-0 bg-gradient-to-br from-[#FDD649] to-[#E85D26] rounded-xl blur-md opacity-60 group-hover:opacity-80 transition-opacity duration-300" />
                  <div className="relative w-full h-full bg-gradient-to-br from-[#FDD649] to-[#E85D26] rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform duration-300 shadow-lg">
                    <Users className="w-7 h-7 sm:w-8 sm:h-8 text-[#1A254F]" strokeWidth={2.5} />
                  </div>
                </div>

                {/* Title */}
                <h2
                  className="text-xl sm:text-2xl font-extrabold text-white mb-2 group-hover:text-[#FDD649] transition-colors duration-200"
                  style={{
                    fontFamily: 'Nunito, sans-serif',
                    textShadow: '0 2px 10px rgba(0,0,0,0.5), 0 1px 3px rgba(0,0,0,0.3)',
                  }}
                >
                  Вход за Родител
                </h2>

                {/* Description */}
                <p
                  className="text-white/90 text-sm sm:text-[15px] mb-5 leading-relaxed"
                  style={{
                    fontFamily: 'Quicksand, sans-serif',
                    fontWeight: 600,
                    textShadow: '0 1px 8px rgba(0,0,0,0.4), 0 1px 2px rgba(0,0,0,0.2)',
                  }}
                >
                  Следете успехите на вашите деца — домашни, плащания и присъствия.
                </p>

                {/* CTA Pill Button */}
                <div
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-[#FDD649] to-[#E85D26] text-[#1A254F] font-bold text-sm sm:text-base group-hover:gap-3 group-hover:shadow-lg group-hover:shadow-[#FDD649]/30 transition-all duration-200"
                  style={{ fontFamily: 'Quicksand, sans-serif' }}
                >
                  <span>Към профила</span>
                  <span className="text-lg sm:text-xl group-hover:translate-x-1 transition-transform duration-200">
                    →
                  </span>
                </div>
              </div>
            </Link>

            {/* Teacher Login */}
            <Link
              to="/login/teacher"
              className="group relative rounded-2xl sm:rounded-3xl overflow-hidden transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_20px_50px_-12px_rgba(110,142,240,0.3)] animate-slide-up"
              style={{ animationDelay: '0.15s', animationFillMode: 'backwards' }}
              data-testid="teacher-login-button"
            >
              {/* Left accent border */}
              <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-[#6E8EF0] to-[#5B7DE8] z-10" />

              {/* Glass background with dark overlay for text readability */}
              <div className="absolute inset-0 bg-white/10 backdrop-blur-xl" />
              <div className="absolute inset-0 bg-gradient-to-br from-black/20 via-black/10 to-transparent" />

              {/* Content */}
              <div className="relative p-6 sm:p-8">
                {/* Icon Container with glow */}
                <div className="relative w-14 h-14 sm:w-16 sm:h-16 mb-5">
                  <div className="absolute inset-0 bg-gradient-to-br from-[#6E8EF0] to-[#5B7DE8] rounded-xl blur-md opacity-60 group-hover:opacity-80 transition-opacity duration-300" />
                  <div className="relative w-full h-full bg-gradient-to-br from-[#6E8EF0] to-[#5B7DE8] rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform duration-300 shadow-lg">
                    <GraduationCap className="w-7 h-7 sm:w-8 sm:h-8 text-white" strokeWidth={2.5} />
                  </div>
                </div>

                {/* Title */}
                <h2
                  className="text-xl sm:text-2xl font-extrabold text-white mb-2 group-hover:text-[#6E8EF0] transition-colors duration-200"
                  style={{
                    fontFamily: 'Nunito, sans-serif',
                    textShadow: '0 2px 10px rgba(0,0,0,0.5), 0 1px 3px rgba(0,0,0,0.3)',
                  }}
                >
                  Вход за Учител
                </h2>

                {/* Description */}
                <p
                  className="text-white/90 text-sm sm:text-[15px] mb-5 leading-relaxed"
                  style={{
                    fontFamily: 'Quicksand, sans-serif',
                    fontWeight: 600,
                    textShadow: '0 1px 8px rgba(0,0,0,0.4), 0 1px 2px rgba(0,0,0,0.2)',
                  }}
                >
                  Управлявайте групи, ученици и следете техния напредък.
                </p>

                {/* CTA Pill Button */}
                <div
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-[#6E8EF0] to-[#5B7DE8] text-white font-bold text-sm sm:text-base group-hover:gap-3 group-hover:shadow-lg group-hover:shadow-[#6E8EF0]/30 transition-all duration-200"
                  style={{ fontFamily: 'Quicksand, sans-serif' }}
                >
                  <span>Към профила</span>
                  <span className="text-lg sm:text-xl group-hover:translate-x-1 transition-transform duration-200">
                    →
                  </span>
                </div>
              </div>
            </Link>
          </div>

          {/* Footer - Double tap for hidden admin access */}
          <footer
            className="text-center mt-10 sm:mt-14 text-xs sm:text-sm text-white/50 animate-fade-in select-none cursor-default"
            style={{
              fontFamily: 'Quicksand, sans-serif',
              fontWeight: 500,
              animationDelay: '0.2s',
              animationFillMode: 'backwards',
            }}
            onClick={handleFooterTap}
          >
            <p>© {new Date().getFullYear()} Светлинки · Учебен Център</p>
          </footer>
        </div>
      </div>
    </div>
  )
}
