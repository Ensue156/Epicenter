const app = document.querySelector('#app');

const state = {
  userName: localStorage.getItem('epicenter:userName') || '',
  room: null,
  comments: [],
  eventSource: null,
  mediaEl: null,
  manual: {
    currentTime: 0,
    isPlaying: false,
    lastTick: Date.now()
  }
};

const escapeHtml = value => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#039;');

function formatTime(seconds = 0) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function secondsFromParts(minutes, seconds) {
  return Math.max(0, (Number(minutes) || 0) * 60 + (Number(seconds) || 0));
}

function getRoomFromHash() {
  const match = location.hash.match(/^#\/room\/([A-Z0-9]+)/i);
  return match ? match[1].toUpperCase() : null;
}

function setMessage(text, type = 'helper') {
  const el = document.querySelector('[data-message]');
  if (!el) return;
  el.className = type;
  el.textContent = text;
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Request failed: ${response.status}`);
  return payload;
}

function topNav() {
  return `
    <div class="top-nav">
      <div class="brand" role="button" tabindex="0" data-home>
        <div class="brand-mark">⚡</div>
        <div>
          <div>EPICENTER</div>
          <div class="helper">watch rooms for big moments</div>
        </div>
      </div>
      <div class="nav-actions">
        <span class="pill">Live MVP</span>
        <button class="btn tiny" data-home>Home</button>
      </div>
    </div>`;
}

function renderHome() {
  stopEvents();
  app.innerHTML = `
    <div class="app-shell">
      ${topNav()}
      <section class="hero-grid">
        <div class="hero">
          <div class="kicker">Second-screen watch rooms</div>
          <h1>Drop comments exactly where the scene hits.</h1>
          <p class="lede">
            Epicenter is a launch-ready MVP for timestamped reactions, spoiler-safe comments,
            manual stream sync, and shared watch rooms. Use direct video links, YouTube links,
            or manual sync while everyone watches Netflix, Hulu, Tubi, Kick, DirecTV, or anything else in another tab.
          </p>
          <div class="feature-row">
            <div class="feature"><strong>Timestamped chat</strong><span>Every comment attaches to a moment so the room can relive spikes later.</span></div>
            <div class="feature"><strong>Manual sync</strong><span>Works even when a streaming site blocks deep integration or embedding.</span></div>
            <div class="feature"><strong>Spoiler shield</strong><span>Hide sensitive comments until someone chooses to reveal them.</span></div>
          </div>
          <p class="footer-note">
            Important: the MVP does not hack into Netflix/Hulu/etc. It gives you a legal second-screen layer and manual sync controls. Direct integrations can be added later only where platform rules and APIs allow it.
          </p>
        </div>

        <div class="card">
          <h2>Create a room</h2>
          <form class="form-stack" data-create-room>
            <label>
              Your display name
              <input name="hostName" maxlength="60" placeholder="Aaron" value="${escapeHtml(state.userName)}" />
            </label>
            <label>
              Room title
              <input name="title" maxlength="80" placeholder="Movie night / Episode 5 / Game stream" required />
            </label>
            <label>
              Video or stream URL optional
              <input name="mediaUrl" placeholder="YouTube URL, .mp4 URL, or leave blank for manual sync" />
            </label>
            <label>
              Room mode
              <select name="mediaKind">
                <option value="auto">Auto-detect</option>
                <option value="manual">Manual sync / second screen</option>
                <option value="youtube">YouTube embed</option>
                <option value="direct-video">Direct .mp4/.webm video</option>
                <option value="external">External streamer in another tab</option>
              </select>
            </label>
            <button class="btn primary full" type="submit">Create watch room</button>
            <p class="helper" data-message>After the room opens, copy the link and send it to your group.</p>
          </form>

          <hr style="border-color: var(--line); margin: 22px 0;" />

          <h2>Join a room</h2>
          <form class="form-stack" data-join-room>
            <label>
              Room code
              <input name="roomId" placeholder="Example: A1B2C3D4" maxlength="12" />
            </label>
            <button class="btn full" type="submit">Join</button>
          </form>
        </div>
      </section>
    </div>`;

  document.querySelectorAll('[data-home]').forEach(el => el.addEventListener('click', () => {
    history.pushState(null, '', '/');
    renderHome();
  }));

  document.querySelector('[data-create-room]').addEventListener('submit', createRoom);
  document.querySelector('[data-join-room]').addEventListener('submit', event => {
    event.preventDefault();
    const formEl = event.currentTarget;
  const form = new FormData(formEl);
    const id = String(form.get('roomId') || '').trim().toUpperCase();
    if (!id) return;
    location.hash = `#/room/${id}`;
    loadRoom(id);
  });
}

function guessMediaKind(url) {
  if (!url) return 'manual';
  if (/youtu\.be|youtube\.com/i.test(url)) return 'youtube';
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) return 'direct-video';
  return 'external';
}

async function createRoom(event) {
  event.preventDefault();
  const formEl = event.currentTarget;
  const form = new FormData(formEl);
  const hostName = String(form.get('hostName') || '').trim() || 'Host';
  const mediaUrl = String(form.get('mediaUrl') || '').trim();
  let mediaKind = String(form.get('mediaKind') || 'auto');
  if (mediaKind === 'auto') mediaKind = guessMediaKind(mediaUrl);
  localStorage.setItem('epicenter:userName', hostName);
  state.userName = hostName;
  setMessage('Creating room...', 'helper');
  try {
    const payload = await api('/api/rooms', {
      method: 'POST',
      body: JSON.stringify({
        title: form.get('title'),
        hostName,
        mediaUrl,
        mediaKind
      })
    });
    location.hash = `#/room/${payload.room.id}`;
    await loadRoom(payload.room.id);
  } catch (error) {
    setMessage(error.message, 'error');
  }
}

async function loadRoom(id) {
  try {
    const payload = await api(`/api/rooms/${id}`);
    state.room = payload.room;
    state.comments = payload.room.comments || [];
    state.manual.currentTime = payload.room.state?.currentTime || 0;
    state.manual.isPlaying = Boolean(payload.room.state?.isPlaying);
    state.manual.lastTick = Date.now();
    renderRoom();
    startEvents(id);
  } catch (error) {
    app.innerHTML = `
      <div class="app-shell">
        ${topNav()}
        <div class="card">
          <h2>Room not found</h2>
          <p class="error">${escapeHtml(error.message)}</p>
          <button class="btn primary" data-home>Back home</button>
        </div>
      </div>`;
    document.querySelector('[data-home]').addEventListener('click', () => {
      history.pushState(null, '', '/');
      renderHome();
    });
  }
}

function startEvents(roomId) {
  stopEvents();
  const es = new EventSource(`/api/rooms/${roomId}/events`);
  es.addEventListener('comment', event => {
    const payload = JSON.parse(event.data);
    if (!state.comments.some(comment => comment.id === payload.comment.id)) {
      state.comments.push(payload.comment);
      renderComments();
      renderTimeline();
    }
  });
  es.addEventListener('state', event => {
    const payload = JSON.parse(event.data);
    if (!state.room) return;
    state.room.state = payload.state;
    state.manual.currentTime = payload.state.currentTime || 0;
    state.manual.isPlaying = Boolean(payload.state.isPlaying);
    state.manual.lastTick = Date.now();
    updateClock();
  });
  state.eventSource = es;
}

function stopEvents() {
  if (state.eventSource) state.eventSource.close();
  state.eventSource = null;
}

function youtubeEmbedUrl(url) {
  try {
    const parsed = new URL(url);
    let id = '';
    if (parsed.hostname.includes('youtu.be')) id = parsed.pathname.slice(1);
    if (parsed.searchParams.get('v')) id = parsed.searchParams.get('v');
    const shorts = parsed.pathname.match(/\/shorts\/([^/?]+)/);
    if (shorts) id = shorts[1];
    return id ? `https://www.youtube.com/embed/${id}` : '';
  } catch {
    return '';
  }
}

function renderMedia() {
  const room = state.room;
  const kind = room.mediaKind || guessMediaKind(room.mediaUrl);
  if (kind === 'youtube' && room.mediaUrl) {
    const embed = youtubeEmbedUrl(room.mediaUrl);
    if (embed) {
      return `<iframe title="YouTube video" src="${escapeHtml(embed)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
    }
  }
  if (kind === 'direct-video' && room.mediaUrl) {
    return `<video controls playsinline src="${escapeHtml(room.mediaUrl)}"></video>`;
  }
  return `
    <div class="manual-stage">
      <div class="kicker">Manual sync mode</div>
      <div class="big-clock" data-clock>${formatTime(state.manual.currentTime)}</div>
      <p class="helper">
        Start the movie, episode, livestream, or sports event in another tab/device. Use this clock to keep the room synced.
      </p>
      ${room.mediaUrl ? `<p><a class="link" href="${escapeHtml(room.mediaUrl)}" target="_blank" rel="noopener">Open stream/video link</a></p>` : ''}
    </div>`;
}

function renderRoom() {
  const room = state.room;
  const shareUrl = `${location.origin}${location.pathname}#/room/${room.id}`;
  app.innerHTML = `
    <div class="app-shell">
      ${topNav()}
      <section class="room-layout">
        <div>
          <div class="room-main">
            <div class="room-header">
              <div>
                <div class="kicker">Room <span class="room-code">${escapeHtml(room.id)}</span></div>
                <h1>${escapeHtml(room.title)}</h1>
                <p class="helper">Hosted by ${escapeHtml(room.hostName || 'Host')} · ${escapeHtml(room.mediaKind || 'manual')} mode</p>
              </div>
              <div class="nav-actions">
                <button class="btn tiny" data-copy-link data-link="${escapeHtml(shareUrl)}">Copy link</button>
                <button class="btn tiny" data-home>Leave</button>
              </div>
            </div>
            <div class="stage" data-stage>${renderMedia()}</div>
            <div class="controls">
              <button class="btn primary" data-toggle-play>${state.manual.isPlaying ? 'Pause room' : 'Play room'}</button>
              <button class="btn" data-nudge="-10">-10s</button>
              <button class="btn" data-nudge="10">+10s</button>
              <label class="time-box">Min<input type="number" min="0" max="999" data-minutes value="${Math.floor(getCurrentTime() / 60)}" /></label>
              <label class="time-box">Sec<input type="number" min="0" max="59" data-seconds value="${Math.floor(getCurrentTime() % 60)}" /></label>
              <button class="btn" data-set-time>Set time</button>
              <span class="pill">Now: <span data-clock-small>${formatTime(getCurrentTime())}</span></span>
            </div>
          </div>
          <div class="timeline-panel">
            <div style="display:flex;justify-content:space-between;gap:1rem;align-items:center;margin-bottom:12px;">
              <div>
                <div class="kicker">Moment map</div>
                <h2 style="margin-bottom:0;">Comment spikes</h2>
              </div>
              <span class="pill"><span data-comment-count>${state.comments.length}</span> comments</span>
            </div>
            <div class="timeline-track" data-timeline></div>
            <p class="helper" style="margin-top:10px;margin-bottom:0;">Tall marks mean more people reacted around that moment.</p>
          </div>
        </div>
        <aside class="side-stack">
          <div class="chat-panel">
            <div class="chat-head">
              <h2>Live comments</h2>
              <p class="helper">Every comment is pinned to the current room time.</p>
            </div>
            <div class="comment-list" data-comments></div>
            <form class="comment-form" data-comment-form>
              <label>
                Display name
                <input name="userName" maxlength="60" value="${escapeHtml(state.userName || room.hostName || 'Guest')}" />
              </label>
              <label>
                Comment at <span data-form-time>${formatTime(getCurrentTime())}</span>
                <textarea name="text" maxlength="1000" placeholder="Drop the reaction right here..." required></textarea>
              </label>
              <label class="check-row"><input type="checkbox" name="spoiler" /> Spoiler shield this comment</label>
              <div class="comment-actions">
                <div class="helper" data-comment-status>Ready.</div>
                <button class="btn primary" type="submit">Post</button>
              </div>
            </form>
          </div>
        </aside>
      </section>
      <p class="footer-note">Epicenter MVP. Use the same room link for everyone. Host it online when you want friends to join from outside your home Wi‑Fi.</p>
    </div>`;

  wireRoomEvents();
  renderComments();
  renderTimeline();
  updateClock();
}

function wireRoomEvents() {
  document.querySelectorAll('[data-home]').forEach(el => el.addEventListener('click', () => {
    history.pushState(null, '', '/');
    renderHome();
  }));

  document.querySelector('[data-copy-link]')?.addEventListener('click', async event => {
    const link = event.currentTarget.dataset.link;
    await navigator.clipboard.writeText(link).catch(() => {});
    event.currentTarget.textContent = 'Copied';
    setTimeout(() => { event.currentTarget.textContent = 'Copy link'; }, 1300);
  });

  const video = document.querySelector('video');
  state.mediaEl = video || null;
  if (video) {
    video.currentTime = state.manual.currentTime;
    video.addEventListener('play', () => sendState(video.currentTime, true));
    video.addEventListener('pause', () => sendState(video.currentTime, false));
    video.addEventListener('seeked', () => sendState(video.currentTime, !video.paused));
    video.addEventListener('timeupdate', () => {
      state.manual.currentTime = video.currentTime;
      state.manual.isPlaying = !video.paused;
      updateClock(false);
    });
  }

  document.querySelector('[data-toggle-play]')?.addEventListener('click', () => {
    const current = getCurrentTime();
    const nextPlaying = !state.manual.isPlaying;
    if (state.mediaEl) {
      if (nextPlaying) state.mediaEl.play().catch(() => {});
      else state.mediaEl.pause();
    }
    sendState(current, nextPlaying);
  });

  document.querySelectorAll('[data-nudge]').forEach(button => {
    button.addEventListener('click', () => {
      const next = Math.max(0, getCurrentTime() + Number(button.dataset.nudge));
      setLocalTime(next);
      sendState(next, state.manual.isPlaying);
    });
  });

  document.querySelector('[data-set-time]')?.addEventListener('click', () => {
    const min = document.querySelector('[data-minutes]').value;
    const sec = document.querySelector('[data-seconds]').value;
    const next = secondsFromParts(min, sec);
    setLocalTime(next);
    sendState(next, state.manual.isPlaying);
  });

  document.querySelector('[data-comment-form]')?.addEventListener('submit', postComment);
}

function getCurrentTime() {
  if (state.mediaEl) return state.mediaEl.currentTime || 0;
  const now = Date.now();
  if (state.manual.isPlaying) {
    const delta = (now - state.manual.lastTick) / 1000;
    return state.manual.currentTime + delta;
  }
  return state.manual.currentTime;
}

function setLocalTime(seconds) {
  state.manual.currentTime = Math.max(0, Number(seconds) || 0);
  state.manual.lastTick = Date.now();
  if (state.mediaEl) state.mediaEl.currentTime = state.manual.currentTime;
  updateClock();
}

async function sendState(currentTime, isPlaying) {
  if (!state.room) return;
  state.manual.currentTime = currentTime;
  state.manual.isPlaying = isPlaying;
  state.manual.lastTick = Date.now();
  updateClock();
  try {
    await api(`/api/rooms/${state.room.id}/state`, {
      method: 'POST',
      body: JSON.stringify({ currentTime, isPlaying, userName: state.userName || 'Guest' })
    });
  } catch (error) {
    console.warn(error);
  }
}

async function postComment(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const userName = String(form.get('userName') || '').trim() || 'Guest';
  const text = String(form.get('text') || '').trim();
  const status = document.querySelector('[data-comment-status]');
  if (!text) return;
  localStorage.setItem('epicenter:userName', userName);
  state.userName = userName;
  status.textContent = 'Posting...';
  status.className = 'helper';
  try {
    const payload = await api(`/api/rooms/${state.room.id}/comments`, {
      method: 'POST',
      body: JSON.stringify({
        userName,
        text,
        timestamp: getCurrentTime(),
        spoiler: Boolean(form.get('spoiler'))
      })
    });
    if (!state.comments.some(comment => comment.id === payload.comment.id)) {
      state.comments.push(payload.comment);
    }
    document.querySelector('[name=text]').value='';
    document.querySelector('[name=spoiler]').checked=false;
    document.querySelector('[name=userName]').value=userName;
    status.textContent = 'Posted.';
    status.className = 'success';
    renderComments();
    renderTimeline();
  } catch (error) {
    status.textContent = error.message;
    status.className = 'error';
  }
}

function renderComments() {
  const list = document.querySelector('[data-comments]');
  if (!list) return;
  const sorted = [...state.comments].sort((a, b) => a.timestamp - b.timestamp || new Date(a.createdAt) - new Date(b.createdAt));
  if (sorted.length === 0) {
    list.innerHTML = `<div class="empty-state">No comments yet. Start the room clock and drop the first reaction.</div>`;
  } else {
    list.innerHTML = sorted.map(comment => `
      <article class="comment" data-comment-id="${escapeHtml(comment.id)}">
        <div class="comment-meta">
          <span><strong>${escapeHtml(comment.userName)}</strong> · ${formatTime(comment.timestamp)}</span>
          <button class="btn tiny" data-jump="${Number(comment.timestamp) || 0}">Jump</button>
        </div>
        <div class="comment-text ${comment.spoiler ? 'spoiler-text' : ''}" data-spoiler-text>${escapeHtml(comment.text)}</div>
        ${comment.spoiler ? '<button class="spoiler-reveal" data-reveal>Spoiler hidden — reveal</button>' : ''}
      </article>`).join('');
  }
  document.querySelector('[data-comment-count]') && (document.querySelector('[data-comment-count]').textContent = String(state.comments.length));
  list.scrollTop = list.scrollHeight;
  list.querySelectorAll('[data-reveal]').forEach(button => {
    button.addEventListener('click', () => {
      const article = button.closest('.comment');
      article.querySelector('[data-spoiler-text]').classList.remove('spoiler-text');
      button.remove();
    });
  });
  list.querySelectorAll('[data-jump]').forEach(button => {
    button.addEventListener('click', () => {
      const next = Number(button.dataset.jump) || 0;
      setLocalTime(next);
      sendState(next, false);
    });
  });
}

function renderTimeline() {
  const timeline = document.querySelector('[data-timeline]');
  if (!timeline) return;
  const maxTime = Math.max(60, getCurrentTime(), ...state.comments.map(c => Number(c.timestamp) || 0));
  const buckets = new Map();
  for (const comment of state.comments) {
    const bucket = Math.floor((Number(comment.timestamp) || 0) / 30) * 30;
    buckets.set(bucket, (buckets.get(bucket) || 0) + 1);
  }
  const maxBucket = Math.max(1, ...buckets.values());
  const spikes = [...buckets.entries()].map(([bucket, count]) => {
    const left = Math.min(100, (bucket / maxTime) * 100);
    const height = 8 + (count / maxBucket) * 38;
    return `<span class="spike" title="${count} comments around ${formatTime(bucket)}" style="left:${left}%;height:${height}px"></span>`;
  }).join('');
  const playheadLeft = Math.min(100, (getCurrentTime() / maxTime) * 100);
  timeline.innerHTML = `${spikes}<span class="playhead" data-playhead style="left:${playheadLeft}%"></span>`;
}

function updateClock(updateTimeline = true) {
  const current = getCurrentTime();
  document.querySelectorAll('[data-clock], [data-clock-small], [data-form-time]').forEach(el => {
    el.textContent = formatTime(current);
  });
  const min = document.querySelector('[data-minutes]');
  const sec = document.querySelector('[data-seconds]');
  if (document.activeElement !== min && min) min.value = Math.floor(current / 60);
  if (document.activeElement !== sec && sec) sec.value = Math.floor(current % 60);
  const toggle = document.querySelector('[data-toggle-play]');
  if (toggle) toggle.textContent = state.manual.isPlaying ? 'Pause room' : 'Play room';
  if (updateTimeline) renderTimeline();
}

setInterval(() => {
  if (state.room) updateClock(false);
}, 500);

setInterval(() => {
  if (state.room) renderTimeline();
}, 2500);

window.addEventListener('hashchange', () => {
  const roomId = getRoomFromHash();
  if (roomId) loadRoom(roomId);
  else renderHome();
});

const initialRoom = getRoomFromHash();
if (initialRoom) loadRoom(initialRoom);
else renderHome();
