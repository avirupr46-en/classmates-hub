const STORAGE_KEY = 'classmates_hub_v1';

const DEFAULT_DATA = {
  friends: [
    {
      id: 'f1',
      name: 'Aarav Sharma',
      nickname: 'Aaru',
      batch: '10-A (2024)',
      city: 'Jaipur',
      contact: 'aarav.sharma@example.com',
      birthday: '14 May',
      bio: 'Football team captain and always brought extra parathas during lunch break. Still loves sketching in his free time.',
      photo: '',
      createdAt: Date.now() - 86400000 * 6
    },
    {
      id: 'f2',
      name: 'Meera Nair',
      nickname: 'Mimi',
      batch: '10-A (2024)',
      city: 'Kochi',
      contact: '@meera.nair',
      birthday: '22 August',
      bio: 'Best notes in science class! Organized our farewell slideshow and still keeps in touch with everyone on weekends.',
      photo: '',
      createdAt: Date.now() - 86400000 * 5
    },
    {
      id: 'f3',
      name: 'Rohan Verma',
      nickname: 'Rocky',
      batch: '10-B (2024)',
      city: 'Pune',
      contact: '+91 98000 00112',
      birthday: '03 December',
      bio: 'Quiz club winner and class prankster. Unbeatable at table tennis during free periods.',
      photo: '',
      createdAt: Date.now() - 86400000 * 3
    },
    {
      id: 'f4',
      name: 'Ananya Gupta',
      nickname: 'Anu',
      batch: '12-C (2025)',
      city: 'Lucknow',
      contact: 'ananya.g@example.com',
      birthday: '09 February',
      bio: 'School choir lead and avid reader. Always ready to help classmates before board exams.',
      photo: '',
      createdAt: Date.now() - 86400000 * 2
    }
  ],
  notices: [
    {
      id: 'n1',
      title: 'School Reunion Picnic — Sunday, 18 January',
      category: 'Reunion',
      author: 'Meera Nair',
      body: 'We are planning a casual picnic at Central Park Lawn from 10:30 AM to 3:00 PM. Bring a snack to share and your old school photos if you have them!',
      pinned: true,
      createdAt: Date.now() - 86400000 * 4
    },
    {
      id: 'n2',
      title: 'Upload your updated contact & city',
      category: 'General',
      author: 'Aarav Sharma',
      body: 'A few classmates have moved for college or work. Please add your current city and email/handle under the Friends tab so we stay connected.',
      pinned: false,
      createdAt: Date.now() - 86400000 * 2
    },
    {
      id: 'n3',
      title: 'Annual Group Photo Frame Collection',
      category: 'Event',
      author: 'Rohan Verma',
      body: 'Let us know in the Help Box if you still need a copy of the farewell group photo so we can print the exact number of copies together.',
      pinned: false,
      createdAt: Date.now() - 86400000 * 1
    }
  ],
  help: [
    {
      id: 'h1',
      name: 'Karan Patel',
      topic: 'Contact Info',
      message: "Does anyone have Kabir's new email or handle from Batch 10-B? We lost touch after exams.",
      status: 'open',
      createdAt: Date.now() - 86400000 * 2,
      replies: [
        {
          id: 'r1',
          author: 'Rohan Verma',
          text: 'I think he changed his phone number. Will ask his cousin and update here soon!',
          createdAt: Date.now() - 86400000 * 1
        }
      ]
    },
    {
      id: 'h2',
      name: 'Anonymous',
      topic: 'Event Help',
      message: "Can someone share the exact gate number for Sunday's reunion picnic?",
      status: 'resolved',
      createdAt: Date.now() - 86400000 * 3,
      replies: [
        {
          id: 'r2',
          author: 'Meera Nair',
          text: 'Gate 2 near the fountain! Look for the blue banner.',
          createdAt: Date.now() - 86400000 * 2.5
        }
      ]
    }
  ]
};

const AVATAR_TONES = [
  'hsl(192, 68%, 29%)',
  'hsl(214, 52%, 44%)',
  'hsl(152, 46%, 34%)',
  'hsl(24, 68%, 46%)',
  'hsl(344, 50%, 44%)',
  'hsl(42, 64%, 38%)'
];

let state = loadState();
let activeTab = 'friends';
let noticeCategoryFilter = 'All';
let helpStatusFilter = 'all';
let currentPhotoData = '';
let toastTimer = null;
let pendingConfirm = null;

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return clone(DEFAULT_DATA);
    const parsed = JSON.parse(raw);
    return {
      friends: Array.isArray(parsed.friends) ? parsed.friends : [],
      notices: Array.isArray(parsed.notices) ? parsed.notices : [],
      help: Array.isArray(parsed.help) ? parsed.help : []
    };
  } catch {
    return clone(DEFAULT_DATA);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    showToast('Storage is full — try a smaller photo.');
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

function uid(prefix) {
  return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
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
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2400);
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
  activeTab = tab;
  ['friends', 'notices', 'help'].forEach((t) => {
    const active = t === tab;
    document.getElementById('panel-' + t).classList.toggle('hidden', !active);
    const btn = document.getElementById('tab-' + t);
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  const label = document.getElementById('quickAddLabel');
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
  if (friend.photo) {
    return `<img src="${escapeHtml(friend.photo)}" alt="${escapeHtml(friend.name)}" class="${cls}" />`;
  }
  return `<div class="${cls}" style="background:${getTone(friend.name)}">${escapeHtml(getInitials(friend.name))}</div>`;
}

function renderFriends() {
  updateBatchOptions();
  const q = document.getElementById('friendSearch').value.trim().toLowerCase();
  const batch = document.getElementById('batchFilter').value;

  const filtered = state.friends
    .filter((f) => {
      if (batch && f.batch !== batch) return false;
      if (!q) return true;
      return [f.name, f.nickname, f.batch, f.city, f.bio, f.contact].join(' ').toLowerCase().includes(q);
    })
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const grid = document.getElementById('friendsGrid');
  const empty = document.getElementById('friendsEmpty');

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
  const f = state.friends.find((x) => x.id === id);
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
  const existing = id ? state.friends.find((f) => f.id === id) : null;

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
  if (currentPhotoData) {
    img.src = currentPhotoData;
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
  confirmAction('del_f_' + id, btn, 'Confirm delete?', () => {
    state.friends = state.friends.filter((f) => f.id !== id);
    saveState();
    closeModal('friendDetailModal');
    renderAll();
    showToast('Friend removed');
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

  const list = state.notices
    .filter((n) => {
      if (noticeCategoryFilter === 'All') return true;
      if (noticeCategoryFilter === 'Pinned') return Boolean(n.pinned);
      return n.category === noticeCategoryFilter;
    })
    .sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

  const container = document.getElementById('noticesList');
  const empty = document.getElementById('noticesEmpty');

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
            <span class="date-text">${formatDate(n.createdAt)}</span>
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
  const existing = id ? state.notices.find((n) => n.id === id) : null;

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

function togglePinNotice(id) {
  const n = state.notices.find((x) => x.id === id);
  if (!n) return;
  n.pinned = !n.pinned;
  saveState();
  renderNotices();
  showToast(n.pinned ? 'Notice pinned to top' : 'Notice unpinned');
}

function deleteNotice(id, btn) {
  confirmAction('del_n_' + id, btn, 'Confirm?', () => {
    state.notices = state.notices.filter((n) => n.id !== id);
    saveState();
    renderAll();
    showToast('Notice deleted');
  });
}

function renderHelp() {
  document.querySelectorAll('#helpFilters .chip').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.status === helpStatusFilter);
  });

  const list = state.help
    .filter((h) => helpStatusFilter === 'all' || h.status === helpStatusFilter)
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

  const container = document.getElementById('helpList');
  const empty = document.getElementById('helpEmpty');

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
            <span class="date-text">${formatDate(h.createdAt)}</span>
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
                <p class="date-text">${escapeHtml(r.author || 'Classmate')} · ${formatDate(r.createdAt)}</p>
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

function toggleHelpStatus(id) {
  const h = state.help.find((x) => x.id === id);
  if (!h) return;
  h.status = h.status === 'resolved' ? 'open' : 'resolved';
  saveState();
  renderAll();
  showToast(h.status === 'resolved' ? 'Marked as resolved' : 'Reopened request');
}

function deleteHelp(id, btn) {
  confirmAction('del_h_' + id, btn, 'Confirm?', () => {
    state.help = state.help.filter((h) => h.id !== id);
    saveState();
    renderAll();
    showToast('Request deleted');
  });
}

function submitReply(event, id) {
  event.preventDefault();
  const form = event.target;
  const author = form.replyAuthor.value.trim() || 'Classmate';
  const text = form.replyText.value.trim();
  if (!text) return;
  const h = state.help.find((x) => x.id === id);
  if (!h) return;
  if (!Array.isArray(h.replies)) h.replies = [];
  h.replies.push({ id: uid('r'), author, text, createdAt: Date.now() });
  saveState();
  renderHelp();
  showToast('Reply added');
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

document.getElementById('friendForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const id = document.getElementById('friendId').value;
  const name = document.getElementById('friendName').value.trim();
  const batch = document.getElementById('friendBatch').value.trim();
  const err = document.getElementById('friendError');

  if (!name || !batch) {
    err.textContent = 'Please enter both a name and class/batch.';
    err.classList.remove('hidden');
    return;
  }
  err.classList.add('hidden');

  const record = {
    id: id || uid('f'),
    name,
    nickname: document.getElementById('friendNickname').value.trim(),
    batch,
    city: document.getElementById('friendCity').value.trim(),
    contact: document.getElementById('friendContact').value.trim(),
    birthday: document.getElementById('friendBirthday').value.trim(),
    bio: document.getElementById('friendBio').value.trim(),
    photo: currentPhotoData,
    createdAt: id ? (state.friends.find((x) => x.id === id)?.createdAt || Date.now()) : Date.now()
  };

  if (id) {
    state.friends = state.friends.map((x) => (x.id === id ? record : x));
    showToast('Friend info updated');
  } else {
    state.friends.unshift(record);
    showToast('Friend added to directory');
  }
  saveState();
  closeModal('friendModal');
  renderAll();
});

document.querySelectorAll('#noticeFilters .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    noticeCategoryFilter = btn.dataset.cat;
    renderNotices();
  });
});

document.getElementById('noticeForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const id = document.getElementById('noticeId').value;
  const title = document.getElementById('noticeTitle').value.trim();
  const body = document.getElementById('noticeBody').value.trim();
  const err = document.getElementById('noticeError');

  if (!title || !body) {
    err.textContent = 'Please enter both a title and a message.';
    err.classList.remove('hidden');
    return;
  }
  err.classList.add('hidden');

  const record = {
    id: id || uid('n'),
    title,
    category: document.getElementById('noticeCategory').value,
    author: document.getElementById('noticeAuthor').value.trim() || 'Anonymous',
    body,
    pinned: document.getElementById('noticePinned').checked,
    createdAt: id ? (state.notices.find((x) => x.id === id)?.createdAt || Date.now()) : Date.now()
  };

  if (id) {
    state.notices = state.notices.map((x) => (x.id === id ? record : x));
    showToast('Notice updated');
  } else {
    state.notices.unshift(record);
    showToast('Notice posted');
  }
  saveState();
  closeModal('noticeModal');
  renderAll();
});

document.querySelectorAll('#helpFilters .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    helpStatusFilter = btn.dataset.status;
    renderHelp();
  });
});

document.getElementById('helpForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const message = document.getElementById('helpMessage').value.trim();
  const err = document.getElementById('helpError');
  if (!message) {
    err.textContent = 'Please write your question or request before sending.';
    err.classList.remove('hidden');
    return;
  }
  err.classList.add('hidden');

  state.help.unshift({
    id: uid('h'),
    name: document.getElementById('helpName').value.trim() || 'Anonymous',
    topic: document.getElementById('helpTopic').value,
    message,
    status: 'open',
    createdAt: Date.now(),
    replies: []
  });
  saveState();
  e.target.reset();
  helpStatusFilter = 'all';
  renderAll();
  showToast('Sent to Help Box');
});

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
  reader.onload = (ev) => {
    try {
      const data = JSON.parse(ev.target.result);
      if (!Array.isArray(data.friends) || !Array.isArray(data.notices) || !Array.isArray(data.help)) {
        throw new Error('Invalid format');
      }
      state = data;
      saveState();
      renderAll();
      showToast('Backup imported');
    } catch {
      showToast('Could not read that JSON file');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

document.getElementById('resetBtn').addEventListener('click', function () {
  confirmAction('reset_demo', this, 'Reset all?', () => {
    state = clone(DEFAULT_DATA);
    saveState();
    renderAll();
    showToast('Demo data restored');
  });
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

setTab('friends');
renderAll();
