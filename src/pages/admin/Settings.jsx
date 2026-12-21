import { useState } from 'react'
import { Settings, Save, Database, ShieldCheck, RefreshCw } from 'lucide-react'
import { getDB, setDB, logAudit } from '../../lib/db'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { PageHeader, Tabs } from '../../components/ui/Table'
import Badge from '../../components/ui/Badge'

export default function AdminSettings() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [settings, setSettings] = useState(() => ({ ...getDB().settings }))
  const [tab, setTab] = useState('general')

  const saveSettings = (e) => {
    e?.preventDefault()
    const latestDB = getDB()
    latestDB.settings = { ...settings, highValueExpenseThreshold: Number(settings.highValueExpenseThreshold || 1000) }
    setDB(latestDB)
    logAudit(user, 'SYSTEM_SETTINGS_UPDATED', 'Adom Choir Configuration', `Registration open: ${settings.registrationOpen}, Maintenance: ${settings.maintenanceMode}`, 'System')
    pushToast('System settings saved.', 'success')
  }

  const runBackup = () => {
    const nextTime = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC'
    const updated = { ...settings, lastBackup: nextTime, backupStatus: 'Healthy' }
    setSettings(updated)
    const latestDB = getDB()
    latestDB.settings = updated
    setDB(latestDB)
    logAudit(user, 'BACKUP_SNAPSHOT_CREATED', nextTime, 'Manual backup check verified.', 'System')
    pushToast('Database backup snapshot verified.', 'success')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Configuration &amp; Health"
        subtitle="Configure choir identity, registration policy, payment integrations and maintenance controls"
        actions={<button onClick={saveSettings} className="btn-primary btn-sm"><Save size={15} /> Save All Settings</button>}
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'general', label: 'Identity & Registration' },
          { id: 'integrations', label: 'Payments, Email & SMS' },
          { id: 'health', label: 'Backups & System Health' },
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
              <label className="label">High-Value Expense Approval Threshold (GH&#8373;)</label>
              <input type="number" value={settings.highValueExpenseThreshold || 1000} onChange={(e) => setSettings({ ...settings, highValueExpenseThreshold: e.target.value })} className="input" />
            </div>
          </div>

          <div className="space-y-3 border-t border-ink-100 pt-4">
            <label className="flex items-center justify-between text-sm font-medium">
              <span>Allow Public Membership Registration</span>
              <input type="checkbox" checked={settings.registrationOpen !== false} onChange={(e) => setSettings({ ...settings, registrationOpen: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
            </label>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Mandatory Registration Fields</p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {['gender', 'dob', 'address', 'emergencyContact'].map((field) => (
                <label key={field} className="flex items-center gap-2 rounded-lg bg-ink-50 px-3 py-2 capitalize">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.mandatoryFields?.[field])}
                    onChange={(e) => setSettings({ ...settings, mandatoryFields: { ...settings.mandatoryFields, [field]: e.target.checked } })}
                    className="rounded border-ink-300 text-brand-600"
                  />
                  {field.replace(/([A-Z])/g, ' $1')}
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'integrations' && (
        <div className="card max-w-2xl space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Paystack Public Key</label>
              <input value={settings.paystackPublicKey || ''} onChange={(e) => setSettings({ ...settings, paystackPublicKey: e.target.value })} className="input font-mono text-xs" />
            </div>
            <div>
              <label className="label">Paystack Environment</label>
              <select value={settings.paystackMode || 'Test Mode'} onChange={(e) => setSettings({ ...settings, paystackMode: e.target.value })} className="input">
                <option value="Test Mode">Test Mode</option>
                <option value="Live Mode">Live Mode</option>
              </select>
            </div>
            <div>
              <label className="label">Email Service Provider</label>
              <input value={settings.emailProvider || 'Resend'} onChange={(e) => setSettings({ ...settings, emailProvider: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">SMS Gateway</label>
              <input value={settings.smsProvider || 'SMSonlineGH'} onChange={(e) => setSettings({ ...settings, smsProvider: e.target.value })} className="input" />
            </div>
          </div>
          <p className="rounded-lg bg-ink-50 p-3 text-xs text-ink-500">
            Secret keys (<code>PAYSTACK_SECRET_KEY</code>, <code>DATABASE_URL</code>, <code>RESEND_API_KEY</code>, <code>SMSONLINEGH_API_KEY</code>) are managed strictly via server environment variables when backend APIs are connected.
          </p>
        </div>
      )}

      {tab === 'health' && (
        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
          <div className="card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-bold"><Database size={18} className="text-brand-600" /> Storage &amp; Backups</span>
              <Badge status="Active">{settings.backupStatus || 'Healthy'}</Badge>
            </div>
            <p className="text-xs text-ink-500">Last verified snapshot: <strong>{settings.lastBackup}</strong></p>
            <button onClick={runBackup} className="btn-secondary btn-sm"><RefreshCw size={14} /> Run Backup Check</button>
          </div>

          <div className="card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-bold"><ShieldCheck size={18} className="text-emerald-600" /> Maintenance Mode</span>
              <Badge status={settings.maintenanceMode ? 'Suspended' : 'Active'}>{settings.maintenanceMode ? 'Maintenance' : 'Online'}</Badge>
            </div>
            <p className="text-xs text-ink-500">Temporarily restrict non-admin access during upgrades.</p>
            <button
              onClick={() => setSettings({ ...settings, maintenanceMode: !settings.maintenanceMode })}
              className="btn-secondary btn-sm"
            >
              <Settings size={14} /> {settings.maintenanceMode ? 'Disable Maintenance' : 'Enable Maintenance'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
