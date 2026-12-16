import type { ReactNode } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'

export function LoadingState({ label = 'Loading planner data...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E4E6DC] bg-white px-6 py-14 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-[#0C383B]" />
      <p className="mt-3 text-sm font-medium text-[#4A5956]">{label}</p>
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5D9CD] bg-white/80 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#D9E5DD] text-[#0C383B]">
        {icon}
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#0C383B]">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-[#5B6B68]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorBanner({
  message,
  onDismiss,
}: {
  message: string
  onDismiss?: () => void
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-medium text-rose-700 hover:underline"
        >
          Dismiss
        </button>
      )}
    </div>
  )
}
