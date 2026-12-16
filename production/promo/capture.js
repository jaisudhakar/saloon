// usage: node capture.js <desk|mob> <outdir>
// Steps the site with a fixed clock so every frame is exact, scrolls along a scripted path, saves JPEGs.
const { chromium } = require('playwright');
const fs = require('fs');
const kind = process.argv[2], out = process.argv[3];
const FPS = 30, DUR = 24, N = FPS * DUR;
const types = { webp: 'image/webp', mp4: 'video/mp4', jpg: 'image/jpeg', css: 'text/css', js: 'text/javascript', png: 'image/png', html: 'text/html' };
const VT = `(() => {
  let vt = 0; const q = [];
  const pn = performance.now.bind(performance), d0 = Date.now();
  performance.now = () => vt; Date.now = () => d0 + vt;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  window.__step = dt => {
    vt += dt;
    const cbs = q.splice(0); cbs.forEach(cb => { try { cb(vt); } catch (e) { console.error(e.message); } });
    document.getAnimations().forEach(a => { try { if (a.playState !== 'finished') { a.pause(); a.currentTime = (a.currentTime || 0) + dt; } } catch (e) {} });
  };
})();`;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const sm = t => t * t * (3 - 2 * t);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const [w, h, dpr] = kind === 'desk' ? [1440, 810, 1] : [390, 844, 2];
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: kind === 'mob', hasTouch: kind === 'mob' });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.route('http://site.test/**', r => {
    const f = '/home/user/saloon/' + new URL(r.request().url()).pathname.slice(1);
    if (f.endsWith('lenis.min.js')) return r.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
    fs.existsSync(f) ? r.fulfill({ path: f, contentType: types[f.split('.').pop()] || 'text/html' }) : r.fulfill({ status: 404, body: '' });
  });
  await p.goto('http://site.test/index.html');
  await p.waitForFunction(() => document.getElementById('loadbar').classList.contains('done'), null, { timeout: 90000 });
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(VT);
  // kick: the page's loop is already queued on the real rAF; it will re-queue on ours after its next run
  await p.waitForTimeout(300);
  const geo = await p.evaluate(() => {
    const s = document.querySelector('.story');
    const top = id => document.getElementById(id).getBoundingClientRect().top + scrollY - 70;
    return { len: s.offsetHeight - innerHeight, styles: top('styles'), services: top('services') };
  });
  // scroll path (seconds)
  const yAt = t => {
    if (t < 1.0) return 0;
    if (t < 15.0) { const u = (t - 1.0) / 14; return geo.len * (.7 * u + .3 * ease(u)); }
    if (t < 15.6) return geo.len;
    if (t < 17.4) return geo.len + (geo.styles - geo.len) * ease((t - 15.6) / 1.8);
    if (t < 19.4) return geo.styles;
    if (t < 21.0) return geo.styles + (geo.services - geo.styles) * ease((t - 19.4) / 1.6);
    return geo.services;
  };
  for (let i = 0; i < 4; i++) await p.evaluate(() => window.__step(16));
  for (let f = 0; f < N; f++) {
    const t = f / FPS;
    await p.evaluate(y => { window.scrollTo(0, y); window.__step(1000 / 30); }, Math.round(yAt(t)));
    await p.screenshot({ path: `${out}/${String(f).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
    if (f % 90 === 0) console.log(kind, f);
  }
  console.log(kind, 'done', JSON.stringify(geo));
  await b.close();
})();
