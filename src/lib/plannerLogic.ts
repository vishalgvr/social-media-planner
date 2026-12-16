import type {
  CalendarItem,
  ContentTask,
  ContentType,
  PublishingRecord,
  SocialPlatform,
  TaskTemplate,
  VideoRotationWeek,
  WeeklyTargetsConfig,
} from '../types/planner'

export interface UnifiedPublishingItem {
  key: string
  calendarId: string | null
  publishingId: string | null
  title: string
  format: ContentType
  platforms: string[]
  date: string
  time: string
  status: string
  publishedUrl: string
  caption: string
  notes: string
}

export interface TargetMetric {
  published: number
  target: number
  percentage: number
}

export interface WeeklyPublishingProgress {
  videos: TargetMetric
  posts: TargetMetric
  stories: TargetMetric
}

export interface TaskCompletionStats {
  total: number
  completed: number
  pending: number
  overdue: number
  percentage: number
}

export interface MonthlyReportSummary {
  monthLabel: string
  totalTasks: number
  completedTasks: number
  pendingTasks: number
  overdueTasks: number
  taskCompletionPercentage: number
  videosProduced: number
  videosPublished: number
  postsPublished: number
  storiesPublished: number
  scheduledCount: number
  publishedTotal: number
  platformCounts: Record<string, number>
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0)
}

export function addDays(dateStr: string, days: number): string {
  const d = parseISODate(dateStr)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

/**
 * Returns the Monday (YYYY-MM-DD) of the week containing the given date.
 */
export function getWeekStartMonday(dateOrStr: Date | string): string {
  const d = typeof dateOrStr === 'string' ? parseISODate(dateOrStr) : new Date(dateOrStr.getFullYear(), dateOrStr.getMonth(), dateOrStr.getDate(), 12, 0, 0, 0)
  const day = d.getDay() // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return toISODate(d)
}

export function getWeekEndSunday(weekStartMondayStr: string): string {
  return addDays(weekStartMondayStr, 6)
}

export function getMonthRange(year: number, monthIndex: number): { start: string; end: string } {
  const start = `${year}-${pad2(monthIndex + 1)}-01`
  const lastDay = new Date(year, monthIndex + 1, 0).getDate()
  const end = `${year}-${pad2(monthIndex + 1)}-${pad2(lastDay)}`
  return { start, end }
}

/**
 * Returns a Monday-first calendar grid of YYYY-MM-DD cells covering the given month.
 */
export function getMonthCalendarGrid(year: number, monthIndex: number): string[] {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0, 0)
  const lastOfMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0)
  const gridStart = getWeekStartMonday(firstOfMonth)
  const lastDayOfWeek = lastOfMonth.getDay() // 0 = Sun
  const trailingDays = lastDayOfWeek === 0 ? 0 : 7 - lastDayOfWeek
  const gridEndDate = new Date(lastOfMonth)
  gridEndDate.setDate(lastOfMonth.getDate() + trailingDays)
  const gridEnd = toISODate(gridEndDate)

  const cells: string[] = []
  let cursor = gridStart
  while (cursor <= gridEnd) {
    cells.push(cursor)
    cursor = addDays(cursor, 1)
  }
  return cells
}

export function formatReadableDate(dateStr: string): string {
  if (!dateStr) return ''
  const d = parseISODate(dateStr)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return ''
  const d = parseISODate(dateStr)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })
}

export function formatWeekRange(weekStartStr: string): string {
  const endStr = getWeekEndSunday(weekStartStr)
  return `${formatShortDate(weekStartStr)} – ${formatReadableDate(endStr)}`
}

/**
 * Determines which rotation slot (Week 1..4) applies to a given Monday week_start_date.
 * Uses the Thursday of that week to map cleanly to the month's week index (1-4).
 */
export function getWeekOfMonthRotation(
  weekStartStr: string,
  rotation: VideoRotationWeek[]
): VideoRotationWeek | null {
  if (!rotation.length) return null
  const thursday = parseISODate(addDays(weekStartStr, 3))
  const dayOfMonth = thursday.getDate()
  const weekNum = Math.min(Math.ceil(dayOfMonth / 7), rotation.length)
  return rotation[(weekNum - 1) % rotation.length] ?? rotation[0]
}

export function isTaskOverdue(task: ContentTask, todayStr: string): boolean {
  if (task.is_completed || task.status === 'Completed') return false
  if (!task.is_applicable) return false
  return task.due_date < todayStr
}

/**
 * Counts only applicable tasks (or tasks explicitly marked applicable / quantity > 0).
 */
export function calculateTaskCompletionStats(
  tasks: ContentTask[],
  todayStr: string = toISODate(new Date())
): TaskCompletionStats {
  const activeTasks = tasks.filter((t) => t.is_applicable)
  const total = activeTasks.length
  const completed = activeTasks.filter((t) => t.is_completed || t.status === 'Completed').length
  const pending = total - completed
  const overdue = activeTasks.filter((t) => isTaskOverdue(t, todayStr)).length
  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100)
  return { total, completed, pending, overdue, percentage }
}

/**
 * Builds missing weekly task payloads from templates without duplicating existing tasks.
 */
export function buildMissingWeeklyTasks(
  weekStartStr: string,
  templates: TaskTemplate[],
  existingTasks: ContentTask[],
  userId?: string | null
): Array<Omit<ContentTask, 'id' | 'created_at' | 'updated_at'>> {
  const existingKeys = new Set(
    existingTasks
      .filter((t) => t.week_start_date === weekStartStr && t.template_key)
      .map((t) => t.template_key as string)
  )

  return templates
    .filter((tpl) => !existingKeys.has(tpl.key))
    .map((tpl, idx) => {
      const offset = Math.max(0, Math.min(6, tpl.default_day_offset ?? 3))
      return {
        week_start_date: weekStartStr,
        template_key: tpl.key,
        task_name: tpl.task_name,
        content_type: tpl.content_type,
        quantity: tpl.quantity,
        is_applicable: tpl.is_applicable,
        assigned_person: '',
        due_date: addDays(weekStartStr, offset),
        priority: 'Medium',
        status: 'Pending',
        is_completed: false,
        completed_date: null,
        selected_for_publishing: false,
        calendar_id: null,
        notes: '',
        reference_url: '',
        reference_path: '',
        reference_type: '',
        carried_from_week: null,
        sort_order: idx + 1,
        created_by: userId ?? null,
      }
    })
}

/**
 * Prepares incomplete tasks from a source week to carry forward into a target week,
 * preserving history in the source week and avoiding duplicates in the target week.
 */
export function buildCarryForwardPayloads(
  sourceTasks: ContentTask[],
  fromWeekStart: string,
  toWeekStart: string,
  existingTargetTasks: ContentTask[],
  userId?: string | null
): Array<Omit<ContentTask, 'id' | 'created_at' | 'updated_at'>> {
  const existingTargetNames = new Set(
    existingTargetTasks
      .filter((t) => t.week_start_date === toWeekStart)
      .map((t) => `${t.task_name.toLowerCase()}::${t.content_type}`)
  )

  const existingTargetTemplates = new Set(
    existingTargetTasks
      .filter((t) => t.week_start_date === toWeekStart && t.template_key)
      .map((t) => t.template_key as string)
  )

  return sourceTasks
    .filter(
      (t) =>
        t.week_start_date === fromWeekStart &&
        t.is_applicable &&
        !t.is_completed &&
        t.status !== 'Completed'
    )
    .filter((t) => {
      const nameSig = `${t.task_name.toLowerCase()}::${t.content_type}`
      if (existingTargetNames.has(nameSig)) return false
      if (t.template_key && existingTargetTemplates.has(t.template_key)) return false
      return true
    })
    .map((t, idx) => ({
      week_start_date: toWeekStart,
      template_key: null, // carried forward copy does not collide with future template auto-generation
      task_name: t.task_name,
      content_type: t.content_type,
      quantity: t.quantity,
      is_applicable: true,
      assigned_person: t.assigned_person,
      due_date: addDays(toWeekStart, 2),
      priority: t.priority,
      status: 'Pending',
      is_completed: false,
      completed_date: null,
      selected_for_publishing: t.selected_for_publishing,
      calendar_id: t.calendar_id,
      notes: t.notes,
      reference_url: t.reference_url,
      reference_path: t.reference_path,
      reference_type: t.reference_type,
      carried_from_week: fromWeekStart,
      sort_order: 100 + idx,
      created_by: userId ?? null,
    }))
}

/**
 * Merges content_calendar and publishing_records without double-counting linked records.
 */
export function getUnifiedPublishingItems(
  calendarItems: CalendarItem[],
  publishingRecords: PublishingRecord[]
): UnifiedPublishingItem[] {
  const recordByCalendarId = new Map<string, PublishingRecord>()
  const standaloneRecords: PublishingRecord[] = []

  for (const rec of publishingRecords) {
    if (rec.calendar_id) {
      recordByCalendarId.set(rec.calendar_id, rec)
    } else {
      standaloneRecords.push(rec)
    }
  }

  const unified: UnifiedPublishingItem[] = []

  for (const cal of calendarItems) {
    const linked = recordByCalendarId.get(cal.id)
    const platforms =
      linked && linked.platforms.length > 0
        ? linked.platforms
        : cal.platforms && cal.platforms.length > 0
          ? cal.platforms
          : cal.platform
            ? [cal.platform]
            : []

    const status = linked ? linked.publishing_status : cal.status

    unified.push({
      key: `cal-${cal.id}`,
      calendarId: cal.id,
      publishingId: linked?.id ?? null,
      title: linked?.content_title || cal.content_title,
      format: linked?.content_format || cal.content_type,
      platforms,
      date: linked?.scheduled_date || cal.publishing_date,
      time: linked?.scheduled_time || cal.publishing_time,
      status,
      publishedUrl: linked?.published_url || cal.published_url || '',
      caption: linked?.caption || cal.caption || '',
      notes: linked?.notes || cal.notes || '',
    })
  }

  for (const rec of standaloneRecords) {
    unified.push({
      key: `pub-${rec.id}`,
      calendarId: null,
      publishingId: rec.id,
      title: rec.content_title,
      format: rec.content_format,
      platforms: rec.platforms,
      date: rec.scheduled_date,
      time: rec.scheduled_time,
      status: rec.publishing_status,
      publishedUrl: rec.published_url || '',
      caption: rec.caption || '',
      notes: rec.notes || '',
    })
  }

  return unified.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
}

function makeMetric(published: number, target: number): TargetMetric {
  const percentage = target <= 0 ? (published > 0 ? 100 : 0) : Math.min(100, Math.round((published / target) * 100))
  return { published, target, percentage }
}

/**
 * Counts ONLY content whose status === 'Published' within [weekStartStr, weekEndStr].
 * Unpublished items are strictly excluded.
 */
export function calculateWeeklyPublishingProgress(
  unifiedItems: UnifiedPublishingItem[],
  weekStartStr: string,
  targets: Pick<WeeklyTargetsConfig, 'videos_target' | 'posts_target' | 'stories_target'>
): WeeklyPublishingProgress {
  const weekEndStr = getWeekEndSunday(weekStartStr)
  const publishedThisWeek = unifiedItems.filter(
    (item) =>
      item.status === 'Published' &&
      item.date >= weekStartStr &&
      item.date <= weekEndStr
  )

  const videosPublished = publishedThisWeek.filter((i) => i.format === 'Video').length
  const postsPublished = publishedThisWeek.filter((i) => i.format === 'Post').length
  const storiesPublished = publishedThisWeek.filter((i) => i.format === 'Story').length

  return {
    videos: makeMetric(videosPublished, targets.videos_target),
    posts: makeMetric(postsPublished, targets.posts_target),
    stories: makeMetric(storiesPublished, targets.stories_target),
  }
}

export function calculateMonthlySummary(
  tasks: ContentTask[],
  unifiedItems: UnifiedPublishingItem[],
  platforms: SocialPlatform[],
  year: number,
  monthIndex: number,
  todayStr: string = toISODate(new Date())
): MonthlyReportSummary {
  const { start, end } = getMonthRange(year, monthIndex)
  const monthLabel = formatMonthYear(year, monthIndex)

  const monthTasks = tasks.filter(
    (t) =>
      t.is_applicable &&
      ((t.due_date >= start && t.due_date <= end) ||
        (t.week_start_date >= start && t.week_start_date <= end))
  )

  const stats = calculateTaskCompletionStats(monthTasks, todayStr)

  const videosProduced = monthTasks
    .filter((t) => t.content_type === 'Video' && (t.is_completed || t.status === 'Completed'))
    .reduce((sum, t) => sum + Math.max(1, t.quantity || 1), 0)

  const monthItems = unifiedItems.filter((i) => i.date >= start && i.date <= end)
  const publishedItems = monthItems.filter((i) => i.status === 'Published')
  const scheduledCount = monthItems.filter((i) => i.status === 'Scheduled').length

  const videosPublished = publishedItems.filter((i) => i.format === 'Video').length
  const postsPublished = publishedItems.filter((i) => i.format === 'Post').length
  const storiesPublished = publishedItems.filter((i) => i.format === 'Story').length

  const platformCounts: Record<string, number> = {}
  for (const p of platforms) {
    platformCounts[p.name] = 0
  }

  for (const item of publishedItems) {
    for (const pName of item.platforms) {
      platformCounts[pName] = (platformCounts[pName] ?? 0) + 1
    }
  }

  return {
    monthLabel,
    totalTasks: stats.total,
    completedTasks: stats.completed,
    pendingTasks: stats.pending,
    overdueTasks: stats.overdue,
    taskCompletionPercentage: stats.percentage,
    videosProduced,
    videosPublished,
    postsPublished,
    storiesPublished,
    scheduledCount,
    publishedTotal: publishedItems.length,
    platformCounts,
  }
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '')
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function generateReportCsv(
  summary: MonthlyReportSummary,
  unifiedItems: UnifiedPublishingItem[],
  tasks: ContentTask[],
  year: number,
  monthIndex: number
): string {
  const { start, end } = getMonthRange(year, monthIndex)
  const lines: string[] = []

  lines.push(['Ayuryoga International - Monthly Social Media Report', summary.monthLabel].map(escapeCsvCell).join(','))
  lines.push('')
  lines.push(['Metric', 'Value'].map(escapeCsvCell).join(','))
  lines.push(['Total Production Tasks', summary.totalTasks].map(escapeCsvCell).join(','))
  lines.push(['Completed Production Tasks', summary.completedTasks].map(escapeCsvCell).join(','))
  lines.push(['Pending Production Tasks', summary.pendingTasks].map(escapeCsvCell).join(','))
  lines.push(['Overdue Tasks', summary.overdueTasks].map(escapeCsvCell).join(','))
  lines.push(['Monthly Task Completion %', `${summary.taskCompletionPercentage}%`].map(escapeCsvCell).join(','))
  lines.push(['Total Videos Produced', summary.videosProduced].map(escapeCsvCell).join(','))
  lines.push(['Total Videos Published', summary.videosPublished].map(escapeCsvCell).join(','))
  lines.push(['Total Posts Published', summary.postsPublished].map(escapeCsvCell).join(','))
  lines.push(['Total Stories Published', summary.storiesPublished].map(escapeCsvCell).join(','))
  lines.push(['Scheduled Content', summary.scheduledCount].map(escapeCsvCell).join(','))
  lines.push('')

  lines.push(['Platform-Wise Published Count', 'Count'].map(escapeCsvCell).join(','))
  for (const [platform, count] of Object.entries(summary.platformCounts)) {
    lines.push([platform, count].map(escapeCsvCell).join(','))
  }
  lines.push('')

  lines.push(['Publishing Schedule & History'].map(escapeCsvCell).join(','))
  lines.push(['Date', 'Time', 'Title', 'Format', 'Platforms', 'Status', 'Published URL'].map(escapeCsvCell).join(','))
  for (const item of unifiedItems.filter((i) => i.date >= start && i.date <= end)) {
    lines.push(
      [
        item.date,
        item.time,
        item.title,
        item.format,
        item.platforms.join(' | '),
        item.status,
        item.publishedUrl,
      ]
        .map(escapeCsvCell)
        .join(',')
    )
  }
  lines.push('')

  lines.push(['Weekly Production Tasks'].map(escapeCsvCell).join(','))
  lines.push(['Week Start', 'Task Name', 'Type', 'Qty', 'Assigned To', 'Due Date', 'Priority', 'Status', 'Completed Date'].map(escapeCsvCell).join(','))
  for (const t of tasks.filter((t) => (t.due_date >= start && t.due_date <= end) || (t.week_start_date >= start && t.week_start_date <= end))) {
    lines.push(
      [
        t.week_start_date,
        t.task_name,
        t.content_type,
        t.quantity,
        t.assigned_person || 'Unassigned',
        t.due_date,
        t.priority,
        t.status,
        t.completed_date || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    )
  }

  return lines.join('\n')
}
