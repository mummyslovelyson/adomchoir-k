import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { hydrateAppFromApi, useDatabaseStore } from './lib/db'
import { useAuthStore, useNotificationStore } from './lib/authStore'
import { ToastStack } from './components/ui/Feedback'
import PublicLayout from './layouts/PublicLayout'
import PublicRoute from './routes/PublicRoute'
import ProtectedRoute from './routes/ProtectedRoute'
const MemberLayout = lazy(() => import('./layouts/MemberLayout'))
const AdminLayout = lazy(() => import('./layouts/AdminLayout'))
import { WORKSPACE_ROUTE_KEYS, getWorkspacePathByKey } from './lib/workspaces'

import Home from './pages/public/Home'
const About = lazy(() => import('./pages/public/About'))
const Leadership = lazy(() => import('./pages/public/Leadership'))
const VoiceSections = lazy(() => import('./pages/public/VoiceSections'))
const Music = lazy(() => import('./pages/public/Music'))
const Videos = lazy(() => import('./pages/public/Videos'))
const Live = lazy(() => import('./components/streaming/Live'))
const Gallery = lazy(() => import('./pages/public/Gallery'))
const News = lazy(() => import('./pages/public/News'))
const NewsArticle = lazy(() => import('./pages/public/NewsArticle'))
const Events = lazy(() => import('./pages/public/Events'))
const EventDetail = lazy(() => import('./pages/public/EventDetail'))
const Merchandise = lazy(() => import('./pages/public/Merchandise'))
const Bookings = lazy(() => import('./pages/public/Bookings'))
const Donate = lazy(() => import('./pages/public/Donate'))
const PayForm = lazy(() => import('./pages/public/PayForm'))
const Auditions = lazy(() => import('./pages/public/Auditions'))
const Contact = lazy(() => import('./pages/public/Contact'))
const Legal = lazy(() => import('./pages/public/Legal'))
const NotFound = lazy(() => import('./pages/public/NotFound'))

const PaymentReturn = lazy(() => import('./pages/public/PaymentReturn'))
const Login = lazy(() => import('./pages/auth/Login'))
const AdminLogin = lazy(() => import('./pages/auth/AdminLogin'))
const Register = lazy(() => import('./pages/auth/Register'))
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'))

const MemberDashboard = lazy(() => import('./pages/member/Dashboard'))
const MemberProfile = lazy(() => import('./pages/member/Profile'))
const MemberAttendance = lazy(() => import('./pages/member/Attendance'))
const MemberRehearsals = lazy(() => import('./pages/member/Rehearsals'))
const MemberPayments = lazy(() => import('./pages/member/Payments'))
const MemberMusic = lazy(() => import('./pages/member/Music'))
const MemberEvents = lazy(() => import('./pages/member/Events'))
const MemberNotifications = lazy(() => import('./pages/member/Notifications'))

const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'))
const AdminMembers = lazy(() => import('./pages/admin/Members'))
const AdminApplications = lazy(() => import('./pages/admin/Applications'))
const AdminAuditions = lazy(() => import('./pages/admin/Auditions'))
const AdminLeadership = lazy(() => import('./pages/admin/Leadership'))
const AdminRehearsals = lazy(() => import('./pages/admin/Rehearsals'))
const AdminAttendance = lazy(() => import('./pages/admin/Attendance'))
const AdminMusic = lazy(() => import('./pages/admin/Music'))
const AdminEvents = lazy(() => import('./pages/admin/Events'))
const AdminTicketing = lazy(() => import('./pages/admin/Ticketing'))
const AdminFinance = lazy(() => import('./pages/admin/Finance'))
const AdminPaymentForms = lazy(() => import('./pages/admin/PaymentForms'))
const AdminExpenses = lazy(() => import('./pages/admin/Expenses'))
const AdminDonations = lazy(() => import('./pages/admin/Donations'))
const AdminMerchandise = lazy(() => import('./pages/admin/Merchandise'))
const AdminOrders = lazy(() => import('./pages/admin/Orders'))
const AdminBookings = lazy(() => import('./pages/admin/Bookings'))
const AdminAnnouncements = lazy(() => import('./pages/admin/Announcements'))
const AdminMessages = lazy(() => import('./pages/admin/Messages'))
const AdminMedia = lazy(() => import('./pages/admin/Media'))
const AdminReports = lazy(() => import('./pages/admin/Reports'))
const AdminUsers = lazy(() => import('./pages/admin/Users'))
const AdminRoles = lazy(() => import('./pages/admin/Roles'))
const AdminCms = lazy(() => import('./pages/admin/Cms'))
const AdminSettings = lazy(() => import('./pages/admin/Settings'))
const AdminAuditLogs = lazy(() => import('./pages/admin/AuditLogs'))
const AdminMonitoring = lazy(() => import('./pages/admin/Monitoring'))

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
})

// Shared child routes for every executive workspace. The parent path decides the
// URL namespace (/admin, /president, /treasurer, ...) while the pages and layout
// are reused, so each role keeps its own address in the browser.
const adminWorkspaceRoutes = [
  <Route key="overview" index element={<AdminDashboard />} />,
  <Route key="members" path="members" element={<AdminMembers />} />,
  <Route key="applications" path="applications" element={<AdminApplications />} />,
  <Route key="auditions" path="auditions" element={<AdminAuditions />} />,
  <Route key="leadership" path="leadership" element={<AdminLeadership />} />,
  <Route key="rehearsals" path="rehearsals" element={<AdminRehearsals />} />,
  <Route key="attendance" path="attendance" element={<AdminAttendance />} />,
  <Route key="music" path="music" element={<AdminMusic />} />,
  <Route key="events" path="events" element={<AdminEvents />} />,
  <Route key="ticketing" path="ticketing" element={<AdminTicketing />} />,
  <Route key="finance" path="finance" element={<AdminFinance />} />,
  <Route key="payment-forms" path="payment-forms" element={<AdminPaymentForms />} />,
  <Route key="expenses" path="expenses" element={<AdminExpenses />} />,
  <Route key="donations" path="donations" element={<AdminDonations />} />,
  <Route key="merchandise" path="merchandise" element={<AdminMerchandise />} />,
  <Route key="orders" path="orders" element={<AdminOrders />} />,
  <Route key="bookings" path="bookings" element={<AdminBookings />} />,
  <Route key="announcements" path="announcements" element={<AdminAnnouncements />} />,
  <Route key="messages" path="messages" element={<AdminMessages />} />,
  <Route key="media" path="media" element={<AdminMedia />} />,
  <Route key="reports" path="reports" element={<AdminReports />} />,
  <Route key="users" path="users" element={<AdminUsers />} />,
  <Route key="roles" path="roles" element={<AdminRoles />} />,
  <Route key="cms" path="cms" element={<AdminCms />} />,
  <Route key="settings" path="settings" element={<AdminSettings />} />,
  <Route key="audit-logs" path="audit-logs" element={<AdminAuditLogs />} />,
  <Route key="monitoring" path="monitoring" element={<AdminMonitoring />} />,
  <Route key="live" path="live" element={<Live studio />} />,
  <Route key="live-detail" path="live/:id" element={<Live studio />} />,
]

function InitialReveal({ hydrated }) {
  useEffect(() => {
    const loader = document.getElementById('choir-loader')
    if (!loader || !hydrated) return
    const delay = Math.max(0, 650 - performance.now())
    const timer = setTimeout(() => {
      loader.classList.add('ready')
      setTimeout(() => loader.remove(), 350)
    }, delay)
    return () => clearTimeout(timer)
  }, [hydrated])
  return null
}

export default function App() {
  const hydrated = useDatabaseStore((s) => s.hydrated)
  useEffect(() => {
    const load = () => hydrateAppFromApi(user => {
      if (user) useAuthStore.setState({ user })
    })
    const reconnect = () => {
      const state = useDatabaseStore.getState()
      if (state.error && !state.loading && !state.maintenance) load()
    }
    load()
    window.addEventListener('online', reconnect)
    return () => window.removeEventListener('online', reconnect)
  }, [])
  const toasts = useNotificationStore((s) => s.toasts)
  const dismiss = useNotificationStore((s) => s.dismiss)

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<div role="status" className="p-8 text-center">Loading…</div>}>
        <InitialReveal hydrated={hydrated} />
        <Routes key={hydrated ? 'hydrated' : 'init'}>
          <Route element={<PublicLayout />}>
            <Route path="payment/return" element={<PaymentReturn />} />
            <Route index element={<PublicRoute><Home /></PublicRoute>} />
            <Route path="about" element={<PublicRoute><About /></PublicRoute>} />
            <Route path="leadership" element={<PublicRoute><Leadership /></PublicRoute>} />
            <Route path="voice-sections" element={<PublicRoute><VoiceSections /></PublicRoute>} />
            <Route path="music" element={<PublicRoute><Music /></PublicRoute>} />
            <Route path="videos" element={<PublicRoute><Videos /></PublicRoute>} />
            <Route path="live" element={<PublicRoute><Live /></PublicRoute>} />
            <Route path="live/:id" element={<PublicRoute><Live /></PublicRoute>} />
            <Route path="gallery" element={<PublicRoute><Gallery /></PublicRoute>} />
            <Route path="news" element={<PublicRoute><News /></PublicRoute>} />
            <Route path="news/:id" element={<PublicRoute><NewsArticle /></PublicRoute>} />
            <Route path="events" element={<PublicRoute><Events /></PublicRoute>} />
            <Route path="events/:id" element={<PublicRoute><EventDetail /></PublicRoute>} />
            <Route path="merchandise" element={<PublicRoute><Merchandise /></PublicRoute>} />
            <Route path="bookings" element={<PublicRoute><Bookings /></PublicRoute>} />
            <Route path="donate" element={<PublicRoute><Donate /></PublicRoute>} />
            <Route path="pay" element={<PublicRoute><PayForm /></PublicRoute>} />
            <Route path="auditions" element={<PublicRoute><Auditions /></PublicRoute>} />
            <Route path="contact" element={<PublicRoute><Contact /></PublicRoute>} />
            <Route path="security" element={<PublicRoute><Legal type="security" /></PublicRoute>} />
            <Route path="terms" element={<PublicRoute><Legal type="terms" /></PublicRoute>} />
            <Route path="privacy" element={<PublicRoute><Legal type="privacy" /></PublicRoute>} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
          </Route>

          <Route path="/admin/login" element={<AdminLogin />} />

          <Route path="/member" element={<ProtectedRoute roles={['member', 'admin', 'superadmin']}><MemberLayout /></ProtectedRoute>}>
            <Route index element={<MemberDashboard />} />
            <Route path="profile" element={<MemberProfile />} />
            <Route path="attendance" element={<MemberAttendance />} />
            <Route path="rehearsals" element={<MemberRehearsals />} />
            <Route path="payments" element={<MemberPayments />} />
            <Route path="music" element={<MemberMusic />} />
            <Route path="events" element={<MemberEvents />} />
            <Route path="notifications" element={<MemberNotifications />} />
          </Route>

          {WORKSPACE_ROUTE_KEYS.map((workspaceKey) => (
            <Route
              key={workspaceKey}
              path={getWorkspacePathByKey(workspaceKey).slice(1)}
              element={
                <ProtectedRoute admin workspace={workspaceKey}>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              {adminWorkspaceRoutes}
            </Route>
          ))}

          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
      <ToastStack toasts={toasts} dismiss={dismiss} />
    </QueryClientProvider>
  )
}
