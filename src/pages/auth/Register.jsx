import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { UserPlus, CheckCircle2, ShieldCheck, ArrowLeft, Search } from 'lucide-react'
import { getDB } from '../../lib/db'
import { images } from '../../lib/images'
import { authApi, getApiError } from '../../lib/api'
import { useNotificationStore } from '../../lib/authStore'
import { zodResolver } from '../../lib/zodResolver'
import Badge from '../../components/ui/Badge'
import PhotoCaptureField from '../../components/ui/PhotoCaptureField'

export default function Register() {
  const db = getDB()
  const settings = db.settings || {}
  const mandatory = settings.mandatoryFields || {}
  const voiceOptions = (db.cms?.voiceSections || []).map((v) => v.name)
  const voices = voiceOptions.length ? voiceOptions : ['Soprano', 'Alto', 'Tenor', 'Bass']
  const pushToast = useNotificationStore((s) => s.push)

  const [step, setStep] = useState('form') // form | otp | done
  const [pendingData, setPendingData] = useState(null)
  const [otpInput, setOtpInput] = useState('')
  const [photoPreview, setPhotoPreview] = useState('')
  const [lookupEmail, setLookupEmail] = useState('')
  const [lookupAction, setLookupAction] = useState('')
  const [lookupCode, setLookupCode] = useState('')
  const [checking, setChecking] = useState(false)
  const [lookupApp, setLookupApp] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const schema = z.object({
    name: z.string().min(3, 'Full name is required'),
    email: z.string().email('Valid email address is required'),
    phone: z.string().min(9, 'Valid phone number is required'),
    gender: mandatory.gender ? z.string().min(1, 'Gender is required') : z.string().optional(),
    dob: mandatory.dob ? z.string().min(1, 'Date of birth is required') : z.string().optional(),
    address: mandatory.address ? z.string().min(3, 'Residential address is required') : z.string().optional(),
    emergencyContact: mandatory.emergencyContact ? z.string().min(5, 'Emergency contact is required') : z.string().optional(),
    voice: z.string().min(1, 'Preferred voice section is required'),
    instruments: z.string().optional(),
    experience: z.string().min(3, 'Please describe your musical background'),
    interests: z.string().optional(),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: 'You must accept the privacy and membership terms' }) }),
  })

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { voice: voices[0], gender: '' },
  })

  if (settings.registrationOpen === false) {
    return (
      <div className="bg-ink-50 px-4 py-16 text-center">
        <div className="card mx-auto max-w-md p-8">
          <h1 className="text-2xl font-bold">Membership applications are closed</h1>
          <p className="mt-2 text-sm text-ink-500">
            Please contact our secretary if you’d like to know when you can apply.
          </p>
          <Link to="/" className="btn-primary mt-6">Back to Home</Link>
        </div>
      </div>
    )
  }

  const onFormSubmit = async (data) => {
    setSubmitting(true)
    try {
      await authApi.sendOtp(data.email.trim().toLowerCase(), 'registration', data.phone?.trim(), data.name?.trim())
      setPendingData({ ...data, photo: photoPreview })
      setStep('otp')
      pushToast(`Verification code sent to ${data.email}.`, 'info')
    } catch (err) {
      pushToast(getApiError(err, 'Unable to send verification code.'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const verifyOtpAndSubmit = async (e) => {
    e.preventDefault()
    if (!pendingData || !otpInput.trim()) {
      pushToast('Enter the verification code sent to your email.', 'error')
      return
    }
    setSubmitting(true)
    try {
      const payload = {
        name: pendingData.name,
        email: pendingData.email.toLowerCase(),
        phone: pendingData.phone,
        gender: pendingData.gender || 'Not specified',
        dob: pendingData.dob || '',
        address: pendingData.address || '',
        emergencyContact: pendingData.emergencyContact || '',
        voice: pendingData.voice,
        instruments: pendingData.instruments || 'None',
        experience: pendingData.experience,
        interests: pendingData.interests || '',
        photo: pendingData.photo || '',
        password: pendingData.password,
      }
      await authApi.registerApplication(payload, otpInput.trim())
      setStep('done')
      pushToast('We’ve received your application.', 'success')
    } catch (err) {
      pushToast(getApiError(err, 'Unable to verify code or submit application.'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const requestCode = async (action) => {
    setChecking(true)
    try {
      await authApi.requestApplicationCode(lookupEmail.trim().toLowerCase(), action)
      setLookupAction(action)
      setLookupCode('')
      setLookupApp(null)
      pushToast('Check your email for a six-digit code.', 'info')
    } catch (err) {
      pushToast(getApiError(err), 'error')
    } finally {
      setChecking(false)
    }
  }

  const checkApplicationStatus = async (e) => {
    e.preventDefault()
    if (!lookupAction) return requestCode('status')
    setChecking(true)
    try {
      const res = await authApi.lookupApplication(lookupEmail.trim().toLowerCase(), lookupAction, lookupCode)
      setLookupApp(res?.application || 'none')
      setLookupAction('')
      setLookupCode('')
    } catch (err) {
      pushToast(getApiError(err), 'error')
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="relative overflow-hidden bg-ink-950 px-4 py-10 lg:py-14">
      <img
        src={images.about}
        alt="Adom Choir Kumasi"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="absolute inset-0 bg-ink-950/75" />

      <div className="relative z-10 mx-auto max-w-2xl space-y-6">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-300">Membership</p>
          <h1 className="mt-2 text-3xl font-bold text-white">Membership Registration</h1>
          <p className="mt-1 text-sm text-ink-200">Tell us a little about yourself and the music you’ve sung before.</p>
        </div>

        <div className="rounded-xl border border-ink-200/80 bg-white p-6 shadow-xl sm:p-8">
          {step === 'done' && (
            <div className="py-8 text-center">
              <CheckCircle2 size={52} className="mx-auto text-accent-700" />
              <h2 className="mt-4 text-2xl font-bold">Application Submitted!</h2>
              <p className="mt-2 text-sm text-ink-600">
                Thank you, <strong>{pendingData?.name}</strong>. Our Membership Officer will review your application. You can check its progress here with your email address.
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <Link to="/" className="btn-secondary">Return Home</Link>
                <Link to="/login" className="btn-primary">Go to Login</Link>
              </div>
            </div>
          )}

          {step === 'otp' && (
            <form onSubmit={verifyOtpAndSubmit} className="space-y-5 py-4 text-center">
              <ShieldCheck size={44} className="mx-auto text-brand-600" />
              <h2 className="text-xl font-bold">Verify Your Email</h2>
              <p className="text-sm text-ink-500">
                We sent a six-digit code to <strong>{pendingData?.email}</strong>.
              </p>
              <input
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                maxLength={6}
                placeholder="Enter 6-digit code"
                className="input mx-auto max-w-xs text-center text-xl tracking-[0.35em]"
              />
              <div className="flex justify-center gap-3">
                <button type="button" onClick={() => setStep('form')} className="btn-secondary">
                  <ArrowLeft size={15} /> Edit Details
                </button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? 'Submitting...' : 'Verify & Submit Application'}
                </button>
              </div>
            </form>
          )}

          {step === 'form' && (
            <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-5">

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">Full Name *</label>
                  <input {...register('name')} className="input" placeholder="Full Name" />
                  {errors.name && <p className="mt-1 text-xs text-brand-600">{errors.name.message}</p>}
                </div>
                <div>
                  <label className="label">Email Address *</label>
                  <input {...register('email')} type="email" className="input" placeholder="Email address" />
                  {errors.email && <p className="mt-1 text-xs text-brand-600">{errors.email.message}</p>}
                </div>
                <div>
                  <label className="label">Phone Number *</label>
                  <input {...register('phone')} className="input" placeholder="Phone number" />
                  {errors.phone && <p className="mt-1 text-xs text-brand-600">{errors.phone.message}</p>}
                </div>
                <div>
                  <label className="label">Gender {mandatory.gender ? '*' : '(Optional)'}</label>
                  <select {...register('gender')} className="input">
                    <option value="">Select gender</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                  {errors.gender && <p className="mt-1 text-xs text-brand-600">{errors.gender.message}</p>}
                </div>
                <div>
                  <label className="label">Date of Birth {mandatory.dob ? '*' : '(Optional)'}</label>
                  <input {...register('dob')} type="date" className="input" />
                  {errors.dob && <p className="mt-1 text-xs text-brand-600">{errors.dob.message}</p>}
                </div>
                <div>
                  <label className="label">Preferred Voice Section *</label>
                  <select {...register('voice')} className="input">
                    {voices.map((v) => <option key={v} value={v}>{v}</option>)}
                    <option value="Undecided">Not Sure (Assess at Audition)</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">Residential Address {mandatory.address ? '*' : '(Optional)'}</label>
                  <input {...register('address')} className="input" placeholder="Residential address" />
                  {errors.address && <p className="mt-1 text-xs text-brand-600">{errors.address.message}</p>}
                </div>
                <div>
                  <label className="label">Emergency Contact {mandatory.emergencyContact ? '*' : '(Optional)'}</label>
                  <input {...register('emergencyContact')} className="input" placeholder="Contact name and phone" />
                  {errors.emergencyContact && <p className="mt-1 text-xs text-brand-600">{errors.emergencyContact.message}</p>}
                </div>
              </div>

              <div>
                <label className="label">Musical Instruments Played</label>
                <input {...register('instruments')} className="input" placeholder="Instruments played (if any)" />
              </div>

              <PhotoCaptureField
                value={photoPreview}
                onChange={setPhotoPreview}
                label="Your photo"
                hint="Choose a photo or take one with your camera."
              />

              <div>
                <label className="label">Previous Musical Experience *</label>
                <textarea {...register('experience')} rows={3} className="input" placeholder="Previous choir or musical experience" />
                {errors.experience && <p className="mt-1 text-xs text-brand-600">{errors.experience.message}</p>}
              </div>

              <div>
                <label className="label">Account Password *</label>
                <input {...register('password')} type="password" className="input" placeholder="Minimum 8 characters" />
                {errors.password && <p className="mt-1 text-xs text-brand-600">{errors.password.message}</p>}
              </div>

              <label className="flex items-start gap-2.5 text-sm text-ink-600">
                <input type="checkbox" {...register('acceptTerms')} className="mt-1 rounded border-ink-300 text-brand-600 focus:ring-brand-500" />
                <span>
                  I accept Adom Choir&apos;s <Link to="/terms" className="text-brand-700 underline">membership terms</Link> and{' '}
                  <Link to="/privacy" className="text-brand-700 underline">privacy policy</Link>.
                </span>
              </label>
              {errors.acceptTerms && <p className="text-xs text-brand-600">{errors.acceptTerms.message}</p>}

              <button type="submit" disabled={submitting} className="btn-primary w-full">
                <UserPlus size={16} /> {submitting ? 'Sending Verification...' : 'Continue to Verification'}
              </button>

              <p className="text-center text-sm text-ink-500">
                Already a member? <Link to="/login" className="font-semibold text-brand-700 hover:underline">Sign In</Link>
              </p>
            </form>
          )}
        </div>

        {/* Application Status Checker */}
        <div className="rounded-xl border border-ink-200/80 bg-white p-5 shadow-xl">
          <h3 className="flex items-center gap-2 text-sm font-bold text-ink-900">
            <Search size={15} className="text-brand-600" /> Already applied?
          </h3>
          <form onSubmit={checkApplicationStatus} className="mt-3 flex flex-wrap gap-2">
            <input
              type="email"
              value={lookupEmail}
              required disabled={checking}
              onChange={(e) => {
                setLookupEmail(e.target.value)
                setLookupApp(null)
                setLookupAction('')
                setLookupCode('')
              }}
              className="input flex-1 py-2 text-sm"
              placeholder="Enter applicant email address"
            />
            {lookupAction && (
              <input className="input" inputMode="numeric" autoComplete="one-time-code" required
                aria-label="Email verification code" placeholder="Six-digit email code" pattern="[0-9]{6}"
                value={lookupCode} onChange={e => setLookupCode(e.target.value)} />
            )}
            <button type="submit" disabled={checking} className="btn-secondary btn-sm">
              {lookupAction === 'withdraw' ? 'Confirm withdrawal' : lookupAction ? 'Check status' : 'Email me a code'}
            </button>
            {lookupAction && <button type="button" disabled={checking} className="btn-ghost btn-sm"
              onClick={() => requestCode(lookupAction)}>Resend code</button>}
          </form>
          {lookupApp === 'none' && <p className="mt-2 text-xs text-brand-600">We couldn’t find an application under that email address.</p>}
          {lookupApp && lookupApp !== 'none' && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-ink-50 p-3 text-xs">
              <div>
                <p className="font-semibold text-ink-900">{lookupApp.name} ({lookupApp.voice})</p>
                <p className="text-ink-500">Submitted: {lookupApp.submitted}{lookupApp.auditionDate ? ` · Audition: ${lookupApp.auditionDate}` : ''}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge status={lookupApp.status} />
                {!['Approved', 'Rejected', 'Withdrawn'].includes(lookupApp.status) && (
                  <button disabled={checking} onClick={() => requestCode('withdraw')} className="text-brand-600 hover:underline">Withdraw</button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
