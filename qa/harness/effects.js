// The new pictures of ground effects and furniture (December 2026), against the build before them (old14-app.html):
// Magical Darkness hides at least what it hid, old colors get no wash, what's on a table stays as it was.
const L = require('./lib.js');
const HOST = 'http://127.0.0.1:8765/';
const KINDS = ['fire', 'darkness', 'acid', 'ice', 'web', 'cloud', 'grease', 'rune', 'rubble'], THINGS = ['cart', 'horse', 'wagon', 'tree', 'table', 'chair', 'crates', 'boulder'];
const chk = (id, what, ok, got) => L.check(id, 'Effects', what, ok, '', typeof got === 'string' ? got : JSON.stringify(got));
const wait = (p, ms) => p.waitForTimeout(ms);
async function page(b, app, opts = {}) {
  const cx = await L.newContext(b, { plainStart: true, viewport: { width: 900, height: 800 }, ...opts }); const p = await cx.newPage(); p.__errs = []; p.on('pageerror', e => p.__errs.push(e.message));
  await p.goto(HOST + app); await p.waitForFunction(() => window.__T); await wait(p, 600);
  await p.evaluate(async (kinds) => { for (const k of kinds) window.__T.EffectsManager.getEffectImage(k); await new Promise(r => setTimeout(r, 700)); }, KINDS);
  // One effect alone on a flat map of one color; `at` stops the clock
  await p.evaluate(() => {
    const T = window.__T, S = T.State, now = performance.now.bind(performance);
    window.__one = (fx, color, at, pov = 'player') => {
      const c = document.createElement('canvas'); c.width = c.height = 700; const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 700, 700);
      S.viewMode = pov; S.lighting.enabled = false; S.grid.visible = false; S.tokens = []; S.obstacles = []; S.map.image = c; S.map.width = S.map.height = 700; S.groundEffects = [{ id: 'x', shape: 'circle', x: 350, y: 350, radiusFt: 10, opacity: 0.92, seed: 4242, label: '', hidden: false, exemptTokenIds: [], ...fx }];
      S.camera.zoom = 1; S.camera.x = 0; S.camera.y = 0; performance.now = () => at; T.Renderer.draw(); performance.now = now;
      const v = document.getElementById('vtt-canvas'), k = v.width / T.Viewport.width; return v.getContext('2d').getImageData(0, 0, Math.round(700 * k), Math.round(700 * k)).data;
    };
  });
  return p;
}
(async () => {
  const b = await L.chromium.launch(); L.setPass('effects');
  const [n, o] = await Promise.all([page(b, 'app.html'), page(b, 'old14-app.html')]);

  // How much of the map shows through: a white map against a black one. A coarse copy goes between the pages
  const through = (p, fx, at) => p.evaluate(([fx, at]) => { const w = window.__one(fx, '#fff', at), k = window.__one(fx, '#000', at); const out = []; for (let i = 0; i < w.length; i += 4) out.push(w[i] - k[i]); return out; }, [fx, at]);
  const worst = [];
  for (const shape of ['circle', 'square']) for (const radiusFt of [5, 10, 20]) for (const opacity of [0.92, 0.5]) {
    const fx = { type: 'darkness', color: '#7c3aed', shape, radiusFt, opacity }; const a = await through(n, fx, 5000);
    for (const at of [0, 9000, 23000]) { const was = await through(o, fx, at); let more = 0, px = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - was[i]; if (d > 2) px++; if (d > more) more = d; } worst.push({ k: `${shape} ${radiusFt} ${opacity} @${at}`, more, px }); }
  }
  chk('EF-1', 'Magical Darkness for Players: no pixel shows more of the map than it did, round and square, 5, 10 and 20 ft, also a faint one', worst.length === 36 && worst.every(x => x.px === 0), worst.sort((x, y) => y.px - x.px).slice(0, 3));
  const see = await through(n, { type: 'darkness', color: '#3a3a44' }, 0), mid = see[Math.round(350 * 700 + 350)], out = see[60 * 700 + 60];
  chk('EF-2', 'Its middle is black for Players; the edge is not purple any more', mid <= 2 && out > 200 && await n.evaluate(() => { const d = window.__one({ type: 'darkness', color: '#7c3aed' }, '#000', 0); for (let i = 0; i < d.length; i += 4) if (d[i + 2] - d[i + 1] > 14) return false; return true; }), { mid, out });

  const wash = await n.evaluate((kinds) => kinds.map(type => { const p = window.__T.EffectsManager.getPreset(type); const same = (a, b) => a.every((v, i) => v === b[i]); const now = window.__one({ type, color: p.color }, '#776a5e', 3000); return [type, same(now, window.__one({ type, color: p.was }, '#776a5e', 3000)), type === 'darkness' || !same(now, window.__one({ type, color: '#ef4444' }, '#776a5e', 3000))]; }), KINDS);
  chk('EF-3', "Effects saved with the old default color look like new ones; a DM's own color still tints", wash.every(w => w[1] && w[2]), wash);
  const size = await n.evaluate((kinds) => kinds.map(type => { const bare = window.__one({ type, hidden: true }, '#776a5e', 3000), d = window.__one({ type, color: '', radiusFt: 10 }, '#776a5e', 3000), k = Math.sqrt(d.length / 4) / 700; let far = 0; const w = Math.sqrt(d.length / 4); for (let y = 0; y < w; y += 2) for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4; if (Math.abs(d[i] - bare[i]) + Math.abs(d[i + 1] - bare[i + 1]) + Math.abs(d[i + 2] - bare[i + 2]) > 40) far = Math.max(far, Math.hypot(x / k - 350, y / k - 350)); } return [type, Math.round(far)]; }), KINDS);
  const r10 = await n.evaluate(() => 10 * window.__T.State.grid.cellSize / 5);
  chk('EF-4', 'Every kind still ends about at its radius', size.every(([, f]) => f > r10 * 0.75 && f < r10 * 1.2), { r10, size });

  // A table saved by the build before, with one of each
  const save = await o.evaluate(([kinds, things]) => { const T = window.__T, S = T.State; S.viewMode = 'dm'; T.SceneManager; S.groundEffects = []; S.mapProps = []; T.MapManager.loadBlankMap('Old'); kinds.forEach((type, i) => T.EffectsManager.createEffect({ type, x: 100 + i * 120, y: 200, radiusFt: 10, seed: 100 + i })); T.PropManager.getBuiltInPresets().forEach((p, i) => T.PropManager.createProp({ name: p.name, imageUrl: p.url, x: 100 + i * 150, y: 600, widthCells: p.w, heightCells: p.h })); return JSON.parse(JSON.stringify(T.SessionManager.serialize({ includeMap: true, includeFog: true }))); }, [KINDS, THINGS]);
  const back = await n.evaluate(async (d) => { const T = window.__T; T.State.viewMode = 'dm'; await T.SessionManager.importFromObject(JSON.parse(JSON.stringify(d))); const s = JSON.parse(JSON.stringify(T.SessionManager.serialize({ includeMap: true, includeFog: true }))); return { fx: JSON.stringify(s.groundEffects) === JSON.stringify(d.groundEffects), props: JSON.stringify(s.mapProps) === JSON.stringify(d.mapProps), n: [s.groundEffects.length, s.mapProps.length], horse: T.PropManager.getBuiltInPresets().find(p => p.id === 'horse').h, fresh: T.PropManager.getBuiltInPresets().every(p => !d.mapProps.some(q => q.imageUrl === p.url)) }; }, save);
  chk('EF-5', 'A table from the build before, with one of each, opens unchanged: its furniture keeps its old pictures and sizes', back.fx && back.props && back.n.join() === '9,8' && back.horse === 0.86 && back.fresh, back);

  // Twenty effects at once
  const time = (p) => p.evaluate(async (kinds) => { const T = window.__T, S = T.State; S.viewMode = 'dm'; S.groundEffects = []; for (let i = 0; i < 20; i++) T.EffectsManager.createEffect({ type: kinds[i % 9], x: 60 + (i % 5) * 160, y: 60 + Math.floor(i / 5) * 160, radiusFt: 10, seed: i + 1 }); S.camera.zoom = 1; S.camera.x = S.camera.y = 0; const g = document.getElementById('vtt-canvas').getContext('2d'); const run = () => { const t = performance.now(); for (let i = 0; i < 12; i++) { T.Renderer.draw(); g.getImageData(0, 0, 1, 1); } return (performance.now() - t) / 12; }; run(); const r = []; for (let i = 0; i < 5; i++) { r.push(run()); await new Promise(z => setTimeout(z, 20)); } return Math.min(...r); }, KINDS);
  const ms = []; for (let i = 0; i < 6; i++) ms.push([await time(n), await time(o)]); const best = [0, 1].map(j => Math.min(...ms.map(m => m[j])));
  chk('EF-6', 'A picture with twenty effects takes no longer to draw than before', best[0] <= best[1] * 1.1, best.map(x => x.toFixed(1)));
  const q = await page(b, 'app.html', { reducedMotion: 'reduce' }); const still = await q.evaluate(() => { const T = window.__T; const a = window.__one({ type: 'fire', color: '' }, '#776a5e', 1000), z = window.__one({ type: 'fire', color: '' }, '#776a5e', 9000); return [a.every((v, i) => v === z[i]), T.EffectsManager.hasAnimatedEffects()]; });
  chk('EF-7', 'With less motion asked for, effects stand still', still[0] && !still[1], still);

  // Pictures to look at, on the Sunken Keep
  for (const pov of ['dm', 'player']) {
    const cx = await L.newContext(b, { plainStart: true, viewport: { width: 1600, height: 900 } }); const p = await L.open(cx, '', 'DM');
    for (const shape of ['circle', 'square']) {
      await p.evaluate(async ([kinds, shape, pov]) => { const T = window.__T, S = T.State; T.UI.setViewMode('dm'); T.MapManager.loadSampleDungeon(); await new Promise(r => setTimeout(r, 400)); S.lighting.enabled = false; S.tokens = []; S.obstacles = []; S.lights = []; S.groundEffects = []; S.mapProps = []; T.UI.setInspectorCollapsed(true); [5, 10, 20].forEach((ft, row) => kinds.forEach((type, i) => { if (row === 2 && i > 3) return; T.EffectsManager.createEffect({ type, shape, x: row === 2 ? 250 + i * 340 : 90 + i * 165, y: [70, 260, 600][row], radiusFt: ft * 0.55, seed: 7 + i + row * 9 }); })); S.selectedEffectId = null; T.UI.go('move'); if (pov === 'player') T.UI.setViewMode('player'); T.Viewport.fitToMap(); T.Renderer.requestRender(); }, [KINDS, shape, pov]); await wait(p, 900); await L.shot(p, `ef-${pov}-${shape}`);
    }
    await p.evaluate(async (pov) => { const T = window.__T, S = T.State; T.UI.setViewMode('dm'); S.groundEffects = []; S.mapProps = []; T.PropManager.getBuiltInPresets().forEach((q, i) => T.PropManager.createProp({ name: q.name, imageUrl: q.url, x: 220 + (i % 4) * 350, y: 240 + Math.floor(i / 4) * 380, widthCells: q.w, heightCells: q.h })); S.selectedPropId = null; T.UI.go('move'); if (pov === 'player') T.UI.setViewMode('player'); T.Viewport.fitToMap(); T.Renderer.requestRender(); }, pov); await wait(p, 900); await L.shot(p, `ef-things-${pov}`); await cx.close();
  }
  chk('EF-8', 'No page errors', !n.__errs.length && !q.__errs.length, [...n.__errs, ...q.__errs].slice(0, 3));
  await b.close(); L.save('effects');
})().catch(e => { console.error(e); process.exit(1); });
