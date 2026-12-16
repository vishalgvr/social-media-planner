import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Film,
  Printer,
  Send,
} from 'lucide-react'
import { usePlanner } from '../context/PlannerContext'
import {
  addDays,
  calculateMonthlySummary,
  calculateTaskCompletionStats,
  calculateWeeklyPublishingProgress,
  formatMonthYear,
  formatWeekRange,
  generateReportCsv,
  getUnifiedPublishingItems,
  getWeekStartMonday,
  pad2,
  toISODate,
} from '../lib/plannerLogic'
import { LoadingState } from '../components/ui/States'

export function ReportsPage() {
  const { tasks, calendarItems, publishingRecords, platforms, settings, dataLoading } =
    usePlanner()

  const now = new Date()
  const todayStr = toISODate(now)
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())
  const [weekStart, setWeekStart] = useState(getWeekStartMonday(now))

  const unifiedItems = useMemo(
    () => getUnifiedPublishingItems(calendarItems, publishingRecords),
    [calendarItems, publishingRecords]
  )

  const monthlySummary = useMemo(
    () => calculateMonthlySummary(tasks, unifiedItems, platforms, year, month, todayStr),
    [tasks, unifiedItems, platforms, year, month, todayStr]
  )

  const selectedWeekTasks = useMemo(
    () => tasks.filter((t) => t.week_start_date === weekStart),
    [tasks, weekStart]
  )

  const weeklyTaskStats = useMemo(
    () => calculateTaskCompletionStats(selectedWeekTasks, todayStr),
    [selectedWeekTasks, todayStr]
  )

  const weeklyPublishing = useMemo(
    () => calculateWeeklyPublishingProgress(unifiedItems, weekStart, settings),
    [unifiedItems, weekStart, settings]
  )

  const maxPlatformCount = Math.max(
    1,
    ...Object.values(monthlySummary.platformCounts)
  )

  const handlePrevMonth = () => {
    if (month === 0) {
      setYear((y) => y - 1)
      setMonth(11)
    } else {
      setMonth((m) => m - 1)
    }
  }

  const handleNextMonth = () => {
    if (month === 11) {
      setYear((y) => y + 1)
      setMonth(0)
    } else {
      setMonth((m) => m + 1)
    }
  }

  const handleExportCsv = () => {
    const csv = generateReportCsv(monthlySummary, unifiedItems, tasks, year, month)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ayuryoga-report-${year}-${pad2(month + 1)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handlePrint = () => {
    window.print()
  }

  if (dataLoading && tasks.length === 0 && calendarItems.length === 0) {
    return <LoadingState label="Generating performance report..." />
  }

  const metricCards = [
    { label: 'Total Videos Produced', value: monthlySummary.videosProduced, icon: Film },
    { label: 'Total Videos Published', value: monthlySummary.videosPublished, icon: Send },
    { label: 'Total Posts Published', value: monthlySummary.postsPublished, icon: Send },
    { label: 'Total Stories Published', value: monthlySummary.storiesPublished, icon: Send },
    { label: 'Completed Weekly Tasks', value: weeklyTaskStats.completed, icon: CheckCircle2 },
    { label: 'Pending Weekly Tasks', value: weeklyTaskStats.pending, icon: Clock },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B68A50]">
            {settings.business_name} · Performance Summary
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-[#0C383B]">
            Monthly &amp; Weekly Reports
          </h1>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-[#DCE0D5] bg-white px-4 py-2.5 text-sm font-medium text-[#0C383B] hover:bg-[#F7F7EF]"
          >
            <Download className="h-4 w-4 text-[#B68A50]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0C383B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#092B2D]"
          >
            <Printer className="h-4 w-4" />
            Print Report
          </button>
        </div>
      </div>

      {/* Period Selectors */}
      <div className="no-print flex flex-col gap-3 rounded-2xl border border-[#E4E6DC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[#5B6B68]">
            Month:
          </span>
          <button
            type="button"
            onClick={handlePrevMonth}
            className="rounded-lg border border-[#DCE0D5] p-1.5 text-[#0C383B] hover:bg-[#F7F7EF]"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-36 text-center text-sm font-semibold text-[#0C383B]">
            {formatMonthYear(year, month)}
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            className="rounded-lg border border-[#DCE0D5] p-1.5 text-[#0C383B] hover:bg-[#F7F7EF]"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[#5B6B68]">
            Week:
          </span>
          <button
            type="button"
            onClick={() => setWeekStart(addDays(weekStart, -7))}
            className="rounded-lg border border-[#DCE0D5] p-1.5 text-[#0C383B] hover:bg-[#F7F7EF]"
            aria-label="Previous week"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-44 text-center text-sm font-semibold text-[#0C383B]">
            {formatWeekRange(weekStart)}
          </span>
          <button
            type="button"
            onClick={() => setWeekStart(addDays(weekStart, 7))}
            className="rounded-lg border border-[#DCE0D5] p-1.5 text-[#0C383B] hover:bg-[#F7F7EF]"
            aria-label="Next week"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {metricCards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="print-break-inside-avoid rounded-2xl border border-[#E4E6DC] bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#5B6B68]">{card.label}</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D9E5DD]/65 text-[#0C383B]">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-semibold text-[#0C383B]">{card.value}</p>
            </div>
          )
        })}
      </div>

      {/* Completion Percentages & Platform Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="print-break-inside-avoid rounded-2xl border border-[#E4E6DC] bg-white p-6">
          <h2 className="text-base font-semibold text-[#0C383B]">
            Monthly &amp; Weekly Performance Summary
          </h2>
          <p className="mt-0.5 text-xs text-[#5B6B68]">
            {monthlySummary.monthLabel} · Weekly snapshot: {formatWeekRange(weekStart)}
          </p>

          <div className="mt-5 space-y-5">
            <div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-[#0C383B]">
                  Monthly Task Completion ({monthlySummary.completedTasks}/
                  {monthlySummary.totalTasks})
                </span>
                <span className="font-semibold text-[#0C383B]">
                  {monthlySummary.taskCompletionPercentage}%
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#ECEEE6]">
                <div
                  className="h-full rounded-full bg-[#0C383B]"
                  style={{ width: `${monthlySummary.taskCompletionPercentage}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-[#0C383B]">
                  Weekly Task Completion ({weeklyTaskStats.completed}/{weeklyTaskStats.total})
                </span>
                <span className="font-semibold text-[#0C383B]">
                  {weeklyTaskStats.percentage}%
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#ECEEE6]">
                <div
                  className="h-full rounded-full bg-[#B68A50]"
                  style={{ width: `${weeklyTaskStats.percentage}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-[#F0F1EB] pt-4 text-center">
              <div className="rounded-xl bg-[#FAFAF5] p-3">
                <p className="text-xs text-[#5B6B68]">Week Videos</p>
                <p className="mt-1 text-base font-semibold text-[#0C383B]">
                  {weeklyPublishing.videos.published}/{weeklyPublishing.videos.target}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAFAF5] p-3">
                <p className="text-xs text-[#5B6B68]">Week Posts</p>
                <p className="mt-1 text-base font-semibold text-[#0C383B]">
                  {weeklyPublishing.posts.published}/{weeklyPublishing.posts.target}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAFAF5] p-3">
                <p className="text-xs text-[#5B6B68]">Week Stories</p>
                <p className="mt-1 text-base font-semibold text-[#0C383B]">
                  {weeklyPublishing.stories.published}/{weeklyPublishing.stories.target}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Platform-wise Publishing Count */}
        <div className="print-break-inside-avoid rounded-2xl border border-[#E4E6DC] bg-white p-6">
          <h2 className="text-base font-semibold text-[#0C383B]">
            Platform-Wise Published Count
          </h2>
          <p className="mt-0.5 text-xs text-[#5B6B68]">
            Published items per platform in {monthlySummary.monthLabel}
          </p>

          <div className="mt-5 space-y-3.5">
            {Object.entries(monthlySummary.platformCounts).map(([platformName, count]) => (
              <div key={platformName}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-[#0C383B]">{platformName}</span>
                  <span className="font-semibold text-[#0C383B]">{count}</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#ECEEE6]">
                  <div
                    className="h-full rounded-full bg-[#0C383B]"
                    style={{ width: `${Math.round((count / maxPlatformCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
