/**
 * SystemHealthTab - System Health Dashboard
 *
 * @description Shows system performance, Firebase status, storage usage, and health metrics
 *
 * @features
 * - Firebase Auth status and user info
 * - Storage usage estimation per collection
 * - Collection statistics with document counts
 * - Browser performance metrics
 * - Memory usage monitoring
 * - Connection status
 */

import { useState, useEffect, useMemo } from 'react'
import {
  Heart,
  Database,
  Users,
  Shield,
  HardDrive,
  Activity,
  Clock,
  Zap,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Wifi,
  WifiOff,
  Server,
  MemoryStick,
  Globe,
  TrendingUp,
  BarChart3,
  Cpu,
} from 'lucide-react'
import { collection, getCountFromServer } from 'firebase/firestore'
import { db, auth } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { useAuth } from '@/hooks/useAuth'
import toast from 'react-hot-toast'

// Types
interface CollectionStats {
  name: string
  displayName: string
  count: number
  estimatedSize: string
  loading: boolean
  error?: string
}

interface PerformanceMetrics {
  pageLoadTime: number | null
  domContentLoaded: number | null
  memoryUsed: number | null
  memoryTotal: number | null
  memoryPercent: number | null
}

interface AuthStatus {
  isAuthenticated: boolean
  email: string | null
  displayName: string | null
  lastSignIn: Date | null
  createdAt: Date | null
  emailVerified: boolean
  providerId: string | null
  uid: string | null
}

// Collection display names in Bulgarian
const COLLECTION_DISPLAY_NAMES: Record<string, string> = {
  users: 'Потребители',
  students: 'Ученици',
  parents: 'Родители',
  payments: 'Плащания',
  paymentItems: 'Платежни артикули',
  paymentPlans: 'Платежни планове',
  expenses: 'Разходи',
  invoices: 'Фактури',
  discounts: 'Отстъпки',
  inventory: 'Инвентар',
  stockTransactions: 'Складови транзакции',
  groups: 'Групи',
  events: 'Събития',
  homework: 'Домашни',
  attendance: 'Присъствия',
  grades: 'Оценки',
  settings: 'Настройки',
  system_config: 'Системна конфигурация',
  activity_logs: 'Активност',
  errorLog: 'Грешки',
}

// Estimate document size in bytes (rough estimate)
function estimateDocumentSize(count: number): string {
  // Average document size estimate: ~500 bytes for simple docs, ~2KB for complex ones
  const avgDocSize = 800 // bytes
  const totalBytes = count * avgDocSize

  if (totalBytes < 1024) {
    return `${totalBytes} B`
  } else if (totalBytes < 1024 * 1024) {
    return `${(totalBytes / 1024).toFixed(1)} KB`
  } else {
    return `${(totalBytes / (1024 * 1024)).toFixed(2)} MB`
  }
}

// Detect browser name from user agent
function getBrowserInfo(): { name: string; version: string } {
  const ua = navigator.userAgent

  // Order matters - check more specific browsers first
  if (ua.includes('Edg/')) {
    const match = ua.match(/Edg\/([\d.]+)/)
    return { name: 'Edge', version: match?.[1] || '' }
  }
  if (ua.includes('OPR/') || ua.includes('Opera')) {
    const match = ua.match(/(?:OPR|Opera)\/([\d.]+)/)
    return { name: 'Opera', version: match?.[1] || '' }
  }
  if (ua.includes('Chrome/') && !ua.includes('Chromium')) {
    const match = ua.match(/Chrome\/([\d.]+)/)
    return { name: 'Chrome', version: match?.[1] || '' }
  }
  if (ua.includes('Firefox/')) {
    const match = ua.match(/Firefox\/([\d.]+)/)
    return { name: 'Firefox', version: match?.[1] || '' }
  }
  if (ua.includes('Safari/') && !ua.includes('Chrome')) {
    const match = ua.match(/Version\/([\d.]+)/)
    return { name: 'Safari', version: match?.[1] || '' }
  }

  return { name: 'Unknown', version: '' }
}

// Status indicator component
function StatusBadge({
  status,
  label,
}: {
  status: 'healthy' | 'warning' | 'error' | 'loading'
  label: string
}) {
  const config = {
    healthy: {
      icon: CheckCircle,
      className: 'bg-green-100 text-green-700 border-green-200',
    },
    warning: {
      icon: AlertTriangle,
      className: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    },
    error: { icon: XCircle, className: 'bg-red-100 text-red-700 border-red-200' },
    loading: { icon: RefreshCw, className: 'bg-gray-100 text-gray-600 border-gray-200' },
  }

  const { icon: Icon, className } = config[status]

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${className}`}
    >
      <Icon className={`w-3.5 h-3.5 ${status === 'loading' ? 'animate-spin' : ''}`} />
      {label}
    </span>
  )
}

export default function SystemHealthTab() {
  const { user, userData } = useAuth()
  const [collectionStats, setCollectionStats] = useState<CollectionStats[]>([])
  const [isLoadingStats, setIsLoadingStats] = useState(true)
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date())
  const [performanceMetrics, setPerformanceMetrics] = useState<PerformanceMetrics>({
    pageLoadTime: null,
    domContentLoaded: null,
    memoryUsed: null,
    memoryTotal: null,
    memoryPercent: null,
  })

  // Auth status
  const authStatus: AuthStatus = useMemo(() => {
    const currentUser = auth.currentUser
    return {
      isAuthenticated: !!currentUser,
      email: currentUser?.email || null,
      displayName: currentUser?.displayName || userData?.name || null,
      lastSignIn: currentUser?.metadata.lastSignInTime
        ? new Date(currentUser.metadata.lastSignInTime)
        : null,
      createdAt: currentUser?.metadata.creationTime
        ? new Date(currentUser.metadata.creationTime)
        : null,
      emailVerified: currentUser?.emailVerified || false,
      providerId: currentUser?.providerData[0]?.providerId || null,
      uid: currentUser?.uid || null,
    }
  }, [user, userData])

  // Monitor online status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  // Get performance metrics
  useEffect(() => {
    const getPerformanceMetrics = () => {
      const metrics: PerformanceMetrics = {
        pageLoadTime: null,
        domContentLoaded: null,
        memoryUsed: null,
        memoryTotal: null,
        memoryPercent: null,
      }

      // Navigation timing
      if (performance.getEntriesByType) {
        const navEntries = performance.getEntriesByType(
          'navigation'
        ) as PerformanceNavigationTiming[]
        if (navEntries.length > 0) {
          const nav = navEntries[0]
          metrics.pageLoadTime = Math.round(nav.loadEventEnd - nav.startTime)
          metrics.domContentLoaded = Math.round(nav.domContentLoadedEventEnd - nav.startTime)
        }
      }

      // Memory (Chrome only)
      const perfWithMemory = performance as Performance & {
        memory?: { usedJSHeapSize: number; totalJSHeapSize: number; jsHeapSizeLimit: number }
      }
      if (perfWithMemory.memory) {
        const { usedJSHeapSize, totalJSHeapSize } = perfWithMemory.memory
        metrics.memoryUsed = Math.round(usedJSHeapSize / (1024 * 1024))
        metrics.memoryTotal = Math.round(totalJSHeapSize / (1024 * 1024))
        metrics.memoryPercent = Math.round((usedJSHeapSize / totalJSHeapSize) * 100)
      }

      setPerformanceMetrics(metrics)
    }

    // Get metrics after a short delay to ensure page is fully loaded
    const timer = setTimeout(getPerformanceMetrics, 100)
    return () => clearTimeout(timer)
  }, [lastRefresh])

  // Fetch collection statistics
  const fetchCollectionStats = async () => {
    setIsLoadingStats(true)

    const allCollections = Object.values(COLLECTIONS)
    const stats: CollectionStats[] = []

    for (const collName of allCollections) {
      try {
        const collRef = collection(db, collName)
        const snapshot = await getCountFromServer(collRef)
        const count = snapshot.data().count

        stats.push({
          name: collName,
          displayName: COLLECTION_DISPLAY_NAMES[collName] || collName,
          count,
          estimatedSize: estimateDocumentSize(count),
          loading: false,
        })
      } catch (error) {
        stats.push({
          name: collName,
          displayName: COLLECTION_DISPLAY_NAMES[collName] || collName,
          count: 0,
          estimatedSize: '0 B',
          loading: false,
          error: 'Грешка при зареждане',
        })
      }
    }

    // Sort by count descending
    stats.sort((a, b) => b.count - a.count)
    setCollectionStats(stats)
    setIsLoadingStats(false)
    setLastRefresh(new Date())
  }

  useEffect(() => {
    void fetchCollectionStats()
  }, [])

  // Calculate totals
  const totalDocuments = collectionStats.reduce((sum, c) => sum + c.count, 0)
  const totalEstimatedSize = useMemo(() => {
    const totalBytes = collectionStats.reduce((sum, c) => sum + c.count * 800, 0)
    if (totalBytes < 1024 * 1024) {
      return `${(totalBytes / 1024).toFixed(1)} KB`
    } else {
      return `${(totalBytes / (1024 * 1024)).toFixed(2)} MB`
    }
  }, [collectionStats])

  // Overall health status
  const overallHealth = useMemo(() => {
    if (!isOnline) {
      return 'error'
    }
    if (collectionStats.some((c) => c.error)) {
      return 'warning'
    }
    return 'healthy'
  }, [isOnline, collectionStats])

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-gradient-to-br from-pink-500 to-red-500 rounded-xl flex items-center justify-center shadow-lg">
            <Heart className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">System Health</h2>
            <p className="text-gray-600">Мониторинг на системата и ресурси</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <StatusBadge
            status={overallHealth}
            label={
              overallHealth === 'healthy'
                ? 'Здрава'
                : overallHealth === 'warning'
                  ? 'Внимание'
                  : 'Проблем'
            }
          />
          <button
            onClick={fetchCollectionStats}
            disabled={isLoadingStats}
            className="btn btn-secondary flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingStats ? 'animate-spin' : ''}`} />
            Обнови
          </button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Connection Status */}
        <div className="stat-card">
          <div className="flex items-center gap-3">
            {isOnline ? (
              <Wifi className="w-8 h-8 text-green-600" />
            ) : (
              <WifiOff className="w-8 h-8 text-red-600" />
            )}
            <div>
              <div className="text-sm text-gray-600">Връзка</div>
              <div className={`text-xl font-bold ${isOnline ? 'text-green-600' : 'text-red-600'}`}>
                {isOnline ? 'Онлайн' : 'Офлайн'}
              </div>
            </div>
          </div>
        </div>

        {/* Total Documents */}
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <Database className="w-8 h-8 text-blue-600" />
            <div>
              <div className="text-sm text-gray-600">Документи</div>
              <div className="text-xl font-bold text-gray-900">
                {isLoadingStats ? '...' : totalDocuments.toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        {/* Estimated Storage */}
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <HardDrive className="w-8 h-8 text-purple-600" />
            <div>
              <div className="text-sm text-gray-600">Прибл. размер</div>
              <div className="text-xl font-bold text-gray-900">
                {isLoadingStats ? '...' : totalEstimatedSize}
              </div>
            </div>
          </div>
        </div>

        {/* Collections */}
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <Server className="w-8 h-8 text-orange-600" />
            <div>
              <div className="text-sm text-gray-600">Колекции</div>
              <div className="text-xl font-bold text-gray-900">{collectionStats.length}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Auth Status */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="w-5 h-5 text-green-600" />
            <h3 className="text-lg font-semibold">Firebase Auth</h3>
            <StatusBadge
              status={authStatus.isAuthenticated ? 'healthy' : 'error'}
              label={authStatus.isAuthenticated ? 'Активна' : 'Неактивна'}
            />
          </div>

          <div className="space-y-3">
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">Потребител</span>
              <span className="font-medium text-gray-900">{authStatus.displayName || '-'}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">Email</span>
              <span className="font-medium text-gray-900">{authStatus.email || '-'}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">Роля</span>
              <span className="font-medium text-gray-900">{userData?.role || '-'}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">Верифициран email</span>
              <span
                className={`font-medium ${authStatus.emailVerified ? 'text-green-600' : 'text-yellow-600'}`}
              >
                {authStatus.emailVerified ? 'Да' : 'Не'}
              </span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">Auth Provider</span>
              <span className="font-medium text-gray-900">{authStatus.providerId || '-'}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-gray-600">Последен вход</span>
              <span className="font-medium text-gray-900">
                {authStatus.lastSignIn?.toLocaleString('bg-BG') || '-'}
              </span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className="text-gray-600">Създаден</span>
              <span className="font-medium text-gray-900">
                {authStatus.createdAt?.toLocaleString('bg-BG') || '-'}
              </span>
            </div>
          </div>
        </div>

        {/* Performance Metrics */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-5 h-5 text-yellow-600" />
            <h3 className="text-lg font-semibold">Performance</h3>
          </div>

          <div className="space-y-4">
            {/* Page Load Time */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-sm text-gray-600 flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Page Load Time
                </span>
                <span className="font-medium">
                  {performanceMetrics.pageLoadTime !== null
                    ? `${performanceMetrics.pageLoadTime} ms`
                    : 'N/A'}
                </span>
              </div>
              {performanceMetrics.pageLoadTime !== null && (
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      performanceMetrics.pageLoadTime < 1000
                        ? 'bg-green-500'
                        : performanceMetrics.pageLoadTime < 3000
                          ? 'bg-yellow-500'
                          : 'bg-red-500'
                    }`}
                    style={{
                      width: `${Math.min((performanceMetrics.pageLoadTime / 5000) * 100, 100)}%`,
                    }}
                  />
                </div>
              )}
            </div>

            {/* DOM Content Loaded */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-sm text-gray-600 flex items-center gap-2">
                  <Globe className="w-4 h-4" />
                  DOM Content Loaded
                </span>
                <span className="font-medium">
                  {performanceMetrics.domContentLoaded !== null
                    ? `${performanceMetrics.domContentLoaded} ms`
                    : 'N/A'}
                </span>
              </div>
              {performanceMetrics.domContentLoaded !== null && (
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      performanceMetrics.domContentLoaded < 500
                        ? 'bg-green-500'
                        : performanceMetrics.domContentLoaded < 1500
                          ? 'bg-yellow-500'
                          : 'bg-red-500'
                    }`}
                    style={{
                      width: `${Math.min((performanceMetrics.domContentLoaded / 3000) * 100, 100)}%`,
                    }}
                  />
                </div>
              )}
            </div>

            {/* Memory Usage */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-sm text-gray-600 flex items-center gap-2">
                  <MemoryStick className="w-4 h-4" />
                  JS Heap Memory
                </span>
                <span className="font-medium">
                  {performanceMetrics.memoryUsed !== null
                    ? `${performanceMetrics.memoryUsed} / ${performanceMetrics.memoryTotal} MB`
                    : 'N/A (Chrome only)'}
                </span>
              </div>
              {performanceMetrics.memoryPercent !== null && (
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      performanceMetrics.memoryPercent < 50
                        ? 'bg-green-500'
                        : performanceMetrics.memoryPercent < 80
                          ? 'bg-yellow-500'
                          : 'bg-red-500'
                    }`}
                    style={{ width: `${performanceMetrics.memoryPercent}%` }}
                  />
                </div>
              )}
            </div>

            {/* Browser Info */}
            <div className="pt-3 border-t border-gray-100">
              <div className="flex justify-between items-center py-1">
                <span className="text-sm text-gray-600">Browser</span>
                <span className="text-sm font-medium">
                  {(() => {
                    const browser = getBrowserInfo()
                    return `${browser.name} ${browser.version.split('.')[0]}`
                  })()}
                </span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-sm text-gray-600">Platform</span>
                <span className="text-sm font-medium">{navigator.platform}</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-sm text-gray-600">Language</span>
                <span className="text-sm font-medium">{navigator.language}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Collection Statistics */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-semibold">Collection Statistics</h3>
          </div>
          <div className="text-sm text-gray-500">
            Последно обновяване: {lastRefresh.toLocaleTimeString('bg-BG')}
          </div>
        </div>

        {isLoadingStats ? (
          <div className="flex items-center justify-center py-12">
            <RefreshCw className="w-8 h-8 text-gray-400 animate-spin" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Колекция</th>
                  <th className="text-right py-3 px-4 font-semibold text-gray-700">Документи</th>
                  <th className="text-right py-3 px-4 font-semibold text-gray-700">
                    Прибл. размер
                  </th>
                  <th className="text-center py-3 px-4 font-semibold text-gray-700">Статус</th>
                  <th className="py-3 px-4 font-semibold text-gray-700">Разпределение</th>
                </tr>
              </thead>
              <tbody>
                {collectionStats.map((col) => {
                  const percentage = totalDocuments > 0 ? (col.count / totalDocuments) * 100 : 0

                  return (
                    <tr key={col.name} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <Database className="w-4 h-4 text-gray-400" />
                          <div>
                            <div className="font-medium text-gray-900">{col.displayName}</div>
                            <div className="text-xs text-gray-500 font-mono">{col.name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-gray-900">
                        {col.count.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right text-gray-600">{col.estimatedSize}</td>
                      <td className="py-3 px-4 text-center">
                        {col.error ? (
                          <StatusBadge status="error" label="Грешка" />
                        ) : (
                          <StatusBadge status="healthy" label="OK" />
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-gray-200 rounded-full h-2 max-w-[200px]">
                            <div
                              className="h-2 rounded-full bg-blue-500 transition-all"
                              style={{ width: `${Math.max(percentage, 1)}%` }}
                            />
                          </div>
                          <span className="text-xs text-gray-500 w-12 text-right">
                            {percentage.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50 font-semibold">
                  <td className="py-3 px-4 text-gray-900">Общо</td>
                  <td className="py-3 px-4 text-right text-gray-900">
                    {totalDocuments.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right text-gray-900">{totalEstimatedSize}</td>
                  <td className="py-3 px-4 text-center">
                    <StatusBadge
                      status={collectionStats.every((c) => !c.error) ? 'healthy' : 'warning'}
                      label={collectionStats.every((c) => !c.error) ? 'Всички OK' : 'Има грешки'}
                    />
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-300 rounded-full h-2 max-w-[200px]">
                        <div className="h-2 rounded-full bg-green-500" style={{ width: '100%' }} />
                      </div>
                      <span className="text-xs text-gray-600 w-12 text-right">100%</span>
                    </div>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Firebase Quotas Info */}
      <div className="card bg-gradient-to-r from-orange-50 to-yellow-50 border-orange-200">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center flex-shrink-0">
            <TrendingUp className="w-6 h-6 text-orange-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Firebase Quotas (Spark Plan)
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <div className="text-gray-600">Firestore Reads</div>
                <div className="font-semibold text-gray-900">50K/ден</div>
              </div>
              <div>
                <div className="text-gray-600">Firestore Writes</div>
                <div className="font-semibold text-gray-900">20K/ден</div>
              </div>
              <div>
                <div className="text-gray-600">Storage</div>
                <div className="font-semibold text-gray-900">5 GB</div>
              </div>
              <div>
                <div className="text-gray-600">Auth Users</div>
                <div className="font-semibold text-gray-900">Неогр.</div>
              </div>
            </div>
            <p className="mt-3 text-sm text-gray-600">
              💡 За реално usage следене, отворете{' '}
              <a
                href="https://console.firebase.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-orange-600 hover:underline"
              >
                Firebase Console → Usage & billing
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
