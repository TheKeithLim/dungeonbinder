// The tutorial: both parts by real mouse and touch, skipping, safety of a person's own table, where it is offered.
// TUT_ONLY=TKSRO picks sections.
const L = require('./lib.js');
const ONLY = process.env.TUT_ONLY || 'TKSRO';
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, DESK = { viewport: { width: 1280, height: 800 } };
const wait = (p, ms) => p.waitForTimeout(ms);
const chk = (id, what, ok, got) => L.check(id, 'Tutorial', what, ok, '', typeof got === 'string' ? got : JSON.stringify(got));
const first = async (b, opts, o = {}) => { const cx = await L.newContext(b, { plainStart: true, keepBook: true, tutor: true, ...opts, ...o }); const p = await L.open(cx, '', 'DM', { keepRestorePrompt: true }); p.__ctx = cx; await wait(p, 300); return p; };
const st = (p) => p.evaluate(() => { const T = window.__T, U = T.Tutorial, n = U.now || {}; return { on: U.on, part: U.part, i: U.i, stage: n.id, ticked: U.ticked, end: U.on && !U.list[U.i], title: document.getElementById('tutor-title')?.textContent, book: !document.getElementById('first-visit').hidden }; });
// Touch and mouse by the browser's own input
const hand = async (p, touch) => {
  if (!touch) return { tap: async (x, y) => { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.up(); }, drag: async (a, z) => { await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move(z[0], z[1], { steps: 8 }); await wait(p, 60); await p.mouse.up(); } };
  const c = await p.context().newCDPSession(p), t = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y })) });
  return { tap: async (x, y) => { await p.touchscreen.tap(x, y); }, drag: async (a, z) => { await t('touchStart', [a]); for (let k = 1; k <= 8; k++) { await t('touchMove', [[a[0] + (z[0] - a[0]) * k / 8, a[1] + (z[1] - a[1]) * k / 8]]); await wait(p, 16); } await wait(p, 60); await t('touchEnd', []); } };
};
// What the step shows: where to press, in the middle of it, and whether something lies over it
const aim = (p) => p.evaluate(() => {
  const T = window.__T, U = T.Tutorial, n = U.now, card = document.getElementById('tutor-card').getBoundingClientRect(), mid = (r) => [(r.left + r.right) / 2, (r.top + r.bottom) / 2], c = T.State.grid.cellSize, pt = ([x, y]) => mid(U.onScreen({ x: x * c, y: y * c, w: 0, h: 0 })), out = { id: n.id, card: [card.left, card.top, card.right, card.bottom].map(Math.round), view: [innerWidth, innerHeight] };
  const over = (r) => !(r.right <= card.left || r.left >= card.right || r.bottom <= card.top || r.top >= card.bottom);
  if (n.world) { const w = U.onScreen(n.world); out.pts = n.arrow ? n.arrow.map(pt) : n.dots ? n.dots.map(pt) : [mid(w)]; out.covered = over(w); out.seen = out.pts.every(([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.id === 'vtt-canvas' && x > 4 && y > 4 && x < innerWidth - 4 && y < innerHeight - 4; }); }
  else { const r = n.els[0].getBoundingClientRect(); out.pts = [mid(r)]; out.covered = n.els.some(e => over(e.getBoundingClientRect())); const e = document.elementFromPoint(...out.pts[0]); out.seen = Boolean(e) && r.left >= 0 && r.right <= innerWidth && (n.els[0].contains(e) || e.contains(n.els[0])); out.el = n.els[0].id || n.els[0].textContent.trim().slice(0, 30); }
  out.cardIn = card.left >= 0 && card.top >= 0 && card.right <= innerWidth && card.bottom <= innerHeight; return out;
});
// One part from its first card to its last, doing what it says
const play = async (p, touch, shots) => {
  const h = await hand(p, touch), log = [], bad = []; let last = '', same = 0;
  for (let k = 0; k < 60; k++) {
    await wait(p, 480); const s = await st(p); if (!s.on || s.end) break; if (s.ticked) { await wait(p, 600); continue; }
    const a = await aim(p), key = s.i + a.id; if (key === last) { if (++same > 3) { bad.push({ stuck: key, a }); break; } } else same = 0;
    last = key; log.push(`${s.i + 1}:${a.id}`); if (!a.seen || a.covered || !a.cardIn) bad.push({ at: key, ...a }); if (shots) await L.shot(p, `tut-${shots}-${s.i + 1}-${a.id}`);
    if (a.id === 'invite') { await h.tap(...a.pts[0]); await wait(p, 300); if (await p.evaluate(() => document.getElementById('room-modal').classList.contains('visible') || window.__T.OnlineRoom.status === 'hosting')) bad.push('the room opened'); await p.click('[data-tutor="next"]'); }
    else if (a.id === 'drag') await h.drag(a.pts[0], a.pts[1]); else if (a.id === 'paint') await h.drag([a.pts[0][0] - 12, a.pts[0][1]], [a.pts[0][0] + 14, a.pts[0][1] + 8]);
    else if (a.id === 'end') await h.tap(...a.pts[1]); else await h.tap(...a.pts[0]);
  }
  return { log, bad, s: await st(p) };
};

async function both(b) {
  await Promise.all([['1280', DESK, false], ['390', PHONE, true]].map(async ([w, opts, touch]) => {
    const p = await first(b, opts); await L.shot(p, `tut-book-${w}`); const book = await p.evaluate(() => [document.getElementById('fv-learn').textContent, document.getElementById('fv-just').textContent, document.getElementById('fv-words').textContent]);
    await p.click('#fv-learn'); await wait(p, 900); const one = await play(p, touch, `1-${w}`); await L.shot(p, `tut-ready1-${w}`);
    chk(`TU-T1-${w}`, `Part 1 at ${w}, from the start screen with real ${touch ? 'touch' : 'mouse'}: five steps, each with its target in plain sight and clear of the card; no room is opened`, book[0] === 'Learn by Playing' && book[1] === 'Skip the Tutorial, Just Play' && /five small steps/.test(book[2]) && one.s.end && one.s.i === 5 && !one.bad.length, { book, ...one });
    const c1 = await p.evaluate(() => document.getElementById('tutor-card').innerText); await p.click('[data-tutor="build"]'); await wait(p, 900);
    const hid = () => p.evaluate(() => { const T = window.__T; T.FogEngine.recompute(); return T.FogEngine.getTokenVisibility(T.State.tokens.find(t => t.type === 'monster')); }); const open = await hid();
    const two = await play(p, touch, `2-${w}`); const shut = await hid(); await L.shot(p, `tut-ready2-${w}`);
    const map = await p.evaluate(() => { const T = window.__T, S = T.State, k = (o) => [o.type, o.x1 / 70, o.y1 / 70, o.x2 / 70, o.y2 / 70].join(); return { mid: S.obstacles.filter(o => o.x1 === 490 && o.x2 === 490).map(k).sort(), mode: S.lighting.globalMode, lights: S.lights.length, scenes: T.SceneManager.scenes.length }; });
    // Would they see the monster in this same light, with the same torch, had the wall not been there?
    const bare = await p.evaluate(() => { const T = window.__T, S = T.State, was = S.obstacles; S.obstacles = was.filter(o => !(o.x1 === 490 && o.x2 === 490)); T.FogEngine.markDirty(true); T.FogEngine.recompute(); const v = T.FogEngine.getTokenVisibility(S.tokens.find(t => t.type === 'monster')); S.obstacles = was; T.FogEngine.markDirty(true); T.FogEngine.recompute(); return v; });
    chk(`TU-T2-${w}`, `Part 2 at ${w}: a wall, a door, a window, dark with a torch, and the fog; it is the wall that hides the monster, with the window in it`, two.s.end && two.s.i === 5 && !two.bad.length && open !== 'hidden' && shut === 'hidden' && bare !== 'hidden' && map.mid.length === 5 && map.mode === 'darkness' && map.lights === 1, { ...two, open, shut, bare, map });
    const c2 = await p.evaluate(() => document.getElementById('tutor-card').innerText); const help = (t) => /You're Ready/.test(t) && /Need something else, like saving your table or bringing in a map\? Search in\s+Help/.test(t);
    chk(`TU-T3-${w}`, 'The last cards say where to go on, and both point to Help', help(c1) && help(c2) && /Build Your Own Map/.test(c1) && /Keep Playing/.test(c1) && /Start My Own Table/.test(c1) && /Start My Own Table/.test(c2) && !/Build Your Own Map/.test(c2), { c1, c2 });
    await p.click('[data-tutor="help"]'); await wait(p, 500); const hp = await p.evaluate(() => { const T = window.__T, f = (q) => T.Help.search(q).slice(0, 3).map(t => t.id); return { on: T.UI.currentPage(), field: document.getElementById('help-search').offsetParent !== null, focus: document.activeElement.id, saving: f('saving'), imp: f('import'), tut: f('tutorial'), learn: f('learn'), guide: f('guide'), beg: f('beginner'), left: T.Tutorial.on, practice: T.SceneManager.scenes.some(s => s.practice), n: T.SceneManager.scenes.length }; });
    chk(`TU-T4-${w}`, 'Help opens from the card with the search ready; "saving", "import" and "tutorial" find the right answers', hp.on === 'help' && hp.field && hp.focus === 'help-search' && hp.saving.includes('save') && hp.imp.some(i => ['foundry', 'open-table', 'save'].includes(i)) && [hp.tut, hp.learn, hp.guide, hp.beg].every(l => l.includes('tutorial')) && !hp.left && !hp.practice && hp.n === 1 && !p.__errs.length, { ...hp, errs: p.__errs.slice(0, 3) });
    await p.__ctx.close();
  }));
}

// Only the target and the card take presses; keys; a hint after a while; the map moves along
async function rules(b) {
  const p = await first(b, DESK); await p.click('#fv-learn'); await wait(p, 900);
  const role = await p.evaluate(() => { const c = document.getElementById('tutor-card'); return [document.activeElement === c, c.getAttribute('role'), c.querySelector('[role="status"]').textContent, document.querySelectorAll('.tutor-marks i').length, c.querySelector('.tutor-foot span').textContent]; });
  await p.mouse.click(48, 260); await p.keyboard.press('w'); await p.keyboard.press('b'); const s1 = await p.evaluate(() => [window.__T.State.activeTool, window.__T.State.activeLayer]);
  const g = await p.evaluate(() => { const T = window.__T, t = T.State.tokens.find(t => t.name === 'Wren'), r = T.Tutorial.onScreen({ x: t.x, y: t.y, w: 0, h: 0 }); return [r.left, r.top]; }), cam = () => p.evaluate(() => { const c = window.__T.State.camera; return [Math.round(c.x), Math.round(c.y), Math.round(c.zoom * 1000)]; });
  const c0 = await cam(); await p.mouse.move(g[0], g[1]); await p.mouse.down(); await p.mouse.move(g[0] + 60, g[1] + 20, { steps: 5 }); await p.mouse.up(); await wait(p, 100); const c1 = await cam(), wren = await p.evaluate(() => { const T = window.__T, t = T.State.tokens.find(t => t.name === 'Wren'); return [Math.round(t.x), Math.round(t.y), T.SelectionManager.count('tokens')]; });
  await p.mouse.wheel(0, -200); await wait(p, 100); const c2 = await cam(), a = await aim(p);
  chk('TU-K1', 'Beside the target nothing is pressed or picked, by mouse or key; a drag there slides the map, the wheel zooms, and the ring goes along', role[0] && role[1] === 'dialog' && /Drag Isaura/.test(role[2]) && role[3] === 5 && role[4] === '1 of 5' && JSON.stringify(s1) === '["select","tokens"]' && c1[0] - c0[0] === 60 && c1[1] - c0[1] === 20 && JSON.stringify(wren) === '[378,486,0]' && c2[2] > c1[2] && a.seen, { role, s1, c0, c1, c2, wren, a });
  await p.keyboard.press('Tab'); const t1 = await p.evaluate(() => document.activeElement.dataset.tutor); await p.evaluate(() => { window.__T.Tutorial.WAIT_MS = 300; }); await wait(p, 600); const stuck = await p.evaluate(() => [Boolean(document.querySelector('.tutor-hint')), Boolean(document.querySelector('[data-tutor="do"]'))]); await L.shot(p, 'tut-stuck-1280');
  // "Do It for Me", all the way through both parts
  const doAll = async () => { for (let k = 0; k < 60; k++) { const s = await st(p); if (!s.on || s.end) return s; await wait(p, 420); const n = await p.$('[data-tutor="next"]'), d = n || await p.$('[data-tutor="do"]'); if (d) await d.click({ timeout: 1500 }).catch(() => {}); } return st(p); };
  const e1 = await doAll(); await p.click('[data-tutor="build"]'); await wait(p, 900); const e2 = await doAll();
  chk('TU-K2', 'Tab stays with the card and the target; someone stuck gets a hint and Do It for Me, which gets through every step', t1 === 'skip' && stuck[0] && stuck[1] && e1.end && e1.part === 1 && e2.end && e2.part === 2 && !p.__errs.length, { t1, stuck, e1, e2, errs: p.__errs.slice(0, 3) }); await p.__ctx.close();
  // A wrong wall, and a phone that is turned
  const q = await first(b, PHONE); await q.evaluate(() => window.__T.Tutorial.start(2)); await wait(q, 900); const h = await hand(q, true); const step = async (f) => { await wait(q, 480); const a = await aim(q); await f(a); };
  for (let k = 0; k < 3; k++) { const a = await aim(q); if (a.id === 'start') break; await h.tap(...a.pts[0]); await wait(q, 480); }
  await step(a => h.tap(...a.pts[0])); await step(a => h.tap(a.pts[0][0], a.pts[0][1] + 50)); await wait(q, 400); const wrong = await q.evaluate(() => ({ i: window.__T.Tutorial.i, walls: window.__T.State.obstacles.length, hint: Boolean(document.querySelector('.tutor-hint')) }));
  await q.setViewportSize({ width: 844, height: 390 }); await wait(q, 700); const flat = await aim(q); await L.shot(q, 'tut-turned'); await q.setViewportSize({ width: 390, height: 844 }); await wait(q, 700); const up = await aim(q);
  chk('TU-K3', 'A wall in the wrong place is taken away with a hint; turning the phone keeps the target in sight', wrong.i === 0 && wrong.walls === 4 && wrong.hint && flat.seen && flat.cardIn && up.seen && !up.covered && up.cardIn, { wrong, flat, up }); await q.__ctx.close();
}

async function skipping(b) {
  const p = await first(b, DESK), out = [];
  // From the start screen: Part 1 leaves the Sunken Keep, Part 2 goes back to the book
  for (let i = 0; i < 5; i++) { await p.evaluate(async (i) => { const T = window.__T; await T.Tutorial.start(2); T.Tutorial.show(i); }, i); await wait(p, 250); if (i === 4) await p.click('[data-tutor="skip"]'); else await p.keyboard.press('Escape'); await wait(p, 700); const s = await p.evaluate(() => { const T = window.__T; return [T.SceneManager.scenes.length, T.SceneManager.scenes.some(s => s.practice), T.State.tokens.length, T.State.viewMode, !document.getElementById('first-visit').hidden, document.body.classList.contains('tutoring')]; }); out.push(s); }
  const toast = await p.evaluate(() => document.querySelector('.toast')?.textContent); const p2 = await p.evaluate(() => window.__T.Tutorial.store());
  const one = []; for (let i = 0; i < 5; i++) { const q = i ? await first(b, i % 2 ? PHONE : DESK) : p; await q.evaluate(() => window.__T.FirstVisit?.show?.()); if (await q.evaluate(() => !document.getElementById('first-visit').hidden)) await q.click('[data-fv="learn"]'); await wait(q, 900); await q.evaluate((i) => window.__T.Tutorial.show(i), i); await wait(q, 250); if (i === 2) { await q.evaluate(() => window.__T.UI.setViewMode('player')); await wait(q, 200); } await q.keyboard.press('Escape'); await wait(q, 700); one.push(await q.evaluate(() => { const T = window.__T; return [T.SceneManager.scenes.length, T.SceneManager.scenes.some(s => s.practice), T.State.map.name, T.State.viewMode, T.SceneManager.isViewingLiveScene(), T.State.activeTool]; })); if (q !== p) await q.__ctx.close(); }
  chk('TU-S1', 'Skipped at any step, by Esc or the link: Part 1 leaves them on the Sunken Keep, Part 2 back at the start screen; a line says where the tutorial is', out.every(s => JSON.stringify(s) === '[1,false,0,"dm",true,false]') && one.every(s => JSON.stringify(s) === '[1,false,"The Sunken Keep","dm",true,"select"]') && /in Help/.test(toast || '') && p2.p2 === 'skipped', { out, one, toast, p2 });
  // Later visits
  const late = await p.__ctx.newPage(); await late.goto(L.BASE); await late.waitForFunction(() => window.__T); await wait(late, 900); const again = await late.evaluate(() => [document.getElementById('fv-learn').textContent, document.getElementById('fv-just').textContent, !document.getElementById('first-visit').hidden]); await L.shot(late, 'tut-book-later'); await late.click('#fv-learn'); await wait(late, 700); const plays = await late.evaluate(() => [window.__T.Tutorial.on, window.__T.State.map.name]);
  chk('TU-S2', 'Afterwards the start screen says Play the Sunken Keep, with a quiet Do the Tutorial', JSON.stringify(again) === '["Play the Sunken Keep","Do the Tutorial",true]' && JSON.stringify(plays) === '[false,"The Sunken Keep"]', { again, plays }); await p.__ctx.close();
  const j = await first(b, DESK); await j.click('#fv-just'); await wait(j, 600); const just = await j.evaluate(() => [window.__T.Tutorial.on, window.__T.State.map.name, window.__T.Tutorial.store().p1]); chk('TU-S3', 'Just Play starts the Sunken Keep without it, and counts as skipped', JSON.stringify(just) === '[false,"The Sunken Keep","skipped"]', just); await j.__ctx.close();
}

// A table of their own: three maps, a room with a Player, a reload in the middle
async function safe(b) {
  const p = await first(b, DESK, { keepBook: false }), code = 'TUTR-4821-K7QM';
  await p.evaluate(async () => { const T = window.__T; T.MapManager.loadSampleDungeon(); T.TokenManager.createToken({ type: 'player', name: 'ZZ Mine', x: 594, y: 270 }); await T.SceneManager.createNewScene(); T.TokenManager.createToken({ type: 'monster', name: 'ZZ Two', x: 300, y: 300 }); await T.SceneManager.createNewScene(); T.ObstacleManager.create({ type: 'wall', x1: 100, y1: 100, x2: 400, y2: 100 }); await T.SceneManager.switchToScene(T.SceneManager.scenes[0].id); T.State.tokens[0].hp = 11; T.UndoManager.push('ZZ', () => { window.__undone = 1; }); });
  await p.evaluate((c) => window.__T.OnlineRoom.hostRoom(c), code); await wait(p, 700); const cx = await L.newContext(b, { plainStart: true, ...PHONE }), a = await L.open(cx, '#room=' + code, 'A'); await wait(a, 1800);
  const table = () => p.evaluate(() => { const T = window.__T, M = T.SceneManager; M.captureCurrentIntoActive({ keepFogDirty: true }); const clean = (s) => { const c = JSON.parse(JSON.stringify(s)); delete c.exportedAt; return c; }; return JSON.stringify({ a: M.activeSceneId, l: M.liveSceneId, s: M.scenes.map(s => [s.id, s.name, clean(s.snapshot)]), u: T.UndoManager.stack.map(x => x.label), m: T.MapManager.undoStack.length }); });
  await p.evaluate(async () => { const M = window.__T.SceneManager, id = M.scenes[0].id; await M.switchToScene(M.scenes[1].id); await M.switchToScene(id); window.__T.UndoManager.push('ZZ', () => { window.__undone = 1; }); }); await wait(p, 5000);   // the form every map takes once it has been opened again, and saved
  const t0 = await table(); await a.evaluate(() => { window.__rx.length = 0; }); const seen = () => a.evaluate(() => ({ names: [...new Set(window.__rx.map(m => JSON.stringify(m.data)).join(' ').match(/Goblin Boss: |Practice Map|"dm-camera"/g) || [])], maps: [...new Set(window.__rx.filter(m => m.data?.type === 'dm-state').map(m => m.data.payload?.map?.name))], now: window.__T.State.map.name, mine: window.__T.State.tokens.some(t => t.name === 'ZZ Mine') }));
  const auto = () => p.evaluate(async () => { await window.__T.AutosaveManager.saveNow(); const r = await window.__T.AutosaveManager.load(); const d = JSON.parse(r.json); return { names: d.scenes.map(s => s.name), active: d.scenes.some(s => s.id === d.activeSceneId), json: /practice|Practice/.test(r.json), toks: d.scenes[0].snapshot.tokens.map(t => t.name + t.hp) }; });
  const goHelp = async (n) => { await p.evaluate(() => { const T = window.__T; T.UI.go('help'); T.Help.setQuery('tutorial'); }); await p.click(`#btn-tutor-${n}`); await wait(p, 900); };
  await goHelp(1); await a.evaluate(() => { window.__T.SyncManager.announcePlayerHello(); }); await play(p, false); const mid = await auto(); await p.click('[data-tutor="build"]'); await wait(p, 900); const two = await play(p, false); await p.click('[data-tutor="own"]'); await wait(p, 900); const t1 = await table(), sa = await seen();
  chk('TU-R1', 'Both parts from Help, with three maps and a room: afterwards the table, its undo steps and where they were are exactly as before, and the Player never saw practice', t1 === t0 && two.s.end && !sa.names.length && sa.maps.every(m => m === 'The Sunken Keep') && sa.mine && sa.now === 'The Sunken Keep', { same: t1 === t0, sa, two: two.s });
  chk('TU-R2', 'The table saved meanwhile is their own', mid.names.length === 3 && mid.active && !mid.json && mid.toks.includes('ZZ Mine30') && mid.toks[0].endsWith('11'), mid);
  // Skipped from Help; played on without a change; with one
  await goHelp(2); await p.keyboard.press('Escape'); await wait(p, 800); const t2 = await table();
  await goHelp(1); await p.evaluate(() => window.__T.Tutorial.show(5)); await p.click('[data-tutor="play"]'); await wait(p, 400); const bar = await p.evaluate(() => [document.getElementById('practice-bar').offsetParent !== null, document.getElementById('prep-bar').offsetParent !== null]); await L.shot(p, 'tut-playon-1280'); await p.evaluate(() => { const M = window.__T.SceneManager; M.setLiveScene(M.activeSceneId); }); await p.click('#btn-practice-back'); await wait(p, 900); const t3 = await table(), ask0 = await p.evaluate(() => document.getElementById('prompt-modal').classList.contains('visible'));
  await goHelp(1); await p.evaluate(() => window.__T.Tutorial.show(5)); await p.click('[data-tutor="play"]'); await wait(p, 300); await p.evaluate(() => { window.__T.State.tokens[0].hp = 3; }); await p.evaluate(() => { const M = window.__T.SceneManager; M.switchToScene(M.scenes[1].id); }); await wait(p, 1000); const ask1 = await p.evaluate(() => [document.getElementById('prompt-modal').classList.contains('visible'), document.getElementById('prompt-modal-title').textContent]); await p.click('#btn-prompt-confirm'); await wait(p, 900);
  const kept = await p.evaluate(() => { const M = window.__T.SceneManager; return [M.scenes.length, M.scenes[3].name, M.scenes.some(s => s.practice), M.liveSceneId === M.scenes[0].id]; }); const sb = await seen();
  chk('TU-R3', 'Skipped, or played on and left unchanged: gone without a question; changed: they are asked, and it can stay as a map of its own, still not shown to Players', t2 === t0 && t3 === t0 && bar[0] && !bar[1] && !ask0 && ask1[0] && /Keep the Practice Map/.test(ask1[1]) && JSON.stringify(kept) === '[4,"Practice Map",false,true]' && !sb.names.length && sb.maps.every(m => m === 'The Sunken Keep'), { t2: t2 === t0, t3: t3 === t0, bar, ask0, ask1, kept, sb });
  // Saving the whole table, and opening one, while playing on
  await goHelp(1); await p.evaluate(() => window.__T.Tutorial.show(5)); await p.click('[data-tutor="play"]'); await wait(p, 300);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => { window.__T.SceneManager.exportCampaignToFile(); })]), file = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
  const opened = await p.evaluate(async (f) => { const T = window.__T, M = T.SceneManager, before = M.scenes.filter(s => !s.practice).map(s => s.id).join(); await M.importCampaignObject(f); return [before, M.scenes.map(s => s.id).join(), M.scenes.some(s => s.practice), document.getElementById('practice-bar').hidden, T.Tutorial.home]; }, file);
  chk('TU-R6', 'While playing on, Save the Whole Table leaves practice out, and opening a table takes the practice bar away', file.scenes.map(s => s.id).join() === opened[0] && file.scenes.some(s => s.id === file.activeSceneId) && opened[1] === opened[0] && !opened[2] && opened[3] && opened[4] === null, { n: file.scenes.map(s => s.name), opened });
  // A reload halfway
  await p.evaluate(() => window.__T.AutosaveManager.saveNow()); await goHelp(2); await wait(p, 4500); await p.close({ runBeforeUnload: false }); const q = await L.open(p.__ctx, '', 'DM', { keepRestorePrompt: true }); await wait(q, 600); const asked = await q.evaluate(() => [document.getElementById('prompt-modal-title').textContent, window.__T.Tutorial.on]); await q.click('#btn-prompt-confirm'); await wait(q, 1500);
  const after = await q.evaluate(() => { const M = window.__T.SceneManager; return [M.scenes.map(s => s.name).join('|'), window.__T.Tutorial.on, M.scenes.some(s => s.practice), M.scenes[0].snapshot.tokens.map(t => t.name + t.hp).join('|')]; });
  chk('TU-R4', 'A reload in the middle brings the question about their own table, and all of it', /Carry On/.test(asked[0]) && !asked[1] && after[0].split('|').length === 4 && !after[1] && !after[2] && /ZZ Mine30/.test(after[3]) && !p.__errs.length && !a.__errs.length, { asked, after, errs: [...p.__errs, ...a.__errs].slice(0, 3) }); await p.__ctx.close(); await cx.close();
  // On a first visit, a reload halfway is a first visit again
  const n = await first(b, DESK); await n.click('#fv-learn'); await wait(n, 5000); await n.close(); const m = await L.open(n.__ctx, '', 'DM', { keepRestorePrompt: true }); await wait(m, 400); const s = await st(m); chk('TU-R5', 'On a first visit a reload halfway simply shows the start screen again', s.book && !s.on && !(await m.evaluate(() => document.getElementById('prompt-modal').classList.contains('visible'))), s); await n.__ctx.close();
}

async function offers(b) {
  const p = await first(b, DESK), note = (q) => q.evaluate(() => document.getElementById('tutor-note').offsetParent !== null); await p.click('#fv-empty'); await wait(p, 300); const n1 = await note(p); await L.shot(p, 'tut-note-1280'); await p.click('#tutor-note [data-note="no"]'); const n2 = await note(p); await p.evaluate(() => window.__T.SceneManager.createNewScene()); await wait(p, 600); const n3 = await note(p); await p.reload(); await p.waitForFunction(() => window.__T); await wait(p, 700); await p.click('#fv-empty').catch(() => {}); await wait(p, 300); const n4 = await note(p); await p.__ctx.close();
  const q = await first(b, PHONE); const [fc] = await Promise.all([q.waitForEvent('filechooser'), q.click('[data-fv="map"]')]); await fc.setFiles(__dirname + '/fx/map.png'); await wait(q, 1800); const m1 = await note(q); await L.shot(q, 'tut-note-390'); const fits = await q.evaluate(() => { const r = document.getElementById('tutor-note').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; }); await q.click('#tutor-note [data-note="go"]'); await wait(q, 900); const go = await st(q); await q.keyboard.press('Escape'); await wait(q, 700); const home = await q.evaluate(() => [window.__T.State.map.name, window.__T.SceneManager.scenes.length]); await q.__ctx.close();
  const o = await first(b, DESK); await o.evaluate(() => { const T = window.__T, d = T.SessionManager.serialize({}); return T.SessionManager.importFromObject(d); }); await wait(o, 500); const o1 = await note(o); await o.__ctx.close();
  chk('TU-O1', 'The first own map, an empty grid or a picture, offers Part 2 once and never again; a saved table does not. It comes back to their own map', n1 && !n2 && !n3 && !n4 && m1 && fits && go.on && go.part === 2 && home[0] === 'map.png' | /map/.test(home[0]) && home[1] === 1 && !o1, { n1, n2, n3, n4, m1, fits, go, home, o1 });
  // Never for Players
  const dm = await first(b, DESK, { keepBook: false }); await dm.evaluate(() => window.__T.OnlineRoom.hostRoom('TUTP-4821-K7QM')); await wait(dm, 700); const cx = await L.newContext(b, { plainStart: true, tutor: true, ...DESK }); const a = await L.open(cx, '#room=TUTP-4821-K7QM', 'A'), tv = await L.open(dm.__ctx, '#player', 'TV'); await wait(a, 900); const pl = [];
  for (const x of [a, tv]) pl.push(await x.evaluate(async () => { const T = window.__T; await T.Tutorial.start(1); T.Tutorial.offer(); return [T.Tutorial.on, document.getElementById('tutor-note').offsetParent !== null, T.Help.topics().some(t => t.id === 'tutorial'), !document.getElementById('first-visit').hidden, T.SceneManager.scenes.some(s => s.practice)]; }));
  chk('TU-O2', 'A Player in the room and the TV never get it, not even by asking for it', pl.every(x => JSON.stringify(x) === '[false,false,false,false,false]'), pl); await cx.close(); await dm.__ctx.close();
}

(async () => {
  const b = await L.chromium.launch(); L.setPass('tutorial');
  const all = { T: both, K: rules, S: skipping, R: safe, O: offers };
  await Promise.all(Object.entries(all).filter(([k]) => ONLY.includes(k)).map(async ([k, f]) => { try { await f(b); } catch (e) { chk(`TU-${k}-crash`, 'Section ran to its end', false, String(e.stack).slice(0, 800)); } }));
  await b.close(); L.save('tutorial');
})().catch(e => { console.error(e); process.exit(1); });
