/**
 * Link Student Page
 * Allows parents to link students by scanning QR code or entering code manually
 * Updates both student's parentIds array and parent's studentIds array
 */

import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useViewAs } from '@/hooks/useViewAs'
import { QRScanner } from '@/components/QRScanner'
import { doc, getDoc, updateDoc, arrayUnion, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { Student } from '@/types'
import { formatDate } from '@/utils/formatters'
import toast from 'react-hot-toast'
import { QrCode, Users, CheckCircle, X } from 'lucide-react'

export default function LinkStudentPage() {
  const { user, userData } = useAuth()
  const { getEffectiveRole } = useViewAs()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [showScanner, setShowScanner] = useState(false)
  const [student, setStudent] = useState<Student | null>(null)
  const [loading, setLoading] = useState(false)
  const [linking, setLinking] = useState(false)

  // Check for code in URL params (from QR scan)
  const codeFromUrl = searchParams?.get('code')

  // Get effective role (considers "View As" mode)
  const actualRole = userData?.role || 'parent'
  const effectiveRole = getEffectiveRole(actualRole)

  // Auto-scan if code is in URL (using useEffect to avoid calling during render)
  // Note: Moved BEFORE early returns to comply with Rules of Hooks
  useEffect(() => {
    if (codeFromUrl && !student && !loading) {
      void handleCodeScanned(codeFromUrl)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codeFromUrl])

  // 🔒 SECURITY: Only authenticated parents and admins (for testing) can access
  // Note: Moved AFTER all hooks to comply with Rules of Hooks
  if (userData && effectiveRole !== 'parent' && actualRole !== 'admin') {
    return (
      <div className="min-h-screen bg-[#1A254F] flex items-center justify-center p-6">
        <div className="text-center max-w-md mx-auto">
          <div
            className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4"
            style={{
              background: 'linear-gradient(135deg, #FF8C00, #FFA033)',
              boxShadow: '0 0 20px rgba(255, 140, 0, 0.4)',
            }}
          >
            <svg
              className="w-10 h-10 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <h2
            className="text-2xl font-bold text-white mb-2"
            style={{ fontFamily: 'Nunito, sans-serif' }}
          >
            Достъп само за родители
          </h2>
          <p
            className="text-white/70 mb-4"
            style={{ fontFamily: 'Quicksand, sans-serif', fontWeight: 600 }}
          >
            Тази страница е достъпна само за потребители с роля "Родител".
          </p>
          <p
            className="text-sm text-white/50"
            style={{ fontFamily: 'Quicksand, sans-serif', fontWeight: 600 }}
          >
            Текуща роля: <span className="font-bold text-white capitalize">{effectiveRole}</span>
          </p>
        </div>
      </div>
    )
  }

  // NOTE: Auth check removed - ProtectedRoute already handles authentication
  // Having duplicate checks caused timing issues with userData loading

  // Handle scanned/entered code
  async function handleCodeScanned(code: string) {
    setLoading(true)
    setShowScanner(false)

    try {
      // Search for student by studentCode
      const studentsRef = doc(db, COLLECTIONS?.STUDENTS, code)

      // Try direct lookup by document ID first
      let studentDoc = await getDoc(studentsRef)

      // If not found by ID, need to query by studentCode field
      if (!studentDoc?.exists()) {
        // Import query functions
        const { collection, query, where, getDocs } = await import('firebase/firestore')
        const studentsCollection = collection(db, COLLECTIONS?.STUDENTS)
        const q = query(studentsCollection, where('studentCode', '==', code))
        const snapshot = await getDocs(q)

        if (snapshot?.empty) {
          toast?.error('Ученик с този код не е намерен')
          setLoading(false)
          return
        }

        studentDoc = snapshot?.docs[0]
      }

      const studentData = {
        id: studentDoc?.id,
        ...studentDoc?.data(),
      } as Student

      // Check if already linked (student has parent in parentIds)
      if (user?.uid && studentData?.parentIds?.includes(user.uid)) {
        // Check if parent's document also has the student (complete link)
        const userRef = doc(db, COLLECTIONS?.USERS, user.uid)
        const userDoc = await getDoc(userRef)
        const userDocData = userDoc?.data()

        if (userDocData?.studentIds?.includes(studentData.id)) {
          // Both directions are linked - truly already linked
          toast?.error('Това дете вече е свързано с вашия профил')
          setLoading(false)
          return
        }

        // Student has parent, but parent doesn't have student - fix the inconsistency
        console.log('Fixing data inconsistency: adding student to parent studentIds')
        await updateDoc(userRef, {
          studentIds: arrayUnion(studentData.id),
        })

        toast?.success(`${studentData.name} е успешно свързано с вашия профил!`)
        navigate('/my-children')
        return
      }

      setStudent(studentData)
    } catch (error: any) {
      console.error('Error fetching student:', error)
      toast?.error('Грешка при търсене на ученик: ' + error?.message)
    } finally {
      setLoading(false)
    }
  }

  // Confirm linking
  async function handleConfirmLink() {
    if (!student || !user) {
      return
    }

    setLinking(true)

    try {
      // Update student's parentIds array
      const studentRef = doc(db, COLLECTIONS?.STUDENTS, student?.id)
      await updateDoc(studentRef, {
        parentIds: arrayUnion(user?.uid),
        updatedAt: serverTimestamp(),
      })

      // Update parent's studentIds array in users collection
      const userRef = doc(db, COLLECTIONS?.USERS, user?.uid)
      await updateDoc(userRef, {
        studentIds: arrayUnion(student?.id),
      })

      toast?.success(`${student?.name} е успешно свързано с вашия профил!`)

      // Redirect to my-children page
      navigate('/my-children')
    } catch (error: any) {
      console.error('Error linking student:', error)
      toast?.error('Грешка при свързване: ' + error?.message)
    } finally {
      setLinking(false)
    }
  }

  // Cancel confirmation
  function handleCancel() {
    setStudent(null)
  }

  return (
    <div className="h-dvh overflow-y-auto">
      <div className="min-h-full bg-[#1A254F] flex items-center justify-center p-4 relative">
        {/* Background effects */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 blur-3xl rounded-full" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-purple-500/10 blur-3xl rounded-full" />

        <div className="max-w-lg w-full relative z-10">
          <div
            className="glass-panel rounded-3xl p-8 shadow-2xl relative overflow-hidden"
            style={{
              borderLeft: '3px solid #6E8EF0',
              boxShadow: '0 4px 16px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(110, 142, 240, 0.3) inset',
            }}
          >
            {/* Subtle glow */}
            <div className="absolute top-0 right-0 w-40 h-40 bg-blue-500/20 blur-2xl rounded-full pointer-events-none" />

            {/* Header */}
            <div className="text-center mb-8 relative z-10">
              <div
                className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4"
                style={{
                  background: 'linear-gradient(135deg, #6E8EF0, #8BA5F5)',
                  boxShadow: '0 0 20px rgba(110, 142, 240, 0.5)',
                }}
              >
                <Users className="w-10 h-10 text-white" strokeWidth={2.5} />
              </div>
              <h1
                className="text-3xl font-extrabold text-white mb-2"
                style={{ fontFamily: 'Nunito, sans-serif' }}
              >
                Свържете вашето дете
              </h1>
              <p className="text-white/70 text-sm" style={{ fontFamily: 'Quicksand, sans-serif' }}>
                Сканирайте QR кода или въведете кода от формуляра
              </p>
            </div>

            {student ? (
              // Confirmation View
              <div className="space-y-6 relative z-10">
                <div
                  className="p-6 rounded-2xl relative overflow-hidden"
                  style={{
                    background: 'rgba(110, 142, 240, 0.15)',
                    border: '2px solid rgba(110, 142, 240, 0.3)',
                  }}
                >
                  <div className="flex items-start gap-4">
                    <div
                      className="w-16 h-16 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{
                        background: 'linear-gradient(135deg, #6E8EF0, #8BA5F5)',
                        boxShadow: '0 0 15px rgba(110, 142, 240, 0.5)',
                      }}
                    >
                      <span
                        className="text-2xl font-extrabold text-white"
                        style={{ fontFamily: 'Nunito, sans-serif' }}
                      >
                        {student?.name.charAt(0)}
                      </span>
                    </div>
                    <div className="flex-1">
                      <h3
                        className="text-xl font-extrabold text-white mb-2"
                        style={{ fontFamily: 'Nunito, sans-serif' }}
                      >
                        {student?.name}
                      </h3>
                      <div
                        className="space-y-1 text-sm text-white/80"
                        style={{ fontFamily: 'Quicksand, sans-serif', fontWeight: 600 }}
                      >
                        <p>
                          <span className="text-white/60">Група:</span> {student?.group}
                        </p>
                        {student?.dateOfBirth && (
                          <p>
                            <span className="text-white/60">Дата на раждане:</span>{' '}
                            {formatDate(student?.dateOfBirth)}
                          </p>
                        )}
                        <p>
                          <span className="text-white/60">Тип обучение:</span> {student?.studyType}
                        </p>
                        <p>
                          <span className="text-white/60">Код:</span> {student?.studentCode}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div
                  className="p-4 rounded-xl"
                  style={{
                    background: 'rgba(255, 216, 50, 0.15)',
                    border: '1px solid rgba(255, 216, 50, 0.3)',
                  }}
                >
                  <p
                    className="text-sm text-white"
                    style={{ fontFamily: 'Quicksand, sans-serif', fontWeight: 600 }}
                  >
                    <span className="font-bold" style={{ color: '#FFE566' }}>
                      Потвърдете:
                    </span>{' '}
                    Искате ли да свържете това дете с вашия профил? След това ще имате достъп до
                    информация за плащания, домашни и събития.
                  </p>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={handleCancel}
                    disabled={linking}
                    className="flex-1 py-3 px-4 rounded-xl font-bold text-white bg-white/10 hover:bg-white/20 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                    style={{ fontFamily: 'Quicksand, sans-serif' }}
                  >
                    <X className="w-4 h-4" />
                    Отказ
                  </button>
                  <button
                    onClick={handleConfirmLink}
                    disabled={linking}
                    className="flex-1 py-3 px-4 rounded-xl font-bold text-white flex items-center justify-center gap-2 disabled:opacity-50 transition-all"
                    style={{
                      fontFamily: 'Quicksand, sans-serif',
                      background: 'linear-gradient(135deg, #6E8EF0, #8BA5F5)',
                      boxShadow: '0 0 20px rgba(110, 142, 240, 0.4)',
                    }}
                  >
                    <CheckCircle className="w-4 h-4" />
                    {linking ? 'Свързване...' : 'Потвърди'}
                  </button>
                </div>
              </div>
            ) : (
              // Scanner/Input View
              <div className="space-y-4 relative z-10">
                <button
                  onClick={() => setShowScanner(true)}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-3 py-4 px-6 rounded-xl font-bold text-white text-lg transition-all disabled:opacity-50"
                  style={{
                    fontFamily: 'Quicksand, sans-serif',
                    background: 'linear-gradient(135deg, #6E8EF0, #8BA5F5)',
                    boxShadow: '0 0 20px rgba(110, 142, 240, 0.4)',
                  }}
                >
                  <div className="w-8 h-8 rounded-full flex items-center justify-center bg-white/20">
                    <QrCode className="w-5 h-5" strokeWidth={2.5} />
                  </div>
                  {loading ? 'Зареждане...' : 'Сканирай QR Код'}
                </button>

                <div className="text-center">
                  <button
                    onClick={() => navigate('/my-children')}
                    className="text-sm text-white/60 hover:text-white underline font-bold"
                    style={{ fontFamily: 'Quicksand, sans-serif' }}
                  >
                    Назад към моите деца
                  </button>
                </div>

                <div
                  className="p-5 rounded-xl"
                  style={{
                    background: 'rgba(110, 142, 240, 0.15)',
                    border: '1px solid rgba(110, 142, 240, 0.3)',
                  }}
                >
                  <p
                    className="text-sm text-white font-bold mb-3"
                    style={{ fontFamily: 'Nunito, sans-serif', color: '#8BA5F5' }}
                  >
                    Как работи?
                  </p>
                  <ol
                    className="space-y-2 text-sm text-white/80"
                    style={{ fontFamily: 'Quicksand, sans-serif', fontWeight: 600 }}
                  >
                    <li className="flex items-start gap-2">
                      <span className="text-[#8BA5F5] font-bold">1.</span>
                      <span>Натиснете "Сканирай QR Код"</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#8BA5F5] font-bold">2.</span>
                      <span>Позволете достъп до камерата</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#8BA5F5] font-bold">3.</span>
                      <span>Насочете камерата към QR кода от формуляра на детето</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#8BA5F5] font-bold">4.</span>
                      <span>Потвърдете свързването</span>
                    </li>
                  </ol>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* QR Scanner Modal */}
        {showScanner && (
          <QRScanner onScan={handleCodeScanned} onClose={() => setShowScanner(false)} />
        )}
      </div>
    </div>
  )
}
