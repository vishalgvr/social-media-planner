import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Film,
  Lightbulb,
  ListChecks,
  Plus,
  Send,
} from 'lucide-react'
import { usePlanner } from '../context/PlannerContext'
import {
  calculateMonthlySummary,
  calculateTaskCompletionStats,
  calculateWeeklyPublishingProgress,
  formatMonthYear,
  formatReadableDate,
  formatShortDate,
  formatWeekRange,
  getMonthCalendarGrid,
  getWeekEndSunday,
  getWeekOfMonthRotation,
  getWeekStartMonday,
  getUnifiedPublishingItems,
  isTaskOverdue,
  toISODate,
} from '../lib/plannerLogic'
import { ContentModal } from '../components/ContentModal'
import { ContentTypeBadge, PriorityBadge, StatusBadge } from '../components/ui/Badges'
import { EmptyState, LoadingState } from '../components/ui/States'
import type { ContentStatus } from '../types/planner'

export function DashboardPage() {
  const {
    dataLoading,
    tasks,
    calendarItems,
    publishingRecords,
    platforms,
    settings,
    toggleTaskCompleted,
  } = usePlanner()

  const [modalOpen, setModalOpen] = useState(false)
  const [modalDefaultStatus, setModalDefaultStatus] = useState<ContentStatus>('Idea')
  const [modalDefaultDate, setModalDefaultDate] = useState<string>(toISODate(new Date()))

  const todayStr = toISODate(new Date())
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth()
  const currentWeekStart = getWeekStartMonday(now)
  const currentWeekEnd = getWeekEndSunday(currentWeekStart)

  const unifiedItems = useMemo(
    () => getUnifiedPublishingItems(calendarItems, publishingRecords),
    [calendarItems, publishingRecords]
  )

  const monthlySummary = useMemo(
    () => calculateMonthlySummary(tasks, unifiedItems, platforms, currentYear, currentMonth, todayStr),
    [tasks, unifiedItems, platforms, currentYear, currentMonth, todayStr]
  )

  const currentWeekTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.week_start_date === currentWeekStart)
        .sort((a, b) => a.sort_order - b.sort_order),
    [tasks, currentWeekStart]
  )

  const weekStats = useMemo(
    () => calculateTaskCompletionStats(currentWeekTasks, todayStr),
    [currentWeekTasks, todayStr]
  )

  const weeklyProgress = useMemo(
    () => calculateWeeklyPublishingProgress(unifiedItems, currentWeekStart, settings),
    [unifiedItems, currentWeekStart, settings]
  )

  const weekRotation = useMemo(
    () => getWeekOfMonthRotation(currentWeekStart, settings.video_rotation),
    [currentWeekStart, settings.video_rotation]
  )

  const upcomingSchedule = useMemo(
    () =>
      unifiedItems
        .filter((i) => i.date >= todayStr && i.status !== 'Published')
        .slice(0, 6),
    [unifiedItems, todayStr]
  )

  const recentActivities = useMemo(() => {
    const completedTasks = tasks
      .filter((t) => t.is_completed && t.completed_date)
      .map((t) => ({
        id: `task-${t.id}`,
        title: t.task_name,
        kind: 'Task Completed',
        type: t.content_type,
        date: t.completed_date || t.due_date,
      }))

    const publishedContent = unifiedItems
      .filter((i) => i.status === 'Published')
      .map((i) => ({
        id: `pub-${i.key}`,
        title: i.title,
        kind: 'Published',
        type: i.format,
        date: i.date,
      }))

    return [...completedTasks, ...publishedContent]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6)
  }, [tasks, unifiedItems])

  const monthGrid = useMemo(
    () => getMonthCalendarGrid(currentYear, currentMonth),
    [currentYear, currentMonth]
  )

  const itemsByDate = useMemo(() => {
    const map = new Map<string, typeof unifiedItems>()
    for (const item of unifiedItems) {
      const arr = map.get(item.date) ?? []
      arr.push(item)
      map.set(item.date, arr)
    }
    return map
  }, [unifiedItems])

  if (dataLoading && tasks.length === 0 && calendarItems.length === 0) {
    return <LoadingState label="Loading your Ayuryoga workspace..." />
  }

  const openQuickModal = (status: ContentStatus, date: string = todayStr) => {
    setModalDefaultStatus(status)
    setModalDefaultDate(date)
    setModalOpen(true)
  }

  const summaryCards = [
    {
      label: 'Total Tasks This Month',
      value: monthlySummary.totalTasks,
      icon: ListChecks,
      hint: `${monthlySummary.taskCompletionPercentage}% completed`,
    },
    {
      label: 'Completed Tasks',
      value: monthlySummary.completedTasks,
      icon: CheckCircle2,
      hint: `${currentWeekTasks.filter((t) => t.is_completed).length} this week`,
    },
    {
      label: 'Pending Tasks',
      value: monthlySummary.pendingTasks,
      icon: Clock,
      hint:
        monthlySummary.overdueTasks > 0
          ? `${monthlySummary.overdueTasks} overdue`
          : 'On track',
      highlightWarn: monthlySummary.overdueTasks > 0,
    },
    {
      label: 'Published Content',
      value: monthlySummary.publishedTotal,
      icon: Send,
      hint: `${monthlySummary.videosPublished}V · ${monthlySummary.postsPublished}P · ${monthlySummary.storiesPublished}S`,
    },
    {
      label: 'Scheduled Content',
      value: monthlySummary.scheduledCount,
      icon: CalendarDays,
      hint: formatMonthYear(currentYear, currentMonth),
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B68A50]">
            Workspace Overview · {formatMonthYear(currentYear, currentMonth)}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-[#0C383B]">Dashboard</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openQuickModal('Idea')}
            className="inline-flex items-center gap-2 rounded-xl border border-[#DCE0D5] bg-white px-4 py-2.5 text-sm font-medium text-[#0C383B] transition hover:bg-[#D9E5DD]/40"
          >
            <Lightbulb className="h-4 w-4 text-[#B68A50]" />
            Add Content Idea
          </button>
          <button
            type="button"
            onClick={() => openQuickModal('Scheduled')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0C383B] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#092B2D]"
          >
            <Plus className="h-4 w-4" />
            Schedule Post
          </button>
        </div>
      </div>

      {/* Top 5 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {summaryCards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-[#E4E6DC] bg-white p-5 transition hover:border-[#C9D2C8]"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#5B6B68]">{card.label}</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D9E5DD]/65 text-[#0C383B]">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-semibold text-[#0C383B]">{card.value}</p>
              <p
                className={`mt-1 text-xs ${
                  card.highlightWarn ? 'font-medium text-rose-700' : 'text-[#6B7B77]'
                }`}
              >
                {card.hint}
              </p>
            </div>
          )
        })}
      </div>

      {/* Weekly Publishing Target Progress + Rotation */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E4E6DC] bg-white p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#0C383B]">
                Weekly Content Target Progress
              </h2>
              <p className="text-xs text-[#5B6B68]">
                {formatWeekRange(currentWeekStart)} · Only published items count toward targets
              </p>
            </div>
            <Link
              to="/publishing"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0C383B] hover:text-[#B68A50]"
            >
              Open Publishing Tracker
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              { label: 'Videos', metric: weeklyProgress.videos, barColor: 'bg-[#0C383B]' },
              { label: 'Posts', metric: weeklyProgress.posts, barColor: 'bg-[#B68A50]' },
              { label: 'Stories', metric: weeklyProgress.stories, barColor: 'bg-[#5A8F7B]' },
            ].map(({ label, metric, barColor }) => (
              <div
                key={label}
                className="rounded-xl border border-[#ECEEE6] bg-[#FAFAF5] p-4"
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium text-[#0C383B]">{label}</span>
                  <span className="text-sm font-semibold text-[#0C383B]">
                    {metric.published}/{metric.target}
                  </span>
                </div>
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#E4E6DC]">
                  <div
                    className={`h-full rounded-full transition-all ${barColor}`}
                    style={{ width: `${metric.percentage}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-[#5B6B68]">
                  {metric.percentage}% of weekly target
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Active Weekly Video Rotation */}
        <div className="rounded-2xl border border-[#E4E6DC] bg-white p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Film className="h-4 w-4 text-[#B68A50]" />
              <h2 className="text-base font-semibold text-[#0C383B]">
                {weekRotation ? `${weekRotation.label} Video Focus` : 'Weekly Video Rotation'}
              </h2>
            </div>
            <Link
              to="/settings"
              className="text-xs font-medium text-[#5B6B68] hover:text-[#0C383B]"
            >
              Edit
            </Link>
          </div>
          <p className="mt-1 text-xs text-[#5B6B68]">
            Recommended 3 videos to publish this week ({formatShortDate(currentWeekStart)} –{' '}
            {formatShortDate(currentWeekEnd)})
          </p>
          <ul className="mt-4 space-y-2">
            {(weekRotation?.videos ?? []).map((videoName, idx) => (
              <li
                key={`${videoName}-${idx}`}
                className="flex items-center gap-2.5 rounded-xl border border-[#ECEEE6] bg-[#FAFAF5] px-3 py-2 text-sm text-[#0C383B]"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D9E5DD] text-xs font-semibold text-[#0C383B]">
                  {idx + 1}
                </span>
                <span>{videoName}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-[#6B7B77]">
            AI Health Tip Video stays in production checklist and can be added or substituted.
          </p>
        </div>
      </div>

      {/* Current Week's Tasks + Mini Calendar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Current Week's Tasks */}
        <div className="rounded-2xl border border-[#E4E6DC] bg-white p-6 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#0C383B]">Current Week&apos;s Tasks</h2>
              <p className="text-xs text-[#5B6B68]">
                {weekStats.completed} of {weekStats.total} applicable tasks completed ({weekStats.percentage}%)
              </p>
            </div>
            <Link
              to="/weekly-tasks"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0C383B] hover:text-[#B68A50]"
            >
              Manage Weekly Tasks
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#ECEEE6]">
            <div
              className="h-full rounded-full bg-[#0C383B] transition-all"
              style={{ width: `${weekStats.percentage}%` }}
            />
          </div>

          {currentWeekTasks.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={<ListChecks className="h-5 w-5" />}
                title="No tasks for this week yet"
                description="Visit Weekly Tasks to generate or add this week's production checklist."
              />
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-[#F0F1EB]">
              {currentWeekTasks.map((task) => {
                const overdue = isTaskOverdue(task, todayStr)
                return (
                  <li
                    key={task.id}
                    className={`flex items-center justify-between gap-3 py-2.5 ${
                      !task.is_applicable ? 'opacity-55' : ''
                    }`}
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                      <input
                        type="checkbox"
                        checked={task.is_completed}
                        onChange={() => void toggleTaskCompleted(task)}
                        className="h-4 w-4 rounded border-[#C6CDC2] accent-[#0C383B]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`truncate text-sm font-medium ${
                              task.is_completed
                                ? 'text-[#7A8A86] line-through'
                                : 'text-[#0C383B]'
                            }`}
                          >
                            {task.task_name}
                          </span>
                          <ContentTypeBadge type={task.content_type} />
                          {!task.is_applicable && (
                            <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px] text-stone-600">
                              As applicable
                            </span>
                          )}
                          {overdue && (
                            <span className="inline-flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-700">
                              <AlertTriangle className="h-3 w-3" />
                              Overdue
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#6B7B77]">
                          Due {formatShortDate(task.due_date)}
                          {task.assigned_person ? ` · ${task.assigned_person}` : ''}
                        </p>
                      </div>
                    </label>
                    <PriorityBadge priority={task.priority} />
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {/* Current Month Calendar Overview */}
        <div className="rounded-2xl border border-[#E4E6DC] bg-white p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#0C383B]">
                {formatMonthYear(currentYear, currentMonth)}
              </h2>
              <p className="text-xs text-[#5B6B68]">Click any date to schedule content</p>
            </div>
            <Link
              to="/calendar"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0C383B] hover:text-[#B68A50]"
            >
              Full Calendar
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#6B7B77]">
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {monthGrid.map((dateStr) => {
              const dateMonth = Number(dateStr.split('-')[1]) - 1
              const inMonth = dateMonth === currentMonth
              const isToday = dateStr === todayStr
              const dayItems = itemsByDate.get(dateStr) ?? []
              const dayNum = Number(dateStr.split('-')[2])

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => openQuickModal('Scheduled', dateStr)}
                  title={`${formatReadableDate(dateStr)} (${dayItems.length} item${dayItems.length === 1 ? '' : 's'})`}
                  className={`flex h-10 flex-col items-center justify-center rounded-lg border text-xs transition ${
                    isToday
                      ? 'border-[#0C383B] bg-[#0C383B] font-semibold text-white'
                      : inMonth
                        ? 'border-transparent bg-[#FAFAF5] text-[#0C383B] hover:border-[#D9E5DD] hover:bg-[#D9E5DD]/45'
                        : 'border-transparent text-[#B2BCB7]'
                  }`}
                >
                  <span>{dayNum}</span>
                  {dayItems.length > 0 && (
                    <span className="mt-0.5 flex gap-0.5">
                      {dayItems.slice(0, 3).map((item) => (
                        <span
                          key={item.key}
                          className={`h-1 w-1 rounded-full ${
                            isToday
                              ? 'bg-[#D9E5DD]'
                              : item.format === 'Video'
                                ? 'bg-[#0C383B]'
                                : item.format === 'Post'
                                  ? 'bg-[#B68A50]'
                                  : 'bg-[#5A8F7B]'
                          }`}
                        />
                      ))}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Upcoming Publishing Schedule & Recent Completed Activities */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E4E6DC] bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0C383B]">Upcoming Publishing Schedule</h2>
            <Link
              to="/calendar"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0C383B] hover:text-[#B68A50]"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {upcomingSchedule.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={<CalendarDays className="h-5 w-5" />}
                title="No upcoming scheduled posts"
                description="Schedule a video, post, or story to see your upcoming queue here."
              />
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-[#F0F1EB]">
              {upcomingSchedule.map((item) => (
                <li key={item.key} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-[#0C383B]">
                        {item.title}
                      </span>
                      <ContentTypeBadge type={item.format} />
                    </div>
                    <p className="mt-0.5 text-xs text-[#5B6B68]">
                      {formatReadableDate(item.date)} at {item.time} ·{' '}
                      {item.platforms.join(', ')}
                    </p>
                  </div>
                  <StatusBadge status={item.status} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-[#E4E6DC] bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0C383B]">Recent Completed Activities</h2>
            <Link
              to="/reports"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0C383B] hover:text-[#B68A50]"
            >
              View Reports
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentActivities.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="No completed activities yet"
                description="Completed production tasks and published content will appear here."
              />
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-[#F0F1EB]">
              {recentActivities.map((act) => (
                <li key={act.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-[#0C383B]">
                        {act.title}
                      </span>
                      <ContentTypeBadge type={act.type} />
                    </div>
                    <p className="mt-0.5 text-xs text-[#5B6B68]">
                      {act.kind} · {formatReadableDate(act.date)}
                    </p>
                  </div>
                  <StatusBadge status={act.kind === 'Published' ? 'Published' : 'Completed'} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ContentModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        defaultStatus={modalDefaultStatus}
        defaultDate={modalDefaultDate}
      />
    </div>
  )
}
