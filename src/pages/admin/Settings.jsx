import BackupSettings from './BackupSettings'
import { useEffect, useState } from 'react'
import { Settings, Save, ShieldCheck, Send } from 'lucide-react'
import { getDB, useDatabaseStore, logAudit, hydrateAppFromApi } from '../../lib/db'
import { dataApi, getApiError } from '../../lib/api'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { PageHeader, Tabs } from '../../components/ui/Table'
import Badge from '../../components/ui/Badge'

export default function AdminSettings() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [settings, setSettings] = useState(() => ({ ...getDB().settings }))
  const [tab, setTab] = useState('general')

  const [original, setOriginal] = useState(null)
  const [duration, setDuration] = useState(60)
  const [saving, setSaving] = useState(false)
  const [maintenance, setMaintenance] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [reload, setReload] = useState(0)
  const [alertTest, setAlertTest] = useState({ channel: 'email', destination: '', busy: false, result: '' })
  const dbError = useDatabaseStore(s => s.error)
  const isSuper = user?.role === 'superadmin' || user?.roles?.includes('superadmin')

  // This endpoint remains available to authorized admins even when bootstrap is paused.
  useEffect(() => {
    let active = true
    dataApi.readSettings().then(row => {
      if (!active) return
      if (typeof row?.maintenance_mode !== 'boolean') throw new Error('Maintenance status unavailable.')
      setOriginal(row)
      setMaintenance(row.maintenance_mode)
      setSettings(current => ({
        ...current,
        checkoutStatus: row.checkoutStatus,
        recordingUploads: row.recordingUploads,
        maintenanceMode: row.maintenance_mode,
        version: row.version, deliveries: row.deliveries, delivery: row.delivery, maintenanceUntil: row.maintenance_until,
        alerts: row.alerts,
        choirName: row.choir_name, tagline: row.tagline, currency: row.currency,
        mandatoryFields: row.mandatory_fields, registrationOpen: row.registration_open,
        highValueExpenseThreshold: row.high_value_expense_threshold,
        emailProvider: row.email_provider, smsProvider: row.sms_provider,
      }))
      setLoadError('')
    }).catch(err => {
      if (active) setLoadError(getApiError(err))
    })
    return () => { active = false }
  }, [reload])

  const saveSettings = async (toggle = false) => {
    if (saving || maintenance === null) return
    setSaving(true)
    try {
      const updates = toggle ? { maintenanceMode: !maintenance, maintenanceMinutes: maintenance ? 0 : duration } : {
        choirName: settings.choirName, tagline: settings.tagline, currency: settings.currency,
        registrationOpen: settings.registrationOpen, mandatoryFields: settings.mandatoryFields,
        highValueExpenseThreshold: Number(settings.highValueExpenseThreshold),
      }
      const changes = toggle ? updates : Object.fromEntries(Object.entries(updates).filter(([key, value]) => {
        const savedKey = key.replace(/[A-Z]/g, letter => '_' + letter.toLowerCase())
        const savedValue = key === 'highValueExpenseThreshold' ? Number(original[savedKey]) : original[savedKey]
        return JSON.stringify(value) !== JSON.stringify(savedValue)
      }))
      if (!Object.keys(changes).length) {
        pushToast('No changes to save.', 'info')
        return
      }
      const saved = await dataApi.saveSettings({ ...changes, version: settings.version })
      const mode = saved?.maintenance_mode
      if (typeof mode !== 'boolean' || (toggle && mode !== changes.maintenanceMode)) {
        throw new Error('We couldn’t confirm the change. Refresh the settings and check again.')
      }
      setOriginal(saved)
      setMaintenance(mode)
      setSettings(current => ({ ...current, version: saved.version, deliveries: toggle ? [] : current.deliveries, maintenanceUntil: saved.maintenance_until, maintenanceMode: mode }))
      useDatabaseStore.setState(({ db }) => ({
        db: { ...db, settings: { ...db.settings, ...changes, maintenanceMode: mode } },
      }))
      logAudit(user, 'SYSTEM_SETTINGS_UPDATED', 'Adom Choir Configuration', toggle ? 'Maintenance mode ' + (mode ? 'on' : 'off') : Object.keys(changes).join(', '), 'System')
      pushToast(toggle ? (mode ? 'Maintenance is on. Public access is paused.' : 'The site is open again.') : 'Settings saved.', 'success')
      if (dbError && !mode) await hydrateAppFromApi()
    } catch (err) {
      pushToast(getApiError(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  const sendTestAlert = async () => {
    if (alertTest.busy || !alertTest.destination.trim()) return
    setAlertTest(current => ({ ...current, busy: true, result: '' }))
    try {
      const row = await dataApi.testMaintenanceAlert({ channel: alertTest.channel, destination: alertTest.destination.trim() })
      setAlertTest(current => ({
        ...current, busy: false,
        result: row?.sent ? 'Test alert accepted by the provider.' : 'Not sent: ' + (row?.reason || 'unknown reason'),
      }))
    } catch (err) {
      setAlertTest(current => ({ ...current, busy: false, result: getApiError(err) }))
    }
  }

  return (
    <div className="space-y-6">
      {loadError && <div role="alert">{loadError} <button type="button" onClick={() => setReload(n => n + 1)}>Retry settings</button></div>}
      <PageHeader
        title="System settings"
        subtitle="Manage registration, connected services, maintenance and backups."
        actions={tab === 'general' && <button disabled={saving || maintenance === null || Boolean(dbError)} onClick={() => saveSettings()} className="btn-primary btn-sm"><Save size={15} /> Save settings</button>}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>{maintenance === null ? 'Checking site status' : maintenance ? 'Maintenance is on' : 'Site open'} &middot; {settings.registrationOpen ? 'Registration open' : 'Registration closed'}</span>
        <button className="btn-secondary btn-sm" disabled={saving} onClick={() => { setMaintenance(null); setReload(n => n + 1) }}>Reload saved settings</button>
      </div>
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'general', label: 'General' },
          { id: 'integrations', label: 'Integrations' },
          { id: 'health', label: 'Backups and maintenance' },
        ]}
      />

      {tab === 'general' && (
        <div className="card max-w-2xl space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Choir Name</label>
              <input value={settings.choirName || ''} onChange={(e) => setSettings({ ...settings, choirName: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Motto / Tagline</label>
              <input value={settings.tagline || ''} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Default Currency</label>
              <input value={settings.currency || 'GHS'} onChange={(e) => setSettings({ ...settings, currency: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Expenses need executive approval at or above (GH&#8373;)</label>
              <input type="number" value={settings.highValueExpenseThreshold || 1000} onChange={(e) => setSettings({ ...settings, highValueExpenseThreshold: e.target.value })} className="input" />
            </div>
          </div>

          <div className="space-y-3 border-t border-ink-100 pt-4">
            <label className="flex items-center justify-between text-sm font-medium">
              <span>Accept membership applications on the website</span>
              <input type="checkbox" checked={settings.registrationOpen !== false} onChange={(e) => setSettings({ ...settings, registrationOpen: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
            </label>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Required on the application form</p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {['gender', 'dob', 'address', 'emergencyContact'].map((field) => (
                <label key={field} className="flex items-center gap-2 rounded-lg bg-ink-50 px-3 py-2">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.mandatoryFields?.[field])}
                    onChange={(e) => setSettings({ ...settings, mandatoryFields: { ...settings.mandatoryFields, [field]: e.target.checked } })}
                    className="rounded border-ink-300 text-brand-600"
                  />
                  {{ gender: 'Gender', dob: 'Date of birth', address: 'Address', emergencyContact: 'Emergency contact' }[field]}
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'integrations' && (
        <div className="card max-w-2xl space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <h3 className="label">Paystack on the running server</h3>
              <p role="status" className="text-sm text-ink-700">{({
                test: 'Test key loaded. Checkout is in test mode.',
                live: 'Live key loaded. Payments can use real money.',
                missing: 'The running service did not load PAYSTACK_SECRET_KEY. Check the backend service on Render and redeploy.',
                invalid: 'The value loaded for the secret key has an unexpected format. Use the secret key from Paystack, not the public key.',
              })[settings.checkoutStatus] || 'Waiting for the server configuration.'}</p>
              <button type="button" className="btn-secondary btn-sm mt-2" onClick={() => setReload(n => n + 1)}>Check again</button>
              <p className="mt-3 text-sm">Recording uploads: {settings.recordingUploads ? 'Cloudinary configured' : 'Use a direct recording link until Cloudinary is configured.'}</p>
            </div>
            {settings.delivery?.map(service => (
              <div key={service.channel}>
                <h3 className="label">{service.channel} via {service.provider}</h3>
                <p className="text-sm">{service.configured ? 'API key configured' : 'API key missing'}</p>
              </div>
            ))}
          </div>

          {settings.alerts && (
            <div className="rounded-lg bg-ink-50 p-3 text-sm">
              <h3 className="label">Maintenance alert readiness</h3>
              <ul className="mt-1 space-y-1">
                <li>Alert queue: {settings.alerts.queue ? 'ready' : 'migration 043 not applied'}</li>
                <li>Email channel: {settings.alerts.email ? 'configured' : 'missing key'}</li>
                <li>SMS channel: {settings.alerts.sms ? 'configured' : 'missing key'}</li>
                {settings.alerts.recent?.map(item => (
                  <li key={item.channel} className="pt-2">
                    Last {item.channel === 'sms' ? 'SMS' : 'email'} request &middot; {item.status === 'sent' ? 'accepted by provider' : item.status}
                    {item.hint && <strong className="text-brand-700"> ({item.hint})</strong>}
                    <span className="block text-xs text-ink-500">{new Date(item.sent_at).toLocaleString()}</span>
                  </li>
                ))}
                <li className="pt-2">Legacy record encryption &middot; {settings.alerts.protection?.state || 'Not confirmed'}</li>
              </ul>
            </div>
          )}

          {isSuper && (
            <div className="rounded-lg border border-ink-100 p-3">
              <h3 className="label">Send a test maintenance alert</h3>
              <p className="mb-2 text-xs text-ink-500">Confirms the provider accepts a message before a real notice goes out. Normal provider fees may apply.</p>
              <div className="flex flex-wrap items-center gap-2">
                <select value={alertTest.channel} onChange={e => setAlertTest(current => ({ ...current, channel: e.target.value, result: '' }))} className="input max-w-[7rem]">
                  <option value="email">Email</option>
                  <option value="sms">SMS</option>
                </select>
                <input value={alertTest.destination} onChange={e => setAlertTest(current => ({ ...current, destination: e.target.value, result: '' }))} placeholder={alertTest.channel === 'email' ? 'name@example.org' : '024 000 0000'} className="input max-w-xs" />
                <button type="button" disabled={alertTest.busy || !alertTest.destination.trim()} onClick={sendTestAlert} className="btn-secondary btn-sm"><Send size={14} /> {alertTest.busy ? 'Sending...' : 'Send test'}</button>
              </div>
              {alertTest.result && <p role="status" className="mt-2 text-xs">{alertTest.result}</p>}
            </div>
          )}

          <p className="rounded-lg bg-ink-50 p-3 text-xs text-ink-500">
            These checks confirm which keys are configured. They do not send messages or charge a card unless you send a test alert.
          </p>
        </div>
      )}

      {tab === 'health' && (
        <div className="max-w-5xl space-y-5">
          {(user?.role === 'superadmin' || user?.roles?.includes('superadmin')) && <BackupSettings />}

          <div className="card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-bold"><ShieldCheck size={18} className="text-accent-700" /> Maintenance Mode</span>
              {maintenance === null ? <span>Not checked</span> : <Badge status={maintenance ? 'Suspended' : 'Active'}>{maintenance ? 'Maintenance' : 'Online'}</Badge>}
            </div>
            <p className="text-xs text-ink-500">While maintenance is on, only administrators can use the site. Turn it off to let members and visitors back in.</p>
            <div className="rounded-xl bg-ink-50 p-4 text-sm">
              <h3 className="font-bold">Maintenance alerts</h3>
              <p className="my-2 leading-relaxed">Active users receive notices at the start and end of maintenance, including automatic reopening. Notices use their saved contact details. SMS charges may apply.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {settings.delivery?.map(service => {
                  const counts = settings.deliveries?.filter(row => row.channel === service.channel.toLowerCase()) || []
                  return <div key={service.channel} className="rounded-lg bg-white p-3">
                    <strong>{service.channel} &middot; {service.configured ? 'Configured' : 'Missing key'}</strong>
                    <p className="mt-1 text-xs">{counts.map(row => row.total + ' ' + row.state).join(', ') || 'No results yet'}</p>
                  </div>
                })}
              </div>
              <p className="mt-3 text-xs">Latest notice only. Accepted means the provider accepted the request. Use Reload saved settings for updated counts.</p>
              <a className="mt-3 inline-block font-semibold text-brand-700" href="/security">Read the security and payment policy</a>
            </div>
            {maintenance && settings.maintenanceUntil && <p className="text-sm">Scheduled to reopen {new Date(settings.maintenanceUntil).toLocaleString()}</p>}
            {maintenance === false && (
              <label className="block text-sm font-semibold">Reopen automatically
                <select className="input mt-2 max-w-xs" value={duration} onChange={e => setDuration(Number(e.target.value))}>
                  {[[15,'After 15 minutes'],[30,'After 30 minutes'],[60,'After one hour'],[120,'After two hours'],[240,'After four hours'],[0,'Reopen manually']].map(([value,label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            )}
            <button
              disabled={saving || maintenance === null}
              onClick={() => {
                const action = maintenance ? 'Reopen the website' : 'Pause public access'
                if (window.confirm(action + ' and notify active users by SMS and email? SMS charges may apply.')) saveSettings(true)
              }}
              className="btn-secondary btn-sm"
            >
              <Settings size={14} /> {saving ? 'Saving...' : maintenance === null ? 'Status unavailable' : maintenance ? 'Reopen the site' : 'Turn on maintenance'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
