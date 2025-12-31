/**
 * Leaderboard Component
 *
 * Displays a ranked list of students by tokens earned.
 * Features a podium for top 3 and a searchable table for all entries.
 */

import { useState, useMemo } from 'react'
import {
  Trophy,
  Medal,
  Star,
  Flame,
  Search,
  Users,
  RefreshCw,
  GraduationCap,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useLeaderboard } from '@/hooks/useGameCenter'
import { useGameSettings } from '@/hooks/useGameSettings'
import type { LeaderboardEntry } from '@/types'

interface LeaderboardProps {
  limit?: number
}

export default function Leaderboard({ limit = 20 }: LeaderboardProps) {
  const { entries, loading } = useLeaderboard({ limit })
  const { settings } = useGameSettings()

  const [searchTerm, setSearchTerm] = useState('')

  // Filter by search
  const filteredEntries = useMemo(() => {
    if (!searchTerm) {
      return entries
    }
    return entries.filter((entry) =>
      entry.studentName.toLowerCase().includes(searchTerm.toLowerCase())
    )
  }, [entries, searchTerm])

  // Check feature flags
  const showTokens = settings?.leaderboardShowTokens ?? true
  const showLevel = settings?.leaderboardShowLevel ?? true

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-8 h-8 text-amber-500 animate-spin" />
      </div>
    )
  }

  if (entries.length === 0) {
    return (
      <div className="bg-white rounded-xl p-12 text-center">
        <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900">Няма ученици в класацията</h3>
        <p className="text-gray-500 mt-2">
          Класацията ще се появи, когато учениците започнат да печелят токени.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Търси ученик..."
          className="w-full pl-12 pr-4 py-3 bg-white rounded-xl border border-gray-200 focus:ring-2 focus:ring-amber-500 focus:border-transparent"
        />
      </div>

      {/* Top 3 Podium */}
      {filteredEntries.length >= 3 && !searchTerm && (
        <div className="grid grid-cols-3 gap-4 mb-6">
          {/* 2nd Place */}
          <PodiumCard
            entry={filteredEntries[1]}
            place={2}
            showTokens={showTokens}
            showLevel={showLevel}
          />

          {/* 1st Place */}
          <PodiumCard
            entry={filteredEntries[0]}
            place={1}
            showTokens={showTokens}
            showLevel={showLevel}
          />

          {/* 3rd Place */}
          <PodiumCard
            entry={filteredEntries[2]}
            place={3}
            showTokens={showTokens}
            showLevel={showLevel}
          />
        </div>
      )}

      {/* Full Leaderboard Table */}
      <div className="bg-white rounded-xl overflow-hidden shadow-sm">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">#</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Ученик
              </th>
              {showLevel && (
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">
                  Ниво
                </th>
              )}
              {showTokens && (
                <>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">
                    Общо 🏆
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">
                    Баланс 🪙
                  </th>
                </>
              )}
              <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">
                Серия
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filteredEntries.map((entry, index) => (
              <LeaderboardRow
                key={entry.studentId}
                entry={entry}
                index={index}
                showTokens={showTokens}
                showLevel={showLevel}
              />
            ))}
          </tbody>
        </table>

        {filteredEntries.length === 0 && (
          <div className="py-12 text-center text-gray-500">
            <Search className="w-12 h-12 mx-auto mb-3 text-gray-300" />
            <p>Няма резултати за &ldquo;{searchTerm}&rdquo;</p>
          </div>
        )}
      </div>
    </div>
  )
}

// Podium Card Component
interface PodiumCardProps {
  entry: LeaderboardEntry
  place: 1 | 2 | 3
  showTokens: boolean
  showLevel: boolean
}

function PodiumCard({ entry, place, showTokens, showLevel }: PodiumCardProps) {
  const configs = {
    1: {
      bgClass: 'bg-gradient-to-br from-amber-400 to-yellow-500',
      iconBg: 'bg-white',
      iconColor: 'text-amber-500',
      textColor: 'text-amber-900',
      tokenColor: 'text-amber-900',
      scale: 'transform scale-110 shadow-lg',
      order: 'order-0 md:order-1',
      icon: Trophy,
      iconSize: 'w-8 h-8',
      avatarSize: 'w-14 h-14',
    },
    2: {
      bgClass: 'bg-white',
      iconBg: 'bg-gray-200',
      iconColor: 'text-gray-500',
      textColor: 'text-gray-900',
      tokenColor: 'text-gray-600',
      scale: '',
      order: 'order-1',
      icon: Medal,
      iconSize: 'w-6 h-6',
      avatarSize: 'w-12 h-12',
    },
    3: {
      bgClass: 'bg-white',
      iconBg: 'bg-orange-100',
      iconColor: 'text-orange-500',
      textColor: 'text-gray-900',
      tokenColor: 'text-orange-600',
      scale: '',
      order: 'order-2',
      icon: Medal,
      iconSize: 'w-6 h-6',
      avatarSize: 'w-12 h-12',
    },
  }

  const config = configs[place]
  const Icon = config.icon

  return (
    <div className={`${config.bgClass} rounded-xl p-4 text-center ${config.scale} ${config.order}`}>
      <div
        className={`${config.avatarSize} ${config.iconBg} rounded-full flex items-center justify-center mx-auto mb-2 ${place === 1 ? 'shadow-md' : ''}`}
      >
        <Icon className={`${config.iconSize} ${config.iconColor}`} />
      </div>
      <p className={`font-medium ${config.textColor} truncate`}>{entry.studentName}</p>
      {entry.isReadyForExam && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full font-medium mt-1">
          <GraduationCap className="w-3 h-3" />
          ИЗПИТ
        </span>
      )}
      {showTokens && (
        <>
          <p className={`text-${place === 1 ? '3xl' : '2xl'} font-bold ${config.tokenColor}`}>
            {entry.totalEarned}
          </p>
          <p className={`text-xs ${config.textColor} opacity-70`}>общо спечелени</p>
          <p className={`text-sm ${config.textColor} opacity-60 mt-1`}>🪙 {entry.tokens} налични</p>
        </>
      )}
      {showLevel && !showTokens && (
        <p className={`text-${place === 1 ? '3xl' : '2xl'} font-bold ${config.tokenColor}`}>
          Lv.{entry.level}
        </p>
      )}
    </div>
  )
}

// Leaderboard Row Component
interface LeaderboardRowProps {
  entry: LeaderboardEntry
  index: number
  showTokens: boolean
  showLevel: boolean
}

function LeaderboardRow({ entry, index, showTokens, showLevel }: LeaderboardRowProps) {
  const getRankStyle = (idx: number) => {
    if (idx === 0) {
      return 'bg-amber-400 text-amber-900'
    }
    if (idx === 1) {
      return 'bg-gray-300 text-gray-700'
    }
    if (idx === 2) {
      return 'bg-orange-300 text-orange-800'
    }
    return 'bg-gray-100 text-gray-600'
  }

  const getRowBg = (idx: number) => {
    if (idx < 3) {
      return 'bg-amber-50/30'
    }
    return ''
  }

  // Generate avatar color from name
  const getAvatarColor = (name: string) => {
    const colors = [
      'from-blue-400 to-blue-600',
      'from-green-400 to-green-600',
      'from-purple-400 to-purple-600',
      'from-pink-400 to-pink-600',
      'from-indigo-400 to-indigo-600',
      'from-teal-400 to-teal-600',
    ]
    const hash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
    return colors[hash % colors.length]
  }

  return (
    <tr className={`hover:bg-gray-50 ${getRowBg(index)}`}>
      <td className="px-4 py-3">
        <span
          className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${getRankStyle(index)}`}
        >
          {index + 1}
        </span>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          {entry.studentAvatar ? (
            <img
              src={entry.studentAvatar}
              alt={entry.studentName}
              loading="lazy"
              className="w-10 h-10 rounded-full object-cover"
            />
          ) : (
            <div
              className={`w-10 h-10 bg-gradient-to-br ${getAvatarColor(entry.studentName)} rounded-full flex items-center justify-center text-white font-bold`}
            >
              {entry.studentName.charAt(0)}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <p className="font-medium text-gray-900">{entry.studentName}</p>
              {entry.isReadyForExam && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full font-medium animate-pulse">
                  <GraduationCap className="w-3 h-3" />
                  ГОТОВ ЗА ИЗПИТ
                </span>
              )}
            </div>
          </div>
        </div>
      </td>
      {showLevel && (
        <td className="px-4 py-3 text-center">
          <div className="inline-flex items-center gap-1 px-2 py-1 bg-purple-100 text-purple-700 rounded-full text-sm font-medium">
            <Star className="w-3 h-3" />
            {entry.level}
          </div>
        </td>
      )}
      {showTokens && (
        <>
          {/* Total Earned - ranking metric */}
          <td className="px-4 py-3 text-center">
            <div className="inline-flex items-center gap-1 text-amber-600 font-bold">
              <TrendingUp className="w-4 h-4" />
              {entry.totalEarned}
            </div>
          </td>
          {/* Current Balance */}
          <td className="px-4 py-3 text-center">
            <div className="inline-flex items-center gap-1 text-green-600 font-medium">
              <Wallet className="w-4 h-4" />
              {entry.tokens}
            </div>
          </td>
        </>
      )}
      <td className="px-4 py-3 text-center">
        {entry.streak > 0 ? (
          <div className="inline-flex items-center gap-1 text-red-500 font-medium">
            <Flame className="w-4 h-4" />
            {entry.streak}
          </div>
        ) : (
          <span className="text-gray-400">-</span>
        )}
      </td>
    </tr>
  )
}
