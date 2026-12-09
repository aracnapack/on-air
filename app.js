// On Air: three views (Explore, Trends, Overton) over data/*.json.
// Data format: see DATA_FORMAT.md. No libraries, no build step.

const S = { turns: [], topics: [], dims: [], positions: [], shown: 50 };
const F = { q: '', topic: new Set(), subtopic: new Set(), party: new Set(), format: new Set(), year: new Set(), conf: 0.25, interviewers: false, lang: 'de' };
const PINS = [];
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uniq = arr => [...new Set(arr)].filter(x => x != null).sort();
const topicLabel = id => (S.topics.find(t => t.id === id) || {}).label_en || id;
const SUB = {};
const subLabel = id => SUB[id] || id;
const textOf = t => (F.lang === 'en' && t.text_en) ? t.text_en : t.text;
const mmss = s => { if (s == null) return ''; const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
// Party colours: the only colour on the site, and it always means a party.
const PARTY = { CDU: '#2B2F33', CSU: '#0A7BC2', SPD: '#D7192C', 'Grüne': '#3E8E2F', FDP: '#E5C300', AfD: '#00A0E1', Linke: '#B1286A', BSW: '#6B2A55' };
const pc = p => PARTY[p] || '#A9B0B8';
const hasTags = () => S.turns.some(t => t.topics.length);

async function load() {
  const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
  // turns are split in two files (GitHub's web upload limit); add more parts here if needed
  const [t1, t2, vocab, positions] = await Promise.all([get('data/turns-1.json'), get('data/turns-2.json'), get('data/topics.json'), get('data/positions.json')]);
  const turns = t1.concat(t2);
  S.turns = turns; S.topics = vocab.topics; S.dims = vocab.dimensions; S.positions = positions;
  S.topics.forEach(t => (t.subtopics || []).forEach(x => SUB[x.id] = x.label_en));
  S.idx = new Map(S.turns.map((t, i) => [t.turn_id, i]));
  initExplore(); initTrends(); initOverton(); initHome();
  window.addEventListener('hashchange', route); route();
}

function route() {
  const v = (location.hash || '#home').slice(1);
  document.querySelectorAll('.view').forEach(el => el.classList.toggle('active', el.id === 'view-' + v));
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('active', a.dataset.view === v));
  $('tray').classList.toggle('off-view', v !== 'explore');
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
  if (!hasTags()) $('f-topic').insertAdjacentHTML('beforebegin', '<p class="note">Topic tags are still being added, so topic counts are empty for now.</p>');
  if (S.turns.some(t => t.text_en)) {
    $('lang-wrap').hidden = false;
    $('lang').addEventListener('change', e => { F.lang = e.target.value; renderList(); renderCompare(); });
  }
  $('tray-open').addEventListener('click', () => { $('compare').hidden = false; renderCompare(); });
  $('tray-clear').addEventListener('click', () => { PINS.length = 0; renderList(); renderTray(); });
  $('compare-close').addEventListener('click', () => { $('compare').hidden = true; });
  $('compare-grid').addEventListener('click', e => { const b = e.target.closest('[data-unpin]'); if (!b) return; PINS.splice(PINS.indexOf(b.dataset.unpin), 1); renderList(); renderTray(); if (PINS.length < 2) $('compare').hidden = true; else renderCompare(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('compare').hidden = true; });
  const maxP = Math.max(...uniq(pol.map(t => t.party)).map(p => n('party', p)));
  $('f-party').innerHTML = uniq(pol.map(t => t.party)).sort((x, y) => n('party', y) - n('party', x)).map(p =>
    `<label class="check party-row" style="--pc:${pc(p)}"><input type="checkbox" data-set="party" value="${esc(p)}"${F.party.has(p) ? ' checked' : ''}><span class="sw"></span><span class="pn">${esc(p)}</span><span class="bar"><i style="width:${(n('party', p) / maxP * 100).toFixed(1)}%"></i></span><span class="n">${n('party', p)}</span></label>`).join('');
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

function questionBefore(t) {
  const i = S.idx.get(t.turn_id), q = i > 0 ? S.turns[i - 1] : null;
  return q && q.video_id === t.video_id && q.role !== 'politician' ? q : null;
}
function turnHTML(t, { compare = true } = {}) {
  const q = t.role === 'politician' ? questionBefore(t) : null;
  const pinned = PINS.includes(t.turn_id);
  return `<article class="turn${t.role !== 'politician' ? ' is-int' : ''}" style="--pc:${pc(t.party)}">
    <header class="turn-head">
      <span class="who"><span class="name">${esc(t.speaker)}</span>${t.party ? `<span class="pty">${esc(t.party)}</span>` : ''}</span>
      <span class="src">${esc(t.format)}, ${t.year}</span>
      <span class="tc" title="Time in the interview">${t.start_seconds != null ? mmss(t.start_seconds) : ''}</span>
    </header>
    ${q ? `<details class="ctx"><summary>Show the question</summary><p>${esc(textOf(q))}</p></details>` : ''}
    <p class="said">${esc(textOf(t))}</p>
    <footer class="turn-foot"><span class="chips">${chipsOf(t)}</span>${watchOf(t)}${compare && t.role === 'politician' ? `<button class="pin${pinned ? ' on' : ''}" data-pin="${esc(t.turn_id)}" aria-pressed="${pinned}">${pinned ? 'Added to comparison' : 'Compare'}</button>` : ''}</footer>
  </article>`;
}
function renderList() {
  const hits = S.turns.filter(matches).sort((a, b) => b.year - a.year || a.turn_id.localeCompare(b.turn_id));
  $('count').textContent = `${hits.length.toLocaleString('en')} ${hits.length === 1 ? 'answer' : 'answers'}${F.interviewers ? ' and questions' : ''}`;
  $('list').innerHTML = hits.slice(0, S.shown).map(t => turnHTML(t)).join('') ||
    `<div class="empty"><p>Nothing matches these filters.</p><button class="link" onclick="document.getElementById('reset').click()">Clear all filters</button></div>`;
  $('more').style.display = hits.length > S.shown ? 'block' : 'none';
}

function chipsOf(t) {
  return t.topics.map(x => `<span class="chip${x.confidence < F.conf ? ' low' : ''}" data-topic="${x.topic}">${esc(topicLabel(x.topic))}${x.subtopic ? ' › ' + esc(subLabel(x.subtopic)) : ''} <span class="c">${Math.round(x.confidence * 100)}%</span></span>`).join('');
}
function watchOf(t) {
  if (!t.video_url) return '';
  const sep = t.video_url.includes('?') ? '&' : '?';
  const url = /youtu/.test(t.video_url) ? `${t.video_url}${sep}t=${t.start_seconds || 0}s` : `${t.video_url}#t=${t.start_seconds || 0}`;
  return `<a class="watch" target="_blank" rel="noopener" href="${esc(url)}">Watch this moment</a>`;
}
function renderTray() {
  $('tray').hidden = PINS.length === 0;
  $('tray-n').textContent = PINS.length < 2 ? 'Pick one more answer to compare' : `${PINS.length} answers selected${PINS.length >= 4 ? ' (the maximum)' : ''}`;
  $('tray-open').disabled = PINS.length < 2;
}
function renderCompare() {
  if ($('compare').hidden) return;
  const ts = PINS.map(id => S.turns.find(t => t.turn_id === id)).filter(Boolean);
  $('compare-grid').style.gridTemplateColumns = `repeat(${Math.max(ts.length, 1)}, minmax(0, 1fr))`;
  $('compare-grid').innerHTML = ts.map(t => `<div class="col" style="--pc:${pc(t.party)}"><div class="col-band">${esc(t.party || '')}</div>${turnHTML(t, { compare: false })}<button class="link" data-unpin="${esc(t.turn_id)}">Remove</button></div>`).join('');
}

function heroQuote() {
  const pool = S.turns.filter(t => t.role === 'politician' && t.n_words >= 25 && t.n_words <= 55 && t.text_en && t.start_seconds != null);
  const t = pool[Math.floor(Math.random() * pool.length)]; if (!t) return;
  document.querySelector('.hero-quote').style.setProperty('--pc', pc(t.party));
  $('hero-quote').innerHTML = `<blockquote>${esc(t.text_en)}</blockquote>
    <p class="hq-de" lang="de">${esc(t.text)}</p>
    <p class="hq-who"><span class="name">${esc(t.speaker)}</span> <span class="pty">${esc(t.party || '')}</span><br><span class="src">${esc(t.format)}, ${t.year}, at ${mmss(t.start_seconds)}</span></p>`;
}
function clearFilters() {
  ['topic', 'subtopic', 'party', 'format', 'year'].forEach(k => F[k].clear());
  F.q = ''; $('q').value = ''; F.interviewers = false; $('f-int').checked = false;
  document.querySelectorAll('.facets input[type=checkbox]').forEach(c => c.checked = false);
  window.scrollTo(0, 0);
}
function initHome() {
  heroQuote(); $('hero-next').addEventListener('click', heroQuote);
  $('home-topics').innerHTML = S.topics.map(t => `<button class="tbtn" data-home-topic="${t.id}">${esc(t.label_en)}</button>`).join('');
  $('home-topics').addEventListener('click', e => {
    const b = e.target.closest('[data-home-topic]'); if (!b) return;
    clearFilters(); F.topic.add(b.dataset.homeTopic);
    document.querySelectorAll('[data-set=topic]').forEach(c => c.checked = F.topic.has(c.value));
    const g = document.querySelector(`[data-set=topic][value="${b.dataset.homeTopic}"]`)?.closest('.tgroup');
    if (g) { g.querySelector('.subs').hidden = false; const tg = g.querySelector('[data-tog]'); if (tg) tg.textContent = '▾'; }
    S.shown = 50; renderList(); location.hash = '#explore';
  });
  $('home-search').addEventListener('submit', e => {
    e.preventDefault(); clearFilters(); F.q = $('home-q').value.trim().toLowerCase(); $('q').value = $('home-q').value;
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
      if (x.confidence < F.conf) continue;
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

function drawParty() {
  const ys = years(), fmt = $('t-format').value;
  const parties = Object.keys(PARTY).filter(p => S.turns.some(t => t.party === p));
  const W = 760, L = 48, R = 20, T = 16, rowH = 34, H = T + rowH * ys.length + 30;
  const X = v => L + v * (W - L - R);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Share of politicians' speaking time by party, per year">`;
  [0, .25, .5, .75, 1].forEach(v => svg += `<line x1="${X(v)}" x2="${X(v)}" y1="${T - 4}" y2="${H - 26}" stroke="#E3E7EC"/><text x="${X(v)}" y="${H - 10}" text-anchor="middle" font-size="12" fill="#6A727C">${v * 100}%</text>`);
  ys.forEach((y, i) => {
    const rows = S.turns.filter(t => t.role === 'politician' && PARTY[t.party] && t.year === y && (!fmt || t.format === fmt));
    const tot = rows.reduce((s, t) => s + t.n_words, 0); let x0 = 0;
    const cy = T + i * rowH;
    svg += `<text x="${L - 10}" y="${cy + 18}" text-anchor="end" font-size="13" fill="#20242A">${y}</text>`;
    parties.forEach(p => {
      const w = rows.filter(t => t.party === p).reduce((s, t) => s + t.n_words, 0) / (tot || 1);
      if (w > 0) svg += `<rect x="${X(x0) + .5}" y="${cy + 4}" width="${Math.max(X(x0 + w) - X(x0) - 1, 0)}" height="20" fill="${pc(p)}"><title>${p}, ${y}: ${Math.round(w * 100)}% of politicians' words</title></rect>` + (w > .07 ? `<text x="${(X(x0) + X(x0 + w)) / 2}" y="${cy + 18}" text-anchor="middle" font-size="11.5" fill="${['FDP', 'AfD'].includes(p) ? '#20242A' : '#fff'}">${p}</text>` : '');
      x0 += w;
    });
  });
  $('party-chart').innerHTML = svg + '</svg>';
}
function drawTrends() {
  drawParty();
  if (!hasTags()) { $('trends-chart').innerHTML = '<div class="empty"><p>Topic trends appear here once the classifier\'s topic tags are added.</p></div>'; return; }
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
    const on = t.id === hi, col = on ? '#20242A' : '#C3C9D0';
    const pts = ys.map(y => `${X(y)},${Y(share[`${t.id}|${y}`])}`).join(' ');
    svg += `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="${on ? 3 : 1.5}"/>`;
    ys.forEach(y => svg += `<circle cx="${X(y)}" cy="${Y(share[`${t.id}|${y}`])}" r="${on ? 4 : 2.5}" fill="${col}"><title>${esc(t.label_en)}, ${y}: ${Math.round(share[`${t.id}|${y}`] * 100)}%</title></circle>`);
    labels.push({ y: Y(share[`${t.id}|${ys.at(-1)}`]), text: t.label_en, on });
  }
  labels.sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++) if (labels[i].y - labels.at(i - 1).y < 15) labels[i].y = labels.at(i - 1).y + 15;
  labels.forEach(l => svg += `<text x="${W - R + 10}" y="${l.y + 4}" font-size="12.5" font-weight="${l.on ? 700 : 400}" fill="${l.on ? '#20242A' : '#6A727C'}">${esc(l.text)}</text>`);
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
  if (!hasTags()) { $('overton-chart').innerHTML = '<div class="empty"><p>The Overton view needs to know which answers are about which topic. It fills in once the classifier\'s topic tags are added.</p></div>'; return; }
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
      svg += `<rect x="${X(lo) - 6}" y="${cy - 22}" width="${X(hi) - X(lo) + 12}" height="44" rx="22" fill="#E9EDF2"/>`;
      const mid = inside.reduce((s, d) => s + d.s * d.w, 0) / inside.reduce((s, d) => s + d.w, 0);
      svg += `<line x1="${X(mid)}" x2="${X(mid)}" y1="${cy - 26}" y2="${cy + 26}" stroke="#20242A" stroke-width="2.5"><title>Airtime-weighted middle: ${mid.toFixed(1)}</title></line>`;
    }
    pts.sort((a, b) => b.w - a.w).forEach((d, k) => {
      const r = 4 + Math.sqrt(d.share) * 16;
      svg += `<circle cx="${X(d.s)}" cy="${cy}" r="${r.toFixed(1)}" fill="${pc(d.p)}" fill-opacity="${d.share >= 0.05 ? 0.9 : 0.3}" stroke="#fff"><title>${esc(d.p)}: position ${d.s}, ${Math.round(d.share * 100)}% of airtime</title></circle>`;
      svg += `<text x="${X(d.s)}" y="${cy + (k % 2 ? r + 13 : -r - 5)}" text-anchor="middle" font-size="11" fill="#6b6b6b">${esc(d.p)}</text>`;
    });
  });
  $('overton-chart').innerHTML = svg + '</svg>';
}

load().catch(err => {
  document.querySelector('main').innerHTML = `<div class="empty">Couldn't load the data (${esc(err.message)}). If you opened index.html by double-clicking, run <code>python3 -m http.server</code> in this folder and open http://localhost:8000 instead.</div>`;
});
