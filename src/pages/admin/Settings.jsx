import { useEffect, useState } from 'react'
import { Settings, Save, Database, ShieldCheck, RefreshCw } from 'lucide-react'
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

  const [saving, setSaving] = useState(false)
  const [maintenance, setMaintenance] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [reload, setReload] = useState(0)
  const dbError = useDatabaseStore(s => s.error)

  // This endpoint remains available to authorized admins even when bootstrap is paused.
  useEffect(() => {
    let active = true
    dataApi.readSettings().then(row => {
      if (!active) return
      if (typeof row?.maintenance_mode !== 'boolean') throw new Error('Maintenance status unavailable.')
      setMaintenance(row.maintenance_mode)
      setSettings(current => ({
        ...current,
        checkoutStatus: row.checkoutStatus,
        recordingUploads: row.recordingUploads,
        maintenanceMode: row.maintenance_mode,
        backupStatus: row.backup_status || 'Unknown',
        lastBackup: row.last_backup_at ? new Date(row.last_backup_at).toLocaleString() : 'No backup recorded',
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
      const changes = toggle ? { maintenanceMode: !maintenance } : {
        choirName: settings.choirName, tagline: settings.tagline, currency: settings.currency,
        registrationOpen: settings.registrationOpen, mandatoryFields: settings.mandatoryFields,
        highValueExpenseThreshold: Number(settings.highValueExpenseThreshold || 1000),
        emailProvider: settings.emailProvider, smsProvider: settings.smsProvider,
      }
      const saved = await dataApi.saveSettings(changes)
      const mode = saved?.maintenance_mode
      if (typeof mode !== 'boolean' || (toggle && mode !== changes.maintenanceMode)) {
        throw new Error('We couldn’t confirm the change. Refresh the settings and check again.')
      }
      setMaintenance(mode)
      setSettings(current => ({ ...current, maintenanceMode: mode }))
      useDatabaseStore.setState(({ db }) => ({
        db: { ...db, settings: { ...db.settings, ...changes, maintenanceMode: mode } },
      }))
      logAudit(user, 'SYSTEM_SETTINGS_UPDATED', 'Adom Choir Configuration', 'Maintenance mode ' + (mode ? 'on' : 'off'), 'System')
      pushToast(toggle ? (mode ? 'Maintenance is on. Public access is paused.' : 'The site is open again.') : 'Settings saved.', 'success')
      if (dbError && !mode) await hydrateAppFromApi()
    } catch (err) {
      pushToast(getApiError(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      {loadError && <div role="alert">{loadError} <button type="button" onClick={() => setReload(n => n + 1)}>Retry settings</button></div>}
      <PageHeader
        title="Choir settings"
        subtitle="Update the choir’s details, open registration or pause public access."
        actions={<button disabled={saving || maintenance === null || Boolean(dbError)} onClick={() => saveSettings()} className="btn-primary btn-sm"><Save size={15} /> Save All Settings</button>}
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'general', label: 'Choir details and registration' },
          { id: 'integrations', label: 'Payments and messages' },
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
            <div>
              <label className="label">Email Service Provider</label>
              <input value={settings.emailProvider || 'Resend'} onChange={(e) => setSettings({ ...settings, emailProvider: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Text message provider</label>
              <input value={settings.smsProvider || 'SMSonlineGH'} onChange={(e) => setSettings({ ...settings, smsProvider: e.target.value })} className="input" />
            </div>
          </div>
          <p className="rounded-lg bg-ink-50 p-3 text-xs text-ink-500">
            Ask the site administrator to update payment, email or SMS keys on the server.
          </p>
        </div>
      )}

      {tab === 'health' && (
        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
          <div className="card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-bold"><Database size={18} className="text-brand-600" /> Database backups</span>
              <Badge status="Active">{settings.backupStatus || 'Healthy'}</Badge>
            </div>
            <p className="text-xs text-ink-500">Last recorded backup: <strong>{settings.lastBackup}</strong></p>
            <button disabled={saving} onClick={() => { setMaintenance(null); setReload(n => n + 1) }} className="btn-secondary btn-sm"><RefreshCw size={14} /> Refresh status</button>
          </div>

          <div className="card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-bold"><ShieldCheck size={18} className="text-accent-700" /> Maintenance Mode</span>
              {maintenance === null ? <span>Not checked</span> : <Badge status={maintenance ? 'Suspended' : 'Active'}>{maintenance ? 'Maintenance' : 'Online'}</Badge>}
            </div>
            <p className="text-xs text-ink-500">While maintenance is on, only administrators can use the site. Turn it off to let members and visitors back in.</p>
            <button
              disabled={saving || maintenance === null}
              onClick={() => saveSettings(true)}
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
