import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { User, Shield, Bell, Save, Lock } from 'lucide-react'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { getDB, setDB, uid, pushSystemNotification, useDatabaseStore } from '../../lib/db'
import { authApi, memberApi, getApiError } from '../../lib/api'
import { PageHeader, Tabs } from '../../components/ui/Table'
import Badge from '../../components/ui/Badge'
import PhotoCaptureField from '../../components/ui/PhotoCaptureField'

export default function MemberProfile() {
  const [searchParams] = useSearchParams()
  const initialTab = searchParams.get('tab') === 'security' ? 'security' : 'details'
  const [tab, setTab] = useState(initialTab)

  const user = useAuthStore((s) => s.user)
  const updateProfile = useAuthStore((s) => s.updateProfile)
  const pushToast = useNotificationStore((s) => s.push)
  const db = useDatabaseStore((s) => s.db)

  const memberRecord = (db.members || []).find(
    (m) =>
      (user?.memberId && m.id === user.memberId) ||
      (user?.id && m.userId === user.id) ||
      (m.email && user?.email && m.email.toLowerCase() === user.email.toLowerCase()),
  )

  const [name, setName] = useState(memberRecord?.name || user?.name || '')
  const [phone, setPhone] = useState(memberRecord?.phone || user?.phone || '')
  const [gender, setGender] = useState(memberRecord?.gender || user?.gender || '')
  const [dob, setDob] = useState(memberRecord?.dob || user?.dob || '')
  const [address, setAddress] = useState(memberRecord?.address || user?.address || '')
  const [emergencyContact, setEmergencyContact] = useState(memberRecord?.emergencyContact || user?.emergencyContact || '')
  const [instruments, setInstruments] = useState(memberRecord?.instruments || user?.instruments || '')
  const [photo, setPhoto] = useState(memberRecord?.photo || user?.photo || user?.avatarUrl || '')
  const [saving, setSaving] = useState(false)

  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [mfaEnabled, setMfaEnabled] = useState(Boolean(user?.mfaEnabled))
  const [mfaPassword, setMfaPassword] = useState('')
  const [changeReason, setChangeReason] = useState('')

  const [notifPrefs, setNotifPrefs] = useState(
    user?.notifPrefs || {
      emailRehearsals: true,
      smsReminders: true,
      paymentAlerts: true,
      eventUpdates: true,
    },
  )

  useEffect(() => {
    if (memberRecord || user) {
      setName(memberRecord?.name || user?.name || '')
      setPhone(memberRecord?.phone || user?.phone || '')
      setGender(memberRecord?.gender || user?.gender || '')
      setDob(memberRecord?.dob || user?.dob || '')
      setAddress(memberRecord?.address || user?.address || '')
      setEmergencyContact(memberRecord?.emergencyContact || user?.emergencyContact || '')
      setInstruments(memberRecord?.instruments || user?.instruments || '')
      setPhoto(memberRecord?.photo || user?.photo || user?.avatarUrl || '')
      setMfaEnabled(Boolean(user?.mfaEnabled))
    }
  }, [memberRecord, user])

  const saveDetails = async (e) => {
    e.preventDefault()
    setSaving(true)
    const res = await updateProfile({
      name: name.trim(),
      phone: phone.trim(),
      gender,
      dob,
      address: address.trim(),
      emergencyContact: emergencyContact.trim(),
      instruments: instruments.trim(),
      photo,
    })
    setSaving(false)
    if (!res?.ok) {
      pushToast(res?.error || 'Unable to save profile details.', 'error')
      return
    }
    pushToast('Your profile has been updated.', 'success')
  }

  const savePassword = async (e) => {
    e.preventDefault()
    if (newPw.length < 8) {
      pushToast('New password must be at least 8 characters.', 'error')
      return
    }
    try {
      await authApi.changePassword(currentPw, newPw)
      setCurrentPw('')
      setNewPw('')
      pushToast('Your password has been changed.', 'success')
    } catch (err) {
      pushToast(getApiError(err, 'Current password is incorrect.'), 'error')
    }
  }

  const toggleMfa = async () => {
    const next = !mfaEnabled
    if (!mfaPassword) {
      pushToast('Enter your current password to change MFA.', 'error')
      return
    }
    const res = await updateProfile({ mfaEnabled: next, currentPassword: mfaPassword })
    if (!res?.ok) {
      pushToast(res?.error || 'Unable to update MFA setting.', 'error')
      return
    }
    setMfaEnabled(next)
    setMfaPassword('')
    pushToast(`Two-factor authentication ${next ? 'enabled' : 'disabled'}.`, 'success')
  }

  const requestSensitiveChange = async (e) => {
    e.preventDefault()
    if (!changeReason.trim()) return
    try {
      await memberApi.sendMessage({
        voiceGroup: 'Membership Officer',
        subject: `Profile change request from ${user?.name}`,
        body: changeReason.trim(),
      })
      const latestDB = getDB()
      latestDB.messages = [
        {
          id: uid('msg'),
          subject: `Profile change request from ${user?.name}`,
          category: 'Membership',
          audience: 'Membership Officer',
          participants: [user?.name, 'Membership Officer'],
          updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
          unreadBy: ['membership-officer'],
          thread: [{ id: uid('m'), sender: user?.name, senderRole: user?.role, body: changeReason, timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16) }],
        },
        ...(latestDB.messages || []),
      ]
      setDB(latestDB)
      pushSystemNotification('Profile Update Request', `${user?.name} requested a sensitive membership record update.`, 'membership', 'Membership Officer')
      setChangeReason('')
      pushToast('Request sent to the Membership Officer for review.', 'success')
    } catch (err) {
      pushToast(getApiError(err, 'Unable to submit change request.'), 'error')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="My Profile" subtitle="Keep your contact details up to date and choose how we reach you." />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'details', label: 'Personal Details' },
          { id: 'security', label: 'Password & Security' },
          { id: 'preferences', label: 'Notification Preferences' },
        ]}
      />

      {tab === 'details' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card p-6 text-center">
            {photo ? (
              <img src={photo} alt={name || user?.name} className="mx-auto h-24 w-24 rounded-full object-cover ring-4 ring-brand-50" />
            ) : (
              <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-brand-600 text-3xl font-bold text-white">
                {(name || user?.name)?.charAt(0) || 'M'}
              </div>
            )}
            <h2 className="mt-4 text-lg font-bold">{name || user?.name}</h2>
            <p className="text-sm text-ink-500">{user?.email}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Badge status={memberRecord?.status || 'Active'} />
              <span className="badge bg-brand-100 text-brand-800">{memberRecord?.voice || user?.voice || 'Member'}</span>
            </div>
            <div className="mt-5 space-y-2 border-t border-ink-100 pt-4 text-left text-xs text-ink-600">
              <p><strong>Membership No:</strong> {memberRecord?.memberNo || user?.memberNo || 'Pending Assignment'}</p>
              <p><strong>Joined:</strong> {memberRecord?.joined || user?.joined || '2026'}</p>
              <p><strong>Gender:</strong> {gender || memberRecord?.gender || 'Not specified'}</p>
            </div>
          </div>

          <div className="space-y-6 lg:col-span-2">
            <form onSubmit={saveDetails} className="card space-y-4 p-6">
              <div className="flex items-center gap-2">
                <User size={18} className="text-brand-600" />
                <h3 className="text-lg font-bold">Edit Your Membership Profile</h3>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">Full Name</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} className="input" required />
                </div>
                <div>
                  <label className="label">Phone Number</label>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" required />
                </div>
                <div>
                  <label className="label">Gender</label>
                  <select value={gender} onChange={(e) => setGender(e.target.value)} className="input">
                    <option value="">Select gender</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </div>
                <div>
                  <label className="label">Date of Birth</label>
                  <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="input" />
                </div>
                <div>
                  <label className="label">Instruments Played</label>
                  <input value={instruments} onChange={(e) => setInstruments(e.target.value)} className="input" placeholder="e.g. Piano, Violin" />
                </div>
                <div>
                  <label className="label">Emergency Contact</label>
                  <input value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} className="input" placeholder="Name &amp; phone number" />
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Residential Address</label>
                  <input value={address} onChange={(e) => setAddress(e.target.value)} className="input" />
                </div>
              </div>

              <PhotoCaptureField
                value={photo}
                onChange={setPhoto}
                label="Profile photo"
                hint="Choose a photo or take one with your camera."
                initials={name || user?.name || 'M'}
              />

              <button type="submit" disabled={saving} className="btn-primary">
                <Save size={15} /> {saving ? 'Saving Profile...' : 'Save Profile Changes'}
              </button>
            </form>

            <form onSubmit={requestSensitiveChange} className="card space-y-3 p-6">
              <h3 className="font-semibold text-ink-900">Request Voice Section Transfer</h3>
              <p className="text-xs text-ink-500">The Music Director or Membership Officer will review your request to change sections.</p>
              <textarea
                rows={2}
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
                className="input"
                placeholder="Which part would you like to sing, and why?"
              />
              <button type="submit" className="btn-secondary btn-sm">Submit Approval Request</button>
            </form>
          </div>
        </div>
      )}

      {tab === 'security' && (
        <div className="grid gap-6 md:grid-cols-2">
          <form onSubmit={savePassword} className="card space-y-4 p-6">
            <div className="flex items-center gap-2">
              <Lock size={18} className="text-brand-600" />
              <h3 className="text-lg font-bold">Change Password</h3>
            </div>
            <div>
              <label className="label">Current Password</label>
              <input type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} className="input" required />
            </div>
            <div>
              <label className="label">New Password</label>
              <input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} className="input" required />
            </div>
            <button type="submit" className="btn-primary">Update Password</button>
          </form>

          <div className="card space-y-4 p-6">
            <div className="flex items-center gap-2">
              <Shield size={18} className="text-brand-600" />
              <h3 className="text-lg font-bold">Multi-Factor Authentication (MFA)</h3>
            </div>
            <p className="text-sm text-ink-600">
              When you sign in, we’ll ask for your password and a six-digit code sent by email or text.
            </p>
            <div className="flex items-center justify-between rounded-xl bg-ink-50 p-4">
              <div>
                <p className="text-sm font-semibold">Two-Factor Login</p>
                <p className="text-xs text-ink-500">{mfaEnabled ? 'Currently Active' : 'Disabled'}</p>
              </div>
              <button onClick={toggleMfa} className={mfaEnabled ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}>
                {mfaEnabled ? 'Disable MFA' : 'Enable MFA'}
              </button>
            </div>
            <div>
              <label className="label">Current Password</label>
              <input
                type="password"
                value={mfaPassword}
                onChange={(e) => setMfaPassword(e.target.value)}
                className="input"
                placeholder="Required to change MFA"
                autoComplete="current-password"
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'security' && user?.role === 'member' && <DeleteAccount />}

      {tab === 'preferences' && (
        <div className="card max-w-xl space-y-4 p-6">
          <div className="flex items-center gap-2">
            <Bell size={18} className="text-brand-600" />
            <h3 className="text-lg font-bold">Notification Preferences</h3>
          </div>
          {[
            { key: 'emailRehearsals', label: 'Email notices for rehearsal updates and music assignments' },
            { key: 'smsReminders', label: 'SMS reminders for upcoming rehearsals and dress calls' },
            { key: 'paymentAlerts', label: 'Dues deadlines and payment receipt confirmations' },
            { key: 'eventUpdates', label: 'Concert announcements and event check-in updates' },
          ].map((item) => (
            <label key={item.key} className="flex items-center justify-between rounded-xl border border-ink-100 p-3.5 text-sm">
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={notifPrefs[item.key]}
                onChange={(e) => setNotifPrefs({ ...notifPrefs, [item.key]: e.target.checked })}
                className="rounded border-ink-300 text-brand-600 focus:ring-brand-500"
              />
            </label>
          ))}
          <button
            onClick={() => {
              updateProfile({ notifPrefs })
              pushToast('Notification preferences saved.', 'success')
            }}
            className="btn-primary"
          >
            Save Preferences
          </button>
        </div>
      )}
    </div>
  )
}

function DeleteAccount() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async event => {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      await authApi.deleteAccount(data.get('password'), data.get('confirmation'))
      window.location.replace('/login')
    } catch (err) {
      setError(getApiError(err, 'Your account could not be deleted.'))
      setBusy(false)
    }
  }
  return (
    <details className="card max-w-xl border-brand-200 p-5">
      <summary className="cursor-pointer font-semibold text-brand-700">Delete my account</summary>
      <form className="mt-4 space-y-4" onSubmit={submit}>
        <p className="text-sm">This signs you out everywhere and removes you from the active choir register. Your account and membership records are archived. Payment, attendance and activity history remain on file. Contact the choir to request erasure of personal information.</p>
        <label className="label">Current password<input className="input mt-1" name="password" autoComplete="current-password" type="password" required /></label>
        <label className="label">Type DELETE to confirm<input className="input mt-1" name="confirmation" pattern="DELETE" autoComplete="off" required /></label>
        {error && <p role="alert" className="text-brand-700">{error}</p>}
        <button className="btn-danger" disabled={busy}>{busy ? 'Deleting...' : 'Delete my account and sign out'}</button>
      </form>
    </details>
  )
}
