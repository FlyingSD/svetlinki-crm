import { useState, memo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import {
  X,
  Upload,
  Download,
  CheckCircle,
  AlertCircle,
  FileSpreadsheet,
  Info,
  FileUp,
  Users,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { parseCSVFile, downloadCSVTemplate, ImportResult } from '@/utils/csvImport'
import { useBulkAddStudents } from '@/hooks/useStudents'

interface CSVImportModalProps {
  onClose: () => void
}

function CSVImportModal({ onClose }: CSVImportModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const [file, setFile] = useState<File | null>(null)
  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const [importing, setImporting] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  const bulkAddStudents = useBulkAddStudents()

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e?.target?.files?.[0]
    if (selectedFile && selectedFile.type === 'text/csv') {
      setFile(selectedFile)
      setImportResult(null)
    } else {
      toast.error('Моля изберете CSV файл')
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile && droppedFile.type === 'text/csv') {
      setFile(droppedFile)
      setImportResult(null)
    } else {
      toast.error('Моля изберете CSV файл')
    }
  }

  const handlePreview = async () => {
    if (!file) {
      return
    }

    setImporting(true)
    try {
      const result = await parseCSVFile(file)
      setImportResult(result)
    } catch (error) {
      toast.error('Грешка при четене на файла')
    } finally {
      setImporting(false)
    }
  }

  const handleImport = async () => {
    if (!importResult || importResult.success.length === 0) {
      return
    }

    setImporting(true)
    try {
      await bulkAddStudents?.mutateAsync(importResult?.success)
      toast.success(`Успешно импортирани ${importResult?.success.length} ученици!`)
      onClose()
    } catch (error) {
      toast.error('Грешка при импортиране на ученици')
    } finally {
      setImporting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto"
      role="presentation"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="csv-import-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl my-4 sm:my-8 overflow-hidden focus:outline-none"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-cyan-600 to-teal-600 px-6 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
                <FileSpreadsheet className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 id="csv-import-modal-title" className="text-xl font-bold text-white">
                  CSV Import на ученици
                </h2>
                <p className="text-cyan-100 text-sm">Качете CSV файл с данни за ученици</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/20 rounded-xl transition-colors"
            >
              <X className="w-6 h-6 text-white" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[calc(100vh-200px)] overflow-y-auto">
          {/* Instructions Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                <Info className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="font-semibold text-gray-900">Инструкции</h3>
            </div>
            <div className="p-5">
              <ol className="space-y-3">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 bg-cyan-100 text-cyan-700 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                    1
                  </span>
                  <span className="text-gray-700">Изтеглете шаблон файла по-долу</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 bg-cyan-100 text-cyan-700 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                    2
                  </span>
                  <span className="text-gray-700">Попълнете данните в Excel/Google Sheets</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 bg-cyan-100 text-cyan-700 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                    3
                  </span>
                  <span className="text-gray-700">Запазете като CSV файл</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 bg-cyan-100 text-cyan-700 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                    4
                  </span>
                  <span className="text-gray-700">Качете тук за импортиране</span>
                </li>
              </ol>
            </div>
          </div>

          {/* Download Template Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                <Download className="w-4 h-4 text-emerald-600" />
              </div>
              <h3 className="font-semibold text-gray-900">Шаблон</h3>
            </div>
            <div className="p-5">
              <button
                onClick={downloadCSVTemplate}
                className="w-full px-6 py-3 bg-gradient-to-r from-emerald-500 to-green-500 text-white rounded-xl font-medium hover:from-emerald-600 hover:to-green-600 transition-all shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2"
              >
                <Download className="w-5 h-5" />
                Изтегли шаблон CSV
              </button>
            </div>
          </div>

          {/* File Upload Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div className="w-8 h-8 bg-cyan-100 rounded-lg flex items-center justify-center">
                <FileUp className="w-4 h-4 text-cyan-600" />
              </div>
              <h3 className="font-semibold text-gray-900">Качване на файл</h3>
            </div>
            <div className="p-5">
              <div
                className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
                  isDragging
                    ? 'border-cyan-500 bg-cyan-50'
                    : file
                      ? 'border-green-500 bg-green-50'
                      : 'border-gray-300 hover:border-cyan-400 hover:bg-gray-50'
                }`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleFileChange}
                  className="hidden"
                  id="csv-upload"
                />
                <label htmlFor="csv-upload" className="cursor-pointer flex flex-col items-center">
                  <div
                    className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-4 ${
                      file ? 'bg-green-100' : 'bg-cyan-100'
                    }`}
                  >
                    {file ? (
                      <CheckCircle className="w-8 h-8 text-green-600" />
                    ) : (
                      <Upload className="w-8 h-8 text-cyan-600" />
                    )}
                  </div>
                  <p className="text-gray-900 font-medium text-lg">
                    {file ? file?.name : 'Кликнете или плъзнете файл тук'}
                  </p>
                  <p className="text-sm text-gray-500 mt-2">
                    {file ? 'Файлът е готов за обработка' : 'CSV файл до 5MB'}
                  </p>
                </label>
              </div>
            </div>
          </div>

          {/* Preview Button */}
          {file && !importResult && (
            <button
              onClick={handlePreview}
              disabled={importing}
              className="w-full px-6 py-4 bg-gradient-to-r from-cyan-600 to-teal-600 text-white rounded-xl font-medium hover:from-cyan-700 hover:to-teal-700 transition-all shadow-lg shadow-cyan-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {importing ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Обработване...
                </>
              ) : (
                <>
                  <FileSpreadsheet className="w-5 h-5" />
                  Преглед на данните
                </>
              )}
            </button>
          )}

          {/* Import Results */}
          {importResult && (
            <div className="space-y-6">
              {/* Success Section */}
              {importResult?.success.length > 0 && (
                <div className="bg-white rounded-2xl shadow-sm border border-green-200 overflow-hidden">
                  <div className="px-5 py-4 border-b border-green-100 bg-green-50 flex items-center gap-3">
                    <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                      <CheckCircle className="w-4 h-4 text-green-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-green-900">Валидни записи</h3>
                      <p className="text-sm text-green-700">
                        {importResult?.success.length} ученика
                      </p>
                    </div>
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-green-100">
                    {importResult?.success.slice(0, 5).map((student, idx) => (
                      <div key={idx} className="px-5 py-3 flex items-center gap-3">
                        <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                          <Users className="w-4 h-4 text-green-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{student?.name}</p>
                          <p className="text-sm text-gray-500">{student?.group}</p>
                        </div>
                      </div>
                    ))}
                    {importResult?.success.length > 5 && (
                      <div className="px-5 py-3 text-center">
                        <p className="text-sm text-green-700 font-medium">
                          ... и още {importResult?.success.length - 5} ученика
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Errors Section */}
              {importResult?.errors.length > 0 && (
                <div className="bg-white rounded-2xl shadow-sm border border-red-200 overflow-hidden">
                  <div className="px-5 py-4 border-b border-red-100 bg-red-50 flex items-center gap-3">
                    <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                      <AlertCircle className="w-4 h-4 text-red-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-red-900">Грешки</h3>
                      <p className="text-sm text-red-700">{importResult?.errors.length} проблема</p>
                    </div>
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-red-100">
                    {importResult?.errors.slice(0, 5).map((error, idx) => (
                      <div key={idx} className="px-5 py-3">
                        <p className="font-medium text-red-900">Ред {error?.row}</p>
                        <p className="text-sm text-red-700">{error?.error}</p>
                      </div>
                    ))}
                    {importResult?.errors.length > 5 && (
                      <div className="px-5 py-3 text-center">
                        <p className="text-sm text-red-700 font-medium">
                          ... и още {importResult?.errors.length - 5} грешки
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Import Summary Banner */}
              {importResult?.success.length > 0 && (
                <div className="bg-gradient-to-br from-cyan-50 to-teal-50 rounded-2xl border border-cyan-200 p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-cyan-100 rounded-xl flex items-center justify-center">
                        <Users className="w-5 h-5 text-cyan-600" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Готови за импортиране</p>
                        <p className="font-bold text-gray-900">
                          {importResult?.success.length} ученика
                        </p>
                      </div>
                    </div>
                    {importResult?.errors.length > 0 && (
                      <div className="text-right">
                        <p className="text-sm text-red-600">{importResult?.errors.length} грешки</p>
                        <p className="text-xs text-gray-500">ще бъдат пропуснати</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-white border-t border-gray-200 flex gap-3 sticky bottom-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors"
          >
            Отказ
          </button>
          {importResult && importResult?.success.length > 0 && (
            <button
              onClick={handleImport}
              disabled={importing}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-cyan-600 to-teal-600 text-white rounded-xl font-medium hover:from-cyan-700 hover:to-teal-700 transition-all shadow-lg shadow-cyan-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {importing ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Импортиране...
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5" />
                  Импортирай {importResult?.success.length} ученици
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// PERFORMANCE FIX: Wrap in React.memo to prevent unnecessary re-renders
export default memo(CSVImportModal)
