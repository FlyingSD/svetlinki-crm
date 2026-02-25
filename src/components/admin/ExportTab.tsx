/**
 * ExportTab - Comprehensive Data Export & Backup Management
 *
 * @description Full-featured export and backup interface with multiple formats,
 * selective backup, restore functionality, and backup history.
 *
 * @features
 * - Quick exports to Excel (9 data types)
 * - Full database backup with progress tracking
 * - Selective backup with collection choice
 * - Multiple formats (JSON, Excel, SQL)
 * - Restore from backup file
 * - Backup history display
 */

import { useState, useEffect, useRef } from 'react'
import {
  Download,
  Database,
  Upload,
  History,
  FileSpreadsheet,
  Users,
  UserPlus,
  CreditCard,
  DollarSign,
  FileText,
  CheckCircle,
  Package,
  Tag,
  Loader2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import {
  useBackup,
  type BackupMetadata,
  type BackupData,
  type RestoreMode,
} from '@/hooks/useBackup'
import { useStudents } from '@/hooks/useStudents'
import { usePayments } from '@/hooks/usePayments'
import { useExpenses } from '@/hooks/useExpenses'
import { useParents } from '@/hooks/useParents'
import { useInvoices } from '@/hooks/useInvoices'
import { useAttendance } from '@/hooks/useAttendance'
import { useGroups } from '@/hooks/useGroups'
import { useInventory } from '@/hooks/useInventory'
import { useDiscounts } from '@/hooks/useDiscounts'
import {
  exportStudentsToExcel,
  exportPaymentsToExcel,
  exportExpensesToExcel,
  exportParentsToExcel,
  exportInvoicesToExcel,
  exportAttendanceToExcel,
  exportGroupsToExcel,
  exportInventoryToExcel,
  exportDiscountsToExcel,
} from '@/utils/excelExport'
import { formatDate } from '@/utils/formatters'
import { logActivity } from '@/utils/auditLogger'
import { useAuth } from '@/hooks/useAuth'
import toast from 'react-hot-toast'

export default function ExportTab() {
  // === STATE HOOKS ===
  const [selectedCollections, setSelectedCollections] = useState<string[]>([])
  const [exportFormat, setExportFormat] = useState<'json' | 'excel' | 'sql'>('json')
  const [backupHistory, setBackupHistory] = useState<BackupMetadata[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [showSelectiveBackup, setShowSelectiveBackup] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { userData } = useAuth()

  // === CUSTOM HOOKS ===
  const {
    exportFullBackup,
    exportSelectiveBackup,
    exportToExcel,
    exportToSQL,
    getBackupHistory,
    restoreFromBackup,
    progress,
    restoreProgress,
    availableCollections,
  } = useBackup()

  const { students } = useStudents()
  const { payments } = usePayments()
  const { expenses } = useExpenses()
  const { parents } = useParents()
  const { invoices } = useInvoices()
  const { attendance } = useAttendance()
  const { groups } = useGroups()
  const { inventory } = useInventory()
  const { discounts } = useDiscounts()

  // === EFFECTS ===
  useEffect(() => {
    if (showHistory) {
      void loadBackupHistory()
    }
  }, [showHistory])

  // === HELPER FUNCTIONS ===
  const loadBackupHistory = async () => {
    setHistoryLoading(true)
    try {
      const history = await getBackupHistory()
      setBackupHistory(history)
    } catch {
      toast.error('Грешка при зареждане на историята')
    } finally {
      setHistoryLoading(false)
    }
  }

  const toggleCollection = (collection: string) => {
    setSelectedCollections((prev) =>
      prev.includes(collection) ? prev.filter((c) => c !== collection) : [...prev, collection]
    )
  }

  const selectAllCollections = () => {
    if (selectedCollections.length === availableCollections.length) {
      setSelectedCollections([])
    } else {
      setSelectedCollections([...availableCollections])
    }
  }

  const handleSelectiveBackup = async () => {
    if (selectedCollections.length === 0) {
      toast.error('Изберете поне една колекция')
      return
    }

    switch (exportFormat) {
      case 'json':
        await exportSelectiveBackup(selectedCollections)
        break
      case 'excel':
        await exportToExcel(selectedCollections)
        break
      case 'sql':
        await exportToSQL(selectedCollections)
        break
    }

    void logActivity({
      action: 'export',
      entity: 'backup',
      entityId: `selective-${exportFormat}`,
      description: `Селективен експорт (${exportFormat}): ${selectedCollections.join(', ')}`,
      metadata: { format: exportFormat, collections: selectedCollections },
      severity: 'warning',
      userId: userData?.id || 'unknown',
      userName: userData?.name || userData?.email || 'unknown',
    })
  }

  const handleRestoreFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    if (!file.name.endsWith('.json')) {
      toast.error('Моля, изберете JSON файл')
      return
    }

    try {
      const text = await file.text()
      const data = JSON.parse(text) as BackupData

      if (!data.metadata || !data.data) {
        toast.error('Невалиден формат на backup файла')
        return
      }

      // Show confirmation
      const collections = Object.keys(data.data)
      const totalRecords = Object.values(data.data).reduce(
        (sum: number, arr: unknown) => sum + (arr as unknown[]).length,
        0
      )

      const mode: RestoreMode = window.confirm(
        `Възстановяване от backup:\n\n` +
          `Дата: ${data.metadata.timestamp}\n` +
          `Колекции: ${collections.length}\n` +
          `Записи: ${totalRecords}\n\n` +
          `Натисни OK за MERGE (добавяне към съществуващите)\n` +
          `Натисни Cancel за REPLACE (замяна на всички данни)`
      )
        ? 'merge'
        : 'replace'

      const confirmReplace =
        mode === 'replace'
          ? window.confirm(
              `ВНИМАНИЕ: REPLACE режим ще ИЗТРИЕ всички съществуващи данни преди възстановяване!\n\n` +
                `Сигурни ли сте, че искате да продължите?`
            )
          : true

      if (!confirmReplace) {
        return
      }

      toast.loading('Възстановяване...', { id: 'restore' })

      const result = await restoreFromBackup(data, mode)

      void logActivity({
        action: 'restore',
        entity: 'backup',
        entityId: `restore-${mode}`,
        description: `Възстановяване от backup (${mode}): ${collections.join(', ')} — ${totalRecords} записа`,
        metadata: { mode, collections, totalRecords, timestamp: data.metadata.timestamp },
        severity: 'warning',
        userId: userData?.id || 'unknown',
        userName: userData?.name || userData?.email || 'unknown',
      })

      if (result.success) {
        toast.success(result.message, { id: 'restore' })
        // Refresh history
        if (showHistory) {
          void loadBackupHistory()
        }
      } else {
        toast.error(result.message, { id: 'restore' })
      }
    } catch {
      toast.error('Грешка при четене на файла')
    }

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // Quick export options
  const logQuickExport = (type: string, count: number) => {
    void logActivity({
      action: 'export',
      entity: 'backup',
      entityId: `quick-excel-${type}`,
      description: `Бърз Excel експорт: ${type} (${count} записа)`,
      metadata: { format: 'excel', type, count },
      severity: 'warning',
      userId: userData?.id || 'unknown',
      userName: userData?.name || userData?.email || 'unknown',
    })
  }

  const quickExports = [
    {
      title: 'Ученици',
      icon: Users,
      color: 'blue',
      count: students?.length || 0,
      action: () => {
        if (!students?.length) {
          toast.error('Няма данни')
          return
        }
        void exportStudentsToExcel(students)
        logQuickExport('students', students.length)
        toast.success(`Експортирани ${students.length} ученици`)
      },
    },
    {
      title: 'Родители',
      icon: UserPlus,
      color: 'green',
      count: parents?.length || 0,
      action: () => {
        if (!parents?.length) {
          toast.error('Няма данни')
          return
        }
        void exportParentsToExcel(parents)
        logQuickExport('parents', parents.length)
        toast.success(`Експортирани ${parents.length} родители`)
      },
    },
    {
      title: 'Плащания',
      icon: CreditCard,
      color: 'emerald',
      count: payments?.length || 0,
      action: () => {
        if (!payments?.length) {
          toast.error('Няма данни')
          return
        }
        void exportPaymentsToExcel(payments)
        logQuickExport('payments', payments.length)
        toast.success(`Експортирани ${payments.length} плащания`)
      },
    },
    {
      title: 'Разходи',
      icon: DollarSign,
      color: 'red',
      count: expenses?.length || 0,
      action: () => {
        if (!expenses?.length) {
          toast.error('Няма данни')
          return
        }
        void exportExpensesToExcel(expenses)
        logQuickExport('expenses', expenses.length)
        toast.success(`Експортирани ${expenses.length} разхода`)
      },
    },
    {
      title: 'Фактури',
      icon: FileText,
      color: 'purple',
      count: invoices?.length || 0,
      action: () => {
        if (!invoices?.length) {
          toast.error('Няма данни')
          return
        }
        void exportInvoicesToExcel(invoices)
        logQuickExport('invoices', invoices.length)
        toast.success(`Експортирани ${invoices.length} фактури`)
      },
    },
    {
      title: 'Присъствия',
      icon: CheckCircle,
      color: 'cyan',
      count: attendance?.length || 0,
      action: () => {
        if (!attendance?.length) {
          toast.error('Няма данни')
          return
        }
        void exportAttendanceToExcel(attendance)
        logQuickExport('attendance', attendance.length)
        toast.success(`Експортирани ${attendance.length} записа`)
      },
    },
    {
      title: 'Групи',
      icon: Users,
      color: 'indigo',
      count: groups?.length || 0,
      action: () => {
        if (!groups?.length) {
          toast.error('Няма данни')
          return
        }
        void exportGroupsToExcel(groups)
        logQuickExport('groups', groups.length)
        toast.success(`Експортирани ${groups.length} групи`)
      },
    },
    {
      title: 'Склад',
      icon: Package,
      color: 'orange',
      count: inventory?.length || 0,
      action: () => {
        if (!inventory?.length) {
          toast.error('Няма данни')
          return
        }
        void exportInventoryToExcel(inventory)
        logQuickExport('inventory', inventory.length)
        toast.success(`Експортирани ${inventory.length} артикула`)
      },
    },
    {
      title: 'Отстъпки',
      icon: Tag,
      color: 'pink',
      count: discounts?.length || 0,
      action: () => {
        if (!discounts?.length) {
          toast.error('Няма данни')
          return
        }
        void exportDiscountsToExcel(discounts)
        logQuickExport('discounts', discounts.length)
        toast.success(`Експортирани ${discounts.length} отстъпки`)
      },
    },
  ]

  // Color classes
  const colorClasses: Record<string, { bg: string; text: string; border: string }> = {
    blue: { bg: 'bg-blue-100', text: 'text-blue-600', border: 'border-blue-200' },
    green: { bg: 'bg-green-100', text: 'text-green-600', border: 'border-green-200' },
    emerald: { bg: 'bg-emerald-100', text: 'text-emerald-600', border: 'border-emerald-200' },
    red: { bg: 'bg-red-100', text: 'text-red-600', border: 'border-red-200' },
    purple: { bg: 'bg-purple-100', text: 'text-purple-600', border: 'border-purple-200' },
    cyan: { bg: 'bg-cyan-100', text: 'text-cyan-600', border: 'border-cyan-200' },
    indigo: { bg: 'bg-indigo-100', text: 'text-indigo-600', border: 'border-indigo-200' },
    orange: { bg: 'bg-orange-100', text: 'text-orange-600', border: 'border-orange-200' },
    pink: { bg: 'bg-pink-100', text: 'text-pink-600', border: 'border-pink-200' },
  }

  // Collection labels
  const collectionLabels: Record<string, string> = {
    students: 'Ученици',
    parents: 'Родители',
    payments: 'Плащания',
    paymentItems: 'Артикули в плащания',
    paymentPlans: 'Планове за плащане',
    expenses: 'Разходи',
    invoices: 'Фактури',
    discounts: 'Отстъпки',
    inventory: 'Склад',
    stockTransactions: 'Складови движения',
    groups: 'Групи',
    events: 'Събития',
    homework: 'Домашни',
    attendance: 'Присъствия',
  }

  // === RENDER ===
  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Експорт & Backup</h2>
        <p className="text-gray-600 mt-1">
          Изтеглете данни в Excel или направете пълен backup на базата данни
        </p>
      </div>

      {/* Backup Progress Bar */}
      {progress.isBackingUp && (
        <div className="card bg-blue-50 border-blue-200">
          <div className="flex items-center gap-3 mb-3">
            <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
            <span className="font-medium text-blue-900">
              Експортиране: {progress.currentCollection}
            </span>
          </div>
          <div className="w-full bg-blue-200 rounded-full h-3">
            <div
              className="bg-blue-600 h-3 rounded-full transition-all duration-300"
              style={{ width: `${(progress.current / progress.total) * 100}%` }}
            />
          </div>
          <p className="text-sm text-blue-700 mt-2">
            {progress.current} от {progress.total} колекции
          </p>
        </div>
      )}

      {/* Restore Progress Bar */}
      {restoreProgress.isRestoring && (
        <div className="card bg-orange-50 border-orange-200">
          <div className="flex items-center gap-3 mb-3">
            <Loader2 className="w-5 h-5 text-orange-600 animate-spin" />
            <span className="font-medium text-orange-900">
              Възстановяване: {restoreProgress.currentCollection}
            </span>
          </div>
          <div className="w-full bg-orange-200 rounded-full h-3">
            <div
              className="bg-orange-600 h-3 rounded-full transition-all duration-300"
              style={{ width: `${(restoreProgress.current / restoreProgress.total) * 100}%` }}
            />
          </div>
          <p className="text-sm text-orange-700 mt-2">
            {restoreProgress.current} от {restoreProgress.total} колекции
          </p>
        </div>
      )}

      {/* Section 1: Quick Exports */}
      <div className="card">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 bg-blue-50 rounded-lg">
            <FileSpreadsheet className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Бързи експорти</h3>
            <p className="text-sm text-gray-600">Експортирай отделни колекции в Excel</p>
          </div>
        </div>

        <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-3">
          {quickExports.map((item) => {
            const Icon = item.icon
            const colors = colorClasses[item.color] || colorClasses.blue
            return (
              <button
                key={item.title}
                onClick={() => {
                  item.action()
                  if (item.count > 0) {
                    void logActivity({
                      action: 'export',
                      entity: 'backup',
                      entityId: `quick-${item.title}`,
                      description: `Бърз експорт: ${item.title} (${item.count} записа)`,
                      metadata: { type: item.title, count: item.count },
                      severity: 'info',
                      userId: userData?.id || 'unknown',
                      userName: userData?.name || userData?.email || 'unknown',
                    })
                  }
                }}
                disabled={progress.isBackingUp}
                className={`
                  flex flex-col items-center p-3 rounded-xl border transition-all
                  hover:shadow-md hover:scale-105 disabled:opacity-50
                  ${colors.bg} ${colors.border}
                `}
              >
                <Icon className={`w-6 h-6 ${colors.text}`} />
                <span className="text-xs font-medium text-gray-700 mt-2">{item.title}</span>
                <span className="text-xs text-gray-500">({item.count})</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Section 2: Full Backup */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-50 rounded-lg">
              <Database className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Пълен Backup</h3>
              <p className="text-sm text-gray-600">
                Всички {availableCollections.length} колекции в JSON формат
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              void exportFullBackup()
              void logActivity({
                action: 'export',
                entity: 'backup',
                entityId: 'full-backup',
                description: `Пълен backup на всички ${availableCollections.length} колекции`,
                metadata: { collections: availableCollections },
                severity: 'warning',
                userId: userData?.id || 'unknown',
                userName: userData?.name || userData?.email || 'unknown',
              })
            }}
            disabled={progress.isBackingUp}
            className="btn btn-primary"
          >
            {progress.isBackingUp ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Обработка...
              </>
            ) : (
              <>
                <Download className="w-5 h-5" />
                Изтегли Backup
              </>
            )}
          </button>
        </div>

        <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
          <p className="text-sm text-green-800">
            Backup-ът включва: Ученици, Родители, Плащания, Разходи, Фактури, Отстъпки, Склад,
            Групи, Събития, Домашни, Присъствия и още.
          </p>
        </div>
      </div>

      {/* Section 3: Selective Backup */}
      <div className="card">
        <button
          onClick={() => setShowSelectiveBackup(!showSelectiveBackup)}
          className="flex items-center justify-between w-full"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-50 rounded-lg">
              <FileSpreadsheet className="w-6 h-6 text-purple-600" />
            </div>
            <div className="text-left">
              <h3 className="text-lg font-semibold text-gray-900">Селективен Backup</h3>
              <p className="text-sm text-gray-600">Избери кои колекции и формат</p>
            </div>
          </div>
          {showSelectiveBackup ? (
            <ChevronUp className="w-5 h-5 text-gray-500" />
          ) : (
            <ChevronDown className="w-5 h-5 text-gray-500" />
          )}
        </button>

        {showSelectiveBackup && (
          <div className="mt-4 space-y-4">
            {/* Collection selection */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-gray-700">Колекции:</label>
                <button
                  onClick={selectAllCollections}
                  className="text-sm text-purple-600 hover:text-purple-800"
                >
                  {selectedCollections.length === availableCollections.length
                    ? 'Премахни всички'
                    : 'Избери всички'}
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {availableCollections.map((collection) => (
                  <label
                    key={collection}
                    className={`
                      flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors
                      ${
                        selectedCollections.includes(collection)
                          ? 'bg-purple-50 border-purple-300'
                          : 'bg-white border-gray-200 hover:border-purple-200'
                      }
                    `}
                  >
                    <input
                      type="checkbox"
                      checked={selectedCollections.includes(collection)}
                      onChange={() => toggleCollection(collection)}
                      className="w-4 h-4 text-purple-600 rounded"
                    />
                    <span className="text-sm">{collectionLabels[collection] || collection}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Format selection */}
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-2">Формат:</label>
              <div className="flex gap-3">
                {[
                  { value: 'json', label: 'JSON', desc: 'За възстановяване' },
                  { value: 'excel', label: 'Excel', desc: 'Multi-sheet' },
                  { value: 'sql', label: 'SQL', desc: 'За друга DB' },
                ].map((format) => (
                  <label
                    key={format.value}
                    className={`
                      flex-1 p-3 rounded-lg border cursor-pointer transition-colors text-center
                      ${
                        exportFormat === format.value
                          ? 'bg-purple-50 border-purple-300'
                          : 'bg-white border-gray-200 hover:border-purple-200'
                      }
                    `}
                  >
                    <input
                      type="radio"
                      name="format"
                      value={format.value}
                      checked={exportFormat === format.value}
                      onChange={(e) => setExportFormat(e.target.value as 'json' | 'excel' | 'sql')}
                      className="sr-only"
                    />
                    <span className="font-medium">{format.label}</span>
                    <span className="text-xs text-gray-500 block">{format.desc}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Export button */}
            <button
              onClick={handleSelectiveBackup}
              disabled={selectedCollections.length === 0 || progress.isBackingUp}
              className="btn btn-primary w-full"
            >
              <Download className="w-5 h-5" />
              Експортирай {selectedCollections.length} колекции
            </button>
          </div>
        )}
      </div>

      {/* Section 4: Restore */}
      <div className="card border-2 border-dashed border-orange-300 bg-orange-50">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 bg-orange-100 rounded-lg">
            <Upload className="w-6 h-6 text-orange-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Възстановяване</h3>
            <p className="text-sm text-gray-600">Възстанови данни от JSON backup файл</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <input
            type="file"
            ref={fileInputRef}
            accept=".json"
            onChange={handleRestoreFile}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={restoreProgress.isRestoring}
            className="btn bg-orange-600 hover:bg-orange-700 text-white disabled:opacity-50"
          >
            {restoreProgress.isRestoring ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Възстановяване...
              </>
            ) : (
              <>
                <Upload className="w-5 h-5" />
                Избери backup файл
              </>
            )}
          </button>
          <p className="text-sm text-orange-700">
            Поддържат се само .json файлове създадени от тази система
          </p>
        </div>

        <div className="mt-4 p-3 bg-orange-100 border border-orange-300 rounded-lg">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-orange-800">
              <strong>Внимание:</strong> Възстановяването ще добави данни към съществуващите. Ако
              искате да замените всички данни, първо изтрийте старите от System Config.
            </p>
          </div>
        </div>
      </div>

      {/* Section 5: History */}
      <div className="card">
        <button
          onClick={() => setShowHistory(!showHistory)}
          className="flex items-center justify-between w-full"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gray-100 rounded-lg">
              <History className="w-6 h-6 text-gray-600" />
            </div>
            <div className="text-left">
              <h3 className="text-lg font-semibold text-gray-900">История на backup-ите</h3>
              <p className="text-sm text-gray-600">Преглед на минали backup операции</p>
            </div>
          </div>
          {showHistory ? (
            <ChevronUp className="w-5 h-5 text-gray-500" />
          ) : (
            <ChevronDown className="w-5 h-5 text-gray-500" />
          )}
        </button>

        {showHistory && (
          <div className="mt-4">
            {historyLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
              </div>
            ) : backupHistory.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Database className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>Няма записани backup операции</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 px-3">Дата</th>
                      <th className="text-left py-2 px-3">Създаден от</th>
                      <th className="text-left py-2 px-3">Колекции</th>
                      <th className="text-right py-2 px-3">Размер</th>
                    </tr>
                  </thead>
                  <tbody>
                    {backupHistory.slice(0, 10).map((backup) => (
                      <tr key={backup.id} className="border-b hover:bg-gray-50">
                        <td className="py-2 px-3">
                          {formatDate(backup.timestamp, 'dd.MM.yyyy HH:mm')}
                        </td>
                        <td className="py-2 px-3">{backup.createdByName}</td>
                        <td className="py-2 px-3">{backup.collections?.length || 0}</td>
                        <td className="text-right py-2 px-3">
                          {(backup.fileSize / 1024 / 1024).toFixed(2)} MB
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
