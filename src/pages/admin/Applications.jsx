import { useState, useMemo } from 'react'
import { CheckCircle2, XCircle, CalendarClock, Eye } from 'lucide-react'
import { getDB, setDB, getUsers, saveUsers, uid, logAudit, pushSystemNotification } from '../../lib/db'
import { formatDate } from '../../lib/utils'
import { useAuthStore, useNotificationStore, hasPermission } from '../../lib/authStore'
import { PageHeader, SearchInput, SelectFilter, DataTable } from '../../components/ui/Table'
import { Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const APP_STATUSES = [
  'Submitted', 'Pending Review', 'Awaiting Audition', 'Awaiting Additional Information', 'Approved', 'Rejected',
]

export default function AdminApplications() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [dbState, setDbState] = useState(() => getDB())
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selected, setSelected] = useState(null)
  const [assignedVoice, setAssignedVoice] = useState('Soprano')
  const [auditionDate, setAuditionDate] = useState('')
  const [notes, setNotes] = useState('')

  const canApprove = hasPermission(user?.role, 'applications', 'approve')
  const voiceOptions = (dbState.cms?.voiceSections || []).map((v) => v.name)
  const voices = voiceOptions.length ? voiceOptions : ['Soprano', 'Alto', 'Tenor', 'Bass']

  const filtered = useMemo(() => {
    return (dbState.applications || []).filter((a) => {
      if (statusFilter && a.status !== statusFilter) return false
      if (search && !a.name.toLowerCase().includes(search.toLowerCase()) && !a.email.toLowerCase().includes(search.toLowerCase())) {
        return false
      }
      return true
    })
  }, [dbState.applications, search, statusFilter])

  const openReview = (app) => {
    setSelected(app)
    setAssignedVoice(app.voice === 'Undecided' ? 'Soprano' : app.voice || 'Soprano')
    setAuditionDate(app.auditionDate || '')
    setNotes(app.notes || '')
  }

  const updateApplication = (app, nextStatus) => {
    const latestDB = getDB()
    latestDB.applications = (latestDB.applications || []).map((a) =>
      a.id === app.id ? { ...a, status: nextStatus, voice: assignedVoice, auditionDate, notes } : a,
    )

    if (nextStatus === 'Approved') {
      const memberNo = `ADM-${new Date().getFullYear()}-${String((latestDB.members?.length || 0) + 1).padStart(3, '0')}`
      const memberId = uid('mem')
      latestDB.members = [
        {
          id: memberId,
          memberNo,
          name: app.name,
          email: app.email,
          phone: app.phone,
          voice: assignedVoice,
          gender: app.gender || 'Not specified',
          dob: app.dob || '',
          address: app.address || '',
          emergencyContact: app.emergencyContact || '',
          instruments: app.instruments || 'None',
          joined: new Date().toISOString().slice(0, 10),
          status: 'Active',
        },
        ...(latestDB.members || []),
      ]

      const users = getUsers()
      const uIdx = users.findIndex((u) => u.email.toLowerCase() === app.email.toLowerCase())
      if (uIdx >= 0) {
        users[uIdx] = { ...users[uIdx], status: 'active', voice: assignedVoice, memberId, memberNo }
      } else {
        users.push({
          id: uid('usr'),
          memberId,
          memberNo,
          name: app.name,
          email: app.email.toLowerCase(),
          phone: app.phone,
          role: 'member',
          status: 'active',
          voice: assignedVoice,
          mustChangePassword: true,
        })
      }
      saveUsers(users)
      pushSystemNotification('Welcome to Adom Choir!', `${app.name} was approved into the ${assignedVoice} section (${memberNo}).`, 'membership', 'All Members')
    }

    setDB(latestDB)
    setDbState(latestDB)
    logAudit(user, `APPLICATION_${nextStatus.toUpperCase().replace(/\s+/g, '_')}`, app.name, `Voice: ${assignedVoice}`, 'Membership')
    setSelected(null)
    pushToast(`Application for ${app.name} marked as ${nextStatus}.`, 'success')
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Membership Applications" subtitle="Review registrations, schedule auditions and approve new choir members" />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search applicant name or email..." />
        </div>
        <SelectFilter value={statusFilter} onChange={setStatusFilter} options={APP_STATUSES} placeholder="All Statuses" />
      </div>

      <DataTable
        columns={[
          { key: 'name', label: 'Applicant', sortable: true, render: (a) => <div><p className="font-semibold text-ink-900">{a.name}</p><p className="text-xs text-ink-400">{a.email}</p></div> },
          { key: 'voice', label: 'Preferred Voice' },
          { key: 'experience', label: 'Musical Background', render: (a) => <span className="line-clamp-1 max-w-xs text-xs">{a.experience}</span> },
          { key: 'submitted', label: 'Submitted', sortable: true, render: (a) => formatDate(a.submitted) },
          { key: 'status', label: 'Status', render: (a) => <Badge status={a.status} /> },
        ]}
        data={filtered}
        actions={(a) => (
          <button onClick={() => openReview(a)} className="btn-secondary btn-sm">
            <Eye size={14} /> Review
          </button>
        )}
      />

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? `Review Application: ${selected.name}` : ''} size="lg">
        {selected && (
          <div className="space-y-4">
            <div className="grid gap-3 rounded-xl bg-ink-50 p-4 text-xs sm:grid-cols-2">
              <p><strong>Email:</strong> {selected.email}</p>
              <p><strong>Phone:</strong> {selected.phone}</p>
              <p><strong>Preferred Voice:</strong> {selected.voice}</p>
              <p><strong>Instruments:</strong> {selected.instruments || 'None'}</p>
              <p><strong>Address:</strong> {selected.address || 'Not recorded'}</p>
              <p><strong>Submitted:</strong> {formatDate(selected.submitted)}</p>
              <p className="sm:col-span-2"><strong>Experience:</strong> {selected.experience}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Assign Voice Section</label>
                <select value={assignedVoice} onChange={(e) => setAssignedVoice(e.target.value)} className="input">
                  {voices.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Audition Date (Optional)</label>
                <input type="date" value={auditionDate} onChange={(e) => setAuditionDate(e.target.value)} className="input" />
              </div>
            </div>

            <div>
              <label className="label">Review / Audition Notes</label>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="input" placeholder="Notes on vocal range, audition feedback, or missing info..." />
            </div>

            {canApprove && selected.status !== 'Approved' && (
              <div className="flex flex-wrap gap-2 border-t border-ink-100 pt-4">
                <button onClick={() => updateApplication(selected, 'Awaiting Audition')} className="btn-secondary btn-sm">
                  <CalendarClock size={14} /> Invite for Audition
                </button>
                <button onClick={() => updateApplication(selected, 'Awaiting Additional Information')} className="btn-secondary btn-sm">
                  Request Info
                </button>
                <button onClick={() => updateApplication(selected, 'Rejected')} className="btn-danger btn-sm">
                  <XCircle size={14} /> Reject
                </button>
                <button onClick={() => updateApplication(selected, 'Approved')} className="btn-primary btn-sm ml-auto">
                  <CheckCircle2 size={14} /> Approve &amp; Activate Member
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
