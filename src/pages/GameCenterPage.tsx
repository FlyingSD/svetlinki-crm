/**
 * GameCenterPage - Bento Grid Dashboard Style
 *
 * Mobile-first gamification hub with:
 * - Bento grid layout matching DashboardPage style
 * - Stats cards with gradients
 * - Quick actions for lessons
 * - Compact lists for pending verifications
 * - Leaderboard preview
 */

import { useState, useMemo } from 'react'
import {
  Zap,
  BookOpen,
  CheckCircle2,
  Trophy,
  Gift,
  Settings,
  Users,
  Flame,
  Star,
  ChevronRight,
  Clock,
  FileText,
  Coins,
  Edit3,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useLeaderboard, useShopItems } from '@/hooks/useGameCenter'
import { useStudents } from '@/hooks/useStudents'
import { getStudentGroups } from '@/hooks/studentHelpers'
import { useGroups } from '@/hooks/useGroups'
import { getTodaysLessons } from '@/utils/gamification'

// GameCenter Components
import TodaysLessons from '@/components/gamecenter/TodaysLessons'
import LessonModal from '@/components/gamecenter/LessonModal'
import PendingVerifications, {
  type PendingStudentVerification,
} from '@/components/gamecenter/PendingVerifications'
import VerificationModal from '@/components/gamecenter/VerificationModal'
import Leaderboard from '@/components/gamecenter/Leaderboard'
import Shop from '@/components/gamecenter/Shop'
import GameSettingsModal from '@/components/gamecenter/GameSettingsModal'
import LessonTokensModal from '@/components/gamecenter/LessonTokensModal'
import EditProgressModal from '@/components/gamecenter/EditProgressModal'

import type { TodaysLesson } from '@/types'

type ViewType = 'dashboard' | 'lessons' | 'pending' | 'leaderboard' | 'shop'

export default function GameCenterPage() {
  const { isAdmin } = useAuth()
  const { students } = useStudents()
  const { groups } = useGroups()
  const { entries: leaderboard } = useLeaderboard({ limit: 10 })
  const { items: shopItems } = useShopItems()

  // Current view state
  const [activeView, setActiveView] = useState<ViewType>('dashboard')

  // Modal states
  const [selectedLesson, setSelectedLesson] = useState<TodaysLesson | null>(null)
  const [isLessonModalOpen, setIsLessonModalOpen] = useState(false)
  const [isHomeworkModalOpen, setIsHomeworkModalOpen] = useState(false) // For homework-only mode
  const [selectedVerification, setSelectedVerification] =
    useState<PendingStudentVerification | null>(null)
  const [isVerificationModalOpen, setIsVerificationModalOpen] = useState(false)
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false)
  const [isTokensModalOpen, setIsTokensModalOpen] = useState(false)
  const [isEditProgressModalOpen, setIsEditProgressModalOpen] = useState(false)

  // Create studentsByGroup map for getTodaysLessons
  const studentsByGroup = useMemo(() => {
    const map = new Map<string, typeof students>()
    if (!students) {
      return map
    }
    students.forEach((student) => {
      const groups = getStudentGroups(student)
      groups.forEach((g) => {
        const groupStudents = map.get(g) || []
        groupStudents.push(student)
        map.set(g, groupStudents)
      })
    })
    return map
  }, [students])

  // Calculated data
  const todaysLessons = useMemo(() => {
    if (!groups || !students) {
      return []
    }
    return getTodaysLessons(groups, students, studentsByGroup)
  }, [groups, students, studentsByGroup])

  const pendingStudents = useMemo(() => {
    return students?.filter((s) => s.activeHomework && s.activeHomework.markedRows > 0) || []
  }, [students])

  const totalPendingRows = useMemo(() => {
    return pendingStudents.reduce((sum, s) => sum + (s.activeHomework?.markedRows || 0), 0)
  }, [pendingStudents])

  const topStreak = useMemo(() => {
    return leaderboard[0]?.streak || 0
  }, [leaderboard])

  // Handlers
  const handleStartLesson = (lesson: TodaysLesson) => {
    setSelectedLesson(lesson)
    setIsLessonModalOpen(true)
  }

  const handleLessonComplete = () => {
    setIsLessonModalOpen(false)
    setSelectedLesson(null)
  }

  const handleHomeworkComplete = () => {
    setIsHomeworkModalOpen(false)
  }

  const handleOpenVerification = (item: PendingStudentVerification) => {
    setSelectedVerification(item)
    setIsVerificationModalOpen(true)
  }

  // Render based on active view
  if (activeView === 'lessons') {
    return (
      <div className="p-4 lg:p-6 space-y-4 animate-fade-in">
        <button
          onClick={() => setActiveView('dashboard')}
          className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1"
        >
          ← Назад към GameCenter
        </button>
        <TodaysLessons onStartLesson={handleStartLesson} />

        {selectedLesson && (
          <LessonModal
            lesson={selectedLesson}
            isOpen={isLessonModalOpen}
            onClose={() => {
              setIsLessonModalOpen(false)
              setSelectedLesson(null)
            }}
            onComplete={handleLessonComplete}
          />
        )}
      </div>
    )
  }

  if (activeView === 'pending') {
    return (
      <div className="p-4 lg:p-6 space-y-4 animate-fade-in">
        <button
          onClick={() => setActiveView('dashboard')}
          className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1"
        >
          ← Назад към GameCenter
        </button>
        <PendingVerifications onOpenVerificationModal={handleOpenVerification} />

        <VerificationModal
          item={selectedVerification}
          isOpen={isVerificationModalOpen}
          onClose={() => {
            setIsVerificationModalOpen(false)
            setSelectedVerification(null)
          }}
        />
      </div>
    )
  }

  if (activeView === 'leaderboard') {
    return (
      <div className="p-4 lg:p-6 space-y-4 animate-fade-in">
        <button
          onClick={() => setActiveView('dashboard')}
          className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1"
        >
          ← Назад към GameCenter
        </button>
        <Leaderboard limit={50} />
      </div>
    )
  }

  if (activeView === 'shop') {
    return (
      <div className="p-4 lg:p-6 space-y-4 animate-fade-in">
        <button
          onClick={() => setActiveView('dashboard')}
          className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1"
        >
          ← Назад към GameCenter
        </button>
        <Shop />
      </div>
    )
  }

  // Dashboard View (default)
  return (
    <div className="p-4 lg:p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="relative mb-4 lg:mb-8">
        <div className="relative z-10 flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-1 lg:mb-2">
              <div className="w-10 h-10 lg:w-12 lg:h-12 bg-gradient-to-br from-amber-400 to-yellow-500 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/30">
                <Zap className="w-6 h-6 lg:w-7 lg:h-7 text-amber-900" />
              </div>
              <h1 className="text-2xl lg:text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-amber-600 to-yellow-600">
                GameCenter
              </h1>
            </div>
            <p className="text-gray-500 text-sm lg:text-lg">
              Мотивация чрез <span className="font-semibold text-amber-600">игрификация</span>
            </p>
          </div>
          {isAdmin && (
            <button
              onClick={() => setIsSettingsModalOpen(true)}
              className="p-2 lg:p-3 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 hover:border-gray-300 transition-all shadow-sm"
            >
              <Settings className="w-5 h-5 text-gray-600" />
            </button>
          )}
        </div>
        {/* Abstract background blobs */}
        <div className="absolute top-0 right-0 -z-10 opacity-30 blur-3xl transform translate-x-1/2 -translate-y-1/2 hidden lg:block">
          <div className="w-64 h-64 bg-amber-300 rounded-full mix-blend-multiply filter blur-xl animate-blob"></div>
          <div className="w-64 h-64 bg-yellow-300 rounded-full mix-blend-multiply filter blur-xl animate-blob animation-delay-2000 ml-12"></div>
        </div>
      </div>

      {/* Stats Cards - 2x2 Grid */}
      <div className="grid grid-cols-2 gap-3 lg:gap-4">
        {/* Today's Lessons */}
        <div className="relative overflow-hidden rounded-xl p-4 bg-gradient-to-br from-blue-500 to-cyan-600 text-white shadow-lg shadow-blue-500/20 group hover:scale-[1.02] transition-transform duration-300">
          <div className="relative z-10">
            <div className="flex justify-between items-start mb-2">
              <div className="p-1.5 bg-white/20 backdrop-blur-md rounded-lg">
                <BookOpen className="w-4 h-4 text-white" />
              </div>
            </div>
            <p className="text-blue-50 text-xs font-medium mb-0.5">Днешни уроци</p>
            <h3 className="text-2xl font-bold tracking-tight">{todaysLessons.length}</h3>
          </div>
        </div>

        {/* Pending Verifications */}
        <div className="relative overflow-hidden rounded-xl p-4 bg-gradient-to-br from-orange-500 to-amber-600 text-white shadow-lg shadow-orange-500/20 group hover:scale-[1.02] transition-transform duration-300">
          <div className="relative z-10">
            <div className="flex justify-between items-start mb-2">
              <div className="p-1.5 bg-white/20 backdrop-blur-md rounded-lg">
                <CheckCircle2 className="w-4 h-4 text-white" />
              </div>
              {pendingStudents.length > 0 && (
                <span className="px-2 py-0.5 bg-white/20 rounded-full text-xs font-bold">
                  {totalPendingRows} реда
                </span>
              )}
            </div>
            <p className="text-orange-50 text-xs font-medium mb-0.5">Чакащи проверка</p>
            <h3 className="text-2xl font-bold tracking-tight">{pendingStudents.length}</h3>
          </div>
        </div>

        {/* Top Streak */}
        <div className="relative overflow-hidden rounded-xl p-4 bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-lg shadow-rose-500/20 group hover:scale-[1.02] transition-transform duration-300">
          <div className="relative z-10">
            <div className="flex justify-between items-start mb-2">
              <div className="p-1.5 bg-white/20 backdrop-blur-md rounded-lg">
                <Flame className="w-4 h-4 text-white" />
              </div>
            </div>
            <p className="text-rose-50 text-xs font-medium mb-0.5">Най-дълга серия</p>
            <h3 className="text-2xl font-bold tracking-tight">{topStreak} 🔥</h3>
          </div>
        </div>

        {/* Active Students */}
        <div className="relative overflow-hidden rounded-xl p-4 bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/20 group hover:scale-[1.02] transition-transform duration-300">
          <div className="relative z-10">
            <div className="flex justify-between items-start mb-2">
              <div className="p-1.5 bg-white/20 backdrop-blur-md rounded-lg">
                <Users className="w-4 h-4 text-white" />
              </div>
            </div>
            <p className="text-emerald-50 text-xs font-medium mb-0.5">Активни ученици</p>
            <h3 className="text-2xl font-bold tracking-tight">
              {students?.filter((s) => s.status === 'active').length || 0}
            </h3>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white border border-gray-100 rounded-2xl p-4 lg:p-6 shadow-sm">
        <h2 className="text-base lg:text-lg font-bold text-gray-900 mb-3 lg:mb-4 flex items-center gap-2">
          <div className="p-1.5 bg-amber-100 rounded-lg">
            <Zap className="w-4 h-4 text-amber-600" />
          </div>
          Бързи действия
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 lg:gap-4">
          {/* Lessons */}
          <button
            onClick={() => setActiveView('lessons')}
            className="relative group p-3 lg:p-4 bg-gray-50 hover:bg-white border border-gray-100 hover:border-blue-100 rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-blue-500/5 hover:-translate-y-1 text-left overflow-hidden"
          >
            <div className="p-2 lg:p-3 rounded-xl w-fit mb-2 lg:mb-3 transition-colors bg-blue-50 group-hover:scale-110 duration-300">
              <BookOpen className="w-5 h-5 lg:w-6 lg:h-6 text-blue-600" />
            </div>
            <span className="font-bold text-gray-700 group-hover:text-gray-900 block text-sm lg:text-base">
              Уроци
            </span>
            <span className="text-xs text-gray-500">{todaysLessons.length} днес</span>
            <div className="absolute inset-0 bg-gradient-to-br from-transparent to-white/0 group-hover:to-blue-50/30 transition-all pointer-events-none" />
          </button>

          {/* Homework - Opens LessonModal in homework-only mode */}
          <button
            onClick={() => setIsHomeworkModalOpen(true)}
            className="relative group p-3 lg:p-4 bg-gray-50 hover:bg-white border border-gray-100 hover:border-green-100 rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-green-500/5 hover:-translate-y-1 text-left overflow-hidden"
          >
            <div className="p-2 lg:p-3 rounded-xl w-fit mb-2 lg:mb-3 transition-colors bg-green-50 group-hover:scale-110 duration-300">
              <FileText className="w-5 h-5 lg:w-6 lg:h-6 text-green-600" />
            </div>
            <span className="font-bold text-gray-700 group-hover:text-gray-900 block text-sm lg:text-base">
              Домашно
            </span>
            <span className="text-xs text-gray-500">Задай на група</span>
            <div className="absolute inset-0 bg-gradient-to-br from-transparent to-white/0 group-hover:to-green-50/30 transition-all pointer-events-none" />
          </button>

          {/* Tokens - Award tokens during lesson */}
          <button
            onClick={() => setIsTokensModalOpen(true)}
            className="relative group p-3 lg:p-4 bg-gray-50 hover:bg-white border border-gray-100 hover:border-yellow-100 rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-yellow-500/5 hover:-translate-y-1 text-left overflow-hidden"
          >
            <div className="p-2 lg:p-3 rounded-xl w-fit mb-2 lg:mb-3 transition-colors bg-yellow-50 group-hover:scale-110 duration-300">
              <Coins className="w-5 h-5 lg:w-6 lg:h-6 text-yellow-600" />
            </div>
            <span className="font-bold text-gray-700 group-hover:text-gray-900 block text-sm lg:text-base">
              Токени
            </span>
            <span className="text-xs text-gray-500">От урок</span>
            <div className="absolute inset-0 bg-gradient-to-br from-transparent to-white/0 group-hover:to-yellow-50/30 transition-all pointer-events-none" />
          </button>

          {/* Pending */}
          <button
            onClick={() => setActiveView('pending')}
            className="relative group p-3 lg:p-4 bg-gray-50 hover:bg-white border border-gray-100 hover:border-orange-100 rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-orange-500/5 hover:-translate-y-1 text-left overflow-hidden"
          >
            <div className="p-2 lg:p-3 rounded-xl w-fit mb-2 lg:mb-3 transition-colors bg-orange-50 group-hover:scale-110 duration-300 relative">
              <CheckCircle2 className="w-5 h-5 lg:w-6 lg:h-6 text-orange-600" />
              {pendingStudents.length > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {pendingStudents.length > 9 ? '9+' : pendingStudents.length}
                </span>
              )}
            </div>
            <span className="font-bold text-gray-700 group-hover:text-gray-900 block text-sm lg:text-base">
              Проверки
            </span>
            <span className="text-xs text-gray-500">{totalPendingRows} реда</span>
            <div className="absolute inset-0 bg-gradient-to-br from-transparent to-white/0 group-hover:to-orange-50/30 transition-all pointer-events-none" />
          </button>

          {/* Leaderboard */}
          <button
            onClick={() => setActiveView('leaderboard')}
            className="relative group p-3 lg:p-4 bg-gray-50 hover:bg-white border border-gray-100 hover:border-amber-100 rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-amber-500/5 hover:-translate-y-1 text-left overflow-hidden"
          >
            <div className="p-2 lg:p-3 rounded-xl w-fit mb-2 lg:mb-3 transition-colors bg-amber-50 group-hover:scale-110 duration-300">
              <Trophy className="w-5 h-5 lg:w-6 lg:h-6 text-amber-600" />
            </div>
            <span className="font-bold text-gray-700 group-hover:text-gray-900 block text-sm lg:text-base">
              Класация
            </span>
            <span className="text-xs text-gray-500">{leaderboard.length} ученика</span>
            <div className="absolute inset-0 bg-gradient-to-br from-transparent to-white/0 group-hover:to-amber-50/30 transition-all pointer-events-none" />
          </button>

          {/* Shop */}
          <button
            onClick={() => setActiveView('shop')}
            className="relative group p-3 lg:p-4 bg-gray-50 hover:bg-white border border-gray-100 hover:border-purple-100 rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-purple-500/5 hover:-translate-y-1 text-left overflow-hidden"
          >
            <div className="p-2 lg:p-3 rounded-xl w-fit mb-2 lg:mb-3 transition-colors bg-purple-50 group-hover:scale-110 duration-300">
              <Gift className="w-5 h-5 lg:w-6 lg:h-6 text-purple-600" />
            </div>
            <span className="font-bold text-gray-700 group-hover:text-gray-900 block text-sm lg:text-base">
              Магазин
            </span>
            <span className="text-xs text-gray-500">{shopItems?.length || 0} награди</span>
            <div className="absolute inset-0 bg-gradient-to-br from-transparent to-white/0 group-hover:to-purple-50/30 transition-all pointer-events-none" />
          </button>

          {/* Edit Progress - Admin Only */}
          {isAdmin && (
            <button
              onClick={() => setIsEditProgressModalOpen(true)}
              className="relative group p-3 lg:p-4 bg-gray-50 hover:bg-white border border-gray-100 hover:border-violet-100 rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-violet-500/5 hover:-translate-y-1 text-left overflow-hidden"
            >
              <div className="p-2 lg:p-3 rounded-xl w-fit mb-2 lg:mb-3 transition-colors bg-violet-50 group-hover:scale-110 duration-300">
                <Edit3 className="w-5 h-5 lg:w-6 lg:h-6 text-violet-600" />
              </div>
              <span className="font-bold text-gray-700 group-hover:text-gray-900 block text-sm lg:text-base">
                Редактирай
              </span>
              <span className="text-xs text-gray-500">Напредък</span>
              <div className="absolute inset-0 bg-gradient-to-br from-transparent to-white/0 group-hover:to-violet-50/30 transition-all pointer-events-none" />
            </button>
          )}
        </div>
      </div>

      {/* Main Content Grid - Lessons + Pending + Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
        {/* Today's Lessons - Takes 2/3 on desktop */}
        <div className="lg:col-span-2 bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
          <div className="p-3 lg:p-4 border-b border-gray-50 flex items-center justify-between">
            <h2 className="text-sm lg:text-base font-bold text-gray-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-500" />
              Днешни уроци
            </h2>
            <button
              onClick={() => setActiveView('lessons')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1"
            >
              Виж всички
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          <div className="p-3 lg:p-4 max-h-[300px] overflow-y-auto">
            {todaysLessons.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-gray-400">
                <BookOpen className="w-8 h-8 mb-2 opacity-30" />
                <span className="text-sm">Няма уроци днес</span>
              </div>
            ) : (
              <div className="space-y-2">
                {todaysLessons.slice(0, 4).map((lesson) => (
                  <button
                    key={lesson.id}
                    onClick={() => handleStartLesson(lesson)}
                    className="w-full p-3 rounded-lg bg-blue-50/50 hover:bg-blue-50 border border-transparent hover:border-blue-100 transition-all flex justify-between items-center text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                        {lesson.type === 'group' ? (
                          <Users className="w-5 h-5" />
                        ) : (
                          <Star className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="font-medium text-gray-800 text-sm block truncate">
                          {lesson.name}
                        </span>
                        <span className="text-xs text-gray-500">
                          {lesson.time} • {lesson.studentCount} ученика
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column - Pending + Leaderboard */}
        <div className="lg:col-span-1 space-y-4">
          {/* Pending Verifications - Compact */}
          <div className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
            <div className="p-3 border-b border-gray-50 flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-orange-500" />
                Чакащи проверка
              </h2>
              {pendingStudents.length > 0 && (
                <span className="text-xs font-semibold px-2 py-0.5 bg-orange-100 text-orange-600 rounded-full">
                  {pendingStudents.length}
                </span>
              )}
            </div>
            <div className="p-2 max-h-[180px] overflow-y-auto">
              {pendingStudents.length === 0 ? (
                <div className="flex items-center justify-center py-4 text-gray-400">
                  <CheckCircle2 className="w-5 h-5 mr-2 text-emerald-500/50" />
                  <span className="text-sm text-emerald-600/70">Всичко е проверено!</span>
                </div>
              ) : (
                <div className="space-y-1">
                  {pendingStudents.slice(0, 4).map((student) => (
                    <button
                      key={student.id}
                      onClick={() => {
                        if (student.activeHomework) {
                          handleOpenVerification({
                            student,
                            gameProfile: null, // Will be loaded by VerificationModal
                            activeHomework: student.activeHomework,
                          })
                        }
                      }}
                      className="w-full p-2 rounded-lg bg-orange-50/50 hover:bg-orange-50 border border-transparent hover:border-orange-100 transition-all flex justify-between items-center text-left"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center font-bold text-xs shrink-0">
                          {student.name.charAt(0)}
                        </div>
                        <span className="font-medium text-gray-800 text-sm truncate">
                          {student.name}
                        </span>
                      </div>
                      <span className="font-bold text-orange-600 text-sm shrink-0">
                        {student.activeHomework?.markedRows} реда
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {pendingStudents.length > 4 && (
                <button
                  onClick={() => setActiveView('pending')}
                  className="mt-2 w-full flex items-center justify-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-800 py-2"
                >
                  Виж всички ({pendingStudents.length})
                  <ChevronRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Leaderboard Preview - Compact */}
          <div className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
            <div className="p-3 border-b border-gray-50 flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500" />
                Топ 3 ученика
              </h2>
              <button
                onClick={() => setActiveView('leaderboard')}
                className="text-xs font-semibold text-amber-600 hover:text-amber-800 flex items-center gap-1"
              >
                Пълна класация
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
            <div className="p-2">
              {leaderboard.length === 0 ? (
                <div className="flex items-center justify-center py-4 text-gray-400">
                  <Trophy className="w-5 h-5 mr-2 opacity-30" />
                  <span className="text-sm">Няма данни</span>
                </div>
              ) : (
                <div className="space-y-1">
                  {leaderboard.slice(0, 3).map((entry, index) => (
                    <div
                      key={entry.studentId}
                      className={`p-2 rounded-lg flex justify-between items-center ${
                        index === 0
                          ? 'bg-amber-50 border border-amber-100'
                          : index === 1
                            ? 'bg-gray-50 border border-gray-100'
                            : 'bg-orange-50/50 border border-orange-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            index === 0
                              ? 'bg-amber-400 text-amber-900'
                              : index === 1
                                ? 'bg-gray-300 text-gray-700'
                                : 'bg-orange-300 text-orange-800'
                          }`}
                        >
                          {index + 1}
                        </div>
                        <div className="min-w-0">
                          <span className="font-medium text-gray-800 text-sm block truncate">
                            {entry.studentName}
                          </span>
                          <span className="text-xs text-gray-500">Ниво {entry.level}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-bold text-amber-600 text-sm block">
                          {entry.tokens} ⭐
                        </span>
                        {entry.streak > 0 && (
                          <span className="text-xs text-rose-500">{entry.streak}🔥</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      {selectedLesson && (
        <LessonModal
          lesson={selectedLesson}
          isOpen={isLessonModalOpen}
          onClose={() => {
            setIsLessonModalOpen(false)
            setSelectedLesson(null)
          }}
          onComplete={handleLessonComplete}
        />
      )}

      {/* Homework-only Modal (no lesson) */}
      <LessonModal
        lesson={null}
        groups={groups}
        isOpen={isHomeworkModalOpen}
        onClose={() => setIsHomeworkModalOpen(false)}
        onComplete={handleHomeworkComplete}
      />

      <VerificationModal
        item={selectedVerification}
        isOpen={isVerificationModalOpen}
        onClose={() => {
          setIsVerificationModalOpen(false)
          setSelectedVerification(null)
        }}
      />

      <GameSettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
      />

      <LessonTokensModal isOpen={isTokensModalOpen} onClose={() => setIsTokensModalOpen(false)} />

      <EditProgressModal
        isOpen={isEditProgressModalOpen}
        onClose={() => setIsEditProgressModalOpen(false)}
      />
    </div>
  )
}
