import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  ArrowRightCircle,
  CalendarPlus,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react'
import { usePlanner } from '../context/PlannerContext'
import {
  addDays,
  calculateTaskCompletionStats,
  calculateWeeklyPublishingProgress,
  formatReadableDate,
  formatShortDate,
  formatWeekRange,
  getUnifiedPublishingItems,
  getWeekOfMonthRotation,
  getWeekStartMonday,
  isTaskOverdue,
  toISODate,
} from '../lib/plannerLogic'
import { CONTENT_TYPES } from '../lib/constants'
import { ContentModal } from '../components/ContentModal'
import { ContentTypeBadge, PriorityBadge } from '../components/ui/Badges'
import { Modal } from '../components/ui/Modal'
import { EmptyState, LoadingState } from '../components/ui/States'
import type { ContentTask, ContentType, TaskStatus } from '../types/planner'

export function WeeklyTasksPage() {
  const {
    tasks,
    calendarItems,
    publishingRecords,
    settings,
    users,
    dataLoading,
    ensureWeekTasks,
    createTask,
    updateTask,
    toggleTaskCompleted,
    deleteTask,
    carryForwardTasks,
    uploadTaskReference,
  } = usePlanner()

  const todayStr = toISODate(new Date())
  const currentWeekStart = getWeekStartMonday(new Date())
  const [selectedWeekStart, setSelectedWeekStart] = useState(currentWeekStart)
  const [notice, setNotice] = useState<string | null>(null)

  // Task Modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<ContentTask | null>(null)
  const [taskName, setTaskName] = useState('')
  const [contentType, setContentType] = useState<ContentType>('Video')
  const [quantity, setQuantity] = useState(1)
  const [isApplicable, setIsApplicable] = useState(true)
  const [assignedPerson, setAssignedPerson] = useState('')
  const [dueDate, setDueDate] = useState(todayStr)
  const [priority, setPriority] = useState('Medium')
  const [status, setStatus] = useState<TaskStatus>('Pending')
  const [completedDate, setCompletedDate] = useState('')
  const [notes, setNotes] = useState('')
  const [referenceFile, setReferenceFile] = useState<File | null>(null)
  const [referenceUrl, setReferenceUrl] = useState('')
  const [referencePath, setReferencePath] = useState('')
  const [referenceType, setReferenceType] = useState<'' | 'image' | 'video'>('')
  const [savingTask, setSavingTask] = useState(false)
  const [taskFormError, setTaskFormError] = useState<string | null>(null)

  // Publish selection modal state
  const [publishModalTask, setPublishModalTask] = useState<ContentTask | null>(null)

  // Generate default weekly tasks whenever user navigates to a week that has none
  useEffect(() => {
    const hasTasksForWeek = tasks.some((t) => t.week_start_date === selectedWeekStart)
    if (!hasTasksForWeek && !dataLoading) {
      void ensureWeekTasks(selectedWeekStart)
    }
  }, [selectedWeekStart, tasks, dataLoading, ensureWeekTasks])

  const weekTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.week_start_date === selectedWeekStart)
        .sort((a, b) => a.sort_order - b.sort_order),
    [tasks, selectedWeekStart]
  )

  const stats = useMemo(
    () => calculateTaskCompletionStats(weekTasks, todayStr),
    [weekTasks, todayStr]
  )

  const unifiedItems = useMemo(
    () => getUnifiedPublishingItems(calendarItems, publishingRecords),
    [calendarItems, publishingRecords]
  )

  const weeklyPublishing = useMemo(
    () => calculateWeeklyPublishingProgress(unifiedItems, selectedWeekStart, settings),
    [unifiedItems, selectedWeekStart, settings]
  )

  const weekRotation = useMemo(
    () => getWeekOfMonthRotation(selectedWeekStart, settings.video_rotation),
    [selectedWeekStart, settings.video_rotation]
  )

  const previousWeekStart = addDays(selectedWeekStart, -7)
  const nextWeekStart = addDays(selectedWeekStart, 7)

  const prevWeekIncompleteCount = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.week_start_date === previousWeekStart &&
          t.is_applicable &&
          !t.is_completed &&
          t.status !== 'Completed'
      ).length,
    [tasks, previousWeekStart]
  )

  const currentIncompleteCount = useMemo(
    () =>
      weekTasks.filter(
        (t) => t.is_applicable && !t.is_completed && t.status !== 'Completed'
      ).length,
    [weekTasks]
  )

  const openCreateModal = () => {
    setEditingTask(null)
    setTaskName('')
    setContentType('Video')
    setQuantity(1)
    setIsApplicable(true)
    setAssignedPerson('')
    setDueDate(addDays(selectedWeekStart, 3))
    setPriority('Medium')
    setStatus('Pending')
    setCompletedDate('')
    setNotes('')
    setReferenceFile(null)
    setReferenceUrl('')
    setReferencePath('')
    setReferenceType('')
    setTaskFormError(null)
    setTaskModalOpen(true)
  }

  const openEditModal = (task: ContentTask) => {
    setEditingTask(task)
    setTaskName(task.task_name)
    setContentType(task.content_type)
    setQuantity(task.quantity)
    setIsApplicable(task.is_applicable)
    setAssignedPerson(task.assigned_person)
    setDueDate(task.due_date)
    setPriority(task.priority)
    setStatus(task.status)
    setCompletedDate(task.completed_date || '')
    setNotes(task.notes || '')
    setReferenceFile(null)
    setReferenceUrl(task.reference_url || '')
    setReferencePath(task.reference_path || '')
    setReferenceType(task.reference_type || '')
    setTaskFormError(null)
    setTaskModalOpen(true)
  }

  const handleSaveTask = async (e: FormEvent) => {
    e.preventDefault()
    if (!taskName.trim()) {
      setTaskFormError('Task name is required.')
      return
    }
    setSavingTask(true)
    setTaskFormError(null)
    try {
      let nextUrl = referenceUrl
      let nextPath = referencePath
      let nextType = referenceType

      if (referenceFile) {
        const uploaded = await uploadTaskReference(referenceFile)
        nextUrl = uploaded.publicUrl
        nextPath = uploaded.storagePath
        nextType = uploaded.mediaType
      }

      const isCompleted = status === 'Completed'
      const resolvedCompletedDate = isCompleted ? completedDate || todayStr : null

      if (editingTask) {
        await updateTask(editingTask.id, {
          task_name: taskName.trim(),
          content_type: contentType,
          quantity: Math.max(0, Number(quantity) || 0),
          is_applicable: isApplicable,
          assigned_person: assignedPerson.trim(),
          due_date: dueDate,
          priority,
          status,
          is_completed: isCompleted,
          completed_date: resolvedCompletedDate,
          notes: notes.trim(),
          reference_url: nextUrl,
          reference_path: nextPath,
          reference_type: nextType,
        })
      } else {
        await createTask({
          week_start_date: selectedWeekStart,
          template_key: null,
          task_name: taskName.trim(),
          content_type: contentType,
          quantity: Math.max(0, Number(quantity) || 0),
          is_applicable: isApplicable,
          assigned_person: assignedPerson.trim(),
          due_date: dueDate,
          priority,
          status,
          is_completed: isCompleted,
          completed_date: resolvedCompletedDate,
          selected_for_publishing: false,
          calendar_id: null,
          notes: notes.trim(),
          reference_url: nextUrl,
          reference_path: nextPath,
          reference_type: nextType,
          carried_from_week: null,
          sort_order: weekTasks.length + 1,
        })
      }
      setTaskModalOpen(false)
    } catch (err) {
      setTaskFormError(err instanceof Error ? err.message : 'Unable to save task.')
    } finally {
      setSavingTask(false)
    }
  }

  const handleCarryForward = async (fromWeek: string, toWeek: string) => {
    try {
      const count = await carryForwardTasks(fromWeek, toWeek)
      if (count === 0) {
        setNotice('All incomplete tasks are already present in the target week.')
      } else {
        setNotice(`Carried forward ${count} incomplete task${count === 1 ? '' : 's'} cleanly.`)
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Carry forward failed.')
    }
  }

  const handleToggleApplicable = async (task: ContentTask) => {
    const nextApp = !task.is_applicable
    await updateTask(task.id, {
      is_applicable: nextApp,
      quantity: nextApp && task.quantity === 0 ? 1 : task.quantity,
    })
  }

  if (dataLoading && tasks.length === 0) {
    return <LoadingState label="Loading weekly production tasks..." />
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B68A50]">
            Production &amp; Weekly Publishing Selection
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-[#0C383B]">Weekly Tasks</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {prevWeekIncompleteCount > 0 && (
            <button
              type="button"
              onClick={() => void handleCarryForward(previousWeekStart, selectedWeekStart)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#B68A50]/45 bg-[#B68A50]/10 px-3.5 py-2.5 text-xs font-medium text-[#8A6230] hover:bg-[#B68A50]/20"
            >
              <ArrowRightCircle className="h-4 w-4" />
              Pull {prevWeekIncompleteCount} Pending from Last Week
            </button>
          )}
          {currentIncompleteCount > 0 && (
            <button
              type="button"
              onClick={() => void handleCarryForward(selectedWeekStart, nextWeekStart)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DCE0D5] bg-white px-3.5 py-2.5 text-xs font-medium text-[#0C383B] hover:bg-[#F7F7EF]"
            >
              <ArrowRightCircle className="h-4 w-4" />
              Carry Forward to Next Week
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0C383B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#092B2D]"
          >
            <Plus className="h-4 w-4" />
            Add Task
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-[#B6CEBE] bg-[#D9E5DD]/60 px-4 py-2.5 text-sm text-[#0C383B]">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Week Navigator & Progress */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#E4E6DC] bg-white p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedWeekStart(previousWeekStart)}
                className="rounded-xl border border-[#DCE0D5] p-2 text-[#0C383B] hover:bg-[#F7F7EF]"
                aria-label="Previous week"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div>
                <p className="text-sm font-semibold text-[#0C383B]">
                  {formatWeekRange(selectedWeekStart)}
                </p>
                <p className="text-xs text-[#5B6B68]">
                  {selectedWeekStart === currentWeekStart ? 'Current Week' : 'Weekly View'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWeekStart(nextWeekStart)}
                className="rounded-xl border border-[#DCE0D5] p-2 text-[#0C383B] hover:bg-[#F7F7EF]"
                aria-label="Next week"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {selectedWeekStart !== currentWeekStart && (
                <button
                  type="button"
                  onClick={() => setSelectedWeekStart(currentWeekStart)}
                  className="ml-1 rounded-xl border border-[#DCE0D5] px-3 py-1.5 text-xs font-medium text-[#0C383B] hover:bg-[#F7F7EF]"
                >
                  This Week
                </button>
              )}
            </div>

            <div className="text-right">
              <span className="text-2xl font-semibold text-[#0C383B]">{stats.percentage}%</span>
              <p className="text-xs text-[#5B6B68]">
                {stats.completed}/{stats.total} production tasks done
                {stats.overdue > 0 ? ` · ${stats.overdue} overdue` : ''}
              </p>
            </div>
          </div>

          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#ECEEE6]">
            <div
              className="h-full rounded-full bg-[#0C383B] transition-all"
              style={{ width: `${stats.percentage}%` }}
            />
          </div>

          {/* Separate Publishing Targets Reminder */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAFAF5] px-4 py-3 text-xs">
            <span className="font-medium text-[#4A5956]">
              Weekly Publishing Targets (tracked separately from production):
            </span>
            <div className="flex flex-wrap items-center gap-4 font-semibold text-[#0C383B]">
              <span>
                Videos: {weeklyPublishing.videos.published}/{weeklyPublishing.videos.target}
              </span>
              <span>
                Posts: {weeklyPublishing.posts.published}/{weeklyPublishing.posts.target}
              </span>
              <span>
                Stories: {weeklyPublishing.stories.published}/{weeklyPublishing.stories.target}
              </span>
            </div>
          </div>
        </div>

        {/* Weekly Video Rotation Card */}
        <div className="rounded-2xl border border-[#E4E6DC] bg-white p-5">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-[#B68A50]" />
            <h2 className="text-sm font-semibold text-[#0C383B]">
              {weekRotation ? `${weekRotation.label} Video Rotation` : 'Video Rotation'}
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#5B6B68]">
            Select which 3 produced videos to publish this week:
          </p>
          <ul className="mt-3 space-y-1.5">
            {(weekRotation?.videos ?? []).map((v, i) => (
              <li
                key={`${v}-${i}`}
                className="flex items-center gap-2 rounded-lg bg-[#F7F7EF] px-2.5 py-1.5 text-xs font-medium text-[#0C383B]"
              >
                <span className="text-[#B68A50]">{i + 1}.</span>
                <span>{v}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-[11px] text-[#6B7B77]">
            AI Health Tip Video can be added as an extra video or substituted into the plan.
          </p>
        </div>
      </div>

      {/* Checklist Table */}
      <div className="rounded-2xl border border-[#E4E6DC] bg-white">
        {weekTasks.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CheckSquare className="h-5 w-5" />}
              title="Generating weekly checklist..."
              description="You can also add custom production tasks for this week."
              action={
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="rounded-xl bg-[#0C383B] px-4 py-2 text-sm font-medium text-white"
                >
                  Add Task
                </button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECEEE6] bg-[#FAFAF5] text-xs font-semibold uppercase tracking-wide text-[#5B6B68]">
                <tr>
                  <th className="w-12 px-4 py-3.5 text-center">Done</th>
                  <th className="px-4 py-3.5">Task &amp; Notes</th>
                  <th className="px-4 py-3.5">Type / Qty</th>
                  <th className="px-4 py-3.5">Assigned</th>
                  <th className="px-4 py-3.5">Due Date</th>
                  <th className="px-4 py-3.5">Priority</th>
                  <th className="px-4 py-3.5">Publish Selection</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F1EB]">
                {weekTasks.map((task) => {
                  const overdue = isTaskOverdue(task, todayStr)
                  return (
                    <tr
                      key={task.id}
                      className={`transition hover:bg-[#FAFAF5] ${
                        !task.is_applicable ? 'bg-stone-50/60 opacity-65' : ''
                      }`}
                    >
                      <td className="px-4 py-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={task.is_completed}
                          onChange={() => void toggleTaskCompleted(task)}
                          aria-label={`Mark ${task.task_name} completed`}
                          className="h-4 w-4 cursor-pointer rounded border-[#C6CDC2] accent-[#0C383B]"
                        />
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-medium ${
                              task.is_completed
                                ? 'text-[#7A8A86] line-through'
                                : 'text-[#0C383B]'
                            }`}
                          >
                            {task.task_name}
                          </span>
                          {task.carried_from_week && (
                            <span className="rounded bg-[#D9E5DD] px-1.5 py-0.5 text-[10px] font-medium text-[#0C383B]">
                              Carried from {formatShortDate(task.carried_from_week)}
                            </span>
                          )}
                          {task.completed_date && (
                            <span className="text-[11px] text-[#5A8F7B]">
                              Done {formatShortDate(task.completed_date)}
                            </span>
                          )}
                        </div>
                        {task.notes && (
                          <p className="mt-0.5 text-xs text-[#5B6B68]">{task.notes}</p>
                        )}
                        {task.reference_url && (
                          <a
                            href={task.reference_url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#B68A50] hover:underline"
                          >
                            <Paperclip className="h-3 w-3" />
                            Reference {task.reference_type || 'file'}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <ContentTypeBadge type={task.content_type} />
                          {task.is_applicable ? (
                            <span className="text-xs font-medium text-[#4A5956]">
                              × {task.quantity}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleToggleApplicable(task)}
                              className="rounded bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600 hover:bg-[#D9E5DD] hover:text-[#0C383B]"
                              title="Click to enable for this week"
                            >
                              As applicable (Enable)
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-xs text-[#4A5956]">
                        {task.assigned_person || <span className="text-[#9AA5A0]">Unassigned</span>}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-xs">
                        <span className={overdue ? 'font-semibold text-rose-700' : 'text-[#4A5956]'}>
                          {formatShortDate(task.due_date)}
                        </span>
                        {overdue && (
                          <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            Overdue
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <PriorityBadge priority={task.priority} />
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {task.selected_for_publishing ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D9E5DD] px-2.5 py-1 text-xs font-medium text-[#0C383B]">
                            Selected to Publish
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPublishModalTask(task)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE0D5] px-2.5 py-1 text-xs font-medium text-[#0C383B] hover:border-[#0C383B] hover:bg-[#F7F7EF]"
                          >
                            <CalendarPlus className="h-3.5 w-3.5 text-[#B68A50]" />
                            Schedule
                          </button>
                        )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(task)}
                            className="rounded-lg p-1.5 text-[#5B6B68] hover:bg-[#F7F7EF] hover:text-[#0C383B]"
                            aria-label={`Edit ${task.task_name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteTask(task.id)}
                            className="rounded-lg p-1.5 text-[#5B6B68] hover:bg-rose-50 hover:text-rose-700"
                            aria-label={`Delete ${task.task_name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Task Modal */}
      <Modal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title={editingTask ? 'Edit Production Task' : 'Add Weekly Production Task'}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          {taskFormError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              {taskFormError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Task Name *
            </label>
            <input
              type="text"
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              placeholder="e.g. Doctor's Talk Video"
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Content Type
              </label>
              <select
                value={contentType}
                onChange={(e) => setContentType(e.target.value as ContentType)}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              >
                {CONTENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Quantity
              </label>
              <input
                type="number"
                min={0}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-[#0C383B]">
                <input
                  type="checkbox"
                  checked={isApplicable}
                  onChange={(e) => setIsApplicable(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#0C383B]"
                />
                Applicable this week
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Assigned Person
              </label>
              <input
                type="text"
                list="team-members-list"
                value={assignedPerson}
                onChange={(e) => setAssignedPerson(e.target.value)}
                placeholder="Name or role (e.g. Videographer)"
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              />
              <datalist id="team-members-list">
                {users.map((u) => (
                  <option key={u.id} value={u.full_name || u.email} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              >
                {settings.task_priorities.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => {
                  const next = e.target.value as TaskStatus
                  setStatus(next)
                  if (next === 'Completed' && !completedDate) {
                    setCompletedDate(todayStr)
                  }
                }}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Completed Date
              </label>
              <input
                type="date"
                value={completedDate}
                onChange={(e) => setCompletedDate(e.target.value)}
                disabled={status !== 'Completed'}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white disabled:opacity-50"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Shooting location, talking points, or design brief..."
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Reference Video / Image Upload
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[#C7CEC4] bg-[#FAFAF5] px-4 py-3 text-xs text-[#4A5956] hover:border-[#0C383B]">
              <span className="flex items-center gap-2">
                <Upload className="h-4 w-4 text-[#B68A50]" />
                {referenceFile
                  ? referenceFile.name
                  : referenceUrl
                    ? 'Replace existing reference file'
                    : 'Choose image or video file'}
              </span>
              <input
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => setReferenceFile(e.target.files?.[0] ?? null)}
              />
            </label>
            {referenceUrl && !referenceFile && (
              <p className="mt-1.5 text-xs text-[#5B6B68]">
                Current file attached ({formatReadableDate(editingTask?.updated_at?.slice(0, 10) || todayStr)}){' '}
                <a
                  href={referenceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[#0C383B] underline"
                >
                  Open
                </a>
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#ECEEE6] pt-4">
            <button
              type="button"
              onClick={() => setTaskModalOpen(false)}
              className="rounded-xl border border-[#DCE0D5] px-4 py-2 text-sm font-medium text-[#4A5956] hover:bg-[#F7F7EF]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingTask}
              className="rounded-xl bg-[#0C383B] px-4 py-2 text-sm font-medium text-white hover:bg-[#092B2D] disabled:opacity-60"
            >
              {savingTask ? 'Saving...' : editingTask ? 'Save Task' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Schedule Task for Weekly Publishing Plan */}
      <ContentModal
        open={Boolean(publishModalTask)}
        onClose={() => setPublishModalTask(null)}
        defaultTitle={publishModalTask?.task_name || ''}
        defaultType={publishModalTask?.content_type || 'Video'}
        defaultDate={publishModalTask?.due_date || todayStr}
        defaultStatus="Scheduled"
        onCreated={async (calendarItem) => {
          if (publishModalTask) {
            await updateTask(publishModalTask.id, {
              selected_for_publishing: true,
              calendar_id: calendarItem.id,
            })
            setNotice(`"${calendarItem.content_title}" scheduled for publishing.`)
          }
        }}
      />
    </div>
  )
}
