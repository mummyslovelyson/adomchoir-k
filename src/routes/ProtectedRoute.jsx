import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../lib/authStore'
import { useDatabaseStore } from '../lib/db'
import { getWorkspaceBase, getWorkspacePathByKey } from '../lib/workspaces'

export default function ProtectedRoute({ children, roles, admin, workspace }) {
  const user = useAuthStore((s) => s.user)
  const hydrated = useDatabaseStore((s) => s.hydrated)
  const error = useDatabaseStore(s => s.error)
  const location = useLocation()

  // Only gate the initial anonymous page load while the refresh-cookie session
  // is being restored. Once a user is known (fresh sign-in), render immediately.
  // the workspace shows its own loading state while data streams in.
  if (!hydrated && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-600 border-t-transparent" />
      </div>
    )
  }

  if (!user && error) {
    return (
      <main className="mx-auto max-w-lg space-y-4 px-5 py-20" role="alert">
        <h1 className="text-2xl font-bold">Could not open your dashboard</h1>
        <p>{error}</p>
        <button className="btn-primary" onClick={() => window.location.reload()}>Retry</button>
      </main>
    )
  }

  if (!user) return <Navigate to={admin ? '/admin/login' : '/login'} replace />
  if (user.status === 'suspended') {
    useAuthStore.getState().logout()
    return <Navigate to={admin ? '/admin/login' : '/login'} replace />
  }

  if (admin && user.role === 'member') return <Navigate to="/member" replace />
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={user.role === 'member' ? '/member' : getWorkspaceBase(user.role)} replace />
  }
  // Keep each role inside its own URL namespace (/admin, /treasurer, ...).
  if (workspace) {
    const expectedBase = getWorkspacePathByKey(workspace)
    const actualBase = getWorkspaceBase(user.role)
    if (expectedBase !== actualBase) {
      // Preserve the page the user asked for (e.g. /admin/finance -> /treasurer/finance).
      const subPath = location.pathname.slice(expectedBase.length)
      return <Navigate to={`${actualBase}${subPath}`} replace />
    }
  }
  return children
}
