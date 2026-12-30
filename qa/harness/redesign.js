// The redesign of December 2026: every control still there (qa/controls.md), the first visit, Getting Ready, the
// painted Sunken Keep, tapping things with Move, the fight strip, sizes, contrast and words.
const L = require('./lib.js');
const { fs } = L;
const HOST = 'http://127.0.0.1:8765/';
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const DESK = { viewport: { width: 1280, height: 800 } };
const ONLY = process.env.RD_ONLY || '';
const wait = (p, ms) => p.waitForTimeout(ms);
const chk = (id, what, ok, got) => L.check(id, 'Redesign', what, ok, '', typeof got === 'string' ? got : JSON.stringify(got));
const fresh = async (b, opts = {}) => { const cx = await L.newContext(b, { plainStart: true, ...DESK, ...opts }); const p = await L.open(cx, '', 'DM', opts.keepRestorePrompt ? { keepRestorePrompt: true } : {}); p.__ctx = cx; return p; };
const keep = async (p) => { await p.evaluate(() => { const T = window.__T; T.MapManager.loadSampleDungeon(); }); await wait(p, 900); };
const at = async (p, sx, sy) => { const c = await p.evaluate(() => window.__T.State.grid.cellSize); return L.screenPos(p, sx * c, sy * c); };
const PAGES = ['move', 'add', 'walls', 'light', 'measure', 'draw', 'help'], MORE = ['shapes', 'ground', 'furniture', 'notes', 'point', 'map', 'grid', 'route', 'save'];
const openPage = async (p, id) => { if (PAGES.includes(id) && await p.isVisible(`[data-rail="${id}"]`)) await p.click(`[data-rail="${id}"]`); else await p.click(`#more-tools [data-go="${id}"]:not(.player-only)`); await wait(p, 120); };

// ---------- C: nothing got lost ----------
async function controls(b) {
  const md = fs.readFileSync(__dirname + '/../controls.md', 'utf8');
  const ids = [...new Set([...md.matchAll(/`([a-z][a-z-]+[a-z0-9]*(?:-\d+)?)`/g)].map(m => m[1]).filter(x => x.includes('-') && !/\.|^qa/.test(x)))];
  const p = await fresh(b); await keep(p);
  const seen = new Set();
  const look = async () => { for (const id of await p.evaluate((ids) => ids.filter(i => document.getElementById(i)), ids)) seen.add(id); };
  await p.evaluate(() => { const T = window.__T; T.TokenManager.bestiaryOpen = true; T.MonsterSetManager.createEmptySet('Set'); T.MonsterSetManager.panelOpen = true; T.CharForge.giveOn = () => true; });
  for (const id of [...PAGES, ...MORE]) { await openPage(p, id); await look(); }
  for (const q of ['every part', 'parts order']) { await openPage(p, 'help'); await p.fill('#help-search', q); await look(); }   // two buttons live in their answers
  await p.fill('#help-search', '');
  // Things that show only for something picked, a moving map, a folder and so on
  await p.evaluate(() => {
    const T = window.__T, U = T.UI, S = T.State;
    const lay = (l) => { U.setTool('select'); U.setLayer(l); U.renderInspector(); };
    const got = window.__got = []; const grab = () => got.push(...[...document.querySelectorAll('[id]')].map(e => e.id));
    lay('tokens'); T.SelectionManager.setSelection('tokens', [S.tokens.find(t => t.type === 'monster').id]); U.renderInspector(); grab();
    T.TokenManager.copySelected(); U.renderInspector(); grab();
    lay('walls'); T.SelectionManager.setSelection('walls', [S.obstacles.find(o => o.type === 'door').id]); U.renderInspector(); grab();
    lay('fog'); T.SelectionManager.setSelection('fog', [S.lights[0].id]); U.renderInspector(); grab();
    const fx = T.EffectsManager.createEffect({ type: 'fire', x: 200, y: 200 }); const n = T.EffectsManager.createAnnotation({ text: 'x', x: 300, y: 300, linkType: 'url', linkTarget: 'https://example.com' });
    T.PropManager.createProp({ name: 'Cart', imageUrl: T.PropManager.getBuiltInPresets()[0].url, x: 400, y: 300 });
    lay('effects'); S.selectedPropId = S.mapProps[0]?.id || null; U.renderInspector(); grab();
    S.selectedPropId = null; S.selectedEffectId = fx.id; U.renderInspector(); grab();
    S.selectedEffectId = null; S.selectedAnnotationId = n.id; U.renderInspector(); grab();
    const f = T.LocalFolderManager; const h = f.handle, pm = f.permission; f.isSupported = () => true; f.handle = { name: 'maps' }; f.folderName = 'maps'; f.permission = 'granted'; U.renderInspector(); grab(); f.permission = 'prompt'; U.renderInspector(); grab(); f.handle = null; U.renderInspector(); grab(); f.handle = h; f.permission = pm;
    S.selectedAnnotationId = null; lay('map'); S.map.isVideo = true; U.renderInspector(); grab(); S.map.isVideo = false; T.FoundryImporter.lastUrlNote = { title: 'x', message: 'y' }; U.renderInspector(); grab(); T.FoundryImporter.lastUrlNote = null; U.renderInspector();
    T.InitiativeTracker.addTokens(S.tokens.slice(0, 2)); grab();
    S.map.sampleV = 0; lay('walls'); grab();
  });
  for (const id of await p.evaluate(() => window.__got)) seen.add(id);
  const herobinderOnly = ['tok-cf-temp', 'btn-tok-cf-temp'];   // give.js and cfhp.js use them
  const lost = ids.filter(i => !seen.has(i) && !herobinderOnly.includes(i));
  chk('RD-C1', 'Every control named in qa/controls.md is in the page', ids.length > 150 && !lost.length, { named: ids.length, lost });
  const keys = await p.evaluate(async () => {
    const T = window.__T, out = {}; const press = (k, o = {}) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...o }));
    const target = document.body; const hit = (k) => { target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); return T.State.activeTool + '/' + T.State.activeLayer; };
    for (const k of ['v', 'p', 'q', 't', 'e', 'a', 'b', 'h', 'r', 'w', 'i', 'd', 's', 'n', 'm', 'g']) { T.UI.go('move'); out[k] = hit(k); }
    for (const k of ['1', '2', '3', '4', '5']) { T.UI.go('move'); out[k] = hit(k); }
    T.UI.go('move'); hit('c'); out.c = document.getElementById('dicechat').classList.contains('open'); hit('c'); out.c2 = document.getElementById('dicechat').classList.contains('open');
    return out;
  });
  const want = { v: 'select/tokens', p: 'tap-path/tokens', q: 'ping/tokens', t: 'aoe/tokens', e: 'terrain/effects', a: 'annotate/effects', b: 'draw/tokens', h: 'pan/tokens', r: 'ruler/tokens', w: 'draw-wall/walls', i: 'draw-invisible-wall/walls', d: 'draw-door/walls', s: 'draw-secret-door/walls', n: 'draw-window/walls', m: 'draw-opaque-window/walls', g: 'align-grid/map', 1: 'select/map', 2: 'select/tokens', 3: 'select/walls', 4: 'select/fog', 5: 'select/effects', c: true, c2: false };
  chk('RD-C2', 'All keyboard shortcuts still work', Object.entries(want).every(([k, v]) => keys[k] === v), Object.fromEntries(Object.entries(keys).filter(([k, v]) => want[k] !== v)));
  await p.__ctx.close();
}

// ---------- F: first visit ----------
async function first(b) {
  const p = await fresh(b, { keepBook: true });
  const shown = await p.evaluate(() => ({ open: !document.getElementById('first-visit').hidden, title: document.getElementById('fv-title').textContent, pic: document.getElementById('fv-map').naturalWidth }));
  await p.evaluate(() => window.__T.AutosaveManager.saveNow()); await wait(p, 300);
  const saved = await p.evaluate(async () => Boolean(await window.__T.AutosaveManager.load()));
  chk('RD-F1', 'With nothing saved the open book comes first; left alone it saves nothing', shown.open && /on the table tonight/.test(shown.title) && shown.pic > 500 && !saved, { shown, saved });
  await p.click('[data-fv="just"]'); await wait(p, 900);
  const s = await p.evaluate(() => { const S = window.__T.State; return { open: !document.getElementById('first-visit').hidden, toks: S.tokens.map(t => t.name), lights: S.lights.length, fit: (() => { const T = window.__T, a = T.Coords.worldToScreen(0, 0), z = T.Coords.worldToScreen(S.map.width, S.map.height); return a.x >= 0 && a.y >= 0 && z.x <= T.Viewport.width && z.y <= T.Viewport.height; })(), name: document.getElementById('map-name').textContent, page: document.getElementById('inspector-title').textContent }; });
  chk('RD-F2', 'Play the Sunken Keep: the whole map in view, two heroes, two monsters, six fires, and the page says Getting Ready', !s.open && s.fit && JSON.stringify(s.toks) === '["Isaura","Tamsin","Goblin Boss","Ogre"]' && s.lights === 6 && s.name === 'The Sunken Keep' && s.page === 'Getting Ready', s);
  await p.evaluate(() => { const T = window.__T; T.State.tokens[0].name = 'Isaura of Kell'; T.State.tokens[0].isSample = false; return T.AutosaveManager.saveNow(); }); await wait(p, 400);
  const q = await p.__ctx.newPage(); await q.goto(L.BASE); await q.waitForFunction(() => window.__T); await wait(q, 900);
  const ask = await q.evaluate(() => ({ on: document.getElementById('prompt-modal').classList.contains('visible') && document.getElementById('prompt-modal').classList.contains('on-table'), book: !document.getElementById('first-visit').hidden, t: document.getElementById('prompt-modal-title').textContent }));
  await q.click('#btn-prompt-confirm'); await wait(q, 1200);
  const back = await q.evaluate(() => ({ n: window.__T.State.tokens[0].name, v: window.__T.State.map.sampleV, book: !document.getElementById('first-visit').hidden }));
  chk('RD-F3', 'With a saved table it asks on the same wooden table, and Carry On brings it back with the painted map', ask.on && !ask.book && back.n === 'Isaura of Kell' && back.v === 2 && !back.book, { ask, back });
  await p.__ctx.close();
  const e = await fresh(b, { keepBook: true }); await e.click('#fv-empty'); await wait(e, 300);
  const em = await e.evaluate(() => ({ open: !document.getElementById('first-visit').hidden, blank: window.__T.MapManager.isBlankMap(), un: window.__T.State.hasUnsavedChanges }));
  const chooser = e.waitForEvent('filechooser', { timeout: 4000 }).then(() => true).catch(() => false);
  await e.click('.gr [data-step="map"]'); await e.click('#btn-upload-map');
  chk('RD-F4', 'Start Empty leaves the empty grid as it was; the first step then opens a map', !em.open && em.blank && !em.un && await chooser, em);
  await e.__ctx.close();
}

// ---------- G: Getting Ready ----------
async function ready(b) {
  const p = await fresh(b);
  const state = () => p.evaluate(() => { const T = window.__T; return T.UI.steps().map(s => s.done).join() + ' ' + (document.querySelector('.gr li.next')?.textContent.trim() || 'all done'); });
  const r = [await state()];
  await p.evaluate(() => { const T = window.__T; T.ObstacleManager.create({ type: 'wall', x1: 70, y1: 70, x2: 280, y2: 70 }); T.UI.go('home'); }); r.push(await state());
  await p.click('#btn-add-player'); await wait(p, 200); await p.click('[data-rail="move"]'); await wait(p, 100); r.push(await state());
  await p.click('.gr [data-step="invite"]'); await wait(p, 1500); r.push(await state());
  const room = await p.evaluate(() => ({ st: window.__T.OnlineRoom.status, toast: document.getElementById('toast').textContent, win: document.getElementById('room-modal').classList.contains('visible') }));
  chk('RD-G1', 'The steps tick themselves off from the table itself; Copy the Invite Link opens the room by itself', JSON.stringify(r) === JSON.stringify(['false,false,false Pick a map', 'true,false,false Place your heroes', 'true,true,false Invite your Players', 'true,true,true all done']) && room.st === 'hosting' && (room.win || /copied/.test(room.toast)), { r, room });
  if (room.win) await p.click('#btn-close-room-modal');
  await p.click('#btn-hide-steps'); await wait(p, 150); const hid = await p.evaluate(() => [document.getElementById('inspector-title').textContent, !document.querySelector('.gr')]);
  await p.click('[data-rail="help"]'); await p.click('#btn-show-steps'); await wait(p, 150); const back = await p.evaluate(() => [document.getElementById('inspector-title').textContent, !document.querySelector('.gr')]);
  chk('RD-G2', 'The steps can be hidden, and Help brings them back', JSON.stringify([hid, back]) === '[["On the Map",true],["Getting Ready",false]]', { hid, back });
  await p.__ctx.close();
}

// ---------- S: the Sunken Keep ----------
async function sample(b) {
  const p = await fresh(b); await keep(p);
  const g = await p.evaluate(() => {
    const T = window.__T, S = T.State, c = S.grid.cellSize; const out = {};
    // Light: from a grid of eyes in the left hall with the door shut, nothing right of the door is seen, and nothing outside the rock
    const inLeft = (x, y) => x > 0.74 * c && x < 4.92 * c && y > 0.94 * c && y < 7.06 * c, inRight = (x, y) => x > 4.88 * c && x < 13.62 * c && y > -0.02 * c && y < 8.02 * c;
    const tamsin = S.tokens[1]; const leak = [];
    const seenAt = (x, y) => { T.FogEngine.markDirty(true); T.FogEngine.recompute(); return T.FogEngine.getPointVisibility ? T.FogEngine.getPointVisibility(x, y) : null; };
    void seenAt;
    const see = (x0, y0, x1, y1) => !S.obstacles.some(o => { if (!T.ObstacleManager.blocksVision(o)) return false; const d = (x1 - x0) * (o.y2 - o.y1) - (y1 - y0) * (o.x2 - o.x1); if (!d) return false; const t = ((o.x1 - x0) * (o.y2 - o.y1) - (o.y1 - y0) * (o.x2 - o.x1)) / d, u = ((o.x1 - x0) * (y1 - y0) - (o.y1 - y0) * (x1 - x0)) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1; });
    let rays = 0;
    for (let ex = 1.0; ex < 4.6; ex += 0.45) for (let ey = 1.15; ey < 7; ey += 0.45) for (let a = 0; a < 360; a += 1.5) { rays++; const x1 = ex * c + Math.cos(a * Math.PI / 180) * 20 * c, y1 = ey * c + Math.sin(a * Math.PI / 180) * 20 * c; if (see(ex * c, ey * c, x1, y1)) leak.push([ex, ey, a]); }
    for (let ex = 5.5; ex < 13.5; ex += 0.7) for (let ey = 0.75; ey < 7.3; ey += 0.6) for (let a = 0; a < 360; a += 1.5) { rays++; const x1 = ex * c + Math.cos(a * Math.PI / 180) * 20 * c, y1 = ey * c + Math.sin(a * Math.PI / 180) * 20 * c; if (see(ex * c, ey * c, x1, y1)) leak.push([ex, ey, a]); }
    out.rays = rays; out.leaks = leak.length;
    out.acrossRiver = see(6.5 * c, 3.5 * c, 6.5 * c, 0.5 * c) && see(9 * c, 2 * c, 6 * c, 1.5 * c);
    // Walking: a long random walk behind the shut door, and one on the other side of it
    let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const walk = (tok, ok) => { let bad = 0, far = 0; for (let i = 0; i < 4000; i++) { const to = { x: tok.x + (rnd() - 0.5) * 6 * c, y: tok.y + (rnd() - 0.5) * 6 * c }; const r = T.Movement.resolvePath([{ x: tok.x, y: tok.y }, to], tok); const f = r.finalPos || tok; far = Math.max(far, Math.hypot(f.x - tok.x, f.y - tok.y)); tok.x = f.x; tok.y = f.y; if (!ok(tok.x / c, tok.y / c)) bad++; } return { bad, far: Math.round(far / c) }; };
    S.grid.snapToGrid = false; S.enforceWallCollision = true;
    out.left = walk({ ...S.tokens[0] }, (x, y) => inLeft(x * c, y * c));
    out.right = walk({ ...S.tokens[2] }, (x, y) => inRight(x * c, y * c) && !(x > 5.3 && x < 7.95 && (y < 2.98 || y > 5.02)));
    S.grid.snapToGrid = true;
    const door = S.obstacles.find(o => o.type === 'door'); door.open = true; const thru = T.Movement.resolvePath([{ x: 4.5 * c, y: 3.5 * c }, { x: 9.5 * c, y: 3.5 * c }], S.tokens[0]); door.open = false; out.bridge = Math.round((thru.finalPos?.x || 0) / c * 10) / 10;
    out.doors = S.obstacles.filter(o => o.type === 'door').length;
    return out;
  });
  chk('RD-S1', 'The Sunken Keep: no ray of light gets out of either side with the door shut; the river can be looked across', g.leaks === 0 && g.rays > 40000 && g.acrossRiver, g);
  chk('RD-S2', 'Nobody slips through its walls, its shut door or onto the river in thousands of random steps; with the door open the bridge leads over', g.left.bad === 0 && g.right.bad === 0 && g.left.far >= 2 && g.bridge === 9.5 && g.doors === 1, g);
  await p.click('#btn-view-player'); await wait(p, 500);
  const v = await p.evaluate(() => { const T = window.__T; T.FogEngine.recompute(); return T.State.tokens.map(t => T.FogEngine.getTokenVisibility(t)); });
  await p.click('#btn-view-dm'); await wait(p, 300);
  chk('RD-S3', 'Players see the two heroes and neither monster behind the door', v[2] === 'hidden' && v[3] === 'hidden', v);
  // Saved and opened again; and a table saved with the first Sunken Keep is drawn exactly as the build before drew it
  const again = await p.evaluate(async () => { const T = window.__T; const d = JSON.parse(JSON.stringify(T.SessionManager.serialize({ includeMap: true, includeFog: true }))); await T.SessionManager.importFromObject(d); return { v: d.map.sampleV, url: d.map.dataUrl, now: T.State.map.sampleV, w: T.State.map.width, obs: T.State.obstacles.length }; });
  chk('RD-S4', 'It is saved as a sample, without the picture, and opens again as the painted one', again.v === 2 && !again.url && again.now === 2 && again.w === 14 * 108 && again.obs > 15, again);
  const old = JSON.parse(fs.readFileSync(__dirname + '/old-sample.json', 'utf8'));
  const draw = (pg) => pg.evaluate(async (d) => { const T = window.__T; await T.SessionManager.importFromObject(d, { fromSync: true }); await new Promise(r => setTimeout(r, 300)); const m = T.State.map; const c = document.createElement('canvas'); c.width = m.width; c.height = m.height; c.getContext('2d').drawImage(m.image, 0, 0); const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < px.length; i++) h = (h * 31 + px[i]) >>> 0; return { h, w: m.width, name: m.name, v: m.sampleV || 0, toks: T.State.tokens.map(t => [t.name, t.x, t.y, t.color]), obs: T.State.obstacles.length }; }, old);
  const cx = await L.newContext(b, { plainStart: true }); const op = await cx.newPage(); await op.goto(HOST + 'old-app.html'); await op.waitForFunction(() => window.__T); await wait(op, 500);
  const [n, o] = [await draw(p), await draw(op)];
  chk('RD-S5', 'A table saved with the first Sunken Keep opens as it did: the same drawing to the last pixel, tokens and walls', JSON.stringify(n) === JSON.stringify(o) && n.v === 0, { n: { ...n, toks: n.toks.length }, o: { ...o, toks: o.toks.length } });
  await cx.close();
  // A map loaded over it gets its grid back
  const grid = await p.evaluate(async () => { const T = window.__T; T.MapManager.loadSampleDungeon(); const off = T.State.grid.visible; T.MapManager.loadBlankMap('x'); return [off, T.State.grid.visible]; });
  chk('RD-S6', 'The painted floor hides the grid; the next map has it again', JSON.stringify(grid) === '[false,true]', grid);
  await p.__ctx.close();
}

// ---------- M: one Move tool ----------
async function move(b) {
  const p = await fresh(b); await keep(p);
  await p.evaluate(() => { const T = window.__T; T.EffectsManager.createAnnotation({ text: 'A trap', x: 200, y: 580, visibleToPlayers: true }); T.UI.renderInspector(); T.Renderer.requestRender(); });
  const title = () => p.evaluate(() => [document.getElementById('inspector-title').textContent, window.__T.State.activeLayer]);
  const tap = async (x, y) => { const q = await at(p, x, y); await p.mouse.click(q.x, q.y); await wait(p, 200); return title(); };
  const c = 108; const r = {};
  r.light = await tap(1.15, 1.32); r.empty = await tap(2.5, 2.6); r.note = await tap(200 / c, 580 / c); r.hero = await tap(2.5, 3.5);
  const drag = await (async () => { await p.evaluate(() => window.__T.UI.setLayer('fog')); const a = await at(p, 2.5, 3.5), z = await at(p, 2.5, 4.5); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(z.x, z.y, { steps: 6 }); await p.mouse.up(); await wait(p, 200); return p.evaluate(() => [Math.round(window.__T.State.tokens.find(t => t.name === 'Isaura').y / 108 * 10) / 10, window.__T.State.activeLayer]); })();
  chk('RD-M1', 'With Move, a tap on a light, a note or a hero opens its page; an empty spot goes back; a hero can be dragged from any page', r.light[0] === 'Light and Fog' && r.empty[1] === 'tokens' && r.note[0] === 'Notes' && r.hero[0] === 'Isaura' && JSON.stringify(drag) === '[4.5,"tokens"]', { r, drag });
  // Damage and Heal
  await p.click('#tok-amt'); await p.keyboard.type('7'); await p.click('#btn-tok-dmg'); await wait(p, 150); const d1 = await p.evaluate(() => window.__T.TokenManager.getSelected().hp); await wait(p, 2200); await p.click('#btn-tok-heal'); await wait(p, 150); const d2 = await p.evaluate(() => [window.__T.TokenManager.getSelected().hp, document.getElementById('tok-amt').value]);
  await p.click('#btn-undo'); await wait(p, 200); const d3 = await p.evaluate(() => window.__T.State.tokens.find(t => t.name === 'Isaura').hp);
  chk('RD-M2', 'How much? 7: Damage, then Heal; the number stays; Undo in the bottom bar takes the last one back', d1 === 17 && d2[0] === 24 && d2[1] === '7' && d3 === 17, { d1, d2, d3 });
  await p.__ctx.close();
}

// ---------- N: Snap to Squares, in three places ----------
async function snapping(b) {
  for (const [name, opts, phone] of [['1280', {}, false], ['390', PHONE, true]]) {
    const p = await fresh(b, opts); await keep(p); const r = {};
    const all = () => p.evaluate(() => { const S = window.__T.State, m = document.getElementById('btn-toggle-snap'), c = (id) => { const e = document.getElementById(id); return e ? e.checked : null; }; return { on: S.grid.snapToGrid, more: m.getAttribute('aria-pressed') === 'true', word: m.querySelector('.on-off').textContent, walls: c('chk-snap-walls'), grid: c('chk-snap-grid'), tool: S.activeTool, line: document.getElementById('align-banner').classList.contains('visible') }; });
    const agree = (v, on, tool = 'select') => v.on === on && v.more === on && v.word === (on ? 'On' : 'Off') && [v.walls, v.grid].every(x => x === null || x === on) && v.tool === tool && !v.line;
    const box = (sel) => p.evaluate((sel) => { let e = document.querySelector(sel); e = e.closest('label') || e; const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), seen: Boolean(at) && (e.contains(at) || at.contains(e)) }; }, sel);
    // More Tools: switches in place, More stays open
    await p.click('#btn-toggle-snap'); r.more = await all(); r.moreBox = await box('#btn-toggle-snap'); r.words = await p.evaluate(() => [document.querySelector('#btn-toggle-snap small').textContent, document.getElementById('more-tools').hidden]); await L.shot(p, `rd-snap-more-${name}`);
    // Walls and Doors shows it off; on again there
    await openPage(p, 'walls'); if (phone) await wait(p, 400); r.wallsOpen = await all(); r.tools = await box('[data-draw-tool="draw-wall"]'); r.last = await box('[data-draw-tool="draw-invisible-wall"]'); r.done = await box('#page-foot button'); r.wallsBox = await box('#chk-snap-walls'); await L.shot(p, `rd-snap-walls-${name}`);
    await p.click('#chk-snap-walls'); r.walls = await all();
    // Line Up the Grid: off there, and More and Walls follow
    await openPage(p, 'grid'); r.gridOpen = await all(); r.gridBox = await box('#chk-snap-grid'); await p.click('#chk-snap-grid'); r.grid = await all(); await p.click('#btn-start-align'); r.lining = await all(); await openPage(p, 'walls'); r.wallsAgain = await all();
    const ok = agree(r.more, false) && agree(r.wallsOpen, false, 'draw-wall') && r.wallsOpen.walls === false && agree(r.walls, true, 'draw-wall') && agree(r.gridOpen, true) && r.gridOpen.grid === true && agree(r.grid, false) && r.wallsAgain.walls === false && r.lining.tool === 'align-grid' && r.lining.line;
    chk(`RD-N1-${name}`, `At ${name}: Snap to Squares in More Tools, Walls and Doors and Line Up the Grid always agree, say On or Off, and neither change the tool nor start lining up the grid`, ok && r.words[0] === 'Tokens and walls follow the squares' && !r.words[1], r);
    chk(`RD-N2-${name}`, `At ${name}: 44 px targets; the first wall tool and Done stay in sight on Walls and Doors${phone ? '' : ', with every tool and the switch'}`, [r.moreBox, r.wallsBox, r.gridBox].every(x => x.h >= 44) && r.tools.seen && r.done.seen && (phone || (r.last.seen && r.wallsBox.seen)), { more: r.moreBox, walls: r.wallsBox, grid: r.gridBox, tools: r.tools, last: r.last, done: r.done });
    if (!phone) {
      // A hero dragged a bit past a square: off, it stays there; on, it lands in the square
      await p.click('[data-rail="move"]'); const drag = async () => { const t = await p.evaluate(() => { const T = window.__T, t = T.State.tokens.find(t => t.name === 'Isaura'); t.x = 270; t.y = 378; T.Renderer.draw(); return [t.x, t.y]; }); const a = await L.screenPos(p, ...t), z = await L.screenPos(p, 270 + 25, 378 + 130); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(z.x, z.y, { steps: 6 }); await p.mouse.up(); await wait(p, 200); return p.evaluate(() => { const t = window.__T.State.tokens.find(t => t.name === 'Isaura'); return [Math.round(t.x), Math.round(t.y)]; }); };
      const off = await drag(); await p.click('#btn-toggle-snap'); await p.click('#btn-close-more'); const on = await drag(); await p.click('#btn-shortcuts-help'); const key = await p.evaluate(() => document.getElementById('shortcuts-modal').innerText.includes('Snap to Squares'));
      chk('RD-N3', 'Off, a dragged hero stays where it is let go; on again, it lands in the square; Keyboard Keys says where the switch is', Math.abs(off[0] - 295) < 4 && Math.abs(off[1] - 508) < 4 && JSON.stringify(on) === '[270,486]' && key, { off, on, key });
    }
    if (p.__errs.length) chk(`RD-N-errs-${name}`, 'No page errors', false, p.__errs.slice(0, 3)); await p.__ctx.close();
  }
}

// ---------- K: the key beside a function's name ----------
async function keycaps(b) {
  const p = await fresh(b); await keep(p);
  const sig = () => p.evaluate(() => { const T = window.__T, S = T.State; return JSON.stringify({ tool: S.activeTool, page: S.viewMode === 'dm' ? T.UI.currentPage() : '', chat: document.getElementById('dicechat').classList.contains('open'), keys: document.getElementById('shortcuts-modal').classList.contains('visible'), zoom: Math.round(S.camera.zoom * 1000), snap: T.Coords.isSnapEnabled(), toks: S.tokens.length }); });
  // Every keycap in sight on Move, Walls and Doors, Line Up the Grid and More Tools: the button, then the key, from the same start
  const run = async (where) => {
    const start = async () => { await p.evaluate((w) => { const T = window.__T, S = T.State, U = T.UI; document.activeElement?.blur?.(); U.toggleShortcutsModal(false); U.setDiceChat(false); U.toggleMore(false); if (S.viewMode === 'dm') { if (S.tokens.length < 5) T.TokenManager.createToken({ type: 'monster', name: 'ZZ Extra', x: 594, y: 270 }); T.TokenManager.requestDelete([S.tokens.find(t => t.name === 'ZZ Extra').id]); U.go(w === 'more' ? 'move' : w); } else U.setTool('select'); T.Viewport.fitToMap(); S.camera.zoom *= 0.9; (S.viewMode === 'dm') ? S.grid.snapToGrid = true : S.grid.playerSnapOverride = true; U.syncTopbarLighting(); if (w === 'more') U.toggleMore(true); }, where); await wait(p, 60); };
    await start(); const caps = await p.evaluate((w) => [...document.querySelectorAll('.key-cap')].filter(k => k.getClientRects().length && (w !== 'more' || k.closest('#more-tools'))).map(k => { const e = k.closest('button') || k.closest('label').querySelector('input'); return [e.id ? '#' + e.id : e.dataset.rail ? `[data-rail="${e.dataset.rail}"]` : e.dataset.drawTool ? `[data-draw-tool="${e.dataset.drawTool}"]` : `#more-tools [data-go="${e.dataset.go}"]:not(.${document.getElementById('app-shell').classList.contains('player-mode') ? 'dm' : 'player'}-only)`, k.textContent, e.getAttribute('aria-keyshortcuts')]; }), where);
    const out = []; for (const [sel, key, aria] of caps) { await start(); const s0 = await sig(); await p.evaluate((s) => document.querySelector(s).click(), sel); await wait(p, 40); const s1 = await sig(); await start(); await p.keyboard.press(key === 'Ctrl Z' ? 'Control+z' : key); await wait(p, 40); const s2 = await sig(); out.push({ sel, key, aria, same: s1 === s2, did: s0 !== s1, s1, s2 }); }
    return out;
  };
  const dm = [...await run('move'), ...await run('walls'), ...await run('grid'), ...await run('more')], uniq = (l) => [...new Set(l.map(c => c.key))].sort().join(' ');
  await p.evaluate(() => { const U = window.__T.UI; U.toggleMore(false); U.go('move'); }); const names = []; for (const n of ['Move', 'Measure', 'Draw and Mark', 'Undo', 'Fit Map', 'Zoom In']) names.push(await p.getByRole('button', { name: n, exact: true }).count());
  const idle = (c) => c.did || ['[data-rail="move"]', '[data-rail="walls"]'].includes(c.sel);   // already there
  chk('RD-K1', "Every keycap the DM sees does what its button does; the buttons keep their plain names", uniq(dm) === '0 4 ? A B C Ctrl Z D E G H I M N P Q R S T V W X' && dm.every(c => c.same && idle(c) && c.aria) && names.every(n => n >= 1), { keys: uniq(dm), names, bad: dm.filter(c => !c.same || !idle(c)) });
  const list = await p.evaluate(() => { const all = [...document.querySelectorAll('#shortcuts-modal [data-keys]')]; return { n: all.length, empty: all.filter(e => !e.querySelector('kbd')).length, snap: [...document.querySelectorAll('#shortcuts-modal .shortcut-row')].find(r => /Snap to Squares/.test(r.textContent))?.querySelector('kbd').textContent }; });
  chk('RD-K2', 'Keyboard Keys is filled in from the same table, Snap to Squares with X', list.n > 18 && !list.empty && list.snap === 'X', list);
  await p.evaluate(() => { const U = window.__T.UI; U.toggleShortcutsModal(false); U.setDiceChat(false); }); await p.click('#btn-view-player'); await wait(p, 300); const pl = [...await run('move'), ...await run('more')];
  chk('RD-K3', "A Player's keycaps work too, and none is the DM's", uniq(pl) === '0 ? A B C E H P Q R T V X' && pl.every(c => c.same && idle(c)), { keys: uniq(pl), bad: pl.filter(c => !c.same || !idle(c)) });
  await p.evaluate(() => { const U = window.__T.UI; U.toggleShortcutsModal(false); U.toggleMore(false); U.setTvCleanMode(true); }); const tv = await p.evaluate(() => [...document.querySelectorAll('.key-cap')].filter(k => k.getClientRects().length).length); await p.__ctx.close();
  const none = {}; for (const [n, o] of [['phone', PHONE], ['tablet', { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true }]]) { const t = await fresh(b, o); await keep(t); await openPage(t, 'walls'); await t.evaluate(() => window.__T.UI.toggleMore(true)); none[n] = await t.evaluate(() => document.querySelectorAll('.key-cap').length); await t.__ctx.close(); }
  chk('RD-K4', 'No keycap on a phone, on a tablet by touch or in TV Mode', tv === 0 && none.phone === 0 && none.tablet === 0, { tv, ...none });
  // Room: with a fight and twelve unread messages the bar still fits on one line, and no tile of the rail grew
  const fit = {}; for (const w of [1024, 1280, 1920]) { const q = await fresh(b, { viewport: { width: w, height: 800 } }); await keep(q); await q.evaluate(() => { const T = window.__T; T.InitiativeTracker.setAutoRoll(true); T.InitiativeTracker.addTokens(T.State.tokens, { start: true }); T.TableChat.unreadCount = 12; T.TableChat.updateUnreadBadge(); T.UI.go('move'); });
    const size = () => q.evaluate(() => { const box = (e) => e.getBoundingClientRect(); const d = box(document.getElementById('map-dock')), v = box(document.getElementById('viewport')); return { bar: Math.round(d.height), inside: d.right <= v.right && d.left >= v.left, over: [...document.querySelectorAll('.dock-part, .leftbar')].some(e => e.scrollWidth > e.clientWidth), rail: [...document.querySelectorAll('.leftbar .tool-btn')].map(e => Math.round(box(e).height)).join() }; });
    const more = () => q.evaluate(() => { window.__T.UI.toggleMore(true); const r = [...document.querySelectorAll('.more-item')].filter(e => e.offsetParent).map(e => [Math.round(e.getBoundingClientRect().height), e.scrollWidth > e.clientWidth]); window.__T.UI.toggleMore(false); return JSON.stringify(r); });
    const a = await size(), am = await more(); await q.addStyleTag({ content: '.key-cap{display:none!important}' }); const z = await size(), zm = await more(); fit[w] = { a, ok: a.bar === z.bar && a.rail === z.rail && a.inside && !a.over && am === zm && !/true/.test(am) }; await q.__ctx.close(); }
  chk('RD-K5', 'At 1024, 1280 and 1920 the bar stays one line inside the map, and nothing in the rail or More Tools grows or runs over', Object.values(fit).every(f => f.ok), fit);
}

// ---------- T: the fight ----------
async function fight(b) {
  const p = await fresh(b); await keep(p);
  await p.click('#btn-toggle-init'); await wait(p, 200);
  const picked = await p.evaluate(() => [window.__T.SelectionManager.count('tokens'), document.getElementById('init-title').textContent]);
  await p.evaluate(() => window.__T.InitiativeTracker.setAutoRoll(true)); await p.click('#btn-init-roll-sel'); await wait(p, 300); const shut = !(await p.evaluate(() => document.getElementById('init-panel').classList.contains('open')));
  const strip = () => p.evaluate(() => { const s = document.getElementById('fight-strip'); return { on: !s.hidden, who: [...s.querySelectorAll('.fight-who')].map(e => e.textContent.trim()), now: s.querySelector('.fight-who.now')?.textContent.trim(), round: s.querySelector('.fight-round b')?.textContent, end: !document.getElementById('btn-end-fight').hidden, start: !document.getElementById('btn-toggle-init').hidden }; });
  const a = await strip(); await p.click('#btn-strip-next'); await wait(p, 200); const c = await strip(); const turnPage = await p.evaluate(() => document.getElementById('inspector-title').textContent);
  chk('RD-T1', 'Start a Fight picks everyone; the page follows whose turn it is; the strip shows them in order; Next Turn moves on; the list closes once everyone has rolled; the button now ends the fight', shut && turnPage === c.now && JSON.stringify(picked) === '[4,"Start a Fight"]' && a.on && a.who.length === 4 && a.round === 'Round 1' && c.now === a.who[(a.who.indexOf(a.now) + 1) % 4] && a.end && !a.start, { picked, a, c, turnPage });
  await p.click('#fight-open'); await wait(p, 200); const full = await p.evaluate(() => document.getElementById('init-panel').classList.contains('open') && document.querySelectorAll('#init-list .init-row').length);
  await p.click('#btn-end-fight'); await wait(p, 150); await p.click('#btn-prompt-confirm'); await wait(p, 250); const z = await strip();
  // Heroes still waiting: the list stays, off the heroes; in See What Players See it goes
  await p.evaluate(() => { window.__T.InitiativeTracker.setAutoRoll(false); window.__T.SelectionManager.clear('tokens'); window.__T.Viewport.fitToMap(); }); await p.click('#btn-toggle-init'); await wait(p, 200); await p.click('#btn-init-roll-sel'); await wait(p, 300);
  const w = await p.evaluate(() => { const T = window.__T, r = document.getElementById('init-panel').getBoundingClientRect(), v = document.getElementById('viewport').getBoundingClientRect(); return { open: r.width > 0, waits: T.InitiativeTracker.entries.filter(e => e.init === null).length, covered: T.State.tokens.filter(t => t.type === 'player').filter(t => { const q = T.Coords.worldToScreen(t.x, t.y); const x = q.x + v.left, y = q.y + v.top; return x > r.left - 30 && x < r.right + 30 && y > r.top && y < r.bottom; }).length }; });
  await L.shot(p, 'rd-waiting-1280'); await p.click('#btn-view-player'); await wait(p, 300); const pv = await p.evaluate(() => ({ list: document.getElementById('init-panel').classList.contains('open'), banner: !document.getElementById('turn-banner').hidden })); await p.click('#btn-view-dm');
  chk('RD-T3', 'While heroes wait for their rolls the list covers none of them; it does not cover the turn line in See What Players See', w.open && w.waits === 2 && w.covered === 0 && !pv.list && pv.banner, { w, pv });
  chk('RD-T2', 'A tap on the round opens the full order; End the Fight asks, then clears it', full === 4 && !z.on && z.start && !z.end, { full, z });
  await p.__ctx.close();
}

// ---------- L: type, contrast, targets and words, on every page ----------
const audit = (p, phone) => p.evaluate((phone) => {
  const lum = (c) => { const f = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  const col = (s) => { const m = s.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 0]; };
  // What lies behind: the first solid color, or the darkest and lightest stops of a gradient; the textures count as their base color
  const behind = (e) => { for (let n = e; n; n = n.parentElement) { const st = getComputedStyle(n); if (n.matches?.('.leather')) return [[18, 41, 31]]; const g = st.backgroundImage; if (/gradient/.test(g) && !n.matches('.paper, .rightbar, .modal-card, .rp-card')) { const cs = [...g.matchAll(/rgba?\([^)]+\)/g)].map(m => col(m[0])).filter(c => c[3] === undefined || c[3] > 0.9); if (cs.length) return cs; } if (n.matches?.('.paper, .modal-card, .rp-card, .darts-card, .float-panel, .status-quick-popover')) return [[240, 235, 221]]; const c = col(st.backgroundColor); if (c[3] === undefined || c[3] > 0.95) return [c]; } return [[13, 10, 8]]; };
  const small = [], dim = [], tiny = [], words = [], emoji = [], odd = new Set();
  const vis = (e) => { const r = e.getBoundingClientRect(); const st = getComputedStyle(e); if (!r.width || !r.height || st.visibility === 'hidden' || st.opacity === '0' || r.bottom < 0 || r.top > innerHeight) return false; for (let n = e; n; n = n.parentElement) if (getComputedStyle(n).opacity === '0') return false; return true; };
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('svg, script, style, canvas, option') || !vis(e)) continue;
    const own = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim();
    const st = getComputedStyle(e);
    if (own) {
      const t = own.slice(0, 40); if (parseFloat(st.fontSize) < 15) small.push(`${t} ${st.fontSize}`);
      const fg = col(st.color), off = e.closest('#note-modal-preview, [aria-disabled="true"], :disabled, .unseen');
      if (!off && !e.closest('.face, .page-frame, .sheet-grab')) { const need = parseFloat(st.fontSize) >= 24 ? 3 : 4.5; const worst = Math.min(...behind(e).map(b => { const a = lum(fg), c = lum(b); return (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05); })); if (worst < need) dim.push(`${t} ${worst.toFixed(2)}`); }
      if (/\b(layers?|inspector|NPCs?|PCs|LoS|spawn(ed)?)\b/i.test(own)) words.push(own.slice(0, 60));
      if (/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u21A9\u21BA\u21BB]/u.test(own)) emoji.push(own.slice(0, 40));
    }
    for (const a of ['title', 'aria-label', 'placeholder']) { const v = e.getAttribute(a); if (v && /\b(layers?|inspector|NPCs?|PCs|LoS|spawn(ed)?)\b/i.test(v)) words.push(`${a}: ${v.slice(0, 60)}`); }
    if (phone && e.matches('button, a[href], select, input:not([type="range"]):not([type="checkbox"]):not([type="radio"])') && !e.closest('.fv-own')) { const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 36) tiny.push(`${(e.id || e.textContent.trim()).slice(0, 30)} ${Math.round(r.width)}x${Math.round(r.height)}`); }
    // Old slate, amber and blue panels
    const bg = col(st.backgroundColor); if ((bg[3] === undefined || bg[3] > 0.5) && bg[2] > bg[0] + 6 && bg[2] > bg[1] && bg[2] < 90 && !(e.style.background && e.getBoundingClientRect().width < 40) && !e.closest('.swatch, .face, .roster-status-pip, .best-dot, #note-modal-preview, #note-modal-preview-box')) odd.add(`${e.tagName}.${e.className} ${st.backgroundColor}`);
  }
  const wideEl = document.documentElement.scrollWidth > innerWidth + 1;
  return { small: [...new Set(small)], dim: [...new Set(dim)], tiny: [...new Set(tiny)], words: [...new Set(words)], emoji: [...new Set(emoji)], odd: [...odd], wideEl };
}, phone);
async function looks(b) {
  for (const [name, opts, phone] of [['1440', { viewport: { width: 1440, height: 900 } }, false], ['1024', { viewport: { width: 1024, height: 768 } }, false], ['390', PHONE, true]]) {
    const p = await fresh(b, { ...opts, keepBook: true }); const all = {}; const add = async (where) => { const r = await audit(p, phone); for (const k in r) if (Array.isArray(r[k]) ? r[k].length : r[k]) (all[k] ||= []).push(where + ': ' + (Array.isArray(r[k]) ? r[k].slice(0, 5).join(' | ') : 'too wide')); };
    await add('first visit'); await L.shot(p, `rd-first-${name}`);
    await p.click('[data-fv="just"]'); await wait(p, 3300); await add('start'); await L.shot(p, `rd-table-${name}`);
    await p.evaluate(() => { const T = window.__T; T.TokenManager.bestiaryOpen = true; T.MonsterSetManager.createEmptySet('Goblin Ambush'); T.MonsterSetManager.panelOpen = true; });
    for (const id of [...PAGES, ...MORE]) {
      await openPage(p, id); await p.evaluate(() => { const T = window.__T; document.querySelectorAll('#inspector-body .card.collapsed').forEach(c => c.classList.remove('collapsed')); });
      await add(id); await L.shot(p, `rd-${id}-${name}`);
    }
    await p.click('[data-rail="move"]'); await p.click('#btn-more'); await wait(p, 200); await add('More Tools'); await L.shot(p, `rd-more-${name}`); await p.click('#btn-close-more');
    await p.evaluate(() => { const T = window.__T; const g = T.State.tokens.find(t => t.name === 'Goblin Boss'); g.hp = 6; g.statuses = ['Prone']; T.UI.go('home'); T.SelectionManager.setSelection('tokens', [g.id]); T.UI.showTokenSheet ? T.UI.showTokenSheet(g.id) : 0; T.UI.renderInspector(); }); await wait(p, 400); await add('monster'); await L.shot(p, `rd-monster-${name}`);
    await p.evaluate(() => { const T = window.__T; T.InitiativeTracker.setAutoRoll(true); T.InitiativeTracker.addTokens(T.State.tokens, { start: true }); T.UI.go('move'); }); await wait(p, 300);
    await p.click('#btn-toggle-dice'); await p.click('#btn-dice-go'); await wait(p, 300); await add('fight, dice and chat'); await L.shot(p, `rd-fight-${name}`); await p.click('#btn-close-dicechat');
    await p.click('#fight-open'); await wait(p, 200); await add('turn order'); await L.shot(p, `rd-order-${name}`); await p.click('#btn-close-init');
    await p.click('#btn-online-room'); await wait(p, 200); await add('invite'); await p.click('#btn-start-host'); await wait(p, 900); await add('room'); await L.shot(p, `rd-room-${name}`); await p.click('#btn-close-room-modal');
    await p.click('#btn-shortcuts-help'); await wait(p, 150); await add('keys'); await L.shot(p, `rd-keys-${name}`); await p.click('#btn-close-shortcuts-modal');
    await p.click('#btn-new-scene'); await wait(p, 3200); await add('second map'); await L.shot(p, `rd-prep-${name}`);
    await p.click('#scene-tabs-list .scene-tab.active .scene-tab-rename'); await wait(p, 200); await add('rename'); await L.shot(p, `rd-rename-${name}`); await p.click('#btn-prompt-cancel');
    await p.evaluate(() => { window.__T.UI.toggleMaps(false); window.__T.EffectsManager.openNoteEditorModal({ title: 'Write a Note', isNew: true, onSave() {} }); }); await wait(p, 200); await add('note'); await L.shot(p, `rd-note-${name}`); await p.click('#btn-note-modal-cancel');
    chk(`RD-L-${name}`, `At ${name}: nothing under 15 px, 4.5:1 contrast${phone ? ', targets of 44 px' : ''}, no old panel color, none of the old words, no emoji on buttons`, !Object.keys(all).length && !p.__errs.length, { ...all, errs: p.__errs.slice(0, 3) });
    await p.__ctx.close();
  }
}

// ---------- P: Players ----------
async function players(b) {
  const code = 'REDO-4821-K7QM'; const dm = await fresh(b); await keep(dm);
  await dm.evaluate((c) => window.__T.OnlineRoom.hostRoom(c), code); await wait(dm, 700);
  const cx = await L.newContext(b, { plainStart: true, nameWindow: true, ...PHONE }); const a = await L.open(cx, '#room=' + code, 'A'); await wait(a, 1500);
  await a.fill('#rp-name-input', 'Isaura'); await a.click('#rp-join'); await wait(dm, 900);
  await dm.evaluate(() => { const m = document.getElementById('prompt-modal'); if (m.classList.contains('visible')) document.getElementById('btn-prompt-confirm').click(); }); await wait(a, 1200);
  const slip = await a.evaluate(() => { const e = document.getElementById('hero-slip'); return { on: !e.hidden, t: e.textContent.replace(/\s+/g, ' ').trim(), leave: document.getElementById('btn-room-leave').getClientRects().length > 0, dock: [...document.querySelectorAll('.leftbar .tool-btn')].filter(x => x.getClientRects().length).map(x => x.textContent.trim()) }; });
  await L.shot(a, 'rd-player-390');
  const near = () => a.evaluate(() => { const T = window.__T, t = T.State.tokens.find(t => t.name === 'Isaura'), s = T.Coords.worldToScreen(t.x, t.y); return { sq: Math.round(T.State.grid.cellSize * T.State.camera.zoom), mid: Math.abs(s.x - T.Viewport.width / 2) < 3 && Math.abs(s.y - T.Viewport.height / 2) < 3 }; });
  const n1 = await near(); await a.evaluate(() => window.__T.Viewport.fitToMap()); await dm.evaluate(() => window.__T.SyncManager.broadcastNow({ includeMap: true })); await wait(a, 900); const n2 = await near();
  chk('RD-P6', "A Player's phone starts close to their own hero; a view they chose stays", n1.sq === 64 && n1.mid && n2.sq < 40, { n1, n2 });
  chk('RD-P1', "A Player's phone: Move, Point, Dice, Chat, My Hero, Leave, and their own hero's hit points", slip.on && /24 of 24/.test(slip.t) && slip.leave && JSON.stringify(slip.dock) === '["Move","Point","Dice","Chat","My Hero"]', slip);
  await dm.evaluate(() => { const T = window.__T; const door = T.State.obstacles.find(o => o.type === 'door'); door.open = true; T.State.tokens.find(t => t.name === 'Goblin Boss').hp = 6; T.FogEngine.markDirty(true); T.InitiativeTracker.setAutoRoll(true); T.InitiativeTracker.addTokens(T.State.tokens, { start: true }); const IT = T.InitiativeTracker; IT.activeIndex = IT.entries.findIndex(e => e.name === 'Isaura'); IT.sync(); T.SyncManager.broadcastNow({ includeMap: true }); }); await wait(a, 1200);
  const turn = await a.evaluate(() => ({ t: document.getElementById('turn-banner').textContent, end: /End Turn|End the Fight/.test(document.body.innerText), gob: /\b6 of 21\b|\b6\/21\b/.test(document.body.innerText) }));
  await L.shot(a, 'rd-player-turn-390');
  chk('RD-P2', "On their turn it says so; no End Turn; nothing about a monster's numbers", /It.s your turn, Isaura/.test(turn.t) && !turn.end && !turn.gob, turn);
  // A monster they can't see is on: "The DM's turn", and nothing about whose
  await dm.evaluate(() => { const T = window.__T, IT = T.InitiativeTracker; T.State.tokens.find(t => t.name === 'Ogre').hidden = true; IT.activeIndex = IT.entries.findIndex(e => e.name === 'Ogre'); IT.sync(); T.SyncManager.broadcastNow({ includeMap: false }); }); await wait(a, 900);
  const dmt = await a.evaluate(() => [document.getElementById('turn-banner').textContent, JSON.stringify(window.__T.InitiativeTracker.entries).includes('Ogre')]);
  chk('RD-P7', "The turn of a monster Players can't see reads as the DM's turn, not as waiting for rolls", /^The DM.s turn/.test(dmt[0]) && !dmt[1], dmt);
  // Their Snap and Grid: only their own
  await a.click('#btn-toggle-snap'); await a.click('#btn-toggle-grid'); await wait(a, 500); const own = { a: await a.evaluate(() => [window.__T.Coords.isSnapEnabled(), window.__T.State.grid.snapToGrid, ...['btn-toggle-snap', 'btn-toggle-grid'].map(i => document.querySelector(`#${i} .on-off`).textContent)]), dm: await dm.evaluate(() => [window.__T.State.grid.snapToGrid, document.querySelector('#btn-toggle-snap .on-off').textContent]) }; const gridWas = await a.evaluate(() => window.__T.State.grid.visible); await a.click('#btn-toggle-snap'); await a.click('#btn-toggle-grid'); await a.evaluate(() => window.__T.UI.toggleMore(false));
  chk('RD-N4', "A Player's Snap to Squares and Grid say On or Off and leave the DM's alone", JSON.stringify(own) === JSON.stringify({ a: [false, true, 'Off', gridWas ? 'Off' : 'On'], dm: [true, 'On'] }), own);
  await a.click('[data-rail="me"]'); await wait(a, 200); const me = await a.evaluate(() => [document.getElementById('my-hero').innerText, [...document.querySelectorAll('#more-tools .more-item')].filter(x => x.getClientRects().length).map(x => x.querySelector('strong').textContent.trim())]); const au = await audit(a, true); await L.shot(a, 'rd-player-me-390');
  chk('RD-P3', 'My Hero holds the hero and every other tool a Player had; no DM tool among them', /24 of 24/.test(me[0]) && ['Measure', 'Draw and Mark', 'Spell Shapes', 'Fire, Ice and Webs', 'Notes', 'Plan a Route', 'Slide the Map', 'Fit Map', 'Grid', 'Snap to Squares', 'TV Mode', 'Full Screen', 'Keyboard Keys'].every(x => me[1].includes(x)) && !me[1].some(x => /Walls|Light and|Furniture|Change the Map|Line Up|New Map|Save|TV$|Guildbinder|Bring/.test(x)) && !au.small.length && !au.dim.length && !au.tiny.length, { me, au });
  // What players are sent: the same parts as before, plus the sample's number
  const sent = await a.evaluate(() => { const parts = {}, all = []; for (const { data: d } of window.__rx || []) { if (!d) continue; if (typeof d.__raw === 'string') all.push(JSON.parse(d.__raw)); else if (d.__chunk) { const q = (parts[d.msgId] ||= []); q[d.index] = d.data; if (q.filter(x => x !== undefined).length === d.total) all.push(JSON.parse(q.join(''))); } } const m = all.filter(d => d.type === 'dm-state' && (d.payload?.map || d.payload?.state?.map)).pop(); if (!m) return null; const s = m.payload.map ? m.payload : m.payload.state; return { top: Object.keys(s).sort(), map: Object.keys(s.map).sort(), tok: [...new Set((s.tokens || []).flatMap(t => Object.keys(t)))].sort(), mon: (s.tokens || []).filter(t => t.type === 'monster').map(t => [t.hp, t.maxHp]) }; });
  const secret = sent && [...sent.top, ...sent.map, ...sent.tok].filter(k => /joinHold|cfHero|tempHp|ward|cfSpell|partyGone|section|steps/i.test(k));
  chk('RD-P4', 'Players get no new kind of data: a monster only as healthy, bloodied or down, the map with the number of its picture', sent && !secret.length && sent.mon.every(([h, m]) => m === 100 && [100, 30, 0].includes(h)) && sent.map.filter(k => !['name', 'isSample', 'isVideo', 'videoUrl', 'videoRotation', 'width', 'height', 'dataUrl', 'sampleV', 'posterDataUrl', 'videoDataUrl'].includes(k)).length === 0, sent);
  const tv = await L.open(dm.__ctx, '#player', 'TV'); await wait(tv, 1500); const t = await tv.evaluate(() => ({ slip: document.getElementById('hero-slip').hidden, book: document.getElementById('first-visit').hidden, dm: [...document.querySelectorAll('.dm-only')].filter(e => e.getClientRects().length).length, toks: window.__T.State.tokens.length })); await L.shot(tv, 'rd-tv');
  chk('RD-P5', "The TV: no hero's slip, no first visit, no DM buttons, the painted map", t.slip && t.book && t.dm === 0 && t.toks >= 2, t);
  await cx.close(); await dm.__ctx.close();
}

// ---------- W: the windows the pages above don't open: Herobinder, Give XP, tavern, darts, names, a Co-DM ----------
async function windows(b) {
  const ctl = async (name, body = {}) => (await fetch(`http://127.0.0.1:8766/__ctl/${name}`, { method: 'POST', body: JSON.stringify(body) })).json();
  const on = async (cx, hash) => { const p = await cx.newPage(); p.__errs = []; p.on('pageerror', e => p.__errs.push(e.message)); await p.addInitScript(() => { window.open = () => null; }); await p.goto(HOST + 'app-cf.html' + hash); await p.waitForFunction(() => window.__T); await wait(p, 700); return p; };
  for (const [name, opts, phone] of [['1440', { viewport: { width: 1440, height: 900 } }, false], ['390', PHONE, true]]) {
    await ctl('reset'); await ctl('giveOff', { on: false });
    const all = {}, errs = []; const add = async (where, p) => { await wait(p, 350); await L.shot(p, `rd-w-${where.replace(/\W+/g, '-')}-${name}`); const r = await audit(p, phone); for (const k in r) if (Array.isArray(r[k]) ? r[k].length : r[k]) (all[k] ||= []).push(where + ': ' + (Array.isArray(r[k]) ? r[k].slice(0, 6).join(' | ') : 'too wide')); };
    const code = `WIND-${name}-K7QM`; const cx = await L.newContext(b, { plainStart: true, ...opts }); const dm = await on(cx, '');
    await dm.evaluate((c) => window.__T.OnlineRoom.hostRoom(c), code); await wait(dm, 700);
    const pcx = await L.newContext(b, { plainStart: true, nameWindow: true, ...opts }); const a = await on(pcx, '#room=' + code); await wait(a, 1200); await add('name window', a);
    await a.fill('#rp-name-input', 'Lux'); await a.click('#rp-join'); await a.waitForFunction(() => window.__T.State.tokens.some(t => t.name === 'Lux'), null, { timeout: 15000 }); await wait(a, 2800); await add('tavern', a);
    await a.evaluate(() => window.__T.WaitingRoom.openDarts()); await add('darts', a); await a.click('#btn-darts-close');
    await dm.evaluate(() => { const T = window.__T; T.OnlineRoom.openModal ? T.OnlineRoom.openModal('host') : 0; return T.CharForge.createTable('ZZ Table'); }); await ctl('join', { hero: 'h_brin' }); await wait(dm, 3900);
    await dm.evaluate(() => { const c = document.querySelector('#room-modal .modal-card'); c.scrollTop = 0; }); await add('room with a Player', dm);
    await dm.evaluate(() => { const c = document.querySelector('#cf-new-key'); c && c.scrollIntoView({ block: 'end' }); }); await add('Herobinder', dm);
    if (await dm.$('#cf-give-xp')) { await dm.click('#cf-give-xp'); await add('give XP', dm); await dm.keyboard.press('Escape'); } else all.xp = 'no Give XP button';
    await dm.evaluate(async () => { const T = window.__T; T.OnlineRoom.closeModal(); await T.CoDm.grant(T.OnlineRoom.connections[0]); }); await wait(a, 500);
    await a.evaluate(() => { const T = window.__T; T.SelectionManager.setSelection('tokens', [T.State.tokens.find(t => t.name === 'Lux').id]); T.UI.updateTokenQuickBar(); T.Renderer.requestRender(); }); await add('Co-DM', a);
    errs.push(...dm.__errs, ...a.__errs); chk(`RD-W-${name}`, `The other windows at ${name}: the same sizes, contrast, words and colors`, !Object.keys(all).length && !errs.length, { ...all, errs: errs.slice(0, 3) });
    await pcx.close(); await cx.close();
  }
}

// Your Maps saves the whole table too: every map in one file, and the list closes
async function saving(b) {
  const p = await fresh(b, { acceptDownloads: true });
  await p.evaluate(() => { window.__T.SceneManager.createNewScene(); }); await wait(p, 500);
  await p.evaluate(() => window.__T.UI.toggleMaps(true));
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#btn-maps-save')]);
  const n = JSON.parse(require('fs').readFileSync(await d.path(), 'utf8')).scenes.length;
  const g = await p.evaluate(() => ({ maps: window.__T.SceneManager.scenes.length, open: document.getElementById('scenebar').classList.contains('open') }));
  chk('RD-V1', 'Your Maps: Save the Whole Table puts every map in one file and closes the list', n === 2 && g.maps === 2 && !g.open, { n, ...g });
  await p.__ctx.close();
}

(async () => {
  const b = await L.chromium.launch(); L.setPass('redesign');
  const S = { C: controls, F: first, G: ready, S: sample, M: move, N: snapping, K: keycaps, T: fight, L: looks, P: players, W: windows, V: saving };
  // Side by side, two at a time: each has its own browser context
  const q = Object.entries(S).filter(([k]) => !ONLY || ONLY.includes(k));
  await Promise.all([0, 1, 2].map(async () => { while (q.length) { const [k, f] = q.shift(); try { await f(b); } catch (e) { chk(`RD-${k}-crash`, 'Section ran to its end', false, String(e.message).slice(0, 500)); } } }));
  await b.close(); L.save('redesign');
})().catch(e => { console.error(e); process.exit(1); });
