import { lazy, Suspense } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import ErrorBoundary from '@/components/ErrorBoundary'
import UpdateModal from '@/components/UpdateModal'

// Eager load critical components (first paint - no spinner)
import Layout from '@/components/Layout'
import { ProtectedRoute, FeatureProtectedRoute } from '@/components/ProtectedRoute'

// Eager load authentication pages (critical path - avoid spinner on first visit)
import LandingPage from '@/pages/LandingPage'
import ParentLoginPage from '@/pages/ParentLoginPage'
import TeacherLoginPage from '@/pages/TeacherLoginPage'

// Lazy load less critical auth pages
const AdminLoginPage = lazy(() => import('@/pages/AdminLoginPage'))
const ParentRegisterPage = lazy(() => import('@/pages/ParentRegisterPage'))
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage'))
const LinkStudentPage = lazy(() => import('@/pages/LinkStudentPage'))

// Lazy load all page components for code splitting
const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const BentoDashboardPage = lazy(() => import('@/pages/BentoDashboardPage'))
// ParentDashboardPage removed - parents use separate portal at /parent
const StudentsPage = lazy(() => import('@/pages/StudentsPage'))
const GroupsPage = lazy(() => import('@/pages/GroupsPage'))
const PaymentsPage = lazy(() => import('@/pages/PaymentsPage'))
const EventsPage = lazy(() => import('@/pages/EventsPage'))
const DiscountsPage = lazy(() => import('@/pages/DiscountsPage'))
const ReportsPage = lazy(() => import('@/pages/ReportsPage'))
const ParentsPage = lazy(() => import('@/pages/ParentsPage'))
const InventoryPage = lazy(() => import('@/pages/InventoryPage'))
const ExpensesPage = lazy(() => import('@/pages/ExpensesPage'))
const LabelsManagementPage = lazy(() => import('@/pages/LabelsManagementPage'))
const AttendancePage = lazy(() => import('@/pages/AttendancePage'))
const ErrorDashboardPage = lazy(() => import('@/pages/ErrorDashboardPage'))
// Legacy parent pages - no longer used, redirected to /parent
// const MyChildrenPage = lazy(() => import('@/pages/MyChildrenPage'))
// const MyChildDetailPage = lazy(() => import('@/pages/MyChildDetailPage'))
const HomeworkPage = lazy(() => import('@/pages/HomeworkPage'))
const AdministrativeSettingsPage = lazy(() => import('@/pages/AdministrativeSettingsPage'))
const ArchivePage = lazy(() => import('@/pages/ArchivePage'))
const NotificationTestPage = lazy(() => import('@/pages/NotificationTestPage'))
const SeedDataPage = lazy(() => import('@/pages/SeedDataPage'))
const GameCenterPage = lazy(() => import('@/pages/GameCenterPage'))

// Parent Portal - Separate mobile-first layout
const ParentLayout = lazy(() => import('@/components/parent/ParentLayout'))
const ParentHomePage = lazy(() => import('@/pages/parent/ParentHomePage'))
const ParentVideoPage = lazy(() => import('@/pages/parent/ParentVideoPage'))
const ParentErrorBoundary = lazy(() => import('@/components/parent/ParentErrorBoundary'))
const OfflineIndicator = lazy(() => import('@/components/parent/OfflineIndicator'))

// Role-aware 404 redirect
const NotFoundRedirect = lazy(() => import('@/components/NotFoundRedirect'))

// Skeleton loaders for better UX
import {
  LandingPageSkeleton,
  ParentHomeSkeleton,
  DashboardSkeleton,
} from '@/components/ui/Skeleton'

// Generic page loader (spinner) - for simple lazy loads
const PageLoader = () => (
  <div className="min-h-[400px] flex items-center justify-center">
    <div className="text-center">
      <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
      <p className="text-sm text-gray-600">Зареждане...</p>
    </div>
  </div>
)

// Dark theme loader for parent portal pages
const ParentPageLoader = () => (
  <div className="min-h-[400px] flex items-center justify-center bg-[#1A254F]">
    <div className="text-center">
      <div className="w-12 h-12 border-4 border-[#FDD649] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
      <p className="text-sm text-white/70">Зареждане...</p>
    </div>
  </div>
)

export default function App() {
  const { user, loading, isParent } = useAuth()

  // Show skeleton while checking auth - matches landing page structure
  if (loading) {
    return <LandingPageSkeleton />
  }

  return (
    <ErrorBoundary>
      <Router>
        <Suspense fallback={<LandingPageSkeleton />}>
          <Routes>
            {/* Public routes - Authentication */}
            <Route
              path="/"
              element={
                !user ? (
                  <LandingPage />
                ) : (
                  <Navigate to={isParent ? '/parent' : '/dashboard'} replace />
                )
              }
            />
            <Route
              path="/login/parent"
              element={!user ? <ParentLoginPage /> : <Navigate to="/parent" replace />}
            />
            <Route
              path="/login/teacher"
              element={!user ? <TeacherLoginPage /> : <Navigate to="/dashboard" replace />}
            />
            <Route
              path="/sys"
              element={
                !user ? (
                  <Suspense fallback={<PageLoader />}>
                    <AdminLoginPage />
                  </Suspense>
                ) : (
                  <Navigate to="/dashboard" replace />
                )
              }
            />
            <Route
              path="/register/parent"
              element={
                !user ? (
                  <Suspense fallback={<PageLoader />}>
                    <ParentRegisterPage />
                  </Suspense>
                ) : (
                  <Navigate to="/parent" replace />
                )
              }
            />
            <Route
              path="/forgot-password"
              element={
                !user ? (
                  <Suspense fallback={<PageLoader />}>
                    <ForgotPasswordPage />
                  </Suspense>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/reset-password"
              element={
                !user ? (
                  <Suspense fallback={<PageLoader />}>
                    <ResetPasswordPage />
                  </Suspense>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />

            {/* Legacy login route - redirect to new landing page */}
            <Route path="/login" element={<Navigate to="/" replace />} />

            {/* Link Student - Protected for parents only */}
            <Route
              path="/link-student"
              element={
                <ProtectedRoute allowedRoles={['parent']}>
                  <Suspense fallback={<PageLoader />}>
                    <LinkStudentPage />
                  </Suspense>
                </ProtectedRoute>
              }
            />

            {/* Protected routes - Main App with Layout */}
            <Route element={user ? <Layout /> : <Navigate to="/" replace />}>
              {/* Dashboard Homepage - with Calendar */}
              <Route
                path="/dashboard"
                element={
                  <FeatureProtectedRoute feature="dashboard">
                    <Suspense fallback={<DashboardSkeleton />}>
                      <DashboardPage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />

              {/* Bento Dashboard (alternative style) */}
              <Route
                path="/bento"
                element={
                  <FeatureProtectedRoute feature="dashboard">
                    <Suspense fallback={<DashboardSkeleton />}>
                      <BentoDashboardPage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />

              {/* Main App Pages - Root Level URLs */}
              <Route
                path="/students"
                element={
                  <FeatureProtectedRoute feature="students">
                    <Suspense fallback={<PageLoader />}>
                      <StudentsPage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />
              <Route
                path="/groups"
                element={
                  <FeatureProtectedRoute feature="groups">
                    <Suspense fallback={<PageLoader />}>
                      <GroupsPage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />
              <Route
                path="/homework"
                element={
                  <FeatureProtectedRoute feature="homework">
                    <Suspense fallback={<PageLoader />}>
                      <HomeworkPage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />
              <Route
                path="/payments"
                element={
                  <FeatureProtectedRoute feature="payments">
                    <Suspense fallback={<PageLoader />}>
                      <PaymentsPage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />
              <Route
                path="/expenses"
                element={
                  <FeatureProtectedRoute feature="expenses">
                    <Suspense fallback={<PageLoader />}>
                      <ExpensesPage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />
              <Route
                path="/events"
                element={
                  <FeatureProtectedRoute feature="events">
                    <Suspense fallback={<PageLoader />}>
                      <EventsPage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />
              <Route
                path="/game-center"
                element={
                  <FeatureProtectedRoute feature="game-center">
                    <Suspense fallback={<PageLoader />}>
                      <GameCenterPage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />
              <Route
                path="/attendance"
                element={
                  <FeatureProtectedRoute feature="attendance">
                    <Suspense fallback={<PageLoader />}>
                      <AttendancePage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />
              <Route
                path="/parents"
                element={
                  <FeatureProtectedRoute feature="parents">
                    <Suspense fallback={<PageLoader />}>
                      <ParentsPage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />
              <Route
                path="/inventory"
                element={
                  <FeatureProtectedRoute feature="inventory">
                    <Suspense fallback={<PageLoader />}>
                      <InventoryPage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />
              <Route
                path="/discounts"
                element={
                  <FeatureProtectedRoute feature="discounts">
                    <Suspense fallback={<PageLoader />}>
                      <DiscountsPage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />
              <Route
                path="/reports"
                element={
                  <FeatureProtectedRoute feature="reports">
                    <Suspense fallback={<PageLoader />}>
                      <ReportsPage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />
              <Route
                path="/labels"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <Suspense fallback={<PageLoader />}>
                      <LabelsManagementPage />
                    </Suspense>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/administrative-settings"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <Suspense fallback={<PageLoader />}>
                      <AdministrativeSettingsPage />
                    </Suspense>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/errors"
                element={
                  <FeatureProtectedRoute feature="errors">
                    <Suspense fallback={<PageLoader />}>
                      <ErrorDashboardPage />
                    </Suspense>
                  </FeatureProtectedRoute>
                }
              />
              <Route
                path="/archive"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <Suspense fallback={<PageLoader />}>
                      <ArchivePage />
                    </Suspense>
                  </ProtectedRoute>
                }
              />
              {/* Development/Testing route for notifications */}
              <Route
                path="/test-notifications"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <Suspense fallback={<PageLoader />}>
                      <NotificationTestPage />
                    </Suspense>
                  </ProtectedRoute>
                }
              />
              {/* Seed Data Generator - Admin only (can delete ALL data) */}
              <Route
                path="/seed-data"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <Suspense fallback={<PageLoader />}>
                      <SeedDataPage />
                    </Suspense>
                  </ProtectedRoute>
                }
              />
            </Route>

            {/* Parent Portal - Separate mobile-first PWA experience */}
            {/* TODO: Remove 'admin' from allowedRoles before production */}
            <Route
              element={
                <ProtectedRoute allowedRoles={['parent', 'admin']}>
                  <Suspense fallback={<ParentHomeSkeleton />}>
                    <ParentErrorBoundary>
                      <OfflineIndicator />
                      <ParentLayout />
                    </ParentErrorBoundary>
                  </Suspense>
                </ProtectedRoute>
              }
            >
              <Route path="/parent" element={<ParentHomePage />} />
              <Route path="/parent/videos" element={<ParentVideoPage />} />
              {/* Future parent pages: /parent/history, /parent/chat, /parent/profile */}
            </Route>

            {/* Legacy parent routes - redirect to new portal */}
            <Route path="/my-children" element={<Navigate to="/parent" replace />} />
            <Route path="/my-children/:id" element={<Navigate to="/parent" replace />} />

            {/* 404 - Role-aware redirect */}
            <Route path="*" element={<NotFoundRedirect />} />
          </Routes>
        </Suspense>

        {/* Update notification modal - shows when new version available */}
        <UpdateModal />
      </Router>
    </ErrorBoundary>
  )
}
