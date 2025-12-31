import { useState, useEffect, useMemo } from 'react'
import {
  Database,
  Search,
  ChevronRight,
  RefreshCw,
  Copy,
  Check,
  FileJson,
  Table,
  Eye,
  X,
  AlertTriangle,
  Folder,
  File,
  Hash,
  Calendar,
  ToggleLeft,
  Type,
  List,
  ChevronLeft,
  Lock,
  Unlock,
  Edit3,
  Trash2,
  Plus,
  Save,
  Shield,
  Key,
} from 'lucide-react'
import {
  collection,
  getDocs,
  query,
  limit,
  orderBy,
  Timestamp,
  doc,
  updateDoc,
  deleteDoc,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { useAuth } from '@/hooks/useAuth'
import toast from 'react-hot-toast'

// Hash function using Web Crypto API
async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password + 'svetlinki-salt-2024')
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Verify password against stored hash
async function verifyPassword(password: string): Promise<boolean> {
  const hash = await hashPassword(password)
  // Compare with valid hash (SHA-256 of password + salt)
  const validHash = 'REDACTED_HASH'
  return hash === validHash
}

// Collection metadata for display
const COLLECTION_META: Record<string, { name: string; icon: string; description: string }> = {
  users: { name: 'Потребители', icon: '👤', description: 'Акаунти на потребители' },
  students: { name: 'Ученици', icon: '🎓', description: 'Данни за ученици' },
  parents: { name: 'Родители', icon: '👨‍👩‍👧', description: 'Контакти на родители' },
  payments: { name: 'Плащания', icon: '💳', description: 'История на плащания' },
  paymentItems: { name: 'Артикули (плащания)', icon: '🧾', description: 'Артикули към плащания' },
  paymentPlans: { name: 'Планове за плащане', icon: '📅', description: 'Разсрочени плащания' },
  expenses: { name: 'Разходи', icon: '💸', description: 'Фирмени разходи' },
  invoices: { name: 'Фактури', icon: '📄', description: 'Издадени фактури' },
  discounts: { name: 'Отстъпки', icon: '🏷️', description: 'Активни отстъпки' },
  inventory: { name: 'Склад', icon: '📦', description: 'Артикули в склада' },
  stockTransactions: { name: 'Складови движения', icon: '🔄', description: 'Вход/изход на склад' },
  groups: { name: 'Групи', icon: '👥', description: 'Учебни групи' },
  events: { name: 'Събития', icon: '📆', description: 'Уроци и събития' },
  homework: { name: 'Домашни', icon: '📚', description: 'Задачи за домашно' },
  attendance: { name: 'Присъствия', icon: '✅', description: 'Отчитане на присъствия' },
  grades: { name: 'Оценки', icon: '⭐', description: 'Оценки на ученици' },
  settings: { name: 'Настройки', icon: '⚙️', description: 'Системни настройки' },
  system_config: { name: 'Системна конфигурация', icon: '🔧', description: 'Dropdown опции' },
  activity_logs: { name: 'Audit Log', icon: '📋', description: 'Дневник на действия' },
  errorLog: { name: 'Грешки', icon: '❌', description: 'Записани грешки' },
}

// Helper to format Firestore values for display
function formatValue(value: unknown): { display: string; type: string } {
  if (value === null) {
    return { display: 'null', type: 'null' }
  }
  if (value === undefined) {
    return { display: 'undefined', type: 'undefined' }
  }
  if (typeof value === 'boolean') {
    return { display: value ? 'true' : 'false', type: 'boolean' }
  }
  if (typeof value === 'number') {
    return { display: value.toString(), type: 'number' }
  }
  if (typeof value === 'string') {
    if (value.length > 50) {
      return { display: value.substring(0, 50) + '...', type: 'string' }
    }
    return { display: value, type: 'string' }
  }
  if (value instanceof Timestamp) {
    return { display: value.toDate().toLocaleString('bg-BG'), type: 'timestamp' }
  }
  if (value instanceof Date) {
    return { display: value.toLocaleString('bg-BG'), type: 'date' }
  }
  if (Array.isArray(value)) {
    return { display: `[${value.length} items]`, type: 'array' }
  }
  if (typeof value === 'object') {
    return { display: '{...}', type: 'object' }
  }
  return { display: String(value), type: 'unknown' }
}

// Type icon component
function TypeIcon({ type }: { type: string }) {
  const iconClass = 'w-3 h-3'
  switch (type) {
    case 'string':
      return <Type className={`${iconClass} text-green-500`} />
    case 'number':
      return <Hash className={`${iconClass} text-blue-500`} />
    case 'boolean':
      return <ToggleLeft className={`${iconClass} text-purple-500`} />
    case 'timestamp':
    case 'date':
      return <Calendar className={`${iconClass} text-orange-500`} />
    case 'array':
      return <List className={`${iconClass} text-cyan-500`} />
    case 'object':
      return <FileJson className={`${iconClass} text-yellow-500`} />
    default:
      return <File className={`${iconClass} text-gray-400`} />
  }
}

/**
 * DataExplorerTab - Raw Data Explorer for Firestore
 *
 * Features:
 * - Browse all collections
 * - View documents with pagination
 * - JSON view for full document details
 * - Developer Mode (password protected) for editing
 */
export default function DataExplorerTab() {
  const { userData } = useAuth()
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null)
  const [documents, setDocuments] = useState<Record<string, unknown>[]>([])
  const [loading, setLoading] = useState(false)
  const [collectionCounts, setCollectionCounts] = useState<Record<string, number>>({})
  const [loadingCounts, setLoadingCounts] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedDoc, setSelectedDoc] = useState<Record<string, unknown> | null>(null)
  const [viewMode, setViewMode] = useState<'table' | 'json'>('table')
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const [pageSize] = useState(20)
  const [currentPage, setCurrentPage] = useState(0)

  // Developer mode state
  const [devMode, setDevMode] = useState(false)
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [password, setPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [verifying, setVerifying] = useState(false)

  // Edit state
  const [editingDoc, setEditingDoc] = useState<Record<string, unknown> | null>(null)
  const [editedFields, setEditedFields] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  // Add document state
  const [showAddModal, setShowAddModal] = useState(false)
  const [newDocJson, setNewDocJson] = useState('{\n  \n}')
  const [addingDoc, setAddingDoc] = useState(false)

  // Delete confirmation
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Get all collection names
  const allCollections = useMemo(() => Object.values(COLLECTIONS), [])

  // Filter collections by search
  const filteredCollections = useMemo(() => {
    if (!searchTerm) {
      return allCollections
    }
    const term = searchTerm.toLowerCase()
    return allCollections.filter((col) => {
      const meta = COLLECTION_META[col]
      return (
        col.toLowerCase().includes(term) ||
        meta?.name.toLowerCase().includes(term) ||
        meta?.description.toLowerCase().includes(term)
      )
    })
  }, [allCollections, searchTerm])

  // Check session storage for dev mode on mount
  useEffect(() => {
    const stored = sessionStorage.getItem('devModeUnlocked')
    if (stored === 'true') {
      setDevMode(true)
    }
  }, [])

  // Load collection counts on mount
  useEffect(() => {
    async function loadCounts() {
      setLoadingCounts(true)
      const counts: Record<string, number> = {}

      for (const col of allCollections) {
        try {
          const snapshot = await getDocs(collection(db, col))
          counts[col] = snapshot.size
        } catch {
          counts[col] = -1 // Error loading
        }
      }

      setCollectionCounts(counts)
      setLoadingCounts(false)
    }

    void loadCounts()
  }, [allCollections])

  // Load documents when collection selected
  const loadDocuments = async () => {
    if (!selectedCollection) {
      setDocuments([])
      return
    }

    const collectionName = selectedCollection

    setLoading(true)
    try {
      let q
      try {
        q = query(collection(db, collectionName), orderBy('createdAt', 'desc'), limit(100))
        const snapshot = await getDocs(q)
        const docs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
        setDocuments(docs)
      } catch {
        const snapshot = await getDocs(collection(db, collectionName))
        const docs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
        setDocuments(docs)
      }
    } catch (error) {
      console.error('Error loading documents:', error)
      toast.error('Грешка при зареждане на документи')
      setDocuments([])
    }
    setLoading(false)
  }

  useEffect(() => {
    void loadDocuments()
    setCurrentPage(0)
  }, [selectedCollection])

  // Get paginated documents
  const paginatedDocs = useMemo(() => {
    const start = currentPage * pageSize
    return documents.slice(start, start + pageSize)
  }, [documents, currentPage, pageSize])

  // Get all unique keys from documents
  const allKeys = useMemo(() => {
    const keys = new Set<string>()
    documents.forEach((d) => {
      Object.keys(d).forEach((key) => keys.add(key))
    })
    const sortedKeys = Array.from(keys)
      .filter((k) => k !== 'id')
      .sort()
    return ['id', ...sortedKeys]
  }, [documents])

  // Copy to clipboard
  const handleCopy = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedField(field)
      setTimeout(() => setCopiedField(null), 2000)
    } catch {
      toast.error('Грешка при копиране')
    }
  }

  // Format JSON for display
  const formatJson = (obj: unknown): string => {
    return JSON.stringify(
      obj,
      (_, value) => {
        if (value instanceof Timestamp) {
          return `Timestamp(${value.toDate().toISOString()})`
        }
        return value
      },
      2
    )
  }

  // Handle password verification
  const handleUnlock = async () => {
    setVerifying(true)
    setPasswordError('')

    try {
      const isValid = await verifyPassword(password)
      if (isValid) {
        setDevMode(true)
        sessionStorage.setItem('devModeUnlocked', 'true')
        setShowPasswordModal(false)
        setPassword('')
        toast.success('Developer Mode активиран!')
      } else {
        setPasswordError('Грешна парола')
      }
    } catch {
      setPasswordError('Грешка при проверка')
    }

    setVerifying(false)
  }

  // Lock developer mode
  const handleLock = () => {
    setDevMode(false)
    sessionStorage.removeItem('devModeUnlocked')
    toast.success('Developer Mode деактивиран')
  }

  // Start editing a document
  const handleStartEdit = (d: Record<string, unknown>) => {
    setEditingDoc(d)
    const fields: Record<string, string> = {}
    Object.entries(d).forEach(([key, value]) => {
      if (key !== 'id') {
        if (value instanceof Timestamp) {
          fields[key] = value.toDate().toISOString()
        } else if (typeof value === 'object') {
          fields[key] = JSON.stringify(value, null, 2)
        } else {
          fields[key] = String(value)
        }
      }
    })
    setEditedFields(fields)
    setSelectedDoc(null)
  }

  // Save edited document
  const handleSaveEdit = async () => {
    if (!editingDoc || !selectedCollection) {
      return
    }

    setSaving(true)
    try {
      const updates: Record<string, unknown> = {}

      for (const [key, value] of Object.entries(editedFields)) {
        // Try to parse as JSON first
        try {
          const parsed = JSON.parse(value)
          updates[key] = parsed
        } catch {
          // Check if it's a number
          if (!isNaN(Number(value)) && value.trim() !== '') {
            updates[key] = Number(value)
          } else if (value === 'true') {
            updates[key] = true
          } else if (value === 'false') {
            updates[key] = false
          } else if (value === 'null') {
            updates[key] = null
          } else {
            updates[key] = value
          }
        }
      }

      updates.updatedAt = serverTimestamp()
      updates.updatedBy = userData?.id || 'unknown'

      await updateDoc(doc(db, selectedCollection, editingDoc.id as string), updates)

      toast.success('Документът е обновен!')
      setEditingDoc(null)
      setEditedFields({})
      await loadDocuments()
    } catch (error) {
      console.error('Error updating document:', error)
      toast.error('Грешка при запазване')
    }
    setSaving(false)
  }

  // Delete document
  const handleDelete = async (docId: string) => {
    if (!selectedCollection) {
      return
    }

    setDeleting(true)
    try {
      await deleteDoc(doc(db, selectedCollection, docId))
      toast.success('Документът е изтрит!')
      setDeleteConfirm(null)
      await loadDocuments()
      // Update count
      setCollectionCounts((prev) => ({
        ...prev,
        [selectedCollection]: (prev[selectedCollection] || 0) - 1,
      }))
    } catch (error) {
      console.error('Error deleting document:', error)
      toast.error('Грешка при изтриване')
    }
    setDeleting(false)
  }

  // Add new document
  const handleAddDocument = async () => {
    if (!selectedCollection) {
      return
    }

    setAddingDoc(true)
    try {
      const data = JSON.parse(newDocJson)
      data.createdAt = serverTimestamp()
      data.createdBy = userData?.id || 'unknown'

      await addDoc(collection(db, selectedCollection), data)

      toast.success('Документът е добавен!')
      setShowAddModal(false)
      setNewDocJson('{\n  \n}')
      await loadDocuments()
      // Update count
      setCollectionCounts((prev) => ({
        ...prev,
        [selectedCollection]: (prev[selectedCollection] || 0) + 1,
      }))
    } catch (error) {
      console.error('Error adding document:', error)
      if (error instanceof SyntaxError) {
        toast.error('Невалиден JSON формат')
      } else {
        toast.error('Грешка при добавяне')
      }
    }
    setAddingDoc(false)
  }

  const totalPages = Math.ceil(documents.length / pageSize)

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center flex-shrink-0">
            <Database className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900">Data Explorer</h2>
            <p className="text-xs sm:text-sm text-gray-600">Преглед на сурови данни</p>
          </div>
        </div>

        {/* Mode toggle */}
        <div className="flex items-center">
          {devMode ? (
            <button
              onClick={handleLock}
              className="flex items-center gap-2 px-3 py-2 bg-red-100 text-red-700 rounded-full text-xs sm:text-sm font-medium hover:bg-red-200 transition"
            >
              <Unlock className="w-4 h-4" />
              <span className="hidden sm:inline">Developer Mode</span> (Заключи)
            </button>
          ) : (
            <button
              onClick={() => setShowPasswordModal(true)}
              className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-full text-xs sm:text-sm font-medium hover:bg-gray-200 transition"
            >
              <Lock className="w-4 h-4" />
              <span className="hidden sm:inline">Отключи</span> Dev Mode
            </button>
          )}
        </div>
      </div>

      {/* Warning */}
      <div
        className={`flex items-start gap-2 sm:gap-3 p-3 sm:p-4 rounded-xl border ${
          devMode ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'
        }`}
      >
        <AlertTriangle
          className={`w-5 h-5 flex-shrink-0 ${devMode ? 'text-red-600' : 'text-amber-600'}`}
        />
        <div>
          <p
            className={`font-medium text-sm sm:text-base ${devMode ? 'text-red-800' : 'text-amber-800'}`}
          >
            {devMode ? 'Developer Mode активен!' : 'Внимание: Сурови данни'}
          </p>
          <p className={`text-xs sm:text-sm ${devMode ? 'text-red-700' : 'text-amber-700'}`}>
            {devMode
              ? 'Можете да редактирате и изтривате данни.'
              : 'Използвайте само за дебъгване.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6">
        {/* Collections sidebar */}
        <div className="lg:col-span-1">
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">Колекции</h3>
              <span className="text-xs text-gray-500">{allCollections.length} бр.</span>
            </div>

            {/* Search */}
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Търси..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input pl-9 text-sm"
              />
            </div>

            {/* Collection list */}
            <div className="space-y-1 max-h-[500px] overflow-y-auto">
              {filteredCollections.map((col) => {
                const meta = COLLECTION_META[col] || { name: col, icon: '📁', description: '' }
                const count = collectionCounts[col]
                const isSelected = selectedCollection === col

                return (
                  <button
                    key={col}
                    onClick={() => setSelectedCollection(col)}
                    className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition-all ${
                      isSelected ? 'bg-primary text-white' : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    <span className="text-lg">{meta.icon}</span>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`font-medium text-sm truncate ${isSelected ? 'text-white' : 'text-gray-900'}`}
                      >
                        {meta.name}
                      </p>
                      <p
                        className={`text-xs truncate ${isSelected ? 'text-white/70' : 'text-gray-500'}`}
                      >
                        {col}
                      </p>
                    </div>
                    <div
                      className={`text-xs font-medium ${isSelected ? 'text-white' : 'text-gray-500'}`}
                    >
                      {loadingCounts ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : count === -1 ? (
                        '!'
                      ) : (
                        count
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Documents view */}
        <div className="lg:col-span-3">
          {!selectedCollection ? (
            <div className="card text-center py-16">
              <Folder className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Изберете колекция</h3>
              <p className="text-gray-600">
                Изберете колекция от списъка вляво, за да видите документите в нея.
              </p>
            </div>
          ) : (
            <div className="card">
              {/* Collection header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">
                    {COLLECTION_META[selectedCollection]?.icon || '📁'}
                  </span>
                  <div>
                    <h3 className="font-bold text-gray-900">
                      {COLLECTION_META[selectedCollection]?.name || selectedCollection}
                    </h3>
                    <p className="text-sm text-gray-500">
                      {documents.length} документа • {allKeys.length} полета
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Add document button (dev mode only) */}
                  {devMode && (
                    <button
                      onClick={() => setShowAddModal(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-green-100 text-green-700 rounded-lg text-sm font-medium hover:bg-green-200 transition"
                    >
                      <Plus className="w-4 h-4" />
                      Добави
                    </button>
                  )}

                  {/* View mode toggle */}
                  <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1">
                    <button
                      onClick={() => setViewMode('table')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition ${
                        viewMode === 'table' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
                      }`}
                    >
                      <Table className="w-4 h-4" />
                      Таблица
                    </button>
                    <button
                      onClick={() => setViewMode('json')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition ${
                        viewMode === 'json' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
                      }`}
                    >
                      <FileJson className="w-4 h-4" />
                      JSON
                    </button>
                  </div>
                </div>
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-16">
                  <RefreshCw className="w-8 h-8 text-primary animate-spin" />
                </div>
              ) : documents.length === 0 ? (
                <div className="text-center py-16">
                  <File className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-600">Няма документи в тази колекция</p>
                </div>
              ) : viewMode === 'table' ? (
                <>
                  {/* Table view */}
                  <div className="overflow-x-auto border rounded-xl">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50 border-b">
                          {allKeys.slice(0, 5).map((key) => (
                            <th key={key} className="px-4 py-3 text-left font-medium text-gray-600">
                              {key}
                            </th>
                          ))}
                          <th className="px-4 py-3 text-right font-medium text-gray-600">
                            Действия
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedDocs.map((d, idx) => (
                          <tr
                            key={d.id as string}
                            className={`border-b hover:bg-gray-50 ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}
                          >
                            {allKeys.slice(0, 5).map((key) => {
                              const { display, type } = formatValue(d[key])
                              return (
                                <td key={key} className="px-4 py-3">
                                  <div className="flex items-center gap-2">
                                    <TypeIcon type={type} />
                                    <span
                                      className={`truncate max-w-[180px] ${
                                        type === 'null' || type === 'undefined'
                                          ? 'text-gray-400 italic'
                                          : 'text-gray-900'
                                      }`}
                                    >
                                      {display}
                                    </span>
                                  </div>
                                </td>
                              )
                            })}
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => setSelectedDoc(d)}
                                  className="p-1.5 text-gray-500 hover:text-primary hover:bg-primary/10 rounded-lg transition"
                                  title="Виж"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                {devMode && (
                                  <>
                                    <button
                                      onClick={() => handleStartEdit(d)}
                                      className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                                      title="Редактирай"
                                    >
                                      <Edit3 className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={() => setDeleteConfirm(d.id as string)}
                                      className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                      title="Изтрий"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between mt-4 pt-4 border-t">
                      <p className="text-sm text-gray-600">
                        Показва {currentPage * pageSize + 1} -{' '}
                        {Math.min((currentPage + 1) * pageSize, documents.length)} от{' '}
                        {documents.length}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                          disabled={currentPage === 0}
                          className="p-2 rounded-lg border hover:bg-gray-50 disabled:opacity-50"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-sm text-gray-600">
                          Стр. {currentPage + 1} / {totalPages}
                        </span>
                        <button
                          onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
                          disabled={currentPage >= totalPages - 1}
                          className="p-2 rounded-lg border hover:bg-gray-50 disabled:opacity-50"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="bg-gray-900 rounded-xl p-4 overflow-x-auto">
                  <pre className="text-green-400 text-sm font-mono whitespace-pre-wrap">
                    {formatJson(paginatedDocs)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Password Modal */}
      {showPasswordModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-3 sm:p-4"
          role="presentation"
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-4 sm:p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-orange-500 rounded-xl flex items-center justify-center">
                <Shield className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900">Developer Mode</h3>
                <p className="text-sm text-gray-600">Въведете паролата за достъп</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Парола</label>
                <div className="relative">
                  <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      setPasswordError('')
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && handleUnlock()}
                    placeholder="••••••••"
                    className={`input pl-11 ${passwordError ? 'border-red-500' : ''}`}
                    autoFocus
                  />
                </div>
                {passwordError && <p className="text-sm text-red-600 mt-1">{passwordError}</p>}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowPasswordModal(false)
                    setPassword('')
                    setPasswordError('')
                  }}
                  className="btn btn-secondary flex-1"
                >
                  Отказ
                </button>
                <button
                  onClick={handleUnlock}
                  disabled={verifying || !password}
                  className="btn btn-primary flex-1"
                >
                  {verifying ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Отключи'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Document Modal */}
      {selectedDoc && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-3 sm:p-4"
          role="presentation"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[95vw] sm:max-w-2xl lg:max-w-3xl max-h-[90dvh] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b bg-gradient-to-r from-indigo-500 to-purple-600">
              <div className="flex items-center gap-3">
                <FileJson className="w-5 h-5 text-white" />
                <div>
                  <h3 className="font-bold text-white">Документ</h3>
                  <p className="text-sm text-white/70 font-mono">{selectedDoc.id as string}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedDoc(null)}
                className="p-2 text-white/80 hover:text-white hover:bg-white/20 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90dvh-180px)]">
              <div className="space-y-3">
                {Object.entries(selectedDoc).map(([key, value]) => {
                  const { type } = formatValue(value)
                  const fullValue =
                    type === 'object' || type === 'array' ? formatJson(value) : String(value)

                  return (
                    <div key={key} className="flex items-start gap-4 p-3 bg-gray-50 rounded-xl">
                      <div className="flex items-center gap-2 min-w-[150px]">
                        <TypeIcon type={type} />
                        <span className="font-mono text-sm font-medium text-gray-700">{key}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        {type === 'object' || type === 'array' ? (
                          <pre className="text-sm font-mono bg-gray-100 p-2 rounded-lg overflow-x-auto text-gray-800">
                            {fullValue}
                          </pre>
                        ) : (
                          <span
                            className={`text-sm ${type === 'null' ? 'text-gray-400 italic' : 'text-gray-900'}`}
                          >
                            {String(value)}
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => handleCopy(fullValue, key)}
                        className="p-1.5 text-gray-400 hover:text-primary hover:bg-primary/10 rounded-lg transition"
                      >
                        {copiedField === key ? (
                          <Check className="w-4 h-4 text-green-500" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="flex justify-between gap-3 px-6 py-4 border-t bg-gray-50">
              <div>
                {devMode && (
                  <button
                    onClick={() => handleStartEdit(selectedDoc)}
                    className="btn btn-secondary"
                  >
                    <Edit3 className="w-4 h-4" />
                    Редактирай
                  </button>
                )}
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    void handleCopy(formatJson(selectedDoc), 'full-doc')
                    toast.success('Документът е копиран!')
                  }}
                  className="btn btn-secondary"
                >
                  <Copy className="w-4 h-4" />
                  Копирай JSON
                </button>
                <button onClick={() => setSelectedDoc(null)} className="btn btn-primary">
                  Затвори
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Document Modal */}
      {editingDoc && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-3 sm:p-4"
          role="presentation"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[95vw] sm:max-w-2xl lg:max-w-3xl max-h-[90dvh] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b bg-gradient-to-r from-blue-500 to-cyan-600">
              <div className="flex items-center gap-3">
                <Edit3 className="w-5 h-5 text-white" />
                <div>
                  <h3 className="font-bold text-white">Редактиране</h3>
                  <p className="text-sm text-white/70 font-mono">{editingDoc.id as string}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setEditingDoc(null)
                  setEditedFields({})
                }}
                className="p-2 text-white/80 hover:text-white hover:bg-white/20 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90dvh-180px)]">
              <div className="space-y-4">
                {Object.entries(editedFields).map(([key, value]) => (
                  <div key={key}>
                    <label className="block text-sm font-medium text-gray-700 mb-1 font-mono">
                      {key}
                    </label>
                    {value.includes('\n') || value.length > 100 ? (
                      <textarea
                        value={value}
                        onChange={(e) =>
                          setEditedFields((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        rows={5}
                        className="input font-mono text-sm"
                      />
                    ) : (
                      <input
                        type="text"
                        value={value}
                        onChange={(e) =>
                          setEditedFields((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        className="input font-mono text-sm"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t bg-gray-50">
              <button
                onClick={() => {
                  setEditingDoc(null)
                  setEditedFields({})
                }}
                className="btn btn-secondary"
              >
                Отказ
              </button>
              <button onClick={handleSaveEdit} disabled={saving} className="btn btn-primary">
                {saving ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Запази
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Document Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-3 sm:p-4"
          role="presentation"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl lg:max-w-2xl max-h-[90dvh] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b bg-gradient-to-r from-green-500 to-emerald-600">
              <div className="flex items-center gap-3">
                <Plus className="w-5 h-5 text-white" />
                <div>
                  <h3 className="font-bold text-white">Добави документ</h3>
                  <p className="text-sm text-white/70">
                    {COLLECTION_META[selectedCollection!]?.name}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-2 text-white/80 hover:text-white hover:bg-white/20 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">JSON данни</label>
              <textarea
                value={newDocJson}
                onChange={(e) => setNewDocJson(e.target.value)}
                rows={15}
                className="input font-mono text-sm"
                placeholder='{\n  "field": "value"\n}'
              />
              <p className="text-xs text-gray-500 mt-2">
                createdAt и createdBy ще бъдат добавени автоматично
              </p>
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t bg-gray-50">
              <button onClick={() => setShowAddModal(false)} className="btn btn-secondary">
                Отказ
              </button>
              <button onClick={handleAddDocument} disabled={addingDoc} className="btn btn-primary">
                {addingDoc ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                Добави
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          role="presentation"
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center">
                <Trash2 className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900">Изтриване</h3>
                <p className="text-sm text-gray-600">Това действие е необратимо!</p>
              </div>
            </div>

            <p className="text-gray-700 mb-6">
              Сигурни ли сте, че искате да изтриете документ{' '}
              <code className="bg-gray-100 px-2 py-1 rounded">{deleteConfirm}</code>?
            </p>

            <div className="flex gap-3">
              <button onClick={() => setDeleteConfirm(null)} className="btn btn-secondary flex-1">
                Отказ
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm)}
                disabled={deleting}
                className="btn bg-red-600 text-white hover:bg-red-700 flex-1"
              >
                {deleting ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                Изтрий
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
