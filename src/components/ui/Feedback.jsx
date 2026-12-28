import { useEffect, useState } from 'react'
import { Maximize2, Minimize2, X, CheckCircle2, AlertCircle, Info } from 'lucide-react'

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    if (open) {
      document.addEventListener('keydown', onKey)
      document.body.style.overflow = 'hidden'
    }
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  return <DialogPanel {...{ onClose, title, children, footer, size }} />
}

function DialogPanel({ onClose, title, children, footer, size }) {
  const [expanded, setExpanded] = useState(false)
  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }

  return (
    <div className="dialog-frame fixed inset-0 z-50 flex items-center justify-center p-4" data-size={size} data-expanded={expanded}>
      <div className="absolute inset-0 bg-ink-950/50 animate-fade-in-slow" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} className={`dialog-panel relative flex max-h-full min-w-0 w-full flex-col overflow-y-auto overscroll-contain ${widths[size]} rounded-xl bg-white shadow-card-hover animate-fade-in`}>
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-ink-200 px-5 py-4">
          <h3 className="text-lg font-semibold text-ink-900">{title}</h3>
          {size !== 'sm' && (
            <button type="button" className="dialog-resize ml-auto hidden shrink-0 rounded-lg p-2 text-ink-500 hover:bg-ink-100"
              onClick={() => setExpanded(value => !value)}
              aria-label={expanded ? 'Restore window' : 'Expand window'}
              title={expanded ? 'Restore window' : 'Expand window'}>
              {expanded ? <Minimize2 size={18}/> : <Maximize2 size={18}/>}
            </button>
          )}
          <button type="button" onClick={onClose} className="shrink-0 rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="dialog-content min-h-[4rem] overflow-y-auto px-4 py-3 sm:px-5 sm:py-4">{children}</div>
        {footer && <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-ink-200 px-5 py-4">{footer}</div>}
      </div>
    </div>
  )
}

export function ConfirmDialog({ open, onClose, onConfirm, title = 'Are you sure?', message, confirmLabel = 'Confirm', danger = true }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className={danger ? 'btn-danger' : 'btn-primary'} onClick={onConfirm}>{confirmLabel}</button>
        </>
      }
    >
      <p className="text-sm text-ink-600">{message}</p>
    </Modal>
  )
}

export function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-ink-200 bg-white px-6 py-14 text-center">
      {Icon && (
        <div className="mb-4 rounded-full bg-ink-100 p-3 text-ink-400">
          <Icon size={28} />
        </div>
      )}
      <h3 className="text-base font-semibold text-ink-800">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-ink-500">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Skeleton({ className = 'h-4 w-full' }) {
  return <div className={`skeleton ${className}`} />
}

export function ToastStack({ toasts, dismiss }) {
  const icons = { success: CheckCircle2, error: AlertCircle, info: Info }
  const styles = {
    success: 'border-accent-200 bg-accent-50 text-accent-900',
    error: 'border-brand-200 bg-brand-50 text-brand-900',
    info: 'border-ink-200 bg-ink-50 text-ink-900',
  }
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex flex-col gap-2">
      {toasts.map((t) => {
        const Icon = icons[t.type] || Info
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm font-medium shadow-card ${styles[t.type] || styles.info} animate-fade-in`}
          >
            <Icon size={17} className="shrink-0" />
            <span>{t.message}</span>
            <button onClick={() => dismiss(t.id)} className="ml-2 opacity-50 hover:opacity-100" aria-label="Dismiss">
              <X size={14} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
