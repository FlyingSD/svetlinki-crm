/**
 * QR Scanner Component
 * Scans QR codes using device camera with fallback for manual entry
 */

import { useState, useRef, useEffect } from 'react'
import QrScanner from 'qr-scanner'
import { Camera, X, Keyboard, QrCode } from 'lucide-react'
import { extractStudentCodeFromUrl } from '@/utils/qrCode'
import { normalizeStudentCode, isValidStudentCode } from '@/utils/studentCode'

// Note: QrScanner.WORKER_PATH is deprecated in v1.4.2+
// The library now uses dynamic imports which Vite handles automatically
// Worker file is copied to public folder via postinstall script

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
      // First check if camera is available
      const hasCamera = await QrScanner.hasCamera()
      if (!hasCamera) {
        setError('Камера не е открита на устройството. Използвайте ръчно въвеждане.')
        setMode('manual')
        return
      }

      await scannerRef.current.start()
      console.log('✅ Camera started successfully')
      setIsScanning(true)
    } catch (err: unknown) {
      console.error('❌ Camera error:', err)

      // Convert error to readable format
      let errorName = ''
      let errorMsg = ''

      if (err instanceof Error) {
        errorName = err.name || ''
        errorMsg = err.message || ''
      } else if (typeof err === 'string') {
        errorMsg = err
      } else {
        errorMsg = String(err)
      }

      console.error('Error details:', { errorName, errorMsg, raw: err })

      let errorMessage = 'Грешка при достъп до камерата.'

      if (
        errorName === 'NotAllowedError' ||
        errorMsg.includes('denied') ||
        errorMsg.includes('Permission')
      ) {
        errorMessage =
          'Достъпът до камерата е отказан. Моля, разрешете достъп в настройките на браузъра.'
      } else if (
        errorName === 'NotFoundError' ||
        errorMsg.includes('not found') ||
        errorMsg.includes('Camera')
      ) {
        errorMessage = 'Камера не е открита на устройството.'
      } else if (errorName === 'NotReadableError' || errorMsg.includes('Could not start')) {
        errorMessage = 'Камерата се използва от друго приложение или не може да стартира.'
      } else if (
        errorMsg.includes('insecure') ||
        errorMsg.includes('secure') ||
        errorMsg.includes('https')
      ) {
        errorMessage = 'Камерата изисква HTTPS протокол.'
      } else if (errorMsg) {
        // Show the actual error message for debugging
        errorMessage = `Грешка: ${errorMsg}`
      } else {
        // Truly unknown error
        errorMessage = 'Неизвестна грешка. Моля, опитайте в Chrome или Safari.'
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
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        className="glass-panel rounded-3xl max-w-lg w-full shadow-2xl bg-[#1A254F] relative overflow-hidden"
        style={{
          borderLeft: '3px solid #6E8EF0',
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(110, 142, 240, 0.3) inset',
        }}
      >
        {/* Subtle glow */}
        <div className="absolute top-0 right-0 w-40 h-40 bg-blue-500/20 blur-2xl rounded-full pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/10 relative z-10">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, #6E8EF0, #8BA5F5)',
                boxShadow: '0 0 15px rgba(110, 142, 240, 0.4)',
              }}
            >
              <QrCode className="w-5 h-5 text-white" strokeWidth={2.5} />
            </div>
            <h3
              className="text-lg font-bold text-white"
              style={{ fontFamily: 'Nunito, sans-serif' }}
            >
              {mode === 'camera' ? 'Сканирай QR код' : 'Въведете код'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white/70 hover:bg-white/20 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Toggle */}
        <div className="p-5 flex gap-2 relative z-10">
          <button
            onClick={() => setMode('camera')}
            className="flex-1 py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all font-bold"
            style={{
              fontFamily: 'Quicksand, sans-serif',
              ...(mode === 'camera' && {
                background: 'linear-gradient(135deg, #6E8EF0, #8BA5F5)',
                boxShadow: '0 0 20px rgba(110, 142, 240, 0.4)',
                color: 'white',
              }),
              ...(mode !== 'camera' && {
                background: 'rgba(255, 255, 255, 0.1)',
                color: 'rgba(255, 255, 255, 0.6)',
              }),
            }}
          >
            <Camera className="w-5 h-5" />
            Камера
          </button>
          <button
            onClick={() => setMode('manual')}
            className="flex-1 py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all font-bold"
            style={{
              fontFamily: 'Quicksand, sans-serif',
              ...(mode === 'manual' && {
                background: 'linear-gradient(135deg, #6E8EF0, #8BA5F5)',
                boxShadow: '0 0 20px rgba(110, 142, 240, 0.4)',
                color: 'white',
              }),
              ...(mode !== 'manual' && {
                background: 'rgba(255, 255, 255, 0.1)',
                color: 'rgba(255, 255, 255, 0.6)',
              }),
            }}
          >
            <Keyboard className="w-5 h-5" />
            Ръчно
          </button>
        </div>

        {/* Content */}
        <div className="p-5 relative z-10">
          {mode === 'camera' ? (
            <div className="space-y-4">
              <video
                ref={videoRef}
                className="w-full rounded-2xl bg-black max-h-[60dvh] sm:max-h-[400px] border border-white/10"
              />

              {!isScanning && cameraReady && (
                <button
                  onClick={handleStartCamera}
                  className="w-full flex items-center justify-center gap-2 py-3 px-6 rounded-xl font-bold text-white transition-all"
                  style={{
                    fontFamily: 'Quicksand, sans-serif',
                    background: 'linear-gradient(135deg, #6E8EF0, #8BA5F5)',
                    boxShadow: '0 0 20px rgba(110, 142, 240, 0.4)',
                  }}
                >
                  <Camera className="w-5 h-5" />
                  Стартирай камерата
                </button>
              )}

              {isScanning && (
                <div className="text-center">
                  <p
                    className="text-sm text-white/70 mb-2"
                    style={{ fontFamily: 'Quicksand, sans-serif', fontWeight: 600 }}
                  >
                    Насочете камерата към QR кода
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                    <span
                      className="text-sm font-bold text-green-400"
                      style={{ fontFamily: 'Quicksand, sans-serif' }}
                    >
                      Камерата е активна
                    </span>
                  </div>
                </div>
              )}

              {!cameraReady && (
                <div className="text-center py-4">
                  <div className="w-12 h-12 border-4 border-[#6E8EF0] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                  <p
                    className="text-sm text-white/70"
                    style={{ fontFamily: 'Quicksand, sans-serif', fontWeight: 600 }}
                  >
                    Подготовка на камерата...
                  </p>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <label
                  className="block text-sm font-bold text-white/80 mb-2"
                  style={{ fontFamily: 'Quicksand, sans-serif' }}
                >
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
                  maxLength={7}
                  className="w-full px-4 py-3 rounded-xl text-center text-2xl tracking-widest font-mono bg-white/10 border border-white/20 text-white placeholder-white/30 focus:outline-none focus:border-[#6E8EF0] focus:ring-2 focus:ring-[#6E8EF0]/50 transition-all"
                  autoFocus
                />
                <p
                  className="text-xs text-white/50 mt-2 text-center"
                  style={{ fontFamily: 'Quicksand, sans-serif', fontWeight: 600 }}
                >
                  Въведете 6-символния код от формуляра
                </p>
              </div>
              <button
                type="submit"
                className="w-full py-3 px-6 rounded-xl font-bold text-white transition-all"
                style={{
                  fontFamily: 'Quicksand, sans-serif',
                  background: 'linear-gradient(135deg, #6E8EF0, #8BA5F5)',
                  boxShadow: '0 0 20px rgba(110, 142, 240, 0.4)',
                }}
              >
                Свържи дете
              </button>
            </form>
          )}

          {/* Error Message */}
          {error && (
            <div
              className="mt-4 p-3 rounded-xl"
              style={{
                background: 'rgba(255, 140, 0, 0.15)',
                border: '1px solid rgba(255, 140, 0, 0.3)',
              }}
            >
              <p
                className="text-sm text-white"
                style={{ fontFamily: 'Quicksand, sans-serif', fontWeight: 600 }}
              >
                {error}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
