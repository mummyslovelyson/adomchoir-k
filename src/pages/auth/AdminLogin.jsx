import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { images } from '../../lib/images'
import Logo from '../../components/ui/Logo'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { getWorkspaceBase } from '../../lib/workspaces'
import { zodResolver } from '../../lib/zodResolver'

const adminLoginSchema = z.object({
  identifier: z.string().min(3, 'Enter your email address or phone number.'),
  password: z.string().min(6, 'Enter at least six characters.'),
})

// The administrator portal is for administrators only. Every other role
// (finance, leadership and the other offices) signs in through the main page.
const ADMIN_ROLES = ['admin', 'superadmin']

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
      return
    }
    if (!ADMIN_ROLES.includes(res.user.role)) {
      logout()
      setError('Only administrators can sign in here. Please use the main sign-in page.')
      return
    }
    pushToast(`Welcome, ${res.user.name}.`, 'success')
    navigate(getWorkspaceBase(res.user.role))
  }

  const handleVerifyMfa = async (e) => {
    e.preventDefault()
    setError('')
    if (!mfaChallenge) return
    if (!/^\d{6}$/.test(otpInput.trim())) {
      setError('Enter all six digits of your code.')
      return
    }
    const res = await verifyMfa(mfaChallenge.challengeToken, otpInput.trim())
    if (!res.ok) {
      setError(res.error)
      return
    }
    if (!ADMIN_ROLES.includes(res.user.role)) {
      logout()
      setError('Only administrators can sign in here. Please use the main sign-in page.')
      return
    }
    pushToast(`Welcome, ${res.user.name}.`, 'success')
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
            <h1 className="text-xl font-bold text-ink-900">Admin sign-in</h1>
            {!mfaChallenge && <p className="mt-1 text-sm text-ink-500">For administrators only</p>}
          </div>

          {error && (
            <div role="alert" className="mb-4 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-700">
              {error}
            </div>
          )}

          {mfaChallenge ? (
            <form onSubmit={handleVerifyMfa} className="space-y-4">
              <div className="flex items-center gap-2 text-brand-700">
                <ShieldCheck size={19} />
                <h2 className="font-semibold text-ink-900">Check your email or phone</h2>
              </div>
              <p className="text-xs text-ink-500">
                Enter the six-digit code we sent you.
              </p>
              <input
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                className="input text-center text-lg tracking-[0.3em]"
                placeholder="Six-digit code"
                aria-label="Six-digit sign-in code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
              />
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Checking code…' : 'Sign in'}
              </button>
              <button type="button" onClick={() => { setMfaChallenge(null); setOtpInput(''); setError('') }} className="btn-ghost w-full text-xs">
                Back to sign-in
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="label" htmlFor="admin-identifier">Email or phone number</label>
                <input
                  {...register('identifier')}
                  className="input"
                  id="admin-identifier"
                  autoComplete="username"
                />
                {errors.identifier && <p className="mt-1 text-xs text-brand-600">{errors.identifier.message}</p>}
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label className="label" htmlFor="admin-password">Password</label>
                </div>
                <div className="relative">
                  <input
                    {...register('password')}
                    type={showPass ? 'text' : 'password'}
                    className="input pr-10"
                    id="admin-password"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-700"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && <p className="mt-1 text-xs text-brand-600">{errors.password.message}</p>}
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-ink-100 pt-4 text-center text-xs text-ink-500">
            <Link to="/login" className="mr-4 font-semibold text-brand-700 hover:underline">Main sign-in</Link>
            <Link to="/" className="hover:text-ink-800 hover:underline">
              Back to the choir website
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
