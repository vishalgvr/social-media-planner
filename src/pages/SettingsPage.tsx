import { useEffect, useState, type FormEvent } from 'react'
import { Check, Plus, Save, Trash2 } from 'lucide-react'
import { usePlanner } from '../context/PlannerContext'
import { CONTENT_TYPES } from '../lib/constants'
import { LoadingState } from '../components/ui/States'
import type { ContentType, TaskTemplate, VideoRotationWeek } from '../types/planner'

export function SettingsPage() {
  const { settings, platforms, dataLoading, updateSettings, savePlatform, deletePlatform } =
    usePlanner()

  const [businessName, setBusinessName] = useState(settings.business_name)
  const [videosTarget, setVideosTarget] = useState(settings.videos_target)
  const [postsTarget, setPostsTarget] = useState(settings.posts_target)
  const [storiesTarget, setStoriesTarget] = useState(settings.stories_target)
  const [categories, setCategories] = useState<string[]>(settings.content_categories)
  const [newCategory, setNewCategory] = useState('')
  const [priorities, setPriorities] = useState<string[]>(settings.task_priorities)
  const [newPriority, setNewPriority] = useState('')
  const [templates, setTemplates] = useState<TaskTemplate[]>(settings.default_task_templates)
  const [rotation, setRotation] = useState<VideoRotationWeek[]>(settings.video_rotation)

  const [newPlatformName, setNewPlatformName] = useState('')
  const [newPlatformColor, setNewPlatformColor] = useState('#0C383B')

  const [saving, setSaving] = useState(false)
  const [savedBanner, setSavedBanner] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    setBusinessName(settings.business_name)
    setVideosTarget(settings.videos_target)
    setPostsTarget(settings.posts_target)
    setStoriesTarget(settings.stories_target)
    setCategories(settings.content_categories)
    setPriorities(settings.task_priorities)
    setTemplates(settings.default_task_templates)
    setRotation(settings.video_rotation)
  }, [settings])

  const handleSaveAll = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setSavedBanner(null)
    setErrorMsg(null)
    try {
      await updateSettings({
        business_name: businessName.trim() || 'Ayuryoga International',
        videos_target: Math.max(0, Number(videosTarget) || 0),
        posts_target: Math.max(0, Number(postsTarget) || 0),
        stories_target: Math.max(0, Number(storiesTarget) || 0),
        content_categories: categories.filter(Boolean),
        task_priorities: priorities.filter(Boolean),
        default_task_templates: templates,
        video_rotation: rotation,
      })
      setSavedBanner('Workspace settings saved to Supabase.')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save settings.')
    } finally {
      setSaving(false)
    }
  }

  const addCategory = () => {
    const trimmed = newCategory.trim()
    if (!trimmed || categories.includes(trimmed)) return
    setCategories((prev) => [...prev, trimmed])
    setNewCategory('')
  }

  const addPriority = () => {
    const trimmed = newPriority.trim()
    if (!trimmed || priorities.includes(trimmed)) return
    setPriorities((prev) => [...prev, trimmed])
    setNewPriority('')
  }

  const updateTemplate = (idx: number, patch: Partial<TaskTemplate>) => {
    setTemplates((prev) => prev.map((tpl, i) => (i === idx ? { ...tpl, ...patch } : tpl)))
  }

  const addTemplateRow = () => {
    const key = `custom_${Date.now()}`
    setTemplates((prev) => [
      ...prev,
      {
        key,
        task_name: 'New Production Task',
        content_type: 'Video',
        quantity: 1,
        is_applicable: true,
        default_day_offset: 3,
      },
    ])
  }

  const updateRotationSlot = (weekIdx: number, slotIdx: number, value: string) => {
    setRotation((prev) =>
      prev.map((w, idx) =>
        idx === weekIdx
          ? {
              ...w,
              videos: w.videos.map((v, sIdx) => (sIdx === slotIdx ? value : v)),
            }
          : w
      )
    )
  }

  const handleAddPlatform = async () => {
    const name = newPlatformName.trim()
    if (!name) return
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    await savePlatform({
      name,
      slug,
      color: newPlatformColor,
      is_active: true,
      sort_order: platforms.length + 1,
    })
    setNewPlatformName('')
  }

  if (dataLoading && platforms.length === 0) {
    return <LoadingState label="Loading settings..." />
  }

  return (
    <form onSubmit={handleSaveAll} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B68A50]">
            Workspace Configuration
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-[#0C383B]">Settings</h1>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[#0C383B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#092B2D] disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save All Settings'}
        </button>
      </div>

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-[#B6CEBE] bg-[#D9E5DD]/60 px-4 py-3 text-sm font-medium text-[#0C383B]">
          <Check className="h-4 w-4" />
          {savedBanner}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Business & Default Weekly Publishing Targets */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E4E6DC] bg-white p-6">
          <h2 className="text-base font-semibold text-[#0C383B]">Business Profile</h2>
          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Business Name
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
            />
          </div>

          <div className="mt-5">
            <h3 className="text-sm font-semibold text-[#0C383B]">Task Priorities</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {priorities.map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#F7F7EF] px-2.5 py-1 text-xs font-medium text-[#0C383B]"
                >
                  {p}
                  {priorities.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPriorities((prev) => prev.filter((x) => x !== p))}
                      className="text-[#7A8A86] hover:text-rose-700"
                    >
                      ×
                    </button>
                  )}
                </span>
              ))}
            </div>
            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value)}
                placeholder="Add priority..."
                className="flex-1 rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3 py-2 text-xs outline-none focus:border-[#0C383B] focus:bg-white"
              />
              <button
                type="button"
                onClick={addPriority}
                className="rounded-xl border border-[#DCE0D5] px-3 py-2 text-xs font-medium text-[#0C383B] hover:bg-[#F7F7EF]"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E6DC] bg-white p-6">
          <h2 className="text-base font-semibold text-[#0C383B]">
            Default Weekly Publishing Targets
          </h2>
          <p className="mt-1 text-xs text-[#5B6B68]">
            Weekly publishing goals tracked independently from production checklists.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Videos / Week
              </label>
              <input
                type="number"
                min={0}
                value={videosTarget}
                onChange={(e) => setVideosTarget(Number(e.target.value))}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Posts / Week
              </label>
              <input
                type="number"
                min={0}
                value={postsTarget}
                onChange={(e) => setPostsTarget(Number(e.target.value))}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Stories / Week
              </label>
              <input
                type="number"
                min={0}
                value={storiesTarget}
                onChange={(e) => setStoriesTarget(Number(e.target.value))}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Weekly Video Rotation */}
      <div className="rounded-2xl border border-[#E4E6DC] bg-white p-6">
        <h2 className="text-base font-semibold text-[#0C383B]">Weekly Video Rotation</h2>
        <p className="mt-1 text-xs text-[#5B6B68]">
          Configure the 3 rotating video focus slots for Weeks 1–4. AI Health Tip Video stays in
          your weekly checklist as an extra or substitute option.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {rotation.map((week, wIdx) => (
            <div
              key={week.week}
              className="rounded-xl border border-[#ECEEE6] bg-[#FAFAF5] p-4"
            >
              <p className="text-sm font-semibold text-[#0C383B]">{week.label}</p>
              <div className="mt-3 space-y-2">
                {week.videos.map((video, sIdx) => (
                  <input
                    key={`${week.week}-${sIdx}`}
                    type="text"
                    value={video}
                    onChange={(e) => updateRotationSlot(wIdx, sIdx, e.target.value)}
                    className="w-full rounded-lg border border-[#DCE0D5] bg-white px-3 py-2 text-xs text-[#0C383B] outline-none focus:border-[#0C383B]"
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Default Weekly Task Templates */}
      <div className="rounded-2xl border border-[#E4E6DC] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#0C383B]">Default Weekly Task Templates</h2>
            <p className="mt-1 text-xs text-[#5B6B68]">
              Auto-generated once per week without duplicates. Edit task names or quantities here.
            </p>
          </div>
          <button
            type="button"
            onClick={addTemplateRow}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE0D5] px-3 py-2 text-xs font-medium text-[#0C383B] hover:bg-[#F7F7EF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Template
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {templates.map((tpl, idx) => (
            <div
              key={tpl.key}
              className="grid grid-cols-1 items-center gap-2.5 rounded-xl border border-[#ECEEE6] bg-[#FAFAF5] p-3 sm:grid-cols-12"
            >
              <input
                type="text"
                value={tpl.task_name}
                onChange={(e) => updateTemplate(idx, { task_name: e.target.value })}
                className="rounded-lg border border-[#DCE0D5] bg-white px-3 py-2 text-xs font-medium text-[#0C383B] sm:col-span-5"
              />
              <select
                value={tpl.content_type}
                onChange={(e) =>
                  updateTemplate(idx, { content_type: e.target.value as ContentType })
                }
                className="rounded-lg border border-[#DCE0D5] bg-white px-2.5 py-2 text-xs sm:col-span-2"
              >
                {CONTENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                value={tpl.quantity}
                onChange={(e) => updateTemplate(idx, { quantity: Number(e.target.value) })}
                className="rounded-lg border border-[#DCE0D5] bg-white px-2.5 py-2 text-xs sm:col-span-2"
                title="Default quantity"
              />
              <label className="flex items-center gap-1.5 text-xs text-[#4A5956] sm:col-span-2">
                <input
                  type="checkbox"
                  checked={tpl.is_applicable}
                  onChange={(e) => updateTemplate(idx, { is_applicable: e.target.checked })}
                  className="h-4 w-4 rounded accent-[#0C383B]"
                />
                Default active
              </label>
              <div className="flex justify-end sm:col-span-1">
                <button
                  type="button"
                  onClick={() =>
                    setTemplates((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="rounded-lg p-1.5 text-[#5B6B68] hover:bg-rose-50 hover:text-rose-700"
                  aria-label="Remove template"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Content Categories & Social Platforms */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E4E6DC] bg-white p-6">
          <h2 className="text-base font-semibold text-[#0C383B]">Content Library Categories</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {categories.map((cat) => (
              <span
                key={cat}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#F7F7EF] px-3 py-1.5 text-xs font-medium text-[#0C383B]"
              >
                {cat}
                <button
                  type="button"
                  onClick={() => setCategories((prev) => prev.filter((c) => c !== cat))}
                  className="text-[#7A8A86] hover:text-rose-700"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="New category name..."
              className="flex-1 rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2 text-xs outline-none focus:border-[#0C383B] focus:bg-white"
            />
            <button
              type="button"
              onClick={addCategory}
              className="rounded-xl border border-[#DCE0D5] px-3.5 py-2 text-xs font-medium text-[#0C383B] hover:bg-[#F7F7EF]"
            >
              Add Category
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E6DC] bg-white p-6">
          <h2 className="text-base font-semibold text-[#0C383B]">Social Media Platforms</h2>
          <div className="mt-4 space-y-2">
            {platforms.map((platform) => (
              <div
                key={platform.id}
                className="flex items-center justify-between rounded-xl border border-[#ECEEE6] bg-[#FAFAF5] px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: platform.color }}
                  />
                  <span className="text-sm font-medium text-[#0C383B]">{platform.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[#4A5956]">
                    <input
                      type="checkbox"
                      checked={platform.is_active}
                      onChange={() =>
                        void savePlatform({
                          ...platform,
                          is_active: !platform.is_active,
                        })
                      }
                      className="h-4 w-4 rounded accent-[#0C383B]"
                    />
                    Active
                  </label>
                  <button
                    type="button"
                    onClick={() => void deletePlatform(platform.id)}
                    className="rounded-lg p-1 text-[#7A8A86] hover:bg-rose-50 hover:text-rose-700"
                    aria-label={`Remove ${platform.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex gap-2">
            <input
              type="color"
              value={newPlatformColor}
              onChange={(e) => setNewPlatformColor(e.target.value)}
              className="h-9 w-10 cursor-pointer rounded-lg border border-[#DCE0D5] bg-white p-1"
            />
            <input
              type="text"
              value={newPlatformName}
              onChange={(e) => setNewPlatformName(e.target.value)}
              placeholder="Add social platform..."
              className="flex-1 rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2 text-xs outline-none focus:border-[#0C383B] focus:bg-white"
            />
            <button
              type="button"
              onClick={() => void handleAddPlatform()}
              className="rounded-xl border border-[#DCE0D5] px-3.5 py-2 text-xs font-medium text-[#0C383B] hover:bg-[#F7F7EF]"
            >
              Add Platform
            </button>
          </div>
        </div>
      </div>
    </form>
  )
}
