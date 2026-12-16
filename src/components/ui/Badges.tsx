import type { ContentStatus, ContentType, TaskPriority } from '../../types/planner'

export function ContentTypeBadge({ type }: { type: ContentType }) {
  const styles: Record<ContentType, string> = {
    Video: 'bg-[#0C383B]/10 text-[#0C383B] border-[#0C383B]/20',
    Post: 'bg-[#B68A50]/15 text-[#8A6230] border-[#B68A50]/30',
    Story: 'bg-[#D9E5DD] text-[#0C383B] border-[#B6CEBE]',
  }
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${styles[type]}`}
    >
      {type}
    </span>
  )
}

export function StatusBadge({ status }: { status: ContentStatus | string }) {
  const styles: Record<string, string> = {
    Idea: 'bg-stone-100 text-stone-700 border-stone-200',
    Planned: 'bg-slate-100 text-slate-700 border-slate-200',
    'In Production': 'bg-amber-50 text-amber-800 border-amber-200',
    'Ready for Review': 'bg-sky-50 text-sky-800 border-sky-200',
    Approved: 'bg-teal-50 text-teal-800 border-teal-200',
    Scheduled: 'bg-[#B68A50]/15 text-[#8A6230] border-[#B68A50]/35',
    Published: 'bg-[#0C383B] text-white border-[#0C383B]',
    Pending: 'bg-stone-100 text-stone-700 border-stone-200',
    'In Progress': 'bg-amber-50 text-amber-800 border-amber-200',
    Completed: 'bg-[#D9E5DD] text-[#0C383B] border-[#B6CEBE]',
  }

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        styles[status] ?? 'bg-stone-100 text-stone-700 border-stone-200'
      }`}
    >
      {status}
    </span>
  )
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const styles: Record<string, string> = {
    Low: 'bg-stone-100 text-stone-600',
    Medium: 'bg-[#D9E5DD]/70 text-[#0C383B]',
    High: 'bg-[#B68A50]/20 text-[#8A6230]',
    Urgent: 'bg-rose-100 text-rose-800',
  }
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
        styles[priority] ?? 'bg-stone-100 text-stone-700'
      }`}
    >
      {priority}
    </span>
  )
}
