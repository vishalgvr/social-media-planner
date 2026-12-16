import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { usePlanner } from '../context/PlannerContext'
import {
  addDays,
  formatMonthYear,
  formatReadableDate,
  formatWeekRange,
  getMonthCalendarGrid,
  getMonthRange,
  getWeekEndSunday,
  getWeekStartMonday,
  toISODate,
} from '../lib/plannerLogic'
import { CONTENT_TYPES } from '../lib/constants'
import { ContentModal } from '../components/ContentModal'
import { ContentTypeBadge, StatusBadge } from '../components/ui/Badges'
import { EmptyState, LoadingState } from '../components/ui/States'
import type { CalendarItem, ContentType } from '../types/planner'

type CalendarViewMode = 'monthly' | 'weekly' | 'list'

const TYPE_CARD_STYLE: Record<ContentType, string> = {
  Video: 'border-l-[#0C383B] bg-[#0C383B]/5 hover:bg-[#0C383B]/10',
  Post: 'border-l-[#B68A50] bg-[#B68A50]/10 hover:bg-[#B68A50]/15',
  Story: 'border-l-[#5A8F7B] bg-[#D9E5DD]/65 hover:bg-[#D9E5DD]',
}

export function MonthlyCalendarPage() {
  const { calendarItems, dataLoading } = usePlanner()
  const today = new Date()
  const todayStr = toISODate(today)

  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth())
  const [weekStart, setWeekStart] = useState(getWeekStartMonday(today))
  const [viewMode, setViewMode] = useState<CalendarViewMode>('monthly')
  const [typeFilter, setTypeFilter] = useState<'All' | ContentType>('All')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<CalendarItem | null>(null)
  const [selectedDate, setSelectedDate] = useState<string>(todayStr)

  const filteredItems = useMemo(() => {
    return calendarItems.filter((item) =>
      typeFilter === 'All' ? true : item.content_type === typeFilter
    )
  }, [calendarItems, typeFilter])

  const itemsByDate = useMemo(() => {
    const map = new Map<string, CalendarItem[]>()
    for (const item of filteredItems) {
      const list = map.get(item.publishing_date) ?? []
      list.push(item)
      map.set(item.publishing_date, list)
    }
    return map
  }, [filteredItems])

  const monthGrid = useMemo(() => getMonthCalendarGrid(year, month), [year, month])
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  )

  const listItems = useMemo(() => {
    const { start, end } = getMonthRange(year, month)
    return filteredItems
      .filter((i) => i.publishing_date >= start && i.publishing_date <= end)
      .sort(
        (a, b) =>
          a.publishing_date.localeCompare(b.publishing_date) ||
          a.publishing_time.localeCompare(b.publishing_time)
      )
  }, [filteredItems, year, month])

  const handlePrev = () => {
    if (viewMode === 'weekly') {
      const prev = addDays(weekStart, -7)
      setWeekStart(prev)
      const [y, m] = prev.split('-').map(Number)
      setYear(y)
      setMonth(m - 1)
    } else {
      if (month === 0) {
        setYear((y) => y - 1)
        setMonth(11)
      } else {
        setMonth((m) => m - 1)
      }
    }
  }

  const handleNext = () => {
    if (viewMode === 'weekly') {
      const next = addDays(weekStart, 7)
      setWeekStart(next)
      const [y, m] = next.split('-').map(Number)
      setYear(y)
      setMonth(m - 1)
    } else {
      if (month === 11) {
        setYear((y) => y + 1)
        setMonth(0)
      } else {
        setMonth((m) => m + 1)
      }
    }
  }

  const handleToday = () => {
    const now = new Date()
    setYear(now.getFullYear())
    setMonth(now.getMonth())
    setWeekStart(getWeekStartMonday(now))
  }

  const openCreateOnDate = (dateStr: string) => {
    setEditingItem(null)
    setSelectedDate(dateStr)
    setModalOpen(true)
  }

  const openEditItem = (item: CalendarItem) => {
    setEditingItem(item)
    setSelectedDate(item.publishing_date)
    setModalOpen(true)
  }

  if (dataLoading && calendarItems.length === 0) {
    return <LoadingState label="Loading monthly calendar..." />
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B68A50]">
            Content Schedule
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-[#0C383B]">Monthly Calendar</h1>
        </div>
        <button
          type="button"
          onClick={() => openCreateOnDate(todayStr)}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[#0C383B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#092B2D]"
        >
          <Plus className="h-4 w-4" />
          Schedule Content
        </button>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E4E6DC] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Date Navigation */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            className="rounded-xl border border-[#DCE0D5] p-2 text-[#0C383B] hover:bg-[#F7F7EF]"
            aria-label="Previous period"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="min-w-44 text-center text-sm font-semibold text-[#0C383B]">
            {viewMode === 'weekly'
              ? formatWeekRange(weekStart)
              : formatMonthYear(year, month)}
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="rounded-xl border border-[#DCE0D5] p-2 text-[#0C383B] hover:bg-[#F7F7EF]"
            aria-label="Next period"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleToday}
            className="ml-1 rounded-xl border border-[#DCE0D5] px-3 py-1.5 text-xs font-medium text-[#0C383B] hover:bg-[#F7F7EF]"
          >
            Today
          </button>
        </div>

        {/* Filters & View Switcher */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center rounded-xl bg-[#F7F7EF] p-1">
            {(['All', ...CONTENT_TYPES] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setTypeFilter(type)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  typeFilter === type
                    ? 'bg-white text-[#0C383B] shadow-xs'
                    : 'text-[#5B6B68] hover:text-[#0C383B]'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          <div className="flex items-center rounded-xl bg-[#F7F7EF] p-1">
            {(
              [
                { key: 'monthly', label: 'Monthly' },
                { key: 'weekly', label: 'Weekly' },
                { key: 'list', label: 'List' },
              ] as const
            ).map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setViewMode(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  viewMode === key
                    ? 'bg-[#0C383B] text-white'
                    : 'text-[#5B6B68] hover:text-[#0C383B]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 px-1 text-xs text-[#5B6B68]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#0C383B]" /> Video
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#B68A50]" /> Post
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#5A8F7B]" /> Story
        </span>
        <span className="text-[#7A8A86]">Click any date cell to add scheduled content.</span>
      </div>

      {/* View Modes */}
      {viewMode === 'monthly' && (
        <div className="overflow-x-auto rounded-2xl border border-[#E4E6DC] bg-white">
          <div className="min-w-[780px]">
            <div className="grid grid-cols-7 border-b border-[#ECEEE6] bg-[#FAFAF5] text-center text-xs font-semibold uppercase tracking-wide text-[#5B6B68]">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                <div key={day} className="py-3">
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-[#ECEEE6]">
              {monthGrid.map((dateStr) => {
                const cellMonth = Number(dateStr.split('-')[1]) - 1
                const inMonth = cellMonth === month
                const isToday = dateStr === todayStr
                const dayNum = Number(dateStr.split('-')[2])
                const dayItems = itemsByDate.get(dateStr) ?? []

                return (
                  <div
                    key={dateStr}
                    onClick={() => openCreateOnDate(dateStr)}
                    className={`min-h-[124px] cursor-pointer p-2 transition hover:bg-[#F7F7EF]/60 ${
                      inMonth ? 'bg-white' : 'bg-[#FAFAF5]/70'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                          isToday
                            ? 'bg-[#0C383B] text-white'
                            : inMonth
                              ? 'text-[#0C383B]'
                              : 'text-[#A6B0AB]'
                        }`}
                      >
                        {dayNum}
                      </span>
                      <span className="text-[11px] text-[#9AA5A0] opacity-0 transition group-hover:opacity-100">
                        +
                      </span>
                    </div>

                    <div className="mt-1.5 space-y-1.5">
                      {dayItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            openEditItem(item)
                          }}
                          className={`block w-full rounded-lg border border-[#ECEEE6] border-l-4 px-2 py-1.5 text-left transition ${TYPE_CARD_STYLE[item.content_type]}`}
                        >
                          <p className="truncate text-xs font-semibold text-[#0C383B]">
                            {item.content_title}
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-1 text-[10px] text-[#5B6B68]">
                            <span className="truncate">
                              {item.publishing_time} ·{' '}
                              {item.platforms?.join(', ') || item.platform}
                            </span>
                            <span className="shrink-0 font-medium text-[#0C383B]">
                              {item.status}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {viewMode === 'weekly' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-7">
          {weekDays.map((dateStr) => {
            const isToday = dateStr === todayStr
            const dayItems = itemsByDate.get(dateStr) ?? []
            const dayLabel = new Date(`${dateStr}T12:00:00`).toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })

            return (
              <div
                key={dateStr}
                className={`flex flex-col rounded-2xl border bg-white p-3.5 ${
                  isToday ? 'border-[#0C383B]' : 'border-[#E4E6DC]'
                }`}
              >
                <div className="flex items-center justify-between border-b border-[#F0F1EB] pb-2.5">
                  <span className="text-xs font-semibold text-[#0C383B]">{dayLabel}</span>
                  <button
                    type="button"
                    onClick={() => openCreateOnDate(dateStr)}
                    className="rounded-lg p-1 text-[#5B6B68] hover:bg-[#F7F7EF] hover:text-[#0C383B]"
                    aria-label={`Add content on ${dateStr}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-3 flex-1 space-y-2">
                  {dayItems.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#9AA5A0]">No content</p>
                  ) : (
                    dayItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openEditItem(item)}
                        className={`block w-full rounded-xl border border-[#ECEEE6] border-l-4 p-2.5 text-left transition ${TYPE_CARD_STYLE[item.content_type]}`}
                      >
                        <p className="text-xs font-semibold text-[#0C383B]">
                          {item.content_title}
                        </p>
                        <p className="mt-1 text-[11px] text-[#5B6B68]">
                          {item.publishing_time} · {item.platforms?.join(', ') || item.platform}
                        </p>
                        <div className="mt-2">
                          <StatusBadge status={item.status} />
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {viewMode === 'list' && (
        <div className="rounded-2xl border border-[#E4E6DC] bg-white">
          {listItems.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<CalendarDays className="h-5 w-5" />}
                title={`No content scheduled in ${formatMonthYear(year, month)}`}
                description="Click Schedule Content to plan videos, posts, or stories for this month."
                action={
                  <button
                    type="button"
                    onClick={() => openCreateOnDate(`${year}-${String(month + 1).padStart(2, '0')}-01`)}
                    className="rounded-xl bg-[#0C383B] px-4 py-2 text-sm font-medium text-white"
                  >
                    Add Content
                  </button>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#ECEEE6] bg-[#FAFAF5] text-xs font-semibold uppercase tracking-wide text-[#5B6B68]">
                  <tr>
                    <th className="px-5 py-3.5">Date & Time</th>
                    <th className="px-5 py-3.5">Content Title</th>
                    <th className="px-5 py-3.5">Type</th>
                    <th className="px-5 py-3.5">Platform(s)</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F1EB]">
                  {listItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#FAFAF5]">
                      <td className="px-5 py-3.5 whitespace-nowrap text-xs text-[#4A5956]">
                        <div className="font-medium text-[#0C383B]">
                          {formatReadableDate(item.publishing_date)}
                        </div>
                        <div>{item.publishing_time}</div>
                      </td>
                      <td className="px-5 py-3.5 font-medium text-[#0C383B]">
                        {item.content_title}
                      </td>
                      <td className="px-5 py-3.5">
                        <ContentTypeBadge type={item.content_type} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#4A5956]">
                        {item.platforms?.join(', ') || item.platform}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEditItem(item)}
                          className="rounded-lg border border-[#DCE0D5] px-3 py-1 text-xs font-medium text-[#0C383B] hover:bg-[#F7F7EF]"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <ContentModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialItem={editingItem}
        defaultDate={selectedDate || getWeekEndSunday(weekStart)}
      />
    </div>
  )
}
