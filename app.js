// On Air: three views (Explore, Trends, Overton) over data/*.json.
// Data format: see DATA_FORMAT.md. No libraries, no build step.

const S = { turns: [], topics: [], dims: [], positions: [], shown: 50 };
const F = { q: '', topic: new Set(), subtopic: new Set(), party: new Set(), format: new Set(), year: new Set(), conf: 0.5, interviewers: false, lang: 'de' };
const PINS = [];
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uniq = arr => [...new Set(arr)].filter(x => x != null).sort();
const topicLabel = id => (S.topics.find(t => t.id === id) || {}).label_en || id;
const SUB = {};
const subLabel = id => SUB[id] || id;
const textOf = t => (F.lang === 'en' && t.text_en) ? t.text_en : t.text;
const mmss = s => s == null ? '' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

async function load() {
  const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
  // turns are split in two files (GitHub's web upload limit); add more parts here if needed
  const [t1, t2, vocab, positions] = await Promise.all([get('data/turns-1.json'), get('data/turns-2.json'), get('data/topics.json'), get('data/positions.json')]);
  const turns = t1.concat(t2);
  S.turns = turns; S.topics = vocab.topics; S.dims = vocab.dimensions; S.positions = positions;
  S.topics.forEach(t => (t.subtopics || []).forEach(x => SUB[x.id] = x.label_en));
  initExplore(); initTrends(); initOverton(); initHome();
  window.addEventListener('hashchange', route); route();
}

function route() {
  const v = (location.hash || '#home').slice(1);
  document.querySelectorAll('.view').forEach(el => el.classList.toggle('active', el.id === 'view-' + v));
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('active', a.dataset.view === v));
  if (v === 'trends') drawTrends();
  if (v === 'overton') drawOverton();
}

/* ---------------- EXPLORE ---------------- */
function checkbox(set, value, label, count, cls = '') {
  return `<label class="check ${cls}"><input type="checkbox" data-set="${set}" value="${esc(value)}"${F[set].has(String(value)) ? ' checked' : ''}> ${esc(label)}<span class="n">${count}</span></label>`;
}

function initExplore() {
  const pol = S.turns.filter(t => t.role === 'politician');
  const n = (key, v) => pol.filter(t => String(t[key]) === String(v)).length;
  $('f-topic').innerHTML = S.topics.map(t => {
    const n = pol.filter(x => x.topics.some(y => y.topic === t.id)).length;
    const subs = (t.subtopics || []).map(st => checkbox('subtopic', st.id, st.label_en, pol.filter(x => x.topics.some(y => y.subtopic === st.id)).length, 'sub')).join('');
    return `<div class="tgroup"><div class="trow">${subs ? `<button class="tog" data-tog aria-label="Show subtopics">▸</button>` : '<span class="tog-sp"></span>'}${checkbox('topic', t.id, t.label_en, n)}</div><div class="subs" hidden>${subs}</div></div>`;
  }).join('');
  $('f-topic').addEventListener('click', e => {
    const b = e.target.closest('[data-tog]'); if (!b) return;
    const box = b.closest('.tgroup').querySelector('.subs'); box.hidden = !box.hidden; b.textContent = box.hidden ? '▸' : '▾';
  });
  if (S.turns.some(t => t.text_en)) {
    $('lang-wrap').hidden = false;
    $('lang').addEventListener('change', e => { F.lang = e.target.value; renderList(); renderCompare(); });
  }
  $('tray-open').addEventListener('click', () => { $('compare').hidden = false; renderCompare(); });
  $('tray-clear').addEventListener('click', () => { PINS.length = 0; renderList(); renderTray(); });
  $('compare-close').addEventListener('click', () => { $('compare').hidden = true; });
  $('f-party').innerHTML = uniq(pol.map(t => t.party)).map(p => checkbox('party', p, p, n('party', p))).join('');
  $('f-format').innerHTML = uniq(S.turns.map(t => t.format)).map(f => checkbox('format', f, f, n('format', f))).join('');
  $('f-year').innerHTML = uniq(S.turns.map(t => t.year)).map(y => checkbox('year', y, y, n('year', y))).join('');

  document.querySelector('.facets').addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.set) { el.checked ? F[el.dataset.set].add(el.value) : F[el.dataset.set].delete(el.value); }
    if (el.id === 'f-int') F.interviewers = el.checked;
    S.shown = 50; renderList();
  });
  $('q').addEventListener('input', e => { F.q = e.target.value.trim().toLowerCase(); S.shown = 50; renderList(); });
  $('conf').addEventListener('input', e => { F.conf = +e.target.value; $('conf-val').textContent = F.conf.toFixed(2); renderList(); });
  $('more').addEventListener('click', () => { S.shown += 50; renderList(); });
  $('reset').addEventListener('click', () => {
    ['topic', 'subtopic', 'party', 'format', 'year'].forEach(k => F[k].clear());
    F.q = ''; $('q').value = ''; F.interviewers = false; $('f-int').checked = false;
    document.querySelectorAll('.facets input[type=checkbox]').forEach(c => c.checked = false);
    renderList();
  });
  $('list').addEventListener('click', e => {
    const pin = e.target.closest('[data-pin]');
    if (pin) {
      const id = pin.dataset.pin, i = PINS.indexOf(id);
      if (i >= 0) PINS.splice(i, 1); else if (PINS.length < 4) PINS.push(id);
      renderList(); renderTray(); return;
    }
    const chip = e.target.closest('.chip'); if (!chip) return;
    F.topic.clear(); F.topic.add(chip.dataset.topic);
    document.querySelectorAll('[data-set=topic]').forEach(c => c.checked = F.topic.has(c.value));
    renderList(); window.scrollTo(0, 0);
  });
  renderList();
}

function matches(t) {
  if (!F.interviewers && t.role !== 'politician') return false;
  const kept = t.topics.filter(x => x.confidence >= F.conf);
  if ((F.topic.size || F.subtopic.size) && !kept.some(x => F.topic.has(x.topic) || F.subtopic.has(x.subtopic))) return false;
  if (F.party.size && !F.party.has(String(t.party))) return false;
  if (F.format.size && !F.format.has(t.format)) return false;
  if (F.year.size && !F.year.has(String(t.year))) return false;
  if (F.q && !(`${t.text} ${t.text_en || ''} ${t.speaker} ${t.party || ''}`).toLowerCase().includes(F.q)) return false;
  return true;
}

function renderList() {
  const hits = S.turns.filter(matches).sort((a, b) => b.year - a.year || a.turn_id.localeCompare(b.turn_id));
  $('count').textContent = `${hits.length} segment${hits.length === 1 ? '' : 's'}`;
  $('list').innerHTML = hits.slice(0, S.shown).map(t => {
    const chips = chipsOf(t);
    const watch = watchOf(t);
    return `<article class="card${t.role !== 'politician' ? ' int' : ''}">
      <div class="meta"><strong>${esc(t.speaker)}</strong>${t.party ? ' · ' + esc(t.party) : ''} · ${esc(t.format)} · ${t.year}${t.role === 'politician' ? `<button class="pin${PINS.includes(t.turn_id) ? ' on' : ''}" data-pin="${esc(t.turn_id)}">${PINS.includes(t.turn_id) ? '✓ Comparing' : '+ Compare'}</button>` : ''}</div>
      <p>${esc(textOf(t))}</p>
      <div class="chips">${chips}${watch}</div></article>`;
  }).join('') || '<div class="empty">No segments match these filters.</div>';
  $('more').style.display = hits.length > S.shown ? 'block' : 'none';
}

function chipsOf(t) {
  return t.topics.map(x => `<span class="chip${x.confidence < F.conf ? ' low' : ''}" data-topic="${x.topic}">${esc(topicLabel(x.topic))}${x.subtopic ? ' › ' + esc(subLabel(x.subtopic)) : ''} <span class="c">${Math.round(x.confidence * 100)}%</span></span>`).join('');
}
function watchOf(t) {
  if (!t.video_url) return `<span class="watch off">${t.start_seconds != null ? 'at ' + mmss(t.start_seconds) : 'no timestamp'}</span>`;
  const sep = t.video_url.includes('?') ? '&' : '?';
  const url = /youtu/.test(t.video_url) ? `${t.video_url}${sep}t=${t.start_seconds || 0}s` : `${t.video_url}#t=${t.start_seconds || 0}`;
  return `<a class="watch" target="_blank" rel="noopener" href="${esc(url)}">Watch from ${mmss(t.start_seconds)} ↗</a>`;
}
function renderTray() {
  $('tray').hidden = PINS.length === 0;
  $('tray-n').textContent = `${PINS.length} selected for comparison${PINS.length >= 4 ? ' (max 4)' : ''}`;
  $('tray-open').disabled = PINS.length < 2;
}
function renderCompare() {
  if ($('compare').hidden) return;
  const ts = PINS.map(id => S.turns.find(t => t.turn_id === id)).filter(Boolean);
  $('compare-grid').style.gridTemplateColumns = `repeat(${Math.max(ts.length, 1)}, minmax(0, 1fr))`;
  $('compare-grid').innerHTML = ts.map(t => `<article class="card">
    <div class="meta"><strong>${esc(t.speaker)}</strong>${t.party ? ' · ' + esc(t.party) : ''}<br>${esc(t.format)} · ${t.year}</div>
    <p>${esc(textOf(t))}</p><div class="chips">${chipsOf(t)}</div><div class="chips" style="margin-top:8px">${watchOf(t)}</div></article>`).join('');
}

function initHome() {
  $('home-topics').innerHTML = S.topics.map(t => `<button class="tbtn" data-home-topic="${t.id}">${esc(t.label_en)}</button>`).join('');
  $('home-topics').addEventListener('click', e => {
    const b = e.target.closest('[data-home-topic]'); if (!b) return;
    F.topic.clear(); F.subtopic.clear(); F.topic.add(b.dataset.homeTopic);
    document.querySelectorAll('[data-set=topic]').forEach(c => c.checked = F.topic.has(c.value));
    const g = document.querySelector(`[data-set=topic][value="${b.dataset.homeTopic}"]`)?.closest('.tgroup');
    if (g) { g.querySelector('.subs').hidden = false; const tg = g.querySelector('[data-tog]'); if (tg) tg.textContent = '▾'; }
    S.shown = 50; renderList(); location.hash = '#explore';
  });
  $('home-search').addEventListener('submit', e => {
    e.preventDefault(); F.q = $('home-q').value.trim().toLowerCase(); $('q').value = $('home-q').value;
    S.shown = 50; renderList(); location.hash = '#explore';
  });
}

/* ---------------- shared ---------------- */
function airtime({ party = '', format = '' } = {}) {
  // words per topic per year (and per party), politicians only, confidence >= 0.5
  const out = {};
  for (const t of S.turns) {
    if (t.role !== 'politician') continue;
    if (party && t.party !== party) continue;
    if (format && t.format !== format) continue;
    for (const x of t.topics) {
      if (x.confidence < 0.5) continue;
      const k = `${x.topic}|${t.year}`;
      out[k] = out[k] || { total: 0, byParty: {} };
      out[k].total += t.n_words;
      out[k].byParty[t.party] = (out[k].byParty[t.party] || 0) + t.n_words;
    }
  }
  return out;
}
const fillSelect = (id, opts, first) => { $(id).innerHTML = (first ? `<option value="">${first}</option>` : '') + opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(''); };
const years = () => uniq(S.turns.map(t => t.year)).map(Number);

/* ---------------- TRENDS ---------------- */
function initTrends() {
  fillSelect('t-topic', S.topics.map(t => [t.id, t.label_en]));
  fillSelect('t-party', uniq(S.turns.map(t => t.party)).map(p => [p, p]), 'All parties');
  fillSelect('t-format', uniq(S.turns.map(t => t.format)).map(f => [f, f]), 'All formats');
  ['t-topic', 't-party', 't-format'].forEach(id => $(id).addEventListener('change', drawTrends));
}

function drawTrends() {
  const A = airtime({ party: $('t-party').value, format: $('t-format').value });
  const ys = years(), hi = $('t-topic').value;
  const share = {};
  for (const y of ys) {
    const tot = S.topics.reduce((s, t) => s + ((A[`${t.id}|${y}`] || {}).total || 0), 0);
    for (const t of S.topics) share[`${t.id}|${y}`] = tot ? ((A[`${t.id}|${y}`] || {}).total || 0) / tot : 0;
  }
  const W = 760, H = 360, L = 48, R = 170, T = 20, B = 36;
  const max = Math.max(0.1, ...Object.values(share));
  const ymax = Math.ceil(max * 10) / 10;
  const X = y => L + (ys.indexOf(y) / (ys.length - 1)) * (W - L - R);
  const Y = v => T + (1 - v / ymax) * (H - T - B);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Topic share of airtime per year">`;
  for (let v = 0; v <= ymax + 1e-9; v += 0.1) svg += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e2e2e2"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="#6b6b6b">${Math.round(v * 100)}%</text>`;
  ys.forEach(y => svg += `<text x="${X(y)}" y="${H - 12}" text-anchor="middle" font-size="12" fill="#6b6b6b">${y}</text>`);
  const order = [...S.topics].sort((a, b) => (a.id === hi) - (b.id === hi)); // highlighted drawn last
  const labels = [];
  for (const t of order) {
    const on = t.id === hi, col = on ? '#1f5fbf' : '#b5b5b5';
    const pts = ys.map(y => `${X(y)},${Y(share[`${t.id}|${y}`])}`).join(' ');
    svg += `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="${on ? 3 : 1.5}"/>`;
    ys.forEach(y => svg += `<circle cx="${X(y)}" cy="${Y(share[`${t.id}|${y}`])}" r="${on ? 4 : 2.5}" fill="${col}"><title>${esc(t.label_en)}, ${y}: ${Math.round(share[`${t.id}|${y}`] * 100)}%</title></circle>`);
    labels.push({ y: Y(share[`${t.id}|${ys.at(-1)}`]), text: t.label_en, on });
  }
  labels.sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++) if (labels[i].y - labels.at(i - 1).y < 15) labels[i].y = labels.at(i - 1).y + 15;
  labels.forEach(l => svg += `<text x="${W - R + 10}" y="${l.y + 4}" font-size="12.5" font-weight="${l.on ? 700 : 400}" fill="${l.on ? '#1f5fbf' : '#6b6b6b'}">${esc(l.text)}</text>`);
  $('trends-chart').innerHTML = svg + '</svg>';
}

/* ---------------- OVERTON ---------------- */
function initOverton() {
  fillSelect('o-topic', S.topics.map(t => [t.id, t.label_en + (t.ches_dimension ? '' : ' (no CHES issue)')]));
  const first = S.topics.find(t => t.ches_dimension); if (first) $('o-topic').value = first.id;
  fillSelect('o-format', uniq(S.turns.map(t => t.format)).map(f => [f, f]), 'All formats');
  ['o-topic', 'o-format'].forEach(id => $(id).addEventListener('change', drawOverton));
}

function positionFor(party, dim, year) {
  // latest CHES wave at or before the interview year (2019 wave for 2020-2023, 2024 wave for 2024)
  const ps = S.positions.filter(p => p.party === party && p.dimension === dim && p.wave <= year).sort((a, b) => b.wave - a.wave);
  return ps.length ? ps[0].score : null;
}

function drawOverton() {
  const topic = S.topics.find(t => t.id === $('o-topic').value);
  const dim = S.dims.find(d => d.id === topic.ches_dimension);
  if (!dim) { $('overton-chart').innerHTML = `<div class="empty">${esc(topic.label_en)} has no matching CHES issue, so there are no party positions to place.</div>`; return; }
  const A = airtime({ format: $('o-format').value });
  const ys = years();
  const W = 760, L = 70, R = 30, T = 56, rowH = 74, H = T + rowH * ys.length + 20;
  const X = s => L + (s / 10) * (W - L - R);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Overton window for ${esc(topic.label_en)}">`;
  svg += `<text x="${L}" y="20" font-size="13" fill="#6b6b6b">← ${esc(dim.low_label)}</text><text x="${W - R}" y="20" text-anchor="end" font-size="13" fill="#6b6b6b">${esc(dim.high_label)} →</text>`;
  svg += `<text x="${(L + W - R) / 2}" y="20" text-anchor="middle" font-size="12" fill="#6b6b6b">CHES: ${esc(dim.label)} (0–10)</text>`;
  for (let s = 0; s <= 10; s += 2) svg += `<line x1="${X(s)}" x2="${X(s)}" y1="${T - 18}" y2="${H - 20}" stroke="#eeeeee"/><text x="${X(s)}" y="${T - 22}" text-anchor="middle" font-size="11" fill="#9a9a9a">${s}</text>`;
  ys.forEach((y, i) => {
    const cy = T + rowH * i + rowH / 2;
    svg += `<text x="${L - 14}" y="${cy + 4}" text-anchor="end" font-size="13" font-weight="600" fill="#161616">${y}</text>`;
    const cell = A[`${topic.id}|${y}`];
    if (!cell) { svg += `<text x="${L + 8}" y="${cy + 4}" font-size="12" fill="#9a9a9a">No airtime on this topic</text>`; return; }
    const pts = Object.entries(cell.byParty).map(([p, w]) => ({ p, w, share: w / cell.total, s: positionFor(p, dim.id, y) })).filter(d => d.s != null);
    const inside = pts.filter(d => d.share >= 0.05);
    if (inside.length) {
      const lo = Math.min(...inside.map(d => d.s)), hi = Math.max(...inside.map(d => d.s));
      svg += `<rect x="${X(lo) - 6}" y="${cy - 22}" width="${X(hi) - X(lo) + 12}" height="44" rx="22" fill="#e3ecf9"/>`;
      const mid = inside.reduce((s, d) => s + d.s * d.w, 0) / inside.reduce((s, d) => s + d.w, 0);
      svg += `<line x1="${X(mid)}" x2="${X(mid)}" y1="${cy - 26}" y2="${cy + 26}" stroke="#1f5fbf" stroke-width="2.5"><title>Airtime-weighted middle: ${mid.toFixed(1)}</title></line>`;
    }
    pts.sort((a, b) => b.w - a.w).forEach((d, k) => {
      const r = 4 + Math.sqrt(d.share) * 16;
      svg += `<circle cx="${X(d.s)}" cy="${cy}" r="${r.toFixed(1)}" fill="${d.share >= 0.05 ? '#3a3a3a' : '#c8c8c8'}" fill-opacity="0.75" stroke="#fff"><title>${esc(d.p)}: position ${d.s}, ${Math.round(d.share * 100)}% of airtime</title></circle>`;
      svg += `<text x="${X(d.s)}" y="${cy + (k % 2 ? r + 13 : -r - 5)}" text-anchor="middle" font-size="11" fill="#6b6b6b">${esc(d.p)}</text>`;
    });
  });
  $('overton-chart').innerHTML = svg + '</svg>';
}

load().catch(err => {
  document.querySelector('main').innerHTML = `<div class="empty">Couldn't load the data (${esc(err.message)}). If you opened index.html by double-clicking, run <code>python3 -m http.server</code> in this folder and open http://localhost:8000 instead.</div>`;
});
