import { useState, useEffect } from 'react'
import {
  Mic2, Calendar, Clock, MapPin, Video, CheckCircle2, Search, Upload,
  FileAudio, AlertCircle, XCircle, Award, Send,
} from 'lucide-react'
import { auditionsApi, getApiError } from '../../lib/api'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { formatDate } from '../../lib/utils'
import PhotoCaptureField from '../../components/ui/PhotoCaptureField'
import Badge from '../../components/ui/Badge'

const VOICE_OPTIONS = ['Soprano', 'Alto', 'Tenor', 'Bass', 'Not sure / Need assessment']

export default function Auditions() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)

  const [programmes, setProgrammes] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedProgId, setSelectedProgId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submittedRef, setSubmittedRef] = useState('')

  const [form, setForm] = useState({
    fullName: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    gender: user?.gender || '',
    dateOfBirth: user?.dob || '',
    residentialLocation: user?.address || '',
    choirExperience: '',
    musicalTraining: '',
    preferredVoice: 'Soprano',
    instruments: user?.instruments || '',
    motivation: '',
    availability: 'Tuesday & Thursday evenings, Saturday mornings',
    profilePhotoUrl: user?.photo || '',
    recordingUrl: '',
    _gotcha: '',
  })

  const [recordingFile, setRecordingFile] = useState(null)

  const [trackRef, setTrackRef] = useState('')
  const [trackEmail, setTrackEmail] = useState(user?.email || '')
  const [tracked, setTracked] = useState(null)
  const [trackError, setTrackError] = useState('')
  const [trackingLoading, setTrackingLoading] = useState(false)
  const [extraFile, setExtraFile] = useState(null)

  useEffect(() => {
    auditionsApi
      .listProgrammes()
      .then((rows) => {
        const list = Array.isArray(rows) ? rows : []
        setProgrammes(list)
        if (list[0]) setSelectedProgId(list[0].id)
      })
      .catch(() => setProgrammes([]))
      .finally(() => setLoading(false))
  }, [])

  const handleRegister = async (e) => {
    e.preventDefault()
    if (!selectedProgId) {
      pushToast('Please select an active audition programme.', 'error')
      return
    }
    setSubmitting(true)
    try {
      const created = await auditionsApi.submitApplication({
        ...form,
        programmeId: selectedProgId,
      })

      if (recordingFile && created?.id) {
        const fd = new FormData()
        fd.append('file', recordingFile)
        fd.append('referenceNo', created.reference_no)
        fd.append('email', form.email.trim().toLowerCase())
        await auditionsApi.uploadDocument(created.id, fd).catch(() => {})
      }

      setSubmittedRef(created.reference_no)
      setTrackRef(created.reference_no)
      setTrackEmail(form.email.trim().toLowerCase())
      pushToast(`Audition registration confirmed! Ref: ${created.reference_no}`, 'success')
    } catch (err) {
      pushToast(getApiError(err, 'Unable to submit audition registration.'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleTrack = async (e) => {
    e?.preventDefault()
    setTrackError('')
    setTracked(null)
    if (!trackRef.trim() || !trackEmail.trim()) {
      setTrackError('Enter both your Application Reference Number and Email.')
      return
    }
    setTrackingLoading(true)
    try {
      const res = await auditionsApi.trackApplication(trackRef.trim(), trackEmail.trim())
      setTracked(res)
    } catch (err) {
      setTrackError(getApiError(err, 'No matching audition application found.'))
    } finally {
      setTrackingLoading(false)
    }
  }

  const handleUploadExtra = async () => {
    if (!tracked || !extraFile) return
    try {
      const fd = new FormData()
      fd.append('file', extraFile)
      fd.append('referenceNo', tracked.referenceNo)
      fd.append('email', tracked.email)
      await auditionsApi.uploadDocument(tracked.id, fd)
      setExtraFile(null)
      pushToast('File uploaded to your audition dossier.', 'success')
      handleTrack()
    } catch (err) {
      pushToast(getApiError(err, 'Unable to upload file.'), 'error')
    }
  }

  const handleWithdraw = async () => {
    if (!tracked) return
    try {
      await auditionsApi.withdrawApplication(tracked.id, {
        referenceNo: tracked.referenceNo,
        email: tracked.email,
      })
      pushToast('Audition application withdrawn.', 'info')
      handleTrack()
    } catch (err) {
      pushToast(getApiError(err, 'Unable to withdraw application.'), 'error')
    }
  }

  return (
    <div className="bg-ink-50">
      <section className="relative overflow-hidden bg-ink-950 py-14 text-white lg:py-20">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-950/60 via-ink-950 to-ink-900" />
        <div className="container-app relative text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-accent-500/30 bg-accent-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-accent-300">
            <Mic2 size={14} /> Vocal Auditions
          </span>
          <h1 className="mx-auto mt-4 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-5xl">
            Adom Choir Auditions
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm text-ink-300 sm:text-base">
            Explore open recruitment sessions, register for an audition slot, and track your assessment &amp; results online.
          </p>
        </div>
      </section>

      <div className="container-app space-y-12 py-12">
        {/* Published Audition Programmes */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl font-bold text-ink-900">Open Audition Programmes</h2>
              <p className="text-sm text-ink-500">Select a published audition session below to apply.</p>
            </div>
          </div>

          {loading ? (
            <div className="card p-8 text-center text-sm text-ink-500">Loading open audition programmes...</div>
          ) : programmes.length === 0 ? (
            <div className="card p-8 text-center">
              <Mic2 size={32} className="mx-auto text-ink-300" />
              <h3 className="mt-3 font-bold text-ink-900">No Open Audition Programmes Right Now</h3>
              <p className="mt-1 text-sm text-ink-500">
                Check back soon or use the tracker below if you already submitted an audition application.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {programmes.map((p) => {
                const isSelected = p.id === selectedProgId
                return (
                  <div
                    key={p.id}
                    className={`card flex flex-col justify-between p-5 transition-all ${
                      isSelected ? 'border-brand-600 ring-2 ring-brand-200' : ''
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <Badge variant="brand">{p.audition_type} Audition</Badge>
                        <span className="text-xs font-medium text-ink-500">{p.available_slots} slots</span>
                      </div>
                      <h3 className="text-lg font-bold text-ink-900">{p.title}</h3>
                      {p.description && <p className="text-sm text-ink-600 line-clamp-3">{p.description}</p>}
                      <div className="space-y-1.5 rounded-xl bg-ink-50 p-3 text-xs text-ink-700">
                        <p className="flex items-center gap-1.5">
                          <Calendar size={13} className="text-brand-600" />
                          <strong>Audition Date:</strong> {formatDate(p.audition_date)}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Clock size={13} className="text-brand-600" />
                          <strong>Time:</strong> {String(p.audition_time || '').slice(0, 5)}
                        </p>
                        <p className="flex items-center gap-1.5">
                          {p.audition_type === 'Virtual' ? <Video size={13} className="text-brand-600" /> : <MapPin size={13} className="text-brand-600" />}
                          <strong>Venue:</strong> {p.venue}
                        </p>
                        <p><strong>Apply Window:</strong> {formatDate(p.registration_open_date)} &ndash; {formatDate(p.registration_close_date)}</p>
                      </div>
                      {p.requirements && (
                        <p className="text-xs text-ink-500"><strong>Preparation:</strong> {p.requirements}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProgId(p.id)
                        document.getElementById('audition-register-form')?.scrollIntoView({ behavior: 'smooth' })
                      }}
                      className={`mt-4 w-full ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                    >
                      {isSelected ? 'Selected for Registration' : 'Select & Register'}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Registration & Tracker Split */}
        <section className="grid gap-8 lg:grid-cols-5" id="audition-register-form">
          {/* Registration Form */}
          <div className="lg:col-span-3">
            <div className="card p-6 sm:p-8">
              <h2 className="text-xl font-bold text-ink-900">Candidate Audition Registration</h2>
              <p className="mt-1 text-sm text-ink-500">
                Complete your vocal profile to receive your audition reference number and confirmation via email/SMS.
              </p>

              {submittedRef ? (
                <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                  <CheckCircle2 size={46} className="mx-auto text-emerald-600" />
                  <h3 className="mt-3 text-xl font-bold text-emerald-950">Audition Registration Confirmed!</h3>
                  <p className="mt-1 text-sm text-emerald-800">
                    Your Reference Number is <span className="rounded bg-white px-2 py-0.5 font-mono font-bold">{submittedRef}</span>
                  </p>
                  <p className="mt-2 text-xs text-emerald-700">
                    Use the status tracker on the right with your Reference Number and Email to check schedule updates &amp; results.
                  </p>
                  <button
                    type="button"
                    onClick={() => { setSubmittedRef(''); handleTrack() }}
                    className="btn-primary btn-sm mt-4"
                  >
                    View Application Status Now
                  </button>
                </div>
              ) : (
                <form onSubmit={handleRegister} className="mt-6 space-y-4">
                  <input
                    type="text"
                    value={form._gotcha}
                    onChange={(e) => setForm({ ...form, _gotcha: e.target.value })}
                    className="hidden"
                    tabIndex={-1}
                    autoComplete="off"
                  />

                  <div>
                    <label className="label">Audition Programme *</label>
                    <select
                      value={selectedProgId}
                      onChange={(e) => setSelectedProgId(e.target.value)}
                      className="input"
                      required
                    >
                      <option value="">Select open audition programme</option>
                      {programmes.map((p) => (
                        <option key={p.id} value={p.id}>{p.title} ({formatDate(p.audition_date)})</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label">Full Name *</label>
                      <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="input" required />
                    </div>
                    <div>
                      <label className="label">Email Address *</label>
                      <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" required />
                    </div>
                    <div>
                      <label className="label">Phone Number *</label>
                      <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input" placeholder="e.g. 0240000000" required />
                    </div>
                    <div>
                      <label className="label">Preferred Voice Section *</label>
                      <select value={form.preferredVoice} onChange={(e) => setForm({ ...form, preferredVoice: e.target.value })} className="input">
                        {VOICE_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Gender (Optional)</label>
                      <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="input">
                        <option value="">Select gender</option>
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                      </select>
                    </div>
                    <div>
                      <label className="label">Date of Birth (Optional)</label>
                      <input type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className="input" />
                    </div>
                    <div>
                      <label className="label">Residential Location *</label>
                      <input value={form.residentialLocation} onChange={(e) => setForm({ ...form, residentialLocation: e.target.value })} className="input" placeholder="City / Suburb in Kumasi" required />
                    </div>
                    <div>
                      <label className="label">Musical Instruments Played</label>
                      <input value={form.instruments} onChange={(e) => setForm({ ...form, instruments: e.target.value })} className="input" placeholder="Piano, Violin, None..." />
                    </div>
                  </div>

                  <div>
                    <label className="label">Previous Choir Experience *</label>
                    <textarea rows={2} value={form.choirExperience} onChange={(e) => setForm({ ...form, choirExperience: e.target.value })} className="input" required />
                  </div>
                  <div>
                    <label className="label">Previous Musical Training (Optional)</label>
                    <textarea rows={2} value={form.musicalTraining} onChange={(e) => setForm({ ...form, musicalTraining: e.target.value })} className="input" placeholder="Sight reading, tonic sol-fa, vocal coaching..." />
                  </div>
                  <div>
                    <label className="label">Why Do You Want to Join Adom Choir? *</label>
                    <textarea rows={2} value={form.motivation} onChange={(e) => setForm({ ...form, motivation: e.target.value })} className="input" required />
                  </div>
                  <div>
                    <label className="label">Availability for Rehearsals &amp; Auditions *</label>
                    <input value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })} className="input" required />
                  </div>

                  <PhotoCaptureField
                    value={form.profilePhotoUrl}
                    onChange={(url) => setForm({ ...form, profilePhotoUrl: url })}
                    label="Candidate Photo (Optional — Upload or Camera)"
                    initials={form.fullName || 'A'}
                  />

                  <div className="grid gap-3 rounded-xl border border-ink-200 bg-ink-50 p-4 sm:grid-cols-2">
                    <div>
                      <label className="label flex items-center gap-1.5"><FileAudio size={14} className="text-brand-600" /> Audition Audio/Video Upload (Optional)</label>
                      <input
                        type="file"
                        accept="audio/*,video/*"
                        onChange={(e) => setRecordingFile(e.target.files?.[0] || null)}
                        className="input py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="label">Or Paste Recording Link (Optional)</label>
                      <input
                        value={form.recordingUrl}
                        onChange={(e) => setForm({ ...form, recordingUrl: e.target.value })}
                        className="input"
                        placeholder="https://..."
                      />
                    </div>
                  </div>

                  <button type="submit" disabled={submitting || programmes.length === 0} className="btn-primary w-full">
                    <Send size={15} /> {submitting ? 'Submitting Registration...' : 'Submit Audition Application'}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Candidate Application Status Tracker & Private Result */}
          <div className="lg:col-span-2">
            <div className="card sticky top-24 space-y-4 p-6">
              <h3 className="flex items-center gap-2 text-lg font-bold text-ink-900">
                <Search size={18} className="text-brand-600" /> Check Application &amp; Results
              </h3>
              <p className="text-xs text-ink-500">
                Enter your reference number and email to view status, audition schedule, and private published results.
              </p>

              <form onSubmit={handleTrack} className="space-y-3">
                <div>
                  <label className="label">Reference Number</label>
                  <input value={trackRef} onChange={(e) => setTrackRef(e.target.value)} className="input font-mono text-sm" placeholder="AUD-2026-XXXXXX" required />
                </div>
                <div>
                  <label className="label">Registered Email</label>
                  <input type="email" value={trackEmail} onChange={(e) => setTrackEmail(e.target.value)} className="input text-sm" required />
                </div>
                <button type="submit" disabled={trackingLoading} className="btn-secondary w-full">
                  {trackingLoading ? 'Checking...' : 'Track Audition Status'}
                </button>
              </form>

              {trackError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{trackError}</div>
              )}

              {tracked && (
                <div className="space-y-4 border-t border-ink-100 pt-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-ink-900">{tracked.fullName}</p>
                      <p className="text-ink-500">{tracked.programmeTitle} · {tracked.preferredVoice}</p>
                    </div>
                    <Badge status={tracked.status} />
                  </div>

                  {tracked.infoRequestMessage && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                      <p className="flex items-center gap-1 font-bold"><AlertCircle size={13} /> Additional Information Requested</p>
                      <p className="mt-1">{tracked.infoRequestMessage}</p>
                    </div>
                  )}

                  {tracked.schedule && (
                    <div className="rounded-lg border border-brand-200 bg-brand-50/60 p-3 space-y-1">
                      <p className="font-bold text-brand-900">Scheduled Audition Session</p>
                      <p><strong>Date:</strong> {formatDate(tracked.schedule.date)}</p>
                      <p><strong>Time:</strong> {String(tracked.schedule.startTime).slice(0, 5)} &ndash; {String(tracked.schedule.endTime).slice(0, 5)}</p>
                      <p><strong>Venue / Link:</strong> {tracked.schedule.venue || tracked.schedule.meetingLink}</p>
                      {tracked.schedule.instructions && <p><strong>Notes:</strong> {tracked.schedule.instructions}</p>}
                    </div>
                  )}

                  {tracked.result?.published && (
                    <div className={`rounded-xl border p-4 ${tracked.result.decision === 'Successful' ? 'border-emerald-300 bg-emerald-50' : 'border-ink-200 bg-ink-50'}`}>
                      <p className="flex items-center gap-1.5 text-sm font-bold text-ink-900">
                        <Award size={16} className="text-brand-600" /> Official Audition Result
                      </p>
                      <p className="mt-1"><strong>Decision:</strong> {tracked.result.decision}</p>
                      <p><strong>Average Score:</strong> {tracked.result.averageScore}</p>
                      {tracked.result.recommendedVoice && <p><strong>Recommended Voice:</strong> {tracked.result.recommendedVoice}</p>}
                      {tracked.result.panelSummary && <p className="mt-1 text-ink-600">{tracked.result.panelSummary}</p>}
                    </div>
                  )}

                  <div className="space-y-2 rounded-lg border border-ink-200 p-3">
                    <p className="font-semibold text-ink-800">Attach Recording / Document</p>
                    <div className="flex gap-2">
                      <input type="file" accept="audio/*,video/*,image/*,.pdf" onChange={(e) => setExtraFile(e.target.files?.[0] || null)} className="input flex-1 py-1.5 text-[11px]" />
                      <button type="button" onClick={handleUploadExtra} disabled={!extraFile} className="btn-secondary btn-sm shrink-0">
                        <Upload size={13} /> Upload
                      </button>
                    </div>
                  </div>

                  {!['Successful', 'Unsuccessful', 'Withdrawn'].includes(tracked.status) && (
                    <button type="button" onClick={handleWithdraw} className="btn-ghost w-full text-xs text-red-600 hover:bg-red-50">
                      <XCircle size={14} /> Withdraw Application
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
