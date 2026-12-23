import { useState } from 'react'
import { ClipboardCheck, CheckCircle2, Clock, XCircle, FileWarning, Send } from 'lucide-react'
import { getDB, setDB, uid } from '../../lib/db'
import { memberApi, getApiError } from '../../lib/api'
import { formatDate } from '../../lib/utils'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { PageHeader, StatCard, DataTable } from '../../components/ui/Table'
import { Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

export default function MemberAttendance() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [dbState, setDbState] = useState(() => getDB())
  const [excuseModal, setExcuseModal] = useState(false)
  const [rehearsalTitle, setRehearsalTitle] = useState(dbState.rehearsals?.[0]?.title || '')
  const [reason, setReason] = useState('')

  const records = (dbState.attendance || []).filter(
    (a) => a.member?.toLowerCase() === user?.name?.toLowerCase(),
  )
  const presentCount = records.filter((r) => r.status === 'Present').length
  const lateCount = records.filter((r) => r.status === 'Late').length
  const excusedCount = records.filter((r) => r.status === 'Excused').length
  const absentCount = records.filter((r) => r.status === 'Absent').length
  const pct = dbState.attendancePercent?.[user?.name] ?? (
    records.length > 0 ? Math.round(((presentCount + lateCount) / records.length) * 100) : 0
  )

  const submitExcuse = async (e) => {
    e.preventDefault()
    if (!reason.trim()) return
    const latestDB = getDB()
    const rehearsalObj = (latestDB.rehearsals || []).find((r) => r.title === rehearsalTitle)
    const memberObj = (latestDB.members || []).find((m) => m.email?.toLowerCase() === user?.email?.toLowerCase())
    try {
      if (rehearsalObj?.id && memberObj?.id) {
        await memberApi.requestAttendanceCorrection({
          rehearsalId: rehearsalObj.id,
          memberId: memberObj.id,
          requestedStatus: 'Excused',
          reason: reason.trim(),
        })
      }
      latestDB.attendanceCorrections = [
        {
          id: uid('exc'),
          member: user?.name,
          rehearsal: rehearsalTitle,
          reason,
          date: new Date().toISOString().slice(0, 10),
          status: 'Pending Review',
        },
        ...(latestDB.attendanceCorrections || []),
      ]
      setDB(latestDB)
      setDbState(latestDB)
      setReason('')
      setExcuseModal(false)
      pushToast('The attendance officer has received your explanation.', 'success')
    } catch (err) {
      pushToast(getApiError(err, 'Unable to submit explanation.'), 'error')
    }
  }

  const myExcuses = (dbState.attendanceCorrections || []).filter(
    (c) => c.member?.toLowerCase() === user?.name?.toLowerCase(),
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Attendance"
        subtitle="Check which rehearsals and events you attended."
        actions={
          <button onClick={() => setExcuseModal(true)} className="btn-secondary btn-sm">
            <FileWarning size={15} /> Submit Absence Explanation
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={ClipboardCheck} label="Overall Rate" value={`${pct}%`} tone="brand" />
        <StatCard icon={CheckCircle2} label="Present" value={presentCount} tone="green" />
        <StatCard icon={Clock} label="Late / Excused" value={`${lateCount} / ${excusedCount}`} tone="amber" />
        <StatCard icon={XCircle} label="Unexcused Absences" value={absentCount} tone="red" />
      </div>

      <DataTable
        columns={[
          { key: 'rehearsal', label: 'Session / Event', sortable: true },
          { key: 'date', label: 'Date', sortable: true, render: (r) => formatDate(r.date) },
          { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
          { key: 'markedBy', label: 'Recorded By', render: (r) => r.markedBy || 'Choir Officer' },
          { key: 'reason', label: 'Notes', render: (r) => r.reason || 'No reason given' },
        ]}
        data={records}
        emptyMessage="Your attendance hasn’t been marked yet."
      />

      {myExcuses.length > 0 && (
        <div className="card p-5">
          <h3 className="mb-3 font-bold text-ink-900">Submitted Absence Explanations</h3>
          <div className="space-y-2">
            {myExcuses.map((ex) => (
              <div key={ex.id} className="flex items-center justify-between rounded-lg bg-ink-50 px-4 py-2.5 text-sm">
                <div>
                  <p className="font-medium text-ink-800">{ex.rehearsal}</p>
                  <p className="text-xs text-ink-500">{ex.reason} &middot; {formatDate(ex.date)}</p>
                </div>
                <Badge status={ex.status} />
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal open={excuseModal} onClose={() => setExcuseModal(false)} title="Submit Absence Explanation">
        <form onSubmit={submitExcuse} className="space-y-4">
          <div>
            <label className="label">Rehearsal / Session</label>
            <select value={rehearsalTitle} onChange={(e) => setRehearsalTitle(e.target.value)} className="input">
              {(dbState.rehearsals || []).map((r) => (
                <option key={r.id} value={r.title}>{r.title} ({formatDate(r.date)})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Explanation</label>
            <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className="input" placeholder="What kept you from attending or arriving on time?" required />
          </div>
          <button type="submit" className="btn-primary w-full"><Send size={15} /> Submit Explanation</button>
        </form>
      </Modal>
    </div>
  )
}
