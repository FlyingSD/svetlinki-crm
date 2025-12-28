/**
 * GameSettingsModal Component
 *
 * Modal for editing GameCenter gamification settings.
 * Admin only - allows configuring tokens, streaks, levels, and features.
 */

import { useState, useEffect } from 'react'
import {
  X,
  Settings,
  Coins,
  Flame,
  GraduationCap,
  Trophy,
  ShoppingBag,
  Save,
  RotateCcw,
} from 'lucide-react'
import { useGameSettings, useUpdateGameSettings } from '@/hooks/useGameSettings'
import { DEFAULT_GAME_SETTINGS } from '@/utils/gamification'
import type { GameSettingsFormValues } from '@/types'

interface GameSettingsModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function GameSettingsModal({ isOpen, onClose }: GameSettingsModalProps) {
  const { settings, loading } = useGameSettings()
  const updateSettings = useUpdateGameSettings()

  // Form state
  const [formData, setFormData] = useState<GameSettingsFormValues>({
    tokensPerHomeworkRow: DEFAULT_GAME_SETTINGS.tokensPerHomeworkRow,
    streakBonus2Days: DEFAULT_GAME_SETTINGS.streakBonus2Days,
    streakBonus4Days: DEFAULT_GAME_SETTINGS.streakBonus4Days,
    streakBonusPerfectWeek: DEFAULT_GAME_SETTINGS.streakBonusPerfectWeek,
    levelUpBonus: DEFAULT_GAME_SETTINGS.levelUpBonus,
    lessonsLevel1_5to6: DEFAULT_GAME_SETTINGS.lessonsLevel1_5to6,
    lessonsLevel1_7to8: DEFAULT_GAME_SETTINGS.lessonsLevel1_7to8,
    lessonsLevel1_9to12: DEFAULT_GAME_SETTINGS.lessonsLevel1_9to12,
    lessonsLevel2Plus: DEFAULT_GAME_SETTINGS.lessonsLevel2Plus,
    leaderboardEnabled: DEFAULT_GAME_SETTINGS.leaderboardEnabled,
    leaderboardShowTokens: DEFAULT_GAME_SETTINGS.leaderboardShowTokens,
    leaderboardShowLevel: DEFAULT_GAME_SETTINGS.leaderboardShowLevel,
    shopEnabled: DEFAULT_GAME_SETTINGS.shopEnabled,
  })

  // Sync form with loaded settings
  useEffect(() => {
    if (settings) {
      setFormData({
        tokensPerHomeworkRow: settings.tokensPerHomeworkRow,
        streakBonus2Days: settings.streakBonus2Days,
        streakBonus4Days: settings.streakBonus4Days,
        streakBonusPerfectWeek: settings.streakBonusPerfectWeek,
        levelUpBonus: settings.levelUpBonus,
        lessonsLevel1_5to6: settings.lessonsLevel1_5to6,
        lessonsLevel1_7to8: settings.lessonsLevel1_7to8,
        lessonsLevel1_9to12: settings.lessonsLevel1_9to12,
        lessonsLevel2Plus: settings.lessonsLevel2Plus,
        leaderboardEnabled: settings.leaderboardEnabled,
        leaderboardShowTokens: settings.leaderboardShowTokens,
        leaderboardShowLevel: settings.leaderboardShowLevel,
        shopEnabled: settings.shopEnabled,
      })
    }
  }, [settings])

  // Handle number input change
  const handleNumberChange = (field: keyof GameSettingsFormValues, value: string) => {
    const numValue = parseInt(value, 10)
    if (!isNaN(numValue) && numValue >= 0) {
      setFormData((prev) => ({ ...prev, [field]: numValue }))
    }
  }

  // Handle toggle change
  const handleToggleChange = (field: keyof GameSettingsFormValues) => {
    setFormData((prev) => ({ ...prev, [field]: !prev[field] }))
  }

  // Reset to defaults
  const handleReset = () => {
    setFormData({
      tokensPerHomeworkRow: DEFAULT_GAME_SETTINGS.tokensPerHomeworkRow,
      streakBonus2Days: DEFAULT_GAME_SETTINGS.streakBonus2Days,
      streakBonus4Days: DEFAULT_GAME_SETTINGS.streakBonus4Days,
      streakBonusPerfectWeek: DEFAULT_GAME_SETTINGS.streakBonusPerfectWeek,
      levelUpBonus: DEFAULT_GAME_SETTINGS.levelUpBonus,
      lessonsLevel1_5to6: DEFAULT_GAME_SETTINGS.lessonsLevel1_5to6,
      lessonsLevel1_7to8: DEFAULT_GAME_SETTINGS.lessonsLevel1_7to8,
      lessonsLevel1_9to12: DEFAULT_GAME_SETTINGS.lessonsLevel1_9to12,
      lessonsLevel2Plus: DEFAULT_GAME_SETTINGS.lessonsLevel2Plus,
      leaderboardEnabled: DEFAULT_GAME_SETTINGS.leaderboardEnabled,
      leaderboardShowTokens: DEFAULT_GAME_SETTINGS.leaderboardShowTokens,
      leaderboardShowLevel: DEFAULT_GAME_SETTINGS.leaderboardShowLevel,
      shopEnabled: DEFAULT_GAME_SETTINGS.shopEnabled,
    })
  }

  // Save settings
  const handleSave = async () => {
    await updateSettings.mutateAsync(formData)
    onClose()
  }

  if (!isOpen) {return null}

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-gradient-to-r from-gray-700 to-gray-800">
          <div className="flex items-center gap-3 text-white">
            <Settings className="w-6 h-6" />
            <div>
              <h2 className="text-lg font-semibold">Настройки на GameCenter</h2>
              <p className="text-sm text-gray-300">Конфигурирай точки, нива и функции</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500" />
            </div>
          ) : (
            <>
              {/* Token Settings */}
              <section>
                <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900 mb-4">
                  <Coins className="w-5 h-5 text-amber-500" />
                  Токени
                </h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Токени на ред домашно
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={formData.tokensPerHomeworkRow}
                      onChange={(e) => handleNumberChange('tokensPerHomeworkRow', e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                    />
                    <p className="text-xs text-gray-400 mt-1">Колко токена за всеки ред домашно</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Бонус при ново ниво
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={formData.levelUpBonus}
                      onChange={(e) => handleNumberChange('levelUpBonus', e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                    />
                    <p className="text-xs text-gray-400 mt-1">Токени при преминаване на ниво</p>
                  </div>
                </div>
              </section>

              {/* Streak Bonuses */}
              <section>
                <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900 mb-4">
                  <Flame className="w-5 h-5 text-orange-500" />
                  Бонуси за серия
                </h3>
                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      2+ дни серия
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={formData.streakBonus2Days}
                      onChange={(e) => handleNumberChange('streakBonus2Days', e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      4+ дни серия
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={formData.streakBonus4Days}
                      onChange={(e) => handleNumberChange('streakBonus4Days', e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Перфектна седмица
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={formData.streakBonusPerfectWeek}
                      onChange={(e) => handleNumberChange('streakBonusPerfectWeek', e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                    />
                  </div>
                </div>
              </section>

              {/* Level Settings */}
              <section>
                <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900 mb-4">
                  <GraduationCap className="w-5 h-5 text-purple-500" />
                  Уроци за ниво
                </h3>
                <div className="space-y-4">
                  <p className="text-sm text-gray-500">
                    Брой уроци необходими за преминаване на Ниво 1 (по възрастова група):
                  </p>
                  <div className="grid sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        5-6 години
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={formData.lessonsLevel1_5to6}
                        onChange={(e) => handleNumberChange('lessonsLevel1_5to6', e.target.value)}
                        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        7-8 години
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={formData.lessonsLevel1_7to8}
                        onChange={(e) => handleNumberChange('lessonsLevel1_7to8', e.target.value)}
                        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        9-12 години
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={formData.lessonsLevel1_9to12}
                        onChange={(e) => handleNumberChange('lessonsLevel1_9to12', e.target.value)}
                        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                      />
                    </div>
                  </div>
                  <div className="max-w-xs">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Ниво 2+ (всички групи)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={formData.lessonsLevel2Plus}
                      onChange={(e) => handleNumberChange('lessonsLevel2Plus', e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                    />
                    <p className="text-xs text-gray-400 mt-1">
                      За нива 2, 3, 4... важи еднакъв брой уроци
                    </p>
                  </div>
                </div>
              </section>

              {/* Feature Toggles */}
              <section>
                <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900 mb-4">
                  <Trophy className="w-5 h-5 text-blue-500" />
                  Функции
                </h3>
                <div className="space-y-4">
                  {/* Leaderboard */}
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <Trophy className="w-5 h-5 text-amber-500" />
                      <div>
                        <p className="font-medium text-gray-900">Класация</p>
                        <p className="text-sm text-gray-500">Показвай класация на учениците</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleToggleChange('leaderboardEnabled')}
                      className={`relative w-12 h-6 rounded-full transition-colors ${
                        formData.leaderboardEnabled ? 'bg-green-500' : 'bg-gray-300'
                      }`}
                    >
                      <div
                        className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                          formData.leaderboardEnabled ? 'translate-x-7' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {formData.leaderboardEnabled && (
                    <div className="ml-8 space-y-3">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.leaderboardShowTokens}
                          onChange={() => handleToggleChange('leaderboardShowTokens')}
                          className="w-4 h-4 rounded border-gray-300 text-amber-500 focus:ring-amber-500"
                        />
                        <span className="text-sm text-gray-700">Показвай токени в класацията</span>
                      </label>
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.leaderboardShowLevel}
                          onChange={() => handleToggleChange('leaderboardShowLevel')}
                          className="w-4 h-4 rounded border-gray-300 text-amber-500 focus:ring-amber-500"
                        />
                        <span className="text-sm text-gray-700">Показвай ниво в класацията</span>
                      </label>
                    </div>
                  )}

                  {/* Shop */}
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <ShoppingBag className="w-5 h-5 text-purple-500" />
                      <div>
                        <p className="font-medium text-gray-900">Магазин за награди</p>
                        <p className="text-sm text-gray-500">
                          Учениците могат да харчат токени за награди
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleToggleChange('shopEnabled')}
                      className={`relative w-12 h-6 rounded-full transition-colors ${
                        formData.shopEnabled ? 'bg-green-500' : 'bg-gray-300'
                      }`}
                    >
                      <div
                        className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                          formData.shopEnabled ? 'translate-x-7' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-gray-100 bg-gray-50">
          <button
            onClick={handleReset}
            className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition"
          >
            <RotateCcw className="w-4 h-4" />
            По подразбиране
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-600 hover:text-gray-900"
            >
              Отказ
            </button>
            <button
              onClick={handleSave}
              disabled={updateSettings.isPending || loading}
              className="flex items-center gap-2 px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition disabled:opacity-50"
            >
              <Save className="w-5 h-5" />
              {updateSettings.isPending ? 'Запазване...' : 'Запази'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
