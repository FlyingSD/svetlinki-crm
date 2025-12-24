/**
 * QR Scanner Component
 * Scans QR codes using device camera with fallback for manual entry
 */

import { useState, useRef, useEffect } from 'react'
import QrScanner from 'qr-scanner'
import { Camera, X, Keyboard } from 'lucide-react'
import { extractStudentCodeFromUrl } from '@/utils/qrCode'
import { normalizeStudentCode, isValidStudentCode } from '@/utils/studentCode'

// Set worker path for QR scanner (important for Vite)
QrScanner.WORKER_PATH = '/qr-scanner-worker.min.js'

interface QRScannerProps {
  onScan: (studentCode: string) => void
  onClose: () => void
}

export function QRScanner({ onScan, onClose }: QRScannerProps) {
  const [mode, setMode] = useState<'camera' | 'manual'>('camera')
  const [manualCode, setManualCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isScanning, setIsScanning] = useState(false)
  const [cameraReady, setCameraReady] = useState(false)

  const videoRef = useRef<HTMLVideoElement>(null)
  const scannerRef = useRef<QrScanner | null>(null)

  // Initialize QR Scanner instance (but don't start yet - iOS/Safari requires user gesture)
  useEffect(() => {
    if (mode === 'camera' && videoRef?.current && !scannerRef?.current) {
      console.log('🎥 Initializing QR Scanner instance...')

      const scanner = new QrScanner(
        videoRef?.current,
        (result) => {
          console.log('📱 QR Code detected:', result?.data)
          // Extract student code from scanned URL
          const code = extractStudentCodeFromUrl(result?.data)
          console.log('🔍 Extracted code:', code)

          if (code && isValidStudentCode(code)) {
            console.log('✅ Valid student code:', code)
            scanner?.stop()
            onScan(code)
          } else {
            console.warn('❌ Invalid QR code or student code')
            setError('Невалиден QR код. Моля, опитайте отново.')
          }
        },
        {
          returnDetailedScanResult: true,
          highlightScanRegion: true,
          highlightCodeOutline: true,
        }
      )

      scannerRef.current = scanner
      setCameraReady(true)
      console.log('✅ QR Scanner instance created (waiting for user to start camera)')
    }

    // Cleanup
    return () => {
      if (scannerRef?.current) {
        console.log('🧹 Cleaning up QR Scanner')
        scannerRef?.current.stop()
        scannerRef?.current.destroy()
        scannerRef.current = null
        setIsScanning(false)
        setCameraReady(false)
      }
    }
  }, [mode, onScan])

  // Start camera (called from user button click - required for iOS/Safari)
  const handleStartCamera = async () => {
    if (!scannerRef?.current) {
      setError('QR Scanner не е инициализиран. Опитайте да затворите и отворите отново.')
      return
    }

    console.log('🚀 User clicked to start camera...')
    setError(null)

    try {
      await scannerRef.current.start()
      console.log('✅ Camera started successfully')
      setIsScanning(true)
    } catch (err: any) {
      console.error('❌ Camera error:', err)
      console.error('Error details:', {
        name: err?.name,
        message: err?.message,
        stack: err?.stack
      })

      let errorMessage = 'Грешка при достъп до камерата.'

      if (err?.name === 'NotAllowedError') {
        errorMessage = 'Достъпът до камерата е отказан. Моля, разрешете достъп в настройките на браузъра.'
      } else if (err?.name === 'NotFoundError') {
        errorMessage = 'Камера не е открита на устройството.'
      } else if (err?.name === 'NotReadableError') {
        errorMessage = 'Камерата се използва от друго приложение.'
      } else if (err?.message?.includes('insecure')) {
        errorMessage = 'Камерата изисква HTTPS протокол.'
      } else if (err?.message?.includes('secure')) {
        errorMessage = 'Камерата работи само на HTTPS. Моля, използвайте ръчно въвеждане.'
      }

      setError(errorMessage + ' Използвайте ръчно въвеждане.')
      setMode('manual')
    }
  }

  // Handle manual code submission
  const handleManualSubmit = (e: React.FormEvent) => {
    e?.preventDefault()
    const normalized = normalizeStudentCode(manualCode)

    if (!isValidStudentCode(normalized)) {
      setError('Невалиден код. Кодът трябва да съдържа 6 символа.')
      return
    }

    onScan(normalized)
  }

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-75 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-lg w-full">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="text-lg font-semibold">
            {mode === 'camera' ? 'Сканирайте QR Код' : 'Въведете Код'}
          </h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Toggle */}
        <div className="p-4 flex gap-2">
          <button
            onClick={() => setMode('camera')}
            className={`flex-1 py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors ${
              mode === 'camera'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Camera className="w-5 h-5" />
            Камера
          </button>
          <button
            onClick={() => setMode('manual')}
            className={`flex-1 py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors ${
              mode === 'manual'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Keyboard className="w-5 h-5" />
            Ръчно
          </button>
        </div>

        {/* Content */}
        <div className="p-4">
          {mode === 'camera' ? (
            <div className="space-y-4">
              <video
                ref={videoRef}
                className="w-full rounded-lg bg-black max-h-[60dvh] sm:max-h-[400px]"
              />

              {!isScanning && cameraReady && (
                <button
                  onClick={handleStartCamera}
                  className="btn-primary w-full flex items-center justify-center gap-2 py-3"
                >
                  <Camera className="w-5 h-5" />
                  Стартирай Камерата
                </button>
              )}

              {isScanning && (
                <div className="text-center">
                  <p className="text-sm text-gray-600 mb-2">
                    Насочете камерата към QR кода
                  </p>
                  <div className="flex items-center justify-center gap-2 text-green-600">
                    <div className="w-2 h-2 bg-green-600 rounded-full animate-pulse" />
                    <span className="text-sm font-medium">Камерата е активна</span>
                  </div>
                </div>
              )}

              {!cameraReady && (
                <div className="text-center py-4">
                  <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                  <p className="text-sm text-gray-600">Подготовка на камерата...</p>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Код на ученик
                </label>
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => {
                    setManualCode(e?.target.value?.toUpperCase())
                    setError(null)
                  }}
                  placeholder="K8M2B6"
                  maxLength={7} // 6 chars + 1 optional space
                  className="input text-center text-2xl tracking-widest font-mono"
                  autoFocus
                />
                <p className="text-xs text-gray-500 mt-1 text-center">
                  Въведете 6-символния код от формуляра
                </p>
              </div>
              <button type="submit" className="btn-primary w-full">
                Свържи Дете
              </button>
            </form>
          )}

          {/* Error Message */}
          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
