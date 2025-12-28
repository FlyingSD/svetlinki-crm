/**
 * Landing Page
 * Entry point for unauthenticated users
 * Shows login options for Parent and Teacher
 */

import { Link } from 'react-router-dom'
import { Users, GraduationCap } from 'lucide-react'
import SvetlinkiBackground from '@/components/parent/SvetlinkiBackground'

export default function LandingPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* Dark Animated Background from Parent Portal */}
      <SvetlinkiBackground />

      <div className="max-w-4xl w-full relative z-10">
        {/* Header */}
        <div className="text-center mb-12 animate-fade-in">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-[#FDD649] to-[#E85D26] rounded-3xl mb-6 shadow-xl shadow-[#FDD649]/30 transform hover:scale-110 transition-transform duration-300">
            <span className="text-4xl filter drop-shadow-md">💡</span>
          </div>
          <h1 className="text-5xl font-bold text-white mb-4 tracking-tight leading-tight">
            Добре дошли в <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FDD649] to-[#E85D26]">Светлинки CRM</span>
          </h1>
          <p className="text-xl text-white/60 max-w-2xl mx-auto">Изберете вашия профил за вход, за да продължите</p>
        </div>

        {/* Login Options */}
        <div className="grid md:grid-cols-2 gap-8 max-w-3xl mx-auto">
          {/* Parent Login */}
          <Link
            to="/login/parent"
            className="group relative glass-panel rounded-3xl p-8 hover:bg-white/10 transition-all duration-300 hover:-translate-y-1 animate-slide-in"
            style={{ animationDelay: '0.1s' }}
            data-testid="parent-login-button"
          >
            <div className="relative">
              <div className="w-20 h-20 bg-gradient-to-br from-[#FDD649] to-[#E85D26] rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300 shadow-lg shadow-[#FDD649]/30">
                <Users className="w-10 h-10 text-[#1A254F]" />
              </div>

              <h2 className="text-2xl font-bold text-white mb-3 group-hover:text-[#FDD649] transition-colors">Вход за Родител</h2>

              <p className="text-white/60 mb-6 leading-relaxed">
                Преглеждайте информация за вашите деца, плащания, домашни и присъствия.
              </p>

              <div className="flex items-center text-[#FDD649] font-bold group-hover:gap-3 gap-2 transition-all">
                <span>Влезте в профила си</span>
                <span className="text-2xl group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>
          </Link>

          {/* Teacher Login */}
          <Link
            to="/login/teacher"
            className="group relative glass-panel rounded-3xl p-8 hover:bg-white/10 transition-all duration-300 hover:-translate-y-1 animate-slide-in"
            style={{ animationDelay: '0.2s' }}
            data-testid="teacher-login-button"
          >
            <div className="relative">
              <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300 shadow-lg shadow-blue-500/30">
                <GraduationCap className="w-10 h-10 text-white" />
              </div>

              <h2 className="text-2xl font-bold text-white mb-3 group-hover:text-blue-400 transition-colors">Вход за Учител</h2>

              <p className="text-white/60 mb-6 leading-relaxed">
                Управлявайте вашите групи, ученици, плащания, домашни и присъствия.
              </p>

              <div className="flex items-center text-blue-400 font-bold group-hover:gap-3 gap-2 transition-all">
                <span>Влезте в профила си</span>
                <span className="text-2xl group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>
          </Link>
        </div>

        {/* Footer */}
        <div className="text-center mt-12 text-sm text-white/40 font-medium">
          <p>© {new Date().getFullYear()} Светлинки CRM. Всички права запазени.</p>
        </div>
      </div>
    </div>
  )
}
