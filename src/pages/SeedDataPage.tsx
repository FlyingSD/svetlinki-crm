/**
 * Seed Data Page
 * Admin-only page to generate test data for the CRM
 */

import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import {
  Database,
  Play,
  AlertTriangle,
  CheckCircle,
  Loader2,
  Users,
  Calendar,
  CreditCard,
  BookOpen,
  Package,
  Trash2,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { seedDatabase, SeedProgress, SeedConfig } from '@/utils/seedData'

export default function SeedDataPage() {
  const { userData, user, isAdmin, loading } = useAuth()

  const [isRunning, setIsRunning] = useState(false)
  const [progress, setProgress] = useState<SeedProgress | null>(null)
  const [result, setResult] = useState<{
    success: boolean
    message: string
    stats: Record<string, number>
  } | null>(null)

  // Config state
  const [config, setConfig] = useState<SeedConfig>({
    studentCount: 25,
    monthsToSimulate: 4,
    startDate: new Date('2024-09-01'),
    clearExisting: false,
  })

  // Wait for auth to load before checking role
  if (loading || !userData) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-primary animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане...</p>
        </div>
      </div>
    )
  }

  // Admin only — this page can delete ALL data from 12+ collections
  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />
  }

  const handleRunSeed = async () => {
    if (!user || !userData) {
      return
    }

    const confirmed = config.clearExisting
      ? window.confirm(
          'ВНИМАНИЕ: Ще изтриете ВСИЧКИ съществуващи данни и ще генерирате нови тестови данни.\n\n' +
            'Това действие е необратимо!\n\n' +
            'Сигурни ли сте, че искате да продължите?'
        )
      : window.confirm(
          'Ще генерирате тестови данни, които ще се добавят към съществуващите.\n\n' +
            'Искате ли да продължите?'
        )

    if (!confirmed) {
      return
    }

    setIsRunning(true)
    setResult(null)
    setProgress({ step: 'start', current: 0, total: 1, message: 'Стартиране...' })

    try {
      const res = await seedDatabase(
        user.uid,
        userData.name || user.email || 'Admin',
        config,
        setProgress
      )
      setResult(res)
    } catch (error) {
      setResult({
        success: false,
        message: error instanceof Error ? error.message : 'Неизвестна грешка',
        stats: {},
      })
    } finally {
      setIsRunning(false)
    }
  }

  const getStepIcon = (step: string) => {
    switch (step) {
      case 'groups':
        return <Calendar className="w-5 h-5" />
      case 'students':
        return <Users className="w-5 h-5" />
      case 'parents':
        return <Users className="w-5 h-5" />
      case 'events':
        return <Calendar className="w-5 h-5" />
      case 'attendance':
        return <CheckCircle className="w-5 h-5" />
      case 'payments':
        return <CreditCard className="w-5 h-5" />
      case 'homework':
        return <BookOpen className="w-5 h-5" />
      case 'expenses':
        return <CreditCard className="w-5 h-5" />
      case 'inventory':
        return <Package className="w-5 h-5" />
      case 'clear':
        return <Trash2 className="w-5 h-5" />
      default:
        return <Database className="w-5 h-5" />
    }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="p-3 bg-purple-100 rounded-xl">
          <Database className="w-8 h-8 text-purple-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Генератор на тестови данни</h1>
          <p className="text-gray-600">Създайте реалистична симулация на 3-4 месеца работа</p>
        </div>
      </div>

      {/* Warning */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-medium text-amber-800">Внимание!</p>
          <p className="text-sm text-amber-700">
            Тази функция е предназначена само за тестови цели. Ако изберете "Изтрий съществуващите
            данни", всички текущи записи ще бъдат изтрити безвъзвратно.
          </p>
        </div>
      </div>

      {/* Configuration */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Конфигурация</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Student Count */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Брой ученици</label>
            <input
              type="number"
              min={10}
              max={50}
              value={config.studentCount}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, studentCount: parseInt(e.target.value) || 25 }))
              }
              className="input w-full"
              disabled={isRunning}
            />
            <p className="text-xs text-gray-500 mt-1">Препоръчително: 20-30</p>
          </div>

          {/* Months */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Месеци за симулация
            </label>
            <input
              type="number"
              min={1}
              max={12}
              value={config.monthsToSimulate}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, monthsToSimulate: parseInt(e.target.value) || 4 }))
              }
              className="input w-full"
              disabled={isRunning}
            />
            <p className="text-xs text-gray-500 mt-1">Препоръчително: 3-4</p>
          </div>

          {/* Start Date */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Начална дата</label>
            <input
              type="date"
              value={config.startDate.toISOString().split('T')[0]}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, startDate: new Date(e.target.value) }))
              }
              className="input w-full"
              disabled={isRunning}
            />
            <p className="text-xs text-gray-500 mt-1">Началото на симулацията</p>
          </div>

          {/* Clear Existing */}
          <div className="flex items-center gap-3 pt-6">
            <input
              type="checkbox"
              id="clearExisting"
              checked={config.clearExisting}
              onChange={(e) => setConfig((prev) => ({ ...prev, clearExisting: e.target.checked }))}
              className="w-5 h-5 text-red-600 border-gray-300 rounded focus:ring-red-500"
              disabled={isRunning}
            />
            <label htmlFor="clearExisting" className="text-sm text-gray-700">
              <span className="font-medium text-red-600">Изтрий съществуващите данни</span>
              <br />
              <span className="text-xs text-gray-500">Това ще изтрие всички текущи записи!</span>
            </label>
          </div>
        </div>

        {/* What will be created */}
        <div className="mt-6 p-4 bg-gray-50 rounded-lg">
          <h3 className="text-sm font-medium text-gray-700 mb-3">Ще бъдат създадени:</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <span>{config.studentCount} ученици</span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-600" />
              <span>~{Math.ceil(config.studentCount * 1.2)} родители</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-green-600" />
              <span>5 групи</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-orange-600" />
              <span>~{config.monthsToSimulate * 40} урока</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-teal-600" />
              <span>~{config.studentCount * config.monthsToSimulate * 8} присъствия</span>
            </div>
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              <span>
                ~{Math.ceil(config.studentCount * config.monthsToSimulate * 0.9)} плащания
              </span>
            </div>
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-amber-600" />
              <span>~{config.monthsToSimulate * 12} домашни</span>
            </div>
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-gray-600" />
              <span>7 инвентарни артикула</span>
            </div>
          </div>
        </div>

        {/* Run Button */}
        <div className="mt-6 flex justify-end">
          <button
            onClick={handleRunSeed}
            disabled={isRunning}
            className={`btn ${config.clearExisting ? 'bg-red-600 hover:bg-red-700' : 'btn-primary'} px-6`}
          >
            {isRunning ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Генериране...
              </>
            ) : (
              <>
                <Play className="w-5 h-5" />
                {config.clearExisting ? 'Изтрий и генерирай' : 'Генерирай данни'}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Progress */}
      {progress && isRunning && (
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Прогрес</h2>

          <div className="flex items-center gap-3 mb-3">
            {getStepIcon(progress.step)}
            <span className="font-medium">{progress.message}</span>
          </div>

          {progress.total > 1 && (
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div
                className="bg-primary h-2.5 rounded-full transition-all duration-300"
                style={{ width: `${(progress.current / progress.total) * 100}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Result */}
      {result && (
        <div
          className={`card border-2 ${result.success ? 'border-green-500 bg-green-50' : 'border-red-500 bg-red-50'}`}
        >
          <div className="flex items-start gap-3">
            {result.success ? (
              <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
            ) : (
              <AlertTriangle className="w-6 h-6 text-red-600 flex-shrink-0" />
            )}
            <div>
              <h3 className={`font-semibold ${result.success ? 'text-green-800' : 'text-red-800'}`}>
                {result.success ? 'Успешно!' : 'Грешка'}
              </h3>
              <p className={`text-sm ${result.success ? 'text-green-700' : 'text-red-700'}`}>
                {result.message}
              </p>

              {result.success && Object.keys(result.stats).length > 0 && (
                <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                  {Object.entries(result.stats).map(([key, value]) => (
                    <div key={key} className="bg-white rounded-lg p-3 shadow-sm">
                      <p className="text-xs text-gray-500 capitalize">{key}</p>
                      <p className="text-xl font-bold text-gray-900">{value}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
