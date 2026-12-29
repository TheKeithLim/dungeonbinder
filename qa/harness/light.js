// Bright, Dim and Dark look different, light never makes the floor brighter than Bright, and who sees what is what it was:
// against the build before (LIGHT_OLD, default old14-app.html). LIGHT_APP picks the build under test.
const L = require('./lib.js');
const HOST = 'http://127.0.0.1:8765/', APP = process.env.LIGHT_APP || 'app.html', OLD = process.env.LIGHT_OLD || 'old14-app.html';
const chk = (id, what, ok, got) => L.check(id, 'Light', what, ok, '', typeof got === 'string' ? got : JSON.stringify(got));
const wait = (p, ms) => p.waitForTimeout(ms);
async function page(cx, app, hash = '') {
  const p = await cx.newPage(); p.__errs = []; p.on('pageerror', e => p.__errs.push(e.message)); await p.goto(HOST + app + hash); await p.waitForFunction(() => window.__T); await wait(p, 600);
  await p.evaluate(() => {
    const T = window.__T, S = T.State;
    // A stone floor of the DM's own; a hero in the middle, a wall to the right
    window.__room = async (o = {}) => {
      const c = document.createElement('canvas'); c.width = 1400; c.height = 980; const g = c.getContext('2d'); for (let y = 0; y < 14; y++) for (let x = 0; x < 20; x++) { g.fillStyle = (x + y) % 2 ? '#8a7360' : '#82705e'; g.fillRect(x * 70, y * 70, 70, 70); }
      for (const [x, y, f] of [[420, 350, '#1c1815'], [560, 350, '#dccfbd']]) { g.fillStyle = f; g.fillRect(x, y, 70, 70); }   // a dark and a light patch
      const img = new Image(); img.src = c.toDataURL(); await img.decode(); S.map.image = img; S.map.dataUrl = img.src; S.map.isSample = false; S.map.isVideo = false; S.map.width = 1400; S.map.height = 980; S.map.name = 'Own Floor'; S.map.grayCanvas = T.MapManager.buildGrayscaleBuffer(img);
      S.grid.visible = false; S.obstacles = []; S.lights = []; S.groundEffects = []; S.mapProps = []; S.tokens = []; S.lighting.enabled = true; S.lighting.ambientTint = null;
      T.ObstacleManager.create({ type: 'wall', x1: 1050, y1: 0, x2: 1050, y2: 980 }); T.FogEngine.initForMap(1400, 980);
      const t = T.TokenManager.createToken({ type: 'player', name: 'ZZ Lux', x: 525, y: 525 }); T.SelectionManager.clear('tokens'); window.__hero = t.id;
    };
    window.__set = ({ mode, dv, torch, pov, blue, all, reveal, dark, exempt }) => {
      const t = S.tokens[0]; S.viewMode = pov || 'dm'; S.lighting.globalMode = mode; t.visionEnabled = true; t.darkvisionFt = dv ? 60 : 0; t.brightLightFt = torch ? 20 : 0; t.dimLightFt = torch ? 40 : 0; S.lights = [];
      if (blue) T.LightManager.createLight ? T.LightManager.createLight({ x: 525, y: 525, brightFt: 20, dimFt: 40, color: '#3b82f6' }) : S.lights.push({ id: 'b', name: 'b', preset: 'torch', x: 525, y: 525, brightFt: 20, dimFt: 40, color: '#3b82f6', enabled: true });
      if (all) for (const color of ['#ff0000', '#00ff00', '#0000ff', '#ff00ff', '#3b82f6']) S.lights.push({ id: 'l' + color, name: 'l', preset: 'torch', x: 525, y: 525, brightFt: 20, dimFt: 40, color, enabled: true });
      S.groundEffects = dark ? [{ id: 'd', type: 'darkness', shape: 'circle', x: 700, y: 525, radiusFt: 10, opacity: 0.92, seed: 5, label: '', hidden: false, exemptTokenIds: exempt ? [t.id] : [] }] : [];
      const F = T.FogEngine; for (const c of [F.exploredCanvas, F.dmRevealCanvas, F.dmHideCanvas]) F.clearCanvas(c); F._lastExploredVisKey = null; if (reveal) { const g = F.dmRevealCanvas._ctx; g.fillStyle = '#fff'; g.fillRect(1100 * F.scale, 100 * F.scale, 250 * F.scale, 300 * F.scale); }
      S.camera.zoom = 0.6; S.camera.x = S.camera.y = 0; F.markDirty(true); F.recompute(); T.Renderer.draw();
    };
    window.__spot = (x, y) => { const v = document.getElementById('vtt-canvas'), k = v.width / T.Viewport.width, s = T.Coords.worldToScreen(x, y), d = v.getContext('2d').getImageData(Math.round(s.x * k) - 4, Math.round(s.y * k) - 4, 8, 8).data; const m = [0, 1, 2].map(j => { let n = 0; for (let i = j; i < d.length; i += 4) n += d[i]; return n / 64; }); const l = 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; return { rgb: m.map(Math.round), l: Math.round(l * 10) / 10, sat: Math.round((Math.max(...m) - Math.min(...m)) / (Math.max(...m) || 1) * 1000) / 1000 }; };
    window.__see = () => { const F = T.FogEngine, out = []; for (let y = 10; y < 980; y += 20) for (let x = 10; x < 1400; x += 20) out.push(F.getVisibilityAt(x, y)[0] + F.getVisibilityAt(x, y).length); return out.join(''); };
  });
  await p.evaluate(() => window.__room()); return p;
}
(async () => {
  const b = await L.chromium.launch(); L.setPass('light');
  const opts = { plainStart: true, viewport: { width: 1300, height: 800 } };
  const cx = await L.newContext(b, opts), ocx = await L.newContext(b, opts); const n = await page(cx, APP), o = await page(ocx, OLD);
  const at = (p, set, x = 525, y = 420) => p.evaluate(([set, x, y]) => { window.__set(set); return window.__spot(x, y); }, [set, x, y]);
  // No light: three clear steps, for everyone
  for (const pov of ['dm', 'player']) for (const dv of [true, false]) {
    const v = {}; for (const mode of ['bright', 'dim', 'darkness']) v[mode] = await at(n, { mode, dv, pov });
    chk(`LT-1-${pov}-${dv ? 'darkvision' : 'plain'}`, `${pov === 'dm' ? 'The DM' : 'A Player'}, ${dv ? 'with' : 'without'} darkvision, no light: Bright, Dim and Dark are three clear steps`, v.dim.l < v.bright.l * 0.75 && v.darkness.l < v.dim.l * 0.95 && v.dim.l - v.darkness.l >= 3 && (pov === 'dm' ? v.darkness.l > 5 : dv ? v.darkness.l > 15 && v.darkness.sat < 0.25 : v.darkness.l === 0), v);
  }
  // Lit floor: 95 to 100% of its Bright look, no channel above it, on the floor and on a dark and a light patch (half a
  // step of 255 is rounding); by torchlight a little warmer
  const SPOTS = { floor: [525, 455], dark: [455, 385], light: [595, 385] };
  const lit = async (p, set) => { const out = {}; for (const k in SPOTS) { const base = await at(p, { mode: 'bright', dv: set.dv, pov: set.pov }, ...SPOTS[k]), c = await at(p, set, ...SPOTS[k]); out[k] = { base: base.rgb, rgb: c.rgb, share: Math.round(c.l / base.l * 1000) / 1000, ok: c.l >= base.l * 0.95 - 0.5 && c.l <= base.l + 0.5 && c.rgb.every((v, i) => v <= base.rgb[i]), warm: c.rgb[0] / c.rgb[2] > base.rgb[0] / base.rgb[2] }; } return out; };
  for (const pov of ['dm', 'player']) for (const dv of [true, false]) {
    const v = {}; for (const mode of ['dim', 'darkness']) v[mode] = await lit(n, { mode, dv, pov, torch: true });
    chk(`LT-2-${pov}-${dv ? 'darkvision' : 'plain'}`, `${pov === 'dm' ? 'The DM' : 'A Player'}, ${dv ? 'with' : 'without'} darkvision: by torchlight dark and light floor is 95 to 100% of Bright, never above, a little warmer`, ['dim', 'darkness'].every(m => Object.values(v[m]).every(x => x.ok) && v[m].light.warm && v[m].floor.warm), v);
  }
  { const v = {}; for (const pov of ['dm', 'player']) for (const mode of ['dim', 'darkness']) for (const [k, o] of Object.entries({ blue: { blue: true }, both: { blue: true, torch: true }, six: { all: true, torch: true } })) v[`${pov} ${mode} ${k}`] = await lit(n, { mode, dv: true, pov, ...o });
    chk('LT-11', 'The same for a colored light, and where up to six colored lights overlap', Object.values(v).every(x => Object.values(x).every(y => y.ok)), Object.fromEntries(Object.entries(v).filter(([, x]) => !Object.values(x).every(y => y.ok)))); }
  { const v = {}; for (const pov of ['dm', 'player']) { v[pov] = [await at(n, { mode: 'bright', dv: true, pov }), await at(n, { mode: 'darkness', dv: true, pov, blue: true }), await at(n, { mode: 'darkness', dv: true, pov, torch: true })]; }
    chk('LT-3', 'A light with its own color still shows it, and is no brighter than Bright', Object.values(v).every(([a, c, t]) => c.l <= a.l + 0.5 && c.l >= a.l * 0.95 && c.rgb[2] - c.rgb[0] > t.rgb[2] - t.rgb[0] + 5), v); }
  { const v = {}; for (const mode of ['dim', 'darkness']) v[mode] = [await at(n, { mode: 'bright', dv: true, pov: 'player', reveal: true }, 1225, 245), await at(n, { mode, dv: true, pov: 'player', reveal: true }, 1225, 245)];
    chk('LT-4', 'What the DM revealed by hand shows clearly to Players in Dim and Dark', Object.values(v).every(([a, c]) => c.l >= a.l * 0.85 && c.l <= a.l * 1.05), v); }
  // Who sees what: the same answers as the build before, and nothing black shows anything
  const sets = []; for (const mode of ['bright', 'dim', 'darkness']) for (const dv of [true, false]) for (const torch of [true, false]) for (const extra of [{}, { reveal: true, blue: true }, { dark: true }, { dark: true, exempt: true }]) sets.push({ mode, dv, torch, pov: 'player', ...extra });
  const bad = []; for (const set of sets) {
    const grab = (p) => p.evaluate((set) => { window.__set(set); const F = window.__T.FogEngine, c = F.playerCompositeCanvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let bits = ''; for (let i = 0; i < d.length; i += 4 * 37) bits += d[i] + d[i + 1] + d[i + 2] > 0 ? '1' : '0'; return { see: window.__see(), bits, w: c.width }; }, set);
    const [a, z] = await Promise.all([grab(n), grab(o)]); let shows = 0; for (let i = 0; i < a.bits.length; i++) if (a.bits[i] === '1' && z.bits[i] === '0') shows++;
    if (a.see !== z.see || a.w !== z.w || shows) bad.push({ set, same: a.see === z.see, shows });
  }
  chk('LT-5', `Who sees what is unchanged in ${sets.length} cases, and nothing that was black for Players shows anything`, sets.length === 48 && !bad.length, bad.slice(0, 3));
  { const v = []; for (const p of [n, o]) v.push(await at(p, { mode: 'bright', dv: true, pov: 'player' }), await at(p, { mode: 'bright', dv: true, pov: 'dm' })); chk('LT-6', 'Bright itself is what it was', JSON.stringify(v.slice(0, 2)) === JSON.stringify(v.slice(2)), v); }
  { const v = []; for (const [p, mode] of [[n, 'darkness'], [o, 'darkness'], [n, 'bright']]) v.push(await p.evaluate((mode) => { window.__set({ mode, dv: true, pov: 'player', dark: true, exempt: true }); const F = window.__T.FogEngine, d = F.playerCompositeCanvas.getContext('2d').getImageData(Math.round(700 * F.scale), Math.round(525 * F.scale), 1, 1).data; return { l: d[0] + d[1] + d[2] }; }, mode)); chk('LT-7', 'Someone who sees inside Magical Darkness sees it at least as clearly as before, never above Bright', v[0].l >= v[1].l && v[0].l <= v[2].l + 1, v); }
  // Speed: a hero with a torch being moved, and the Players' picture of a moving map
  const time = (p) => p.evaluate(() => { const T = window.__T, S = T.State, F = T.FogEngine; const g = document.getElementById('vtt-canvas').getContext('2d'); const run = (f) => { const r = []; for (let k = 0; k < 6; k++) { const t = performance.now(); for (let i = 0; i < 6; i++) f(i); g.getImageData(0, 0, 1, 1); r.push((performance.now() - t) / 6); } return Math.min(...r); }; window.__set({ mode: 'darkness', dv: true, torch: true, pov: 'dm' }); const drag = run((i) => { S.tokens[0].x = 525 + i * 5; F.markDirty(true); F.recompute(); T.Renderer.draw(); }); window.__set({ mode: 'darkness', dv: true, torch: true, pov: 'player' }); return { drag, frame: run(() => { F.composePlayerFrame(); T.Renderer.draw(); }) }; });
  const ms = []; for (let i = 0; i < 6; i++) ms.push([await time(n), await time(o)]); const best = (j, k) => Math.min(...ms.map(m => m[j][k])); const t = { drag: [best(0, 'drag'), best(1, 'drag')], frame: [best(0, 'frame'), best(1, 'frame')] };
  chk('LT-8', 'Moving a hero with a torch, and a moving map, draw no slower than before (within a tenth, or 2 ms)', Object.values(t).every(([a, z]) => a <= Math.max(z * 1.1, z + 2)), Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.map(x => +x.toFixed(1))])));
  // The TV
  const tv = await page(cx, APP, '#player'); await n.evaluate(() => { window.__set({ mode: 'bright', dv: true, torch: true }); window.__T.SyncManager.broadcastNow({ includeMap: true }); }); await wait(tv, 1500);
  const seen = {}; for (const [k, set] of [['bright', { mode: 'bright', dv: true }], ['dim', { mode: 'dim', dv: true }], ['dark', { mode: 'darkness', dv: true }], ['torch', { mode: 'darkness', dv: true, torch: true }]]) { await n.evaluate((s) => { window.__set(s); window.__T.SyncManager.broadcastNow({ includeMap: true, includeFog: true }); }, set); await wait(tv, 900); seen[k] = await tv.evaluate(() => { window.__T.Viewport.fitToMap(); window.__T.Renderer.draw(); return { ...window.__spot(525, 420), name: window.__T.State.map.name }; }); await L.shot(tv, `lt-tv-${k}`); }
  chk('LT-9', "The TV shows the same steps on the DM's own map", seen.bright.name === 'Own Floor' && seen.dim.l < seen.bright.l * 0.75 && seen.dark.l < seen.dim.l && seen.dark.l > 0 && seen.torch.l <= seen.bright.l + 0.5 && seen.torch.l >= seen.bright.l * 0.95, seen);
  chk('LT-10', 'No page errors', !n.__errs.length && !tv.__errs.length, [...n.__errs, ...tv.__errs].slice(0, 3));
  // Pictures to look at: the Sunken Keep with its door open
  const sc = await L.newContext(b, { plainStart: true, viewport: { width: 1280, height: 720 } }), p = await L.open(sc, '', 'DM');
  for (const pov of ['dm', 'player']) for (const mode of ['bright', 'dim', 'darkness']) for (const torch of [false, true]) { await p.evaluate(([pov, mode, torch]) => { const T = window.__T, S = T.State; T.UI.setViewMode('dm'); if (!S.map.isSample) T.MapManager.loadSampleDungeon(); S.obstacles.find(o => o.type === 'door').open = true; S.lights.forEach(l => { l.enabled = false; }); S.tokens.forEach(t => { if (t.type === 'player') { t.brightLightFt = torch ? 20 : 0; t.dimLightFt = torch ? 40 : 0; } }); S.lighting.globalMode = mode; T.FogEngine.markDirty(true); if (pov === 'player') T.UI.setViewMode('player'); T.FogEngine.recompute(); T.Viewport.fitToMap(); T.Renderer.requestRender(); }, [pov, mode, torch]); await wait(p, 500); await L.shot(p, `lt-${pov}-${mode}-${torch ? 'torch' : 'none'}`); }
  await b.close(); L.save('light');
})().catch(e => { console.error(e); process.exit(1); });
