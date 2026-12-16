import { useState, type FormEvent } from 'react'
import { Leaf, Lock, Mail, User } from 'lucide-react'
import { usePlanner } from '../context/PlannerContext'

export function AuthScreen() {
  const { signIn, signUp } = usePlanner()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setLoading(true)
    try {
      if (mode === 'signin') {
        await signIn(email.trim(), password)
      } else {
        if (!fullName.trim()) {
          throw new Error('Please enter your full name.')
        }
        const res = await signUp(email.trim(), password, fullName.trim())
        if (res.needsEmailConfirm) {
          setInfo('Account created. Check your inbox to confirm your email, then sign in.')
          setMode('signin')
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F7EF] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E4D9] bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0C383B] text-white">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B68A50]">
              Ayuryoga International
            </p>
            <h1 className="text-xl font-semibold text-[#0C383B]">Social Media Planner</h1>
          </div>
        </div>

        <p className="mt-4 text-sm text-[#5B6B68]">
          {mode === 'signin'
            ? 'Sign in to manage monthly calendars, weekly production tasks, assets, and publishing.'
            : 'Create your Digital Marketing Manager account.'}
        </p>

        <div className="mt-6 flex rounded-xl bg-[#F7F7EF] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('signin')
              setError(null)
            }}
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
              mode === 'signin' ? 'bg-white text-[#0C383B] shadow-xs' : 'text-[#5B6B68]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup')
              setError(null)
            }}
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
              mode === 'signup' ? 'bg-white text-[#0C383B] shadow-xs' : 'text-[#5B6B68]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              {error}
            </div>
          )}
          {info && (
            <div className="rounded-xl border border-[#B6CEBE] bg-[#D9E5DD]/60 px-3.5 py-2.5 text-sm text-[#0C383B]">
              {info}
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Full Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#738480]" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Marketing Manager"
                  className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] py-2.5 pr-3.5 pl-10 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
                  required
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#738480]" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="marketing@ayuryoga.com"
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] py-2.5 pr-3.5 pl-10 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#738480]" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                minLength={6}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] py-2.5 pr-3.5 pl-10 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#0C383B] py-2.5 text-sm font-medium text-white transition hover:bg-[#092B2D] disabled:opacity-60"
          >
            {loading
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign In to Workspace'
                : 'Create Workspace Account'}
          </button>
        </form>
      </div>
    </div>
  )
}
