import { useMemo, useState, type FormEvent } from 'react'
import {
  CheckCircle2,
  Eye,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react'
import { usePlanner } from '../context/PlannerContext'
import { Modal } from '../components/ui/Modal'
import { EmptyState, LoadingState } from '../components/ui/States'
import type { AssetAvailability, LibraryAsset } from '../types/planner'

export function ContentLibraryPage() {
  const {
    libraryAssets,
    settings,
    dataLoading,
    createLibraryAsset,
    updateLibraryAsset,
    deleteLibraryAsset,
  } = usePlanner()

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('All')
  const [statusFilter, setStatusFilter] = useState<'All' | AssetAvailability>('All')
  const [mediaFilter, setMediaFilter] = useState<'All' | 'video' | 'image'>('All')

  // Upload / Edit modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editingAsset, setEditingAsset] = useState<LibraryAsset | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState(settings.content_categories[0] || 'Vaidyaratnam Videos')
  const [tagsInput, setTagsInput] = useState('')
  const [availability, setAvailability] = useState<AssetAvailability>('Available')
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // Preview modal
  const [previewAsset, setPreviewAsset] = useState<LibraryAsset | null>(null)

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return libraryAssets.filter((asset) => {
      if (selectedCategory !== 'All' && asset.category !== selectedCategory) return false
      if (statusFilter !== 'All' && asset.availability_status !== statusFilter) return false
      if (mediaFilter !== 'All' && asset.media_type !== mediaFilter) return false
      if (q) {
        const matchesTitle = asset.title.toLowerCase().includes(q)
        const matchesDesc = asset.description.toLowerCase().includes(q)
        const matchesTag = asset.tags.some((t) => t.toLowerCase().includes(q))
        const matchesCat = asset.category.toLowerCase().includes(q)
        if (!matchesTitle && !matchesDesc && !matchesTag && !matchesCat) return false
      }
      return true
    })
  }, [libraryAssets, selectedCategory, statusFilter, mediaFilter, searchQuery])

  const openCreateModal = () => {
    setEditingAsset(null)
    setTitle('')
    setDescription('')
    setCategory(settings.content_categories[0] || 'Vaidyaratnam Videos')
    setTagsInput('')
    setAvailability('Available')
    setFile(null)
    setFormError(null)
    setModalOpen(true)
  }

  const openEditModal = (asset: LibraryAsset) => {
    setEditingAsset(asset)
    setTitle(asset.title)
    setDescription(asset.description)
    setCategory(asset.category)
    setTagsInput(asset.tags.join(', '))
    setAvailability(asset.availability_status)
    setFile(null)
    setFormError(null)
    setModalOpen(true)
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setFormError('Asset title is required.')
      return
    }
    if (!editingAsset && !file) {
      setFormError('Please select an image or video file to upload.')
      return
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)

    setSaving(true)
    setFormError(null)
    try {
      if (editingAsset) {
        await updateLibraryAsset(editingAsset.id, {
          title: title.trim(),
          description: description.trim(),
          category,
          tags,
          availability_status: availability,
        })
      } else {
        await createLibraryAsset(
          {
            title: title.trim(),
            description: description.trim(),
            category,
            tags,
            availability_status: availability,
          },
          file
        )
      }
      setModalOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save asset.')
    } finally {
      setSaving(false)
    }
  }

  const toggleAvailability = async (asset: LibraryAsset) => {
    const next: AssetAvailability =
      asset.availability_status === 'Available' ? 'Used' : 'Available'
    await updateLibraryAsset(asset.id, { availability_status: next })
  }

  if (dataLoading && libraryAssets.length === 0) {
    return <LoadingState label="Loading content library..." />
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B68A50]">
            Central Asset Repository
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-[#0C383B]">Content Library</h1>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[#0C383B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#092B2D]"
        >
          <Plus className="h-4 w-4" />
          Upload Asset
        </button>
      </div>

      {/* Filters */}
      <div className="space-y-3 rounded-2xl border border-[#E4E6DC] bg-white p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#738480]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, description, category, or tags..."
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] py-2.5 pr-4 pl-10 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | AssetAvailability)}
              className="rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3 py-2.5 text-xs font-medium text-[#0C383B] outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Available">Available</option>
              <option value="Used">Used</option>
            </select>

            <select
              value={mediaFilter}
              onChange={(e) => setMediaFilter(e.target.value as 'All' | 'video' | 'image')}
              className="rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3 py-2.5 text-xs font-medium text-[#0C383B] outline-none"
            >
              <option value="All">All Media</option>
              <option value="video">Videos</option>
              <option value="image">Images</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['All', ...settings.content_categories].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                selectedCategory === cat
                  ? 'bg-[#0C383B] text-white'
                  : 'bg-[#F7F7EF] text-[#4A5956] hover:bg-[#D9E5DD]/60'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Assets Grid */}
      {filteredAssets.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-5 w-5" />}
          title="No matching assets found"
          description="Upload videos and posters to track what is available versus already used."
          action={
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-xl bg-[#0C383B] px-4 py-2 text-sm font-medium text-white"
            >
              Upload First Asset
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredAssets.map((asset) => {
            const isAvailable = asset.availability_status === 'Available'
            return (
              <div
                key={asset.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#E4E6DC] bg-white transition hover:border-[#C7D0C7]"
              >
                {/* Preview Thumbnail */}
                <div
                  onClick={() => setPreviewAsset(asset)}
                  className="relative flex h-44 cursor-pointer items-center justify-center bg-[#EEF2EA]"
                >
                  {asset.file_url ? (
                    asset.media_type === 'video' ? (
                      <video
                        src={asset.file_url}
                        className="h-full w-full object-cover"
                        muted
                        playsInline
                      />
                    ) : (
                      <img
                        src={asset.file_url}
                        alt={asset.title}
                        className="h-full w-full object-cover"
                      />
                    )
                  ) : asset.media_type === 'video' ? (
                    <Film className="h-10 w-10 text-[#0C383B]/40" />
                  ) : (
                    <ImageIcon className="h-10 w-10 text-[#0C383B]/40" />
                  )}

                  <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-lg bg-white/90 px-2 py-1 text-[11px] font-medium text-[#0C383B] backdrop-blur">
                    {asset.media_type === 'video' ? (
                      <Film className="h-3 w-3" />
                    ) : (
                      <ImageIcon className="h-3 w-3" />
                    )}
                    {asset.media_type === 'video' ? 'Video' : 'Image'}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      void toggleAvailability(asset)
                    }}
                    className={`absolute top-3 right-3 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      isAvailable
                        ? 'bg-[#0C383B] text-white hover:bg-[#092B2D]'
                        : 'bg-stone-700 text-white hover:bg-stone-800'
                    }`}
                    title="Click to toggle Available / Used"
                  >
                    {asset.availability_status}
                  </button>
                </div>

                {/* Body */}
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#B68A50]">
                      {asset.category}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-[#0C383B]">{asset.title}</h3>
                    {asset.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-[#5B6B68]">
                        {asset.description}
                      </p>
                    )}

                    {asset.tags.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {asset.tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 rounded-md bg-[#F7F7EF] px-2 py-0.5 text-[11px] text-[#4A5956]"
                          >
                            <Tag className="h-2.5 w-2.5 text-[#B68A50]" />
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#F0F1EB] pt-3">
                    <button
                      type="button"
                      onClick={() => void toggleAvailability(asset)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0C383B] hover:text-[#B68A50]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark {isAvailable ? 'Used' : 'Available'}
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPreviewAsset(asset)}
                        className="rounded-lg p-1.5 text-[#5B6B68] hover:bg-[#F7F7EF] hover:text-[#0C383B]"
                        aria-label={`Preview ${asset.title}`}
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(asset)}
                        className="rounded-lg p-1.5 text-[#5B6B68] hover:bg-[#F7F7EF] hover:text-[#0C383B]"
                        aria-label={`Edit ${asset.title}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteLibraryAsset(asset)}
                        className="rounded-lg p-1.5 text-[#5B6B68] hover:bg-rose-50 hover:text-rose-700"
                        aria-label={`Delete ${asset.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Upload / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingAsset ? 'Edit Library Asset' : 'Upload Marketing Asset'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              {formError}
            </div>
          )}

          {!editingAsset && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Image or Video File *
              </label>
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[#C7CEC4] bg-[#FAFAF5] px-4 py-4 text-sm text-[#4A5956] hover:border-[#0C383B]">
                <span className="flex items-center gap-2">
                  <Upload className="h-4 w-4 text-[#B68A50]" />
                  {file ? file.name : 'Select image or video from computer'}
                </span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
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
              placeholder="e.g. Shirodhara Live Session Clip"
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              >
                {settings.content_categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
                Asset Status
              </label>
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value as AssetAvailability)}
                className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3 py-2.5 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
              >
                <option value="Available">Available</option>
                <option value="Used">Used</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes on lighting, doctor name, treatment covered, or usage rights..."
              className="w-full rounded-xl border border-[#DCE0D5] bg-[#FAFAF5] px-3.5 py-2 text-sm outline-none focus:border-[#0C383B] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#4A5956]">
              Tags (comma-separated)
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="ayurveda, panchakarma, testimonial"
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
              {saving ? 'Uploading...' : editingAsset ? 'Save Changes' : 'Upload Asset'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Asset Preview Modal */}
      <Modal
        open={Boolean(previewAsset)}
        onClose={() => setPreviewAsset(null)}
        title={previewAsset?.title || 'Asset Preview'}
        subtitle={previewAsset?.category}
        maxWidthClass="max-w-3xl"
      >
        {previewAsset && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-xl border border-[#E4E6DC] bg-black/5">
              {previewAsset.file_url ? (
                previewAsset.media_type === 'video' ? (
                  <video
                    src={previewAsset.file_url}
                    controls
                    className="max-h-[60vh] w-full bg-black"
                  />
                ) : (
                  <img
                    src={previewAsset.file_url}
                    alt={previewAsset.title}
                    className="mx-auto max-h-[60vh] object-contain"
                  />
                )
              ) : (
                <div className="py-16 text-center text-sm text-[#5B6B68]">
                  No preview file attached.
                </div>
              )}
            </div>
            {previewAsset.description && (
              <p className="text-sm text-[#4A5956]">{previewAsset.description}</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6B68]">
              <div className="flex flex-wrap gap-1.5">
                {previewAsset.tags.map((t) => (
                  <span key={t} className="rounded bg-[#F7F7EF] px-2 py-0.5 text-[#0C383B]">
                    #{t}
                  </span>
                ))}
              </div>
              <span className="font-medium text-[#0C383B]">
                Status: {previewAsset.availability_status}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
