/* Crown Cuts: scroll-driven visit, services, studio reel and booking. */
(() => {
const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rupee = n => '₹' + n.toLocaleString('en-IN');
const asset = n => `assets/${n}.webp`;

/* ---------- the film: Kling clips cut into frames ----------
   w = share of the scroll, fx = where to aim on a phone crop (0 left, 1 right),
   sh = push the picture right on wide screens so the caption has room. */
const SEG = [
  { k: 'door',   n: 84, w: 1.5, fx: .50, sh: 0 },
  { k: 'sit',    n: 84, w: 1.6, fx: .46, fx2: .6, sh: 0 },
  { k: 'choose', n: 72, w: 1.2, fx: .6, sh: 0 },
  { k: 'cut',    n: 60, w: 1.1, fx: .44, sh: .16 },
  { k: 'spray',  n: 36, w: .75, fx: .44, sh: .16 },
  { k: 'reveal', n: 44, w: .9,  fx: .52, sh: .12 }
];
const HOLD_IN = .35, HOLD_OUT = .45, XFADE = .12;
const TOTAL = HOLD_IN + SEG.reduce((a, s) => a + s.w, 0) + HOLD_OUT;
const pad = n => String(n).padStart(3, '0');

const story = document.querySelector('.story');
const intro = $('intro'), caps = [...document.querySelectorAll('.cap')];
const rail = $('rail'), railLi = [...rail.querySelectorAll('li')];
const canvas = $('film'), ctx = canvas.getContext('2d');
const nav = $('nav');

if (reduced) {
  // Still pictures, one per moment, with the same words.
  story.hidden = true;
  const ss = $('stillStory');
  ss.hidden = false;
  const last = { door: 83, sit: 83, choose: 71, cut: 59, spray: 35, reveal: 43 };
  ss.innerHTML = `<div class="intro-still"><p class="kicker">Men's barber studio</p><h1>Crown <span class="gold">Cuts</span></h1><p class="lede">Sharp cuts, clean fades and proper beard work.</p></div>` +
    SEG.map((s, i) => `<figure><img src="media/${s.k}/1280/${pad(last[s.k])}.webp" alt="" loading="lazy"><figcaption>${caps[i].innerHTML}</figcaption></figure>`).join('');
  ss.dataset.s = 'story';
} else {
  story.style.setProperty('--len', (1 + TOTAL * 1.3).toFixed(2));
}

/* frame loading */
const frames = SEG.map(s => new Array(s.n).fill(null));
const size = 1280;
let loadedCount = 0;
const totalFrames = SEG.reduce((a, s) => a + s.n, 0);
const loadbar = $('loadbar');
function startLoading() {
  // One sharp set of frames for every screen (1280 px wide).
  // Door first in order, then every other frame of the rest, then the gaps.
  const queue = [];
  SEG.forEach((s, si) => { for (let i = 0; i < s.n; i += si ? 2 : 1) queue.push([si, i]); });
  SEG.forEach((s, si) => { if (si) for (let i = 1; i < s.n; i += 2) queue.push([si, i]); });
  let next = 0;
  const pump = () => {
    if (next >= queue.length) return;
    const [si, i] = queue[next++];
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { frames[si][i] = img; loadedCount++; dirty = true; tick(); pump(); };
    img.onerror = () => { loadedCount++; tick(); pump(); };
    img.src = `media/${SEG[si].k}/${size}/${pad(i)}.webp`;
  };
  const tick = () => {
    loadbar.style.setProperty('--l', (loadedCount / totalFrames).toFixed(3));
    if (loadedCount >= totalFrames) loadbar.classList.add('done');
  };
  for (let c = 0; c < 6; c++) pump();
}
function nearest(si, i) {
  const f = frames[si];
  for (let d = 0; d < f.length; d++) {
    if (f[i - d]) return f[i - d];
    if (f[i + d]) return f[i + d];
  }
  return null;
}

/* where the scroll is */
function storyProgress() {
  const r = story.getBoundingClientRect();
  const dist = r.height - innerHeight;
  return dist > 0 ? clamp(-r.top / dist) : 0;
}
function locate(p) {
  let u = p * TOTAL;
  if (u < HOLD_IN) return { si: 0, t: 0, hold: u / HOLD_IN };
  u -= HOLD_IN;
  for (let si = 0; si < SEG.length; si++) {
    if (u < SEG[si].w) return { si, t: u / SEG[si].w, hold: 1 };
    u -= SEG[si].w;
  }
  return { si: SEG.length - 1, t: 1, hold: 1, end: true };
}

/* drawing */
let W = 0, H = 0, dpr = 1, portrait = false, split = .58;
let mx = 0, my = 0, tmx = 0, tmy = 0, dirty = true, lastKey = '';
function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  portrait = W / H < .8;
  split = portrait ? clamp(1 - 270 / H, .55, .72) : 1;
  document.querySelector('.stage').style.setProperty('--split', (split * 100).toFixed(1) + '%');
  dirty = true;
}
function drawImg(img, seg, t, alpha) {
  if (!img) return;
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const boxH = H * split;
  const zoom = 1.035 + .045 * ease(t);           // slow dolly-in through each shot
  let s = Math.max(W / iw, boxH / ih) * zoom;
  const dw = iw * s, dh = ih * s;
  let x, y;
  if (portrait) {
    const fx = seg.fx2 == null ? seg.fx : seg.fx + (seg.fx2 - seg.fx) * ease(t);
    x = clamp(W / 2 - dw * fx, W - dw, 0);
    y = (boxH - dh) / 2;
  } else {
    x = (W - dw) / 2 + seg.sh * W;
    y = (H - dh) / 2;
  }
  x += mx * 14; y += my * 9;                      // the camera follows the pointer a little
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, x * dpr, y * dpr, dw * dpr, dh * dpr);
  // feather the left edge when the picture is pushed right
  if (!portrait && x > 0) {
    const g = ctx.createLinearGradient(x * dpr, 0, (x + W * .14) * dpr, 0);
    g.addColorStop(0, 'rgba(13,12,11,1)'); g.addColorStop(1, 'rgba(13,12,11,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, (x + W * .14) * dpr, H * dpr);
    ctx.fillStyle = '#0d0c0b'; ctx.fillRect(0, 0, Math.ceil(x * dpr) + 1, H * dpr);
  }
  ctx.globalAlpha = 1;
}
function frameAt(si, t) {
  const n = SEG[si].n;
  return nearest(si, Math.round(clamp(t) * (n - 1)));
}
function render(p) {
  const L = locate(p);
  // pointer easing
  mx += (tmx - mx) * .08; my += (tmy - my) * .08;
  const key = `${p.toFixed(4)}|${mx.toFixed(3)}|${my.toFixed(3)}`;
  if (!dirty && key === lastKey) return L;
  lastKey = key; dirty = false;
  ctx.fillStyle = '#0d0c0b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawImg(frameAt(L.si, L.t), SEG[L.si], L.t, 1);
  // cross-dissolve from the previous shot at the start of each shot
  if (L.si > 0 && L.t < XFADE) {
    const a = 1 - ease(L.t / XFADE);
    drawImg(frameAt(L.si - 1, 1), SEG[L.si - 1], 1, a);
  }
  return L;
}

/* words on top of the film */
let lastCap = -2;
function overlay(L) {
  // title: holds, then rushes toward you as the doors open
  const k = L.si === 0 ? clamp((L.hold < 1 ? L.hold * .6 : .6 + L.t * 2)) : 1;
  intro.style.opacity = (1 - clamp((k - .35) / .55)).toFixed(3);
  intro.style.transform = `translateZ(0) scale(${(1 + ease(clamp((k - .2) / .8)) * .35).toFixed(4)})`;
  intro.style.filter = k > .4 ? `blur(${((k - .4) * 10).toFixed(1)}px)` : '';
  intro.style.visibility = k >= 1 ? 'hidden' : 'visible';

  let c = L.si;
  if (L.si === 0 && L.t < .35) c = -1;
    if (c !== lastCap) {
    caps.forEach((el, i) => el.classList.toggle('on', i === c));
    lastCap = c;
  }
  rail.classList.toggle('off', L.si === 0);
  railLi.forEach((li, i) => {
    const si = i + 1;
    const f = L.si > si ? 1 : L.si === si ? L.t : 0;
    li.style.setProperty('--f', f.toFixed(3));
    li.classList.toggle('on', L.si === si);
  });
}

/* smooth scroll and the loop */
let lenis = null;
if (!reduced && window.Lenis) {
  lenis = new window.Lenis({ lerp: .1, smoothWheel: true, wheelMultiplier: 1, touchMultiplier: 1.2 });
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href').slice(1);
  const el = id === 'top' ? null : document.getElementById(id);
  if (id !== 'top' && !el) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(el || 0, { duration: 1.6 });
  else (el ? el.scrollIntoView() : scrollTo(0, 0));
  if (el) history.replaceState(null, '', '#' + id);
  else history.replaceState(null, '', location.pathname);
});

function loop(time) {
  if (lenis) lenis.raf(time);
  if (!reduced) {
    const p = storyProgress();
    const L = render(p);
    overlay(L);
  }
  const storyEnd = reduced ? 10 : story.offsetTop + story.offsetHeight - innerHeight - 20;
  nav.classList.toggle('solid', scrollY > storyEnd);
  requestAnimationFrame(loop);
}
if (!reduced) {
  resize();
  addEventListener('resize', resize);
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    tmx = e.clientX / innerWidth - .5; tmy = e.clientY / innerHeight - .5;
  });
  startLoading();
}
requestAnimationFrame(loop);

/* ---------- content ---------- */
const SVC = [
  { t: 'Haircuts', img: 'barber-scissors', items: [['Classic haircut', '30 min', 299], ['Skin fade', '45 min', 449], ['Kids’ cut', '25 min', 199], ['Head shave', '20 min', 249]] },
  { t: 'Beard and shave', img: 'trimmer', items: [['Beard trim and shape', '20 min', 199], ['Hot towel shave', '30 min', 299], ['Cut and beard combo', '50 min', 599], ['Moustache styling', '15 min', 99]] },
  { t: 'Hair care', img: 'shampoo-chair', items: [['Hair wash and style', '20 min', 149], ['Hair spa', '40 min', 699], ['Anti-dandruff treatment', '45 min', 899], ['Head massage', '20 min', 249]] },
  { t: 'Colour and grooming', img: 'products', items: [['Hair colour', '60 min', 999], ['Beard colour', '30 min', 399], ['Charcoal face cleanup', '30 min', 249], ['Groom package', '120 min', 2499]] }
];
function flatSvc() { return SVC.flatMap(g => g.items.map(i => ({ name: i[0], dur: i[1], price: i[2] }))); }
const STYLES = [
  { k: 'skin-fade', n: 'Skin fade', tag: 'Most booked', svc: 'Skin fade', t: 'Faded right down to the skin at the sides with a short, textured top. Sharp and easy to look after.' },
  { k: 'textured-crop', n: 'Textured crop', tag: 'Easy to style', svc: 'Classic haircut', t: 'A short, choppy top with a soft fringe. Two minutes with a little clay and you are done.' },
  { k: 'pompadour', n: 'Pompadour', tag: 'Statement', svc: 'Classic haircut', t: 'Height and volume swept up and back, with tight sides. Best with medium to thick hair.' },
  { k: 'side-part', n: 'Side part', tag: 'Classic', svc: 'Classic haircut', t: 'A clean parting and a low taper. Smart for the office, a wedding or every day.' },
  { k: 'buzz-cut', n: 'Buzz cut', tag: 'Low upkeep', svc: 'Head shave', t: 'Clippers all over for a clean, even length. Pairs well with a strong beard.' },
  { k: 'curly-top', n: 'Curly top', tag: 'Natural texture', svc: 'Skin fade', t: 'Your curls kept long on top with a mid fade, shaped so they sit right as they grow.' }
];
const KIT = [
  ['chair', 'Barber chairs', 'Hydraulic, reclining and adjustable for every cut.'],
  ['station', 'Styling station', 'A lit mirror and product wall at every chair.'],
  ['pole', 'The pole', 'Spinning out front whenever the doors are open.'],
  ['trimmer', 'Cordless trimmers', 'For fades, line-ups and beard detail.'],
  ['dryer', 'Pro dryer', 'Fast, quiet airflow for a clean finish.'],
  ['products-plant', 'Grooming range', 'Shampoo, wax and beard oil from the house range.'],
  ['cape-gold', 'Fresh capes', 'A clean cape for every client.'],
  ['trolley', 'Tool trolley', 'Sanitised tools laid out before you sit.']
];
$('svcList').innerHTML = SVC.map(g => `<div class="tilt"><article class="card"><div class="pic"><img src="${asset(g.img)}" alt="" loading="lazy"></div><h3>${g.t}</h3><ul>${g.items.map(i => `<li><span>${i[0]}<small>${i[1]}</small></span><em>${rupee(i[2])}</em></li>`).join('')}</ul></article></div>`).join('');
$('reel').innerHTML = KIT.map(k => `<div class="item"><div class="ph"><img src="${asset(k[0])}" alt="" loading="lazy"></div><h3>${k[1]}</h3><p>${k[2]}</p></div>`).join('');

const reel = $('reel');
const move = d => { const w = reel.querySelector('.item').getBoundingClientRect().width + 16; reel.scrollBy({ left: d * w, behavior: reduced ? 'auto' : 'smooth' }); };
$('prev').onclick = () => move(-1); $('next').onclick = () => move(1);
reel.onkeydown = e => { if (e.key === 'ArrowRight') { e.preventDefault(); move(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); } };

if (!reduced) document.querySelectorAll('.card').forEach(c => {
  c.onpointermove = e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; c.style.transform = `rotateX(${-y * 10}deg) rotateY(${x * 12}deg)`; };
  c.onpointerleave = () => { c.style.transform = ''; };
});

/* ---------- style picker ---------- */
const grid = $('styleGrid'), pvImg = $('pvImg'), pv = document.querySelector('.pv');
let styleIdx = 0;
grid.innerHTML = STYLES.map((x, i) => `<button type="button" role="radio" aria-checked="${!i}" data-i="${i}"${i ? ' tabindex="-1"' : ''}><img src="assets/styles/${x.k}.webp" alt="" loading="lazy" width="320" height="320"><span>${x.n}</span></button>`).join('');
function showStyle(i, focus) {
  styleIdx = i;
  const x = STYLES[i];
  [...grid.children].forEach((b, j) => { b.setAttribute('aria-checked', j === i); b.tabIndex = j === i ? 0 : -1; });
  if (focus) grid.children[i].focus();
  const swap = () => { pvImg.src = `assets/styles/${x.k}.webp`; pvImg.alt = `Client with a ${x.n.toLowerCase()}`; pvImg.classList.remove('swap'); };
  if (reduced) swap(); else { pvImg.classList.add('swap'); setTimeout(swap, 220); }
  $('pvTag').textContent = x.tag;
  $('pvName').textContent = x.n;
  $('pvText').textContent = x.t;
  const sv = flatSvc().find(f => f.name === x.svc);
  $('pvTime').textContent = sv.dur;
  $('pvPrice').textContent = rupee(sv.price);
}
grid.onclick = e => { const b = e.target.closest('button'); if (b) showStyle(+b.dataset.i); };
grid.onkeydown = e => {
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!d) return; e.preventDefault(); showStyle((styleIdx + d + STYLES.length) % STYLES.length, true);
};
if (!reduced) {
  pv.onpointermove = e => { const r = pv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; pv.style.transform = `rotateX(${-y * 8}deg) rotateY(${x * 10}deg)`; };
  pv.onpointerleave = () => { pv.style.transform = ''; };
}
$('pvBook').addEventListener('click', () => {
  const x = STYLES[styleIdx];
  st.style = x.n; st.svc = flat.findIndex(f => f.name === x.svc); st.time = null;
  $('fSvc').value = st.svc; $('done').classList.remove('show'); draw();
});

/* ---------- booking ---------- */
const flat = flatSvc();
const BARBERS = ['Any barber', 'Arjun', 'Vikram', 'Sameer'];
const TIMES = ['10:00', '10:45', '11:30', '12:15', '13:00', '14:30', '15:15', '16:00', '17:30', '18:15', '19:00', '20:00'];
const st = { svc: 1, bar: 0, day: 0, time: null, style: null };
$('fSvc').innerHTML = flat.map((s, i) => `<option value="${i}">${s.name} · ${s.dur} · ${rupee(s.price)}</option>`).join('');
$('fSvc').value = st.svc;
const now = new Date();
const days = [...Array(7)].map((_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
const taken = (d, t, b) => b > 0 && ((d * 5 + t * 3 + b * 7) % 4) === 0;
const past = (d, t) => { if (d) return false; const [h, m] = TIMES[t].split(':').map(Number); return h * 60 + m <= now.getHours() * 60 + now.getMinutes(); };
if (TIMES.every((_, i) => past(0, i))) st.day = 1;
const longDay = d => d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
const chip = (on, html, i, dis) => `<button type="button" data-i="${i}" aria-pressed="${on}"${dis ? ' disabled' : ''}>${html}</button>`;
function draw() {
  $('fBar').innerHTML = BARBERS.map((b, i) => chip(st.bar === i, b, i)).join('');
  $('fDay').innerHTML = days.map((d, i) => chip(st.day === i, `${i ? d.toLocaleDateString('en-IN', { weekday: 'short' }) : 'Today'}<small>${d.getDate()}</small>`, i)).join('');
  $('fTime').innerHTML = TIMES.map((t, i) => chip(st.time === i, t, i, taken(st.day, i, st.bar) || past(st.day, i))).join('');
  const s = flat[st.svc], who = (st.style ? ` (${st.style})` : '') + (st.bar ? ` with ${BARBERS[st.bar]}` : '');
  $('sumTxt').textContent = st.time === null ? `${s.name}${who} · choose a time` : `${s.name}${who} · ${longDay(days[st.day])}, ${TIMES[st.time]}`;
  $('sumPrice').textContent = rupee(s.price);
}
const pick = (el, key) => el.onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; st[key] = +b.dataset.i; if (key !== 'time') st.time = null; $('done').classList.remove('show'); draw(); };
pick($('fBar'), 'bar'); pick($('fDay'), 'day'); pick($('fTime'), 'time');
$('fSvc').onchange = () => { st.svc = +$('fSvc').value; st.style = null; draw(); };
$('form').onsubmit = e => {
  e.preventDefault(); const d = $('done'); d.classList.add('show');
  d.textContent = st.time === null ? 'Pick a time slot first.' : `Chair held: ${flat[st.svc].name}${st.style ? ' (' + st.style + ')' : ''}${st.bar ? ' with ' + BARBERS[st.bar] : ''}, ${longDay(days[st.day])} at ${TIMES[st.time]}. This is a demo, so no booking was sent.`;
};
draw();
showStyle(0);

/* nav highlight */
const navA = [...document.querySelectorAll('.links a')];
const secObs = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) navA.forEach(a => a.classList.toggle('on', a.dataset.s === e.target.dataset.s));
}), { rootMargin: '-45% 0px -50% 0px' });
document.querySelectorAll('main > section:not([hidden])').forEach(s => secObs.observe(s));
})();
