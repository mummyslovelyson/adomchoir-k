import InstallApp from '../../components/InstallApp.jsx'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '../../lib/zodResolver'
import { z } from 'zod'
import { LogIn, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import Logo from '../../components/ui/Logo'
import { images } from '../../lib/images'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { getWorkspaceBase } from '../../lib/workspaces'

const loginSchema = z.object({
  identifier: z.string().min(3, 'Enter your email address or phone number'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

export default function Login() {
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)
  const verifyMfa = useAuthStore((s) => s.verifyMfa)
  const loading = useAuthStore((s) => s.loading)
  const pushToast = useNotificationStore((s) => s.push)

  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState('')
  const [mfaChallenge, setMfaChallenge] = useState(null)
  const [otpInput, setOtpInput] = useState('')

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data) => {
    setError('')
    const res = await login(data.identifier, data.password, 'member')
    if (!res.ok) {
      setError(res.error)
      return
    }
    if (res.mfaRequired) {
      setMfaChallenge({ challengeToken: res.challengeToken })
      pushToast('Enter the verification code sent to your email/phone.', 'info')
      return
    }
    pushToast(`Welcome back, ${res.user.name}!`, 'success')
    navigate(res.user.role === 'member' ? '/member' : getWorkspaceBase(res.user.role))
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
    pushToast(`Welcome back, ${res.user.name}!`, 'success')
    navigate(res.user.role === 'member' ? '/member' : getWorkspaceBase(res.user.role))
  }

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center overflow-hidden bg-ink-950 px-4 py-6 sm:py-10">
      <img
        src={images.hero2}
        alt=""
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="absolute inset-0 bg-ink-950/65" />

      <div className="relative z-10 mx-auto w-full max-w-md">
        <div className="rounded-xl border-t-4 border-accent-500 bg-white px-5 py-6 shadow-xl sm:p-8">
          <div className="mb-6 text-center">
            <Link to="/" className="inline-flex rounded-md text-left focus-visible:outline-brand-600" aria-label="Adom Choir Kumasi home">
              <Logo size="lg" />
            </Link>
            <h1 className="mt-4 text-2xl font-bold text-ink-950">Member sign-in</h1>
            <p className="mt-1 text-sm text-ink-600">Check rehearsal dates, practise your part and see your dues.</p>
          </div>
          {error && (
            <div className="mb-4 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-700">
              {error}
            </div>
          )}

          {mfaChallenge ? (
            <form onSubmit={handleVerifyMfa} className="space-y-4">
              <div className="flex items-center gap-2 text-brand-700">
                <ShieldCheck size={20} />
                <h2 className="font-semibold">Check your email or phone</h2>
              </div>
              <p className="text-xs text-ink-500">
                Enter the six-digit code we sent you.
              </p>
              <input
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                className="input text-center text-lg tracking-[0.3em]"
                placeholder="000000"
                maxLength={6}
              />
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Verifying...' : 'Verify & Sign In'}
              </button>
              <button type="button" onClick={() => setMfaChallenge(null)} className="btn-ghost w-full text-xs">
                Back to login
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="label">Email Address or Phone Number</label>
                <input {...register('identifier')} className="input" placeholder="Email address or phone" />
                {errors.identifier && <p className="mt-1 text-xs text-brand-600">{errors.identifier.message}</p>}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-sm font-medium text-ink-700">Password</label>
                  <Link to="/forgot-password" className="text-xs font-medium text-brand-700 hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    {...register('password')}
                    type={showPass ? 'text' : 'password'}
                    className="input pr-10"
                    placeholder="Enter your password"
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
                {errors.password && <p className="mt-1 text-xs text-brand-600">{errors.password.message}</p>}
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full">
                <LogIn size={16} /> {loading ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-ink-100 pt-5 text-center text-sm text-ink-500">
            <InstallApp className="text-brand-700 mb-3" />
            <p>
              Want to join Adom Choir?{' '}
              <Link to="/register" className="font-semibold text-brand-700 hover:underline">
                Apply for Membership
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
