import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PLATFORMS,
  DEFAULT_TASK_TEMPLATES,
  DEFAULT_VIDEO_ROTATION,
} from './constants'
import {
  buildCarryForwardPayloads,
  buildMissingWeeklyTasks,
  calculateMonthlySummary,
  calculateTaskCompletionStats,
  calculateWeeklyPublishingProgress,
  generateReportCsv,
  getUnifiedPublishingItems,
  getWeekOfMonthRotation,
  getWeekStartMonday,
  isTaskOverdue,
} from './plannerLogic'
import type {
  CalendarItem,
  ContentTask,
  PublishingRecord,
  SocialPlatform,
} from '../types/planner'

function makeTask(overrides: Partial<ContentTask> = {}): ContentTask {
  return {
    id: overrides.id ?? 't-1',
    week_start_date: '2026-12-14',
    template_key: null,
    task_name: 'Doctor Talk Video',
    content_type: 'Video',
    quantity: 1,
    is_applicable: true,
    assigned_person: 'Manager',
    due_date: '2026-12-16',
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
    sort_order: 1,
    ...overrides,
  }
}

describe('Weekly task generation and carry-forward', () => {
  it('generates the 9 default weekly checklist items and prevents duplicates', () => {
    const firstPass = buildMissingWeeklyTasks('2026-12-14', DEFAULT_TASK_TEMPLATES, [], 'user-1')
    expect(firstPass).toHaveLength(9)

    const existing: ContentTask[] = firstPass.map((p, idx) => ({
      ...p,
      id: `task-${idx}`,
    }))

    // Re-running for the same week returns 0 new tasks
    const secondPass = buildMissingWeeklyTasks(
      '2026-12-14',
      DEFAULT_TASK_TEMPLATES,
      existing,
      'user-1'
    )
    expect(secondPass).toHaveLength(0)

    // Festival poster defaults to not applicable (As applicable)
    const festival = firstPass.find((t) => t.template_key === 'festival_poster')
    expect(festival?.is_applicable).toBe(false)
    expect(festival?.quantity).toBe(0)
  })

  it('carries forward only incomplete applicable tasks without duplicating', () => {
    const completedTask = makeTask({
      id: 't1',
      task_name: 'Testimonial Review Video',
      is_completed: true,
      status: 'Completed',
      completed_date: '2026-12-15',
    })
    const incompleteTask = makeTask({
      id: 't2',
      task_name: 'Treatment Video',
      is_completed: false,
      status: 'Pending',
      template_key: 'treatment_video',
    })
    const notApplicableTask = makeTask({
      id: 't3',
      task_name: 'Festival Poster',
      is_applicable: false,
      content_type: 'Post',
    })

    const payloads = buildCarryForwardPayloads(
      [completedTask, incompleteTask, notApplicableTask],
      '2026-12-14',
      '2026-12-21',
      [],
      'user-1'
    )

    expect(payloads).toHaveLength(1)
    expect(payloads[0].task_name).toBe('Treatment Video')
    expect(payloads[0].carried_from_week).toBe('2026-12-14')

    // Carrying forward again when target already has the task returns 0
    const targetExisting = [
      makeTask({
        id: 't-next',
        week_start_date: '2026-12-21',
        task_name: 'Treatment Video',
        content_type: 'Video',
      }),
    ]
    const duplicateAttempt = buildCarryForwardPayloads(
      [incompleteTask],
      '2026-12-14',
      '2026-12-21',
      targetExisting,
      'user-1'
    )
    expect(duplicateAttempt).toHaveLength(0)
  })
})

describe('Overdue and completion percentage calculations', () => {
  it('flags overdue tasks accurately and calculates weekly completion %', () => {
    const tasks: ContentTask[] = [
      makeTask({ id: '1', due_date: '2026-12-15', is_completed: true, status: 'Completed' }),
      makeTask({ id: '2', due_date: '2026-12-15', is_completed: false, status: 'Pending' }),
      makeTask({ id: '3', due_date: '2026-12-18', is_completed: false, status: 'In Progress' }),
      makeTask({
        id: '4',
        due_date: '2026-12-14',
        is_applicable: false,
        is_completed: false,
      }),
    ]

    expect(isTaskOverdue(tasks[0], '2026-12-16')).toBe(false)
    expect(isTaskOverdue(tasks[1], '2026-12-16')).toBe(true)
    expect(isTaskOverdue(tasks[2], '2026-12-16')).toBe(false)
    expect(isTaskOverdue(tasks[3], '2026-12-16')).toBe(false)

    const stats = calculateTaskCompletionStats(tasks, '2026-12-16')
    expect(stats).toEqual({
      total: 3,
      completed: 1,
      pending: 2,
      overdue: 1,
      percentage: 33,
    })
  })
})

describe('Publishing targets, deduplication, and monthly reports', () => {
  it('excludes unpublished videos from publishing targets and deduplicates linked calendar records', () => {
    const calendar: CalendarItem[] = [
      {
        id: 'cal-1',
        content_title: 'Doctor Talk Episode 1',
        content_type: 'Video',
        platform: 'YouTube',
        platforms: ['YouTube', 'Instagram'],
        publishing_date: '2026-12-16',
        publishing_time: '10:00',
        status: 'Published',
        notes: '',
        caption: '',
        published_url: 'https://youtube.com/watch?v=1',
        library_asset_id: null,
      },
      {
        id: 'cal-2',
        content_title: 'Treatment Video (Still Scheduled)',
        content_type: 'Video',
        platform: 'Instagram',
        platforms: ['Instagram'],
        publishing_date: '2026-12-17',
        publishing_time: '11:00',
        status: 'Scheduled',
        notes: '',
        caption: '',
        published_url: '',
        library_asset_id: null,
      },
    ]

    const publishing: PublishingRecord[] = [
      {
        id: 'pub-1',
        calendar_id: 'cal-1',
        content_title: 'Doctor Talk Episode 1',
        content_format: 'Video',
        platforms: ['YouTube', 'Instagram'],
        scheduled_date: '2026-12-16',
        scheduled_time: '10:00',
        publishing_status: 'Published',
        published_url: 'https://youtube.com/watch?v=1',
        caption: '',
        notes: '',
        published_at: '2026-12-16T10:00:00Z',
      },
      {
        id: 'pub-2',
        calendar_id: null,
        content_title: 'Morning Health Tip Story',
        content_format: 'Story',
        platforms: ['Instagram', 'Facebook'],
        scheduled_date: '2026-12-16',
        scheduled_time: '09:00',
        publishing_status: 'Published',
        published_url: 'https://instagram.com/stories/1',
        caption: '',
        notes: '',
        published_at: '2026-12-16T09:00:00Z',
      },
    ]

    const unified = getUnifiedPublishingItems(calendar, publishing)
    // cal-1 + pub-1 merged into 1 item; cal-2 + pub-2 = 3 total
    expect(unified).toHaveLength(3)

    const weekStart = getWeekStartMonday('2026-12-16')
    expect(weekStart).toBe('2026-12-14')

    const progress = calculateWeeklyPublishingProgress(unified, weekStart, {
      videos_target: 3,
      posts_target: 2,
      stories_target: 2,
    })

    // Only cal-1 is Published Video (cal-2 is Scheduled so NOT counted)
    expect(progress.videos.published).toBe(1)
    expect(progress.videos.target).toBe(3)
    expect(progress.stories.published).toBe(1)
    expect(progress.posts.published).toBe(0)

    const platforms: SocialPlatform[] = DEFAULT_PLATFORMS.map((p, idx) => ({
      ...p,
      id: `p-${idx}`,
    }))

    const tasks = [
      makeTask({
        id: 'vt-1',
        content_type: 'Video',
        quantity: 1,
        is_completed: true,
        status: 'Completed',
        due_date: '2026-12-16',
      }),
    ]

    const summary = calculateMonthlySummary(tasks, unified, platforms, 2026, 11, '2026-12-16')
    expect(summary.videosProduced).toBe(1)
    expect(summary.videosPublished).toBe(1)
    expect(summary.storiesPublished).toBe(1)
    expect(summary.scheduledCount).toBe(1)
    expect(summary.platformCounts['YouTube']).toBe(1)
    expect(summary.platformCounts['Instagram']).toBe(2)
    expect(summary.platformCounts['Facebook']).toBe(1)

    const csv = generateReportCsv(summary, unified, tasks, 2026, 11)
    expect(csv).toContain('Ayuryoga International - Monthly Social Media Report')
    expect(csv).toContain('Doctor Talk Episode 1')
  })

  it('selects the correct weekly video rotation slot for Week 1 to Week 4', () => {
    const w1 = getWeekOfMonthRotation('2026-12-01', DEFAULT_VIDEO_ROTATION)
    const w2 = getWeekOfMonthRotation('2026-12-07', DEFAULT_VIDEO_ROTATION)
    const w3 = getWeekOfMonthRotation('2026-12-14', DEFAULT_VIDEO_ROTATION)
    const w4 = getWeekOfMonthRotation('2026-12-21', DEFAULT_VIDEO_ROTATION)

    expect(w1?.week).toBe(1)
    expect(w2?.week).toBe(2)
    expect(w3?.week).toBe(3)
    expect(w4?.week).toBe(4)
    expect(w2?.videos).toContain('Vaidyaratnam Video')
  })
})
