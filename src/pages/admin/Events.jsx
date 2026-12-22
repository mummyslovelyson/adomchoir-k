import { useState } from 'react'
import { CalendarDays, Plus, Edit, Trash2, Star, Ticket, Users, Bell, Eye, EyeOff, CalendarClock, XCircle, Tag } from 'lucide-react'
import { getDB, setDB, uid, logAudit, pushSystemNotification, useDatabaseStore } from '../../lib/db'
import { formatDate, formatTime, formatMoney } from '../../lib/utils'
import { useAuthStore, useNotificationStore, hasPermission } from '../../lib/authStore'
import { PageHeader, DataTable } from '../../components/ui/Table'
import { Modal, ConfirmDialog } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const TICKET_PRESETS = ['Regular', 'VIP', 'VVIP', 'Early Bird', 'Student', 'Group', 'Complimentary', 'Custom']

export default function AdminEvents() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const dbState = useDatabaseStore(s => s.db)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [attendeesEvent, setAttendeesEvent] = useState(null)
  const [rescheduling, setRescheduling] = useState(null)
  const [catOpen, setCatOpen] = useState(false)
  const [newCategory, setNewCategory] = useState('')

  const canCreate = hasPermission(user?.role, 'events', 'create')
  const canEdit = hasPermission(user?.role, 'events', 'edit')
  const canDelete = hasPermission(user?.role, 'events', 'delete')

  const categories = dbState.eventCategories || [
    'Concert', 'Musical Programme', 'Church Service', 'Anniversary Celebration',
    'Retreat', 'Workshop', 'Fundraising Programme', 'Special Performance',
  ]

  const sendEventReminder = (evt) => {
    pushSystemNotification(
      `Event Reminder: ${evt.title}`,
      `Happening on ${formatDate(evt.date)} at ${formatTime(evt.time)} (${evt.venue}${evt.location ? `, ${evt.location}` : ''}).`,
      'event',
      'All Members',
    )
    logAudit(user, 'EVENT_REMINDER_SENT', evt.title, evt.date, 'Events')
    pushToast(`Reminder sent for ${evt.title}.`, 'success')
  }

  const saveEvent = (e) => {
    e.preventDefault()
    const latestDB = getDB()
    const isNew = !editing.id
    const record = { ...editing, id: editing.id || uid('evt') }
    const previous = latestDB.events?.find(event => event.id === record.id)
    const removedTiers = Array.isArray(record.tickets)
      ? (previous?.tickets || []).filter(t => !record.tickets.some(next => next.id === t.id)).map(t => t.id)
      : []
    if (isNew) latestDB.events = [record, ...(latestDB.events || [])]
    else latestDB.events = (latestDB.events || []).map((ev) => (ev.id === record.id ? record : ev))
    setDB(latestDB, { ticketCategories: removedTiers })
    logAudit(user, isNew ? 'EVENT_CREATED' : 'EVENT_UPDATED', record.title, `Status: ${record.status}`, 'Events')
    setEditing(null)
    pushToast('Event saved.', 'success')
  }

  const quickStatus = (evt, status) => {
    const latestDB = getDB()
    latestDB.events = (latestDB.events || []).map((ev) => (ev.id === evt.id ? { ...ev, status } : ev))
    setDB(latestDB)
    logAudit(user, `EVENT_${status.toUpperCase()}`, evt.title, '', 'Events')
    pushToast(`Event "${evt.title}" marked as ${status}.`, 'success')
  }

  const toggleFeatured = (evt) => {
    const latestDB = getDB()
    latestDB.events = (latestDB.events || []).map((ev) => (ev.id === evt.id ? { ...ev, featured: !ev.featured } : ev))
    setDB(latestDB)
    pushToast(evt.featured ? 'Removed from featured events.' : 'Event featured.', 'success')
  }

  const confirmReschedule = (e) => {
    e.preventDefault()
    if (!rescheduling) return
    const latestDB = getDB()
    latestDB.events = (latestDB.events || []).map((ev) =>
      ev.id === rescheduling.id
        ? { ...ev, date: rescheduling.date, time: rescheduling.time, endTime: rescheduling.endTime, venue: rescheduling.venue, location: rescheduling.location, status: 'Published' }
        : ev,
    )
    setDB(latestDB)
    pushSystemNotification(
      `Event Rescheduled: ${rescheduling.title}`,
      `New schedule: ${formatDate(rescheduling.date)} at ${formatTime(rescheduling.time)} (${rescheduling.venue}).`,
      'event',
      'All Members',
    )
    logAudit(user, 'EVENT_RESCHEDULED', rescheduling.title, `New date: ${rescheduling.date} ${rescheduling.time}`, 'Events')
    setRescheduling(null)
    pushToast('New date saved and members notified.', 'success')
  }

  const handleImageUpload = (field, e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setEditing((prev) => ({ ...prev, [field]: String(reader.result || '') }))
    reader.readAsDataURL(file)
  }

  const addTicketTier = (preset = 'Regular') => {
    setEditing((prev) => ({
      ...prev,
      tickets: [
        ...(prev.tickets || []),
        {
          id: uid('tt'),
          name: preset === 'Custom' ? '' : preset,
          price: preset === 'Complimentary' ? 0 : 100,
          qty: 100,
          sold: 0,
          salesStart: new Date().toISOString().slice(0, 10),
          salesEnd: prev.date || '',
          description: '',
          limit: 5,
          visible: 'Public',
          refundPolicy: 'Non-refundable unless event is cancelled',
        },
      ],
    }))
  }

  const updateTier = (idx, field, val) => {
    setEditing((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t, i) =>
        i === idx ? { ...t, [field]: ['price', 'qty', 'limit'].includes(field) ? Number(val) : val } : t,
      ),
    }))
  }

  const removeTier = (idx) => {
    setEditing((prev) => ({ ...prev, tickets: prev.tickets.filter((_, i) => i !== idx) }))
  }

  const addCategory = (e) => {
    e.preventDefault()
    const clean = newCategory.trim()
    if (!clean) return
    const latestDB = getDB()
    const current = latestDB.eventCategories || categories
    if (!current.includes(clean)) {
      latestDB.eventCategories = [...current, clean]
      setDB(latestDB)
    }
    setNewCategory('')
    pushToast(`Category "${clean}" added.`, 'success')
  }

  const removeCategory = (cat) => {
    const latestDB = getDB()
    latestDB.eventCategories = (latestDB.eventCategories || categories).filter((c) => c !== cat)
    setDB(latestDB, { eventCategories: [cat] })
  }

  const removeEvent = () => {
    if (!deleting) return
    const latestDB = getDB()
    latestDB.events = (latestDB.events || []).filter((e) => e.id !== deleting.id)
    setDB(latestDB, { events: [deleting.id] })
    logAudit(user, 'EVENT_DELETED', deleting.title, '', 'Events')
    setDeleting(null)
    pushToast('Event deleted.', 'success')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Events"
        subtitle="Set dates, share a programme and choose which tickets to offer."
        actions={
          <>
            {canEdit && (
              <button onClick={() => setCatOpen(true)} className="btn-secondary btn-sm">
                <Tag size={15} /> Event Categories
              </button>
            )}
            {canCreate && (
              <button
                onClick={() =>
                  setEditing({
                    title: '', category: categories[0] || 'Concert', description: '', date: '', time: '18:00', endTime: '21:00',
                    venue: '', location: 'Kumasi, Ghana', programme: '', guests: '', organizers: 'Adom Choir Events',
                    contact: 'events@adomchoir.org', registrationDeadline: '', poster: 'concert', posterImage: '', coverImage: '',
                    ticketingEnabled: true, status: 'Draft', featured: false,
                    tickets: [{ id: uid('tt'), name: 'Regular', price: 50, qty: 100, sold: 0, salesStart: '', salesEnd: '', description: '', limit: 5, visible: 'Public', refundPolicy: 'Non-refundable unless cancelled' }],
                  })
                }
                className="btn-primary btn-sm"
              >
                <Plus size={15} /> Create Event
              </button>
            )}
          </>
        }
      />

      <DataTable
        columns={[
          {
            key: 'title', label: 'Event', sortable: true,
            render: (e) => (
              <div>
                <p className="flex items-center gap-1.5 font-semibold text-ink-900">
                  {e.title} {e.featured && <Star size={13} className="fill-accent-400 text-accent-500" />}
                </p>
                <p className="text-xs text-ink-400">{e.venue}{e.location ? ` · ${e.location}` : ''}</p>
              </div>
            ),
          },
          { key: 'category', label: 'Category' },
          { key: 'date', label: 'Schedule', sortable: true, render: (e) => `${formatDate(e.date)} · ${formatTime(e.time)}` },
          {
            key: 'tickets', label: 'Ticketing',
            render: (e) => {
              if (e.ticketingEnabled === false) return <span className="text-xs text-ink-400">Open Entry</span>
              const sold = (e.tickets || []).reduce((s, t) => s + (t.sold || 0), 0)
              const qty = (e.tickets || []).reduce((s, t) => s + (t.qty || 0), 0)
              return <span className="text-xs font-medium">{sold} / {qty} sold</span>
            },
          },
          { key: 'status', label: 'Status', render: (e) => <Badge status={e.status} /> },
        ]}
        data={dbState.events || []}
        actions={(e) => (
          <div className="inline-flex items-center gap-1">
            <button onClick={() => setAttendeesEvent(e)} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="See who has registered"><Users size={15} /></button>
            <button onClick={() => sendEventReminder(e)} className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-50" title="Send Event Reminder"><Bell size={15} /></button>
            {canEdit && (
              <>
                <button onClick={() => toggleFeatured(e)} className="rounded-lg p-1.5 text-accent-700 hover:bg-accent-50" title="Show or hide in featured events"><Star size={15} /></button>
                <button
                  onClick={() => quickStatus(e, e.status === 'Published' ? 'Draft' : 'Published')}
                  className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100"
                  title={e.status === 'Published' ? 'Unpublish' : 'Publish'}
                >
                  {e.status === 'Published' ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
                <button onClick={() => setRescheduling({ ...e })} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="Reschedule"><CalendarClock size={15} /></button>
                {e.status !== 'Cancelled' && (
                  <button onClick={() => quickStatus(e, 'Cancelled')} className="rounded-lg p-1.5 text-accent-700 hover:bg-accent-50" title="Cancel Event"><XCircle size={15} /></button>
                )}
                <button onClick={() => setEditing({ ...e, tickets: [...(e.tickets || [])] })} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="Edit"><Edit size={15} /></button>
              </>
            )}
            {canDelete && <button onClick={() => setDeleting(e)} className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-50" title="Delete"><Trash2 size={15} /></button>}
          </div>
        )}
      />

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit event and tickets' : 'Create Event'} size="xl">
        {editing && (
          <form onSubmit={saveEvent} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label">Event Title</label>
                <input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Event Category</label>
                <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className="input">
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Status</label>
                <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })} className="input">
                  <option value="Draft">Draft (Unpublished)</option>
                  <option value="Published">Published</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="label">Event Date</label>
                <input type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} className="input" required />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">Start Time</label>
                  <input type="time" value={editing.time} onChange={(e) => setEditing({ ...editing, time: e.target.value })} className="input" required />
                </div>
                <div>
                  <label className="label">End Time</label>
                  <input type="time" value={editing.endTime || ''} onChange={(e) => setEditing({ ...editing, endTime: e.target.value })} className="input" />
                </div>
              </div>
              <div>
                <label className="label">Venue</label>
                <input value={editing.venue} onChange={(e) => setEditing({ ...editing, venue: e.target.value })} className="input" placeholder="Hall or church name" required />
              </div>
              <div>
                <label className="label">Town or city</label>
                <input value={editing.location || ''} onChange={(e) => setEditing({ ...editing, location: e.target.value })} className="input" placeholder="e.g. Kumasi, Ashanti Region" />
              </div>
              <div>
                <label className="label">Organizers</label>
                <input value={editing.organizers || ''} onChange={(e) => setEditing({ ...editing, organizers: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Contact Details</label>
                <input value={editing.contact || ''} onChange={(e) => setEditing({ ...editing, contact: e.target.value })} className="input" placeholder="Email or phone" />
              </div>
              <div>
                <label className="label">Guest Performers</label>
                <input value={editing.guests || ''} onChange={(e) => setEditing({ ...editing, guests: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Registration Deadline</label>
                <input type="date" value={editing.registrationDeadline || ''} onChange={(e) => setEditing({ ...editing, registrationDeadline: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Event poster</label>
                <input type="file" accept="image/*" onChange={(e) => handleImageUpload('posterImage', e)} className="input py-1.5 text-xs" />
              </div>
              <div>
                <label className="label">Cover photo</label>
                <input type="file" accept="image/*" onChange={(e) => handleImageUpload('coverImage', e)} className="input py-1.5 text-xs" />
              </div>
            </div>

            <div>
              <label className="label">Event Description</label>
              <textarea rows={2} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="input" required />
            </div>

            <div>
              <label className="label">Event Programme</label>
              <textarea rows={2} value={editing.programme || ''} onChange={(e) => setEditing({ ...editing, programme: e.target.value })} className="input" placeholder="Enter each part of the programme on a new line." />
            </div>

            <div className="flex flex-wrap gap-6 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={editing.ticketingEnabled !== false} onChange={(e) => setEditing({ ...editing, ticketingEnabled: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
                Let people register or buy tickets online
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(editing.featured)} onChange={(e) => setEditing({ ...editing, featured: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
                Feature this event
              </label>
            </div>

            {editing.ticketingEnabled !== false && (
              <div className="space-y-3 rounded-xl border border-ink-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 text-sm font-bold"><Ticket size={15} className="text-brand-600" /> Ticket Categories</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {TICKET_PRESETS.map((preset) => (
                      <button key={preset} type="button" onClick={() => addTicketTier(preset)} className="btn-secondary btn-sm">
                        + {preset}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-3">
                  {(editing.tickets || []).map((t, idx) => (
                    <div key={t.id || idx} className="space-y-2 rounded-xl bg-ink-50 p-3">
                      <div className="grid gap-2 sm:grid-cols-5">
                        <input value={t.name} onChange={(e) => updateTier(idx, 'name', e.target.value)} className="input py-1.5 text-xs sm:col-span-2" placeholder="Ticket name" required />
                        <input type="number" min={0} value={t.price} onChange={(e) => updateTier(idx, 'price', e.target.value)} className="input py-1.5 text-xs" placeholder="Price (GHS)" required />
                        <input type="number" min={1} value={t.qty} onChange={(e) => updateTier(idx, 'qty', e.target.value)} className="input py-1.5 text-xs" placeholder="Tickets available" required />
                        <input type="number" min={1} value={t.limit || 5} onChange={(e) => updateTier(idx, 'limit', e.target.value)} className="input py-1.5 text-xs" placeholder="Purchase limit" />
                      </div>
                      <div className="grid gap-2 sm:grid-cols-4">
                        <input type="date" value={t.salesStart || ''} onChange={(e) => updateTier(idx, 'salesStart', e.target.value)} className="input py-1.5 text-xs" title="Sales start date" />
                        <input type="date" value={t.salesEnd || ''} onChange={(e) => updateTier(idx, 'salesEnd', e.target.value)} className="input py-1.5 text-xs" title="Sales end date" />
                        <select value={t.visible || 'Public'} onChange={(e) => updateTier(idx, 'visible', e.target.value)} className="input py-1.5 text-xs">
                          <option value="Public">Public</option>
                          <option value="Members Only">Members Only</option>
                          <option value="Hidden">Hidden</option>
                        </select>
                        <button type="button" onClick={() => removeTier(idx)} className="btn-ghost btn-sm text-brand-600">Remove ticket type</button>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input value={t.description || ''} onChange={(e) => updateTier(idx, 'description', e.target.value)} className="input py-1.5 text-xs" placeholder="What’s included with this ticket?" />
                        <input value={t.refundPolicy || ''} onChange={(e) => updateTier(idx, 'refundPolicy', e.target.value)} className="input py-1.5 text-xs" placeholder="Refund policy" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button type="submit" className="btn-primary w-full"><CalendarDays size={15} /> Save Event</button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(rescheduling)} onClose={() => setRescheduling(null)} title={rescheduling ? `Reschedule: ${rescheduling.title}` : ''} size="sm">
        {rescheduling && (
          <form onSubmit={confirmReschedule} className="space-y-4">
            <div>
              <label className="label">New Date</label>
              <input type="date" value={rescheduling.date} onChange={(e) => setRescheduling({ ...rescheduling, date: e.target.value })} className="input" required />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Start Time</label>
                <input type="time" value={rescheduling.time} onChange={(e) => setRescheduling({ ...rescheduling, time: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">End Time</label>
                <input type="time" value={rescheduling.endTime || ''} onChange={(e) => setRescheduling({ ...rescheduling, endTime: e.target.value })} className="input" />
              </div>
            </div>
            <div>
              <label className="label">Venue</label>
              <input value={rescheduling.venue} onChange={(e) => setRescheduling({ ...rescheduling, venue: e.target.value })} className="input" required />
            </div>
            <div>
              <label className="label">Location</label>
              <input value={rescheduling.location || ''} onChange={(e) => setRescheduling({ ...rescheduling, location: e.target.value })} className="input" />
            </div>
            <button type="submit" className="btn-primary w-full">Save new date and notify members</button>
          </form>
        )}
      </Modal>

      <Modal open={catOpen} onClose={() => setCatOpen(false)} title="Event categories" size="sm">
        <div className="space-y-4">
          <form onSubmit={addCategory} className="flex gap-2">
            <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className="input flex-1 text-sm" placeholder="New category name" required />
            <button type="submit" className="btn-primary btn-sm">Add</button>
          </form>
          <div className="space-y-1.5">
            {categories.map((cat) => (
              <div key={cat} className="flex items-center justify-between rounded-lg bg-ink-50 px-3 py-2 text-sm">
                <span>{cat}</span>
                <button onClick={() => removeCategory(cat)} className="text-xs text-brand-600 hover:underline">Remove</button>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      <Modal open={Boolean(attendeesEvent)} onClose={() => setAttendeesEvent(null)} title={attendeesEvent ? `Registrations: ${attendeesEvent.title}` : ''} size="lg">
        {attendeesEvent && (
          <div className="space-y-3">
            {(dbState.tickets || []).filter((t) => t.event === attendeesEvent.title || t.eventId === attendeesEvent.id).length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-500">No one has registered yet.</p>
            ) : (
              (dbState.tickets || [])
                .filter((t) => t.event === attendeesEvent.title || t.eventId === attendeesEvent.id)
                .map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-xl bg-ink-50 px-4 py-2.5 text-sm">
                    <div>
                      <p className="font-semibold text-ink-900">{t.holder}</p>
                      <p className="text-xs text-ink-500">{t.number} &middot; {t.category} &middot; {formatMoney(t.price || 0)}</p>
                    </div>
                    <Badge status={t.status} />
                  </div>
                ))
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={removeEvent} title="Delete Event" message={`Delete "${deleting?.title}"?`} confirmLabel="Delete" />
    </div>
  )
}
