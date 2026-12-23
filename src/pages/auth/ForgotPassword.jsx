import { useState } from 'react'
import { Link } from 'react-router-dom'
import { KeyRound, CheckCircle2, ArrowLeft } from 'lucide-react'
import { images } from '../../lib/images'
import { authApi, getApiError } from '../../lib/api'
import { useNotificationStore } from '../../lib/authStore'

export default function ForgotPassword() {
  const pushToast = useNotificationStore((s) => s.push)
  const [step, setStep] = useState('request') // request | reset | done
  const [identifier, setIdentifier] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const requestReset = async (e) => {
    e?.preventDefault()
    if (!identifier.trim()) return
    setError('')
    setSubmitting(true)
    try {
      await authApi.requestPasswordReset(identifier.trim())
      setStep('reset')
      pushToast('If we found your account, we sent you a reset code.', 'info')
    } catch (err) {
      setError(getApiError(err, 'Unable to send password reset code.'))
    } finally {
      setSubmitting(false)
    }
  }

  const completeReset = async (e) => {
    e.preventDefault()
    setError('')
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.')
      return
    }
    setSubmitting(true)
    try {
      await authApi.resetPassword(identifier.trim(), otp.trim(), newPassword)
      setStep('done')
      pushToast('Your new password is ready to use.', 'success')
    } catch (err) {
      setError(getApiError(err, 'Unable to reset password.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center overflow-hidden bg-ink-950 px-4 py-12 lg:py-16">
      <img
        src={images.album1}
        alt="Adom Choir Kumasi"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="absolute inset-0 bg-ink-950/75" />

      <div className="relative z-10 mx-auto w-full max-w-md">
        <div className="mb-7 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-300">Account Recovery</p>
          <h1 className="mt-2 text-2xl font-bold text-white">Reset Your Password</h1>
          <p className="mt-1 text-sm text-ink-200">Enter the email address or phone number you use to sign in.</p>
        </div>

        <div className="rounded-xl border border-ink-200/80 bg-white p-6 shadow-xl sm:p-8">
          {error && (
            <div className="mb-4 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-700">
              {error}
            </div>
          )}

          {step === 'request' && (
            <form onSubmit={requestReset} className="space-y-4">
              <div>
                <label className="label">Email Address or Phone Number</label>
                <input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="input"
                  placeholder="Email address or phone"
                  required
                />
              </div>
              <button type="submit" disabled={submitting} className="btn-primary w-full">
                <KeyRound size={16} /> {submitting ? 'Sending code…' : 'Send reset code'}
              </button>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={completeReset} className="space-y-4">
              <p className="text-xs text-ink-500">
                Check your email or text messages for the six-digit code for <strong>{identifier}</strong>.
              </p>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-sm font-medium text-ink-700">Reset code</label>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => requestReset()}
                    className="text-xs font-medium text-brand-700 hover:underline disabled:opacity-50"
                  >
                    Resend code
                  </button>
                </div>
                <input
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="input text-center text-lg tracking-[0.3em]"
                  placeholder="000000"
                  maxLength={6}
                  required
                />
              </div>
              <div>
                <label className="label">New Password</label>
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="input" placeholder="Minimum 8 characters" required />
              </div>
              <button type="submit" disabled={submitting} className="btn-primary w-full">
                {submitting ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          )}

          {step === 'done' && (
            <div className="py-4 text-center">
              <CheckCircle2 size={44} className="mx-auto text-accent-700" />
              <h2 className="mt-3 text-xl font-bold">Password Updated</h2>
              <p className="mt-1 text-sm text-ink-500">You can now sign in with your new password.</p>
              <Link to="/login" className="btn-primary mt-5 w-full">Return to Login</Link>
            </div>
          )}

          <div className="mt-6 border-t border-ink-100 pt-4 text-center">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-900">
              <ArrowLeft size={14} /> Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
