// How doors and windows are drawn (December 2026): speed, size on fine and coarse maps, odd shapes, and that Players can't
// tell a locked one from an unlocked one or see a hidden one. Against the build before the new look (oldp-app.html).
const L = require('./lib.js');
const HOST = 'http://127.0.0.1:8765/';
const chk = (id, what, ok, got) => L.check(id, 'Doors and windows', what, ok, '', typeof got === 'string' ? got : JSON.stringify(got));
const wait = (p, ms) => p.waitForTimeout(ms);
async function page(b, app, opts = {}, hash = '') {
  const cx = await L.newContext(b, { plainStart: true, viewport: { width: 1280, height: 800 }, ...opts }); const p = await cx.newPage(); p.__errs = []; p.on('pageerror', e => p.__errs.push(e.message));
  await p.goto(HOST + app + hash); await p.waitForFunction(() => window.__T); await wait(p, 600);
  await p.evaluate(() => {
    const T = window.__T, S = T.State, R = T.Renderer, c = document.getElementById('vtt-canvas'), g = c.getContext('2d');
    // A flat map of one color with only these on it
    window.__map = (list, { cell = 100, zoom = 1, x = 0, y = 0, pov = 'dm', color = '#776a5e', layer = 'tokens' } = {}) => {
      const m = document.createElement('canvas'); m.width = m.height = 1200; const q = m.getContext('2d'); q.fillStyle = color; q.fillRect(0, 0, 1200, 1200);
      S.map.image = m; S.map.width = S.map.height = 1200; S.grid.cellSize = cell; S.grid.visible = false; S.lighting.enabled = false; S.tokens = []; S.viewMode = pov; S.activeLayer = layer; S.activeTool = 'select'; S.selectedObstacleId = null; T.SelectionManager.clear('walls');
      S.obstacles = list.map(o => ({ ...T.ObstacleManager.make(o), seen: true })); S.camera.zoom = zoom; S.camera.x = x; S.camera.y = y;
    };
    window.__px = () => g.getImageData(0, 0, c.width, c.height).data;
    window.__settle = (n = 30) => { for (let i = 0; i < n; i++) { R.draw(); if (!R.portalStale) break; } R.draw(); };
    window.__shot = () => { window.__settle(); return window.__px().slice(); };
    window.__diff = (a, b, tol = 0) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > tol || Math.abs(a[i + 1] - b[i + 1]) > tol || Math.abs(a[i + 2] - b[i + 2]) > tol) n++; return n; };
    window.__many = (n) => { const c = n > 20 ? 14 : 5, l = n > 20 ? 80 : 130, out = []; for (let i = 0; i < n; i++) { const x = 60 + (i % c) * (n > 20 ? 85 : 230), y = 60 + Math.floor(i / c) * (n > 20 ? 90 : 230), k = i % 6, a = i % 3 ? 0 : Math.PI / 2; out.push({ type: k < 3 ? 'door' : 'window', opaque: k === 4, open: k === 2 || k === 5, locked: k === 1, x1: x, y1: y, x2: x + l * Math.cos(a), y2: y + l * Math.sin(a) }); } return out; };
  });
  return p;
}
const KINDS = [{ type: 'door' }, { type: 'window' }, { type: 'window', opaque: true }, { type: 'door', open: true }, { type: 'window', open: true }, { type: 'window', opaque: true, open: true }];
const at = (k, x, y, l, deg, more = {}) => { const a = deg * Math.PI / 180; return { ...k, x1: x, y1: y, x2: x + l * Math.cos(a), y2: y + l * Math.sin(a), ...more }; };

(async () => {
  const b = await L.chromium.launch(); L.setPass('portals');
  const n = await page(b, 'app.html'), o = await page(b, 'oldp-app.html');

  // ---- 1. speed and the kept pictures ----
  // The doors and windows alone, on an empty screen
  const time = (p, count, how) => p.evaluate(async ([count, how]) => {
    const T = window.__T, S = T.State, R = T.Renderer, g = document.getElementById('vtt-canvas').getContext('2d'), mid = (v) => v.sort((x, y) => x - y)[v.length >> 1]; window.__map(window.__many(count)); R.draw(); R.draw(); const list = S.obstacles;
    const one = () => { g.getImageData(0, 0, 1, 1); g.save(); g.setTransform(S.camera.zoom, 0, 0, S.camera.zoom, S.camera.x, S.camera.y); const a = performance.now(); R.drawObstacles(false); g.getImageData(0, 0, 1, 1); const z = performance.now() - a; g.restore(); return z; };
    const t = [], e = []; for (let i = 0; i < 25; i++) { await new Promise(r => setTimeout(r, 3)); if (how === 'zoom') S.camera.zoom = 0.7 + 0.012 * i; if (how === 'pan') S.camera.x = i; t.push(one()); }
    S.obstacles = []; for (let i = 0; i < 15; i++) e.push(one()); S.obstacles = list; return mid(t) - mid(e);
  }, [count, how]);
  const ms = {};
  for (const count of [13, 100]) for (const how of ['still', 'pan', 'zoom']) { const v = [[], []]; for (let i = 0; i < 4; i++) { v[0].push(await time(n, count, how)); v[1].push(await time(o, count, how)); } ms[`${count} ${how}`] = v.map(x => +Math.min(...x).toFixed(2)); }
  chk('PO-1', '13 and 100 of them take no longer to draw than before the new look, still and moving the map; while zooming at most a third longer', Object.entries(ms).every(([k, [a, was]]) => a <= was * (/zoom/.test(k) ? 1.34 : 1) + (/zoom/.test(k) ? 0.7 : 0.1)), ms);

  const kept = await n.evaluate(async (kinds) => {
    const T = window.__T, S = T.State, R = T.Renderer, out = {}; const fresh = () => { for (const id of [...R.portalPics.keys()]) R.dropPortalPic(id); };
    const list = []; kinds.forEach((k, i) => { for (const [j, deg] of [0, 33, 90, 145].entries()) { const a = deg * Math.PI / 180, x = 120 + i * 180, y = 90 + j * 190; list.push({ ...k, x1: x, y1: y, x2: x + 90 * Math.cos(a), y2: y + 90 * Math.sin(a) }); } });
    // Straight onto the map, nothing kept
    const plain = () => { const a = R.layPortalPic, m = R.layPortalMark; R.layPortalPic = () => false; R.layPortalMark = (k, x, y, r, f) => f(x, y); R.draw(); const d = window.__px().slice(); R.layPortalPic = a; R.layPortalMark = m; return d; };
    out.sharp = {}; for (const zoom of [0.31, 0.6, 1, 1.37, 2.6]) { window.__map(list, { zoom, x: 3, y: 5 }); const p = plain(); fresh(); const k = window.__shot(); out.sharp[zoom] = window.__diff(p, k, 40); }
    // Zooming in small steps ends exactly as if it had always been there, and never jumps on the way
    window.__map(list, { zoom: 0.8 }); window.__settle(); let worst = 0;
    for (let z = 0.8; z < 1.5; z *= 1.04) { S.camera.zoom = z; R.draw(); const a = window.__px().slice(); const p = plain(); worst = Math.max(worst, window.__diff(a, p, 110)); }
    out.worst = worst; const e1 = window.__shot(); fresh(); out.after = window.__diff(e1, window.__shot());
    // Every change of the look shows at once
    const base = list[0]; const see = (set, opt, was) => { window.__map([{ ...base, ...was, id: 'same' }], opt); window.__settle(); const a = window.__px().slice(); Object.assign(S.obstacles[0], set); if (set.cell) S.grid.cellSize = set.cell; if (set.pick) T.SelectionManager.setSelection('walls', ['same']); R.draw(); const c = window.__px().slice(); fresh(); return [window.__diff(a, c) > 20, window.__diff(c, window.__shot())]; };
    out.changes = {}; for (const [k, set, opt, was] of [['open', { open: true }], ['locked', { locked: true }], ['secret', { secret: true }], ['window', { type: 'window' }], ['thicker', { thickness: 30 }], ['longer', { x2: base.x2 + 40 }], ['turned', { x2: base.x1, y2: base.y1 + 90 }], ['grid', { cell: 160 }], ['marker', { cell: 35 }, { }, { open: true }], ['ring', { cell: 40 }], ['picked', { pick: true }, { layer: 'walls' }], ['moved', { x1: base.x1 + 7.5, x2: base.x2 + 7.5 }]]) out.changes[k] = see(set, opt, was);
    // Memory: many, big, several zooms
    let most = 0; for (const zoom of [1, 2, 4, 1.3, 0.4]) { window.__map(window.__many(300), { zoom }); for (let i = 0; i < 12; i++) { R.draw(); most = Math.max(most, R.portalPx); } } out.most = most; out.limit = R.PORTAL_PX;
    let sum = 0; for (const e of R.portalPics.values()) sum += e.px; out.honest = sum === R.portalPx; out.count = R.portalPics.size; return out;
  }, KINDS);
  chk('PO-2', 'A kept picture looks like one painted straight onto the map, at five zooms (no pixel far off)', Object.values(kept.sharp).every(x => x < 150), kept.sharp);
  chk('PO-3', 'Zooming never makes one jump, and ends exactly as sharp as a fresh one', kept.worst < 700 && kept.after === 0, { worst: kept.worst, after: kept.after });
  chk('PO-4', 'Opening, locking, hiding, picking, moving, turning, another length, thickness, kind or grid shows at once', Object.values(kept.changes).every(([c, d]) => c && d === 0), kept.changes);
  chk('PO-5', 'Never more than 32 MB of pictures are kept, and the count is right', kept.most <= kept.limit && kept.limit * 4 <= 32e6 && kept.honest && kept.count <= 700, { most: kept.most, count: kept.count, honest: kept.honest });

  // ---- 2. size ----
  for (const p of [n, o]) await p.evaluate(() => { window.__handle = window.__T.Renderer.drawPortalHandle; });
  // Rows across the middle of one lying flat that differ from the bare map, beside its handle
  const thick = (p, k, cell, zoom, thickness) => p.evaluate(([k, cell, zoom, thickness]) => {
    const T = window.__T, S = T.State; T.Renderer.drawPortalHandle = () => {};   // the thing itself, without its handle
    const l = cell * 1.4, x = 300 / zoom, y = 300 / zoom; const o = { ...k, thickness, x1: x, y1: y, x2: x + l, y2: y }; window.__map([], { cell, zoom, color: '#d020d0' }); S.map.width = S.map.height = 9000; const bare = window.__shot(); window.__map([o], { cell, zoom, color: '#d020d0' }); S.map.width = S.map.height = 9000; const d = window.__shot();
    const W = document.getElementById('vtt-canvas').width, col = Math.round(300 + l * zoom * 0.03); let n = 0; for (let r = 200; r < 400; r++) { const i = (r * W + col) * 4; if (d[i] + 60 < bare[i]) n++; } return n;
  }, [k, cell, zoom, thickness]);
  const thin = [], sizes = {};
  for (const k of KINDS.slice(0, 3)) for (const cell of [35, 50, 70, 100, 140, 200]) for (const zoom of [0.25, 0.6, 1, 2]) for (const t of [null, 5, 24]) { const [a, was] = [await thick(n, k, cell, zoom, t), await thick(o, k, cell, zoom, t)]; if (a < was) thin.push([k.type, k.opaque, cell, zoom, t, a, was]); if (zoom === 1 && t === null) sizes[`${k.type}${k.opaque ? ' shut' : ''} ${cell}`] = [a, was]; }
  chk('PO-6', 'None is thinner on the screen than before the new look: 35 to 200 px squares, four zooms, three thicknesses', !thin.length, thin.length ? thin.slice(0, 5) : sizes);
  const set = []; for (const t of [5, 12, 24, 40]) set.push(await thick(n, KINDS[0], 100, 1, t));
  const saved = await n.evaluate(async () => { const T = window.__T, S = T.State; window.__map([{ type: 'door', x1: 100, y1: 100, x2: 200, y2: 100, thickness: 21 }, { type: 'door', x1: 100, y1: 300, x2: 200, y2: 300 }]); S.obstacleStyle = { wallThickness: 5, doorThickness: 17, windowThickness: 9 }; const s = JSON.parse(JSON.stringify(T.SessionManager.serialize({ includeMap: false }))); S.obstacleStyle = { wallThickness: 5, doorThickness: 12, windowThickness: 12 }; return [s.obstacles.map(o => o.thickness), s.obstacleStyle.doorThickness, s.obstacleStyle.windowThickness]; });
  chk('PO-7', 'The thickness setting still works, and a table saves the numbers it had', set.every((v, i) => !i || v > set[i - 1] * 1.3) && JSON.stringify(saved) === '[[21,null],17,9]', { set, saved });

  for (const p of [n, o]) await p.evaluate(() => { window.__T.Renderer.drawPortalHandle = window.__handle; });

  // Where a press counts, against what is drawn
  const reach = await n.evaluate(([kinds]) => {
    const T = window.__T, S = T.State, O = T.ObstacleManager, bad = []; const c = document.getElementById('vtt-canvas');
    for (const cell of [35, 50, 100, 200]) for (const zoom of [0.25, 0.7, 1.5, 3]) for (const k of kinds) for (const deg of [0, 40]) for (const thickness of [null, 40]) {
      const a = deg * Math.PI / 180, x = 420 / zoom, y = 330 / zoom, l = Math.min(cell, 260 / zoom); if (l * zoom < 14) continue;
      const o = { ...k, thickness, x1: x, y1: y, x2: x + l * Math.cos(a), y2: y + l * Math.sin(a) }, opt = { cell, zoom, color: '#d020d0' }; const big = () => { S.map.width = S.map.height = 9000; }; window.__map([], opt); big(); const bare = window.__shot(); window.__map([o], opt); big(); const d = window.__shot(), it = S.obstacles[0]; let miss = 0, all = 0;
      for (let py = 60; py < 700; py += 2) for (let px = 60; px < 1000; px += 2) {
        const i = (py * c.width + px) * 4; if (d[i + 1] <= bare[i + 1] + 24 && d[i] > 40) continue;   // green in it: the thing itself; not its shadow
        all++; const wx = px / zoom, wy = py / zoom; if (!O.hitTestObstacle(wx, wy) && O.hitTestDoorBadge(wx, wy, { includeBody: true }) !== it) miss++;
        if (!it.open && O.hitTestDoorBadge(wx, wy, { includeBody: true }) !== it) miss++;
      }
      if (!all || miss > all * 0.02) bad.push([cell, zoom, k.type, k.opaque, k.open, deg, thickness, miss, all]);
    }
    return bad;
  }, [KINDS]);
  chk('PO-8', 'A press anywhere on what is drawn reaches it: a shut one for Players and the DM, an open one with its leaves for picking', !reach.length, reach.slice(0, 6));
  const stand = await n.evaluate(() => { const T = window.__T, S = T.State; window.__map([{ type: 'door', open: true, x1: 300, y1: 300, x2: 400, y2: 300 }], { pov: 'player' }); const s = T.ObstacleManager; const on = [325, 370]; return [s.hitTestDoorBadge(...on, { includeBody: true }), s.hitTestObstacle(...on) === S.obstacles[0], s.hitTestObstacle(...on, false, { leaves: false }), s.hitTestObstacle(200, 380)]; });
  chk('PO-9', 'Someone standing where an open leaf lies can still be tapped: for Players only the round marker closes it', stand[0] === null && stand[1] && stand[2] === null && stand[3] === null, stand);
  const beside = await n.evaluate(() => { const T = window.__T, O = T.ObstacleManager, bad = []; for (const zoom of [0.46, 0.7, 1, 2]) for (const type of ['door', 'window']) for (const deg of [0, 90]) for (const cell of [70, 100, 200]) { const v = deg ? [0, 1] : [1, 0]; window.__map([{ type, x1: 300, y1: 300, x2: 300 + v[0] * cell, y2: 300 + v[1] * cell }], { zoom, cell, pov: 'player' }); const mx = 300 + v[0] * cell / 2, my = 300 + v[1] * cell / 2; for (const s of [-1, 1]) if (O.hitTestDoorBadge(mx + v[1] * s * cell / 2, my + v[0] * s * cell / 2, { includeBody: true })) bad.push([zoom, type, deg, cell]); } return bad; });
  chk('PO-22', 'A press on someone in the middle of the next square is theirs, not the door\'s or window\'s, also on a phone\'s zoom', !beside.length, beside);
  const handle = await n.evaluate(() => { const T = window.__T, O = T.ObstacleManager, S = T.State, out = []; for (const cell of [35, 50, 108, 200]) for (const z of [0.1, 0.25, 1, 3]) { S.grid.cellSize = cell; for (const type of ['door', 'window']) { const o = O.make({ type, x1: 0, y1: 0, x2: cell, y2: 0 }); out.push(O.portalHandleR(o, O.portalShape(o).u, 1 / z) * z); } } S.grid.cellSize = 100; return Math.min(...out); });
  chk('PO-10', 'A handle never gets smaller than 10 px across', handle >= 5 - 1e-9, handle);

  // ---- 4. odd ones ----
  const odd = await n.evaluate((kinds) => {
    const T = window.__T, S = T.State, R = T.Renderer, bad = [];
    for (const k of kinds) for (const l of [1, 2.5, 6, 12, 25, 60, 149, 151, 700, 1100]) for (const deg of [0, 27, 180, 270]) for (const more of [{}, { locked: true }, { secret: true }]) {
      const a = deg * Math.PI / 180, x = 600 - Math.cos(a) * l / 2, y = 400 - Math.sin(a) * l / 2; window.__map([{ ...k, ...more, x1: x, y1: y, x2: x + l * Math.cos(a), y2: y + l * Math.sin(a) }]);
      try { window.__settle(); } catch (e) { bad.push([k.type, l, deg, e.message]); continue; }
      const sh = T.ObstacleManager.portalShape(S.obstacles[0]); if (!(sh.len >= 0) || !(sh.inner >= 0)) bad.push([k.type, l, deg, sh.len]);
      const kept = [...R.portalPics.values()].pop(); if (l > 2 && !kept) bad.push([k.type, l, 'nothing drawn']);
    } return bad;
  }, KINDS);
  chk('PO-11', 'Very short, very long and slanted ones in every state draw without trouble', !odd.length, odd.slice(0, 5));
  const cut = await n.evaluate((kinds) => {   // the picture must hold all of it: a bigger one looks the same
    const R = window.__T.Renderer, bad = []; const lay = R.layPortalPic;
    for (const k of kinds) for (const deg of [0, 27, 90, 200, 300]) for (const thickness of [5, 12, 40]) for (const l of [20, 100, 320]) for (const cell of [35, 100, 200]) { const a = deg * Math.PI / 180; window.__map([{ ...k, thickness, x1: 600, y1: 400, x2: 600 + l * Math.cos(a), y2: 400 + l * Math.sin(a) }], { cell }); const d = window.__shot(); R.layPortalPic = function (o, s, i, b) { return lay.call(this, o, s, i, [b[0] - 60, b[1] - 60, b[2] + 60, b[3] + 60]); }; for (const id of [...R.portalPics.keys()]) R.dropPortalPic(id); const e = window.__shot(); R.layPortalPic = lay; const x = window.__diff(d, e, 12); if (x > 3) bad.push([k.type, deg, thickness, l, cell, x]); }
    return bad;
  }, KINDS);
  chk('PO-12', 'Nothing of one is cut off at the edge of its picture', !cut.length, cut.slice(0, 5));
  const picks = await n.evaluate(() => { const T = window.__T, S = T.State; const l = [0, 1, 2].map(i => ({ type: i === 1 ? 'window' : 'door', x1: 200 + i * 200, y1: 300, x2: 300 + i * 200, y2: 300 })); window.__map(l, { layer: 'walls' }); const none = window.__shot(); const each = []; for (const ids of [[0], [0, 2], [0, 1, 2]]) { T.SelectionManager.setSelection('walls', ids.map(i => S.obstacles[i].id)); const d = window.__shot(); const W = document.getElementById('vtt-canvas').width; each.push([0, 1, 2].map(i => { let c = 0; for (let y = 270; y < 330; y++) for (let x = 190 + i * 200; x < 310 + i * 200; x++) { const q = (y * W + x) * 4; if (d[q] !== none[q]) c++; } return c > 200; })); } return each; });
  chk('PO-13', 'One picked, two picked, all picked: exactly those glow', JSON.stringify(picks) === '[[true,false,false],[true,false,true],[true,true,true]]', picks);
  const inWall = await n.evaluate(() => { const T = window.__T, S = T.State; window.__map([{ type: 'wall', x1: 100, y1: 300, x2: 300, y2: 300 }, { type: 'door', x1: 300, y1: 300, x2: 400, y2: 300 }, { type: 'wall', x1: 400, y1: 300, x2: 600, y2: 300 }], { layer: 'walls' }); window.__settle(); const h = (x, y) => T.ObstacleManager.hitTestObstacle(x, y)?.type; return [h(350, 308), h(250, 300), h(500, 300), h(304, 300)]; });
  chk('PO-14', 'A door between two walls: the door and each wall are picked where they are', inWall.join() === 'door,wall,wall,door', inWall);

  // ---- while drawing one ----
  const ghost = await n.evaluate(() => { const T = window.__T, S = T.State, out = {}; for (const [tool, k] of [['draw-door', { type: 'door' }], ['draw-secret-door', { type: 'door', secret: true }], ['draw-window', { type: 'window' }], ['draw-opaque-window', { type: 'window', opaque: true }]]) { const box = (d) => { const W = document.getElementById('vtt-canvas').width, r = []; for (let y = 294; y < 306; y++) for (let x = 320; x < 380; x++) { const q = (y * W + x) * 4; r.push(d[q], d[q + 1], d[q + 2], 255); } return r; }; window.__map([{ ...k, x1: 300, y1: 300, x2: 400, y2: 300 }], { layer: 'walls' }); const real = box(window.__shot()); window.__map([], { layer: 'walls' }); S.activeTool = tool; S.pointer.inside = false; Object.assign(S.wallDraw, { active: true, startX: 300, startY: 300, curX: 400, curY: 300 }); const g = box(window.__shot()); S.wallDraw.active = false; S.activeTool = 'select'; out[tool] = window.__diff(real, g, 24); } return out; });
  chk('PO-15', 'While drawing one, the map shows it as it will stand there', Object.values(ghost).every(x => x < 40), ghost);

  // ---- 5. what Players can tell ----
  const secrets = async (p) => p.evaluate((kinds) => {
    const T = window.__T, S = T.State, R = T.Renderer, out = { px: 0, frames: 0, pics: true, painted: true, hidden: 0, keptHidden: 0, seen: 0, faded: 0 }; const list = []; kinds.forEach((k, i) => { for (const [j, deg] of [0, 33, 90, 145].entries()) { const a = deg * Math.PI / 180, x = 120 + i * 180, y = 90 + j * 190; list.push({ ...k, id: `p${i}_${j}`, x1: x, y1: y, x2: x + 90 * Math.cos(a), y2: y + 90 * Math.sin(a), thickness: j === 2 ? 25 : null }); } });
    const real = T.FogEngine.getPortalVisibility; const keep = () => [...R.portalPics].filter(([id]) => !/^mark/.test(id)).map(([id, e]) => [id, e.look, e.scale, e.cv.width, e.cv.height, e.cv.toDataURL()].join('|')).sort().join('\n'); const drop = () => { for (const id of [...R.portalPics.keys()]) R.dropPortalPic(id); R.portalStale = 0; R.portalZoom = 0; };
    // The same walk over the map (zooms, steps) with all unlocked, then all locked: every frame, every kept picture, every count
    const walk = (set, vis) => { drop(); window.__map(list.map(o => ({ ...o, ...set })), { pov: 'player' }); if (vis) { S.lighting.enabled = true; T.FogEngine.recompute = () => { T.FogEngine.dirty = false; }; T.FogEngine.dirty = false; T.FogEngine.getPortalVisibility = () => vis; } const fr = [], n = []; for (const z of [1, 1, 1.05, 1.1, 1.5, 1.5, 1.5, 0.4, 0.4, 0.4, 0.4]) { S.camera.zoom = z; R.draw(); fr.push(window.__px().slice()); n.push([R.portalPainted, R.portalStale, R.portalPx]); } T.FogEngine.getPortalVisibility = real; return { fr, n: JSON.stringify(n), pics: keep() }; };
    const rec = T.FogEngine.recompute;
    for (const vis of [null, 'color', 'explored']) { const a = walk({ locked: false }, vis), b = walk({ locked: true }, vis); a.fr.forEach((f, i) => { out.px += window.__diff(f, b.fr[i]); out.frames++; }); out.pics = out.pics && a.pics === b.pics && a.pics.length > 1000; out.painted = out.painted && a.n === b.n; if (vis === 'explored') out.faded = window.__diff(a.fr[0], walk({}, 'color').fr[0]); }
    T.FogEngine.recompute = rec; S.lighting.enabled = false;
    // Secret or covered: the same as none at all, and nothing kept
    const none = (() => { drop(); window.__map([], { pov: 'player' }); return window.__shot(); })();
    drop(); window.__map(list.map(o => ({ ...o, secret: true })), { pov: 'player' }); out.hidden += window.__diff(none, window.__shot()); out.keptHidden += R.portalPics.size;
    window.__map([...list, ...list.map(o => ({ type: 'wall', x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2 }))], { pov: 'player' }); out.hidden += window.__diff(none, window.__shot()); out.keptHidden += R.portalPics.size;
    // One seen before and hidden now leaves nothing on the screen or in the pictures
    window.__map(list, { pov: 'player' }); window.__settle(); out.seen = window.__diff(none, window.__shot()); S.obstacles.forEach(o => { o.secret = true; }); out.hidden += window.__diff(none, window.__shot()); out.keptHidden += [...R.portalPics.keys()].filter(id => !/^mark/.test(id)).length;
    // and the same presses reach them
    window.__map(list.map(o => ({ ...o, locked: true })), { pov: 'player' }); const reach = () => { let s = ''; for (let y = 40; y < 780; y += 9) for (let x = 40; x < 1100; x += 9) s += T.ObstacleManager.hitTestDoorBadge(x, y, { includeBody: true })?.id || '.'; return s; }; const r = reach(); S.obstacles.forEach(o => { o.locked = false; }); out.reach = r === reach() && /p0/.test(r); return out;
  }, KINDS);
  const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };
  const tvp = await page(b, 'app.html', {}, '#player'), ph = await page(b, 'app.html', PHONE, '#player'), who = { 'Player View': await secrets(n), TV: await secrets(tvp), 'phone at 3x': await secrets(ph) };
  chk('PO-16', 'A Player sees a locked one exactly like an unlocked one, pixel for pixel: six kinds, four angles, 11 frames of zooming, lit, remembered and without light', Object.values(who).every(w => w.px === 0 && w.frames === 33 && w.faded > 100), who);
  chk('PO-17', 'The kept pictures are the same too, painted in the same frames, and presses reach the same places', Object.values(who).every(w => w.pics && w.painted && w.reach), who);
  chk('PO-18', 'A secret or covered one leaves no pixel and no kept picture for a Player, also when it was seen before', Object.values(who).every(w => w.hidden === 0 && w.keptHidden === 0 && w.seen > 500), who);
  const dmSees = await n.evaluate(() => { const T = window.__T, S = T.State; const o = { type: 'door', x1: 300, y1: 300, x2: 400, y2: 300 }; const s = (m, pov) => { window.__map([{ ...o, ...m }], { pov }); return window.__shot(); }; const p = s({}, 'player'); return [window.__diff(s({}, 'dm'), s({ locked: true }, 'dm')) > 100, window.__diff(p, s({}, 'dm')), window.__diff(s({ secret: true }, 'dm'), s({}, 'dm')) > 100, (() => { window.__map([{ ...o, id: 'q', locked: true }], { pov: 'dm' }); window.__settle(); S.viewMode = 'player'; T.Renderer.draw(); return window.__diff(p, window.__px()); })()]; });
  chk('PO-19', "The DM still tells them apart, and a switch to Player View doesn't show the DM's kept picture", dmSees[0] && dmSees[1] === 0 && dmSees[2] && dmSees[3] === 0, dmSees);

  // Resizing, and a window moved to a sharper screen
  const re = await tvp.evaluate(() => { const T = window.__T, R = T.Renderer; window.__map(window.__many(13), { pov: 'player' }); window.__settle(); return [...R.portalPics.values()][0].scale; });
  await tvp.setViewportSize({ width: 900, height: 600 }); await wait(tvp, 500);
  const re2 = await tvp.evaluate(() => { const T = window.__T, R = T.Renderer; const a = window.__shot(); for (const id of [...R.portalPics.keys()]) R.dropPortalPic(id); const same = window.__diff(a, window.__shot()); Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true }); T.Viewport.resize(); const c = window.__shot(); const s = [...R.portalPics.values()].filter(e => e.look).every(e => e.scale === 2); for (const id of [...R.portalPics.keys()]) R.dropPortalPic(id); return { same, sharp: s, dpr: window.__diff(c, window.__shot()) }; });
  chk('PO-20', 'After a resize and on a screen twice as sharp the TV draws them fresh', re === 1 && re2.same === 0 && re2.sharp && re2.dpr === 0, { re, re2 });
  const errs = [n, tvp, ph].flatMap(p => p.__errs); chk('PO-21', 'No errors on any page', !errs.length, errs);

  if (process.env.PORTAL_SHOTS) for (const cell of [35, 100, 200]) { await n.evaluate(([kinds, cell]) => { const l = []; kinds.forEach((k, i) => [{}, { locked: true }, { secret: true }].forEach((m, j) => { if (k.open && j) return; [0, 90, 30].forEach((d, r) => { const a = d * Math.PI / 180, x = 40 + (i * 3 + j) * cell * 1.5, y = 60 + r * cell * 1.6; l.push({ ...k, ...m, x1: x, y1: y, x2: x + cell * Math.cos(a), y2: y + cell * Math.sin(a) }); }); })); window.__map(l, { cell, zoom: Math.min(1.6, 80 / cell) }); window.__settle(); }, [KINDS, cell]); await L.shot(n, `portals-${cell}`); }
  L.save('portals'); await b.close();
})();
