import { useEffect, useState } from 'react'
import { Database, RefreshCw } from 'lucide-react'
import { dataApi, getApiError } from '../../lib/api'

const when = value => value ? new Date(value).toLocaleString() : 'Never'
const size = value => value ? (Number(value) / 1048576).toFixed(2) + ' MB' : 'Pending'
const choices = [[6,'Every 6 hours'],[12,'Every 12 hours'],[24,'Daily'],[48,'Every two days'],[168,'Weekly']]

export default function BackupSettings() {
  const [data, setData] = useState(null)
  const [draft, setDraft] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    setBusy(true)
    dataApi.backups().then(result => {
      if (!active) return
      setData(result)
      setError('')
    }).catch(err => {
      if (active) setError(getApiError(err))
    }).finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [refresh])

  async function submit(schedule) {
    if (busy) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (schedule) {
        await dataApi.updateBackupPolicy(draft)
        setDraft(null)
        setMessage('Backup schedule saved.')
      } else {
        await dataApi.queueBackup()
        setMessage('Backup queued. The computer will pick it up at its next check.')
      }
      setRefresh(n => n + 1)
    } catch (err) {
      setError(getApiError(err))
      setBusy(false)
    }
  }

  const { policy, runs, changes } = data || {}
  const form = draft || (policy && { enabled: policy.enabled, intervalHours: policy.interval_hours, revision: policy.revision })
  const due = policy?.verified_at && new Date(Date.parse(policy.verified_at) + policy.interval_hours * 3600000)
  return (
    <section className="card min-w-0 space-y-6 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Database size={20} /> Database backups</h2>
        <button className="btn-secondary btn-sm" disabled={busy} onClick={() => { setDraft(null); setRefresh(n => n + 1) }}>
          <RefreshCw size={15} /> {busy ? 'Checking...' : 'Refresh'}
        </button>
      </div>
      {error && <p role="alert" className="text-brand-700">{error}</p>}
      {message && <p role="status">{message}</p>}
      {policy && <>
        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['Database size', size(policy.database_bytes)],
            ['Last verified archive', when(policy.verified_at)],
            ['Computer last checked in', when(policy.heartbeat_at)],
            ['Next backup due', !policy.enabled ? 'Paused' : !due || due <= new Date() ? 'At the next check' : when(due)],
            ['Latest run', runs[0]?.status || 'No runs recorded'],
            ['Request', policy.requested_at ? 'Queued ' + when(policy.requested_at) : 'No pending requests'],
          ].map(([label,value]) => <div key={label}><dt className="text-ink-500">{label}</dt><dd className="mt-1 font-semibold">{value}</dd></div>)}
        </dl>
        {!policy.online && <p role="status" className="text-sm text-brand-700">No recent check from the backup computer. Sign in to Windows and check the scheduled task.</p>}
        <p className="text-sm text-ink-600">Encrypted archives stay on the backup computer. It checks for requests every hour while signed in. A verified archive passed integrity and readability checks. Test restores separately before relying on it.</p>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.enabled} onChange={e => setDraft({ ...form, enabled: e.target.checked })} /> Automatic backups</label>
          <select aria-label="Backup frequency" className="input max-w-xs" value={form.intervalHours} onChange={e => setDraft({ ...form, intervalHours: Number(e.target.value) })}>
            {choices.map(([hours,label]) => <option key={hours} value={hours}>{label}</option>)}
          </select>
          <button disabled={busy || !draft} className="btn-primary btn-sm" onClick={() => submit(true)}>Save schedule</button>
          <button disabled={busy || Boolean(policy.requested_at) || runs[0]?.status === 'Running'} className="btn-secondary btn-sm" onClick={() => submit(false)}>Request backup</button>
        </div>
        <h3 className="font-bold">Recent backups</h3>
        {!runs.length && <p>No backups recorded yet.</p>}
        <ul className="max-h-72 divide-y overflow-auto text-sm">
          {runs.map(run => <li className="flex flex-wrap justify-between gap-2 py-3" key={run.id}>
            <span>{when(run.started_at)} &middot; {run.source}</span>
            <strong>{run.status} {run.failure_stage || (run.bytes ? size(run.bytes) : '')}</strong>
          </li>)}
        </ul>
        <details>
          <summary className="cursor-pointer font-bold">Settings history</summary>
          {changes.length === 0 && <p>No changes recorded yet.</p>}
          {changes.map(change => <p key={change.id} className="mt-3 text-sm">{when(change.changed_at)} &middot; {change.actor || 'System'} &middot; {change.fields.map(f => f.replace(/([a-z])([A-Z])/g, '$1 $2')).join(', ')}</p>)}
        </details>
      </>}
    </section>
  )
}
