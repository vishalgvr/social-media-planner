import { useMemo, useState, type FormEvent } from 'react'
import {
  CheckCircle2,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react'
import { usePlanner } from '../context/PlannerContext'
import { CONTENT_STATUSES, CONTENT_TYPES } from '../lib/constants'
import { formatReadableDate, toISODate } from '../lib/plannerLogic'
import { ContentTypeBadge, StatusBadge } from '../components/ui/Badges'
import { Modal } from '../components/ui/Modal'
import { EmptyState, LoadingState } from '../components/ui/States'
import type { ContentStatus, ContentType, PublishingRecord } from '../types/planner'

export function ContentPublishingPage() {
  const {
    publishingRecords,
    platforms,
    dataLoading,
    createPublishingRecord,
    updatePublishingRecord,
    deletePublishingRecord,
  } = usePlanner()

  const activePlatforms = platforms.filter((p) => p.is_active)

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'All' | ContentStatus>('All')
  const [formatFilter, setFormatFilter] = useState<'All' | ContentType>('All')
  const [platformFilter, setPlatformFilter] = useState<string>('All')

  // Add / Edit modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState<PublishingRecord | null>(null)
  const [title, setTitle] = useState('')
  const [format, setFormat] = useState<ContentType>('Video')
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(['Instagram'])
  const [scheduledDate, setScheduledDate] = useState(toISODate(new Date()))
  const [scheduledTime, setScheduledTime] = useState('10:00')
  const [publishingStatus, setPublishingStatus] = useState<ContentStatus>('Scheduled')
  const [publishedUrl, setPublishedUrl] = useState('')
  const [caption, setCaption] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return publishingRecords.filter((rec) => {
      if (statusFilter !== 'All' && rec.publishing_status !== statusFilter) return false
      if (formatFilter !== 'All' && rec.content_format !== formatFilter) return false
      if (platformFilter !== 'All' && !rec.platforms.includes(platformFilter)) return false
      if (q) {
        const hitTitle = rec.content_title.toLowerCase().includes(q)
        const hitCaption = rec.caption.toLowerCase().includes(q)
        if (!hitTitle && !hitCaption) return false
      }
      return true
    })
  }, [publishingRecords, statusFilter, formatFilter, platformFilter, searchQuery])

  const openCreateModal = () => {
    setEditingRecord(null)
    setTitle('')
    setFormat('Video')
    setSelectedPlatforms([activePlatforms[0]?.name || 'Instagram'])
    setScheduledDate(toISODate(new Date()))
    setScheduledTime('10:00')
    setPublishingStatus('Scheduled')
    setPublishedUrl('')
    setCaption('')
    setNotes('')
    setFormError(null)
    setModalOpen(true)
  }

  const openEditModal = (rec: PublishingRecord, markPublishedDefault = false) => {
    setEditingRecord(rec)
    setTitle(rec.content_title)
    setFormat(rec.content_format)
    setSelectedPlatforms(rec.platforms.length > 0 ? rec.platforms : ['Instagram'])
    setScheduledDate(rec.scheduled_date)
    setScheduledTime(rec.scheduled_time || '10:00')
    setPublishingStatus(markPublishedDefault ? 'Published' : rec.publishing_status)
    setPublishedUrl(rec.published_url || '')
    setCaption(rec.caption || '')
    setNotes(rec.notes || '')
    setFormError(null)
    setModalOpen(true)
  }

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
      setFormError('Select at least one social media platform.')
      return
    }

    setSaving(true)
    setFormError(null)
    try {
      if (editingRecord) {
        await updatePublishingRecord(editingRecord.id, {
          content_title: title.trim(),
          content_format: format,
          platforms: selectedPlatforms,
          scheduled_date: scheduledDate,
          scheduled_time: scheduledTime || '10:00',
          publishing_status: publishingStatus,
          published_url: publishedUrl.trim(),
          caption: caption.trim(),
          notes: notes.trim(),
        })
      } else {
        await createPublishingRecord({
          calendar_id: null,
          content_title: title.trim(),
          content_format: format,
          platforms: selectedPlatforms,
          scheduled_date: scheduledDate,
          scheduled_time: scheduledTime || '10:00',
          publishing_status: publishingStatus,
          published_url: publishedUrl.trim(),
          caption: caption.trim(),
          notes: notes.trim(),
          published_at: null,
        })
      }
      setModalOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save publishing record.')
    } finally {
      setSaving(false)
    }
  }

  if (dataLoading && publishingRecords.length === 0) {
    return <LoadingState label="Loading publishing tracker..." />
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B68A50]">
            Manual Distribution Tracker
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-[#0C383B]">Content Publishing</h1>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[#0C383B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#092B2D]"
        >
          <Plus className="h-4 w-4" />
          Add Publishing Entry
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E4E6DC] bg-white p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#738480]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search content title or caption..."
            className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] py-2.5 pr-4 pl-10 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value as 'All' | ContentType)}
            className="rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3 py-2.5 text-xs font-medium text-[#0C383B] outline-none"
          >
            <option value="All">All Formats</option>
            {CONTENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3 py-2.5 text-xs font-medium text-[#0C383B] outline-none"
          >
            <option value="All">All Platforms</option>
            {activePlatforms.map((p) => (
              <option key={p.id} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | ContentStatus)}
            className="rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3 py-2.5 text-xs font-medium text-[#0C383B] outline-none"
          >
            <option value="All">All Statuses</option>
            {CONTENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-[#E4E6DC] bg-white">
        {filteredRecords.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Send className="h-5 w-5" />}
              title="No publishing records found"
              description="Track captions, multi-platform schedules, and published links here."
              action={
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="rounded-xl bg-[#0C383B] px-4 py-2 text-sm font-medium text-white"
                >
                  Add Publishing Entry
                </button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECEEE6] bg-[#FAFAF5] text-xs font-semibold uppercase tracking-wide text-[#5B6B68]">
                <tr>
                  <th className="px-5 py-3.5">Scheduled Date</th>
                  <th className="px-5 py-3.5">Content &amp; Caption</th>
                  <th className="px-5 py-3.5">Format</th>
                  <th className="px-5 py-3.5">Platforms</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Published URL</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F1EB]">
                {filteredRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#FAFAF5]">
                    <td className="px-5 py-3.5 whitespace-nowrap text-xs text-[#4A5956]">
                      <div className="font-medium text-[#0C383B]">
                        {formatReadableDate(rec.scheduled_date)}
                      </div>
                      <div>{rec.scheduled_time}</div>
                    </td>

                    <td className="max-w-xs px-5 py-3.5">
                      <p className="font-medium text-[#0C383B]">{rec.content_title}</p>
                      {rec.caption && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-[#5B6B68]">{rec.caption}</p>
                      )}
                      {rec.notes && (
                        <p className="mt-0.5 text-[11px] text-[#7A8A86]">{rec.notes}</p>
                      )}
                    </td>

                    <td className="px-5 py-3.5">
                      <ContentTypeBadge type={rec.content_format} />
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {rec.platforms.map((p) => (
                          <span
                            key={p}
                            className="rounded-md bg-[#F7F7EF] px-2 py-0.5 text-[11px] font-medium text-[#0C383B]"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <StatusBadge status={rec.publishing_status} />
                    </td>

                    <td className="px-5 py-3.5 text-xs">
                      {rec.published_url ? (
                        <a
                          href={rec.published_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#0C383B] hover:text-[#B68A50] hover:underline"
                        >
                          View Post
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-[#9AA5A0]">—</span>
                      )}
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {rec.publishing_status !== 'Published' && (
                          <button
                            type="button"
                            onClick={() => openEditModal(rec, true)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#D9E5DD]/70 px-2.5 py-1 text-xs font-medium text-[#0C383B] hover:bg-[#D9E5DD]"
                            title="Mark as Published and add URL"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Publish
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(rec)}
                          className="rounded-lg p-1.5 text-[#5B6B68] hover:bg-[#F7F7EF] hover:text-[#0C383B]"
                          aria-label={`Edit ${rec.content_title}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deletePublishingRecord(rec)}
                          className="rounded-lg p-1.5 text-[#5B6B68] hover:bg-rose-50 hover:text-rose-700"
                          aria-label={`Delete ${rec.content_title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRecord ? 'Update Publishing Record' : 'New Publishing Entry'}
        subtitle="Select multiple platforms for cross-posted content."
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
              placeholder="e.g. Patient Recovery Testimonial Reel"
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Content Format
              </label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as ContentType)}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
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
                Publishing Status
              </label>
              <select
                value={publishingStatus}
                onChange={(e) => setPublishingStatus(e.target.value as ContentStatus)}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              >
                {CONTENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Social Media Platforms *
            </label>
            <div className="flex flex-wrap gap-2">
              {activePlatforms.map((platform) => {
                const selected = selectedPlatforms.includes(platform.name)
                return (
                  <button
                    key={platform.id}
                    type="button"
                    onClick={() => togglePlatform(platform.name)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      selected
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Scheduled Date *
              </label>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Scheduled Time
              </label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Published URL
            </label>
            <input
              type="url"
              value={publishedUrl}
              onChange={(e) => setPublishedUrl(e.target.value)}
              placeholder="https://instagram.com/p/..."
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Caption
            </label>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write post caption, hashtags, and call-to-action..."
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
              placeholder="Campaign notes, boost budget, or remarks"
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#ECEEE6] pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-[#DCE0D5] px-4 py-2 text-sm font-medium text-[#4A5956] hover:bg-[#F7F7EF]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#0C383B] px-4 py-2 text-sm font-medium text-white hover:bg-[#092B2D] disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingRecord ? 'Save Changes' : 'Save Record'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
