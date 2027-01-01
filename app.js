// Supabase public configuration (safe for frontend; never use a service_role/secret key here)
const SUPABASE_URL = 'https://cycwqudnrvoqikhcyhxo.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_xY5-wTN9XGgUpLIgk_llNw_uHAltBaA';
const REST_BASE = `${SUPABASE_URL}/rest/v1`;

const AVATAR_TONES = [
  'hsl(192, 68%, 29%)',
  'hsl(214, 52%, 44%)',
  'hsl(152, 46%, 34%)',
  'hsl(24, 68%, 46%)',
  'hsl(344, 50%, 44%)',
  'hsl(42, 64%, 38%)'
];

let state = {
  friends: [],
  notices: [],
  help: []
};
let isLoading = true;
let activeTab = 'friends';
let noticeCategoryFilter = 'All';
let helpStatusFilter = 'all';
let currentPhotoData = '';
let toastTimer = null;
let pendingConfirm = null;

async function sbFetch(path, options = {}) {
  const res = await fetch(REST_BASE + path, {
    ...options,
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: 'Bearer ' + (window.classmateAuth?.accessToken() || SUPABASE_PUBLISHABLE_KEY),
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const msg = (data && (data.message || data.error_description || data.hint)) || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

function setSyncStatus(text, isError = false) {
  const el = document.getElementById('syncStatus');
  if (!el) return;
  el.textContent = text;
  el.style.color = isError ? 'var(--danger)' : '';
}

async function loadAllData(silent = false) {
  if (!silent) {
    isLoading = true;
    setSyncStatus('Loading shared data from Supabase...');
  }
  try {
    const [friends, notices, helpRows] = await Promise.all([
      sbFetch('/friends?select=*&order=created_at.desc'),
      sbFetch('/notices?select=*&order=pinned.desc,created_at.desc'),
      sbFetch('/help_requests?select=*,help_replies(*)&order=created_at.desc')
    ]);

    state.friends = Array.isArray(friends) ? friends : [];
    state.notices = Array.isArray(notices) ? notices : [];
    state.help = Array.isArray(helpRows)
      ? helpRows.map((row) => ({
          id: row.id,
          name: row.name,
          topic: row.topic,
          message: row.message,
          status: row.status,
          created_at: row.created_at,
          replies: Array.isArray(row.help_replies)
            ? [...row.help_replies].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
            : []
        }))
      : [];

    isLoading = false;
    setSyncStatus('Connected to Supabase — changes are shared live with everyone.');
    renderAll();
    if (silent) showToast('Synced latest data');
  } catch (err) {
    isLoading = false;
    setSyncStatus('Could not reach Supabase. Click Refresh to try again.', true);
    renderAll();
    showToast('Database error: ' + err.message);
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeImageSrc(src) {
  const s = String(src || '').trim();
  if (s.startsWith('data:image/') || s.startsWith('https://')) return s;
  return '';
}

function formatDate(ts) {
  try {
    return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return '';
  }
}

function getInitials(name) {
  const parts = String(name || '?').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getTone(str) {
  let hash = 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2600);
}

function confirmAction(key, btn, label, onConfirm) {
  if (pendingConfirm === key) {
    pendingConfirm = null;
    onConfirm();
    return;
  }
  pendingConfirm = key;
  const original = btn.textContent;
  btn.textContent = label || 'Confirm?';
  setTimeout(() => {
    if (pendingConfirm === key) {
      pendingConfirm = null;
      if (btn.isConnected) btn.textContent = original;
    }
  }, 3000);
}

function setTab(tab) {
  if (tab === 'admin' && !window.classmateAuth?.isAdmin()) return;
  if (['friends', 'notices', 'help'].includes(tab) && !window.classmateAuth?.isSignedIn()) { showToast('Please sign in to access the community.'); tab = 'home'; }
  activeTab = tab;
  ['home', 'friends', 'notices', 'help', 'admin'].forEach((t) => {
    const active = t === tab;
    document.getElementById('panel-' + t).classList.toggle('hidden', !active);
    const btn = document.getElementById('tab-' + t);
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  document.getElementById('tab-admin').classList.toggle('hidden', !window.classmateAuth?.isAdmin());
  const label = document.getElementById('quickAddLabel');
  document.getElementById('quickAddBtn').classList.toggle('hidden', tab === 'home' || tab === 'admin' || !window.classmateAuth?.isAdmin());
  if (tab === 'friends') label.textContent = 'Add Friend';
  else if (tab === 'notices') label.textContent = 'Post Notice';
  else label.textContent = 'Ask for Help';
}

function updateCounts() {
  document.getElementById('count-friends').textContent = state.friends.length;
  document.getElementById('count-notices').textContent = state.notices.length;
  document.getElementById('count-help').textContent = state.help.filter((h) => h.status === 'open').length;
}

function updateBatchOptions() {
  const select = document.getElementById('batchFilter');
  const current = select.value;
  const batches = Array.from(new Set(state.friends.map((f) => f.batch).filter(Boolean))).sort();
  select.innerHTML = '<option value="">All classes &amp; batches</option>' +
    batches.map((b) => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
  if (batches.includes(current)) select.value = current;
}

function renderAvatar(friend, isLarge = false) {
  const cls = isLarge ? 'avatar avatar-lg' : 'avatar';
  const safeSrc = safeImageSrc(friend.photo);
  if (safeSrc) {
    return `<img src="${escapeHtml(safeSrc)}" alt="${escapeHtml(friend.name)}" class="${cls}" />`;
  }
  return `<div class="${cls}" style="background:${getTone(friend.name)}">${escapeHtml(getInitials(friend.name))}</div>`;
}

function renderFriends() {
  updateBatchOptions();
  const q = document.getElementById('friendSearch').value.trim().toLowerCase();
  const batch = document.getElementById('batchFilter').value;

  const grid = document.getElementById('friendsGrid');
  const empty = document.getElementById('friendsEmpty');

  if (isLoading) {
    empty.classList.add('hidden');
    grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><p class="muted small">Loading friends...</p></div>';
    return;
  }

  const filtered = state.friends
    .filter((f) => {
      if (batch && f.batch !== batch) return false;
      if (!q) return true;
      return [f.name, f.nickname, f.batch, f.city, f.bio, f.contact].join(' ').toLowerCase().includes(q);
    })
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

  if (filtered.length === 0) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }

  empty.classList.add('hidden');
  grid.innerHTML = filtered.map((f) => `
    <article
      class="card friend-card"
      onclick="openFriendDetail('${escapeHtml(f.id)}')"
      tabindex="0"
      role="button"
      onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openFriendDetail('${escapeHtml(f.id)}');}"
    >
      <div class="friend-head">
        ${renderAvatar(f)}
        <div class="friend-meta">
          <h3>${escapeHtml(f.name)}</h3>
          <p>${f.nickname ? `"${escapeHtml(f.nickname)}" · ` : ''}${escapeHtml(f.batch)}</p>
        </div>
      </div>
      ${f.bio ? `<p class="friend-bio">${escapeHtml(f.bio)}</p>` : ''}
      <div class="friend-foot">
        <span>${f.city ? escapeHtml(f.city) : 'City not added'}</span>
        <span class="link-label">View details</span>
      </div>
    </article>
  `).join('');
}

function openFriendDetail(id) {
  const f = state.friends.find((x) => String(x.id) === String(id));
  if (!f) return;
  document.getElementById('friendDetailBody').innerHTML = `
    <div class="modal-head">
      <div class="friend-head">
        ${renderAvatar(f, true)}
        <div class="friend-meta">
          <h2 id="detailName">${escapeHtml(f.name)}</h2>
          <p>${f.nickname ? `Known as "${escapeHtml(f.nickname)}" · ` : ''}${escapeHtml(f.batch)}</p>
        </div>
      </div>
      <button type="button" class="icon-btn" onclick="closeModal('friendDetailModal')" aria-label="Close">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>
      </button>
    </div>

    <dl class="detail-list">
      <div class="detail-row"><dt>City</dt><dd>${f.city ? escapeHtml(f.city) : '—'}</dd></div>
      <div class="detail-row"><dt>Contact</dt><dd>${f.contact ? escapeHtml(f.contact) : '—'}</dd></div>
      <div class="detail-row"><dt>Birthday</dt><dd>${f.birthday ? escapeHtml(f.birthday) : '—'}</dd></div>
    </dl>

    <div class="detail-bio">
      <p class="detail-bio-label">About / Favorite School Memory</p>
      <p class="small">${f.bio ? escapeHtml(f.bio) : 'No memory added yet.'}</p>
    </div>

    <div class="modal-foot modal-foot-split">
      <button type="button" class="btn btn-text-danger btn-sm" onclick="deleteFriend('${escapeHtml(f.id)}', this)">Delete</button>
      <div class="inline-actions">
        <button type="button" class="btn btn-outline btn-sm" onclick="closeModal('friendDetailModal')">Close</button>
        <button type="button" class="btn btn-primary btn-sm" onclick="closeModal('friendDetailModal');openFriendModal('${escapeHtml(f.id)}')">Edit Info</button>
      </div>
    </div>
  `;
  openModal('friendDetailModal');
}

function openFriendModal(id = '') {
  document.getElementById('friendForm').reset();
  document.getElementById('friendError').classList.add('hidden');
  const existing = id ? state.friends.find((f) => String(f.id) === String(id)) : null;

  document.getElementById('friendModalTitle').textContent = existing ? 'Edit Friend Information' : 'Add School Friend';
  document.getElementById('friendId').value = existing ? existing.id : '';
  document.getElementById('friendName').value = existing ? existing.name : '';
  document.getElementById('friendNickname').value = existing ? existing.nickname : '';
  document.getElementById('friendBatch').value = existing ? existing.batch : '';
  document.getElementById('friendCity').value = existing ? existing.city : '';
  document.getElementById('friendContact').value = existing ? existing.contact : '';
  document.getElementById('friendBirthday').value = existing ? existing.birthday : '';
  document.getElementById('friendBio').value = existing ? existing.bio : '';

  currentPhotoData = existing ? existing.photo || '' : '';
  syncPhotoPreview();
  openModal('friendModal');
  setTimeout(() => document.getElementById('friendName').focus(), 40);
}

function syncPhotoPreview() {
  const img = document.getElementById('photoPreviewImg');
  const ph = document.getElementById('photoPreviewPlaceholder');
  const rm = document.getElementById('removePhotoBtn');
  const safeSrc = safeImageSrc(currentPhotoData);
  if (safeSrc) {
    img.src = safeSrc;
    img.classList.remove('hidden');
    ph.classList.add('hidden');
    rm.classList.remove('hidden');
  } else {
    img.removeAttribute('src');
    img.classList.add('hidden');
    ph.classList.remove('hidden');
    rm.classList.add('hidden');
  }
}

function handlePhotoFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const maxSize = 280;
      let { width, height } = img;
      if (width > height && width > maxSize) {
        height = Math.round((height * maxSize) / width);
        width = maxSize;
      } else if (height > maxSize) {
        width = Math.round((width * maxSize) / height);
        height = maxSize;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      currentPhotoData = canvas.toDataURL('image/jpeg', 0.8);
      syncPhotoPreview();
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function deleteFriend(id, btn) {
  confirmAction('del_f_' + id, btn, 'Confirm delete?', async () => {
    try {
      await sbFetch(`/friends?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      state.friends = state.friends.filter((f) => String(f.id) !== String(id));
      closeModal('friendDetailModal');
      renderAll();
      showToast('Friend removed');
    } catch (err) {
      showToast('Could not delete: ' + err.message);
    }
  });
}

function badgeClass(cat) {
  if (cat === 'Urgent') return 'badge-urgent';
  if (cat === 'Event') return 'badge-event';
  if (cat === 'Reunion') return 'badge-reunion';
  return 'badge-general';
}

function renderNotices() {
  document.querySelectorAll('#noticeFilters .chip').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.cat === noticeCategoryFilter);
  });

  const container = document.getElementById('noticesList');
  const empty = document.getElementById('noticesEmpty');

  if (isLoading) {
    empty.classList.add('hidden');
    container.innerHTML = '<div class="empty-state"><p class="muted small">Loading notices...</p></div>';
    return;
  }

  const list = state.notices
    .filter((n) => {
      if (noticeCategoryFilter === 'All') return true;
      if (noticeCategoryFilter === 'Pinned') return Boolean(n.pinned);
      return n.category === noticeCategoryFilter;
    })
    .sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });

  if (list.length === 0) {
    container.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }

  empty.classList.add('hidden');
  container.innerHTML = list.map((n) => `
    <article class="card">
      <div class="item-top">
        <div>
          <div class="badges">
            <span class="badge ${badgeClass(n.category)}">${escapeHtml(n.category)}</span>
            ${n.pinned ? '<span class="pin-label">Pinned</span>' : ''}
            <span class="date-text">${formatDate(n.created_at)}</span>
          </div>
          <h3 class="item-title">${escapeHtml(n.title)}</h3>
        </div>
        <div class="inline-actions">
          <button type="button" class="btn btn-outline btn-sm" onclick="togglePinNotice('${escapeHtml(n.id)}')">${n.pinned ? 'Unpin' : 'Pin'}</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="openNoticeModal('${escapeHtml(n.id)}')">Edit</button>
          <button type="button" class="btn btn-outline-danger btn-sm" onclick="deleteNotice('${escapeHtml(n.id)}', this)">Delete</button>
        </div>
      </div>
      <p class="item-body">${escapeHtml(n.body)}</p>
      <p class="item-author">Posted by ${escapeHtml(n.author || 'Anonymous')}</p>
    </article>
  `).join('');
}

function openNoticeModal(id = '') {
  document.getElementById('noticeForm').reset();
  document.getElementById('noticeError').classList.add('hidden');
  const existing = id ? state.notices.find((n) => String(n.id) === String(id)) : null;

  document.getElementById('noticeModalTitle').textContent = existing ? 'Edit Notice' : 'Post a Notice';
  document.getElementById('noticeId').value = existing ? existing.id : '';
  document.getElementById('noticeTitle').value = existing ? existing.title : '';
  document.getElementById('noticeCategory').value = existing ? existing.category : 'General';
  document.getElementById('noticeAuthor').value = existing ? existing.author : '';
  document.getElementById('noticeBody').value = existing ? existing.body : '';
  document.getElementById('noticePinned').checked = existing ? Boolean(existing.pinned) : false;

  openModal('noticeModal');
  setTimeout(() => document.getElementById('noticeTitle').focus(), 40);
}

async function togglePinNotice(id) {
  const n = state.notices.find((x) => String(x.id) === String(id));
  if (!n) return;
  const nextPinned = !n.pinned;
  try {
    await sbFetch(`/notices?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ pinned: nextPinned })
    });
    n.pinned = nextPinned;
    renderNotices();
    showToast(n.pinned ? 'Notice pinned to top' : 'Notice unpinned');
  } catch (err) {
    showToast('Could not update notice: ' + err.message);
  }
}

function deleteNotice(id, btn) {
  confirmAction('del_n_' + id, btn, 'Confirm?', async () => {
    try {
      await sbFetch(`/notices?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      state.notices = state.notices.filter((n) => String(n.id) !== String(id));
      renderAll();
      showToast('Notice deleted');
    } catch (err) {
      showToast('Could not delete notice: ' + err.message);
    }
  });
}

function renderHelp() {
  document.querySelectorAll('#helpFilters .chip').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.status === helpStatusFilter);
  });

  const container = document.getElementById('helpList');
  const empty = document.getElementById('helpEmpty');

  if (isLoading) {
    empty.classList.add('hidden');
    container.innerHTML = '<div class="empty-state"><p class="muted small">Loading help requests...</p></div>';
    return;
  }

  const list = state.help
    .filter((h) => helpStatusFilter === 'all' || h.status === helpStatusFilter)
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });

  if (list.length === 0) {
    container.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }

  empty.classList.add('hidden');
  container.innerHTML = list.map((h) => {
    const isResolved = h.status === 'resolved';
    const replies = Array.isArray(h.replies) ? h.replies : [];
    return `
      <article class="card">
        <div class="item-top">
          <div class="badges">
            <span class="badge ${isResolved ? 'badge-resolved' : 'badge-open'}">${isResolved ? 'Resolved' : 'Open'}</span>
            <span class="badge badge-general">${escapeHtml(h.topic)}</span>
            <span class="date-text">${formatDate(h.created_at)}</span>
          </div>
          <div class="inline-actions">
            <button type="button" class="btn btn-outline btn-sm" onclick="toggleHelpStatus('${escapeHtml(h.id)}')">${isResolved ? 'Reopen' : 'Mark Resolved'}</button>
            <button type="button" class="btn btn-outline-danger btn-sm" onclick="deleteHelp('${escapeHtml(h.id)}', this)">Delete</button>
          </div>
        </div>
        <p class="item-body">${escapeHtml(h.message)}</p>
        <p class="item-author">Asked by ${escapeHtml(h.name || 'Anonymous')}</p>
        ${replies.length ? `
          <div class="replies">
            ${replies.map((r) => `
              <div class="reply-item">
                <p>${escapeHtml(r.text)}</p>
                <p class="date-text">${escapeHtml(r.author || 'Classmate')} · ${formatDate(r.created_at)}</p>
              </div>
            `).join('')}
          </div>
        ` : ''}
        <form class="reply-form" onsubmit="submitReply(event, '${escapeHtml(h.id)}')">
          <input type="text" name="replyAuthor" class="input reply-author" maxlength="40" placeholder="Your name" />
          <input type="text" name="replyText" class="input" required maxlength="300" placeholder="Write a helpful reply..." />
          <button type="submit" class="btn btn-secondary btn-sm">Reply</button>
        </form>
      </article>
    `;
  }).join('');
}

async function toggleHelpStatus(id) {
  const h = state.help.find((x) => String(x.id) === String(id));
  if (!h) return;
  const nextStatus = h.status === 'resolved' ? 'open' : 'resolved';
  try {
    await sbFetch(`/help_requests?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus })
    });
    h.status = nextStatus;
    renderAll();
    showToast(h.status === 'resolved' ? 'Marked as resolved' : 'Reopened request');
  } catch (err) {
    showToast('Could not update status: ' + err.message);
  }
}

function deleteHelp(id, btn) {
  confirmAction('del_h_' + id, btn, 'Confirm?', async () => {
    try {
      await sbFetch(`/help_requests?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      state.help = state.help.filter((h) => String(h.id) !== String(id));
      renderAll();
      showToast('Request deleted');
    } catch (err) {
      showToast('Could not delete request: ' + err.message);
    }
  });
}

async function submitReply(event, id) {
  event.preventDefault();
  const form = event.target;
  const submitBtn = form.querySelector('button[type="submit"]');
  const author = form.replyAuthor.value.trim() || 'Classmate';
  const text = form.replyText.value.trim();
  if (!text) return;
  const h = state.help.find((x) => String(x.id) === String(id));
  if (!h) return;

  submitBtn.disabled = true;
  try {
    const rows = await sbFetch('/help_replies', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ request_id: Number(id), author, text })
    });
    if (!Array.isArray(h.replies)) h.replies = [];
    if (rows && rows[0]) h.replies.push(rows[0]);
    renderHelp();
    showToast('Reply added');
  } catch (err) {
    showToast('Could not add reply: ' + err.message);
  } finally {
    submitBtn.disabled = false;
  }
}

function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
  if (document.querySelectorAll('.modal:not(.hidden)').length === 0) {
    document.body.style.overflow = '';
  }
}

function renderAll() {
  updateCounts();
  renderFriends();
  renderNotices();
  renderHelp();
}

// Events
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => setTab(btn.dataset.tab));
});

document.getElementById('quickAddBtn').addEventListener('click', () => {
  if (activeTab === 'friends') openFriendModal();
  else if (activeTab === 'notices') openNoticeModal();
  else {
    const el = document.getElementById('helpMessage');
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => el.focus(), 180);
  }
});

document.getElementById('friendSearch').addEventListener('input', renderFriends);
document.getElementById('batchFilter').addEventListener('change', renderFriends);

document.getElementById('friendPhoto').addEventListener('change', (e) => {
  if (e.target.files && e.target.files[0]) handlePhotoFile(e.target.files[0]);
});
document.getElementById('removePhotoBtn').addEventListener('click', () => {
  currentPhotoData = '';
  document.getElementById('friendPhoto').value = '';
  syncPhotoPreview();
});

document.getElementById('friendForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('friendId').value;
  const name = document.getElementById('friendName').value.trim();
  const batch = document.getElementById('friendBatch').value.trim();
  const err = document.getElementById('friendError');
  const submitBtn = e.target.querySelector('button[type="submit"]');

  if (!name || !batch) {
    err.textContent = 'Please enter both a name and class/batch.';
    err.classList.remove('hidden');
    return;
  }
  err.classList.add('hidden');

  const payload = {
    name,
    nickname: document.getElementById('friendNickname').value.trim(),
    batch,
    city: document.getElementById('friendCity').value.trim(),
    contact: document.getElementById('friendContact').value.trim(),
    birthday: document.getElementById('friendBirthday').value.trim(),
    bio: document.getElementById('friendBio').value.trim(),
    photo: safeImageSrc(currentPhotoData)
  };

  submitBtn.disabled = true;
  try {
    if (id) {
      const rows = await sbFetch(`/friends?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(payload)
      });
      if (rows && rows[0]) {
        state.friends = state.friends.map((x) => (String(x.id) === String(id) ? rows[0] : x));
      }
      showToast('Friend info updated');
    } else {
      const rows = await sbFetch('/friends', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(payload)
      });
      if (rows && rows[0]) state.friends.unshift(rows[0]);
      showToast('Friend added to directory');
    }
    closeModal('friendModal');
    renderAll();
  } catch (error) {
    err.textContent = 'Could not save friend: ' + error.message;
    err.classList.remove('hidden');
  } finally {
    submitBtn.disabled = false;
  }
});

document.querySelectorAll('#noticeFilters .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    noticeCategoryFilter = btn.dataset.cat;
    renderNotices();
  });
});

document.getElementById('noticeForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('noticeId').value;
  const title = document.getElementById('noticeTitle').value.trim();
  const body = document.getElementById('noticeBody').value.trim();
  const err = document.getElementById('noticeError');
  const submitBtn = e.target.querySelector('button[type="submit"]');

  if (!title || !body) {
    err.textContent = 'Please enter both a title and a message.';
    err.classList.remove('hidden');
    return;
  }
  err.classList.add('hidden');

  const payload = {
    title,
    category: document.getElementById('noticeCategory').value,
    author: document.getElementById('noticeAuthor').value.trim() || 'Anonymous',
    body,
    pinned: document.getElementById('noticePinned').checked
  };

  submitBtn.disabled = true;
  try {
    if (id) {
      const rows = await sbFetch(`/notices?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(payload)
      });
      if (rows && rows[0]) {
        state.notices = state.notices.map((x) => (String(x.id) === String(id) ? rows[0] : x));
      }
      showToast('Notice updated');
    } else {
      const rows = await sbFetch('/notices', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(payload)
      });
      if (rows && rows[0]) state.notices.unshift(rows[0]);
      showToast('Notice posted');
    }
    closeModal('noticeModal');
    renderAll();
  } catch (error) {
    err.textContent = 'Could not save notice: ' + error.message;
    err.classList.remove('hidden');
  } finally {
    submitBtn.disabled = false;
  }
});

document.querySelectorAll('#helpFilters .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    helpStatusFilter = btn.dataset.status;
    renderHelp();
  });
});

document.getElementById('helpForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const message = document.getElementById('helpMessage').value.trim();
  const err = document.getElementById('helpError');
  const submitBtn = e.target.querySelector('button[type="submit"]');

  if (!message) {
    err.textContent = 'Please write your question or request before sending.';
    err.classList.remove('hidden');
    return;
  }
  err.classList.add('hidden');

  submitBtn.disabled = true;
  try {
    const rows = await sbFetch('/help_requests', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        name: document.getElementById('helpName').value.trim() || 'Anonymous',
        topic: document.getElementById('helpTopic').value,
        message,
        status: 'open'
      })
    });
    if (rows && rows[0]) {
      state.help.unshift({ ...rows[0], replies: [] });
    }
    e.target.reset();
    helpStatusFilter = 'all';
    renderAll();
    showToast('Sent to Help Box');
  } catch (error) {
    err.textContent = 'Could not send request: ' + error.message;
    err.classList.remove('hidden');
  } finally {
    submitBtn.disabled = false;
  }
});

document.getElementById('refreshBtn').addEventListener('click', () => loadAllData(true));

document.getElementById('exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'classmates-hub-backup.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup exported');
});

document.getElementById('importInput').addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (ev) => {
    try {
      const data = JSON.parse(ev.target.result);
      if (!Array.isArray(data.friends) || !Array.isArray(data.notices) || !Array.isArray(data.help)) {
        throw new Error('Invalid format');
      }
      if (data.friends.length) {
        await sbFetch('/friends', {
          method: 'POST',
          body: JSON.stringify(
            data.friends.map((f) => ({
              name: String(f.name || '').slice(0, 80),
              nickname: String(f.nickname || '').slice(0, 40),
              batch: String(f.batch || 'General').slice(0, 40),
              city: String(f.city || '').slice(0, 60),
              contact: String(f.contact || '').slice(0, 100),
              birthday: String(f.birthday || '').slice(0, 30),
              bio: String(f.bio || '').slice(0, 400),
              photo: safeImageSrc(f.photo)
            })).filter((f) => f.name.trim())
          )
        });
      }
      if (data.notices.length) {
        await sbFetch('/notices', {
          method: 'POST',
          body: JSON.stringify(
            data.notices.map((n) => ({
              title: String(n.title || '').slice(0, 100),
              category: ['General', 'Event', 'Reunion', 'Urgent'].includes(n.category) ? n.category : 'General',
              author: String(n.author || 'Anonymous').slice(0, 60),
              body: String(n.body || '').slice(0, 800),
              pinned: Boolean(n.pinned)
            })).filter((n) => n.title.trim() && n.body.trim())
          )
        });
      }
      for (const h of data.help) {
        if (!String(h.message || '').trim()) continue;
        const inserted = await sbFetch('/help_requests', {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({
            name: String(h.name || 'Anonymous').slice(0, 60),
            topic: ['Contact Info', 'Study / Notes', 'Event Help', 'Correction', 'Other'].includes(h.topic) ? h.topic : 'Other',
            message: String(h.message).slice(0, 600),
            status: h.status === 'resolved' ? 'resolved' : 'open'
          })
        });
        const reqId = inserted && inserted[0] ? inserted[0].id : null;
        if (reqId && Array.isArray(h.replies) && h.replies.length) {
          await sbFetch('/help_replies', {
            method: 'POST',
            body: JSON.stringify(
              h.replies.map((r) => ({
                request_id: reqId,
                author: String(r.author || 'Classmate').slice(0, 40),
                text: String(r.text || '').slice(0, 300)
              })).filter((r) => r.text.trim())
            )
          });
        }
      }
      await loadAllData(false);
      showToast('Backup imported into Supabase');
    } catch (err) {
      showToast('Import failed: ' + err.message);
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

['friendModal', 'friendDetailModal', 'noticeModal'].forEach((id) => {
  document.getElementById(id).addEventListener('click', (e) => {
    if (e.target.id === id) closeModal(id);
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    ['friendModal', 'friendDetailModal', 'noticeModal'].forEach((id) => {
      if (!document.getElementById(id).classList.contains('hidden')) closeModal(id);
    });
  }
});

document.getElementById('homeFriendsBtn').addEventListener('click', () => setTab('friends'));
document.getElementById('homeNoticesBtn').addEventListener('click', () => setTab('notices'));
document.getElementById('refreshMembersBtn').addEventListener('click', loadAdminDashboard);
async function loadAdminDashboard() {
  if (!window.classmateAuth?.isAdmin()) return;
  document.getElementById('adminFriendsCount').textContent = state.friends.length;
  document.getElementById('adminNoticesCount').textContent = state.notices.length;
  document.getElementById('adminHelpCount').textContent = state.help.filter(h => h.status === 'open').length;
  const list = document.getElementById('adminMembersList');
  list.textContent = 'Loading members...';
  try {
    const members = await sbFetch('/rpc/admin_list_members', {
      method: 'POST',
      body: JSON.stringify({})
    });
    document.getElementById('adminMembersCount').textContent = members.length;
    list.innerHTML = members.map(m => '<div class="admin-member"><div><strong>' + escapeHtml(m.display_name || 'Unnamed member') + '</strong><p class="muted tiny">' + escapeHtml(m.email || 'No email') + '</p><p class="muted tiny">' + escapeHtml(m.role) + ' · Joined ' + formatDate(m.created_at) + '</p></div><span class="badge ' + (m.role === 'admin' ? 'badge-event' : 'badge-general') + '">' + escapeHtml(m.role) + '</span></div>').join('') || '<p class="muted small">No registered members found.</p>';
  } catch (error) { list.innerHTML = '<p class="error-text">Could not load members. Check the database migration and admin role.</p>'; }
}
window.addEventListener('classmate-auth-ready', (event) => {
  const detail = event.detail || {}, signedIn = Boolean(detail.user);
  document.getElementById('signedInPanel').classList.toggle('hidden', !signedIn);
  document.getElementById('authForm').classList.toggle('hidden', signedIn);
  document.getElementById('authModeToggle').classList.toggle('hidden', signedIn);
  document.getElementById('authSwitchText').classList.toggle('hidden', signedIn);
  document.getElementById('authHeading').textContent = signedIn ? 'You are signed in' : 'Member sign in';
  document.getElementById('signedInText').textContent = signedIn ? 'Signed in as ' + (detail.user.email || 'member') + (detail.role === 'admin' ? ' · Administrator' : ' · Member') : '';
  document.getElementById('tab-admin').classList.toggle('hidden', detail.role !== 'admin');
  if (signedIn) { loadAllData(false); if (detail.role === 'admin') loadAdminDashboard(); }
  else { state = { friends: [], notices: [], help: [] }; isLoading = false; renderAll(); }
  setTab('home');
});
renderAll();
setTab('home');
