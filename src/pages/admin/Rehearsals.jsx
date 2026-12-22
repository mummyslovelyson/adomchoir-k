import { useState } from 'react'
import { CalendarClock, Plus, Edit, Trash2, Bell, MapPin } from 'lucide-react'
import { getDB, setDB, uid, logAudit, pushSystemNotification } from '../../lib/db'
import { formatDate, formatTime } from '../../lib/utils'
import { useAuthStore, useNotificationStore, hasPermission } from '../../lib/authStore'
import { PageHeader, Tabs } from '../../components/ui/Table'
import { Modal, ConfirmDialog } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const CATEGORIES = ['Regular', 'Sectional', 'Concert Prep', 'Dress Rehearsal', 'Retreat']

export default function AdminRehearsals() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [dbState, setDbState] = useState(() => getDB())
  const [view, setView] = useState('list')
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)

  const canCreate = hasPermission(user?.role, 'rehearsals', 'create')
  const canEdit = hasPermission(user?.role, 'rehearsals', 'edit')
  const canDelete = hasPermission(user?.role, 'rehearsals', 'delete')

  const saveRehearsal = (e) => {
    e.preventDefault()
    const latestDB = getDB()
    const isNew = !editing.id
    const sections = typeof editing.sectionsText === 'string'
      ? editing.sectionsText.split(',').map((s) => s.trim()).filter(Boolean)
      : editing.sections || ['All']
    const songs = typeof editing.songsText === 'string'
      ? editing.songsText.split(',').map((s) => s.trim()).filter(Boolean)
      : editing.songs || []

    const record = {
      id: editing.id || uid('reh'),
      title: editing.title,
      date: editing.date,
      start: editing.start,
      end: editing.end,
      venue: editing.venue,
      category: editing.category,
      sections: sections.length ? sections : ['All'],
      songs,
      materials: editing.materials || '',
      notes: editing.notes || '',
    }

    if (isNew) {
      latestDB.rehearsals = [record, ...(latestDB.rehearsals || [])]
    } else {
      latestDB.rehearsals = (latestDB.rehearsals || []).map((r) => (r.id === record.id ? record : r))
    }
    setDB(latestDB)
    setDbState(latestDB)
    logAudit(user, isNew ? 'REHEARSAL_CREATED' : 'REHEARSAL_UPDATED', record.title, `${record.date} at ${record.venue}`, 'Programme')
    setEditing(null)
    pushToast('Rehearsal saved.', 'success')
  }

  const sendReminder = (r) => {
    pushSystemNotification(
      `Rehearsal Reminder: ${r.title}`,
      `${formatDate(r.date)} (${formatTime(r.start)}) at ${r.venue}. ${r.notes || ''}`,
      'rehearsal',
      r.sections?.includes('All') ? 'All Members' : r.sections?.[0] || 'All Members',
    )
    logAudit(user, 'REHEARSAL_REMINDER_SENT', r.title, `Target: ${(r.sections || ['All']).join(', ')}`, 'Communication')
    pushToast(`Reminder sent for "${r.title}".`, 'success')
  }

  const removeRehearsal = () => {
    if (!deleting) return
    const latestDB = getDB()
    latestDB.rehearsals = (latestDB.rehearsals || []).filter((r) => r.id !== deleting.id)
    setDB(latestDB)
    setDbState(latestDB)
    logAudit(user, 'REHEARSAL_CANCELLED', deleting.title, deleting.date, 'Programme')
    setDeleting(null)
    pushToast('Rehearsal cancelled.', 'success')
  }

  const rehearsals = [...(dbState.rehearsals || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rehearsal Management"
        subtitle="Schedule rehearsals, assign voice sections & repertoire, and dispatch reminders"
        actions={
          canCreate && (
            <button
              onClick={() => setEditing({ title: '', date: '', start: '16:00', end: '18:30', venue: 'Choir Rehearsal Hall, Kumasi', category: 'Regular', sectionsText: 'All', songsText: '', materials: '', notes: '' })}
              className="btn-primary btn-sm"
            >
              <Plus size={15} /> Schedule Rehearsal
            </button>
          )
        }
      />

      <Tabs
        active={view}
        onChange={setView}
        tabs={[
          { id: 'list', label: 'Schedule List' },
          { id: 'calendar', label: 'Choir Calendar View' },
        ]}
      />

      {view === 'list' && (
        <div className="grid gap-4 md:grid-cols-2">
          {rehearsals.map((r) => (
            <div key={r.id} className="card flex flex-col justify-between space-y-3 p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="brand">{r.category}</Badge>
                    <h3 className="mt-2 text-lg font-bold text-ink-900">{r.title}</h3>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => sendReminder(r)} className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-50" title="Send Reminder"><Bell size={15} /></button>
                    {canEdit && (
                      <button
                        onClick={() => setEditing({ ...r, sectionsText: (r.sections || []).join(', '), songsText: (r.songs || []).join(', ') })}
                        className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100"
                        title="Edit"
                      >
                        <Edit size={15} />
                      </button>
                    )}
                    {canDelete && (
                      <button onClick={() => setDeleting(r)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50" title="Cancel"><Trash2 size={15} /></button>
                    )}
                  </div>
                </div>
                <p className="mt-2 flex items-center gap-2 text-sm text-ink-600"><CalendarClock size={14} className="text-brand-600" /> {formatDate(r.date)} &middot; {formatTime(r.start)} to {formatTime(r.end)}</p>
                <p className="mt-1 flex items-center gap-2 text-sm text-ink-600"><MapPin size={14} className="text-brand-600" /> {r.venue}</p>
                <p className="mt-2 text-xs text-ink-500"><strong>Sections:</strong> {(r.sections || ['All']).join(', ')}</p>
                {r.songs?.length > 0 && <p className="mt-1 text-xs text-brand-700"><strong>Songs:</strong> {r.songs.join(', ')}</p>}
                {r.materials && <p className="mt-1 text-xs text-ink-500"><strong>Materials:</strong> {r.materials}</p>}
                {r.notes && <p className="mt-1 text-xs text-ink-500"><strong>Notes:</strong> {r.notes}</p>}
              </div>
            </div>
          ))}
        </div>
      )}

      {view === 'calendar' && (
        <div className="card p-5">
          <h3 className="mb-4 font-bold text-ink-900">Unified Choir Programme Calendar (Rehearsals, Events &amp; Bookings)</h3>
          <div className="space-y-2.5">
            {[
              ...rehearsals.map((r) => ({ id: r.id, date: r.date, title: r.title, type: 'Rehearsal', sub: `${formatTime(r.start)} · ${r.venue}` })),
              ...(dbState.events || []).filter((e) => e.status === 'Published').map((e) => ({ id: e.id, date: e.date, title: e.title, type: 'Event', sub: `${formatTime(e.time)} · ${e.venue}` })),
              ...(dbState.bookings || []).filter((b) => b.status === 'Confirmed').map((b) => ({ id: b.id, date: b.date, title: `${b.type}: ${b.org}`, type: 'Booking', sub: b.venue })),
            ]
              .sort((a, b) => String(a.date).localeCompare(String(b.date)))
              .map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-100 bg-ink-50 px-4 py-3 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="w-28 font-semibold text-brand-700">{formatDate(item.date)}</span>
                    <div>
                      <p className="font-semibold text-ink-900">{item.title}</p>
                      <p className="text-xs text-ink-500">{item.sub}</p>
                    </div>
                  </div>
                  <Badge variant={item.type === 'Event' ? 'gold' : item.type === 'Booking' ? 'info' : 'brand'}>{item.type}</Badge>
                </div>
              ))}
          </div>
        </div>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit Rehearsal' : 'Schedule Rehearsal'} size="lg">
        {editing && (
          <form onSubmit={saveRehearsal} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label">Rehearsal Title</label>
                <input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Date</label>
                <input type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Category</label>
                <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className="input">
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Start Time</label>
                <input type="time" value={editing.start} onChange={(e) => setEditing({ ...editing, start: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">End Time</label>
                <input type="time" value={editing.end} onChange={(e) => setEditing({ ...editing, end: e.target.value })} className="input" required />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Venue</label>
                <input value={editing.venue} onChange={(e) => setEditing({ ...editing, venue: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Assigned Voice Sections (comma separated)</label>
                <input value={editing.sectionsText} onChange={(e) => setEditing({ ...editing, sectionsText: e.target.value })} className="input" placeholder="All, or Tenor, Bass" />
              </div>
              <div>
                <label className="label">Assigned Songs (comma separated)</label>
                <input value={editing.songsText} onChange={(e) => setEditing({ ...editing, songsText: e.target.value })} className="input" placeholder="Hallelujah Chorus, Agyenkwa Hene" />
              </div>
            </div>
            <div>
              <label className="label">Required Materials</label>
              <input value={editing.materials || ''} onChange={(e) => setEditing({ ...editing, materials: e.target.value })} className="input" placeholder="Scores, folder, water..." />
            </div>
            <div>
              <label className="label">Additional Instructions</label>
              <textarea rows={2} value={editing.notes || ''} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} className="input" />
            </div>
            <button type="submit" className="btn-primary w-full">Save Rehearsal</button>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={removeRehearsal}
        title="Cancel Rehearsal"
        message={`Are you sure you want to cancel "${deleting?.title}"?`}
        confirmLabel="Cancel Rehearsal"
      />
    </div>
  )
}
