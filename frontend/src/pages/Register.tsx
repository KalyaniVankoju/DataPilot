
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Loader2,
  AlertCircle,
  Mail,
  Lock,
  User,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowLeft,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'
import AuthLayout from '../layouts/AuthLayout'

const inputClassName =
  'w-full rounded-xl border border-white/[0.08] bg-[#091122]/90 py-2 pl-10 pr-4 text-sm text-white outline-none transition-all duration-200 placeholder:text-slate-500 hover:border-white/[0.15] focus:border-blue-500/80 focus:ring-2 focus:ring-blue-500/20 focus:shadow-[0_0_16px_rgba(59,130,246,0.14)]'

export default function Register() {
  const navigate = useNavigate()
  const { register, verifyRegistration, resendVerification } = useAuth()

  const [step, setStep] = useState<'register' | 'verify'>('register')

  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [pendingEmail, setPendingEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [otp, setOtp] = useState('')

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)

  useEffect(() => {
    if (resendCooldown <= 0) return

    const timer = window.setTimeout(() => {
      setResendCooldown((current) => current - 1)
    }, 1000)

    return () => window.clearTimeout(timer)
  }, [resendCooldown])

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword

  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword

  const handleRegister = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()
    setError('')

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setIsSubmitting(true)

    try {
      const normalizedEmail = email.trim().toLowerCase()

      await register(username.trim(), normalizedEmail, password)

      setPendingEmail(normalizedEmail)
      setStep('verify')
      setResendCooldown(60)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create your account.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleVerify = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()
    setError('')

    if (otp.length !== 6) {
      setError('Enter the complete six-digit verification code.')
      return
    }

    setIsSubmitting(true)

    try {
      await verifyRegistration(pendingEmail, otp)
      navigate('/', { replace: true })
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Email verification failed.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResend = async () => {
    setError('')
    setIsSubmitting(true)

    try {
      await resendVerification(pendingEmail)
      setOtp('')
      setResendCooldown(60)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to resend verification code.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout footerText="Secure access to your personal DataPilot workspace.">
      {step === 'register' ? (
        <>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Create your account
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Register to access your personal workspace.
            </p>
          </div>

          <form onSubmit={handleRegister} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="username"
                className="mb-1 block text-xs font-medium uppercase tracking-wider text-slate-400"
              >
                Username
              </label>
              <div className="group relative">
                <User
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 transition-colors duration-200 group-focus-within:text-blue-400"
                />
                <input
                  id="username"
                  type="text"
                  required
                  minLength={3}
                  maxLength={100}
                  autoComplete="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="Choose a username"
                  className={inputClassName}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="email"
                className="mb-1 block text-xs font-medium uppercase tracking-wider text-slate-400"
              >
                Email address
              </label>
              <div className="group relative">
                <Mail
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 transition-colors duration-200 group-focus-within:text-blue-400"
                />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className={inputClassName}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1 block text-xs font-medium uppercase tracking-wider text-slate-400"
              >
                Password
              </label>
              <div className="group relative">
                <Lock
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 transition-colors duration-200 group-focus-within:text-blue-400"
                />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 8 characters"
                  className={`${inputClassName} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition-colors duration-150 hover:text-slate-300"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="mb-1 block text-xs font-medium uppercase tracking-wider text-slate-400"
              >
                Confirm password
              </label>
              <div className="group relative">
                <Lock
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 transition-colors duration-200 group-focus-within:text-blue-400"
                />
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Enter your password again"
                  className={`${inputClassName} pr-10 ${
                    passwordsMismatch
                      ? 'border-red-500/60 focus:border-red-500 focus:ring-red-500/20'
                      : passwordsMatch
                        ? 'border-emerald-500/50 focus:border-emerald-500 focus:ring-emerald-500/20'
                        : ''
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? 'Hide confirm password'
                      : 'Show confirm password'
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition-colors duration-150 hover:text-slate-300"
                >
                  {showConfirmPassword ? (
                    <EyeOff size={16} />
                  ) : (
                    <Eye size={16} />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-2.5 text-sm text-red-300">
                <AlertCircle
                  size={18}
                  className="mt-0.5 shrink-0 text-red-400"
                />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="group mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-500 py-2.5 text-sm font-semibold text-white shadow-[0_10px_30px_-8px_rgba(37,99,235,0.6),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_-8px_rgba(37,99,235,0.75),inset_0_1px_0_rgba(255,255,255,0.25)] hover:brightness-110 active:translate-y-0 disabled:pointer-events-none disabled:opacity-65"
            >
              {isSubmitting && <Loader2 size={18} className="animate-spin" />}
              <span>
                {isSubmitting ? 'Sending verification...' : 'Create account'}
              </span>
              {!isSubmitting && (
                <ArrowRight
                  size={17}
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                />
              )}
            </button>
          </form>

          <p className="mt-4 border-t border-white/[0.06] pt-3.5 text-center text-sm text-slate-400">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-medium text-blue-400 transition-colors duration-150 hover:text-blue-300"
            >
              Sign in
            </Link>
          </p>
        </>
      ) : (
        <>
          <div className="mb-5">
            <button
              type="button"
              onClick={() => {
                setStep('register')
                setError('')
                setOtp('')
              }}
              className="mb-5 flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-white"
            >
              <ArrowLeft size={16} />
              Back to registration
            </button>

            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
              <ShieldCheck size={25} />
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Verify your email
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              We've sent a six-digit verification code to
              <span className="mt-1 block font-medium text-blue-300">
                {pendingEmail}
              </span>
            </p>
          </div>

          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label
                htmlFor="otp"
                className="mb-2 block text-xs font-medium uppercase tracking-wider text-slate-400"
              >
                Verification code
              </label>

              <input
                id="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={otp}
                onChange={(event) =>
                  setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))
                }
                placeholder="000000"
                className="w-full rounded-xl border border-white/[0.08] bg-[#091122]/90 px-4 py-4 text-center text-2xl font-semibold tracking-[0.5em] text-white outline-none transition-all placeholder:text-slate-600 focus:border-blue-500/80 focus:ring-2 focus:ring-blue-500/20"
              />
              <p className="mt-2 text-xs text-slate-500">
                The verification code expires in 10 minutes.
              </p>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-2.5 text-sm text-red-300">
                <AlertCircle
                  size={18}
                  className="mt-0.5 shrink-0 text-red-400"
                />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || otp.length !== 6}
              className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-500 py-2.5 text-sm font-semibold text-white shadow-[0_10px_30px_-8px_rgba(37,99,235,0.6),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 disabled:pointer-events-none disabled:opacity-65"
            >
              {isSubmitting && <Loader2 size={18} className="animate-spin" />}
              <span>
                {isSubmitting ? 'Verifying...' : 'Verify email'}
              </span>
              {!isSubmitting && <ArrowRight size={17} />}
            </button>
          </form>

          <div className="mt-5 border-t border-white/[0.06] pt-4 text-center">
            <p className="text-sm text-slate-400">
              Didn't receive the code?
            </p>

            <button
              type="button"
              onClick={handleResend}
              disabled={isSubmitting || resendCooldown > 0}
              className="mt-2 text-sm font-medium text-blue-400 transition-colors hover:text-blue-300 disabled:cursor-not-allowed disabled:text-slate-500"
            >
              {resendCooldown > 0
                ? `Resend code in ${resendCooldown}s`
                : 'Resend verification code'}
            </button>
          </div>
        </>
      )}
    </AuthLayout>
  )
}
