import { Database, KeyRound, Leaf } from 'lucide-react'

export function SupabaseSetupScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F7EF] px-4 py-10">
      <div className="w-full max-w-2xl rounded-2xl border border-[#E2E4D9] bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0C383B] text-white">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B68A50]">
              Ayuryoga International
            </p>
            <h1 className="text-xl font-semibold text-[#0C383B]">
              Connect Your Supabase Database
            </h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#4A5956]">
          Ayuryoga Social Media Planner stores all tasks, monthly calendars, content assets,
          publishing records, and settings permanently in Supabase PostgreSQL and Storage.
        </p>

        <div className="mt-6 space-y-4">
          <div className="rounded-xl border border-[#E4E6DC] bg-[#FAFAF5] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0C383B]">
              <Database className="h-4 w-4 text-[#B68A50]" />
              Step 1: Run the Database Schema
            </div>
            <p className="mt-1.5 text-sm text-[#5B6B68]">
              Open your Supabase project SQL Editor and run the schema script located at{' '}
              <code className="rounded bg-[#D9E5DD]/60 px-1.5 py-0.5 text-xs text-[#0C383B]">
                supabase/schema.sql
              </code>{' '}
              to create all 7 tables, RLS policies, and the{' '}
              <code className="rounded bg-[#D9E5DD]/60 px-1.5 py-0.5 text-xs text-[#0C383B]">
                ayuryoga-assets
              </code>{' '}
              storage bucket.
            </p>
          </div>

          <div className="rounded-xl border border-[#E4E6DC] bg-[#FAFAF5] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0C383B]">
              <KeyRound className="h-4 w-4 text-[#B68A50]" />
              Step 2: Configure Environment Variables
            </div>
            <p className="mt-1.5 text-sm text-[#5B6B68]">
              Copy <code className="rounded bg-[#D9E5DD]/60 px-1.5 py-0.5 text-xs">.env.example</code>{' '}
              to <code className="rounded bg-[#D9E5DD]/60 px-1.5 py-0.5 text-xs">.env</code> and set
              your Supabase URL and Anon Key, then restart the dev server:
            </p>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-[#0C383B] p-3 text-xs text-[#F7F7EF]">
{`VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key`}
            </pre>
          </div>
        </div>
      </div>
    </div>
  )
}
