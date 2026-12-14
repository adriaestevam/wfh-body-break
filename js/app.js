/**
 * app.js — UI: home (pick a duration, see the plan), exercise library,
 * guided session player and summary. Hash routing: #/, #/exercises, #/session.
 *
 * Talks to: figure.js (Figure.mount / Figure.toSVG), exercises.js (EXERCISE_BY_ID,
 * EXERCISES, CATEGORIES), plans.js (PLANS, GET_READY, BLOCK_BREAK), localStorage
 * (chosen duration, sound setting, last block times per duration).
 */

/* ============================== helpers ============================== */

const $ = (sel, root = document) => root.querySelector(sel);
const app = $('#app');
const store = {
  get: (k, d) => { try { const v = localStorage.getItem('bodybreak.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('bodybreak.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

/** Formats milliseconds as m:ss (or h:mm:ss). @param {number} ms @returns {string} */
function fmt(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0');
}

/** Category tag markup. @param {string} cat category key @returns {string} */
const tag = cat => `<span class="tag t-${cat}">${CATEGORIES[cat]}</span>`;

/** Human target of an item: "12 reps", "40 s", "30 s each side". @param {Object} it plan item @returns {string} */
function targetLabel(it) {
  const each = it.sides ? ' each side' : '';
  if (it.reps) return `${it.reps} reps${each}`;
  return it.sides ? `${it.secs / 2} s${each}` : `${it.secs} s`;
}

/** Estimated seconds of a step (reps use the exercise pace). @param {Object} st step @returns {number} */
function estimate(st) {
  if (st.secs) return st.secs;
  const pace = EXERCISE_BY_ID[st.ex].pace || 3;
  return st.reps * pace * (st.sides ? 2 : 1);
}

/**
 * Flattens a plan into the linear list of steps the player walks through.
 * Rest steps inside a block belong to that block (they count in its clock);
 * the "get ready" and between-block breaks have block = null.
 * @param {Object} plan from PLANS
 * @returns {Object[]} steps: {kind:'work'|'rest', ex?, reps?, secs?, sides?, block, round, rounds, label?}
 */
function buildSteps(plan) {
  const steps = [{ kind: 'rest', secs: GET_READY, block: null, label: 'Get ready' }];
  plan.blocks.forEach((b, bi) => {
    if (bi > 0) steps.push({ kind: 'rest', secs: BLOCK_BREAK, block: null, label: `Next: ${b.name}` });
    for (let r = 1; r <= b.rounds; r++) {
      b.items.forEach((it, ii) => {
        steps.push({ kind: 'work', ...it, block: bi, round: r, rounds: b.rounds, index: ii, count: b.items.length });
        const last = ii === b.items.length - 1;
        const rest = last ? (r < b.rounds ? b.roundRest || 0 : 0) : (it.rest ?? b.rest ?? 0);
        if (rest > 0) steps.push({ kind: 'rest', secs: rest, block: bi, label: last ? 'Round rest' : 'Rest' });
      });
    }
  });
  return steps;
}

/** Planned seconds per block and in total. @param {Object[]} steps @param {number} nBlocks @returns {{blocks:number[], total:number}} */
function plannedTimes(steps, nBlocks) {
  const blocks = Array(nBlocks).fill(0);
  let total = 0;
  for (const st of steps) {
    const e = estimate(st);
    total += e;
    if (st.block != null) blocks[st.block] += e;
  }
  return { blocks, total };
}

/* ============================== sound ============================== */

/** Short beeps through WebAudio (no files). Unlocked by the Start click. */
const Sound = {
  ctx: null,
  on: store.get('sound', true),
  /** Creates/resumes the audio context; must run inside a user gesture. */
  unlock() {
    if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) this.ctx = new C(); }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  /** Plays one tone. @param {number} freq Hz @param {number} dur seconds @param {number} [at=0] delay in seconds */
  beep(freq = 660, dur = 0.12, at = 0) {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime + at;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  },
};

/* ============================== icons ============================== */

const ICON = {
  pause: '<svg viewBox="0 0 20 20" width="18" height="18"><rect x="5" y="4" width="3.2" height="12" rx="1" fill="currentColor"/><rect x="11.8" y="4" width="3.2" height="12" rx="1" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M6 4.2v11.6c0 .6.7 1 1.2.7l9-5.8a.8.8 0 0 0 0-1.4l-9-5.8C6.7 3.2 6 3.6 6 4.2Z" fill="currentColor"/></svg>',
  prev: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M12.5 4.5 7 10l5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  soundOn: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M3.5 7.5h3l4-3.5v12l-4-3.5h-3z" fill="currentColor"/><path d="M13.5 7a4 4 0 0 1 0 6M15.5 5a7 7 0 0 1 0 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  soundOff: '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M3.5 7.5h3l4-3.5v12l-4-3.5h-3z" fill="currentColor"/><path d="m13.5 8 4 4m0-4-4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
};

/* ============================== live figures ============================== */

/** Animated figures on screen; destroyed on every view change. */
let live = [];
let observer = null;

/** Destroys all animated figures and the library observer. */
function clearLive() {
  live.forEach(f => f.destroy());
  live = [];
  if (observer) { observer.disconnect(); observer = null; }
}

/* ============================== layout ============================== */

/**
 * Renders the shared top bar + a view body.
 * @param {string} active 'home' | 'exercises'
 * @param {string} body HTML of the view
 */
function page(active, body) {
  app.innerHTML = `
    <nav class="topbar">
      <a class="wordmark" href="#/">Body break</a>
      <div class="nav">
        <a href="#/" class="${active === 'home' ? 'on' : ''}">Routine</a>
        <a href="#/exercises" class="${active === 'exercises' ? 'on' : ''}">Exercises</a>
      </div>
    </nav>
    <div class="page">${body}</div>`;
}

/* ============================== home ============================== */

/** Home: duration picker, plan overview by block, start button. */
function renderHome() {
  const minutes = store.get('minutes', 30);
  const plan = PLANS[minutes];
  const steps = buildSteps(plan);
  const planned = plannedTimes(steps, plan.blocks.length);
  const last = store.get('last.' + minutes, null);

  const blocks = plan.blocks.map((b, bi) => `
    <section class="block">
      <div class="block-head">
        ${tag(b.cat)}
        <h2>${b.name}</h2>
        <span class="muted">${b.rounds > 1 ? b.rounds + ' rounds · ' : ''}~${Math.round(planned.blocks[bi] / 60)} min</span>
      </div>
      <ul class="ex-list">
        ${b.items.map(it => {
          const ex = EXERCISE_BY_ID[it.ex];
          return `<li><button class="ex-row" data-ex="${ex.id}">
            <span class="thumb">${Figure.toSVG(ex, ex.frames.length > 1 ? 1 : 0)}</span>
            <span class="ex-name">${ex.name}</span>
            <span class="ex-target">${targetLabel(it)}</span>
          </button></li>`;
        }).join('')}
      </ul>
    </section>`).join('');

  page('home', `
    <header class="page-head">
      <h1>Body break</h1>
      <p class="lead">A guided routine for the dead time between calls. Mobility, strength, core and cardio — pick how long you have and press start.</p>
    </header>
    <div class="toolbar">
      <div class="seg" role="tablist" aria-label="Duration">
        ${[30, 45, 60].map(m => `<button role="tab" aria-selected="${m === minutes}" data-minutes="${m}">${m} min</button>`).join('')}
      </div>
      <button class="btn primary" data-action="start">Start session <span class="btn-meta">~${Math.round(planned.total / 60)} min</span></button>
    </div>
    ${last ? `<p class="hint">Last ${minutes}-min session: ${fmt(last.total)} on ${new Date(last.date).toLocaleDateString()}.</p>` : ''}
    <div class="blocks">${blocks}</div>
    <p class="hint foot">Times with reps are estimates — those steps are self-paced and timed with a stopwatch. Tap any exercise to see how it's done.</p>
  `);

  app.querySelectorAll('[data-minutes]').forEach(b => b.onclick = () => { store.set('minutes', +b.dataset.minutes); renderHome(); });
  app.querySelector('[data-action="start"]').onclick = () => startSession(minutes);
  app.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => openExercise(b.dataset.ex));
}

/* ============================== library ============================== */

let libraryFilter = 'all';

/** Exercise library: filter chips + grid of animated cards (animated only while visible). */
function renderLibrary() {
  const list = EXERCISES.filter(e => libraryFilter === 'all' || e.cat === libraryFilter);
  page('exercises', `
    <header class="page-head">
      <h1>Exercises</h1>
      <p class="lead">Every move used in the routines, with a figure that shows the movement.</p>
    </header>
    <div class="chips">
      ${['all', ...Object.keys(CATEGORIES)].map(c => `<button class="chip ${c === libraryFilter ? 'on' : ''}" data-filter="${c}">${c === 'all' ? 'All' : CATEGORIES[c]}</button>`).join('')}
    </div>
    <div class="grid">
      ${list.map(e => `
        <article class="card" data-ex="${e.id}">
          <div class="card-fig"></div>
          <div class="card-body">
            <div class="card-title"><h3>${e.name}</h3>${tag(e.cat)}</div>
            <ul class="cues">${e.cues.map(c => `<li>${c}</li>`).join('')}</ul>
          </div>
        </article>`).join('')}
    </div>
  `);

  app.querySelectorAll('[data-filter]').forEach(b => b.onclick = () => { libraryFilter = b.dataset.filter; clearLive(); renderLibrary(); });
  observer = new IntersectionObserver(entries => {
    for (const en of entries) {
      const f = en.target._fig;
      if (f) en.isIntersecting ? f.play() : f.pause();
    }
  }, { rootMargin: '80px' });
  app.querySelectorAll('.card').forEach(card => {
    const fig = Figure.mount(card.querySelector('.card-fig'), EXERCISE_BY_ID[card.dataset.ex], { autoplay: false });
    card._fig = fig;
    live.push(fig);
    observer.observe(card);
  });
}

/* ============================== exercise dialog ============================== */

/** Opens a modal with the animated figure and cues of one exercise. @param {string} id exercise id */
function openExercise(id) {
  const ex = EXERCISE_BY_ID[id];
  const dlg = document.createElement('dialog');
  dlg.className = 'ex-dialog';
  dlg.innerHTML = `
    <div class="dlg-fig"></div>
    <div class="dlg-body">
      <div class="card-title"><h3>${ex.name}</h3>${tag(ex.cat)}</div>
      <ul class="cues">${ex.cues.map(c => `<li>${c}</li>`).join('')}</ul>
      <form method="dialog"><button class="btn">Close</button></form>
    </div>`;
  document.body.appendChild(dlg);
  const fig = Figure.mount(dlg.querySelector('.dlg-fig'), ex);
  dlg.addEventListener('close', () => { fig.destroy(); dlg.remove(); });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.showModal();
}

/* ============================== session ============================== */

/**
 * Session state. Time is accumulated from deltas every tick, so pausing just
 * stops adding. Clocks: total, per block (blockMs[i]) and per step (stepMs).
 */
let S = null;

/** Wake lock so the screen doesn't sleep mid-plank. */
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* not supported / denied: ignore */ }
}

/**
 * Starts a session for a duration and goes to the player.
 * @param {number} minutes 30 | 45 | 60
 */
function startSession(minutes) {
  Sound.unlock();
  const plan = PLANS[minutes];
  const steps = buildSteps(plan);
  S = {
    minutes, plan, steps,
    planned: plannedTimes(steps, plan.blocks.length),
    i: 0, stepMs: 0, total: 0,
    blockMs: Array(plan.blocks.length).fill(0),
    paused: false, lastTick: performance.now(), lastWhole: null, switched: false,
    timer: null, fig: null,
  };
  keepAwake(true);
  location.hash = '#/session';
}

/** Player screen skeleton; step content is filled by renderStep(). */
function renderSession() {
  if (!S) { location.hash = '#/'; return; }
  app.innerHTML = `
    <div class="player">
      <div class="player-top">
        <button class="btn ghost" data-action="exit">${ICON.prev} Exit</button>
        <div class="player-meta" id="meta"></div>
        <div class="player-right">
          <span class="clock"><span class="muted">Total</span> <span id="totalClock">0:00</span></span>
          <button class="btn ghost icon" data-action="sound" aria-label="Toggle sound">${Sound.on ? ICON.soundOn : ICON.soundOff}</button>
        </div>
      </div>
      <div class="progress"><div class="bar" id="bar"></div></div>
      <main class="stage">
        <div class="stage-label" id="stageLabel"></div>
        <h1 class="stage-title" id="stageTitle"></h1>
        <div class="stage-fig" id="stageFig"></div>
        <div class="readout">
          <div class="big" id="big"></div>
          <div class="sub" id="sub"></div>
        </div>
        <div class="controls">
          <button class="btn round" data-action="prev" aria-label="Previous">${ICON.prev}</button>
          <button class="btn round main" data-action="pause" id="pauseBtn" aria-label="Pause">${ICON.pause}</button>
          <button class="btn primary" data-action="next" id="nextBtn"></button>
        </div>
        <ul class="cues stage-cues" id="cues"></ul>
        <div class="upnext" id="upnext"></div>
        <p class="keys">Space pause · → next · ← back</p>
      </main>
    </div>`;

  app.querySelector('[data-action="exit"]').onclick = exitSession;
  app.querySelector('[data-action="prev"]').onclick = () => goTo(S.i - 1);
  app.querySelector('[data-action="next"]').onclick = () => goTo(S.i + 1);
  app.querySelector('[data-action="pause"]').onclick = togglePause;
  app.querySelector('[data-action="sound"]').onclick = e => {
    Sound.on = !Sound.on; store.set('sound', Sound.on); Sound.unlock();
    e.currentTarget.innerHTML = Sound.on ? ICON.soundOn : ICON.soundOff;
  };
  renderStep();
  S.lastTick = performance.now();
  S.timer = setInterval(tick, 100);
}

/** The next work step after index i (for "up next"). @returns {Object|null} */
function nextWork(i) {
  for (let k = i + 1; k < S.steps.length; k++) if (S.steps[k].kind === 'work') return S.steps[k];
  return null;
}

/** Re-renders the stage for the current step (title, figure, cues, buttons). */
function renderStep() {
  const st = S.steps[S.i];
  const upcoming = nextWork(S.i);
  const shown = st.kind === 'work' ? st : upcoming;
  const ex = shown ? EXERCISE_BY_ID[shown.ex] : null;
  const bi = st.block ?? (upcoming ? upcoming.block : null);
  const block = bi != null ? S.plan.blocks[bi] : null;

  $('#meta').innerHTML = block ? `${tag(block.cat)} <span>${block.name}</span> <span class="muted" id="blockClock"></span>` : '';
  if (st.kind === 'work') {
    $('#stageLabel').textContent = (st.rounds > 1 ? `Round ${st.round} of ${st.rounds} · ` : '') + `Exercise ${st.index + 1} of ${st.count}`;
    $('#stageTitle').textContent = ex.name;
  } else {
    $('#stageLabel').textContent = st.label === 'Get ready' || st.label.startsWith('Next:') ? st.label : 'Rest';
    $('#stageTitle').textContent = ex ? `Up next: ${ex.name}` : 'Almost done';
  }

  if (S.fig) S.fig.destroy();
  S.fig = null;
  const figHost = $('#stageFig');
  figHost.classList.toggle('resting', st.kind === 'rest');
  if (ex) {
    S.fig = Figure.mount(figHost, ex);
    if (S.paused) S.fig.pause();
  }

  $('#cues').innerHTML = ex ? ex.cues.map(c => `<li>${c}</li>`).join('') : '';
  const after = st.kind === 'work' ? upcoming : null;
  $('#upnext').innerHTML = after ? `Up next: <strong>${EXERCISE_BY_ID[after.ex].name}</strong> · ${targetLabel(after)}` : '';
  $('#nextBtn').innerHTML = (st.kind === 'rest' ? 'Skip' : st.reps ? 'Done' : 'Skip') + ' ' + ICON.next;

  S.lastWhole = null;
  S.switched = false;
  delete $('#sub').dataset.html;
  updateReadout();
}

/** Updates the big number, sub line, clocks and progress bar (runs every tick). */
function updateReadout() {
  const st = S.steps[S.i];
  const big = $('#big'), sub = $('#sub');
  let html;
  if (st.reps) {
    big.textContent = st.reps;
    html = `reps${st.sides ? ' each side' : ''} <span class="stopwatch">${fmt(S.stepMs)}</span>`;
  } else {
    big.textContent = fmt(Math.ceil((st.secs * 1000 - S.stepMs) / 1000) * 1000);
    const up = nextWork(S.i);
    if (st.kind === 'rest') html = up ? `then ${targetLabel(up)} <button class="link" data-action="more">+15 s</button>` : '';
    else if (st.sides) html = S.switched ? '<span class="switch">Second side</span>' : 'first side — the beep means switch';
    else html = 'seconds';
  }
  // Only touch the DOM when the text changes, so the +15 s button stays clickable.
  if (sub.dataset.html !== html) {
    sub.dataset.html = html;
    sub.innerHTML = html;
    const more = sub.querySelector('[data-action="more"]');
    if (more) more.onclick = () => { S.steps[S.i].secs += 15; updateReadout(); };
  }
  big.classList.toggle('paused', S.paused);

  $('#totalClock').textContent = fmt(S.total);
  const bc = $('#blockClock');
  if (bc && st.block != null) bc.textContent = fmt(S.blockMs[st.block]);
  let done = 0;
  for (let k = 0; k < S.i; k++) done += estimate(S.steps[k]);
  $('#bar').style.width = Math.min(100, done / S.planned.total * 100) + '%';
}

/** Timer tick (every 100 ms): accumulates time, beeps, auto-advances timed steps. */
function tick() {
  const now = performance.now();
  const dt = now - S.lastTick;
  S.lastTick = now;
  if (S.paused) return;
  const st = S.steps[S.i];
  S.total += dt;
  S.stepMs += dt;
  if (st.block != null) S.blockMs[st.block] += dt;

  if (st.secs) {
    const remain = st.secs * 1000 - S.stepMs;
    const whole = Math.ceil(remain / 1000);
    if (whole !== S.lastWhole) {
      if (whole <= 3 && whole >= 1) Sound.beep(660, 0.1);
      S.lastWhole = whole;
    }
    if (st.sides && st.kind === 'work' && !S.switched && S.stepMs >= st.secs * 500) {
      S.switched = true;
      Sound.beep(880, 0.12); Sound.beep(880, 0.12, 0.18);
    }
    if (remain <= 0) {
      Sound.beep(st.kind === 'rest' ? 990 : 520, 0.25);
      goTo(S.i + 1);
      return;
    }
  }
  updateReadout();
}

/**
 * Moves to a step (or finishes when past the end).
 * @param {number} i target step index
 */
function goTo(i) {
  if (i < 0) i = 0;
  if (i >= S.steps.length) { finishSession(); return; }
  S.i = i;
  S.stepMs = 0;
  renderStep();
}

/** Pauses / resumes clocks and the figure. */
function togglePause() {
  S.paused = !S.paused;
  S.lastTick = performance.now();
  if (S.fig) S.paused ? S.fig.pause() : S.fig.play();
  const b = $('#pauseBtn');
  b.innerHTML = S.paused ? ICON.play : ICON.pause;
  b.setAttribute('aria-label', S.paused ? 'Resume' : 'Pause');
  updateReadout();
}

/** Stops timers, figure and wake lock. */
function stopSession() {
  if (!S) return;
  clearInterval(S.timer);
  if (S.fig) S.fig.destroy();
  keepAwake(false);
}

/** Exit button: confirm, then back home without saving. */
function exitSession() {
  if (S.total > 5000 && !confirm('End this session? Progress won\'t be kept.')) return;
  stopSession();
  S = null;
  location.hash = '#/';
}

/** Last step done: store block times and show the summary. */
function finishSession() {
  stopSession();
  const prev = store.get('last.' + S.minutes, null);
  S.result = { total: S.total, blocks: S.blockMs.slice(), date: Date.now(), prev };
  store.set('last.' + S.minutes, { total: S.total, blocks: S.blockMs, date: Date.now() });
  location.hash = '#/done';
}

/** Summary: planned vs actual vs last time, per block. */
function renderSummary() {
  if (!S || !S.result) { location.hash = '#/'; return; }
  const { result, plan, planned } = S;
  const diff = (a, b) => {
    if (b == null) return '<span class="muted">—</span>';
    const d = Math.round((a - b) / 1000);
    return `${fmt(b)} <span class="delta ${d <= 0 ? 'good' : ''}">${d <= 0 ? '−' : '+'}${fmt(Math.abs(d) * 1000)}</span>`;
  };
  page('home', `
    <header class="page-head">
      <h1>Done. Nice one.</h1>
      <p class="lead">${S.minutes}-minute session in <strong>${fmt(result.total)}</strong>. Grab some water and back to work.</p>
    </header>
    <table class="summary">
      <thead><tr><th>Block</th><th>Planned</th><th>Today</th><th>Last time</th></tr></thead>
      <tbody>
        ${plan.blocks.map((b, i) => `<tr>
          <td>${tag(b.cat)} ${b.name}</td>
          <td class="num muted">~${fmt(planned.blocks[i] * 1000)}</td>
          <td class="num">${fmt(result.blocks[i])}</td>
          <td class="num">${diff(result.blocks[i], result.prev && result.prev.blocks[i])}</td>
        </tr>`).join('')}
        <tr class="total"><td>Total</td><td class="num muted">~${fmt(planned.total * 1000)}</td><td class="num">${fmt(result.total)}</td><td class="num">${diff(result.total, result.prev && result.prev.total)}</td></tr>
      </tbody>
    </table>
    <p class="hint">Only the last session per duration is kept, in this browser, to compare against.</p>
    <div class="toolbar"><a class="btn primary" href="#/">Back to start</a></div>
  `);
  S = null;
}

/* ============================== routing & keys ============================== */

/** Renders the view for the current hash. */
function route() {
  clearLive();
  const h = location.hash.replace(/^#/, '') || '/';
  if (h !== '/session' && S && !S.result) { stopSession(); S = null; }
  if (h === '/exercises') renderLibrary();
  else if (h === '/session') renderSession();
  else if (h === '/done') renderSummary();
  else renderHome();
  window.scrollTo(0, 0);
}

document.addEventListener('keydown', e => {
  if (!S || location.hash !== '#/session' || e.target.closest('input, textarea')) return;
  if (e.code === 'Space') { e.preventDefault(); togglePause(); }
  else if (e.key === 'ArrowRight') goTo(S.i + 1);
  else if (e.key === 'ArrowLeft') goTo(S.i - 1);
  else if (e.key === 'Escape') exitSession();
});

window.addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => { if (S && document.visibilityState === 'visible' && !S.result) keepAwake(true); });
route();
