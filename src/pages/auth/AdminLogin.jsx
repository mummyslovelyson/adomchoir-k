import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { images } from '../../lib/images'
import Logo from '../../components/ui/Logo'
import { useAuthStore, useNotificationStore, getRoleLabel } from '../../lib/authStore'
import { getWorkspaceBase } from '../../lib/workspaces'
import { zodResolver } from '../../lib/zodResolver'

const adminLoginSchema = z.object({
  identifier: z.string().min(3, 'Enter your email address or phone number'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

export default function AdminLogin() {
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)
  const verifyMfa = useAuthStore((s) => s.verifyMfa)
  const logout = useAuthStore((s) => s.logout)
  const loading = useAuthStore((s) => s.loading)
  const pushToast = useNotificationStore((s) => s.push)

  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState('')
  const [mfaChallenge, setMfaChallenge] = useState(null)
  const [otpInput, setOtpInput] = useState('')

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(adminLoginSchema),
  })

  const onSubmit = async (data) => {
    setError('')
    const res = await login(data.identifier, data.password, 'admin')
    if (!res.ok) {
      setError(res.error)
      return
    }
    if (res.mfaRequired) {
      setMfaChallenge({ challengeToken: res.challengeToken })
      pushToast('Enter the verification code sent to your executive email/phone.', 'info')
      return
    }
    if (res.user.role === 'member') {
      logout()
      setError('This portal is reserved for Choir Executives and System Administrators. Please sign in via the Member Login page.')
      return
    }
    pushToast(`Signed in as ${res.user.name} (${getRoleLabel(res.user.role)}).`, 'success')
    navigate(getWorkspaceBase(res.user.role))
  }

  const handleVerifyMfa = async (e) => {
    e.preventDefault()
    setError('')
    if (!mfaChallenge) return
    const res = await verifyMfa(mfaChallenge.challengeToken, otpInput.trim())
    if (!res.ok) {
      setError(res.error)
      return
    }
    if (res.user.role === 'member') {
      logout()
      setError('This portal is reserved for Choir Executives and System Administrators.')
      return
    }
    pushToast(`Signed in as ${res.user.name}.`, 'success')
    navigate(getWorkspaceBase(res.user.role))
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-ink-950 px-4 py-10">
      <img
        src={images.hero}
        alt="Adom Choir Kumasi"
        className="fixed inset-0 h-full w-full object-cover object-center"
      />
      <div className="fixed inset-0 bg-ink-950/70" />

      <div className="relative z-10 w-full max-w-md">
        <div className="rounded-xl border border-ink-200 bg-white p-6 shadow-2xl sm:p-8">
          <div className="mb-6 flex flex-col items-center border-b border-ink-100 pb-5 text-center">
            <Link to="/" aria-label="Adom Choir Home" className="mb-4 inline-flex">
              <Logo size="lg" />
            </Link>
            <h1 className="text-xl font-bold text-ink-900">Executive &amp; Staff Login</h1>
            <p className="mt-1 text-sm text-ink-500">
              Sign in to your role-based workspace &mdash; administrators, executives and committee officers.
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {mfaChallenge ? (
            <form onSubmit={handleVerifyMfa} className="space-y-4">
              <div className="flex items-center gap-2 text-brand-700">
                <ShieldCheck size={19} />
                <h2 className="font-semibold text-ink-900">Verification Code</h2>
              </div>
              <p className="text-xs text-ink-500">
                Enter the 6-digit code sent to your email or phone.
              </p>
              <input
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                className="input text-center text-lg tracking-[0.3em]"
                placeholder="000000"
                maxLength={6}
              />
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Verifying...' : 'Verify & Continue'}
              </button>
              <button type="button" onClick={() => setMfaChallenge(null)} className="btn-ghost w-full text-xs">
                Back to Sign In
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="label">Email or Phone</label>
                <input
                  {...register('identifier')}
                  className="input"
                  placeholder="admin@adomchoirgh.com"
                  autoComplete="username"
                />
                {errors.identifier && <p className="mt-1 text-xs text-red-600">{errors.identifier.message}</p>}
              </div>

              <div>
                <label className="label">Password</label>
                <div className="relative">
                  <input
                    {...register('password')}
                    type={showPass ? 'text' : 'password'}
                    className="input pr-10"
                    placeholder="Enter password"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-700"
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-ink-100 pt-4 text-center text-xs text-ink-500">
            <Link to="/" className="hover:text-ink-800 hover:underline">
              Back to Adom Choir website
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
