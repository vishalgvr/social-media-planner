import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import {
  DEFAULT_LIBRARY_CATEGORIES,
  DEFAULT_PRIORITIES,
  DEFAULT_TASK_TEMPLATES,
  DEFAULT_VIDEO_ROTATION,
} from '../lib/constants'
import {
  buildCarryForwardPayloads,
  getWeekStartMonday,
  toISODate,
} from '../lib/plannerLogic'
import {
  createCalendarItemInDb,
  createLibraryAssetInDb,
  createPublishingRecordInDb,
  createTaskInDb,
  createTasksBatchInDb,
  deleteCalendarItemInDb,
  deleteLibraryAssetInDb,
  deletePlatformInDb,
  deletePublishingRecordInDb,
  deleteTaskInDb,
  ensureUserProfile,
  fetchAllPlannerData,
  generateMissingWeekTasksInDb,
  removeStorageFile,
  updateCalendarItemInDb,
  updateLibraryAssetInDb,
  updatePublishingRecordInDb,
  updateSettingsInDb,
  updateTaskInDb,
  uploadAssetFile,
  upsertPlatformInDb,
} from '../lib/plannerService'
import type {
  CalendarItem,
  ContentTask,
  LibraryAsset,
  PublishingRecord,
  SocialPlatform,
  UserProfile,
  WeeklyTargetsConfig,
} from '../types/planner'

const FALLBACK_SETTINGS: WeeklyTargetsConfig = {
  id: 'default',
  business_name: 'Ayuryoga International',
  is_default: true,
  week_start_date: null,
  videos_target: 3,
  posts_target: 2,
  stories_target: 2,
  content_categories: DEFAULT_LIBRARY_CATEGORIES,
  task_priorities: DEFAULT_PRIORITIES,
  default_task_templates: DEFAULT_TASK_TEMPLATES,
  video_rotation: DEFAULT_VIDEO_ROTATION,
}

interface PlannerContextValue {
  configured: boolean
  authLoading: boolean
  dataLoading: boolean
  error: string | null
  clearError: () => void
  session: Session | null
  authUser: User | null
  currentUser: UserProfile | null
  users: UserProfile[]
  platforms: SocialPlatform[]
  settings: WeeklyTargetsConfig
  tasks: ContentTask[]
  calendarItems: CalendarItem[]
  libraryAssets: LibraryAsset[]
  publishingRecords: PublishingRecord[]
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, fullName: string) => Promise<{ needsEmailConfirm: boolean }>
  signOut: () => Promise<void>
  refreshAll: () => Promise<void>
  ensureWeekTasks: (weekStartStr: string) => Promise<void>
  createTask: (payload: Omit<ContentTask, 'id' | 'created_at' | 'updated_at'>) => Promise<ContentTask>
  updateTask: (id: string, updates: Partial<ContentTask>) => Promise<ContentTask>
  toggleTaskCompleted: (task: ContentTask) => Promise<void>
  deleteTask: (id: string) => Promise<void>
  carryForwardTasks: (fromWeekStart: string, toWeekStart: string) => Promise<number>
  uploadTaskReference: (file: File) => Promise<{ publicUrl: string; storagePath: string; mediaType: 'image' | 'video' }>
  createCalendarItem: (payload: Omit<CalendarItem, 'id' | 'created_at' | 'updated_at'>) => Promise<CalendarItem>
  updateCalendarItem: (id: string, updates: Partial<CalendarItem>) => Promise<void>
  deleteCalendarItem: (id: string) => Promise<void>
  createLibraryAsset: (
    payload: Omit<LibraryAsset, 'id' | 'created_at' | 'updated_at' | 'file_url' | 'storage_path' | 'media_type'>,
    file?: File | null
  ) => Promise<LibraryAsset>
  updateLibraryAsset: (id: string, updates: Partial<LibraryAsset>) => Promise<void>
  deleteLibraryAsset: (asset: LibraryAsset) => Promise<void>
  createPublishingRecord: (payload: Omit<PublishingRecord, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
  updatePublishingRecord: (id: string, updates: Partial<PublishingRecord>) => Promise<void>
  deletePublishingRecord: (record: PublishingRecord) => Promise<void>
  updateSettings: (updates: Partial<WeeklyTargetsConfig>) => Promise<void>
  savePlatform: (platform: Partial<SocialPlatform> & { name: string; slug: string }) => Promise<void>
  deletePlatform: (id: string) => Promise<void>
}

const PlannerContext = createContext<PlannerContextValue | null>(null)

export function PlannerProvider({ children }: { children: ReactNode }) {
  const [authLoading, setAuthLoading] = useState(true)
  const [dataLoading, setDataLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null)

  const [users, setUsers] = useState<UserProfile[]>([])
  const [platforms, setPlatforms] = useState<SocialPlatform[]>([])
  const [settings, setSettings] = useState<WeeklyTargetsConfig>(FALLBACK_SETTINGS)
  const [tasks, setTasks] = useState<ContentTask[]>([])
  const [calendarItems, setCalendarItems] = useState<CalendarItem[]>([])
  const [libraryAssets, setLibraryAssets] = useState<LibraryAsset[]>([])
  const [publishingRecords, setPublishingRecords] = useState<PublishingRecord[]>([])

  const clearError = useCallback(() => setError(null), [])

  const loadPlannerData = useCallback(async (user: User) => {
    setDataLoading(true)
    setError(null)
    try {
      const profile = await ensureUserProfile(user)
      setCurrentUser(profile)

      const data = await fetchAllPlannerData()
      setUsers(data.users)
      setPlatforms(data.platforms)
      setSettings(data.settings)

      // Automatically generate current week's template tasks if not created yet
      const currentWeekStart = getWeekStartMonday(new Date())
      const generated = await generateMissingWeekTasksInDb(
        currentWeekStart,
        data.settings.default_task_templates,
        data.tasks,
        user.id
      )

      const mergedTasks = [...data.tasks]
      for (const g of generated) {
        if (!mergedTasks.some((t) => t.id === g.id)) {
          mergedTasks.push(g)
        }
      }
      setTasks(mergedTasks)
      setCalendarItems(data.calendarItems)
      setLibraryAssets(data.libraryAssets)
      setPublishingRecords(data.publishingRecords)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load workspace data from Supabase.'
      setError(message)
    } finally {
      setDataLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false)
      return
    }

    let mounted = true

    supabase.auth.getSession().then(({ data, error: sessionErr }) => {
      if (!mounted) return
      if (sessionErr) {
        setError(sessionErr.message)
      }
      setSession(data.session)
      setAuthLoading(false)
      if (data.session?.user) {
        void loadPlannerData(data.session.user)
      }
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return
      setSession(nextSession)
      if (nextSession?.user) {
        void loadPlannerData(nextSession.user)
      } else {
        setCurrentUser(null)
        setTasks([])
        setCalendarItems([])
        setLibraryAssets([])
        setPublishingRecords([])
      }
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [loadPlannerData])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    setError(null)
    const { error: err } = await supabase.auth.signInWithPassword({ email, password })
    if (err) throw err
  }, [])

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    setError(null)
    const { data, error: err } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          role: 'Digital Marketing Manager',
        },
      },
    })
    if (err) throw err
    return { needsEmailConfirm: !data.session }
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    const { error: err } = await supabase.auth.signOut()
    if (err) setError(err.message)
  }, [])

  const refreshAll = useCallback(async () => {
    if (!session?.user) return
    await loadPlannerData(session.user)
  }, [loadPlannerData, session])

  const ensureWeekTasks = useCallback(
    async (weekStartStr: string) => {
      if (!session?.user) return
      try {
        const created = await generateMissingWeekTasksInDb(
          weekStartStr,
          settings.default_task_templates,
          tasks,
          session.user.id
        )
        if (created.length > 0) {
          setTasks((prev) => {
            const existingIds = new Set(prev.map((t) => t.id))
            const additions = created.filter((c) => !existingIds.has(c.id))
            return [...prev, ...additions]
          })
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to generate weekly tasks.')
      }
    },
    [session, settings.default_task_templates, tasks]
  )

  const createTask = useCallback(
    async (payload: Omit<ContentTask, 'id' | 'created_at' | 'updated_at'>) => {
      const created = await createTaskInDb({
        ...payload,
        created_by: payload.created_by ?? session?.user.id ?? null,
      })
      setTasks((prev) => [...prev, created])
      return created
    },
    [session]
  )

  const updateTask = useCallback(async (id: string, updates: Partial<ContentTask>) => {
    const updated = await updateTaskInDb(id, updates)
    setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)))
    return updated
  }, [])

  const toggleTaskCompleted = useCallback(
    async (task: ContentTask) => {
      const nextCompleted = !task.is_completed
      const updated = await updateTaskInDb(task.id, {
        is_completed: nextCompleted,
        status: nextCompleted ? 'Completed' : 'Pending',
        completed_date: nextCompleted ? toISODate(new Date()) : null,
      })
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)))
    },
    []
  )

  const deleteTask = useCallback(async (id: string) => {
    const target = tasks.find((t) => t.id === id)
    await deleteTaskInDb(id)
    if (target?.reference_path) {
      await removeStorageFile(target.reference_path).catch(() => {})
    }
    setTasks((prev) => prev.filter((t) => t.id !== id))
  }, [tasks])

  const carryForwardTasks = useCallback(
    async (fromWeekStart: string, toWeekStart: string) => {
      const targetExisting = tasks.filter((t) => t.week_start_date === toWeekStart)
      const payloads = buildCarryForwardPayloads(
        tasks,
        fromWeekStart,
        toWeekStart,
        targetExisting,
        session?.user.id
      )
      if (payloads.length === 0) return 0
      const created = await createTasksBatchInDb(payloads)
      setTasks((prev) => [...prev, ...created])
      return created.length
    },
    [session, tasks]
  )

  const uploadTaskReference = useCallback(async (file: File) => {
    return uploadAssetFile(file, 'task-references')
  }, [])

  const createCalendarItem = useCallback(
    async (payload: Omit<CalendarItem, 'id' | 'created_at' | 'updated_at'>) => {
      const { calendar, publishing } = await createCalendarItemInDb({
        ...payload,
        created_by: payload.created_by ?? session?.user.id ?? null,
      })
      setCalendarItems((prev) => [...prev, calendar])
      setPublishingRecords((prev) => [...prev, publishing])
      return calendar
    },
    [session]
  )

  const updateCalendarItem = useCallback(
    async (id: string, updates: Partial<CalendarItem>) => {
      const { calendar, publishing } = await updateCalendarItemInDb(id, updates)
      setCalendarItems((prev) => prev.map((c) => (c.id === id ? calendar : c)))
      if (publishing) {
        setPublishingRecords((prev) => prev.map((p) => (p.id === publishing.id ? publishing : p)))
      }
    },
    []
  )

  const deleteCalendarItem = useCallback(async (id: string) => {
    await deleteCalendarItemInDb(id)
    setCalendarItems((prev) => prev.filter((c) => c.id !== id))
    setPublishingRecords((prev) => prev.filter((p) => p.calendar_id !== id))
  }, [])

  const createLibraryAsset = useCallback(
    async (
      payload: Omit<
        LibraryAsset,
        'id' | 'created_at' | 'updated_at' | 'file_url' | 'storage_path' | 'media_type'
      >,
      file?: File | null
    ) => {
      let fileUrl = ''
      let storagePath = ''
      let mediaType: 'image' | 'video' = 'image'

      if (file) {
        const uploaded = await uploadAssetFile(file, 'library')
        fileUrl = uploaded.publicUrl
        storagePath = uploaded.storagePath
        mediaType = uploaded.mediaType
      }

      const created = await createLibraryAssetInDb({
        ...payload,
        file_url: fileUrl,
        storage_path: storagePath,
        media_type: mediaType,
        created_by: payload.created_by ?? session?.user.id ?? null,
      })
      setLibraryAssets((prev) => [created, ...prev])
      return created
    },
    [session]
  )

  const updateLibraryAsset = useCallback(async (id: string, updates: Partial<LibraryAsset>) => {
    const updated = await updateLibraryAssetInDb(id, updates)
    setLibraryAssets((prev) => prev.map((a) => (a.id === id ? updated : a)))
  }, [])

  const deleteLibraryAsset = useCallback(async (asset: LibraryAsset) => {
    await deleteLibraryAssetInDb(asset)
    setLibraryAssets((prev) => prev.filter((a) => a.id !== asset.id))
  }, [])

  const createPublishingRecord = useCallback(
    async (payload: Omit<PublishingRecord, 'id' | 'created_at' | 'updated_at'>) => {
      const { publishing, calendar } = await createPublishingRecordInDb({
        ...payload,
        created_by: payload.created_by ?? session?.user.id ?? null,
      })
      setPublishingRecords((prev) => [...prev, publishing])
      if (calendar) {
        setCalendarItems((prev) => [...prev, calendar])
      }
    },
    [session]
  )

  const updatePublishingRecord = useCallback(
    async (id: string, updates: Partial<PublishingRecord>) => {
      const { publishing, calendar } = await updatePublishingRecordInDb(id, updates)
      setPublishingRecords((prev) => prev.map((p) => (p.id === id ? publishing : p)))
      if (calendar) {
        setCalendarItems((prev) => prev.map((c) => (c.id === calendar.id ? calendar : c)))
      }
    },
    []
  )

  const deletePublishingRecord = useCallback(async (record: PublishingRecord) => {
    await deletePublishingRecordInDb(record.id, record.calendar_id)
    setPublishingRecords((prev) => prev.filter((p) => p.id !== record.id))
    if (record.calendar_id) {
      setCalendarItems((prev) => prev.filter((c) => c.id !== record.calendar_id))
    }
  }, [])

  const updateSettings = useCallback(
    async (updates: Partial<WeeklyTargetsConfig>) => {
      const updated = await updateSettingsInDb(settings.id, {
        ...updates,
        updated_by: session?.user.id ?? null,
      })
      setSettings(updated)
    },
    [session, settings.id]
  )

  const savePlatform = useCallback(
    async (platform: Partial<SocialPlatform> & { name: string; slug: string }) => {
      const saved = await upsertPlatformInDb(platform)
      setPlatforms((prev) => {
        const exists = prev.some((p) => p.id === saved.id)
        const next = exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [...prev, saved]
        return next.sort((a, b) => a.sort_order - b.sort_order)
      })
    },
    []
  )

  const deletePlatform = useCallback(async (id: string) => {
    await deletePlatformInDb(id)
    setPlatforms((prev) => prev.filter((p) => p.id !== id))
  }, [])

  const value = useMemo<PlannerContextValue>(
    () => ({
      configured: isSupabaseConfigured,
      authLoading,
      dataLoading,
      error,
      clearError,
      session,
      authUser: session?.user ?? null,
      currentUser,
      users,
      platforms,
      settings,
      tasks,
      calendarItems,
      libraryAssets,
      publishingRecords,
      signIn,
      signUp,
      signOut,
      refreshAll,
      ensureWeekTasks,
      createTask,
      updateTask,
      toggleTaskCompleted,
      deleteTask,
      carryForwardTasks,
      uploadTaskReference,
      createCalendarItem,
      updateCalendarItem,
      deleteCalendarItem,
      createLibraryAsset,
      updateLibraryAsset,
      deleteLibraryAsset,
      createPublishingRecord,
      updatePublishingRecord,
      deletePublishingRecord,
      updateSettings,
      savePlatform,
      deletePlatform,
    }),
    [
      authLoading,
      calendarItems,
      carryForwardTasks,
      clearError,
      createCalendarItem,
      createLibraryAsset,
      createPublishingRecord,
      createTask,
      currentUser,
      dataLoading,
      deleteCalendarItem,
      deleteLibraryAsset,
      deletePlatform,
      deletePublishingRecord,
      deleteTask,
      ensureWeekTasks,
      error,
      libraryAssets,
      platforms,
      publishingRecords,
      refreshAll,
      savePlatform,
      session,
      settings,
      signIn,
      signOut,
      signUp,
      tasks,
      toggleTaskCompleted,
      updateCalendarItem,
      updateLibraryAsset,
      updatePublishingRecord,
      updateSettings,
      updateTask,
      uploadTaskReference,
      users,
    ]
  )

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>
}

export function usePlanner(): PlannerContextValue {
  const ctx = useContext(PlannerContext)
  if (!ctx) throw new Error('usePlanner must be used within PlannerProvider')
  return ctx
}
