import { useCallback, useEffect, useState } from 'react'
import { GoogleLogin, type CredentialResponse } from '@react-oauth/google'
import {
  User,
  Mail,
  ShieldCheck,
  Globe,
  Link2,
  LockKeyhole,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

export default function Account() {
  const { user } = useAuth()

  const [copied, setCopied] = useState(false)
  const [googleConnected, setGoogleConnected] = useState(false)
  const [statusLoading, setStatusLoading] = useState(true)
  const [linking, setLinking] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const fetchGoogleStatus = useCallback(async () => {
    setStatusLoading(true)

    try {
      const result = await api.getGoogleStatus()
      setGoogleConnected(result.connected)
    } catch {
      setError('Unable to check Google connection status.')
    } finally {
      setStatusLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchGoogleStatus()
  }, [fetchGoogleStatus])

  const copyUserId = async () => {
    if (!user?.user_id) return

    try {
      await navigator.clipboard.writeText(user.user_id)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  const handleGoogleLink = async (
    credentialResponse: CredentialResponse,
  ) => {
    if (!credentialResponse.credential) {
      setError('Google authentication did not return a valid credential.')
      return
    }

    setError('')
    setSuccess('')
    setLinking(true)

    try {
      await api.googleLink(credentialResponse.credential)
      setGoogleConnected(true)
      setSuccess('Your Google account has been connected successfully.')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect your Google account.',
      )
    } finally {
      setLinking(false)
    }
  }

  const initials =
    user?.username?.slice(0, 2).toUpperCase() || 'U'

  return (
    <div className="mx-auto max-w-5xl space-y-7 px-5 py-7 md:px-8">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-indigo-400">
          Workspace settings
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-white">
          Account
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage your profile, connected accounts, and security.
        </p>
      </div>

      {/* Profile */}
      <section className="rounded-2xl border border-[#253047] bg-[#111827] p-6">
        <div className="mb-6 flex items-center gap-2">
          <User size={17} className="text-indigo-400" />
          <h2 className="text-sm font-semibold text-white">
            Profile information
          </h2>
        </div>

        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-indigo-500/20 bg-indigo-500/10 text-xl font-semibold text-indigo-300">
            {initials}
          </div>

          <div>
            <h3 className="text-lg font-semibold text-white">
              {user?.username || 'User'}
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              DataPilot account
            </p>
          </div>
        </div>

        <div className="mt-7 grid gap-5 border-t border-[#253047] pt-6 sm:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs text-gray-500">
              <User size={14} />
              Username
            </div>
            <p className="text-sm font-medium text-gray-200">
              {user?.username || '—'}
            </p>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-2 text-xs text-gray-500">
              <Mail size={14} />
              Email address
            </div>
            <p className="break-all text-sm font-medium text-gray-200">
              {user?.email || '—'}
            </p>
          </div>

          <div className="sm:col-span-2">
            <div className="mb-2 flex items-center gap-2 text-xs text-gray-500">
              <ShieldCheck size={14} />
              Account ID
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <code className="break-all text-xs text-gray-400">
                {user?.user_id || '—'}
              </code>

              <button
                type="button"
                onClick={copyUserId}
                className="flex items-center gap-1.5 text-xs text-indigo-400 transition hover:text-indigo-300"
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? 'Copied' : 'Copy ID'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Connected accounts */}
      <section className="rounded-2xl border border-[#253047] bg-[#111827] p-6">
        <div className="mb-5 flex items-center gap-2">
          <Link2 size={17} className="text-indigo-400" />
          <h2 className="text-sm font-semibold text-white">
            Connected accounts
          </h2>
        </div>

        <div className="flex flex-col gap-4 rounded-xl border border-[#253047] bg-[#0e1422] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#253047] bg-[#182235]">
              <Globe size={21} className="text-gray-200" />
            </div>

            <div>
              <p className="text-sm font-medium text-white">
                Google
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Google account authentication
              </p>
            </div>
          </div>

          {statusLoading ? (
            <span className="flex items-center gap-2 text-xs text-gray-400">
              <Loader2 size={14} className="animate-spin" />
              Checking status...
            </span>
          ) : googleConnected ? (
            <span className="flex w-fit items-center gap-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-400">
              <CheckCircle2 size={14} />
              Connected
            </span>
          ) : (
            <span className="w-fit rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-400">
              Not connected
            </span>
          )}
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {success && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-400">
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            <p>{success}</p>
          </div>
        )}

        {!statusLoading && !googleConnected && (
          <div className="mt-5">
            <p className="mb-3 text-xs leading-5 text-gray-500">
              Connect the Google account associated with your DataPilot
              email address to enable Google sign-in for this account.
            </p>

            <div className={linking ? 'pointer-events-none opacity-60' : ''}>
              <GoogleLogin
                onSuccess={handleGoogleLink}
                onError={() => {
                  setError('Google authentication was unsuccessful.')
                }}
                text="continue_with"
                shape="rectangular"
                theme="filled_black"
                size="large"
              />
            </div>

            {linking && (
              <p className="mt-3 flex items-center gap-2 text-xs text-gray-400">
                <Loader2 size={14} className="animate-spin" />
                Connecting your Google account...
              </p>
            )}
          </div>
        )}

        {googleConnected && (
          <p className="mt-4 text-xs leading-5 text-gray-500">
            Your Google account is linked to this DataPilot account.
            You can use Google sign-in to access your workspace.
          </p>
        )}
      </section>

      {/* Security */}
      <section className="rounded-2xl border border-[#253047] bg-[#111827] p-6">
        <div className="mb-4 flex items-center gap-2">
          <LockKeyhole size={17} className="text-indigo-400" />
          <h2 className="text-sm font-semibold text-white">
            Account security
          </h2>
        </div>

        <p className="text-sm leading-6 text-gray-400">
          Your account uses DataPilot authentication and protected
          API access. Authentication tokens are used to authorize
          requests to your workspace.
        </p>
      </section>
    </div>
  )
}
