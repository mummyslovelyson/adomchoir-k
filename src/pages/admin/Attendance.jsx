import { useState } from 'react'
import { QrCode, CheckSquare, Edit, AlertTriangle, CheckCircle2, XCircle, Download } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { getDB, setDB, uid, logAudit } from '../../lib/db'
import { formatDate, exportToCSV } from '../../lib/utils'
import { useAuthStore, useNotificationStore, hasPermission } from '../../lib/authStore'
import { PageHeader, Tabs, DataTable, SearchInput } from '../../components/ui/Table'
import { Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const ATT_STATUSES = ['Present', 'Late', 'Excused', 'Absent']

export default function AdminAttendance() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [dbState, setDbState] = useState(() => getDB())
  const [tab, setTab] = useState('mark')
  const [selectedRehearsalId, setSelectedRehearsalId] = useState(dbState.rehearsals?.[0]?.id || '')
  const [memberSearch, setMemberSearch] = useState('')
  const [qrInput, setQrInput] = useState('')
  const [correcting, setCorrecting] = useState(null)
  const [correctionReason, setCorrectionReason] = useState('')

  const canCreate = hasPermission(user?.role, 'attendance', 'create')
  const canEdit = hasPermission(user?.role, 'attendance', 'edit')

  const rehearsals = dbState.rehearsals || []
  const activeRehearsal = rehearsals.find((r) => r.id === selectedRehearsalId) || rehearsals[0]
  const activeMembers = (dbState.members || []).filter(
    (m) => m.status === 'Active' && (!memberSearch || m.name.toLowerCase().includes(memberSearch.toLowerCase())),
  )

  const recordStatus = (member, status) => {
    if (!activeRehearsal) return
    const latestDB = getDB()
    const existing = (latestDB.attendance || []).find(
      (a) => a.rehearsal === activeRehearsal.title && a.member === member.name,
    )
    if (existing) {
      pushToast(`${member.name} already marked (${existing.status}) for this rehearsal. Use Corrections to update.`, 'info')
      return
    }
    const entry = {
      id: uid('att'),
      rehearsal: activeRehearsal.title,
      rehearsalId: activeRehearsal.id,
      member: member.name,
      voice: member.voice,
      date: activeRehearsal.date,
      status,
      markedBy: user?.name || 'Officer',
      markedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
    }
    latestDB.attendance = [entry, ...(latestDB.attendance || [])]
    setDB(latestDB)
    setDbState(latestDB)
    pushToast(`Marked ${member.name} as ${status}.`, 'success')
  }

  const bulkMarkPresent = () => {
    if (!activeRehearsal) return
    const latestDB = getDB()
    let added = 0
    activeMembers.forEach((m) => {
      const exists = (latestDB.attendance || []).some(
        (a) => a.rehearsal === activeRehearsal.title && a.member === m.name,
      )
      if (!exists) {
        latestDB.attendance.unshift({
          id: uid('att'),
          rehearsal: activeRehearsal.title,
          rehearsalId: activeRehearsal.id,
          member: m.name,
          voice: m.voice,
          date: activeRehearsal.date,
          status: 'Present',
          markedBy: user?.name || 'Officer',
          markedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
        })
        added += 1
      }
    })
    setDB(latestDB)
    setDbState(latestDB)
    logAudit(user, 'BULK_ATTENDANCE_MARKED', activeRehearsal.title, `Marked ${added} members Present`, 'Attendance')
    pushToast(`Marked ${added} unmarked members as Present.`, 'success')
  }

  const handleQrScan = (e) => {
    e.preventDefault()
    const raw = qrInput.trim()
    if (!raw) return
    const member = (dbState.members || []).find(
      (m) =>
        raw.includes(m.memberNo) ||
        raw.toLowerCase().includes(m.name.toLowerCase()) ||
        m.memberNo?.toLowerCase() === raw.toLowerCase(),
    )
    if (!member) {
      pushToast('No member matched that QR code or ID.', 'error')
      return
    }
    recordStatus(member, 'Present')
    setQrInput('')
  }

  const saveCorrection = (e) => {
    e.preventDefault()
    if (!correcting) return
    const latestDB = getDB()
    latestDB.attendance = (latestDB.attendance || []).map((a) =>
      a.id === correcting.id ? { ...a, status: correcting.status, reason: correctionReason || a.reason } : a,
    )
    setDB(latestDB)
    setDbState(latestDB)
    logAudit(user, 'ATTENDANCE_CORRECTED', `${correcting.member} (${correcting.rehearsal})`, `New status: ${correcting.status}. Reason: ${correctionReason}`, 'Attendance')
    setCorrecting(null)
    setCorrectionReason('')
    pushToast('Attendance corrected and audited.', 'success')
  }

  const voiceChart = ['Soprano', 'Alto', 'Tenor', 'Bass'].map((v) => {
    const list = (dbState.attendance || []).filter((a) => a.voice === v)
    const present = list.filter((a) => a.status === 'Present' || a.status === 'Late').length
    return { name: v, rate: list.length ? Math.round((present / list.length) * 100) : 0 }
  })

  const repeatedAbsences = (dbState.members || []).filter(
    (m) => (dbState.attendance || []).filter((a) => a.member === m.name && a.status === 'Absent').length >= 1,
  )
  const excuses = dbState.attendanceCorrections || []

  const decideExcuse = (exc, nextStatus) => {
    const latestDB = getDB()
    latestDB.attendanceCorrections = (latestDB.attendanceCorrections || []).map((c) =>
      c.id === exc.id ? { ...c, status: nextStatus } : c,
    )
    if (nextStatus === 'Approved') {
      const attIdx = (latestDB.attendance || []).findIndex(
        (a) => a.rehearsal === exc.rehearsal && a.member === exc.member,
      )
      if (attIdx >= 0) {
        latestDB.attendance[attIdx] = { ...latestDB.attendance[attIdx], status: 'Excused', reason: exc.reason }
      } else {
        const reh = (latestDB.rehearsals || []).find((r) => r.title === exc.rehearsal)
        latestDB.attendance.unshift({
          id: uid('att'),
          rehearsal: exc.rehearsal,
          rehearsalId: reh?.id,
          member: exc.member,
          voice: (latestDB.members || []).find((m) => m.name === exc.member)?.voice || '',
          date: reh?.date || exc.date,
          status: 'Excused',
          reason: exc.reason,
          markedBy: user?.name || 'Officer',
          markedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
        })
      }
    }
    setDB(latestDB)
    setDbState(latestDB)
    logAudit(user, `EXCUSE_${nextStatus.toUpperCase()}`, `${exc.member} (${exc.rehearsal})`, exc.reason, 'Attendance')
    pushToast(`Absence explanation ${nextStatus.toLowerCase()}.`, 'success')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Management"
        subtitle="Mark rehearsal attendance, approve absence excuses and track section trends"
        actions={
          <button onClick={() => exportToCSV('adom-attendance-report.csv', dbState.attendance || [])} className="btn-secondary btn-sm">
            <Download size={15} /> Export Report
          </button>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'mark', label: 'Mark Attendance' },
          { id: 'logs', label: 'Attendance Records & Corrections' },
          { id: 'excuses', label: `Absence Explanations (${excuses.filter((e) => e.status === 'Pending Review').length})` },
          { id: 'analytics', label: 'Analytics & Absences' },
        ]}
      />

      {tab === 'mark' && (
        <div className="space-y-4">
          <div className="card grid gap-4 p-5 md:grid-cols-3">
            <div>
              <label className="label">Select Rehearsal Session</label>
              <select value={selectedRehearsalId} onChange={(e) => setSelectedRehearsalId(e.target.value)} className="input">
                {rehearsals.map((r) => (
                  <option key={r.id} value={r.id}>{r.title} ({formatDate(r.date)})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Filter Member</label>
              <SearchInput value={memberSearch} onChange={setMemberSearch} placeholder="Search member name..." />
            </div>
            <form onSubmit={handleQrScan}>
              <label className="label">QR Code / Member ID Scan</label>
              <div className="flex gap-2">
                <input value={qrInput} onChange={(e) => setQrInput(e.target.value)} className="input flex-1" placeholder="e.g. ADM-2021-001" />
                <button type="submit" className="btn-secondary btn-sm shrink-0"><QrCode size={15} /> Scan</button>
              </div>
            </form>
          </div>

          {canCreate && activeRehearsal && (
            <div className="flex justify-end">
              <button onClick={bulkMarkPresent} className="btn-primary btn-sm">
                <CheckSquare size={15} /> Bulk Mark Unmarked Present
              </button>
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-ink-200 bg-white shadow-card">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Voice</th>
                  <th>Current Status</th>
                  <th className="text-right">Quick Mark</th>
                </tr>
              </thead>
              <tbody>
                {activeMembers.map((m) => {
                  const rec = (dbState.attendance || []).find(
                    (a) => a.rehearsal === activeRehearsal?.title && a.member === m.name,
                  )
                  return (
                    <tr key={m.id}>
                      <td>
                        <p className="font-semibold text-ink-900">{m.name}</p>
                        <p className="text-xs text-ink-400">{m.memberNo || m.id}</p>
                      </td>
                      <td>{m.voice}</td>
                      <td>{rec ? <Badge status={rec.status} /> : <span className="text-xs text-ink-400">Unmarked</span>}</td>
                      <td className="text-right">
                        {canCreate && (
                          <div className="inline-flex flex-wrap justify-end gap-1">
                            {ATT_STATUSES.map((st) => (
                              <button
                                key={st}
                                disabled={Boolean(rec)}
                                onClick={() => recordStatus(m, st)}
                                className="rounded-lg border border-ink-200 px-2.5 py-1 text-xs font-medium text-ink-700 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-40"
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'logs' && (
        <DataTable
          columns={[
            { key: 'rehearsal', label: 'Session', sortable: true },
            { key: 'member', label: 'Member', sortable: true },
            { key: 'voice', label: 'Voice' },
            { key: 'date', label: 'Date', sortable: true, render: (a) => formatDate(a.date) },
            { key: 'status', label: 'Status', render: (a) => <Badge status={a.status} /> },
            { key: 'markedBy', label: 'Recorded By' },
          ]}
          data={dbState.attendance || []}
          actions={(a) =>
            canEdit ? (
              <button onClick={() => { setCorrecting({ ...a }); setCorrectionReason(a.reason || '') }} className="btn-ghost btn-sm">
                <Edit size={14} /> Correct
              </button>
            ) : null
          }
        />
      )}

      {tab === 'excuses' && (
        <div className="space-y-3">
          {excuses.length === 0 ? (
            <div className="card p-8 text-center text-sm text-ink-500">No absence explanations submitted yet.</div>
          ) : (
            excuses.map((exc) => (
              <div key={exc.id} className="card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-ink-900">{exc.member}</p>
                    <Badge status={exc.status} />
                  </div>
                  <p className="text-xs text-ink-500">{exc.rehearsal} &middot; {formatDate(exc.date)}</p>
                  <p className="mt-1 text-sm text-ink-700">{exc.reason}</p>
                </div>
                {exc.status === 'Pending Review' && canEdit && (
                  <div className="flex shrink-0 gap-2">
                    <button onClick={() => decideExcuse(exc, 'Approved')} className="btn-primary btn-sm"><CheckCircle2 size={14} /> Approve Excused</button>
                    <button onClick={() => decideExcuse(exc, 'Rejected')} className="btn-danger btn-sm"><XCircle size={14} /> Reject</button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'analytics' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card min-w-0 p-5">
            <h3 className="mb-4 font-bold text-ink-900">Attendance Rate by Voice Section (%)</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={voiceChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ededed" />
                  <XAxis dataKey="name" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Bar dataKey="rate" fill="#c8161d" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="mb-3 flex items-center gap-2 font-bold text-ink-900">
              <AlertTriangle size={17} className="text-amber-600" /> Members Flagged for Absences
            </h3>
            <div className="space-y-2.5">
              {repeatedAbsences.length === 0 ? (
                <p className="text-sm text-ink-500">No repeated absences detected.</p>
              ) : (
                repeatedAbsences.map((m) => (
                  <div key={m.id} className="flex items-center justify-between rounded-xl bg-amber-50 px-4 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-ink-900">{m.name}</p>
                      <p className="text-xs text-ink-500">{m.voice} &middot; {m.phone}</p>
                    </div>
                    <Badge status="Absent">Needs Follow-Up</Badge>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <Modal open={Boolean(correcting)} onClose={() => setCorrecting(null)} title="Authorize Attendance Correction" size="sm">
        {correcting && (
          <form onSubmit={saveCorrection} className="space-y-4">
            <p className="text-sm text-ink-600">
              Correcting record for <strong>{correcting.member}</strong> ({correcting.rehearsal})
            </p>
            <div>
              <label className="label">Corrected Status</label>
              <select value={correcting.status} onChange={(e) => setCorrecting({ ...correcting, status: e.target.value })} className="input">
                {ATT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Audit Reason</label>
              <textarea rows={2} value={correctionReason} onChange={(e) => setCorrectionReason(e.target.value)} className="input" required placeholder="Reason for updating record..." />
            </div>
            <button type="submit" className="btn-primary w-full">Save Audited Correction</button>
          </form>
        )}
      </Modal>
    </div>
  )
}
