import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { GoogleLogin } from '@react-oauth/google'
import {
  Loader2,
  AlertCircle,
  Mail,
  Lock,
  ArrowRight,
  Eye,
  EyeOff,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import AuthLayout from '../layouts/AuthLayout'

const inputClassName =
  'w-full rounded-xl border border-white/[0.08] bg-[#091122]/90 py-2.5 pl-10 pr-4 text-sm text-white outline-none transition-all duration-200 placeholder:text-slate-500 hover:border-white/[0.15] focus:border-blue-500/80 focus:ring-2 focus:ring-blue-500/20 focus:shadow-[0_0_16px_rgba(59,130,246,0.14)]'

export default function Login() {
  const navigate = useNavigate()
  const { login, googleLogin } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      await login(email, password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to log in. Try again.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleGoogleSuccess = async (credential: string) => {
    setError('')
    setIsGoogleSubmitting(true)

    try {
      await googleLogin(credential)
      navigate('/', { replace: true })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in failed. Please try again.'
      )
    } finally {
      setIsGoogleSubmitting(false)
    }
  }

  return (
    <AuthLayout footerText="Protected by encrypted session authentication.">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Welcome back
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Sign in to continue to your DataPilot workspace.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {/* Email */}
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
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

        {/* Password */}
        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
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
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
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

          <div className="mt-2 text-right">
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-blue-400 transition-colors hover:text-blue-300"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
            <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting || isGoogleSubmitting}
          className="group mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-500 py-3 text-sm font-semibold text-white shadow-[0_10px_30px_-8px_rgba(37,99,235,0.6),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_-8px_rgba(37,99,235,0.75),inset_0_1px_0_rgba(255,255,255,0.25)] hover:brightness-110 active:translate-y-0 disabled:pointer-events-none disabled:opacity-65"
        >
          {isSubmitting && <Loader2 size={18} className="animate-spin" />}
          <span>{isSubmitting ? 'Signing in...' : 'Sign in'}</span>
          {!isSubmitting && (
            <ArrowRight
              size={17}
              className="transition-transform duration-200 group-hover:translate-x-0.5"
            />
          )}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-white/[0.08]" />
        <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
          or continue with
        </span>
        <div className="h-px flex-1 bg-white/[0.08]" />
      </div>

      <div className="flex min-h-[42px] justify-center">
        {isGoogleSubmitting ? (
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Loader2 size={17} className="animate-spin" />
            Signing in with Google...
          </div>
        ) : (
          <GoogleLogin
            onSuccess={(response) => {
              if (response.credential) {
                void handleGoogleSuccess(response.credential)
              } else {
                setError('Google did not return a valid credential.')
              }
            }}
            onError={() => {
              setError('Google sign-in was unsuccessful. Please try again.')
            }}
            theme="filled_black"
            shape="rectangular"
            size="large"
            text="continue_with"
            width="320"
            useOneTap={false}
          />
        )}
      </div>

      <p className="mt-6 border-t border-white/[0.06] pt-5 text-center text-sm text-slate-400">
        Don&apos;t have an account?{' '}
        <Link
          to="/register"
          className="font-medium text-blue-400 transition-colors hover:text-blue-300"
        >
          Create account
        </Link>
      </p>
    </AuthLayout>
  )
}