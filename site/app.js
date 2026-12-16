import { SOURCE, MAX_DEPTH } from './config.js';
import { collectOrnaments, fallbackRoot } from './forks.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const W = 300, H = 400, CX = 150;

// Tree tiers, top to bottom, in viewBox units.
const TIERS = [
  { apex: 38, bottom: 135, hw: 62, color: ['#2f9a5a', '#155c33'] },
  { apex: 85, bottom: 215, hw: 98, color: ['#2a8c51', '#11502c'] },
  { apex: 145, bottom: 310, hw: 132, color: ['#247f49', '#0d4526'] },
];

const RINGS = [
  'radial-gradient(circle at 30% 30%, #ff7a7a, #c0262d 60%, #7a0f15)',
  'radial-gradient(circle at 30% 30%, #ffe08a, #d9a21f 60%, #8a5d07)',
  'radial-gradient(circle at 30% 30%, #9fd2ff, #3a7fd1 60%, #183e78)',
  'radial-gradient(circle at 30% 30%, #e3b2ff, #8d42c9 60%, #4a1a73)',
  'radial-gradient(circle at 30% 30%, #ffffff, #b9c4d6 60%, #6b7891)',
];
const FIRST_RING = 'radial-gradient(circle at 30% 30%, #fff2b8, #f2c14e 50%, #a8730f)';

// Half-width of the tree's silhouette at height y.
function halfWidth(y) {
  let w = 0;
  for (const t of TIERS) {
    if (y >= t.apex && y <= t.bottom) w = Math.max(w, (t.hw * (y - t.apex)) / (t.bottom - t.apex));
  }
  return w;
}

function el(name, attrs = {}, parent) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.appendChild(node);
  return node;
}

function drawTree(svg) {
  const defs = el('defs', {}, svg);
  TIERS.forEach((t, i) => {
    const g = el('linearGradient', { id: `tier${i}`, x1: 0, x2: 1, y1: 0, y2: 0 }, defs);
    el('stop', { offset: '0%', 'stop-color': t.color[0] }, g);
    el('stop', { offset: '100%', 'stop-color': t.color[1] }, g);
  });

  // snow mound + trunk
  el('ellipse', { cx: CX, cy: 352, rx: 150, ry: 20, fill: '#e8eef7', opacity: 0.9 }, svg);
  el('rect', { x: 136, y: 300, width: 28, height: 52, rx: 3, fill: '#6b4226' }, svg);
  el('rect', { x: 150, y: 300, width: 14, height: 52, rx: 3, fill: '#4e2f1a' }, svg);

  // tiers: draw bottom first so upper tiers overlap
  [...TIERS].reverse().forEach((t) => {
    const i = TIERS.indexOf(t);
    const n = Math.max(4, Math.round(t.hw / 22));
    const step = (2 * t.hw) / n;
    let d = `M ${CX} ${t.apex} L ${CX + t.hw} ${t.bottom}`;
    for (let k = 0; k < n; k++) {
      const x0 = CX + t.hw - k * step;
      const x1 = x0 - step;
      d += ` Q ${(x0 + x1) / 2} ${t.bottom + 9} ${x1} ${t.bottom}`;
    }
    el('path', { d: d + ' Z', fill: `url(#tier${i})` }, svg);
  });

  // garlands with twinkling bulbs
  const bulbColors = ['#ffd36b', '#ff7a7a', '#9fd2ff', '#f6f1e7'];
  let b = 0;
  for (const [yl, yr, sag] of [[92, 112, 12], [150, 176, 16], [222, 252, 18], [268, 296, 12]]) {
    const x0 = CX - halfWidth(yl) + 6, x1 = CX + halfWidth(yr) - 6;
    const cy = (yl + yr) / 2 + sag;
    el('path', {
      d: `M ${x0} ${yl} Q ${CX} ${cy} ${x1} ${yr}`,
      fill: 'none', stroke: '#f2c14e', 'stroke-width': 1, opacity: 0.45,
    }, svg);
    const count = Math.round((x1 - x0) / 14);
    for (let k = 1; k < count; k++) {
      const t = k / count;
      const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * CX + t * t * x1;
      const y = (1 - t) ** 2 * yl + 2 * (1 - t) * t * cy + t * t * yr;
      const c = el('circle', { cx: x, cy: y, r: 2.2, fill: bulbColors[b % bulbColors.length], class: 'bulb' }, svg);
      c.style.animationDelay = `${(b * 0.37) % 2.4}s`;
      b++;
    }
  }

  // star
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const r = k % 2 ? 6.5 : 15;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    pts.push(`${CX + r * Math.cos(a)},${36 + r * Math.sin(a)}`);
  }
  el('polygon', { points: pts.join(' '), fill: '#f2c14e', stroke: '#fff2b8', 'stroke-width': 1, class: 'star' }, svg);
}

// Find the largest ornament size whose slot grid fits n ornaments inside the silhouette.
function layout(n) {
  for (let s = 40; s >= 6; s -= 0.5) {
    const slots = [];
    for (let y = 62 + s / 2; y <= 300; y += s * 0.95) {
      const half = halfWidth(y) - s * 0.55;
      if (half < 0) continue;
      const count = Math.floor((2 * half) / s) + 1;
      const span = (count - 1) * s;
      for (let i = 0; i < count; i++) slots.push({ x: CX - span / 2 + i * s, y });
    }
    if (slots.length >= n) return { size: s * 0.82, slots };
  }
  return { size: 5, slots: [] };
}

// The first ornament takes the top slot; the rest spread evenly via a golden-ratio ordering.
function pickSlots(slots, n) {
  const rest = slots.slice(1)
    .map((slot, i) => ({ slot, k: ((i + 1) * 0.6180339887) % 1 }))
    .sort((a, b) => a.k - b.k)
    .slice(0, n - 1)
    .map((o) => o.slot)
    .sort((a, b) => a.y - b.y || a.x - b.x);
  return [slots[0], ...rest];
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function avatarUrl(url, px) {
  try {
    const u = new URL(url);
    u.searchParams.set('s', px);
    return u.toString();
  } catch {
    return url;
  }
}

// ---------- preview window ----------

const PREVIEW_MQ = matchMedia('(hover: hover) and (min-width: 960px)');
const pv = Object.fromEntries(
  ['link', 'url', 'viewport', 'frame', 'unlit', 'avatar', 'loading', 'login', 'note']
    .map((k) => [k, document.getElementById(`preview-${k}`)]),
);
let previewKey = null;
let previewTimer = null;
let ornamentList = [];

function noteFor(o, first) {
  return first ? 'the first ornament ✨' : o.published ? '' : 'site not lit yet';
}

function showPreview(o, first) {
  if (!PREVIEW_MQ.matches || previewKey === o.login) return;
  previewKey = o.login;

  pv.link.href = o.url;
  pv.url.textContent = o.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  pv.login.textContent = `@${o.login}`;
  pv.note.textContent = noteFor(o, first);

  if (o.published) {
    pv.unlit.hidden = true;
    pv.frame.hidden = false;
    pv.loading.hidden = false;
    pv.frame.src = o.url;
  } else {
    // github.com refuses to be framed, so unpublished forks get a card instead.
    pv.frame.hidden = true;
    pv.loading.hidden = true;
    pv.frame.src = 'about:blank';
    pv.avatar.src = avatarUrl(o.avatar, 200);
    pv.unlit.hidden = false;
  }
}

function schedulePreview(o, first) {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(() => showPreview(o, first), 120);
}

pv.frame.addEventListener('load', () => { pv.loading.hidden = true; });

new ResizeObserver(([entry]) => {
  pv.viewport.style.setProperty('--scale', entry.contentRect.width / 1024);
}).observe(pv.viewport);

PREVIEW_MQ.addEventListener('change', () => {
  if (PREVIEW_MQ.matches && !previewKey && ornamentList.length) showPreview(ornamentList[0], true);
});

// ---------- ornaments ----------

let current = '';

function render(ornaments) {
  const key = JSON.stringify(ornaments);
  if (key === current) return;
  current = key;

  const { size, slots } = layout(ornaments.length);
  const picked = pickSlots(slots, ornaments.length);
  const container = document.getElementById('ornaments');
  container.innerHTML = '';

  ornaments.forEach((o, i) => {
    const pos = picked[i];
    if (!pos) return;
    const first = i === 0;
    const a = document.createElement('a');
    a.className = first ? 'ornament first' : 'ornament';
    a.href = o.url;
    a.setAttribute('aria-label', `@${o.login}${first ? ', the first ornament' : ''}`);
    a.style.setProperty('--x', (pos.x / W) * 100);
    a.style.setProperty('--y', (pos.y / H) * 100);
    a.style.setProperty('--size', (size / W) * 100);
    a.style.setProperty('--i', i);
    a.style.setProperty('--delay', `${-((i * 0.73) % 4)}s`);
    a.style.setProperty('--ring', first ? FIRST_RING : RINGS[i % RINGS.length]);

    const note = noteFor(o, first);
    a.addEventListener('mouseenter', () => schedulePreview(o, first));
    a.addEventListener('focus', () => schedulePreview(o, first));
    a.innerHTML = `
      <span class="swing">
        <span class="bauble"><img src="${escapeHtml(avatarUrl(o.avatar, 120))}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>
      </span>
      <span class="label"><strong>@${escapeHtml(o.login)}</strong>${note ? `<small>${note}</small>` : ''}</span>`;
    container.appendChild(a);
  });

  // Until someone hovers, the window shows the first ornament.
  ornamentList = ornaments;
  if (!previewKey && ornaments.length) showPreview(ornaments[0], true);

  const n = ornaments.length;
  document.getElementById('count').textContent = `${n} ornament${n === 1 ? '' : 's'} and counting`;
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res.json();
}

async function load() {
  let cached = null;
  try {
    const res = await fetch('ornaments.json', { cache: 'no-cache' });
    if (res.ok) {
      cached = (await res.json()).ornaments;
      if (cached?.length) render(cached);
    }
  } catch { /* no cache yet */ }

  try {
    render(await collectOrnaments({ ...SOURCE, fetchJson, maxDepth: MAX_DEPTH }));
  } catch (err) {
    // Unauthenticated API calls are rate-limited (60/hour); the cached list covers that.
    console.warn('Live fork lookup failed, using cached ornaments.', err);
    if (!cached?.length) render([fallbackRoot(SOURCE)]);
  }
}

function snow() {
  const canvas = document.getElementById('snow');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = canvas.getContext('2d');
  let flakes = [];
  const resize = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round((innerWidth * innerHeight) / 9000);
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * innerWidth,
      y: Math.random() * innerHeight,
      r: Math.random() * 1.8 + 0.6,
      v: Math.random() * 0.5 + 0.3,
      drift: Math.random() * Math.PI * 2,
    }));
  };
  resize();
  addEventListener('resize', resize);
  const tick = () => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.fillStyle = 'rgba(238, 243, 251, 0.8)';
    for (const f of flakes) {
      f.y += f.v;
      f.drift += 0.01;
      f.x += Math.sin(f.drift) * 0.3;
      if (f.y > innerHeight + 4) { f.y = -4; f.x = Math.random() * innerWidth; }
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(tick);
  };
  tick();
}

const repoUrl = `https://github.com/${SOURCE.owner}/${SOURCE.repo}`;
document.getElementById('fork-link').href = `${repoUrl}/fork`;
document.getElementById('source-link').href = repoUrl;
document.getElementById('source-link').textContent = SOURCE.repo;

drawTree(document.getElementById('tree-art'));
snow();
load();
