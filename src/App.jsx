import PaymentReturn from './pages/public/PaymentReturn'
import { useEffect } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { hydrateAppFromApi, useDatabaseStore } from './lib/db'
import { useAuthStore, useNotificationStore } from './lib/authStore'
import { ToastStack } from './components/ui/Feedback'
import PublicLayout from './layouts/PublicLayout'
import PublicRoute from './routes/PublicRoute'
import ProtectedRoute from './routes/ProtectedRoute'
import MemberLayout from './layouts/MemberLayout'
import AdminLayout from './layouts/AdminLayout'
import { WORKSPACE_ROUTE_KEYS, getWorkspacePathByKey } from './lib/workspaces'

import Home from './pages/public/Home'
import About from './pages/public/About'
import Leadership from './pages/public/Leadership'
import VoiceSections from './pages/public/VoiceSections'
import Music from './pages/public/Music'
import Videos from './pages/public/Videos'
import Gallery from './pages/public/Gallery'
import News from './pages/public/News'
import NewsArticle from './pages/public/NewsArticle'
import Events from './pages/public/Events'
import EventDetail from './pages/public/EventDetail'
import Merchandise from './pages/public/Merchandise'
import Bookings from './pages/public/Bookings'
import Donate from './pages/public/Donate'
import PayForm from './pages/public/PayForm'
import Auditions from './pages/public/Auditions'
import Contact from './pages/public/Contact'
import Legal from './pages/public/Legal'
import NotFound from './pages/public/NotFound'

import Login from './pages/auth/Login'
import AdminLogin from './pages/auth/AdminLogin'
import Register from './pages/auth/Register'
import ForgotPassword from './pages/auth/ForgotPassword'

import MemberDashboard from './pages/member/Dashboard'
import MemberProfile from './pages/member/Profile'
import MemberAttendance from './pages/member/Attendance'
import MemberRehearsals from './pages/member/Rehearsals'
import MemberPayments from './pages/member/Payments'
import MemberMusic from './pages/member/Music'
import MemberEvents from './pages/member/Events'
import MemberNotifications from './pages/member/Notifications'

import AdminDashboard from './pages/admin/Dashboard'
import AdminMembers from './pages/admin/Members'
import AdminApplications from './pages/admin/Applications'
import AdminAuditions from './pages/admin/Auditions'
import AdminLeadership from './pages/admin/Leadership'
import AdminRehearsals from './pages/admin/Rehearsals'
import AdminAttendance from './pages/admin/Attendance'
import AdminMusic from './pages/admin/Music'
import AdminEvents from './pages/admin/Events'
import AdminTicketing from './pages/admin/Ticketing'
import AdminFinance from './pages/admin/Finance'
import AdminPaymentForms from './pages/admin/PaymentForms'
import AdminExpenses from './pages/admin/Expenses'
import AdminDonations from './pages/admin/Donations'
import AdminMerchandise from './pages/admin/Merchandise'
import AdminOrders from './pages/admin/Orders'
import AdminBookings from './pages/admin/Bookings'
import AdminAnnouncements from './pages/admin/Announcements'
import AdminMessages from './pages/admin/Messages'
import AdminMedia from './pages/admin/Media'
import AdminReports from './pages/admin/Reports'
import AdminUsers from './pages/admin/Users'
import AdminRoles from './pages/admin/Roles'
import AdminCms from './pages/admin/Cms'
import AdminSettings from './pages/admin/Settings'
import AdminAuditLogs from './pages/admin/AuditLogs'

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
]

export default function App() {
  const hydrated = useDatabaseStore((s) => s.hydrated)
  useEffect(() => {
    hydrateAppFromApi((u) => {
      if (u) {
        useAuthStore.setState({ user: u })
      }
    })
  }, [])
  const toasts = useNotificationStore((s) => s.toasts)
  const dismiss = useNotificationStore((s) => s.dismiss)

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes key={hydrated ? 'hydrated' : 'init'}>
          <Route element={<PublicLayout />}>
            <Route path="payment/return" element={<PaymentReturn />} />
            <Route index element={<PublicRoute><Home /></PublicRoute>} />
            <Route path="about" element={<PublicRoute><About /></PublicRoute>} />
            <Route path="leadership" element={<PublicRoute><Leadership /></PublicRoute>} />
            <Route path="voice-sections" element={<PublicRoute><VoiceSections /></PublicRoute>} />
            <Route path="music" element={<PublicRoute><Music /></PublicRoute>} />
            <Route path="videos" element={<PublicRoute><Videos /></PublicRoute>} />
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
            <Route path="terms" element={<PublicRoute><Legal type="terms" /></PublicRoute>} />
            <Route path="privacy" element={<PublicRoute><Legal type="privacy" /></PublicRoute>} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
          </Route>

          <Route path="/admin/login" element={<AdminLogin />} />

          <Route path="/member" element={<ProtectedRoute roles={['member', 'admin']}><MemberLayout /></ProtectedRoute>}>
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
      </BrowserRouter>
      <ToastStack toasts={toasts} dismiss={dismiss} />
    </QueryClientProvider>
  )
}
