import { useEffect, useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { Modal } from './ui/Modal'
import { CONTENT_STATUSES, CONTENT_TYPES } from '../lib/constants'
import { usePlanner } from '../context/PlannerContext'
import type { CalendarItem, ContentStatus, ContentType } from '../types/planner'
import { toISODate } from '../lib/plannerLogic'

interface ContentModalProps {
  open: boolean
  onClose: () => void
  initialItem?: CalendarItem | null
  defaultDate?: string
  defaultTitle?: string
  defaultType?: ContentType
  defaultStatus?: ContentStatus
  onCreated?: (item: CalendarItem) => void | Promise<void>
}

export function ContentModal({
  open,
  onClose,
  initialItem,
  defaultDate,
  defaultTitle = '',
  defaultType = 'Video',
  defaultStatus = 'Planned',
  onCreated,
}: ContentModalProps) {
  const { platforms, createCalendarItem, updateCalendarItem, deleteCalendarItem } = usePlanner()

  const activePlatforms = platforms.filter((p) => p.is_active)

  const [title, setTitle] = useState('')
  const [contentType, setContentType] = useState<ContentType>('Video')
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(['Instagram'])
  const [publishingDate, setPublishingDate] = useState(toISODate(new Date()))
  const [publishingTime, setPublishingTime] = useState('10:00')
  const [status, setStatus] = useState<ContentStatus>('Planned')
  const [caption, setCaption] = useState('')
  const [publishedUrl, setPublishedUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setFormError(null)
    if (initialItem) {
      setTitle(initialItem.content_title)
      setContentType(initialItem.content_type)
      setSelectedPlatforms(
        initialItem.platforms && initialItem.platforms.length > 0
          ? initialItem.platforms
          : [initialItem.platform || 'Instagram']
      )
      setPublishingDate(initialItem.publishing_date)
      setPublishingTime(initialItem.publishing_time || '10:00')
      setStatus(initialItem.status)
      setCaption(initialItem.caption || '')
      setPublishedUrl(initialItem.published_url || '')
      setNotes(initialItem.notes || '')
    } else {
      setTitle(defaultTitle)
      setContentType(defaultType)
      setSelectedPlatforms([activePlatforms[0]?.name || 'Instagram'])
      setPublishingDate(defaultDate || toISODate(new Date()))
      setPublishingTime('10:00')
      setStatus(defaultStatus)
      setCaption('')
      setPublishedUrl('')
      setNotes('')
    }
  }, [open, initialItem, defaultDate, defaultTitle, defaultType, defaultStatus])

  const togglePlatform = (name: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]
    )
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setFormError('Content title is required.')
      return
    }
    if (selectedPlatforms.length === 0) {
      setFormError('Select at least one platform.')
      return
    }
    if (!publishingDate) {
      setFormError('Publishing date is required.')
      return
    }

    setSaving(true)
    setFormError(null)
    try {
      if (initialItem) {
        await updateCalendarItem(initialItem.id, {
          content_title: title.trim(),
          content_type: contentType,
          platform: selectedPlatforms[0],
          platforms: selectedPlatforms,
          publishing_date: publishingDate,
          publishing_time: publishingTime || '10:00',
          status,
          caption: caption.trim(),
          published_url: publishedUrl.trim(),
          notes: notes.trim(),
        })
      } else {
        const created = await createCalendarItem({
          content_title: title.trim(),
          content_type: contentType,
          platform: selectedPlatforms[0],
          platforms: selectedPlatforms,
          publishing_date: publishingDate,
          publishing_time: publishingTime || '10:00',
          status,
          caption: caption.trim(),
          published_url: publishedUrl.trim(),
          notes: notes.trim(),
          library_asset_id: null,
        })
        if (onCreated) {
          await onCreated(created)
        }
      }
      onClose()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save content.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!initialItem) return
    setSaving(true)
    try {
      await deleteCalendarItem(initialItem.id)
      onClose()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to delete item.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialItem ? 'Edit Scheduled Content' : 'Add Content to Schedule'}
      subtitle="Changes sync directly with your Monthly Calendar and Content Publishing tracker."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            {formError}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
            Content Title *
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Dr. Nair on Panchakarma Detox Benefits"
            className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm text-[#1A2421] outline-none focus:border-[#0C383B] focus:bg-white"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Content Type
            </label>
            <select
              value={contentType}
              onChange={(e) => setContentType(e.target.value as ContentType)}
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
            >
              {CONTENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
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
              onChange={(e) => setStatus(e.target.value as ContentStatus)}
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
            >
              {CONTENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Publishing Date *
            </label>
            <input
              type="date"
              value={publishingDate}
              onChange={(e) => setPublishingDate(e.target.value)}
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Publishing Time
            </label>
            <input
              type="time"
              value={publishingTime}
              onChange={(e) => setPublishingTime(e.target.value)}
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
            Platforms
          </label>
          <div className="flex flex-wrap gap-2">
            {activePlatforms.map((platform) => {
              const checked = selectedPlatforms.includes(platform.name)
              return (
                <button
                  key={platform.id}
                  type="button"
                  onClick={() => togglePlatform(platform.name)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    checked
                      ? 'border-[#0C383B] bg-[#0C383B] text-white'
                      : 'border-[#DCE0D5] bg-white text-[#4A5956] hover:bg-[#F7F7EF]'
                  }`}
                >
                  {platform.name}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
            Caption
          </label>
          <textarea
            rows={2}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Write social media caption..."
            className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Published URL
            </label>
            <input
              type="url"
              value={publishedUrl}
              onChange={(e) => setPublishedUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Internal notes or CTA"
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#ECEEE6] pt-4">
          {initialItem ? (
            <button
              type="button"
              onClick={handleDelete}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#DCE0D5] bg-white px-4 py-2 text-sm font-medium text-[#4A5956] hover:bg-[#F7F7EF]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#0C383B] px-4 py-2 text-sm font-medium text-white hover:bg-[#092B2D] disabled:opacity-60"
            >
              {saving ? 'Saving...' : initialItem ? 'Save Changes' : 'Save Content'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
