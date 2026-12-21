/**
 * Full-workspace loading state used while the authenticated database
 * bootstrap is still streaming in. Rendered inside the shell so the sidebar
 * and header appear immediately after sign-in instead of blocking the form.
 */
export default function WorkspaceSkeleton({ title = 'Loading your workspace' }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="card overflow-hidden p-5 sm:p-6">
        <div className="animate-pulse space-y-3">
          <div className="h-3 w-32 rounded bg-ink-100" />
          <div className="h-6 w-64 max-w-full rounded bg-ink-100" />
          <div className="h-3 w-full max-w-xl rounded bg-ink-100" />
        </div>
        <p className="mt-4 flex items-center gap-2 text-xs font-medium text-ink-500">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
          {title}&hellip;
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card animate-pulse p-5">
            <div className="h-3 w-24 rounded bg-ink-100" />
            <div className="mt-3 h-6 w-16 rounded bg-ink-100" />
            <div className="mt-2 h-3 w-32 rounded bg-ink-100" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="card animate-pulse space-y-3 p-5">
            <div className="h-4 w-40 rounded bg-ink-100" />
            <div className="h-20 rounded-lg bg-ink-50" />
            <div className="h-20 rounded-lg bg-ink-50" />
            <div className="h-20 rounded-lg bg-ink-50" />
          </div>
        ))}
      </div>
    </div>
  )
}
