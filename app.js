// Loads data/conferences.yml and renders cards sorted by next deadline.
const $ = (s) => document.querySelector(s);
const state = { items: [], cat: localStorage.getItem('cat') || 'All', past: true, q: '' };

// ---- time helpers -------------------------------------------------------
function tzOffsetHours(tz) {               // AoE = UTC-12; "UTC+5:30" supported
  if (!tz || /^aoe$/i.test(tz)) return -12;
  const m = /^UTC\s*([+-])?\s*(\d{1,2})(?::(\d{2}))?$/i.exec(tz.trim());
  if (!m) return 0;
  const sign = m[1] === '-' ? -1 : 1;
  return sign * (+m[2] + (m[3] ? +m[3] / 60 : 0));
}
function toInstant(str, tz) {              // 'YYYY-MM-DD HH:MM:SS' in tz -> epoch ms, or null
  const m = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d))?)?$/.exec(String(str || '').trim());
  if (!m) return null;
  const [, y, mo, d, h = 23, mi = 59, s = 59] = m;
  return Date.UTC(+y, +mo - 1, +d, +h, +mi, +s) - tzOffsetHours(tz) * 3600e3;
}
const fmtLocal = (t) => new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
function fmtOrig(str, tz) {
  const m = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d:\d\d))?/.exec(String(str));
  if (!m) return String(str);
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.toLocaleDateString(undefined, { dateStyle: 'medium', timeZone: 'UTC' }) + (m[4] ? ' ' + m[4] : '') + ' ' + (tz || 'AoE');
}
function countdown(t) {
  let s = Math.floor((t - Date.now()) / 1000);
  if (s <= 0) return { text: 'passed', cls: 'na' };
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  const text = d > 0 ? `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m` : `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return { text, cls: d < 7 ? 'hot' : d < 30 ? 'warn' : 'ok' };
}

// ---- data model ---------------------------------------------------------
function analyse(item) {
  const editions = (item.confs || []).map((c) => ({
    ...c,
    rows: (c.timeline || []).map((t) => ({
      ...t,
      at: toInstant(t.deadline, c.timezone),
      abs: t.abstract_deadline ? toInstant(t.abstract_deadline, c.timezone) : null,
    })),
  })).sort((a, b) => a.year - b.year);
  const now = Date.now();
  const future = editions.flatMap((e) => e.rows.filter((r) => r.at && r.at > now).map((r) => ({ e, r })));
  let ed, status, next = Infinity;
  if (future.length) {
    future.sort((a, b) => a.r.at - b.r.at);
    ed = future[0].e; status = 'upcoming'; next = future[0].r.at;
  } else {
    const tbd = [...editions].reverse().find((e) => e.rows.some((r) => !r.at));
    if (tbd) { ed = tbd; status = 'tbd'; }
    else { ed = editions[editions.length - 1]; status = 'passed'; }
  }
  const prev = editions.filter((e) => e !== ed && e.year < (ed?.year ?? 0)).pop();
  return { ...item, ed, status, next, prev };
}

// ---- rendering ----------------------------------------------------------
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function rowHtml(r, tz) {
  const tbd = !r.at;
  const done = r.at && r.at < Date.now();
  const label = r.comment ? esc(r.comment) : 'Paper deadline';
  const abs = r.abs ? `Abstract: ${fmtOrig(r.abstract_deadline, tz)} · ` : '';
  const extras = ['rebuttal_deadline', 'decision_deadline']
    .filter((k) => r[k]).map((k) => `${k.split('_')[0]}: ${fmtOrig(r[k], tz)}`).join(' · ');
  const sub = tbd ? 'Date not announced yet'
    : `${abs}<b>${fmtOrig(r.deadline, tz)}</b> <span title="your local time">(${fmtLocal(r.at)})</span>${extras ? '<br>' + extras : ''}`;
  const cd = tbd ? '<span class="cd na">TBD</span>' : `<span class="cd ${countdown(r.at).cls}" data-ts="${r.at}">${countdown(r.at).text}</span>`;
  const ics = tbd || done ? '' : `<button class="ics" data-ics="${r.at}" title="Add to calendar">📅</button>`;
  return `<div class="row ${done ? 'done' : ''}"><div><div class="label">${label}</div><div class="sub">${sub}</div></div><div class="right">${cd}${ics}</div></div>`;
}

function cardHtml(it) {
  const e = it.ed;
  if (!e) return '';
  const badges = [it.category && `<span class="badge">${esc(it.category)}</span>`,
    ...Object.entries(it.rank || {}).filter(([, v]) => v && v !== 'N').map(([k, v]) => `<span class="badge">${k.toUpperCase()} ${esc(v)}</span>`)].filter(Boolean).join('');
  const name = e.link ? `<a href="${esc(e.link)}" target="_blank" rel="noopener">${esc(it.title)} ${e.year}</a>` : `${esc(it.title)} ${e.year}`;
  let hint = '';
  if (it.status === 'tbd' && it.prev) {
    const last = it.prev.rows.filter((r) => r.at).pop();
    if (last) hint = `<div class="sub" style="padding-top:6px">Last edition (${it.prev.year}): ${fmtOrig(last.deadline, it.prev.timezone)}</div>`;
  }
  return `<article class="card ${it.status}">
    <div class="top">
      <div><div class="name">${name}</div><div class="desc">${esc(it.description)}</div><div class="badges">${badges}</div></div>
      <div class="meta">${esc(e.date || 'TBD')}<br>${esc(e.place || '')}</div>
    </div>
    <div class="rows">${e.rows.map((r) => rowHtml(r, e.timezone)).join('')}</div>${hint}
  </article>`;
}

function render() {
  const q = state.q.trim().toLowerCase();
  const shown = state.items.filter((it) =>
    (state.cat === 'All' || it.category === state.cat) &&
    (!q || (it.title + ' ' + it.description).toLowerCase().includes(q)) &&
    (state.past || it.status !== 'passed'));
  const groups = [['upcoming', 'Upcoming deadlines'], ['tbd', 'Waiting for the call for papers'], ['passed', 'Passed']];
  let html = '';
  for (const [st, title] of groups) {
    const g = shown.filter((i) => i.status === st).sort((a, b) => a.next - b.next || a.title.localeCompare(b.title));
    if (g.length) html += `<h2 class="group">${title}</h2>` + g.map(cardHtml).join('');
  }
  $('#list').innerHTML = html;
  $('#empty').hidden = shown.length > 0;
}

function renderChips() {
  const cats = ['All', ...new Set(state.items.map((i) => i.category).filter(Boolean))];
  $('#cats').innerHTML = cats.map((c) => `<button class="chip ${c === state.cat ? 'on' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
}

function tick() {
  document.querySelectorAll('.cd[data-ts]').forEach((el) => {
    const c = countdown(+el.dataset.ts);
    el.textContent = c.text; el.className = 'cd ' + c.cls;
  });
  $('#clock').textContent = 'Your time zone: ' + Intl.DateTimeFormat().resolvedOptions().timeZone;
}

// ---- calendar export ----------------------------------------------------
function downloadIcs(ts, title) {
  const f = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//deadlines//EN', 'BEGIN:VEVENT',
    `UID:${ts}-${Math.random().toString(36).slice(2)}@deadlines`, `DTSTAMP:${f(Date.now())}`,
    `DTSTART:${f(+ts)}`, `DTEND:${f(+ts + 3600e3)}`, `SUMMARY:${title} deadline`,
    'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:Deadline tomorrow', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = title.replace(/\W+/g, '_') + '.ics'; a.click();
}

// ---- init ---------------------------------------------------------------
async function init() {
  const saved = localStorage.getItem('theme');
  if (saved) document.documentElement.dataset.theme = saved;
  $('#theme').onclick = () => {
    const dark = getComputedStyle(document.body).backgroundColor === 'rgb(15, 20, 27)';
    const t = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; localStorage.setItem('theme', t);
  };
  try {
    const res = await fetch('data/conferences.yml', { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    state.items = (jsyaml.load(await res.text(), { schema: jsyaml.JSON_SCHEMA }) || []).map(analyse);
  } catch (err) {
    $('#list').innerHTML = `<p class="muted">Could not load data/conferences.yml (${esc(err.message)}). If you opened index.html directly from disk, run <code>python3 -m http.server</code> and open http://localhost:8000.</p>`;
    return;
  }
  if (!state.items.some((i) => i.category === state.cat)) state.cat = 'All';
  renderChips(); render(); tick();
  $('#q').oninput = (e) => { state.q = e.target.value; render(); };
  $('#past').onchange = (e) => { state.past = e.target.checked; render(); };
  $('#cats').onclick = (e) => {
    const c = e.target.dataset.c; if (!c) return;
    state.cat = c; localStorage.setItem('cat', c); renderChips(); render();
  };
  $('#list').onclick = (e) => {
    const b = e.target.closest('[data-ics]'); if (!b) return;
    downloadIcs(b.dataset.ics, b.closest('.card').querySelector('.name').textContent.trim());
  };
  setInterval(tick, 1000);
}
init();
