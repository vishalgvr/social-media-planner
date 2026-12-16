import { supabase } from './supabase'
import {
  DEFAULT_LIBRARY_CATEGORIES,
  DEFAULT_PLATFORMS,
  DEFAULT_PRIORITIES,
  DEFAULT_TASK_TEMPLATES,
  DEFAULT_VIDEO_ROTATION,
  STORAGE_BUCKET,
} from './constants'
import { buildMissingWeeklyTasks } from './plannerLogic'
import type {
  CalendarItem,
  ContentTask,
  LibraryAsset,
  PublishingRecord,
  SocialPlatform,
  TaskTemplate,
  UserProfile,
  WeeklyTargetsConfig,
} from '../types/planner'

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.')
  }
  return supabase
}

export async function ensureUserProfile(authUser: {
  id: string
  email?: string
  user_metadata?: Record<string, unknown>
}): Promise<UserProfile | null> {
  const client = requireSupabase()
  const email = authUser.email ?? ''
  const fullName =
    (typeof authUser.user_metadata?.full_name === 'string' && authUser.user_metadata.full_name) ||
    email.split('@')[0] ||
    'Digital Marketing Manager'

  const { data: existing, error: fetchErr } = await client
    .from('users')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle()

  if (fetchErr) throw fetchErr
  if (existing) return existing as UserProfile

  const { data: inserted, error: insertErr } = await client
    .from('users')
    .upsert(
      {
        id: authUser.id,
        email,
        full_name: fullName,
        role: 'Digital Marketing Manager',
      },
      { onConflict: 'id' }
    )
    .select()
    .single()

  if (insertErr) throw insertErr
  return inserted as UserProfile
}

export async function fetchAllPlannerData() {
  const client = requireSupabase()

  const [
    usersRes,
    platformsRes,
    targetsRes,
    tasksRes,
    calendarRes,
    libraryRes,
    publishingRes,
  ] = await Promise.all([
    client.from('users').select('*').order('full_name', { ascending: true }),
    client.from('social_platforms').select('*').order('sort_order', { ascending: true }),
    client.from('weekly_targets').select('*').eq('is_default', true).maybeSingle(),
    client.from('content_tasks').select('*').order('week_start_date', { ascending: false }).order('sort_order', { ascending: true }),
    client.from('content_calendar').select('*').order('publishing_date', { ascending: true }).order('publishing_time', { ascending: true }),
    client.from('content_library').select('*').order('created_at', { ascending: false }),
    client.from('publishing_records').select('*').order('scheduled_date', { ascending: true }).order('scheduled_time', { ascending: true }),
  ])

  const firstError =
    usersRes.error ||
    platformsRes.error ||
    targetsRes.error ||
    tasksRes.error ||
    calendarRes.error ||
    libraryRes.error ||
    publishingRes.error

  if (firstError) {
    throw firstError
  }

  let platforms = (platformsRes.data ?? []) as SocialPlatform[]
  if (platforms.length === 0) {
    const { data: seededPlatforms, error: seedPlatErr } = await client
      .from('social_platforms')
      .upsert(DEFAULT_PLATFORMS, { onConflict: 'slug' })
      .select()
      .order('sort_order', { ascending: true })
    if (!seedPlatErr && seededPlatforms) {
      platforms = seededPlatforms as SocialPlatform[]
    }
  }

  let settings = targetsRes.data as WeeklyTargetsConfig | null
  if (!settings) {
    const { data: seededSettings, error: seedSetErr } = await client
      .from('weekly_targets')
      .insert({
        business_name: 'Ayuryoga International',
        is_default: true,
        videos_target: 3,
        posts_target: 2,
        stories_target: 2,
        content_categories: DEFAULT_LIBRARY_CATEGORIES,
        task_priorities: DEFAULT_PRIORITIES,
        default_task_templates: DEFAULT_TASK_TEMPLATES,
        video_rotation: DEFAULT_VIDEO_ROTATION,
      })
      .select()
      .single()

    if (seedSetErr) throw seedSetErr
    settings = seededSettings as WeeklyTargetsConfig
  }

  return {
    users: (usersRes.data ?? []) as UserProfile[],
    platforms,
    settings: normalizeSettings(settings),
    tasks: (tasksRes.data ?? []) as ContentTask[],
    calendarItems: (calendarRes.data ?? []) as CalendarItem[],
    libraryAssets: (libraryRes.data ?? []) as LibraryAsset[],
    publishingRecords: (publishingRes.data ?? []) as PublishingRecord[],
  }
}

function normalizeSettings(raw: WeeklyTargetsConfig): WeeklyTargetsConfig {
  return {
    ...raw,
    business_name: raw.business_name || 'Ayuryoga International',
    videos_target: raw.videos_target ?? 3,
    posts_target: raw.posts_target ?? 2,
    stories_target: raw.stories_target ?? 2,
    content_categories:
      Array.isArray(raw.content_categories) && raw.content_categories.length > 0
        ? raw.content_categories
        : DEFAULT_LIBRARY_CATEGORIES,
    task_priorities:
      Array.isArray(raw.task_priorities) && raw.task_priorities.length > 0
        ? raw.task_priorities
        : DEFAULT_PRIORITIES,
    default_task_templates:
      Array.isArray(raw.default_task_templates) && raw.default_task_templates.length > 0
        ? raw.default_task_templates
        : DEFAULT_TASK_TEMPLATES,
    video_rotation:
      Array.isArray(raw.video_rotation) && raw.video_rotation.length > 0
        ? raw.video_rotation
        : DEFAULT_VIDEO_ROTATION,
  }
}

export async function generateMissingWeekTasksInDb(
  weekStartStr: string,
  templates: TaskTemplate[],
  existingTasks: ContentTask[],
  userId?: string | null
): Promise<ContentTask[]> {
  const client = requireSupabase()
  const missing = buildMissingWeeklyTasks(weekStartStr, templates, existingTasks, userId)
  if (missing.length === 0) return []

  // Fetch current week from DB first to be safe against race conditions
  const { data: dbExisting, error: checkErr } = await client
    .from('content_tasks')
    .select('template_key')
    .eq('week_start_date', weekStartStr)
    .not('template_key', 'is', null)

  if (checkErr) throw checkErr
  const dbKeys = new Set((dbExisting ?? []).map((r) => r.template_key as string))
  const toInsert = missing.filter((m) => m.template_key && !dbKeys.has(m.template_key))
  if (toInsert.length === 0) return []

  const { data, error } = await client
    .from('content_tasks')
    .insert(toInsert)
    .select()

  if (error) {
    // Gracefully handle unique constraint race condition
    if (error.code === '23505') {
      const { data: refreshed, error: refErr } = await client
        .from('content_tasks')
        .select('*')
        .eq('week_start_date', weekStartStr)
        .order('sort_order', { ascending: true })
      if (refErr) throw refErr
      return (refreshed ?? []) as ContentTask[]
    }
    throw error
  }

  return (data ?? []) as ContentTask[]
}

export async function createTaskInDb(
  payload: Omit<ContentTask, 'id' | 'created_at' | 'updated_at'>
): Promise<ContentTask> {
  const client = requireSupabase()
  const { data, error } = await client.from('content_tasks').insert(payload).select().single()
  if (error) throw error
  return data as ContentTask
}

export async function createTasksBatchInDb(
  payloads: Array<Omit<ContentTask, 'id' | 'created_at' | 'updated_at'>>
): Promise<ContentTask[]> {
  if (payloads.length === 0) return []
  const client = requireSupabase()
  const { data, error } = await client.from('content_tasks').insert(payloads).select()
  if (error) throw error
  return (data ?? []) as ContentTask[]
}

export async function updateTaskInDb(
  id: string,
  updates: Partial<ContentTask>
): Promise<ContentTask> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('content_tasks')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data as ContentTask
}

export async function deleteTaskInDb(id: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('content_tasks').delete().eq('id', id)
  if (error) throw error
}

export async function createCalendarItemInDb(
  payload: Omit<CalendarItem, 'id' | 'created_at' | 'updated_at'>
): Promise<{ calendar: CalendarItem; publishing: PublishingRecord }> {
  const client = requireSupabase()
  const platforms = payload.platforms.length > 0 ? payload.platforms : [payload.platform || 'Instagram']

  const { data: calData, error: calErr } = await client
    .from('content_calendar')
    .insert({
      ...payload,
      platform: platforms[0],
      platforms,
    })
    .select()
    .single()

  if (calErr) throw calErr
  const calendar = calData as CalendarItem

  const { data: pubData, error: pubErr } = await client
    .from('publishing_records')
    .insert({
      calendar_id: calendar.id,
      content_title: calendar.content_title,
      content_format: calendar.content_type,
      platforms,
      scheduled_date: calendar.publishing_date,
      scheduled_time: calendar.publishing_time,
      publishing_status: calendar.status,
      published_url: calendar.published_url || '',
      caption: calendar.caption || '',
      notes: calendar.notes || '',
      published_at: calendar.status === 'Published' ? new Date().toISOString() : null,
      created_by: calendar.created_by ?? null,
    })
    .select()
    .single()

  if (pubErr) throw pubErr
  return { calendar, publishing: pubData as PublishingRecord }
}

export async function updateCalendarItemInDb(
  id: string,
  updates: Partial<CalendarItem>
): Promise<{ calendar: CalendarItem; publishing: PublishingRecord | null }> {
  const client = requireSupabase()
  const nextPlatforms =
    updates.platforms && updates.platforms.length > 0
      ? updates.platforms
      : updates.platform
        ? [updates.platform]
        : undefined

  const { data: calData, error: calErr } = await client
    .from('content_calendar')
    .update({
      ...updates,
      ...(nextPlatforms ? { platforms: nextPlatforms, platform: nextPlatforms[0] } : {}),
    })
    .eq('id', id)
    .select()
    .single()

  if (calErr) throw calErr
  const calendar = calData as CalendarItem

  // Sync linked publishing_records row if it exists
  const { data: existingPub } = await client
    .from('publishing_records')
    .select('*')
    .eq('calendar_id', id)
    .maybeSingle()

  let publishing: PublishingRecord | null = null
  if (existingPub) {
    const { data: updatedPub, error: pubErr } = await client
      .from('publishing_records')
      .update({
        content_title: calendar.content_title,
        content_format: calendar.content_type,
        platforms: calendar.platforms,
        scheduled_date: calendar.publishing_date,
        scheduled_time: calendar.publishing_time,
        publishing_status: calendar.status,
        published_url: calendar.published_url,
        caption: calendar.caption,
        notes: calendar.notes,
        published_at:
          calendar.status === 'Published'
            ? existingPub.published_at || new Date().toISOString()
            : null,
      })
      .eq('id', existingPub.id)
      .select()
      .single()

    if (pubErr) throw pubErr
    publishing = updatedPub as PublishingRecord
  }

  return { calendar, publishing }
}

export async function deleteCalendarItemInDb(id: string): Promise<void> {
  const client = requireSupabase()
  // Remove linked publishing record cleanly so orphaned duplicates don't linger
  await client.from('publishing_records').delete().eq('calendar_id', id)
  const { error } = await client.from('content_calendar').delete().eq('id', id)
  if (error) throw error
}

export async function createPublishingRecordInDb(
  payload: Omit<PublishingRecord, 'id' | 'created_at' | 'updated_at'>
): Promise<{ publishing: PublishingRecord; calendar: CalendarItem | null }> {
  const client = requireSupabase()
  const platforms = payload.platforms.length > 0 ? payload.platforms : ['Instagram']

  let calendarId = payload.calendar_id
  let calendar: CalendarItem | null = null

  if (!calendarId) {
    const { data: calData, error: calErr } = await client
      .from('content_calendar')
      .insert({
        content_title: payload.content_title,
        content_type: payload.content_format,
        platform: platforms[0],
        platforms,
        publishing_date: payload.scheduled_date,
        publishing_time: payload.scheduled_time || '10:00',
        status: payload.publishing_status,
        notes: payload.notes || '',
        caption: payload.caption || '',
        published_url: payload.published_url || '',
        created_by: payload.created_by ?? null,
      })
      .select()
      .single()

    if (calErr) throw calErr
    calendar = calData as CalendarItem
    calendarId = calendar.id
  }

  const { data: pubData, error: pubErr } = await client
    .from('publishing_records')
    .insert({
      ...payload,
      calendar_id: calendarId,
      platforms,
      published_at: payload.publishing_status === 'Published' ? new Date().toISOString() : null,
    })
    .select()
    .single()

  if (pubErr) throw pubErr
  return { publishing: pubData as PublishingRecord, calendar }
}

export async function updatePublishingRecordInDb(
  id: string,
  updates: Partial<PublishingRecord>
): Promise<{ publishing: PublishingRecord; calendar: CalendarItem | null }> {
  const client = requireSupabase()
  const { data: pubData, error: pubErr } = await client
    .from('publishing_records')
    .update({
      ...updates,
      ...(updates.publishing_status
        ? {
            published_at:
              updates.publishing_status === 'Published' ? new Date().toISOString() : null,
          }
        : {}),
    })
    .eq('id', id)
    .select()
    .single()

  if (pubErr) throw pubErr
  const publishing = pubData as PublishingRecord

  let calendar: CalendarItem | null = null
  if (publishing.calendar_id) {
    const { data: calData, error: calErr } = await client
      .from('content_calendar')
      .update({
        content_title: publishing.content_title,
        content_type: publishing.content_format,
        platform: publishing.platforms[0] || 'Instagram',
        platforms: publishing.platforms,
        publishing_date: publishing.scheduled_date,
        publishing_time: publishing.scheduled_time,
        status: publishing.publishing_status,
        published_url: publishing.published_url,
        caption: publishing.caption,
        notes: publishing.notes,
      })
      .eq('id', publishing.calendar_id)
      .select()
      .single()

    if (!calErr && calData) {
      calendar = calData as CalendarItem
    }
  }

  return { publishing, calendar }
}

export async function deletePublishingRecordInDb(id: string, calendarId: string | null): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('publishing_records').delete().eq('id', id)
  if (error) throw error
  if (calendarId) {
    await client.from('content_calendar').delete().eq('id', calendarId)
  }
}

export async function uploadAssetFile(
  file: File,
  folder: 'library' | 'task-references'
): Promise<{ publicUrl: string; storagePath: string; mediaType: 'image' | 'video' }> {
  const client = requireSupabase()
  const sanitized = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const storagePath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${sanitized}`
  const mediaType: 'image' | 'video' = file.type.startsWith('video/') ? 'video' : 'image'

  const { error: uploadErr } = await client.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
    })

  if (uploadErr) throw uploadErr

  const { data } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath)
  return {
    publicUrl: data.publicUrl,
    storagePath,
    mediaType,
  }
}

export async function removeStorageFile(storagePath: string): Promise<void> {
  if (!storagePath) return
  const client = requireSupabase()
  await client.storage.from(STORAGE_BUCKET).remove([storagePath])
}

export async function createLibraryAssetInDb(
  payload: Omit<LibraryAsset, 'id' | 'created_at' | 'updated_at'>
): Promise<LibraryAsset> {
  const client = requireSupabase()
  const { data, error } = await client.from('content_library').insert(payload).select().single()
  if (error) throw error
  return data as LibraryAsset
}

export async function updateLibraryAssetInDb(
  id: string,
  updates: Partial<LibraryAsset>
): Promise<LibraryAsset> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('content_library')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data as LibraryAsset
}

export async function deleteLibraryAssetInDb(asset: LibraryAsset): Promise<void> {
  const client = requireSupabase()
  if (asset.storage_path) {
    await removeStorageFile(asset.storage_path)
  }
  const { error } = await client.from('content_library').delete().eq('id', asset.id)
  if (error) throw error
}

export async function updateSettingsInDb(
  id: string,
  updates: Partial<WeeklyTargetsConfig>
): Promise<WeeklyTargetsConfig> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('weekly_targets')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return normalizeSettings(data as WeeklyTargetsConfig)
}

export async function upsertPlatformInDb(
  platform: Partial<SocialPlatform> & { name: string; slug: string }
): Promise<SocialPlatform> {
  const client = requireSupabase()
  if (platform.id) {
    const { data, error } = await client
      .from('social_platforms')
      .update({
        name: platform.name,
        slug: platform.slug,
        color: platform.color,
        is_active: platform.is_active,
        sort_order: platform.sort_order,
      })
      .eq('id', platform.id)
      .select()
      .single()
    if (error) throw error
    return data as SocialPlatform
  } else {
    const { data, error } = await client
      .from('social_platforms')
      .insert({
        name: platform.name,
        slug: platform.slug,
        color: platform.color ?? '#0C383B',
        is_active: platform.is_active ?? true,
        sort_order: platform.sort_order ?? 99,
      })
      .select()
      .single()
    if (error) throw error
    return data as SocialPlatform
  }
}

export async function deletePlatformInDb(id: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('social_platforms').delete().eq('id', id)
  if (error) throw error
}
