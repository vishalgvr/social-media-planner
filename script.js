/* ==========================================================================
   Social Media Content Planner - Vanilla JavaScript Application
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'social_media_planner_db_v1';
  const LEGACY_STORAGE_KEY = 'ayuryoga_planner_db_v1';
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const POST_TYPES = ['Image', 'Video', 'Carousel', 'Story', 'Link Post'];
  const POST_STATUSES = ['Draft', 'Scheduled', 'Published', 'Postponed'];

  const DEFAULT_CHANNELS = [
    { id: 'instagram', name: 'Instagram', color: '#C13584' },
    { id: 'facebook', name: 'Facebook', color: '#1877F2' },
    { id: 'x-twitter', name: 'X (Twitter)', color: '#1F2937' },
    { id: 'tiktok', name: 'TikTok', color: '#111827' },
    { id: 'youtube', name: 'YouTube', color: '#DC2626' },
    { id: 'linkedin', name: 'LinkedIn', color: '#0A66C2' },
  ];

  const DEFAULT_SETTINGS = {
    weeklyTargets: { videos: 3, posts: 2, stories: 2 },
    rowsPerPage: 10,
  };

  /* ------------------------------------------------------------------------
     Date & Formatting Helpers
     ------------------------------------------------------------------------ */
  function pad2(num) {
    return String(num).padStart(2, '0');
  }

  function toISODate(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function parseISODate(iso) {
    const [y, m, d] = (iso || '').split('-').map(Number);
    return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0, 0);
  }

  function addDaysISO(iso, days) {
    const d = parseISODate(iso);
    d.setDate(d.getDate() + days);
    return toISODate(d);
  }

  function formatDateDDMMMYYYY(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '—';
    const [y, m, d] = iso.split('-').map(Number);
    return `${pad2(d)} ${MONTHS_SHORT[m - 1] || ''} ${y}`;
  }

  function getWeekStartMondayISO(dateOrIso) {
    const d = typeof dateOrIso === 'string'
      ? parseISODate(dateOrIso)
      : new Date(dateOrIso.getFullYear(), dateOrIso.getMonth(), dateOrIso.getDate(), 12, 0, 0, 0);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return toISODate(d);
  }

  function getMonthRange(year, monthIndex) {
    const start = `${year}-${pad2(monthIndex + 1)}-01`;
    const lastDay = new Date(year, monthIndex + 1, 0).getDate();
    const end = `${year}-${pad2(monthIndex + 1)}-${pad2(lastDay)}`;
    return { start, end };
  }

  function isValidHttpUrl(str) {
    if (!str) return false;
    try {
      const parsed = new URL(str);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function generateId(prefix = 'post') {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return `${prefix}_${window.crypto.randomUUID()}`;
    }
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hexToRgba(hex, alpha) {
    const clean = (hex || '#3D52B6').replace('#', '');
    if (clean.length !== 6) return `rgba(61, 82, 182, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  /* ------------------------------------------------------------------------
     Sample Data Builder (Dec 2026 + Full 2027 Schedule)
     ------------------------------------------------------------------------ */
  function createSamplePosts() {
    return [];
  }

  /* ------------------------------------------------------------------------
     Database-Ready State & Storage Layer
     ------------------------------------------------------------------------ */
  const state = {
    activeView: 'planner',
    db: {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      channels: structuredClone(DEFAULT_CHANNELS),
      settings: structuredClone(DEFAULT_SETTINGS),
      posts: [],
    },
    filters: {
      search: '',
      date: '',
      channel: '',
      status: '',
      type: '',
    },
    pagination: {
      page: 1,
      rowsPerPage: 10,
    },
    calendar: {
      year: new Date().getFullYear(),
      month: new Date().getMonth(),
      mode: 'month',
    },
    calendarFilters: {
      status: '',
      type: '',
      channel: '',
    },
    draggedPostId: null,
    previewMode: false,
    previewPosts: null,
    backendConnected: false,
    backendSyncTimer: null,
    modalChannelSelection: [],
    confirmCallback: null,
  };

  function normalizePost(raw) {
    const status = POST_STATUSES.includes(raw.status) ? raw.status : 'Draft';
    const published = status === 'Published' ? true : Boolean(raw.published);
    const resolvedStatus = published ? 'Published' : status === 'Published' ? 'Scheduled' : status;
    const uniqueChannels = Array.from(
      new Set((Array.isArray(raw.channels) ? raw.channels : []).map((c) => String(c).trim()).filter(Boolean))
    );
    const validPriorities = ['Normal', 'High', 'Urgent'];

    return {
      id: raw.id || generateId('post'),
      title: String(raw.title || '').trim(),
      publishDate: /^\d{4}-\d{2}-\d{2}$/.test(raw.publishDate) ? raw.publishDate : toISODate(new Date()),
      channels: uniqueChannels,
      status: resolvedStatus,
      published,
      type: POST_TYPES.includes(raw.type) ? raw.type : 'Image',
      link: String(raw.link || '').trim(),
      priority: validPriorities.includes(raw.priority) ? raw.priority : 'Normal',
      assignee: String(raw.assignee || '').trim(),
      notes: String(raw.notes || '').trim(),
      createdAt: raw.createdAt || new Date().toISOString(),
      updatedAt: raw.updatedAt || new Date().toISOString(),
    };
  }

  function loadDatabase() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.posts)) {
          const existingPosts = parsed.posts.map(normalizePost);
          const version = Math.max(2, Number(parsed.schemaVersion || 2));

          state.db = {
            schemaVersion: version,
            updatedAt: parsed.updatedAt || new Date().toISOString(),
            channels:
              Array.isArray(parsed.channels) && parsed.channels.length > 0
                ? parsed.channels
                : structuredClone(DEFAULT_CHANNELS),
            settings: {
              weeklyTargets: {
                videos: Number(parsed.settings?.weeklyTargets?.videos ?? 3),
                posts: Number(parsed.settings?.weeklyTargets?.posts ?? 2),
                stories: Number(parsed.settings?.weeklyTargets?.stories ?? 2),
              },
              rowsPerPage: Number(parsed.settings?.rowsPerPage ?? 10) || 10,
            },
            posts: existingPosts,
          };
          state.pagination.rowsPerPage = state.db.settings.rowsPerPage;
          return;
        }
      }
    } catch (err) {
      console.error('Failed to read localStorage, initializing sample content:', err);
    }

    state.db = {
      schemaVersion: 2,
      updatedAt: new Date().toISOString(),
      channels: structuredClone(DEFAULT_CHANNELS),
      settings: structuredClone(DEFAULT_SETTINGS),
      posts: createSamplePosts(),
    };
    state.pagination.rowsPerPage = state.db.settings.rowsPerPage;
    saveDatabase();
  }

  function updateBackendStatusIndicator() {
    const hint = document.getElementById('sidebarStatsHint');
    const dot = document.getElementById('backendStatusDot');
    if (hint) {
      hint.textContent = state.backendConnected
        ? `Backend live · ${state.db.posts.length} posts`
        : `Local mode · ${state.db.posts.length} posts`;
    }
    if (dot) {
      dot.classList.toggle('is-local', !state.backendConnected);
    }
  }

  function saveDatabase() {
    state.db.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.db));
      updateBackendStatusIndicator();
    } catch (err) {
      showToast('Unable to save to localStorage.', true);
      console.error(err);
    }
  }

  async function apiRequest(url, options = {}) {
    if (typeof fetch !== 'function') return null;
    if (window.location && window.location.protocol === 'file:') return null;
    const response = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      throw new Error(errBody.error || `Backend error (${response.status})`);
    }
    return response.json();
  }

  function applyRemoteDatabase(remote, { preserveLocalTimestamp = false } = {}) {
    state.db = {
      schemaVersion: remote.schemaVersion || 2,
      updatedAt: remote.updatedAt || new Date().toISOString(),
      channels:
        Array.isArray(remote.channels) && remote.channels.length > 0
          ? remote.channels
          : structuredClone(DEFAULT_CHANNELS),
      settings: {
        weeklyTargets: {
          videos: Number(remote.settings?.weeklyTargets?.videos ?? 3),
          posts: Number(remote.settings?.weeklyTargets?.posts ?? 2),
          stories: Number(remote.settings?.weeklyTargets?.stories ?? 2),
        },
        rowsPerPage: Number(remote.settings?.rowsPerPage ?? 10) || 10,
      },
      posts: remote.posts.map(normalizePost),
    };
    state.pagination.rowsPerPage = state.db.settings.rowsPerPage;
    if (preserveLocalTimestamp && remote.updatedAt) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state.db));
      } catch {
        // Ignore storage write error
      }
      updateBackendStatusIndicator();
    } else {
      saveDatabase();
    }
    renderAll();
  }

  async function syncFromBackend({ showFeedback = false } = {}) {
    try {
      const remote = await apiRequest('/api/db', { method: 'GET' });
      if (!remote || !Array.isArray(remote.posts)) return false;

      state.backendConnected = true;
      applyRemoteDatabase(remote, { preserveLocalTimestamp: true });
      if (showFeedback) showToast('Synced latest updates from backend.');
      return true;
    } catch {
      state.backendConnected = false;
      if (typeof fetch === 'function' && (!window.location || window.location.protocol !== 'file:')) {
        try {
          const staticRes = await fetch('./data/planner-db.json', { cache: 'no-store' });
          if (staticRes.ok) {
            const staticDb = await staticRes.json();
            if (staticDb && Array.isArray(staticDb.posts)) {
              const shouldLoadStatic =
                state.previewMode ||
                state.db.posts.length === 0 ||
                (staticDb.updatedAt && staticDb.updatedAt > (state.db.updatedAt || ''));
              if (shouldLoadStatic) {
                applyRemoteDatabase(staticDb, { preserveLocalTimestamp: true });
              }
            }
          }
        } catch {
          // Static JSON fallback unavailable
        }
      }
      updateBackendStatusIndicator();
      if (showFeedback) showToast('Backend unavailable; using local storage.', true);
      return false;
    }
  }

  function syncFullDbToBackend() {
    if (!state.backendConnected) return;
    void apiRequest('/api/db', {
      method: 'PUT',
      body: JSON.stringify(state.db),
    }).catch((err) => {
      console.error('Backend full sync failed:', err);
      showToast('Backend sync error — saved locally.', true);
    });
  }

  /* ------------------------------------------------------------------------
     Toast & Confirmation Helpers
     ------------------------------------------------------------------------ */
  function showToast(message, isError = false) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${isError ? 'toast-error' : ''}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 2800);
  }

  function openConfirmModal({ title, message, confirmLabel = 'Confirm', onConfirm }) {
    const overlay = document.getElementById('confirmModalOverlay');
    document.getElementById('confirmModalTitle').textContent = title;
    document.getElementById('confirmModalMessage').textContent = message;
    document.getElementById('confirmProceedBtn').textContent = confirmLabel;
    state.confirmCallback = onConfirm;
    overlay.hidden = false;
    document.getElementById('confirmProceedBtn').focus();
  }

  function closeConfirmModal() {
    document.getElementById('confirmModalOverlay').hidden = true;
    state.confirmCallback = null;
  }

  /* ------------------------------------------------------------------------
     Sorting & Filtering Logic
     ------------------------------------------------------------------------ */
  function sortPostsDefault(posts) {
    const today = toISODate(new Date());

    const getBucket = (post) => {
      if (post.publishDate >= today) return 0; // Upcoming publish dates first
      if (!post.published) return 1; // Followed by overdue unpublished posts
      return 2; // Past published history
    };

    return [...posts].sort((a, b) => {
      const bucketA = getBucket(a);
      const bucketB = getBucket(b);
      if (bucketA !== bucketB) return bucketA - bucketB;

      if (bucketA === 2) {
        // Past published: most recent first
        return b.publishDate.localeCompare(a.publishDate) || a.title.localeCompare(b.title);
      }
      // Upcoming and overdue: ascending by publish date
      return a.publishDate.localeCompare(b.publishDate) || a.title.localeCompare(b.title);
    });
  }

  function getFilteredPosts() {
    const { search, date, channel, status, type } = state.filters;
    const q = search.trim().toLowerCase();

    const filtered = state.db.posts.filter((post) => {
      if (q && !post.title.toLowerCase().includes(q)) return false;
      if (date && post.publishDate !== date) return false;
      if (channel && !post.channels.includes(channel)) return false;
      if (status && post.status !== status) return false;
      if (type && post.type !== type) return false;
      return true;
    });

    return sortPostsDefault(filtered);
  }

  /* ------------------------------------------------------------------------
     Post CRUD Operations
     ------------------------------------------------------------------------ */
  function createPost(data) {
    const post = normalizePost({
      ...data,
      id: generateId('post'),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    state.db.posts.push(post);
    saveDatabase();
    renderAll();
    showToast('Post added successfully.');
    if (state.backendConnected) {
      void apiRequest('/api/posts', {
        method: 'POST',
        body: JSON.stringify(post),
      }).catch((err) => {
        console.error(err);
        showToast('Saved locally, but backend update failed.', true);
      });
    }
    return post;
  }

  function updatePost(id, updates, { silentRender = false } = {}) {
    const idx = state.db.posts.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const current = state.db.posts[idx];
    const next = normalizePost({
      ...current,
      ...updates,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString(),
    });
    state.db.posts[idx] = next;
    saveDatabase();
    if (!silentRender) {
      renderAll();
    } else {
      renderDashboard();
      renderCalendar();
    }
    if (state.backendConnected) {
      void apiRequest(`/api/posts/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(next),
      }).catch((err) => {
        console.error(err);
        showToast('Saved locally, but backend update failed.', true);
      });
    }
    return next;
  }

  function deletePost(id) {
    const target = state.db.posts.find((p) => p.id === id);
    if (!target) return;
    openConfirmModal({
      title: 'Delete Post',
      message: `Are you sure you want to delete "${target.title}"? This action cannot be undone.`,
      confirmLabel: 'Delete Post',
      onConfirm: () => {
        state.db.posts = state.db.posts.filter((p) => p.id !== id);
        saveDatabase();
        renderAll();
        showToast('Post deleted.');
        if (state.backendConnected) {
          void apiRequest(`/api/posts/${encodeURIComponent(id)}`, {
            method: 'DELETE',
          }).catch((err) => {
            console.error(err);
            showToast('Deleted locally, but backend delete failed.', true);
          });
        }
      },
    });
  }

  function duplicatePost(id) {
    const source = state.db.posts.find((p) => p.id === id);
    if (!source) return;
    const nowIso = new Date().toISOString();
    const copy = normalizePost({
      ...source,
      id: generateId('post'),
      title: `${source.title} (Copy)`,
      status: 'Draft',
      published: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    state.db.posts.push(copy);
    saveDatabase();
    renderAll();
    showToast('Post duplicated.');
    if (state.backendConnected) {
      void apiRequest('/api/posts', {
        method: 'POST',
        body: JSON.stringify(copy),
      }).catch((err) => {
        console.error(err);
        showToast('Duplicated locally, but backend update failed.', true);
      });
    }
  }

  /* ------------------------------------------------------------------------
     Navigation & Layout
     ------------------------------------------------------------------------ */
  const VIEW_META = {
    dashboard: { title: 'Dashboard', eyebrow: 'Marketing Workspace · Overview' },
    planner: { title: 'Content Planner', eyebrow: 'Marketing Workspace · Main Workspace' },
    calendar: { title: 'Content Calendar', eyebrow: 'Marketing Workspace · Monthly Schedule' },
    settings: { title: 'Settings', eyebrow: 'Marketing Workspace · Configuration' },
  };

  function setActiveView(viewName) {
    if (!VIEW_META[viewName]) viewName = 'planner';
    state.activeView = viewName;

    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.hidden = sec.id !== `view-${viewName}`;
    });

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    document.getElementById('pageTitle').textContent = VIEW_META[viewName].title;
    document.getElementById('pageEyebrow').textContent = VIEW_META[viewName].eyebrow;

    // Close mobile drawer after navigating
    document.getElementById('appShell').classList.remove('mobile-nav-open');

    renderAll();
  }

  function navigateToPlannerWithFilter({ status = '', channel = '', type = '' } = {}) {
    state.filters = {
      search: '',
      date: '',
      channel,
      status,
      type,
    };
    state.pagination.page = 1;
    syncFilterInputsFromState();
    setActiveView('planner');
  }

  function syncFilterInputsFromState() {
    document.getElementById('searchTitleInput').value = state.filters.search;
    document.getElementById('filterDateInput').value = state.filters.date;
    document.getElementById('filterChannelSelect').value = state.filters.channel;
    document.getElementById('filterStatusSelect').value = state.filters.status;
    document.getElementById('filterTypeSelect').value = state.filters.type;
  }

  /* ------------------------------------------------------------------------
     Channel Tag Renderer (Reusable for Table Rows & Modal)
     ------------------------------------------------------------------------ */
  function getChannelColor(channelName) {
    const found = state.db.channels.find(
      (c) => c.name.toLowerCase() === String(channelName).toLowerCase()
    );
    return found ? found.color : '#3D52B6';
  }

  function renderChannelPickerHtml(selectedChannels, contextAttr) {
    const tagsHtml = selectedChannels
      .map((ch) => {
        const color = getChannelColor(ch);
        const bg = hexToRgba(color, 0.12);
        const border = hexToRgba(color, 0.35);
        return `
          <span class="channel-tag" style="background-color:${bg};color:${escapeHtml(color)};border-color:${border};">
            <span>${escapeHtml(ch)}</span>
            <button
              type="button"
              class="channel-tag-remove"
              data-action="remove-channel"
              data-channel="${escapeHtml(ch)}"
              ${contextAttr}
              aria-label="Remove ${escapeHtml(ch)}"
            >&times;</button>
          </span>
        `;
      })
      .join('');

    const available = state.db.channels.filter((c) => !selectedChannels.includes(c.name));
    const optionsHtml = available
      .map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`)
      .join('');

    const selectHtml =
      available.length > 0
        ? `
          <select class="channel-add-select" data-action="add-channel" ${contextAttr} aria-label="Add channel">
            <option value="">+ Channel</option>
            ${optionsHtml}
          </select>
        `
        : '';

    return `<div class="channel-picker">${tagsHtml}${selectHtml}</div>`;
  }

  /* ------------------------------------------------------------------------
     Render: Content Planner Table & Filter Dropdowns
     ------------------------------------------------------------------------ */
  function renderChannelFilterOptions() {
    const select = document.getElementById('filterChannelSelect');
    const current = state.filters.channel;
    const opts = ['<option value="">All Channels</option>'];
    for (const ch of state.db.channels) {
      opts.push(
        `<option value="${escapeHtml(ch.name)}" ${
          current === ch.name ? 'selected' : ''
        }>${escapeHtml(ch.name)}</option>`
      );
    }
    select.innerHTML = opts.join('');
  }

  function renderPlannerTable() {
    renderChannelFilterOptions();

    const filtered = getFilteredPosts();
    const total = filtered.length;
    const rowsPerPage = state.pagination.rowsPerPage;
    const totalPages = Math.max(1, Math.ceil(total / rowsPerPage));
    if (state.pagination.page > totalPages) state.pagination.page = totalPages;

    const startIdx = (state.pagination.page - 1) * rowsPerPage;
    const pageItems = filtered.slice(startIdx, startIdx + rowsPerPage);

    const tbody = document.getElementById('plannerTableBody');
    const emptyState = document.getElementById('plannerEmptyState');
    const tableFooter = document.getElementById('tableFooter');

    if (total === 0) {
      tbody.innerHTML = '';
      emptyState.hidden = false;
      tableFooter.hidden = true;
    } else {
      emptyState.hidden = true;
      tableFooter.hidden = false;

      const today = toISODate(new Date());
      tbody.innerHTML = pageItems
        .map((post) => {
          const isOverdue = post.publishDate < today && !post.published;
          const statusClass = `status-${post.status.toLowerCase()}`;
          const validUrl = isValidHttpUrl(post.link);
          const hasInvalidUrl = Boolean(post.link) && !validUrl;

          return `
            <tr data-post-id="${escapeHtml(post.id)}" class="${isOverdue ? 'row-overdue' : ''}">
              <td class="col-title">
                <input
                  type="text"
                  class="cell-text-input"
                  data-field="title"
                  value="${escapeHtml(post.title)}"
                  title="${escapeHtml(post.title)}"
                  aria-label="Post Title"
                  required
                />
              </td>

              <td class="col-date">
                <div class="date-cell-wrap ${isOverdue ? 'date-overdue' : ''}" title="${
                  isOverdue ? 'Overdue unpublished post' : formatDateDDMMMYYYY(post.publishDate)
                }">
                  <span class="date-cell-display">${formatDateDDMMMYYYY(post.publishDate)}</span>
                  <i data-lucide="calendar" class="date-cell-icon"></i>
                  <input
                    type="date"
                    class="date-cell-native"
                    data-field="publishDate"
                    value="${escapeHtml(post.publishDate)}"
                    aria-label="Publish Date"
                  />
                </div>
              </td>

              <td class="col-channel">
                ${renderChannelPickerHtml(post.channels, `data-post-id="${escapeHtml(post.id)}"`)}
              </td>

              <td class="col-status">
                <select class="status-select ${statusClass}" data-field="status" aria-label="Status">
                  ${POST_STATUSES.map(
                    (st) =>
                      `<option value="${st}" ${post.status === st ? 'selected' : ''}>${st}</option>`
                  ).join('')}
                </select>
              </td>

              <td class="col-published published-checkbox-cell">
                <input
                  type="checkbox"
                  class="published-checkbox"
                  data-field="published"
                  ${post.published ? 'checked' : ''}
                  aria-label="Published"
                />
              </td>

              <td class="col-type">
                <select class="type-select-pill" data-field="type" aria-label="Type of Post">
                  ${POST_TYPES.map(
                    (tp) =>
                      `<option value="${tp}" ${post.type === tp ? 'selected' : ''}>${tp}</option>`
                  ).join('')}
                </select>
              </td>

              <td class="col-link">
                <div class="url-input-group">
                  <input
                    type="url"
                    class="${hasInvalidUrl ? 'input-invalid' : ''}"
                    data-field="link"
                    value="${escapeHtml(post.link)}"
                    placeholder="https://..."
                    aria-label="Link to Post"
                  />
                  ${
                    validUrl
                      ? `<a href="${escapeHtml(
                          post.link
                        )}" target="_blank" rel="noopener noreferrer" class="icon-btn url-open-btn" title="Open post in new tab" aria-label="Open published post"><i data-lucide="external-link"></i></a>`
                      : ''
                  }
                </div>
              </td>

              <td class="col-actions">
                <div class="row-actions">
                  <button type="button" class="icon-btn" data-action="edit" title="Edit post" aria-label="Edit post">
                    <i data-lucide="pencil"></i>
                  </button>
                  <button type="button" class="icon-btn" data-action="duplicate" title="Duplicate post" aria-label="Duplicate post">
                    <i data-lucide="copy"></i>
                  </button>
                  <button type="button" class="icon-btn icon-btn-danger" data-action="delete" title="Delete post" aria-label="Delete post">
                    <i data-lucide="trash-2"></i>
                  </button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    }

    const fromNum = total === 0 ? 0 : startIdx + 1;
    const toNum = Math.min(startIdx + rowsPerPage, total);
    document.getElementById('tableMeta').textContent = `Showing ${fromNum}–${toNum} of ${total} posts`;
    document.getElementById('pageIndicator').textContent = `Page ${state.pagination.page} of ${totalPages}`;
    document.getElementById('prevPageBtn').disabled = state.pagination.page <= 1;
    document.getElementById('nextPageBtn').disabled = state.pagination.page >= totalPages;
    document.getElementById('rowsPerPageSelect').value = String(rowsPerPage);
  }

  /* ------------------------------------------------------------------------
     Render: Dashboard (Section 6)
     ------------------------------------------------------------------------ */
  function renderDashboard() {
    const posts = state.db.posts;
    const today = toISODate(new Date());
    const now = new Date();
    const { start: monthStart, end: monthEnd } = getMonthRange(now.getFullYear(), now.getMonth());
    const weekStart = getWeekStartMondayISO(today);
    const weekEnd = addDaysISO(weekStart, 6);

    const counts = {
      total: posts.length,
      Draft: posts.filter((p) => p.status === 'Draft').length,
      Scheduled: posts.filter((p) => p.status === 'Scheduled').length,
      Published: posts.filter((p) => p.status === 'Published').length,
      Postponed: posts.filter((p) => p.status === 'Postponed').length,
    };

    const kpiItems = [
      { label: 'Total Posts', value: counts.total, filter: '', icon: 'layers', hint: 'All planned content' },
      { label: 'Draft', value: counts.Draft, filter: 'Draft', icon: 'file-edit', hint: 'In preparation' },
      { label: 'Scheduled', value: counts.Scheduled, filter: 'Scheduled', icon: 'clock', hint: 'Ready to go live' },
      { label: 'Published', value: counts.Published, filter: 'Published', icon: 'check-circle-2', hint: 'Live on channels' },
      { label: 'Postponed', value: counts.Postponed, filter: 'Postponed', icon: 'pause-circle', hint: 'Needs rescheduling' },
    ];

    document.getElementById('dashboardKpiGrid').innerHTML = kpiItems
      .map(
        (kpi) => `
          <button type="button" class="kpi-card" data-dashboard-status="${escapeHtml(kpi.filter)}">
            <div class="kpi-top">
              <span class="kpi-label">${kpi.label}</span>
              <span class="kpi-icon"><i data-lucide="${kpi.icon}"></i></span>
            </div>
            <div class="kpi-value">${kpi.value}</div>
            <div class="kpi-hint">${kpi.hint}</div>
          </button>
        `
      )
      .join('');

    // Monthly Publishing Overview
    const monthPosts = posts.filter((p) => p.publishDate >= monthStart && p.publishDate <= monthEnd);
    const monthPublished = monthPosts.filter((p) => p.published);
    const monthRate = monthPosts.length === 0 ? 0 : Math.round((monthPublished.length / monthPosts.length) * 100);

    document.getElementById('dashboardMonthLabel').textContent = `${MONTHS_LONG[now.getMonth()]} ${now.getFullYear()}`;
    document.getElementById('dashboardMonthRate').textContent = `${monthRate}% published`;
    document.getElementById('monthlyOverviewStats').innerHTML = `
      <div class="overview-stat-box">
        <span>Planned This Month</span>
        <strong>${monthPosts.length}</strong>
      </div>
      <div class="overview-stat-box">
        <span>Published This Month</span>
        <strong>${monthPublished.length}</strong>
      </div>
      <div class="overview-stat-box">
        <span>Remaining This Month</span>
        <strong>${monthPosts.length - monthPublished.length}</strong>
      </div>
    `;

    // Weekly Target Tracker (Videos: 3, Posts: 2, Stories: 2)
    document.getElementById('dashboardWeekLabel').textContent = `${formatDateDDMMMYYYY(
      weekStart
    )} – ${formatDateDDMMMYYYY(weekEnd)}`;

    const weekPublished = posts.filter(
      (p) => p.published && p.publishDate >= weekStart && p.publishDate <= weekEnd
    );

    const videosDone = weekPublished.filter((p) => p.type === 'Video').length;
    const postsDone = weekPublished.filter((p) =>
      ['Image', 'Carousel', 'Link Post'].includes(p.type)
    ).length;
    const storiesDone = weekPublished.filter((p) => p.type === 'Story').length;

    const targets = state.db.settings.weeklyTargets;
    const targetRows = [
      { label: 'Videos', done: videosDone, target: targets.videos, fillClass: '' },
      { label: 'Posts (Image / Carousel / Link)', done: postsDone, target: targets.posts, fillClass: 'fill-accent' },
      { label: 'Stories', done: storiesDone, target: targets.stories, fillClass: 'fill-sage' },
    ];

    document.getElementById('weeklyTargetsList').innerHTML = targetRows
      .map((row) => {
        const pct = row.target <= 0 ? (row.done > 0 ? 100 : 0) : Math.min(100, Math.round((row.done / row.target) * 100));
        return `
          <div class="target-row">
            <div class="target-row-header">
              <span>${row.label}</span>
              <span>${row.done} / ${row.target}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${row.fillClass}" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      })
      .join('');

    // Upcoming, Recently Published, Overdue lists
    const upcoming = posts
      .filter((p) => p.publishDate >= today && !p.published)
      .sort((a, b) => a.publishDate.localeCompare(b.publishDate))
      .slice(0, 5);

    const recentPublished = posts
      .filter((p) => p.published)
      .sort((a, b) => b.publishDate.localeCompare(a.publishDate))
      .slice(0, 5);

    const overdue = posts
      .filter((p) => p.publishDate < today && !p.published)
      .sort((a, b) => a.publishDate.localeCompare(b.publishDate));

    document.getElementById('overdueBadgeCount').textContent = String(overdue.length);

    const renderMiniList = (containerId, list, emptyMsg) => {
      const el = document.getElementById(containerId);
      if (list.length === 0) {
        el.innerHTML = `<div class="mini-list-empty">${emptyMsg}</div>`;
        return;
      }
      el.innerHTML = list
        .map(
          (p) => `
            <div class="mini-list-item" data-open-post-id="${escapeHtml(p.id)}">
              <div style="min-width:0;">
                <div class="mini-list-title">${escapeHtml(p.title)}</div>
                <div class="mini-list-meta">${formatDateDDMMMYYYY(p.publishDate)} · ${escapeHtml(p.type)}</div>
              </div>
              <span class="badge badge-${p.status.toLowerCase()}">${escapeHtml(p.status)}</span>
            </div>
          `
        )
        .join('');
    };

    renderMiniList('upcomingPostsList', upcoming, 'No upcoming unpublished posts.');
    renderMiniList('recentPublishedList', recentPublished, 'No published posts yet.');
    renderMiniList('overduePostsList', overdue.slice(0, 5), 'No overdue posts.');

    // Channel-wise Publishing Summary (Published records per channel)
    const publishedPosts = posts.filter((p) => p.published);
    document.getElementById('channelSummaryGrid').innerHTML = state.db.channels
      .map((ch) => {
        const count = publishedPosts.filter((p) => p.channels.includes(ch.name)).length;
        return `
          <div class="channel-stat-card">
            <div class="channel-stat-name">
              <span class="channel-color-dot" style="background-color:${escapeHtml(ch.color)}"></span>
              <span>${escapeHtml(ch.name)}</span>
            </div>
            <span class="channel-stat-count">${count}</span>
          </div>
        `;
      })
      .join('');
  }

  /* ------------------------------------------------------------------------
     Render: Calendar View (Section 7)
     ------------------------------------------------------------------------ */
  function getTypeIndicatorClass(type) {
    switch (type) {
      case 'Video':
        return 'type-video';
      case 'Image':
        return 'type-image';
      case 'Carousel':
        return 'type-carousel';
      case 'Story':
        return 'type-story';
      default:
        return 'type-link';
    }
  }

  function getCalendarSourcePosts() {
    return state.previewMode && Array.isArray(state.previewPosts)
      ? state.previewPosts
      : state.db.posts;
  }

  function getCalendarFilteredPosts() {
    const { status, type, channel } = state.calendarFilters;
    return getCalendarSourcePosts().filter((p) => {
      if (status && p.status !== status) return false;
      if (type && p.type !== type) return false;
      if (channel && !p.channels.includes(channel)) return false;
      return true;
    });
  }

  function renderCalendarControls() {
    const monthSelect = document.getElementById('calMonthSelect');
    if (monthSelect.options.length === 0) {
      monthSelect.innerHTML = MONTHS_LONG.map(
        (name, idx) => `<option value="${idx}">${name}</option>`
      ).join('');
    }
    monthSelect.value = String(state.calendar.month);

    const yearSelect = document.getElementById('calYearSelect');
    yearSelect.value = String(state.calendar.year);

    const calChannelSelect = document.getElementById('calFilterChannel');
    const curCh = state.calendarFilters.channel;
    calChannelSelect.innerHTML = [
      '<option value="">All Channels</option>',
      ...state.db.channels.map(
        (ch) =>
          `<option value="${escapeHtml(ch.name)}" ${
            curCh === ch.name ? 'selected' : ''
          }>${escapeHtml(ch.name)}</option>`
      ),
    ].join('');

    document.getElementById('calFilterStatus').value = state.calendarFilters.status;
    document.getElementById('calFilterType').value = state.calendarFilters.type;
  }

  function autoPlanMonth(year, monthIndex) {
    const monthPrefix = `${year}-${pad2(monthIndex + 1)}`;
    const existingSignatures = new Set(
      state.db.posts
        .filter((p) => p.publishDate.startsWith(monthPrefix))
        .map((p) => `${p.title.toLowerCase()}::${p.type}`)
    );

    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const clampDay = (d) => `${monthPrefix}-${pad2(Math.min(d, daysInMonth))}`;
    const monthName = MONTHS_LONG[monthIndex];
    const nowIso = new Date().toISOString();

    const templates = [
      {
        title: `Doctor's Talk – ${monthName} Wellness Guide`,
        publishDate: clampDay(4),
        channels: ['YouTube', 'Instagram'],
        type: 'Video',
        priority: 'High',
        assignee: 'Dr. Nair & Videographer',
        notes: 'Monthly physician educational video',
      },
      {
        title: `Treatment Video – ${monthName} Therapy Focus`,
        publishDate: clampDay(11),
        channels: ['Instagram', 'Facebook', 'YouTube'],
        type: 'Video',
        priority: 'Normal',
        assignee: 'Videographer',
        notes: 'Live treatment room showcase',
      },
      {
        title: `Testimonial Review – ${monthName} Guest Story`,
        publishDate: clampDay(18),
        channels: ['Instagram', 'TikTok'],
        type: 'Video',
        priority: 'Normal',
        assignee: 'Content Editor',
        notes: 'Patient recovery testimonial',
      },
      {
        title: `Health Tip Poster – ${monthName} Routine`,
        publishDate: clampDay(22),
        channels: ['Instagram', 'Facebook', 'LinkedIn'],
        type: 'Carousel',
        priority: 'Normal',
        assignee: 'Graphic Designer',
        notes: 'Ayurvedic lifestyle & diet carousel',
      },
      {
        title: `Health Tip Story – ${monthName} Check-In`,
        publishDate: clampDay(26),
        channels: ['Instagram', 'Facebook'],
        type: 'Story',
        priority: 'Normal',
        assignee: 'Social Media Coordinator',
        notes: 'Interactive story tip & poll',
      },
    ];

    let addedCount = 0;
    for (const tpl of templates) {
      const sig = `${tpl.title.toLowerCase()}::${tpl.type}`;
      if (!existingSignatures.has(sig)) {
        state.db.posts.push(
          normalizePost({
            ...tpl,
            id: generateId('plan'),
            status: 'Draft',
            published: false,
            link: '',
            createdAt: nowIso,
            updatedAt: nowIso,
          })
        );
        addedCount += 1;
      }
    }

    if (addedCount > 0) {
      saveDatabase();
      syncFullDbToBackend();
      renderAll();
      showToast(`Added ${addedCount} weekly organizer tasks for ${monthName} ${year}.`);
    } else {
      showToast(`${monthName} ${year} already has all weekly template tasks.`);
    }
  }

  function renderYearMonthCard(y, m, allPosts, nowYear, nowMonth) {
    const { start, end } = getMonthRange(y, m);
    const monthPosts = allPosts.filter((p) => p.publishDate >= start && p.publishDate <= end);
    const doneCount = monthPosts.filter((p) => p.published).length;
    const pct = monthPosts.length === 0 ? 0 : Math.round((doneCount / monthPosts.length) * 100);
    const isCurrent = y === nowYear && m === nowMonth;

    // Build day status map for mini calendar
    const dayMap = new Map();
    for (const p of monthPosts) {
      const dNum = Number(p.publishDate.split('-')[2]);
      const entry = dayMap.get(dNum) || { total: 0, done: 0 };
      entry.total += 1;
      if (p.published) entry.done += 1;
      dayMap.set(dNum, entry);
    }

    const firstDow = new Date(y, m, 1).getDay(); // 0=Sun..6=Sat
    const leadingBlanks = firstDow === 0 ? 6 : firstDow - 1;
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const miniDaysHtml = [];
    for (let i = 0; i < leadingBlanks; i += 1) {
      miniDaysHtml.push('<div class="year-mini-day"></div>');
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const info = dayMap.get(d);
      const cls = info
        ? info.done === info.total
          ? 'has-task all-done'
          : 'has-task'
        : '';
      miniDaysHtml.push(`<div class="year-mini-day ${cls}">${d}</div>`);
    }

    const previewItems = monthPosts
      .slice(0, 3)
      .map(
        (p) => `
          <div class="year-task-line">
            <span class="type-dot ${getTypeIndicatorClass(p.type)}"></span>
            <span>${pad2(Number(p.publishDate.split('-')[2]))}: ${escapeHtml(p.title)}</span>
          </div>
        `
      )
      .join('');

    return `
      <article class="year-month-card ${isCurrent ? 'is-current-month' : ''}" data-open-year="${y}" data-open-month="${m}">
        <div class="year-month-header">
          <span class="year-month-name">${MONTHS_LONG[m]} ${y}</span>
          <span class="year-month-count">${doneCount}/${monthPosts.length} done</span>
        </div>
        <div class="progress-track" style="height:5px;">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>
        <div class="year-mini-weekdays">
          <div>M</div><div>T</div><div>W</div><div>T</div><div>F</div><div>S</div><div>S</div>
        </div>
        <div class="year-mini-days">${miniDaysHtml.join('')}</div>
        ${
          previewItems
            ? `<div class="year-month-tasks-preview">${previewItems}</div>`
            : '<div class="year-month-tasks-preview"><span class="year-task-line">No tasks yet — click to plan</span></div>'
        }
      </article>
    `;
  }

  function renderCalendar() {
    renderCalendarControls();

    const { year, month, mode } = state.calendar;
    const filteredPosts = getCalendarFilteredPosts();

    document.getElementById('calModeMonthBtn').classList.toggle('active', mode === 'month');
    document.getElementById('calModeListBtn').classList.toggle('active', mode === 'list');
    document.getElementById('calModeYearBtn').classList.toggle('active', mode === 'year');
    document.getElementById('calendarMonthView').hidden = mode !== 'month';
    document.getElementById('calendarListView').hidden = mode !== 'list';
    document.getElementById('calendarYearView').hidden = mode !== 'year';

    const appShell = document.getElementById('appShell');
    const previewBanner = document.getElementById('previewModeBanner');
    if (appShell && previewBanner) {
      appShell.classList.toggle('is-preview-mode', state.previewMode);
      previewBanner.hidden = !state.previewMode;
      if (state.previewMode) {
        document.getElementById(
          'previewBannerTitle'
        ).textContent = `Shared Monthly Preview · ${MONTHS_LONG[month]} ${year} (Read-Only)`;
      }
    }

    // Update organizer progress bar for active month (or full year in Year mode)
    const periodRange =
      mode === 'year'
        ? { start: `${year}-01-01`, end: `${year}-12-31` }
        : getMonthRange(year, month);
    const periodPosts = filteredPosts.filter(
      (p) => p.publishDate >= periodRange.start && p.publishDate <= periodRange.end
    );
    const periodDone = periodPosts.filter((p) => p.published).length;
    const periodPct =
      periodPosts.length === 0 ? 0 : Math.round((periodDone / periodPosts.length) * 100);

    document.getElementById('calendarMonthTitle').textContent =
      mode === 'year'
        ? year === 2027
          ? 'Dec 2026 & 2027 Task Organizer'
          : `${year} Task Organizer`
        : `${MONTHS_LONG[month]} ${year}`;
    document.getElementById(
      'calendarMonthSummary'
    ).textContent = `${periodDone} of ${periodPosts.length} tasks published (${periodPct}%)`;
    document.getElementById('calendarProgressFill').style.width = `${periodPct}%`;

    const today = toISODate(new Date());
    const postsByDate = new Map();
    for (const post of filteredPosts) {
      const list = postsByDate.get(post.publishDate) || [];
      list.push(post);
      postsByDate.set(post.publishDate, list);
    }

    if (mode === 'month') {
      const firstOfMonth = new Date(year, month, 1, 12, 0, 0, 0);
      const lastOfMonth = new Date(year, month + 1, 0, 12, 0, 0, 0);
      const gridStart = getWeekStartMondayISO(firstOfMonth);
      const lastDow = lastOfMonth.getDay();
      const trailing = lastDow === 0 ? 0 : 7 - lastDow;
      const endObj = new Date(lastOfMonth);
      endObj.setDate(lastOfMonth.getDate() + trailing);
      const gridEnd = toISODate(endObj);

      const cells = [];
      let cursor = gridStart;
      while (cursor <= gridEnd) {
        const [, mStr, dStr] = cursor.split('-');
        const inMonth = Number(mStr) - 1 === month;
        const isToday = cursor === today;
        const dayPosts = postsByDate.get(cursor) || [];

        const eventsHtml = dayPosts
          .map((p) => {
            const priorityBadge =
              p.priority === 'High' || p.priority === 'Urgent'
                ? `<span class="calendar-event-priority priority-${p.priority.toLowerCase()}">${escapeHtml(
                    p.priority
                  )}</span>`
                : '';
            const tooltipParts = [
              p.title,
              `${p.type} · ${p.status}`,
              p.assignee ? `Assigned: ${p.assignee}` : '',
              p.notes ? `Notes: ${p.notes}` : '',
            ].filter(Boolean);

            return `
              <div
                class="calendar-event-pill pill-${p.status.toLowerCase()} ${p.published ? 'is-done' : ''}"
                draggable="${state.previewMode ? 'false' : 'true'}"
                data-cal-post-id="${escapeHtml(p.id)}"
                title="${escapeHtml(tooltipParts.join(' | '))}"
              >
                <input
                  type="checkbox"
                  class="calendar-event-check"
                  data-action="toggle-cal-done"
                  data-post-id="${escapeHtml(p.id)}"
                  ${p.published ? 'checked' : ''}
                  ${state.previewMode ? 'disabled' : ''}
                  aria-label="Toggle published for ${escapeHtml(p.title)}"
                />
                <span class="type-dot ${getTypeIndicatorClass(p.type)}"></span>
                <span class="calendar-event-title">${escapeHtml(p.title)}</span>
                ${priorityBadge}
                <span class="calendar-event-status badge-${p.status.toLowerCase()}">${escapeHtml(
              p.status
            )}</span>
              </div>
            `;
          })
          .join('');

        cells.push(`
          <div class="calendar-cell ${inMonth ? '' : 'outside-month'} ${
          isToday ? 'is-today' : ''
        }" data-cal-date="${cursor}">
            <div class="calendar-cell-top">
              <span class="calendar-day-num">${Number(dStr)}</span>
              <span class="calendar-add-hint">+</span>
            </div>
            <div class="calendar-events">${eventsHtml}</div>
          </div>
        `);
        cursor = addDaysISO(cursor, 1);
      }
      document.getElementById('calendarGrid').innerHTML = cells.join('');
    } else if (mode === 'list') {
      const { start, end } = getMonthRange(year, month);
      const monthPosts = filteredPosts
        .filter((p) => p.publishDate >= start && p.publishDate <= end)
        .sort((a, b) => a.publishDate.localeCompare(b.publishDate));

      const container = document.getElementById('calendarListContent');
      if (monthPosts.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <i data-lucide="calendar-x"></i>
            <h3>No tasks scheduled in ${MONTHS_LONG[month]} ${year}</h3>
            <p>Click "Auto-Plan Month" above or switch to Month view and click any date.</p>
          </div>
        `;
      } else {
        container.innerHTML = `
          <table class="calendar-list-table">
            <thead>
              <tr>
                <th style="width:44px;text-align:center;">Done</th>
                <th>Date</th>
                <th>Task / Post Title</th>
                <th>Type</th>
                <th>Priority &amp; Owner</th>
                <th>Channels</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${monthPosts
                .map(
                  (p) => `
                    <tr class="calendar-list-row" data-cal-post-id="${escapeHtml(p.id)}">
                      <td style="text-align:center;">
                        <input
                          type="checkbox"
                          class="published-checkbox"
                          data-action="toggle-cal-done"
                          data-post-id="${escapeHtml(p.id)}"
                          ${p.published ? 'checked' : ''}
                          ${state.previewMode ? 'disabled' : ''}
                          aria-label="Toggle published for ${escapeHtml(p.title)}"
                        />
                      </td>
                      <td>${formatDateDDMMMYYYY(p.publishDate)}</td>
                      <td>
                        <strong>${escapeHtml(p.title)}</strong>
                        ${
                          p.notes
                            ? `<div class="mini-list-meta">${escapeHtml(p.notes)}</div>`
                            : ''
                        }
                      </td>
                      <td>
                        <span class="legend-item">
                          <span class="type-dot ${getTypeIndicatorClass(p.type)}"></span>
                          ${escapeHtml(p.type)}
                        </span>
                      </td>
                      <td>
                        <span class="mini-list-meta">${escapeHtml(p.priority)}${
                          p.assignee ? ` · ${escapeHtml(p.assignee)}` : ''
                        }</span>
                      </td>
                      <td>${escapeHtml(p.channels.join(', ') || '—')}</td>
                      <td><span class="badge badge-${p.status.toLowerCase()}">${escapeHtml(
                    p.status
                  )}</span></td>
                    </tr>
                  `
                )
                .join('')}
            </tbody>
          </table>
        `;
      }
    } else {
      // Year Overview (Dec 2026 + all 12 months of 2027 when year === 2027, otherwise 12 months of selected year)
      const now = new Date();
      const nowYear = now.getFullYear();
      const nowMonth = now.getMonth();
      const cards = [];

      if (year === 2027) {
        cards.push(renderYearMonthCard(2026, 11, filteredPosts, nowYear, nowMonth));
      }
      for (let m = 0; m < 12; m += 1) {
        cards.push(renderYearMonthCard(year, m, filteredPosts, nowYear, nowMonth));
      }
      document.getElementById('calendarYearView').innerHTML = cards.join('');
    }
  }

  /* ------------------------------------------------------------------------
     Render: Settings View (Section 8)
     ------------------------------------------------------------------------ */
  function renderSettings() {
    const listEl = document.getElementById('settingsChannelsList');
    listEl.innerHTML = state.db.channels
      .map(
        (ch) => `
          <div class="settings-channel-row" data-channel-id="${escapeHtml(ch.id)}">
            <input type="color" value="${escapeHtml(ch.color)}" data-channel-field="color" aria-label="Colour for ${escapeHtml(ch.name)}" />
            <input type="text" value="${escapeHtml(ch.name)}" data-channel-field="name" aria-label="Channel name" />
            <button type="button" class="icon-btn icon-btn-danger" data-action="delete-channel" title="Remove channel" aria-label="Remove ${escapeHtml(ch.name)}">
              <i data-lucide="trash-2"></i>
            </button>
          </div>
        `
      )
      .join('');

    const { weeklyTargets, rowsPerPage } = state.db.settings;
    document.getElementById('settingTargetVideos').value = String(weeklyTargets.videos);
    document.getElementById('settingTargetPosts').value = String(weeklyTargets.posts);
    document.getElementById('settingTargetStories').value = String(weeklyTargets.stories);
    document.getElementById('settingPageSize').value = String(rowsPerPage);
  }

  /* ------------------------------------------------------------------------
     Add / Edit Post Modal (Section 4)
     ------------------------------------------------------------------------ */
  function openPostModal({ post = null, defaultDate = '' } = {}) {
    const overlay = document.getElementById('postModalOverlay');
    const errorEl = document.getElementById('modalFormError');
    errorEl.hidden = true;

    document.getElementById('postModalTitle').textContent = post ? 'Edit Post' : 'Add New Post';
    document.getElementById('postModalDeleteBtn').hidden = !post;
    document.getElementById('modalPostId').value = post ? post.id : '';
    document.getElementById('modalPostTitle').value = post ? post.title : '';
    document.getElementById('modalPublishDate').value = post
      ? post.publishDate
      : defaultDate || toISODate(new Date());
    document.getElementById('modalPostType').value = post ? post.type : 'Image';
    document.getElementById('modalPostStatus').value = post ? post.status : 'Scheduled';
    document.getElementById('modalPostPublished').checked = post ? post.published : false;
    document.getElementById('modalPostLink').value = post ? post.link : '';
    document.getElementById('modalPostPriority').value = post ? post.priority || 'Normal' : 'Normal';
    document.getElementById('modalPostAssignee').value = post ? post.assignee || '' : '';
    document.getElementById('modalPostNotes').value = post ? post.notes || '' : '';

    state.modalChannelSelection = post ? [...post.channels] : ['Instagram'];
    renderModalChannelPicker();
    updateModalLinkButton();

    overlay.hidden = false;
    refreshIcons();
    document.getElementById('modalPostTitle').focus();
  }

  function closePostModal() {
    document.getElementById('postModalOverlay').hidden = true;
  }

  function renderModalChannelPicker() {
    const container = document.getElementById('modalChannelPicker');
    container.innerHTML = renderChannelPickerHtml(state.modalChannelSelection, 'data-modal-channel="1"');
  }

  function updateModalLinkButton() {
    const url = document.getElementById('modalPostLink').value.trim();
    const openBtn = document.getElementById('modalOpenLinkBtn');
    if (isValidHttpUrl(url)) {
      openBtn.href = url;
      openBtn.hidden = false;
    } else {
      openBtn.hidden = true;
      openBtn.href = '#';
    }
  }

  /* ------------------------------------------------------------------------
     Shareable Monthly Preview (Hash Snapshot Encoding / Decoding)
     ------------------------------------------------------------------------ */
  function toBase64Url(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(b64url) {
    const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function buildMonthlyShareUrl(year, monthIndex) {
    const { start, end } = getMonthRange(year, monthIndex);
    const monthPosts = state.db.posts
      .filter((p) => p.publishDate >= start && p.publishDate <= end)
      .map((p) => ({
        i: p.id,
        t: p.title,
        d: p.publishDate,
        c: p.channels,
        s: p.status,
        p: p.published ? 1 : 0,
        y: p.type,
        l: p.link,
        r: p.priority,
        a: p.assignee,
        n: p.notes,
      }));

    const payload = JSON.stringify({ y: year, m: monthIndex, p: monthPosts });
    const token = toBase64Url(payload);
    const base =
      window.location && window.location.href
        ? window.location.href.split('#')[0]
        : 'http://127.0.0.1:4180/';
    return { url: `${base}#preview=${token}`, count: monthPosts.length };
  }

  function buildShortMonthlyPreviewUrl(year, monthIndex) {
    const base =
      window.location && window.location.href
        ? window.location.href.split('#')[0]
        : 'http://127.0.0.1:4180/';
    return `${base}#p=${year}-${pad2(monthIndex + 1)}`;
  }

  function applyHashRoute() {
    const hash = (window.location && window.location.hash) || '';
    if (hash.startsWith('#p=')) {
      const [yStr, mStr] = hash.slice('#p='.length).split('-');
      const y = Number(yStr);
      const m = Number(mStr) - 1;
      if (y >= 2000 && m >= 0 && m <= 11) {
        state.previewMode = true;
        state.previewPosts = null;
        state.calendar.year = y;
        state.calendar.month = m;
        state.calendar.mode = 'month';
        setActiveView('calendar');
        return true;
      }
    } else if (hash.startsWith('#preview=')) {
      try {
        const token = hash.slice('#preview='.length);
        const decoded = JSON.parse(fromBase64Url(token));
        if (decoded && Array.isArray(decoded.p)) {
          state.previewMode = true;
          state.calendar.year = Number(decoded.y) || new Date().getFullYear();
          state.calendar.month = Number(decoded.m ?? 0);
          state.calendar.mode = 'month';
          state.previewPosts = decoded.p.map((x) =>
            normalizePost({
              id: x.i,
              title: x.t,
              publishDate: x.d,
              channels: x.c,
              status: x.s,
              published: Boolean(x.p),
              type: x.y,
              link: x.l,
              priority: x.r,
              assignee: x.a,
              notes: x.n,
            })
          );
          setActiveView('calendar');
          return true;
        }
      } catch (err) {
        console.error('Invalid preview hash:', err);
        showToast('Preview link could not be decoded.', true);
      }
    } else if (hash.startsWith('#calendar/')) {
      const [yStr, mStr] = hash.slice('#calendar/'.length).split('-');
      const y = Number(yStr);
      const m = Number(mStr) - 1;
      if (y >= 2000 && m >= 0 && m <= 11) {
        state.previewMode = false;
        state.previewPosts = null;
        state.calendar.year = y;
        state.calendar.month = m;
        state.calendar.mode = 'month';
        setActiveView('calendar');
        return true;
      }
    }

    state.previewMode = false;
    state.previewPosts = null;
    return false;
  }

  function openShareModal() {
    const { year, month } = state.calendar;
    const { start, end } = getMonthRange(year, month);
    const count = state.db.posts.filter((p) => p.publishDate >= start && p.publishDate <= end).length;
    const label = `${MONTHS_LONG[month]} ${year}`;
    const shortUrl = buildShortMonthlyPreviewUrl(year, month);

    document.getElementById('shareMonthLabel').textContent = `${label} · ${count} task${
      count === 1 ? '' : 's'
    }`;
    document.getElementById('shareTaskCount').textContent =
      count === 0
        ? `No tasks are scheduled in ${label} yet. Sharing this link shows an empty ${label} calendar.`
        : `Colleagues opening this short link will see a read-only preview of all ${count} tasks for ${label}.`;

    document.getElementById('shareLinkInput').value = shortUrl;
    document.getElementById('openSharePreviewLink').href = shortUrl;
    document.getElementById('shareModalOverlay').hidden = false;
    refreshIcons();
    document.getElementById('shareLinkInput').select();
  }

  function closeShareModal() {
    document.getElementById('shareModalOverlay').hidden = true;
  }

  function openPreviewDetailModal(post) {
    document.getElementById('previewDetailTitle').textContent = post.title;
    document.getElementById('previewDetailDate').textContent = formatDateDDMMMYYYY(post.publishDate);
    document.getElementById('previewDetailBody').innerHTML = `
      <div class="preview-detail-grid">
        <div class="preview-detail-row">
          <span>Status</span>
          <span class="badge badge-${post.status.toLowerCase()}">${escapeHtml(post.status)}</span>
        </div>
        <div class="preview-detail-row">
          <span>Type</span>
          <strong>${escapeHtml(post.type)}</strong>
        </div>
        <div class="preview-detail-row">
          <span>Channels</span>
          <span>${escapeHtml(post.channels.join(', ') || '—')}</span>
        </div>
        <div class="preview-detail-row">
          <span>Priority</span>
          <span>${escapeHtml(post.priority || 'Normal')}</span>
        </div>
        <div class="preview-detail-row">
          <span>Assigned To</span>
          <span>${escapeHtml(post.assignee || 'Unassigned')}</span>
        </div>
        ${
          post.notes
            ? `<div class="preview-detail-row"><span>Notes</span><span>${escapeHtml(post.notes)}</span></div>`
            : ''
        }
        ${
          isValidHttpUrl(post.link)
            ? `<div class="preview-detail-row"><span>Post Link</span><a href="${escapeHtml(
                post.link
              )}" target="_blank" rel="noopener noreferrer" class="link-btn">Open Post</a></div>`
            : ''
        }
      </div>
    `;
    document.getElementById('previewDetailModalOverlay').hidden = false;
    refreshIcons();
  }

  function closePreviewDetailModal() {
    document.getElementById('previewDetailModalOverlay').hidden = true;
  }

  /* ------------------------------------------------------------------------
     Export CSV / Export JSON / Import JSON (Section 5 & 9)
     ------------------------------------------------------------------------ */
  function escapeCsvCell(value) {
    const str = String(value ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportPlannerCsv() {
    const posts = getFilteredPosts();
    const headers = [
      'Post Title',
      'Publish Date',
      'Channel',
      'Status',
      'Published',
      'Type of Post',
      'Link to Post',
    ];
    const rows = [headers.map(escapeCsvCell).join(',')];

    for (const p of posts) {
      rows.push(
        [
          p.title,
          formatDateDDMMMYYYY(p.publishDate),
          p.channels.join(' | '),
          p.status,
          p.published ? 'Yes' : 'No',
          p.type,
          p.link,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }

    downloadFile(rows.join('\n'), `social-media-content-planner-${toISODate(new Date())}.csv`, 'text/csv;charset=utf-8;');
    showToast('Content planner exported as CSV.');
  }

  function exportAllJson() {
    const json = JSON.stringify(state.db, null, 2);
    downloadFile(json, `social-media-planner-backup-${toISODate(new Date())}.json`, 'application/json');
    showToast('Backup exported as JSON.');
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleJsonImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || !Array.isArray(parsed.posts)) {
          throw new Error('Invalid backup file: missing "posts" array.');
        }

        openConfirmModal({
          title: 'Import JSON Backup',
          message: `This will replace all ${state.db.posts.length} existing posts with ${parsed.posts.length} imported records. Continue?`,
          confirmLabel: 'Replace & Import',
          onConfirm: () => {
            state.db = {
              schemaVersion: 2,
              updatedAt: new Date().toISOString(),
              channels:
                Array.isArray(parsed.channels) && parsed.channels.length > 0
                  ? parsed.channels
                  : structuredClone(DEFAULT_CHANNELS),
              settings: {
                weeklyTargets: {
                  videos: Number(parsed.settings?.weeklyTargets?.videos ?? 3),
                  posts: Number(parsed.settings?.weeklyTargets?.posts ?? 2),
                  stories: Number(parsed.settings?.weeklyTargets?.stories ?? 2),
                },
                rowsPerPage: Number(parsed.settings?.rowsPerPage ?? 10) || 10,
              },
              posts: parsed.posts.map(normalizePost),
            };
            state.pagination.rowsPerPage = state.db.settings.rowsPerPage;
            state.pagination.page = 1;
            saveDatabase();
            syncFullDbToBackend();
            renderAll();
            showToast('JSON backup imported successfully.');
          },
        });
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to parse JSON file.', true);
      }
    };
    reader.readAsText(file);
  }

  /* ------------------------------------------------------------------------
     Render Orchestrator & Lucide Icon Refresh
     ------------------------------------------------------------------------ */
  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function renderAll() {
    renderDashboard();
    renderPlannerTable();
    renderCalendar();
    renderSettings();
    updateBackendStatusIndicator();
    refreshIcons();
  }

  /* ------------------------------------------------------------------------
     Event Listeners
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // Sidebar navigation & collapse
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => setActiveView(btn.dataset.view));
    });

    document.getElementById('brandHomeLink').addEventListener('click', (e) => {
      e.preventDefault();
      setActiveView('planner');
    });

    document.getElementById('sidebarCollapseBtn').addEventListener('click', () => {
      document.getElementById('appShell').classList.toggle('sidebar-collapsed');
    });

    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      document.getElementById('appShell').classList.add('mobile-nav-open');
    });

    document.getElementById('sidebarMobileClose').addEventListener('click', () => {
      document.getElementById('appShell').classList.remove('mobile-nav-open');
    });

    document.getElementById('sidebarBackdrop').addEventListener('click', () => {
      document.getElementById('appShell').classList.remove('mobile-nav-open');
    });

    // Add New Post buttons
    ['topAddPostBtn', 'plannerAddPostBtn', 'emptyAddPostBtn'].forEach((id) => {
      document.getElementById(id).addEventListener('click', () => openPostModal());
    });

    // Dashboard click-through cards & quick links
    document.getElementById('view-dashboard').addEventListener('click', (e) => {
      const kpiCard = e.target.closest('[data-dashboard-status]');
      if (kpiCard) {
        navigateToPlannerWithFilter({ status: kpiCard.dataset.dashboardStatus || '' });
        return;
      }
      const jumpBtn = e.target.closest('[data-jump-filter]');
      if (jumpBtn) {
        navigateToPlannerWithFilter({ status: jumpBtn.dataset.jumpFilter || '' });
        return;
      }
      const miniItem = e.target.closest('[data-open-post-id]');
      if (miniItem) {
        const post = state.db.posts.find((p) => p.id === miniItem.dataset.openPostId);
        if (post) openPostModal({ post });
      }
    });

    // Planner Toolbar filters
    document.getElementById('searchTitleInput').addEventListener('input', (e) => {
      state.filters.search = e.target.value;
      state.pagination.page = 1;
      renderPlannerTable();
      refreshIcons();
    });

    document.getElementById('filterDateInput').addEventListener('change', (e) => {
      state.filters.date = e.target.value;
      state.pagination.page = 1;
      renderPlannerTable();
      refreshIcons();
    });

    document.getElementById('filterChannelSelect').addEventListener('change', (e) => {
      state.filters.channel = e.target.value;
      state.pagination.page = 1;
      renderPlannerTable();
      refreshIcons();
    });

    document.getElementById('filterStatusSelect').addEventListener('change', (e) => {
      state.filters.status = e.target.value;
      state.pagination.page = 1;
      renderPlannerTable();
      refreshIcons();
    });

    document.getElementById('filterTypeSelect').addEventListener('change', (e) => {
      state.filters.type = e.target.value;
      state.pagination.page = 1;
      renderPlannerTable();
      refreshIcons();
    });

    document.getElementById('clearFiltersBtn').addEventListener('click', () => {
      state.filters = { search: '', date: '', channel: '', status: '', type: '' };
      state.pagination.page = 1;
      syncFilterInputsFromState();
      renderPlannerTable();
      refreshIcons();
    });

    document.getElementById('exportCsvBtn').addEventListener('click', exportPlannerCsv);
    document.getElementById('settingsExportCsvBtn').addEventListener('click', exportPlannerCsv);

    // Pagination controls
    document.getElementById('rowsPerPageSelect').addEventListener('change', (e) => {
      state.pagination.rowsPerPage = Number(e.target.value) || 10;
      state.pagination.page = 1;
      renderPlannerTable();
      refreshIcons();
    });

    document.getElementById('prevPageBtn').addEventListener('click', () => {
      if (state.pagination.page > 1) {
        state.pagination.page -= 1;
        renderPlannerTable();
        refreshIcons();
      }
    });

    document.getElementById('nextPageBtn').addEventListener('click', () => {
      state.pagination.page += 1;
      renderPlannerTable();
      refreshIcons();
    });

    // Planner Table Event Delegation (Inline editing + row actions)
    const tbody = document.getElementById('plannerTableBody');

    tbody.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-post-id]');
      if (!row) return;
      const postId = row.dataset.postId;

      const dateWrap = e.target.closest('.date-cell-wrap');
      if (dateWrap) {
        const nativeInput = dateWrap.querySelector('input[type="date"]');
        if (nativeInput && typeof nativeInput.showPicker === 'function') {
          try {
            nativeInput.showPicker();
          } catch {
            nativeInput.focus();
          }
        }
      }

      const actionBtn = e.target.closest('[data-action]');
      if (!actionBtn) return;

      const action = actionBtn.dataset.action;
      if (action === 'edit') {
        const post = state.db.posts.find((p) => p.id === postId);
        if (post) openPostModal({ post });
      } else if (action === 'duplicate') {
        duplicatePost(postId);
      } else if (action === 'delete') {
        deletePost(postId);
      } else if (action === 'remove-channel') {
        const ch = actionBtn.dataset.channel;
        const post = state.db.posts.find((p) => p.id === postId);
        if (post) {
          updatePost(postId, {
            channels: post.channels.filter((c) => c !== ch),
          });
        }
      }
    });

    tbody.addEventListener('change', (e) => {
      const row = e.target.closest('tr[data-post-id]');
      if (!row) return;
      const postId = row.dataset.postId;
      const post = state.db.posts.find((p) => p.id === postId);
      if (!post) return;

      const target = e.target;
      if (target.dataset.action === 'add-channel') {
        const nextCh = target.value;
        if (nextCh && !post.channels.includes(nextCh)) {
          updatePost(postId, { channels: [...post.channels, nextCh] });
        }
        return;
      }

      const field = target.dataset.field;
      if (!field) return;

      if (field === 'title') {
        const val = target.value.trim();
        if (!val) {
          target.classList.add('input-invalid');
          showToast('Post Title is required.', true);
          target.value = post.title;
          return;
        }
        target.classList.remove('input-invalid');
        updatePost(postId, { title: val });
      } else if (field === 'publishDate') {
        if (target.value) {
          updatePost(postId, { publishDate: target.value });
        }
      } else if (field === 'status') {
        const newStatus = target.value;
        updatePost(postId, {
          status: newStatus,
          published: newStatus === 'Published',
        });
      } else if (field === 'published') {
        const checked = target.checked;
        updatePost(postId, {
          published: checked,
          status: checked
            ? 'Published'
            : post.status === 'Published'
              ? 'Scheduled'
              : post.status,
        });
      } else if (field === 'type') {
        updatePost(postId, { type: target.value });
      } else if (field === 'link') {
        const url = target.value.trim();
        if (url && !isValidHttpUrl(url)) {
          target.classList.add('input-invalid');
          showToast('Enter a valid URL starting with http:// or https://', true);
          return;
        }
        target.classList.remove('input-invalid');
        updatePost(postId, { link: url });
      }
    });

    // Post Modal Events
    document.getElementById('postModalCloseBtn').addEventListener('click', closePostModal);
    document.getElementById('postModalCancelBtn').addEventListener('click', closePostModal);
    document.getElementById('postModalDeleteBtn').addEventListener('click', () => {
      const id = document.getElementById('modalPostId').value;
      if (!id) return;
      closePostModal();
      deletePost(id);
    });
    document.getElementById('postModalOverlay').addEventListener('click', (e) => {
      if (e.target.id === 'postModalOverlay') closePostModal();
    });

    // Sync Status <-> Published Checkbox inside Modal
    document.getElementById('modalPostStatus').addEventListener('change', (e) => {
      document.getElementById('modalPostPublished').checked = e.target.value === 'Published';
    });

    document.getElementById('modalPostPublished').addEventListener('change', (e) => {
      const statusEl = document.getElementById('modalPostStatus');
      if (e.target.checked) {
        statusEl.value = 'Published';
      } else if (statusEl.value === 'Published') {
        statusEl.value = 'Scheduled';
      }
    });

    document.getElementById('modalPostLink').addEventListener('input', updateModalLinkButton);

    // Modal Multi-Select Channel Picker Delegation
    const modalPicker = document.getElementById('modalChannelPicker');
    modalPicker.addEventListener('click', (e) => {
      const removeBtn = e.target.closest('[data-action="remove-channel"]');
      if (removeBtn) {
        const ch = removeBtn.dataset.channel;
        state.modalChannelSelection = state.modalChannelSelection.filter((c) => c !== ch);
        renderModalChannelPicker();
      }
    });

    modalPicker.addEventListener('change', (e) => {
      if (e.target.dataset.action === 'add-channel') {
        const val = e.target.value;
        if (val && !state.modalChannelSelection.includes(val)) {
          state.modalChannelSelection.push(val);
          renderModalChannelPicker();
        }
      }
    });

    // Save Modal Form
    document.getElementById('postModalForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const errorEl = document.getElementById('modalFormError');
      const id = document.getElementById('modalPostId').value;
      const title = document.getElementById('modalPostTitle').value.trim();
      const publishDate = document.getElementById('modalPublishDate').value;
      const type = document.getElementById('modalPostType').value;
      const status = document.getElementById('modalPostStatus').value;
      const published = document.getElementById('modalPostPublished').checked;
      const link = document.getElementById('modalPostLink').value.trim();
      const priority = document.getElementById('modalPostPriority').value;
      const assignee = document.getElementById('modalPostAssignee').value.trim();
      const notes = document.getElementById('modalPostNotes').value.trim();

      if (!title) {
        errorEl.textContent = 'Post Title is required.';
        errorEl.hidden = false;
        return;
      }
      if (!publishDate) {
        errorEl.textContent = 'Publish Date is required.';
        errorEl.hidden = false;
        return;
      }
      if (link && !isValidHttpUrl(link)) {
        errorEl.textContent = 'Please enter a valid URL starting with http:// or https://';
        errorEl.hidden = false;
        return;
      }

      const payload = {
        title,
        publishDate,
        channels: [...state.modalChannelSelection],
        status: published ? 'Published' : status === 'Published' ? 'Scheduled' : status,
        published,
        type,
        link,
        priority,
        assignee,
        notes,
      };

      if (id) {
        updatePost(id, payload);
        showToast('Post updated.');
      } else {
        createPost(payload);
      }
      closePostModal();
    });

    // Calendar Events
    document.getElementById('calPrevMonthBtn').addEventListener('click', () => {
      if (state.calendar.mode === 'year') {
        state.calendar.year -= 1;
      } else if (state.calendar.month === 0) {
        state.calendar.year -= 1;
        state.calendar.month = 11;
      } else {
        state.calendar.month -= 1;
      }
      renderCalendar();
      refreshIcons();
    });

    document.getElementById('calNextMonthBtn').addEventListener('click', () => {
      if (state.calendar.mode === 'year') {
        state.calendar.year += 1;
      } else if (state.calendar.month === 11) {
        state.calendar.year += 1;
        state.calendar.month = 0;
      } else {
        state.calendar.month += 1;
      }
      renderCalendar();
      refreshIcons();
    });

    document.getElementById('calMonthSelect').addEventListener('change', (e) => {
      state.calendar.month = Number(e.target.value);
      if (state.calendar.mode === 'year') state.calendar.mode = 'month';
      renderCalendar();
      refreshIcons();
    });

    document.getElementById('calYearSelect').addEventListener('change', (e) => {
      state.calendar.year = Number(e.target.value);
      renderCalendar();
      refreshIcons();
    });

    document.getElementById('calTodayBtn').addEventListener('click', () => {
      const now = new Date();
      state.calendar.year = now.getFullYear();
      state.calendar.month = now.getMonth();
      state.calendar.mode = 'month';
      renderCalendar();
      refreshIcons();
    });

    document.getElementById('calJumpDec2026Btn').addEventListener('click', () => {
      state.calendar.year = 2026;
      state.calendar.month = 11;
      state.calendar.mode = 'month';
      renderCalendar();
      refreshIcons();
    });

    document.getElementById('calJump2027Btn').addEventListener('click', () => {
      state.calendar.year = 2027;
      state.calendar.month = 0;
      state.calendar.mode = 'year';
      renderCalendar();
      refreshIcons();
    });

    document.getElementById('calAutoPlanBtn').addEventListener('click', () => {
      autoPlanMonth(state.calendar.year, state.calendar.month);
    });

    document.getElementById('calShareBtn').addEventListener('click', openShareModal);

    document.getElementById('exitPreviewBtn').addEventListener('click', () => {
      state.previewMode = false;
      state.previewPosts = null;
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(null, '', window.location.pathname || '/');
      } else if (window.location) {
        window.location.hash = '';
      }
      renderAll();
    });

    document.getElementById('shareModalCloseBtn').addEventListener('click', closeShareModal);
    document.getElementById('shareDoneBtn').addEventListener('click', closeShareModal);
    document.getElementById('shareModalOverlay').addEventListener('click', (e) => {
      if (e.target.id === 'shareModalOverlay') closeShareModal();
    });

    document.getElementById('syncBackendBtn').addEventListener('click', () => {
      void syncFromBackend({ showFeedback: true });
    });

    document.getElementById('copyOfflineSnapshotBtn').addEventListener('click', async () => {
      const { url } = buildMonthlyShareUrl(state.calendar.year, state.calendar.month);
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(url);
        }
        showToast('Offline snapshot URL copied to clipboard.');
      } catch {
        document.getElementById('shareLinkInput').value = url;
        document.getElementById('shareLinkInput').select();
        showToast('Snapshot URL placed in box — press Ctrl+C to copy.');
      }
    });

    document.getElementById('copyShareLinkBtn').addEventListener('click', async () => {
      const input = document.getElementById('shareLinkInput');
      const val = input.value;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(val);
        } else {
          input.select();
          document.execCommand('copy');
        }
        showToast('Monthly preview link copied to clipboard.');
      } catch {
        input.select();
        showToast('Press Ctrl+C to copy the link.');
      }
    });

    document.getElementById('previewDetailCloseBtn').addEventListener('click', closePreviewDetailModal);
    document.getElementById('previewDetailModalOverlay').addEventListener('click', (e) => {
      if (e.target.id === 'previewDetailModalOverlay') closePreviewDetailModal();
    });

    document.getElementById('calFilterStatus').addEventListener('change', (e) => {
      state.calendarFilters.status = e.target.value;
      renderCalendar();
      refreshIcons();
    });

    document.getElementById('calFilterType').addEventListener('change', (e) => {
      state.calendarFilters.type = e.target.value;
      renderCalendar();
      refreshIcons();
    });

    document.getElementById('calFilterChannel').addEventListener('change', (e) => {
      state.calendarFilters.channel = e.target.value;
      renderCalendar();
      refreshIcons();
    });

    document.querySelectorAll('[data-cal-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.calendar.mode = btn.dataset.calMode;
        renderCalendar();
        refreshIcons();
      });
    });

    const calendarViewEl = document.getElementById('view-calendar');

    calendarViewEl.addEventListener('change', (e) => {
      const checkbox = e.target.closest('[data-action="toggle-cal-done"]');
      if (!checkbox || state.previewMode) return;
      const postId = checkbox.dataset.postId;
      const post = state.db.posts.find((p) => p.id === postId);
      if (!post) return;
      const checked = checkbox.checked;
      updatePost(postId, {
        published: checked,
        status: checked
          ? 'Published'
          : post.status === 'Published'
            ? 'Scheduled'
            : post.status,
      });
      showToast(checked ? `Marked "${post.title}" as Published.` : `Moved "${post.title}" back to Scheduled.`);
    });

    calendarViewEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="toggle-cal-done"]')) {
        e.stopPropagation();
        return;
      }

      const yearCard = e.target.closest('.year-month-card[data-open-year]');
      if (yearCard) {
        state.calendar.year = Number(yearCard.dataset.openYear);
        state.calendar.month = Number(yearCard.dataset.openMonth);
        state.calendar.mode = 'month';
        renderCalendar();
        refreshIcons();
        return;
      }

      const eventBtn = e.target.closest('[data-cal-post-id]');
      if (eventBtn) {
        e.stopPropagation();
        const post = getCalendarSourcePosts().find((p) => p.id === eventBtn.dataset.calPostId);
        if (post) {
          if (state.previewMode) {
            openPreviewDetailModal(post);
          } else {
            openPostModal({ post });
          }
        }
        return;
      }

      if (state.previewMode) return;

      const cell = e.target.closest('.calendar-cell[data-cal-date]');
      if (cell) {
        openPostModal({ defaultDate: cell.dataset.calDate });
      }
    });

    // Drag-and-drop rescheduling on Calendar Month Grid
    const calGridEl = document.getElementById('calendarGrid');
    calGridEl.addEventListener('dragstart', (e) => {
      if (state.previewMode) return;
      const pill = e.target.closest('[data-cal-post-id]');
      if (!pill) return;
      state.draggedPostId = pill.dataset.calPostId;
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', state.draggedPostId);
      }
    });

    calGridEl.addEventListener('dragover', (e) => {
      const cell = e.target.closest('.calendar-cell[data-cal-date]');
      if (!cell || !state.draggedPostId) return;
      e.preventDefault();
      cell.classList.add('drag-over');
    });

    calGridEl.addEventListener('dragleave', (e) => {
      const cell = e.target.closest('.calendar-cell[data-cal-date]');
      if (cell) cell.classList.remove('drag-over');
    });

    calGridEl.addEventListener('drop', (e) => {
      const cell = e.target.closest('.calendar-cell[data-cal-date]');
      if (!cell) return;
      e.preventDefault();
      cell.classList.remove('drag-over');
      const postId = state.draggedPostId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
      state.draggedPostId = null;
      const newDate = cell.dataset.calDate;
      const post = state.db.posts.find((p) => p.id === postId);
      if (post && newDate && post.publishDate !== newDate) {
        updatePost(postId, { publishDate: newDate });
        showToast(`Rescheduled "${post.title}" to ${formatDateDDMMMYYYY(newDate)}.`);
      }
    });

    // Settings Events
    const settingsChannels = document.getElementById('settingsChannelsList');
    settingsChannels.addEventListener('change', (e) => {
      const row = e.target.closest('.settings-channel-row');
      if (!row) return;
      const chId = row.dataset.channelId;
      const channelObj = state.db.channels.find((c) => c.id === chId);
      if (!channelObj) return;

      if (e.target.dataset.channelField === 'color') {
        channelObj.color = e.target.value;
        saveDatabase();
        if (state.backendConnected) {
          void apiRequest('/api/channels', {
            method: 'PUT',
            body: JSON.stringify({ channels: state.db.channels }),
          }).catch(() => {});
        }
        renderAll();
      } else if (e.target.dataset.channelField === 'name') {
        const oldName = channelObj.name;
        const newName = e.target.value.trim();
        if (!newName) {
          e.target.value = oldName;
          showToast('Channel name cannot be empty.', true);
          return;
        }
        const duplicate = state.db.channels.some(
          (c) => c.id !== chId && c.name.toLowerCase() === newName.toLowerCase()
        );
        if (duplicate) {
          e.target.value = oldName;
          showToast('Channel name already exists.', true);
          return;
        }
        channelObj.name = newName;
        // Rename references in existing posts cleanly
        state.db.posts.forEach((p) => {
          if (p.channels.includes(oldName)) {
            p.channels = Array.from(new Set(p.channels.map((c) => (c === oldName ? newName : c))));
          }
        });
        saveDatabase();
        if (state.backendConnected) {
          void apiRequest('/api/channels', {
            method: 'PUT',
            body: JSON.stringify({ channels: state.db.channels, posts: state.db.posts }),
          }).catch(() => {});
        }
        renderAll();
        showToast('Channel updated.');
      }
    });

    settingsChannels.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-action="delete-channel"]');
      if (!delBtn) return;
      if (state.db.channels.length <= 1) {
        showToast('At least one channel must remain.', true);
        return;
      }
      const row = delBtn.closest('.settings-channel-row');
      const chId = row.dataset.channelId;
      const chObj = state.db.channels.find((c) => c.id === chId);
      if (!chObj) return;

      openConfirmModal({
        title: 'Remove Channel',
        message: `Remove "${chObj.name}" from available channels?`,
        confirmLabel: 'Remove',
        onConfirm: () => {
          state.db.channels = state.db.channels.filter((c) => c.id !== chId);
          state.db.posts.forEach((p) => {
            p.channels = p.channels.filter((c) => c !== chObj.name);
          });
          saveDatabase();
          if (state.backendConnected) {
            void apiRequest('/api/channels', {
              method: 'PUT',
              body: JSON.stringify({ channels: state.db.channels, posts: state.db.posts }),
            }).catch(() => {});
          }
          renderAll();
          showToast('Channel removed.');
        },
      });
    });

    document.getElementById('addChannelForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInput = document.getElementById('newChannelName');
      const colorInput = document.getElementById('newChannelColor');
      const name = nameInput.value.trim();
      if (!name) return;

      if (state.db.channels.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        showToast('Channel already exists.', true);
        return;
      }

      state.db.channels.push({
        id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '_' + Date.now().toString(36),
        name,
        color: colorInput.value || '#3D52B6',
      });
      nameInput.value = '';
      saveDatabase();
      if (state.backendConnected) {
        void apiRequest('/api/channels', {
          method: 'PUT',
          body: JSON.stringify({ channels: state.db.channels }),
        }).catch(() => {});
      }
      renderAll();
      showToast(`Added "${name}".`);
    });

    document.getElementById('settingsPreferencesForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const videos = Math.max(0, Number(document.getElementById('settingTargetVideos').value) || 0);
      const posts = Math.max(0, Number(document.getElementById('settingTargetPosts').value) || 0);
      const stories = Math.max(0, Number(document.getElementById('settingTargetStories').value) || 0);
      const rowsPerPage = Number(document.getElementById('settingPageSize').value) || 10;

      state.db.settings.weeklyTargets = { videos, posts, stories };
      state.db.settings.rowsPerPage = rowsPerPage;
      state.pagination.rowsPerPage = rowsPerPage;
      state.pagination.page = 1;
      saveDatabase();
      if (state.backendConnected) {
        void apiRequest('/api/settings', {
          method: 'PUT',
          body: JSON.stringify(state.db.settings),
        }).catch(() => {});
      }
      renderAll();
      showToast('Preferences saved.');
    });

    document.getElementById('exportJsonBtn').addEventListener('click', exportAllJson);
    document.getElementById('clearAllPostsBtn').addEventListener('click', () => {
      if (state.db.posts.length === 0) {
        showToast('There are no posts to clear.');
        return;
      }
      openConfirmModal({
        title: 'Clear All Posts',
        message: `Remove all ${state.db.posts.length} posts so you can start with fresh content? Your channels and settings will be preserved.`,
        confirmLabel: 'Clear All Posts',
        onConfirm: () => {
          state.db.posts = [];
          state.pagination.page = 1;
          saveDatabase();
          syncFullDbToBackend();
          renderAll();
          showToast('All posts cleared.');
        },
      });
    });
    document.getElementById('importJsonInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      handleJsonImportFile(file);
      e.target.value = '';
    });

    // Confirmation Modal Events
    document.getElementById('confirmModalCloseBtn').addEventListener('click', closeConfirmModal);
    document.getElementById('confirmCancelBtn').addEventListener('click', closeConfirmModal);
    document.getElementById('confirmModalOverlay').addEventListener('click', (e) => {
      if (e.target.id === 'confirmModalOverlay') closeConfirmModal();
    });
    document.getElementById('confirmProceedBtn').addEventListener('click', () => {
      const cb = state.confirmCallback;
      closeConfirmModal();
      if (typeof cb === 'function') cb();
    });

    // Keyboard Escape closes open modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!document.getElementById('confirmModalOverlay').hidden) {
          closeConfirmModal();
        } else if (!document.getElementById('shareModalOverlay').hidden) {
          closeShareModal();
        } else if (!document.getElementById('previewDetailModalOverlay').hidden) {
          closePreviewDetailModal();
        } else if (!document.getElementById('postModalOverlay').hidden) {
          closePostModal();
        } else {
          document.getElementById('appShell').classList.remove('mobile-nav-open');
        }
      }
    });

    if (window.addEventListener) {
      window.addEventListener('hashchange', applyHashRoute);
    }
  }

  /* ------------------------------------------------------------------------
     Bootstrap
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    loadDatabase();
    bindEvents();
    if (!applyHashRoute()) {
      setActiveView('planner');
    }
    // Sync from backend when in full workspace OR when viewing a short #p=YYYY-MM live preview
    if (!state.previewMode || !state.previewPosts) {
      void syncFromBackend().then((connected) => {
        if (connected && !state.backendSyncTimer && typeof setInterval === 'function') {
          state.backendSyncTimer = setInterval(() => {
            const modalOpen =
              !document.getElementById('postModalOverlay').hidden ||
              !document.getElementById('confirmModalOverlay').hidden ||
              !document.getElementById('shareModalOverlay').hidden;
            const activeTag = document.activeElement?.tagName;
            const editingInline = activeTag === 'INPUT' || activeTag === 'SELECT' || activeTag === 'TEXTAREA';
            if (
              (!state.previewMode || !state.previewPosts) &&
              !modalOpen &&
              !editingInline &&
              document.visibilityState !== 'hidden'
            ) {
              void syncFromBackend();
            }
          }, 15000);
        }
      });
    }
  });
})();
