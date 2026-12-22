import { useState } from 'react'
import { Megaphone, Plus, Edit, Trash2, Pin, FileText, Printer, Download } from 'lucide-react'
import { getDB, setDB, uid, logAudit, useDatabaseStore } from '../../lib/db'
import { api, getApiError } from '../../lib/api'
import { formatDate, openPrintableReport, exportToCSV } from '../../lib/utils'
import { useAuthStore, useNotificationStore, hasPermission } from '../../lib/authStore'
import { PageHeader, DataTable, Tabs } from '../../components/ui/Table'
import { Modal, ConfirmDialog } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

export default function AdminAnnouncements() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [dbState, setDbState] = useState(() => getDB())
  const [tab, setTab] = useState('announcements')
  const [editing, setEditing] = useState(null)
  const [editingMtg, setEditingMtg] = useState(null)
  const [deleting, setDeleting] = useState(null)

  const canCreate = hasPermission(user?.role, 'announcements', 'create')
  const canEdit = hasPermission(user?.role, 'announcements', 'edit')
  const canDelete = hasPermission(user?.role, 'announcements', 'delete')

  const [saving, setSaving] = useState(false)
  const original = dbState.announcements?.find(a => a.id === editing?.id)
  const willBroadcast = editing?.status === 'Published' &&
    (original?.status !== 'Published' || original.audience !== editing.audience)
  const saveAnnouncement = async (e) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      const payload = {
        title: editing.title.trim(), content: editing.body.trim(), audience: editing.audience,
        status: editing.status, priority: editing.pinned ? 'High' : 'Normal',
      }
      const response = editing.id
        ? await api.patch('/announcements/' + editing.id, payload)
        : await api.post('/announcements', payload)
      const saved = response.data.data
      const record = { ...editing, id: saved.id, title: saved.title, body: saved.content,
        date: (saved.published_at || saved.created_at).slice(0, 10) }
      const latest = getDB()
      const db = { ...latest, announcements: [record, ...latest.announcements.filter(a => a.id !== record.id)] }
      useDatabaseStore.setState({ db })
      setDbState(db)
      setEditing(null)
      if (saved.delivery) {
        const { email, sms, unavailable } = saved.delivery
        pushToast(`Published to ${record.audience}. Queued ${email} email(s) and ${sms} text(s).`, 'success')
        if (unavailable.length) {
          pushToast('Delivery unavailable. Configure ' + unavailable.join(' and ').toUpperCase() + ' on the server.', 'error')
        }
      } else {
        pushToast('Announcement saved.', 'success')
      }
    } catch (err) {
      pushToast(getApiError(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  const saveMeeting = (e) => {
    e.preventDefault()
    const latestDB = getDB()
    const isNew = !editingMtg.id
    const record = { ...editingMtg, id: editingMtg.id || uid('mtg') }
    if (isNew) latestDB.meetings = [record, ...(latestDB.meetings || [])]
    else latestDB.meetings = (latestDB.meetings || []).map((m) => (m.id === record.id ? record : m))
    setDB(latestDB)
    setDbState(latestDB)
    logAudit(user, isNew ? 'MEETING_MINUTES_RECORDED' : 'MEETING_MINUTES_UPDATED', record.title, record.date, 'Governance')
    setEditingMtg(null)
    pushToast('Meeting minutes saved.', 'success')
  }

  const printMinutes = (m) => {
    openPrintableReport(
      `${m.title} | Official Minutes`,
      `<p><strong>Type:</strong> ${m.type} &middot; <strong>Date:</strong> ${formatDate(m.date)} &middot; <strong>Venue:</strong> ${m.venue}</p>
       <p><strong>Attendees:</strong> ${m.attendees}</p>
       <pre style="white-space:pre-wrap;font-family:inherit;margin-top:16px;line-height:1.7">${m.minutes}</pre>`,
    )
  }

  const removeItem = async () => {
    if (!deleting) return
    const latestDB = getDB()
    if (deleting.kind === 'meeting') {
      latestDB.meetings = (latestDB.meetings || []).filter((m) => m.id !== deleting.item.id)
    } else {
      try {
        await api.delete('/announcements/' + deleting.item.id)
      } catch (err) {
        pushToast(getApiError(err), 'error')
        return
      }
      latestDB.announcements = (latestDB.announcements || []).filter((a) => a.id !== deleting.item.id)
    }
    setDB(latestDB)
    setDbState(latestDB)
    setDeleting(null)
    pushToast('Record deleted.', 'success')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements, Minutes &amp; Secretariat"
        subtitle="Broadcast choir notices, record executive/general meeting minutes and manage subscribers"
        actions={
          canCreate && (
            <>
              <button
                onClick={() => setEditingMtg({ title: '', type: 'Executive', date: new Date().toISOString().slice(0, 10), venue: 'Choir Rehearsal Hall', attendees: '', minutes: '', status: 'Draft' })}
                className="btn-secondary btn-sm"
              >
                <FileText size={15} /> Record Minutes
              </button>
              <button
                onClick={() => setEditing({ title: '', body: '', audience: 'All Members', pinned: false, status: 'Published' })}
                className="btn-primary btn-sm"
              >
                <Plus size={15} /> New Announcement
              </button>
            </>
          )
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'announcements', label: `Announcements (${(dbState.announcements || []).length})` },
          { id: 'minutes', label: `Meeting Minutes (${(dbState.meetings || []).length})` },
          { id: 'newsletter', label: `Newsletter Subscribers (${(dbState.newsletter || []).length})` },
        ]}
      />

      {tab === 'announcements' && (
        <DataTable
          columns={[
            {
              key: 'title', label: 'Announcement', sortable: true,
              render: (a) => (
                <div>
                  <p className="flex items-center gap-1.5 font-semibold text-ink-900">
                    {a.pinned && <Pin size={13} className="text-brand-600" />} {a.title}
                  </p>
                  <p className="mt-0.5 line-clamp-1 max-w-md text-xs text-ink-500">{a.body}</p>
                </div>
              ),
            },
            { key: 'audience', label: 'Target Audience' },
            { key: 'date', label: 'Date', sortable: true, render: (a) => formatDate(a.date) },
            { key: 'status', label: 'Status', render: (a) => <Badge status={a.status} /> },
          ]}
          data={dbState.announcements || []}
          actions={(a) => (
            <div className="inline-flex gap-1">
              {canEdit && <button onClick={() => setEditing({ ...a })} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100"><Edit size={15} /></button>}
              {canDelete && <button onClick={() => setDeleting({ kind: 'announcement', item: a })} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>}
            </div>
          )}
        />
      )}

      {tab === 'minutes' && (
        <div className="space-y-3">
          {(dbState.meetings || []).map((m) => (
            <div key={m.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="brand">{m.type}</Badge>
                    <Badge status={m.status} />
                  </div>
                  <h3 className="mt-2 font-bold text-ink-900">{m.title}</h3>
                  <p className="text-xs text-ink-500">{formatDate(m.date)} &middot; {m.venue} &middot; Attendees: {m.attendees}</p>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => printMinutes(m)} className="btn-secondary btn-sm"><Printer size={13} /> Print</button>
                  {canEdit && <button onClick={() => setEditingMtg({ ...m })} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100"><Edit size={15} /></button>}
                  {canDelete && <button onClick={() => setDeleting({ kind: 'meeting', item: m })} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>}
                </div>
              </div>
              <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-ink-50 p-3 font-sans text-xs leading-relaxed text-ink-700">{m.minutes}</pre>
            </div>
          ))}
        </div>
      )}

      {tab === 'newsletter' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button onClick={() => exportToCSV('adom-newsletter-subscribers.csv', dbState.newsletter || [])} className="btn-secondary btn-sm">
              <Download size={14} /> Export Subscribers CSV
            </button>
          </div>
          <DataTable
            columns={[
              { key: 'email', label: 'Subscriber Email', sortable: true },
              { key: 'date', label: 'Subscribed Date', sortable: true, render: (s) => formatDate(s.date) },
            ]}
            data={dbState.newsletter || []}
            emptyMessage="No newsletter subscribers recorded yet."
          />
        </div>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit Announcement' : 'Create Announcement'}>
        {editing && (
          <form onSubmit={saveAnnouncement} className="space-y-4">
            <div>
              <label className="label">Title</label>
              <input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="input" required />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Target Audience</label>
                <select value={editing.audience} onChange={(e) => setEditing({ ...editing, audience: e.target.value })} className="input">
                  <option value="All Members">All Members</option>
                  <option value="Soprano">Soprano Section</option>
                  <option value="Alto">Alto Section</option>
                  <option value="Tenor">Tenor Section</option>
                  <option value="Bass">Bass Section</option>
                </select>
              </div>
              <div>
                <label className="label">Status</label>
                <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })} className="input">
                  <option value="Published">Published</option>
                  <option value="Draft">Draft</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label">Message</label>
              <textarea rows={4} value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} className="input" required />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={Boolean(editing.pinned)} onChange={(e) => setEditing({ ...editing, pinned: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
              Pin this announcement to the top
            </label>
            {willBroadcast && (
              <p className="rounded-lg bg-accent-50 p-3 text-sm text-ink-800">
                Publishing sends this notice in the portal and queues email and SMS for active members
                in {editing.audience}. Long texts may use multiple SMS credits.
              </p>
            )}
            <button type="submit" disabled={saving} className="btn-primary w-full"><Megaphone size={15} /> {saving ? 'Saving...' : willBroadcast ? 'Publish and Send' : 'Save Announcement'}</button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(editingMtg)} onClose={() => setEditingMtg(null)} title={editingMtg?.id ? 'Edit Meeting Minutes' : 'Record Meeting Minutes'} size="lg">
        {editingMtg && (
          <form onSubmit={saveMeeting} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label">Meeting Title</label>
                <input value={editingMtg.title} onChange={(e) => setEditingMtg({ ...editingMtg, title: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Meeting Type</label>
                <select value={editingMtg.type} onChange={(e) => setEditingMtg({ ...editingMtg, type: e.target.value })} className="input">
                  <option value="Executive">Executive Meeting</option>
                  <option value="General">General Choir Meeting</option>
                  <option value="Committee">Committee Meeting</option>
                </select>
              </div>
              <div>
                <label className="label">Date</label>
                <input type="date" value={editingMtg.date} onChange={(e) => setEditingMtg({ ...editingMtg, date: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Venue</label>
                <input value={editingMtg.venue} onChange={(e) => setEditingMtg({ ...editingMtg, venue: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Status</label>
                <select value={editingMtg.status} onChange={(e) => setEditingMtg({ ...editingMtg, status: e.target.value })} className="input">
                  <option value="Draft">Draft</option>
                  <option value="Approved">Approved</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="label">Attendees</label>
                <input value={editingMtg.attendees} onChange={(e) => setEditingMtg({ ...editingMtg, attendees: e.target.value })} className="input" />
              </div>
            </div>
            <div>
              <label className="label">Meeting Minutes &amp; Resolutions</label>
              <textarea rows={5} value={editingMtg.minutes} onChange={(e) => setEditingMtg({ ...editingMtg, minutes: e.target.value })} className="input" required />
            </div>
            <button type="submit" className="btn-primary w-full">Save Minutes</button>
          </form>
        )}
      </Modal>

      <ConfirmDialog open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={removeItem} title="Delete Record" message={`Delete "${deleting?.item?.title}"?`} confirmLabel="Delete" />
    </div>
  )
}
