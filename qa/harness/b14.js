// B14: the Waiting Room is a tavern. A drawn room with a real door and window into a back room, things to tap
// (fire, bell, mugs), "I'm ready" for players and a count for the DM. The DM is on another scene most of the time.
// B14_ONLY=RMTYVHDSKF runs only those sections (also W and P): R the room, M moves and doors, T things to tap, Y I'm ready,
// V an older page on either side (B14_OLD, default old14-app-cf.html), H a Herobinder hero,
// D shut doors and windows as players see them (any map), S the tavern's signs, K where the ready tick goes, F the first view.
// B15: W shut doors, windows and walls hold on every map, P darts.
const L = require('./lib.js');
const HOST = 'http://127.0.0.1:8765/';
const BASE = HOST + (process.env.CF_APP || 'app-cf.html');
const OLD = HOST + (process.env.B14_OLD || 'old14-app-cf.html');
const CF = 'http://127.0.0.1:8766';
const ONLY = process.env.B14_ONLY || 'RMTYVHDSKFWP';
const ctl = async (name, body = {}) => (await fetch(`${CF}/__ctl/${name}`, { method: 'POST', body: JSON.stringify(body) })).json();
const wait = (p, ms = 900) => p.waitForTimeout(ms);
const chk = (id, desc, ok, detail) => L.check(id, 'Tavern', desc, Boolean(ok), 'as described', typeof detail === 'string' ? detail : JSON.stringify(detail));
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 };
const DESK = { viewport: { width: 1440, height: 900 } };
const SECRET = 'Ogre Lair';
const errs = [];

async function openPage(ctx, hash = '', label = 'page', { base = BASE, restore = false } = {}) {
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(`${label}: ${e.message}`));
  await p.addInitScript(() => { window.open = () => null; });
  await p.goto(base + hash); await p.waitForFunction(() => window.__T && window.__T.State); await wait(p, 700);
  const t = await p.evaluate(() => { const m = document.getElementById('prompt-modal'); return m && m.classList.contains('visible') ? document.getElementById('prompt-modal-title').textContent : ''; });
  if (/Restore Last Session|Carry On from/.test(t)) { await p.click(restore ? '#btn-prompt-confirm' : '#btn-prompt-cancel'); await wait(p, 1000); }
  return p;
}
// The DM prepares a scene with its own door, wall and monster
const prepSecret = (dm) => dm.evaluate((scene) => {
  const T = window.__T;
  T.State.tokens.push(T.TokenManager.makeTokenObject({ type: 'monster', name: 'Secret Ogre', x: 315, y: 315 }));
  T.State.obstacles.push({ id: 'w_secret', type: 'wall', x1: 70, y1: 490, x2: 1330, y2: 490 }, { id: 'd_secret', type: 'door', x1: 140, y1: 770, x2: 210, y2: 770, open: false, locked: false, secret: false });
  T.SceneManager.getActiveScene().name = scene; T.SceneManager.getActiveScene().nameChosen = true;
  T.SceneManager.captureCurrentIntoActive(); T.SceneManager.renderSceneBar();
}, SECRET);
async function dmPage(b, code, { ctxOpts = DESK, base = BASE, secret = true } = {}) {
  const cx = await L.newContext(b, { plainStart: true, ...ctxOpts });
  const dm = await openPage(cx, '', 'DM', { base }); dm.__ctx = cx;
  if (secret) await prepSecret(dm);
  await dm.evaluate((c) => window.__T.OnlineRoom.hostRoom(c), code); await wait(dm, 1000);
  return dm;
}
async function join(b, code, name, ctxOpts = DESK, base = BASE) {
  const cx = await L.newContext(b, { plainStart: true, nameWindow: true, ...ctxOpts });
  const p = await openPage(cx, `#room=${code}`, name || 'watcher', { base }); p.__ctx = cx; p.__touch = Boolean(ctxOpts.hasTouch);
  await p.waitForSelector('#rp-name-modal.visible', { timeout: 15000 });
  if (name) { await p.fill('#rp-name-input', name); await p.click('#rp-join'); } else await p.click('#rp-watch');
  if (name) await p.waitForFunction(n => window.__T.State.tokens.some(t => t.name === n), name, { timeout: 15000 });
  await wait(p, 700);
  return p;
}
const close = async (...ps) => { for (const p of ps) await p.__ctx.close(); };
const room = (dm) => dm.evaluate(() => {
  const T = window.__T, S = T.SceneManager, W = T.WaitingRoom; const sc = S.scenes.find(s => s.waitingRoom === true); if (!sc) return null;
  const here = sc.id === S.activeSceneId; const sn = here ? { map: T.State.map, tokens: T.State.tokens, obstacles: T.State.obstacles, lighting: T.State.lighting } : sc.snapshot;
  return { name: sc.name, live: S.liveSceneId === sc.id, active: here, tavern: Boolean(W.isTavern && W.isTavern(sc)), w: sn.map.width, h: sn.map.height, light: sn.lighting.enabled, kb: Math.round(((sc.snapshot && sc.snapshot.map.dataUrl) || '').length * 0.75 / 1024),
    obs: sn.obstacles.map(o => ({ id: o.id, type: o.type, open: !!o.open, locked: !!o.locked, secret: !!o.secret, at: [o.x1, o.y1, o.x2, o.y2] })), toks: sn.tokens.map(t => ({ id: t.id, name: t.name, x: t.x, y: t.y, hp: t.hp, st: t.statuses, cf: t.cfHero || null })) };
});
const secretScene = (dm) => dm.evaluate((n) => { const T = window.__T, S = T.SceneManager; const sc = S.scenes.find(s => s.name === n); const o = sc.id === S.activeSceneId ? T.State : sc.snapshot; return JSON.stringify({ o: o.obstacles.map(x => [x.id, !!x.open]), t: o.tokens.map(t => [t.name, t.x, t.y]) }); }, SECRET);
const inBack = (t) => t.x < 280 && t.y > 770;
const switchTo = async (dm, name) => { await dm.evaluate(async n => { const S = window.__T.SceneManager; await S.switchToScene(S.scenes.find(s => s.name === n).id); }, name); await wait(dm, 900); };
const campaign = (dm) => dm.evaluate(async () => {
  const S = window.__T.SceneManager; let out = null; const oc = URL.createObjectURL; URL.createObjectURL = (x) => { out = x; return 'blob:x'; };
  const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {};
  await S.exportCampaignToFile(); URL.createObjectURL = oc; HTMLAnchorElement.prototype.click = ac; return JSON.parse(await out.text());
});

async function sectionR(b) {
  const dm = await dmPage(b, 'TAVR-4821-K7QM');
  const before = await secretScene(dm);
  const A = await join(b, 'TAVR-4821-K7QM', 'ZZ Test Tamsin', PHONE);
  const r = await room(dm);
  const p = await A.evaluate(() => { const S = window.__T.State; return { w: S.map.width, h: S.map.height, obs: S.obstacles.length, light: S.lighting.enabled, img: Boolean(S.map.image) }; });
  const doors = r ? r.obs.filter(o => o.type !== 'wall') : [];
  chk('B14-R1', 'A new player joins an empty live map: a live tavern, 700 x 980, 4 walls, a shut door and a shut window', r && r.live && r.tavern && r.w === 700 && r.h === 980 && !r.light && r.obs.length === 6 && doors.length === 2 && doors.every(o => !o.open && !o.locked && !o.secret) && p.w === 700 && p.h === 980 && p.obs === 6 && p.img, { r, p });
  chk('B14-R1-dm', "The DM's own scene is unchanged, and the picture is under 300 KB", (await secretScene(dm)) === before && r.kb > 0 && r.kb < 300, { kb: r && r.kb, after: await secretScene(dm) });
  await L.shot(A, 'b14-room-player-390');
  // A hero already in the back room, then five more: everyone new stands on a free square outside it
  await dm.evaluate(() => { const S = window.__T.SceneManager; const w = S.scenes.find(s => s.waitingRoom).snapshot; w.tokens[0].x = 105; w.tokens[0].y = 875; });
  const others = []; for (const n of ['Lux', 'Brom', 'Ash', 'Mo', 'Cara', 'Finn']) others.push(await join(b, 'TAVR-4821-K7QM', `ZZ Test ${n}`));
  const r2 = await room(dm); const six = r2.toks.slice(1);
  const apart = six.every((t, i) => r2.toks.every((u, j) => j === i + 1 || Math.hypot(t.x - u.x, t.y - u.y) >= 60));
  chk('B14-R2', 'Six joining heroes stand on free squares near the rug, never in the back room', six.length === 6 && apart && six.every(t => !inBack(t) && t.y > 210 && t.x < 596 && (t.x - 35) % 70 === 0 && (t.y - 35) % 70 === 0), six.map(t => [t.name, t.x, t.y]));
  await close(A, ...others);
  // An opened door stays open through a campaign file and an autosave; a made-up mark isn't believed
  await dm.evaluate(() => { const S = window.__T.SceneManager; S.scenes.find(s => s.waitingRoom).snapshot.obstacles.find(o => o.type === 'door').open = true; });
  const camp = await campaign(dm);
  const back = async (c) => { await dm.evaluate(async c => { await window.__T.SceneManager.importCampaignObject(c); }, c); await wait(dm, 500); return room(dm); };
  const c1 = await back(camp);
  const forged = JSON.parse(JSON.stringify(camp)); forged.scenes.forEach(s => { if (s.tavern) s.tavern = 'yes'; });
  const c2 = await back(forged); const c3 = await back(camp);
  await dm.evaluate(() => window.__T.AutosaveManager.saveNow()); await wait(dm, 500);
  const dm2 = await openPage(dm.__ctx, '', 'DM2', { restore: true });
  const c4 = await room(dm2); await dm2.close();
  const isOpen = (c) => c && c.obs.find(o => o.type === 'door').open === true;
  chk('B14-R3', 'A campaign file and the autosave keep the tavern and its opened door; an invalid mark is refused', c1.tavern && isOpen(c1) && !c2.tavern && c3.tavern && c4 && c4.tavern && isOpen(c4), { c1: [c1.tavern, isOpen(c1)], c2: c2.tavern, c4: c4 && [c4.tavern, isOpen(c4)] });
  // Trouble 5: the plain room of an older session
  const plain = (edit) => dm.evaluate((edit) => {
    const T = window.__T; const c = document.createElement('canvas'); c.width = 1120; c.height = 700; const g = c.getContext('2d'); g.fillStyle = '#e6e1d3'; g.fillRect(0, 0, 1120, 700);
    const sn = T.SceneManager.makeBlankSnapshot('Waiting Room', { dataUrl: c.toDataURL('image/png'), width: 1120, height: 700 }); sn.lighting.enabled = false;
    if (edit === 'hero') sn.tokens.push(T.TokenManager.makeTokenObject({ type: 'player', name: 'ZZ Test Old', x: 350, y: 350 }));
    if (edit === 'drawing') sn.drawings = [{ id: 'dr_1', color: '#ff0000', size: 6, points: [{ x: 100, y: 100 }, { x: 200, y: 200 }] }];
    if (edit === 'wall') sn.obstacles.push({ id: 'w_1', type: 'wall', x1: 70, y1: 70, x2: 140, y2: 70 });
    if (edit === 'prop') sn.mapProps = [{ id: 'p_1', name: 'Barrel', x: 100, y: 100, imageUrl: '' }];
    return { app: 'x', campaignVersion: 1, activeSceneId: 's1', liveSceneId: 's1', scenes: [{ id: 's1', name: 'Prep', snapshot: T.SceneManager.makeBlankSnapshot('Prep') }, { id: 's2', name: 'Waiting Room', snapshot: sn, waitingRoom: true }] };
  }, edit);
  const out = {};
  for (const e of ['', 'hero', 'drawing', 'wall', 'prop']) {
    const c = await plain(e); await back(c);
    await dm.evaluate(() => { const T = window.__T; T.WaitingRoom.open('ZZ Test'); }); await wait(dm, 300);
    const q = await room(dm); out[e || 'empty'] = [q.tavern, q.w, q.toks.length, q.live];
  }
  chk('B14-R4', 'A saved plain room becomes the tavern only when it is empty; one with a hero, drawing, wall or prop is left alone', JSON.stringify(out) === JSON.stringify({ empty: [true, 700, 0, true], hero: [false, 1120, 1, true], drawing: [false, 1120, 0, true], wall: [false, 1120, 0, true], prop: [false, 1120, 0, true] }), out);
  // A map loaded into the tavern makes it an ordinary scene
  await back(camp); await switchTo(dm, 'Waiting Room');
  const t0 = (await room(dm)).tavern;
  await L.shot(dm, 'b14-room-dm-1440');
  const [fc] = await Promise.all([dm.waitForEvent('filechooser'), dm.click('#btn-upload-map')]); await fc.setFiles(L.S + '/fx/map.png'); await wait(dm, 1500);
  if (await dm.evaluate(() => document.getElementById('prompt-modal')?.classList.contains('visible'))) { await dm.click('#btn-prompt-confirm'); await wait(dm, 1500); }
  const any = await dm.evaluate(() => { const T = window.__T; return T.SceneManager.scenes.some(s => T.WaitingRoom.isTavern(s)); });
  chk('B14-R5', 'Loading a map into the tavern makes it an ordinary scene', t0 && !any, { t0, any });
  await close(dm);
}

// ---------- moves and doors while the DM is on another scene ----------
const screenOf = (p, x, y) => p.evaluate(([x, y]) => { const T = window.__T; const r = document.querySelector('.viewport').getBoundingClientRect(); const s = T.Coords.worldToScreen(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, [x, y]);
const send = (p, act) => p.evaluate(a => window.__T.SyncManager.sendPlayerAction(a), act);
const tapAt = async (p, x, y) => { const s = await screenOf(p, x, y); if (p.__touch) await p.touchscreen.tap(s.x, s.y); else await p.mouse.click(s.x, s.y); await wait(p, 700); };
// A real drag, by mouse or finger, from one world point to another
async function drag(p, a, b, hold = 0) {
  const A = await screenOf(p, a.x, a.y), B = await screenOf(p, b.x, b.y); const at = (i) => ({ x: A.x + (B.x - A.x) * i / 8, y: A.y + (B.y - A.y) * i / 8 });
  if (p.__touch) {
    const cdp = p.__cdp || (p.__cdp = await p.context().newCDPSession(p)); const tp = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q.x, y: q.y, id: 1 }] : [] });
    await tp('touchStart', A); for (let i = 1; i <= 8; i++) { await tp('touchMove', at(i)); await wait(p, 25); } await wait(p, hold); await tp('touchEnd', null);
  } else { await p.mouse.move(A.x, A.y); await p.mouse.down(); for (let i = 1; i <= 8; i++) { const q = at(i); await p.mouse.move(q.x, q.y); await wait(p, 25); } await wait(p, hold); await p.mouse.up(); }
  await wait(p, 800);
}
const tokOf = async (dm, name) => (await room(dm)).toks.find(t => t.name === name);
const mine = (p, name) => p.evaluate(n => { const t = window.__T.State.tokens.find(t => t.name === n); return t ? { x: t.x, y: t.y } : null; }, name);
const put = (dm, name, x, y) => dm.evaluate(([n, x, y]) => { const T = window.__T, S = T.SceneManager; const sc = S.scenes.find(s => s.waitingRoom); const l = sc.id === S.activeSceneId ? T.State.tokens : sc.snapshot.tokens; const t = l.find(t => t.name === n); t.x = x; t.y = y; T.SyncManager.broadcastNow({ includeMap: false, includeFog: false }); }, [name, x, y]);
const setObs = (dm, type, f) => dm.evaluate(([type, f]) => { const T = window.__T, S = T.SceneManager; const sc = S.scenes.find(s => s.waitingRoom); const l = sc.id === S.activeSceneId ? T.State.obstacles : sc.snapshot.obstacles; Object.assign(l.find(o => o.type === type), f); T.SyncManager.broadcastNow({ includeMap: false, includeFog: false }); }, [type, f]);
const near = (t, x, y) => Boolean(t) && Math.hypot(t.x - x, t.y - y) < 3;
const count = (p, text) => p.evaluate(t => (window.__rx || []).filter(m => JSON.stringify(m).includes(t)).length, text);
const W = 'ZZ Test Tamsin', LUX = 'ZZ Test Lux';

async function doorsAndMoves(dm, A, B, tag) {
  const door = { x: 175, y: 770 }, win = { x: 280, y: 875 }, front = { x: 175, y: 735 }, inside = { x: 175, y: 805 }, side = { x: 245, y: 875 }, out = { x: 315, y: 875 };
  await setObs(dm, 'door', { open: false }); await setObs(dm, 'window', { open: false }); await put(dm, W, front.x, front.y); await wait(dm, 500);
  const steps = {};
  await drag(A, front, inside); steps.shut = near(await tokOf(dm, W), front.x, front.y);
  // Sent by hand, straight through, with a made-up path, from a made-up start, and to just beside the door
  const id = (await tokOf(dm, W)).id; const mv = (x, y, path) => send(A, { kind: 'move-token', tokenId: id, x, y, ...(path ? { path } : {}) });
  const tries = [];
  for (const [x, y, path] of [[175, 805], [175, 805, [{ x: 175, y: 735 }, { x: 175, y: 805 }]], [175, 805, [{ x: 105, y: 805 }, { x: 175, y: 805 }]], [175, 805, [{ x: 175, y: 735 }, { x: 105, y: 735 }]], [175, 805, [{ x: 'q' }, null]], [175, 805, 'nope'], [-9999, 99999]]) {
    await A.evaluate(([n, x, y]) => { const t = window.__T.State.tokens.find(t => t.name === n); t.x = x; t.y = y; }, [W, x, y]);   // the player's own copy already moved
    await mv(x, y, path); await wait(dm, 350);
    if (tag === 'on the room') { const t = await tokOf(dm, W); tries.push(!inBack(t) && near(await mine(A, W), t.x, t.y)); await put(dm, W, front.x, front.y); await wait(dm, 250); }   // there a path walks as far as it can
    else tries.push(near(await tokOf(dm, W), front.x, front.y) && near(await mine(A, W), front.x, front.y));
  }
  if (tag !== 'on the room') { await mv(175, 769.9999); await wait(dm, 300); await mv(175, 805); await wait(dm, 300); tries.push((await tokOf(dm, W)).y < 770); await put(dm, W, front.x, front.y); await wait(dm, 300); }
  steps.byHand = tries;
  await tapAt(A, door.x, door.y); steps.opened = (await room(dm)).obs.find(o => o.type === 'door').open && await B.evaluate(() => window.__T.State.obstacles.find(o => o.type === 'door').open);
  await drag(A, front, inside); steps.in = near(await tokOf(dm, W), inside.x, inside.y) && near(await mine(B, W), inside.x, inside.y);
  await tapAt(A, door.x, door.y); steps.shutAgain = !(await room(dm)).obs.find(o => o.type === 'door').open;
  await drag(A, inside, front); await send(A, { kind: 'move-token', tokenId: id, x: 175, y: 735 }); await wait(dm, 500); steps.cantLeave = inBack(await tokOf(dm, W));
  await put(dm, W, side.x, side.y); await wait(dm, 400);
  await tapAt(A, win.x, win.y); steps.window = (await room(dm)).obs.find(o => o.type === 'window').open;
  await drag(A, side, out); steps.out = near(await tokOf(dm, W), out.x, out.y);
  return steps;
}
const allTrue = (o) => Object.values(o).every(v => Array.isArray(v) ? v.every(Boolean) : v === true);

async function sectionM(b) {
  const dm = await dmPage(b, 'TAVM-4821-K7QM');
  const [A, B] = await Promise.all([join(b, 'TAVM-4821-K7QM', W, PHONE), join(b, 'TAVM-4821-K7QM', LUX)]);
  const before = await secretScene(dm);
  // The first door tap: the DM's scene has a door in the same place
  await dm.evaluate(() => { document.getElementById('toast').textContent = '(quiet)'; });
  await wait(dm, 3000); await put(dm, W, 175, 735); await wait(A, 500);
  const pics0 = await count(A, 'data:image/webp'); const cam0 = await A.evaluate(() => { window.__T.State.camera.x += 7; return window.__T.State.camera.x; });
  await tapAt(A, 175, 770);
  const d1 = await room(dm); const log = await dm.evaluate(() => window.__T.TableChat.entries.filter(e => /opened a door/.test(e.text || '')).map(e => e.text)); const toast = await dm.evaluate(() => document.getElementById('toast').textContent);
  chk('B14-M1', "A player's tap opens the tavern's door while the DM's own scene, with a door in the same spot, stays as it was; it's in the event log, no message pops up", d1.obs.find(o => o.type === 'door').open && (await secretScene(dm)) === before && log.length === 1 && log[0].startsWith(W) && toast === '(quiet)', { open: d1.obs.find(o => o.type === 'door').open, log, toast, same: (await secretScene(dm)) === before });
  chk('B14-M1-light', "A door or move doesn't send the picture again or reset the player's view", pics0 >= 1 && (await count(A, 'data:image/webp')) === pics0 && (await A.evaluate(() => window.__T.State.camera.x)) === cam0, { pics0, now: await count(A, 'data:image/webp') });
  const s1 = await doorsAndMoves(dm, A, B, 'prep');
  chk('B14-M2', 'DM on another scene, by touch: the shut door stops drags and moves sent by hand (the token goes back); open, in, shut, no way out, window open, out', allTrue(s1) && (await secretScene(dm)) === before, s1);
  const s1b = await doorsAndMoves(dm, B, A, 'prep').catch(e => ({ e: String(e) }));
  // The DM's own locked, secret or covered door stays shut
  const doorId = (await room(dm)).obs.find(o => o.type === 'door').id, winId = (await room(dm)).obs.find(o => o.type === 'window').id;
  const tryDoor = async (f, obstacleId = doorId) => { await setObs(dm, 'door', { open: false, locked: false, secret: false, ...f }); await send(A, { kind: 'toggle-portal', obstacleId, open: true }); await wait(dm, 450); const r = (await room(dm)).obs; return r.find(o => o.type === 'door').open; };
  const lim = { locked: await tryDoor({ locked: true }), secret: await tryDoor({ secret: true }), unknown: await tryDoor({}, 'd_secret'), wall: await tryDoor({}, (await room(dm)).obs[0].id) };
  await dm.evaluate(() => { const S = window.__T.SceneManager; S.scenes.find(s => s.waitingRoom).snapshot.obstacles.push({ id: 'w_cover', type: 'wall', x1: 70, y1: 770, x2: 280, y2: 770 }); });
  lim.covered = await tryDoor({});
  const sawCover = await A.evaluate((id) => (window.__T.State.obstacles.find(o => o.id === id) || {}).type, doorId);
  await dm.evaluate(() => { const S = window.__T.SceneManager; const sn = S.scenes.find(s => s.waitingRoom).snapshot; sn.obstacles = sn.obstacles.filter(o => o.id !== 'w_cover'); });
  lim.control = await tryDoor({}) === true ? false : 'did not open';
  chk('B14-M3', 'A locked, secret or wall-covered door stays shut in prep, and so do unknown ids and walls; a covered door reaches players as a wall', Object.values(lim).every(v => v === false) && sawCover === 'wall' && (await secretScene(dm)) === before, { lim, sawCover });
  // A Co-DM's group move: blocked tokens stay, the others go
  await setObs(dm, 'door', { open: false }); await setObs(dm, 'window', { open: false }); await put(dm, W, 175, 735); await put(dm, LUX, 385, 595);
  await dm.evaluate(async () => { const T = window.__T; await T.CoDm.grant(T.OnlineRoom.connections.find(c => T.RoomPlayers.nameFor(c) === 'ZZ Test Lux')); }); await wait(dm, 500);
  const ids = Object.fromEntries((await room(dm)).toks.map(t => [t.name, t.id]));
  await send(B, { kind: 'move-group', moves: [{ tokenId: ids[W], x: 175, y: 805 }, { tokenId: ids[LUX], x: 385, y: 525 }] }); await wait(dm, 600);
  const g1 = await tokOf(dm, W), g2 = await tokOf(dm, LUX);
  await send(A, { kind: 'move-group', moves: [{ tokenId: ids[LUX], x: 385, y: 665 }] }); await wait(dm, 500);
  const g3 = await tokOf(dm, LUX);
  chk('B14-M4', "A Co-DM's group move: a hero behind the shut door stays, the other moves; an ordinary player's group move does nothing", near(g1, 175, 735) && near(g2, 385, 525) && near(g3, 385, 525), { g1, g2, g3 });
  // Lighting on: still refused. Then an ordinary live scene: both kinds of action get the notice
  const lit = async (on) => dm.evaluate((on) => { window.__T.SceneManager.scenes.find(s => s.waitingRoom).snapshot.lighting.enabled = on; }, on);
  await lit(true); await setObs(dm, 'door', { open: false }); await send(A, { kind: 'move-token', tokenId: ids[W], x: 105, y: 735 }); await send(A, { kind: 'toggle-portal', obstacleId: doorId, open: true }); await wait(dm, 500);
  const dark = near(await tokOf(dm, W), 175, 735) && !(await room(dm)).obs.find(o => o.type === 'door').open; await lit(false);
  await dm.evaluate(() => { delete window.__T.SceneManager.scenes.find(s => s.waitingRoom).waitingRoom; });
  const plainRoom = () => dm.evaluate(([d, w]) => { const T = window.__T; const sn = T.SceneManager.getLiveScene().snapshot; const t = sn.tokens.find(t => t.id === w); return [t.x, t.y, sn.obstacles.find(o => o.id === d).open]; }, [doorId, ids[W]]);
  const p0 = await plainRoom(); const n0 = await count(A, 'preparing another map');
  await send(A, { kind: 'move-token', tokenId: ids[W], x: 105, y: 735 }); await wait(dm, 400); const n1 = await count(A, 'preparing another map');
  await send(A, { kind: 'toggle-portal', obstacleId: doorId, open: true }); await wait(dm, 400); const n2 = await count(A, 'preparing another map');
  chk('B14-M5', 'With lighting on nothing moves or opens; an ordinary live scene still answers a move and a door with the notice', dark && JSON.stringify(await plainRoom()) === JSON.stringify(p0) && n1 === n0 + 1 && n2 === n1 + 1, { dark, p0, n: [n0, n1, n2] });
  await dm.evaluate(() => { window.__T.SceneManager.getLiveScene().waitingRoom = true; });
  // Players act in the very moment the DM switches onto the live room: nothing of the scene being left goes out
  await A.evaluate(() => { window.__rx = []; }); await put(dm, W, 385, 595); await wait(dm, 300);
  const still = await secretScene(dm);
  await dm.evaluate(async ([tamsin, door]) => {
    const T = window.__T, S = T.SceneManager; const sc = S.scenes.find(s => s.waitingRoom); const conn = T.OnlineRoom.connections[0];
    const act = (action) => T.SyncManager.handleIncoming({ type: 'player-action', action, __vttSync: true, senderId: 'zz' }, null, conn);
    const going = S.switchToScene(sc.id);
    act({ kind: 'move-token', tokenId: tamsin, x: 385, y: 525 }); act({ kind: 'toggle-portal', obstacleId: door, open: true }); T.SyncManager.broadcastNow({ includeMap: true, includeFog: true });
    await going;
  }, [ids[W], doorId]); await wait(dm, 900);
  const mid = { leak: await A.evaluate(() => JSON.stringify(window.__rx).includes('Secret Ogre') || JSON.stringify(window.__rx).includes('d_secret')), moved: near(await tokOf(dm, W), 385, 525), door: (await room(dm)).obs.find(o => o.type === 'door').open };
  chk('B14-M7', "A move, a door and a full send during the DM's switch onto the room: players get nothing of the scene being left, and both still count", !mid.leak && mid.moved && mid.door && (await secretScene(dm)) === still, mid);
  await switchTo(dm, SECRET);
  // The same steps with the DM on the Waiting Room itself
  await switchTo(dm, 'Waiting Room');
  const s2 = await doorsAndMoves(dm, A, B, 'on the room');
  chk('B14-M6', 'The same steps work the same with the DM on the Waiting Room', allTrue(s2), s2);
  chk('B14-M2-mouse', 'The same steps by mouse at 1440, DM on another scene', allTrue(s1b), s1b);
  await close(A, B, dm);
}

// ---------- things to tap ----------
const FIRE = [350, 130], BELL = [650, 446], MUG = [140, 350];
const fxOf = (p) => p.evaluate(() => (window.__T.WaitingRoom._fx || []).map(f => [f.what, (window.__T.State.tokens.find(t => t.id === f.tokenId) || {}).name || null]));
const sent = (p) => count(p, '\\"wr-fx\\"');
const quiet = (dm) => dm.evaluate(() => { document.getElementById('toast').textContent = '(quiet)'; });
const toastOf = (p) => p.evaluate(() => document.getElementById('toast').textContent);
// Average brightness of a small patch of the map, to see that something was really drawn there
const patch = (p, x, y, r = 12) => p.evaluate(([x, y, r]) => { const T = window.__T; const c = [...document.querySelectorAll('.viewport canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]; const s = T.Coords.worldToScreen(x, y); const k = c.width / c.getBoundingClientRect().width; const d = c.getContext('2d').getImageData(Math.round((s.x - r) * k), Math.round((s.y - r) * k), Math.max(1, Math.round(2 * r * k)), Math.max(1, Math.round(2 * r * k))).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] + d[i + 1] + d[i + 2]; return n / (d.length / 4); }, [x, y, r]);

async function sectionT(b) {
  const code = 'TAVT-4821-K7QM'; const dm = await dmPage(b, code);
  const [A, B] = await Promise.all([join(b, code, W, PHONE), join(b, code, LUX)]);
  await put(dm, W, 385, 595); await put(dm, LUX, 245, 595); await wait(dm, 400); await quiet(dm);
  const before = await secretScene(dm); const seen = {};
  for (const [p, name, tag] of [[A, W, '390'], [B, LUX, '1440']]) {
    for (const [what, at] of [['fire', FIRE], ['bell', BELL], ['cheers', MUG]]) {
      const lit0 = await patch(B, 350, 105, 5);
      const s = await screenOf(p, at[0], at[1]); if (p.__touch) await p.touchscreen.tap(s.x, s.y); else await p.mouse.click(s.x, s.y);
      await wait(p, 450);
      const got = [await fxOf(A), await fxOf(B)];
      seen[`${what}@${tag}`] = got.every(g => g.length === 1 && g[0][0] === what && g[0][1] === name) && (what !== 'fire' || Math.abs(await patch(B, 350, 105, 5) - lit0) > 8);
      await L.shot(p, `b14-${what}-player-${tag}`);
      await wait(p, what === 'bell' ? 3000 : 2100);
      if ((await fxOf(A)).length || (await fxOf(B)).length) seen[`${what}@${tag} ends`] = false;
    }
    await p.click('#btn-tavern-cheers', { timeout: 1500 }).catch(() => {}); await wait(p, 400); const got = [await fxOf(A), await fxOf(B)];
    seen[`button@${tag}`] = got.every(g => g.length === 1 && g[0][0] === 'cheers' && g[0][1] === name); await wait(p, 2100);
  }
  chk('B14-T1', 'Fire, bell, a mug and the Cheers! button: both players see each one, over the right hero, by touch at 390 and mouse at 1440, and it ends', Object.values(seen).every(Boolean), seen);
  const saved = await dm.evaluate(() => JSON.stringify(window.__T.SceneManager.scenes).includes('wr-fx'));
  chk('B14-T1-dm', 'The DM on another scene gets no message, and nothing of it is saved or changes their scene', (await toastOf(dm)) === '(quiet)' && !saved && (await secretScene(dm)) === before, { toast: await toastOf(dm), saved });
  // Trouble 3: a drag or pinch that starts on a thing moves the view only
  let n0 = await sent(B); const cam = (p) => p.evaluate(() => ({ ...window.__T.State.camera })); const c0 = await cam(A), k0 = await cam(B);
  await drag(A, { x: FIRE[0], y: FIRE[1] }, { x: FIRE[0] + 100, y: FIRE[1] + 60 }); const c1 = await cam(A);
  await drag(B, { x: BELL[0], y: BELL[1] }, { x: BELL[0] - 100, y: BELL[1] + 60 }); const k1 = await cam(B);
  const at = await screenOf(A, BELL[0], BELL[1]); const tp = (type, pts) => A.__cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q.x, y: q.y, id: i + 1 })) });
  await tp('touchStart', [at]); await tp('touchStart', [at, { x: at.x - 60, y: at.y }]); for (let i = 1; i <= 5; i++) { await tp('touchMove', [at, { x: at.x - 60 - i * 10, y: at.y }]); await wait(A, 25); } await tp('touchEnd', [at]); await tp('touchEnd', []); await wait(A, 700); const c2 = await cam(A);
  const there = await screenOf(B, FIRE[0], FIRE[1]); await B.mouse.move(there.x, there.y); await B.mouse.down(); await B.mouse.move(there.x + 40, there.y); await B.mouse.move(there.x, there.y); await B.mouse.up(); await wait(B, 600);   // out and back again
  chk('B14-T2', 'A drag or pinch that starts on the fire or bell moves the view and sets nothing off', (await sent(B)) === n0 && c1.x !== c0.x && k1.x !== k0.x && c2.zoom !== c1.zoom, { n: [n0, await sent(B)], c0, c1, c2 });
  await A.evaluate(() => window.__T.Viewport.fitToMap()); await B.evaluate(() => window.__T.Viewport.fitToMap()); await wait(A, 300);
  // A hero on a mug gets the tap; another tool in use: nothing
  await put(dm, W, 140, 350); await wait(A, 500); n0 = await sent(B); await tapAt(A, 140, 350);
  const sel = await A.evaluate(() => (window.__T.TokenManager.getSelected() || {}).name); const n1 = await sent(B);
  await B.click('[data-tool="ruler"]'); await tapAt(B, FIRE[0], FIRE[1]); await B.keyboard.press('Escape'); await B.evaluate(() => window.__T.UI.setTool('select')); await wait(B, 300);
  chk('B14-T3', 'A hero standing on a mug is selected instead; with the ruler in use the fire stays quiet', sel === W && n1 === n0 && (await sent(B)) === n0, { sel, n: [n0, n1, await sent(B)] });
  await put(dm, W, 385, 595);
  // Limits
  await wait(A, 1100); n0 = await sent(B); await A.evaluate(() => { for (let i = 0; i < 10; i++) window.__T.SyncManager.sendPlayerAction({ kind: 'wr-tap', what: 'fire' }); }); await wait(A, 500); const ten = (await sent(B)) - n0;
  await wait(A, 3000); n0 = await sent(B); await send(A, { kind: 'wr-tap', what: 'bell' }); await wait(A, 200); await send(B, { kind: 'wr-tap', what: 'bell' }); await wait(A, 1200); await send(B, { kind: 'wr-tap', what: 'bell' }); await wait(A, 300); const bell1 = (await sent(B)) - n0; await wait(A, 1700); await send(B, { kind: 'wr-tap', what: 'bell' }); await wait(A, 400); const bell2 = (await sent(B)) - n0;
  chk('B14-T4', 'Ten quick taps give one effect; the bell rings once in 3 seconds for the whole room', ten === 1 && bell1 === 1 && bell2 === 2, { ten, bell1, bell2 });
  // Requests that aren't real: unknown things, a watcher, another player's hero named, the Player TV, no connection
  const X = await join(b, code, ''); const watcherSees = await X.evaluate(() => { const e = document.getElementById('tavern-bar'); return Boolean(e && e.offsetParent); });
  await wait(A, 1200); n0 = await sent(B);
  for (const what of ['darts', 'FIRE', '', null, { a: 1 }, '__proto__', 'constructor', ['fire']]) await send(A, { kind: 'wr-tap', what });
  await send(X, { kind: 'wr-tap', what: 'fire', tokenId: (await tokOf(dm, W)).id });
  await dm.evaluate(() => { const T = window.__T; T.SyncManager.handleIncoming({ type: 'player-action', action: { kind: 'wr-tap', what: 'fire' }, __vttSync: true, senderId: 'tv' }, null, null); }); await wait(A, 500); const bad = (await sent(B)) - n0;
  await dm.evaluate(() => { const T = window.__T; T.SceneManager.scenes.find(s => s.waitingRoom).snapshot.tokens.find(t => t.name === 'ZZ Test Tamsin').hidden = true; }); await send(A, { kind: 'wr-tap', what: 'fire' }); await wait(A, 400); const hid = (await sent(B)) - n0;
  await dm.evaluate(() => { const T = window.__T; T.SceneManager.scenes.find(s => s.waitingRoom).snapshot.tokens.find(t => t.name === 'ZZ Test Tamsin').hidden = false; T.SyncManager.broadcastNow({ includeMap: false }); }); await wait(A, 400);
  chk('B14-T5', 'Unknown things, a watcher without a hero, a hidden hero and the TV set nothing off; a watcher has no tavern buttons', bad === 0 && hid === 0 && !watcherSees, { bad, hid, watcherSees });
  // A late joiner gets none of it; the TV shows it; less motion
  await send(A, { kind: 'wr-tap', what: 'fire' }); const Y = await join(b, code, 'ZZ Test Late'); const late = await sent(Y); await close(Y, X);
  const tv = await openPage(dm.__ctx, '#player', 'TV'); await wait(tv, 1200); await send(A, { kind: 'wr-tap', what: 'cheers' }); await wait(tv, 400); const onTv = await fxOf(tv); const tvBar = await tv.evaluate(() => { const e = document.getElementById('tavern-bar'); return Boolean(e && e.offsetParent); }); await tv.close();
  await B.emulateMedia({ reducedMotion: 'reduce' }); await wait(A, 1200); await send(A, { kind: 'wr-tap', what: 'fire' }); await wait(B, 300); const f1 = await patch(B, 350, 105, 5); await wait(B, 500); const f2 = await patch(B, 350, 105, 5); await wait(B, 1600); const f3 = await patch(B, 350, 105, 5); await B.emulateMedia({ reducedMotion: null });
  chk('B14-T6', 'A late joiner gets no old effect; the Player TV shows effects but no buttons; with less motion the fire changes without moving, then goes back', late === 0 && onTv.length === 1 && !tvBar && f1 === f2 && Math.abs(f3 - f1) > 5, { late, onTv, tvBar, f: [f1, f2, f3] });
  // Tavern extras off, by the DM's own switch
  await dm.evaluate(() => window.__T.OnlineRoom.openModal('host')); await wait(dm, 300);
  const sw = await dm.evaluate(() => { const e = document.getElementById('wr-extras'); if (!e) return { h: 0, on: false }; return { h: e.closest('label').getBoundingClientRect().height, on: e.checked }; });
  await L.shot(dm, 'b14-extras-switch-1440'); await dm.click('#wr-extras', { timeout: 1500 }).catch(() => {}); await wait(dm, 500); await dm.evaluate(() => window.__T.OnlineRoom.closeModal());
  const shown = (p) => p.evaluate(() => { const e = document.getElementById('btn-tavern-cheers'); return Boolean(e && e.offsetParent); });
  const off = { cheers: await shown(A) || await shown(B) }; n0 = await sent(B); await tapAt(A, FIRE[0], FIRE[1]); await send(A, { kind: 'wr-tap', what: 'fire' }); await wait(A, 400); off.fx = (await sent(B)) - n0;
  await tapAt(A, 175, 770); off.door = (await room(dm)).obs.find(o => o.type === 'door').open;
  const kept = await dm.evaluate(() => window.localStorage.getItem('arcanetable_tavern_extras_v1')); await dm.evaluate(() => { const T = window.__T; T.WaitingRoom.setExtras && T.WaitingRoom.setExtras(true); }); await wait(A, 500); off.back = await shown(A);
  chk('B14-T7', 'Tavern extras off: no Cheers! button, taps sent by hand do nothing, the door still works; remembered, and back on again', sw.on && sw.h >= 44 && !off.cheers && off.fx === 0 && off.door && kept === '0' && off.back, { sw, off, kept });
  // An ordinary live scene
  await dm.evaluate(() => { const S = window.__T.SceneManager; delete S.scenes.find(s => s.waitingRoom).waitingRoom; window.__T.SyncManager.broadcastNow({ includeMap: false }); }); await wait(A, 1200); n0 = await sent(B);
  await send(A, { kind: 'wr-tap', what: 'fire' }); await tapAt(A, FIRE[0], FIRE[1]);
  chk('B14-T8', 'On an ordinary scene: nothing sent, no tavern buttons', (await sent(B)) === n0 && !(await shown(A)), { n: [n0, await sent(B)] });
  await close(A, B, dm);
}

// ---------- I'm ready ----------
const readyBox = (dm) => dm.evaluate(() => {
  const e = document.getElementById('wr-ready'); if (!e || !e.offsetParent) return null;
  const a = e.getBoundingClientRect(), s = document.getElementById('btn-send-scene-live').getBoundingClientRect(), n = document.getElementById('wr-ready-n').getBoundingClientRect();
  const bar = (e.closest('#prep-bar') || document.getElementById('scenebar')).getBoundingClientRect();
  return { text: e.innerText.replace(/\s+/g, ' ').trim(), full: e.title, inView: a.left >= 0 && a.right <= innerWidth && n.width > 0 && a.top >= bar.top - 1 && a.bottom <= bar.bottom + 1, clear: s.width === 0 || a.right <= s.left + 1 || a.left >= s.right - 1, sendIn: s.width === 0 || s.right <= innerWidth };
});
const pressReady = async (p) => { await p.click('#btn-tavern-ready', { timeout: 1500 }).catch(() => {}); await wait(p, 700); };
const readyBtn = (p) => p.evaluate(() => { const e = document.getElementById('btn-tavern-ready'); return e && e.offsetParent ? { t: e.textContent.trim(), on: e.getAttribute('aria-pressed'), h: e.getBoundingClientRect().height } : null; });
const ticked = (p) => p.evaluate(() => window.__T.State.tokens.filter(t => t.wrReady).map(t => t.name).sort());
const has = (b, ...bits) => Boolean(b) && bits.every(x => b.text.includes(x) || b.full.includes(x));

async function sectionY(b) {
  for (const [vp, opts] of [[1440, DESK], [390, PHONE]]) {
    const code = `TAVY-${vp}-K7QM`; const dm = await dmPage(b, code, { ctxOpts: opts });
    const none = await readyBox(dm);
    const [A, B] = await Promise.all([join(b, code, W, PHONE), join(b, code, LUX, opts)]); await wait(dm, 500);
    const r0 = await readyBox(dm); const b0 = await readyBtn(A);
    await pressReady(A); const r1 = await readyBox(dm), b1 = await readyBtn(A), t1 = [await ticked(A), await ticked(B)];
    await L.shot(dm, `b14-ready-dm-${vp}`); await L.shot(A, `b14-ready-player-390-dm${vp}`); if (vp === 1440) await L.shot(B, 'b14-ready-player-1440');
    await pressReady(A); const r2 = await readyBox(dm), t2 = await ticked(B);
    chk(`B14-Y1@${vp}`, 'Two players, one ready: 1 of 2 and the other named, beside Send to players without covering it; a tick on the hero for everyone; tap again to undo', !none && has(r0, '0 of 2 ready') && b0 && b0.t === "I'm ready" && b0.h >= 44 && has(r1, '1 of 2 ready', LUX) && !r1.full.includes(W) && r1.inView && r1.clear && r1.sendIn && b1.on === 'true' && b1.t === 'Ready (tap to undo)' && t1.every(t => JSON.stringify(t) === JSON.stringify([W])) && has(r2, '0 of 2 ready') && !t2.length, { none, r0, b0, r1, b1, t1, r2, t2 });
    if (vp === 1440) {
      // Trouble 4: a ready player loses the connection and comes back
      await pressReady(A); await A.reload(); await A.waitForFunction(() => window.__T && window.__T.State && window.__T.State.tokens.some(t => t.name === 'ZZ Test Tamsin'), null, { timeout: 20000 }); await wait(A, 2500);
      const back = await readyBox(dm), bBack = await readyBtn(A);
      chk('B14-Y2', 'A ready player who reloads is counted once and still ticked', has(back, '1 of 2 ready', LUX) && bBack && bBack.on === 'true', { back, bBack });
      // A Co-DM and the TV don't count; a watcher doesn't either
      const tv = await openPage(dm.__ctx, '#player', 'TV'); const X = await join(b, code, ''); await wait(dm, 700); const c0 = await readyBox(dm); const xBtn = await readyBtn(X); const tvBtn = await readyBtn(tv);
      await dm.evaluate(async () => { const T = window.__T; await T.CoDm.grant(T.OnlineRoom.connections.find(c => T.RoomPlayers.nameFor(c) === 'ZZ Test Lux')); }); await wait(dm, 600); const c1 = await readyBox(dm);
      await dm.evaluate(() => { const T = window.__T; T.CoDm.revoke(T.CoDm.grants[0].id); }); await wait(dm, 600); const c2 = await readyBox(dm); await tv.close();
      chk('B14-Y3', 'The Player TV, a watcher and a Co-DM are not counted', has(c0, '1 of 2 ready') && !xBtn && !tvBtn && has(c1, '1 of 1 ready') && !c1.full.includes(LUX) && has(c2, '1 of 2 ready', LUX), { c0, xBtn, tvBtn, c1, c2 });
      // Made-up requests
      const n0 = await readyBox(dm); await send(X, { kind: 'wr-ready', on: true }); for (const on of ['false', 0, null, {}, undefined]) await send(A, { kind: 'wr-ready', on });
      await dm.evaluate(() => { const T = window.__T; T.SyncManager.handleIncoming({ type: 'player-action', action: { kind: 'wr-ready', on: true }, __vttSync: true, senderId: 'tv' }, null, null); }); await wait(dm, 500);
      // Extras off: ready still works
      await dm.evaluate(() => window.__T.WaitingRoom.setExtras(false)); await wait(B, 500); const bOff = await readyBtn(B); await pressReady(B); const both = await readyBox(dm); await dm.evaluate(() => window.__T.WaitingRoom.setExtras(true)); await wait(B, 400);
      chk('B14-Y4', "A watcher's or made-up request changes nothing; I'm ready works with extras off; all ready says so", n0.text === c2.text && bOff && has(both, '2 of 2 ready') && !/Waiting for/.test(both.full), { n0, c2, bOff, both });
      // Leaving drops from the total
      await B.evaluate(() => window.__T.OnlineRoom.disconnect()); await wait(dm, 900); const left = await readyBox(dm);
      chk('B14-Y5', 'A player who leaves drops out of the count', has(left, '1 of 1 ready') && !left.full.includes(LUX), left);
      const saved = await dm.evaluate(() => { const T = window.__T; T.SceneManager.captureCurrentIntoActive(); return JSON.stringify(T.SceneManager.scenes).includes('wrReady'); });
      await switchTo(dm, 'Waiting Room'); await wait(dm, 400); const onRoom = await readyBox(dm); await L.shot(dm, 'b14-ready-dm-on-room-1440'); await switchTo(dm, SECRET);
      const B2 = await join(b, code, 'ZZ Test Ash'); await wait(dm, 500);
      chk('B14-Y6', "The count also shows with the DM on the room; ticks aren't written into the scene", has(onRoom, '1 of 1 ready') && !saved, { onRoom, saved });
      // Send works with someone missing, and clears the ticks
      await A.evaluate(() => { window.__rx = []; }); await dm.click('#btn-send-scene-live'); await wait(dm, 600);
      if (await dm.evaluate(() => document.getElementById('party-spot-banner').classList.contains('visible'))) { const q = await screenOf(dm, 700, 300); await dm.mouse.click(q.x, q.y); await wait(dm, 1500); }
      const live = await dm.evaluate(() => window.__T.SceneManager.getLiveScene().name); const after = { box: await readyBox(dm), ticks: await ticked(A), rx: await count(A, '\\"wrReady\\"'), tav: await count(A, '\\"tavern\\"'), btn: await readyBtn(A), here: await A.evaluate(() => window.__T.State.tokens.some(t => t.name === 'ZZ Test Tamsin')) };
      await switchTo(dm, 'Waiting Room'); await dm.click('#btn-send-scene-live'); await wait(dm, 1200); const again = await readyBox(dm);
      chk('B14-Y7', 'Send to players works whatever the count; the ticks clear, and nothing about them or the tavern reaches the next map', live === SECRET && !after.box && !after.ticks.length && after.rx === 0 && after.tav === 0 && !after.btn && after.here && has(again, '0 of 2 ready'), { live, after, again });
      // Hosting again clears them too
      await pressReady(A); const y0 = await readyBox(dm); await dm.evaluate((c) => window.__T.OnlineRoom.hostRoom(c), code); await wait(dm, 900); const cleared = await dm.evaluate(() => window.__T.WaitingRoom._ready.size);
      chk('B14-Y8', 'Ticks clear when hosting starts', has(y0, '1 of 2 ready') && cleared === 0, { y0, cleared });
      await close(B2, X);
    } else {
      // Undone at 0 of 2 the DM still sends
      await dm.click('#btn-send-scene-live'); await wait(dm, 600); const ask = await dm.evaluate(() => document.getElementById('party-spot-banner').classList.contains('visible'));
      chk('B14-Y7@390', 'On a phone the DM can press Send to players beside the count, at 0 of 2', ask, { ask });
    }
    await close(A, B, dm);
  }
}

// ---------- a page that hasn't been reloaded, on either side ----------
async function sectionV(b) {
  // The live version before the tavern, as the player, with a new DM page
  const dm = await dmPage(b, 'TAVV-4821-K7QM'); const O = await join(b, 'TAVV-4821-K7QM', W, PHONE, OLD); const N = await join(b, 'TAVV-4821-K7QM', LUX);
  const old = await O.evaluate(() => ({ w: window.__T.State.map.width, obs: window.__T.State.obstacles.length, isOld: !window.__T.WaitingRoom.isTavern, bar: Boolean(document.getElementById('tavern-bar')) }));
  await put(dm, W, 175, 735); await wait(O, 500); await drag(O, { x: 175, y: 735 }, { x: 175, y: 805 }); const shut = near(await tokOf(dm, W), 175, 735);
  await tapAt(O, 175, 770); const open = (await room(dm)).obs.find(o => o.type === 'door').open; await drag(O, { x: 175, y: 735 }, { x: 175, y: 805 }); const inside = near(await tokOf(dm, W), 175, 805) && near(await mine(N, W), 175, 805);
  await tapAt(N, FIRE[0], FIRE[1]); await pressReady(N); const box = await readyBox(dm); const still = await mine(O, W);
  chk('B14-V1', 'An older player page with a new DM page: sees the room, is stopped by the shut door, opens it and walks in; others\' taps and ticks do it no harm', old.isOld && !old.bar && old.w === 700 && old.obs === 6 && shut && open && inside && has(box, '1 of 2 ready', W) && near(still, 175, 805), { old, shut, open, inside, box, still });
  await close(O, N, dm);
  // A new player page with the old DM page: the plain room, as it was
  const od = await dmPage(b, 'TAVW-4821-K7QM', { base: OLD }); const P = await join(b, 'TAVW-4821-K7QM', W, PHONE);
  const st = await P.evaluate(() => { const e = document.getElementById('tavern-bar'); return { w: window.__T.State.map.width, bar: Boolean(e && e.offsetParent) }; });
  const a = await mine(P, W); await drag(P, a, { x: a.x + 140, y: a.y }); const moved = await od.evaluate(n => { const S = window.__T.SceneManager; const t = S.scenes.find(s => s.waitingRoom).snapshot.tokens.find(t => t.name === n); return { x: t.x, y: t.y }; }, W);
  await send(P, { kind: 'wr-tap', what: 'fire' }); await send(P, { kind: 'wr-ready', on: true }); await wait(P, 400);
  chk('B14-V2', 'A new player page with an older DM page: the plain room, moving works, no tavern buttons', st.w === 1120 && !st.bar && near(moved, a.x + 140, a.y), { st, a, moved });
  await close(P, od);
}

// ---------- a hero from Herobinder waits, taps, gets ready and is sent to a map ----------
async function sectionH(b) {
  await ctl('reset'); await ctl('addHero', { id: 'h_zz', name: 'ZZ Test Hild', set: { hp: 17, max: 25, temp: 3, ac: 15, speed: 30, darkvision: 0 } });
  const code = 'TAVH-4821-K7QM'; const dm = await dmPage(b, code, { ctxOpts: { viewport: { width: 1024, height: 768 } } });
  await dm.evaluate(async () => { await window.__T.CharForge.createTable('ZZ Test table'); });
  await ctl('join', { hero: 'h_zz' }); const { ticket } = await ctl('ticket', { hero: 'h_zz' });
  const cx = await L.newContext(b, { plainStart: true, nameWindow: true, viewport: { width: 1024, height: 768 } }); const P = await openPage(cx, `#room=${code}&t=${ticket}`, 'Hild'); P.__ctx = cx;
  await P.waitForFunction(() => window.__T.State.tokens.some(t => t.name === 'ZZ Test Hild') && window.__T.RoomPlayers.me.heroes.length, null, { timeout: 25000 }); await wait(P, 800);
  const n0 = (await ctl('log')).filter(x => /_(hp|condition|undo|initiative)$/.test(x.name)).length;
  const hero = async () => (await ctl('state')).heroes.h_zz; const h0 = await hero(), t0 = await tokOf(dm, 'ZZ Test Hild');
  await P.click('#btn-tavern-cheers'); await wait(P, 1200); await tapAt(P, FIRE[0], FIRE[1]); await pressReady(P); await put(dm, 'ZZ Test Hild', 175, 735); await wait(P, 400); await tapAt(P, 175, 770); await drag(P, { x: 175, y: 735 }, { x: 175, y: 805 });
  const tick = [await ticked(P), await readyBtn(P)]; await L.shot(P, 'b14-open-player-1024'); await L.shot(dm, 'b14-ready-dm-1024');
  const box = await readyBox(dm), t1 = await tokOf(dm, 'ZZ Test Hild'); const layout = await P.evaluate(() => { const r = (id) => document.getElementById(id).getBoundingClientRect(); const a = r('tavern-bar'), d = r('map-dock'); return { clear: a.left >= d.right || a.top >= d.bottom || a.bottom <= d.top, in: a.right <= innerWidth && a.bottom <= innerHeight }; });
  await dm.click('#btn-send-scene-live'); await wait(dm, 600); const q = await screenOf(dm, 700, 300); await dm.mouse.click(q.x, q.y); await wait(dm, 4500);
  const t2 = await dm.evaluate(() => { const T = window.__T; const t = T.State.tokens.filter(t => t.cfHero === 'h_zz'); return { n: t.length, hp: t[0] && t[0].hp, max: t[0] && t[0].maxHp, st: t[0] && t[0].statuses, live: T.SceneManager.getLiveScene().name }; });
  const h1 = await hero(); const n1 = (await ctl('log')).filter(x => /_(hp|condition|undo)$/.test(x.name)).length; const rx = await P.evaluate(() => /cfHero|joinHold/.test(JSON.stringify(window.__rx)));
  chk('B14-H1', 'A Herobinder hero joins the tavern, taps, gets ready, opens the door and is sent to a map: HP, conditions and the sheet are untouched, no link data reaches the player', has(box, '1 of 1 ready') && tick[0].length === 1 && tick[1].on === 'true' && near(t1, 175, 805) && t0.hp === 17 && t2.n === 1 && t2.live === SECRET && t2.hp === 17 && t2.max === 25 && !t2.st.length && JSON.stringify(h0) === JSON.stringify(h1) && n1 === 0 && n0 === 0 && !rx, { box, tick, t1, t2, n: [n0, n1], rx });
  chk('B14-H2', "At 1024 the player's buttons are on screen and clear of the dock; the DM's count is clear of Send to players", layout.clear && layout.in && box && box.inView && box.clear, { layout, box });
  await close(P, dm); await ctl('reset');
}

// ---------- B14b: shut doors and windows as players see them, on an ordinary map ----------
// One of each kind at four angles; lighting on, so seen, faded and unexplored ones all count
const PORTALS = []; ['door', 'window', 'shutter'].forEach((k, r) => [0, 90, 35, 145].forEach((deg, c) => { const x = 210 + c * 210, y = 140 + r * 210, a = deg * Math.PI / 180; PORTALS.push({ id: `${k}_${deg}`, type: k === 'door' ? 'door' : 'window', opaque: k === 'shutter', x1: x - 35 * Math.cos(a), y1: y - 35 * Math.sin(a), x2: x + 35 * Math.cos(a), y2: y + 35 * Math.sin(a), open: false, locked: false, secret: false, seen: true }); }));
const setPortals = (p) => p.evaluate((list) => {
  const T = window.__T; const S = T.State; S.obstacles = list.map(o => ({ thickness: null, ...o })); S.lighting.enabled = true; S.lighting.globalMode = 'bright'; S.tokens = [T.TokenManager.makeTokenObject({ type: 'player', name: 'ZZ Test Tamsin', x: 1155, y: 385 })];
  T.Viewport.fitToMap(); T.FogEngine.markDirty(true); T.FogEngine.recompute(); T.Renderer.requestRender();
}, PORTALS);
// Draws the page's map twice, changing `set` in between, and says how many pixels differ
const differ = (p, set, ids = null) => p.evaluate(([set, ids]) => {
  const T = window.__T, c = document.getElementById('vtt-canvas'), g = c.getContext('2d'); const shot = () => { T.Renderer.draw(); return g.getImageData(0, 0, c.width, c.height).data.slice(); };
  const list = T.State.obstacles.filter(o => (o.type === 'door' || o.type === 'window') && (!ids || ids.includes(o.id))); const was = list.map(o => ({ ...o }));
  T.Renderer.draw(); const a = shot(); list.forEach(o => Object.assign(o, set)); const b = shot(); list.forEach((o, i) => Object.assign(o, was[i])); T.Renderer.draw();
  let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++; return n;
}, [set, ids]);
const px = (p, x, y, r) => p.evaluate(([x, y, r]) => { const T = window.__T, c = document.getElementById('vtt-canvas'); T.Renderer.draw(); const s = T.Coords.worldToScreen(x, y), k = c.width / T.Viewport.width; const d = c.getContext('2d').getImageData(Math.round((s.x - r) * k), Math.round((s.y - r) * k), Math.round(2 * r * k), Math.round(2 * r * k)).data; let brass = 0, silver = 0; for (let i = 0; i < d.length; i += 4) { const [R, G, B] = [d[i], d[i + 1], d[i + 2]]; if (R > 200 && G > 150 && B < 140 && R - B > 90) brass++; if (R > 195 && G > 205 && B > 215) silver++; } return { brass, silver }; }, [x, y, r]);
const canvasUrl = (p) => p.evaluate(() => { window.__T.Renderer.draw(); return document.getElementById('vtt-canvas').toDataURL(); });

async function sectionD(b) {
  const cx = await L.newContext(b, { plainStart: true, viewport: { width: 1440, height: 900 } }); const dm = await openPage(cx, '', 'DM'); dm.__ctx = cx;
  await setPortals(dm); await dm.evaluate(() => { const T = window.__T; T.SceneManager.captureCurrentIntoActive(); T.OnlineRoom.hostRoom('DOOR-4821-K7QM'); }); await wait(dm, 1000);
  const A = await join(b, 'DOOR-4821-K7QM', 'ZZ Test Lux', PHONE); const tv = await openPage(cx, '#player', 'TV'); await wait(tv, 1500);
  const same = {}, looks = {};
  for (const [name, p] of [['room 390', A], ['pop-out', tv]]) {
    await p.evaluate(() => window.__T.Viewport.fitToMap()); same[name] = await differ(p, { locked: true });
    looks[name] = [await px(p, 210, 140, 9), await px(p, 210, 350, 9), await px(p, 210, 560, 9)];
  }
  await tv.evaluate(() => document.getElementById('app-shell').classList.add('tv-clean-mode')); same['TV Mode'] = await differ(tv, { locked: true });
  await dm.evaluate(async () => { const T = window.__T; await T.CoDm.grant(T.OnlineRoom.connections[0]); }); await wait(A, 600); same['Co-DM'] = await A.evaluate(() => window.__T.CoDm.isCoDmClient()) ? await differ(A, { locked: true }) : 'not a Co-DM';
  same['opened by the DM'] = await differ(tv, { locked: true }, []) + await (async () => { await tv.evaluate(() => window.__T.State.obstacles.forEach(o => { o.open = true; })); const n = await differ(tv, { locked: true }); await tv.evaluate(() => window.__T.State.obstacles.forEach(o => { o.open = false; })); return n; })();
  const dmBefore = await canvasUrl(dm); const dmLock = await differ(dm, { locked: true });
  await dm.click('#btn-view-player'); await wait(dm, 500); same['Player View'] = await differ(dm, { locked: true }); looks['Player View'] = [await px(dm, 210, 140, 9), await px(dm, 210, 350, 9), await px(dm, 210, 560, 9)];
  await L.shot(dm, 'b14b-map-player-1440'); await dm.click('#btn-view-dm'); await wait(dm, 500);
  chk('B14-D1', 'A locked door, clear window or shutter looks exactly like an unlocked one, at four angles: joined player, Co-DM, pop-out, TV Mode, Player View, also when the DM opened it', Object.values(same).every(n => n === 0), same);
  chk('B14-D2', 'Shut doors carry a brass ring and shut windows silver pulls, in every player view', Object.values(looks).every(([d, w, s]) => d.brass > 8 && w.silver > 8 && s.silver > 8), looks);
  // The DM's own drawing: since the redesign the DM sees the same ring and pulls on shut ones, and a mark of its own
  // for locked, secret and open ones
  await setPortals(dm); await wait(dm, 400);
  const views = {}, marks = {}; for (const [k, set] of [['warm-up', { open: true }], ['shut', {}], ['locked', { locked: true }], ['open', { open: true }], ['secret', { secret: true }]]) { await dm.evaluate((set) => { const T = window.__T; T.State.obstacles.forEach(o => Object.assign(o, { open: false, locked: false, secret: false }, set)); T.FogEngine.markDirty(true); T.FogEngine.recompute(); }, set); views[k] = await canvasUrl(dm); if (k === 'shut') marks.shut = [await px(dm, 210, 140, 9), await px(dm, 210, 350, 9), await px(dm, 210, 560, 9)]; } delete views['warm-up'];
  chk('B14-D3', "The DM's drawing tells shut, locked, open and secret ones apart; shut ones carry the ring and the pulls there too", new Set(Object.values(views)).size === 4 && marks.shut[0].brass > 8 && marks.shut[1].silver > 8 && marks.shut[2].silver > 8 && dmLock > 200 && dmBefore.length > 1000, { different: new Set(Object.values(views)).size, marks, dmLock });
  await setPortals(dm); await dm.evaluate(() => window.__T.SyncManager.broadcastNow({ includeMap: true })); await wait(tv, 900);
  // Hidden ones stay hidden, remembered ones stay faded with their mark, open ones keep the round marker
  const vis = await tv.evaluate(() => {
    const T = window.__T, c = document.getElementById('vtt-canvas'), g = c.getContext('2d'); T.Viewport.fitToMap(); const o = T.State.obstacles.find(x => x.id === 'door_0'); const real = T.FogEngine.getPortalVisibility; const s = T.Coords.worldToScreen(210, 140), k = c.width / T.Viewport.width;
    const grab = () => { T.Renderer.draw(); return [...g.getImageData(Math.round((s.x - 9) * k), Math.round((s.y - 9) * k), Math.round(18 * k), Math.round(18 * k)).data]; }; const d = (a, b) => a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0);
    const all = T.State.obstacles; T.State.obstacles = all.filter(x => x !== o); const none = grab(); T.State.obstacles = all; T.FogEngine.getPortalVisibility = () => 'color'; const full = grab(); const out = { full: d(full, none) };
    T.FogEngine.getPortalVisibility = () => 'unexplored'; out.unexplored = d(grab(), none); T.FogEngine.getPortalVisibility = () => 'explored'; out.explored = d(grab(), none); T.FogEngine.getPortalVisibility = () => 'color';
    o.secret = true; out.secret = d(grab(), none); o.secret = false; const wall = { id: 'w', type: 'wall', x1: 100, y1: 140, x2: 320, y2: 140 }; all.push(wall); out.covered = d(grab(), none); all.pop(); T.FogEngine.getPortalVisibility = real; return out;
  });
  chk('B14-D4', 'Unexplored, secret and wall-covered ones are not drawn; a remembered one is faded, its mark too', vis.unexplored === 0 && vis.secret === 0 && vis.covered === 0 && vis.explored > 0 && vis.explored < vis.full * 0.62, vis);
  // Trying one: the message, and nothing said before
  await A.evaluate(() => { window.__rx = []; }); await dm.evaluate(() => { const T = window.__T; const get = (id) => T.State.obstacles.find(o => o.id === id); T.State.lighting.enabled = false; for (const id of ['door_0', 'window_0', 'shutter_0']) T.ObstacleManager.toggleDoorLocked(get(id)); T.SyncManager.broadcastNow({ includeMap: false }); }); await wait(A, 900);
  const chatRx = await A.evaluate(() => (window.__rx || []).filter(m => /chat-entry|chat-history/.test(JSON.stringify(m)) && /lock/i.test(JSON.stringify(m))).length); const dmLog = await dm.evaluate(() => window.__T.TableChat.entries.filter(e => /locked/.test(e.text || '')).length);
  const late = await join(b, 'DOOR-4821-K7QM', 'ZZ Test Ash'); const lateChat = await late.evaluate(() => /lock/i.test(document.getElementById('chat-panel').textContent + JSON.stringify(window.__T.TableChat.entries)));
  const s0 = await screenOf(late, 210, 140); await late.mouse.move(s0.x, s0.y); await wait(late, 300); const hover = await late.evaluate(() => [document.getElementById('viewport').className, getComputedStyle(document.getElementById('viewport')).cursor, document.getElementById('viewport').title || '']); const s1 = await screenOf(late, 420, 140); await late.mouse.move(s1.x, s1.y); await wait(late, 300); const hover2 = await late.evaluate(() => [document.getElementById('viewport').className, getComputedStyle(document.getElementById('viewport')).cursor, document.getElementById('viewport').title || '']);
  chk('B14-D5', "Locking isn't announced to players (chat, a late joiner's history, cursor or hover text); the DM still has it in their log", chatRx === 0 && !lateChat && dmLog === 3 && JSON.stringify(hover) === JSON.stringify(hover2), { chatRx, lateChat, dmLog, hover, hover2 });
  const says = async (p, x, y) => { await p.evaluate(() => { document.getElementById('toast').textContent = ''; }); await tapAt(p, x, y); return toastOf(p); };
  const m = { here: [await says(A, 210, 140), await says(A, 210, 350), await says(A, 210, 560)] };
  await dm.click('#btn-new-scene'); await wait(dm, 1200); m.away = [await says(late, 210, 140), await says(late, 210, 350), await says(late, 210, 560)];
  const still = await dm.evaluate(() => window.__T.SceneManager.getLiveScene().snapshot.obstacles.filter(o => o.open).length);
  chk('B14-D6', 'Trying a locked one says exactly "The door is locked" or "The window is locked", also while the DM is on another scene, and it stays shut', [m.here, m.away].every(l => JSON.stringify(l) === JSON.stringify(['The door is locked', 'The window is locked', 'The window is locked'])) && still === 0, { m, still });
  await tv.close(); await close(A, late, dm);
}

// ---------- B14b: signs, the ready tick, the first view of the tavern ----------
const TABLET = { viewport: { width: 1024, height: 768 } };
const signPx = (p) => p.evaluate(() => { const T = window.__T, c = document.getElementById('vtt-canvas'), g = c.getContext('2d'); T.Renderer.draw(); const k = c.width / T.Viewport.width; return [[175, 722], [372, 875]].map(([x, y]) => { const a = T.Coords.worldToScreen(x - 40, y - 14), b = T.Coords.worldToScreen(x + 40, y + 14); const d = g.getImageData(Math.round(a.x * k), Math.round(a.y * k), Math.round((b.x - a.x) * k), Math.round((b.y - a.y) * k)).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 215 && d[i + 1] > 195 && d[i + 2] > 150 && d[i] - d[i + 2] < 90) n++; return n > 25; }); });
async function sectionS(b) {
  const code = 'TAVS-4821-K7QM'; const dm = await dmPage(b, code); const A = await join(b, code, W, PHONE); const tv = await openPage(dm.__ctx, '#player', 'TV'); await wait(tv, 1200);
  const art = await A.evaluate(() => { const m = window.__T.State.map; return [m.width, m.height, m.image.naturalWidth, m.image.naturalHeight]; });
  const redone = await dm.evaluate(() => { const T = window.__T, W = T.WaitingRoom; const mk = (tavern, dataUrl) => { const snapshot = W.makeSnapshot(); snapshot.map.dataUrl = dataUrl; snapshot.tokens = [{ id: 'keep' }]; const sc = { id: 'x', waitingRoom: true, tavern, snapshot }; W.upgradePlain(sc); return [/^data:image\/webp/.test(snapshot.map.dataUrl), snapshot.tokens.length]; }; return [mk(1, 'data:image/png;base64,AA'), mk(1, 'https://example.com/own.png'), mk(0, 'data:image/png;base64,AA')]; });
  chk('B17-art', "The tavern's picture is twice as sharp as its map; a tavern saved with the old picture gets the new one and keeps what's in it, anything else is left alone", JSON.stringify(art) === '[700,980,1400,1960]' && JSON.stringify(redone) === '[[true,1],[false,1],[false,1]]', { art, redone });
  await put(dm, W, 385, 595); await wait(A, 400); const r = {}; r.shut = [await signPx(A), await signPx(tv)];
  const geo = await A.evaluate(() => { const T = window.__T, W = T.WaitingRoom; if (!W.signBoxes) return null; const t = W.TAVERN.table2 || [490, 840]; const stools = [[-62, 0], [62, 0], [0, -62], [0, 62]].map(([a, b]) => [t[0] + a, t[1] + b, 25]); const mugs = W.TAVERN.things.filter(x => Math.hypot(x.x + x.w / 2 - t[0], x.y + x.h / 2 - t[1]) < 40).length; const boxes = W.signBoxes(document.getElementById('vtt-canvas').getContext('2d')); const gap = Math.min(...boxes.flatMap(q => stools.map(([x, y, rr]) => Math.hypot(Math.max(q.x - x, 0, x - q.x - q.w), Math.max(q.y - y, 0, y - q.y - q.h)) - rr))); return { boxes, gap, mugs, px: 23 * T.State.camera.zoom, inside: boxes.every(q => q.x >= 0 && q.x + q.w <= 700) }; });
  await setObs(dm, 'door', { open: true }); await wait(A, 500); r.doorOpen = [await signPx(A), await signPx(tv)]; await setObs(dm, 'window', { open: true }); await wait(A, 500); r.bothOpen = [await signPx(A), await signPx(tv)];
  await setObs(dm, 'door', { open: false }); await setObs(dm, 'window', { open: false }); await dm.evaluate(() => window.__T.WaitingRoom.setExtras(false)); await wait(A, 500); r.extrasOff = [await signPx(A), await signPx(tv)];
  const want = { shut: [true, true], doorOpen: [false, true], bothOpen: [false, false], extrasOff: [true, true] };
  chk('B14-S1', 'Each sign shows only while its own door or window is shut, comes back when it shuts, and stays with extras off (player and TV)', Object.entries(want).every(([k, v]) => r[k].every(x => JSON.stringify(x) === JSON.stringify(v))), r);
  chk('B14-S2', 'The signs are clear of the stools and on the map; about 11 px lettering at 390; the table took its mugs along', geo && geo.gap > 3 && geo.inside && geo.px > 10 && geo.px < 13 && geo.mugs === 2, geo);
  // Not a tap target, not an obstacle, under the tokens
  const o0 = (await room(dm)).obs.length; await put(dm, W, 315, 875); await wait(A, 400); await drag(A, { x: 315, y: 875 }, { x: 385, y: 875 }); const walked = near(await tokOf(dm, W), 385, 875); const covered = await A.evaluate(() => { const T = window.__T, W = T.WaitingRoom, c = document.getElementById('vtt-canvas'), k = c.width / T.Viewport.width; const a = T.Coords.worldToScreen(367, 857), z = T.State.camera.zoom; const grab = () => { T.Renderer.draw(); return [...c.getContext('2d').getImageData(Math.round(a.x * k), Math.round(a.y * k), Math.round(36 * z * k), Math.round(36 * z * k)).data].join(); }; const on = grab(), was = W.drawSigns; W.drawSigns = () => {}; const off = grab(); W.drawSigns = was; return on === off; });
  await put(dm, W, 385, 595); await wait(A, 400); const n0 = await count(dm, 'player-action'); await tapAt(A, 130, 722); await tapAt(A, 400, 875); const quietTap = (await count(dm, 'player-action')) === n0;
  await switchTo(dm, 'Waiting Room'); const onRoom = await signPx(dm); await switchTo(dm, SECRET); const elsewhere = await signPx(dm);
  const side = await A.evaluate(() => { const T = window.__T, z = T.State.camera.zoom; T.State.camera.zoom = 0.42; const h = T.ObstacleManager.hitTestDoorBadge; const f = (x, y) => h.call(T.ObstacleManager, x, y, { includeBody: true })?.type || null; const r = [f(280, 875), f(280, 893), f(319, 875)]; T.State.camera.zoom = z; return r; });
  chk('B14-S4', 'Zoomed far out, a press on a window or its pulls reaches it, and one on a hero beside it does not', JSON.stringify(side) === '["window","window",null]', side);
  chk('B14-S3', "Heroes walk over a sign and stand on top of it, tapping one does nothing; the DM sees them in the room only", walked && covered && quietTap && o0 === 6 && onRoom.every(Boolean) && !elsewhere.some(Boolean), { walked, covered, quietTap, onRoom, elsewhere });
  await tv.close(); await close(A, dm);
}

async function sectionK(b) {
  const out = {};
  for (const [vp, opts] of [[390, PHONE], [1024, TABLET], [1440, DESK]]) {
    const code = `TAVK-${vp}-K7QM`; const dm = await dmPage(b, code, { ctxOpts: DESK }); const A = await join(b, code, W, opts); await pressReady(A);
    const at = async (label, spots, conds) => {
      const r = await A.evaluate(([spots, conds]) => {
        const T = window.__T, R = T.Renderer; const me = T.State.tokens[0]; const names = ['Tamsin', 'Lux', 'Brom', 'Ash', 'Mo', 'Cara', 'Finn', 'Isolde', 'Bartholomew'];
        T.State.tokens = spots.map(([x, y], i) => ({ ...me, id: i ? 'zz' + i : me.id, name: 'ZZ Test ' + names[i], label: ['WM', 'LU', 'MW', 'AS', 'MO', 'CA', 'FI', 'IS', 'BA'][i], x, y, wrReady: true, statuses: conds.slice(0, (i % (conds.length + 1))) }));
        T.Viewport.fitToMap(); R.draw(); const invZ = 1 / T.State.camera.zoom; const ticks = R._ticks || []; const bad = []; const hit = (c, x, y, w, h) => Math.hypot(Math.max(x - c.x, 0, c.x - x - w), Math.max(y - c.y, 0, c.y - y - h)) < c.r - 0.6;
        for (const c of ticks) {
          const tok = T.State.tokens.find(t => t.id === c.id); if (!tok) continue; if (Math.abs(c.x - tok.x) + c.r > 35.6 || Math.abs(c.y - tok.y) + c.r > 35.6) bad.push([tok.name, 'outside its square']);
          const g = document.getElementById('vtt-canvas').getContext('2d'); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.font = `700 ${Math.max(10, 30.8 * 0.72)}px "Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif`; const w = g.measureText(tok.label).width; g.restore(); if (hit(c, tok.x - w / 2, tok.y - 8, w, 17)) bad.push([tok.name, 'initials']);
          for (const t of T.State.tokens) { const bw = Math.max(54.6, 36 * invZ), bh = Math.max(5 * invZ, Math.min(8 * invZ, 7.7)); if (hit(c, t.x - bw / 2, t.y - 30.8 - bh - 5 * invZ, bw, bh)) bad.push([tok.name, 'health bar of ' + t.name]); for (const q of R.statusSpots(t, t.x, t.y)) if (Math.hypot(q.x - c.x, q.y - c.y) < c.r + q.r - 0.6) bad.push([tok.name, 'condition of ' + t.name]); }
        }
        return { n: ticks.length, bad, px: ticks[0] ? Math.round(ticks[0].r * 2 * T.State.camera.zoom * 10) / 10 : 0 };
      }, [spots, conds]); await L.shot(A, `b14b-ready-${label}-${vp}`); out[`${label}@${vp}`] = r; return r.n === spots.length && !r.bad.length;
    };
    const grid = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) grid.push([315 + c * 70, 455 + r * 70]);
    const ok = [await at('two', [[385, 595], [455, 595]], []), await at('seven', [0, 1, 2, 3, 4, 5, 6].map(i => [105 + i * 70, 595]), []), await at('nine', grid, []), await at('conditions', grid, ['Prone', 'Poisoned'])];
    out[`ok@${vp}`] = ok; await close(A, dm);
  }
  chk('B14-K1', "The ready tick stays in its own hero's square, off every hero's initials, health bar and conditions: two and seven side by side, a full 3 x 3, and with conditions, at 390, 1024 and 1440", [390, 1024, 1440].every(v => out[`ok@${v}`].every(Boolean)), out);
}

const roomFit = (p) => p.evaluate(() => { const T = window.__T, r = document.querySelector('.viewport').getBoundingClientRect(); const a = T.Coords.worldToScreen(0, 0), b = T.Coords.worldToScreen(700, 980); const q = { l: r.left + a.x, t: r.top + a.y, r: r.left + b.x, b: r.top + b.y }; const over = (id) => { const e = document.getElementById(id); if (!e || !e.offsetParent) return false; const o = e.getBoundingClientRect(); return o.left < q.r && o.right > q.l && o.top < q.b && o.bottom > q.t; }; return { in: q.l >= r.left && q.t >= r.top && q.r <= r.right && q.b <= r.bottom, dock: innerWidth > 768 && over('map-dock'), bar: over('tavern-bar'), h: Math.round(q.b - q.t), shown: Boolean(document.getElementById('tavern-bar').offsetParent) }; });
async function sectionF(b) {
  const res = {}; const cam = (p) => p.evaluate(() => { const c = window.__T.State.camera; return [c.x, c.y, c.zoom]; });
  for (const [vp, opts] of [[390, PHONE], [1024, TABLET], [1440, DESK]]) {
    const code = `TAVF-${vp}-K7QM`; const dm = await dmPage(b, code, { ctxOpts: DESK }); const A = await join(b, code, W, opts); await wait(A, 600); const f = await roomFit(A); await L.shot(A, `b14b-shut-${vp}`);
    await setObs(dm, 'door', { open: true }); await setObs(dm, 'window', { open: true }); await wait(A, 500); await L.shot(A, `b14b-open-${vp}`);
    // The player moves the view: a tick, a full resend of the same room and a door leave it alone
    await drag(A, { x: 560, y: 720 }, { x: 500, y: 680 }); const c0 = await cam(A); await pressReady(A); await dm.evaluate(() => window.__T.SyncManager.broadcastNow({ includeMap: true, includeFog: true })); await wait(A, 900); await setObs(dm, 'door', { open: false }); await wait(A, 400); const c1 = await cam(A);
    // Another map: the usual fit
    await dm.evaluate(() => { const T = window.__T; T.State.lighting.enabled = false; T.SceneManager.setLiveScene(T.SceneManager.activeSceneId); }); await wait(A, 1200);
    const other = await A.evaluate(() => { const T = window.__T, V = T.Viewport, S = T.State; const z = Math.min((V.width - 72) / S.map.width, (V.height - 72) / S.map.height); return [S.map.width, Math.abs(S.camera.zoom - z) < 1e-6, Math.abs(S.camera.x - (V.width - S.map.width * z) / 2) < 0.01, Math.abs(S.camera.y - (V.height - S.map.height * z) / 2) < 0.01]; });
    res[vp] = { f, kept: JSON.stringify(c0) === JSON.stringify(c1), other }; await close(A, dm);
  }
  chk('B14-F1', "A player's first view shows the whole tavern above the toolbar and the ready buttons, at 390, 1024 and 1440", Object.values(res).every(x => x.f.in && x.f.shown && !x.f.dock && !x.f.bar && x.f.h > 300), res);
  chk('B14-F2', "A view the player moved is never moved back (a tick, a door, the room sent again); other maps fit as before", Object.values(res).every(x => x.kept && x.other.slice(1).every(Boolean) && x.other[0] === 1400), res);
}

// ---------- B15: shut doors, windows and walls hold on every map ----------
async function sectionW(b) {
  const cx = await L.newContext(b, { plainStart: true, ...DESK }); const dm = await openPage(cx, '', 'DM'); dm.__ctx = cx;
  await dm.evaluate(() => window.__T.OnlineRoom.hostRoom('HOLD-4821-K7QM')); await wait(dm, 900);
  // A sealed five-sided room at odd angles: door, locked door, window, wall, invisible wall. A hero walks at random
  // (one to three legs, a third of the targets a hair from a side); point-in-polygon says if it ever got out.
  await dm.evaluate(() => {
    const T = window.__T, S = T.State; S.lighting.enabled = false; S.map.width = 1400; S.map.height = 980;
    const P = window.__poly = [[350, 210], [770, 245], [905, 560], [560, 805], [245, 610]]; const kinds = [['door', false], ['door', true], ['window', false], ['wall', false], ['invisible', false]];
    window.__sides = P.map((a, i) => T.ObstacleManager.make({ id: 's' + i, type: kinds[i][0], locked: kinds[i][1], x1: a[0], y1: a[1], x2: P[(i + 1) % 5][0], y2: P[(i + 1) % 5][1], seen: true }));
    window.__in = (x, y) => { let c = false; for (let i = 0, j = 4; i < 5; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
    window.__rng = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    window.__walk = (seed, n, move, start = { x: 560, y: 490 }) => {
      const r = window.__rng(seed); let at = { ...start }, out = 0, near = 99, moved = 0;
      const aim = () => { if (r() > 0.33) return { x: r() * 1400, y: r() * 980 }; const o = window.__sides[Math.floor(r() * 5)], u = r(), L = Math.hypot(o.x2 - o.x1, o.y2 - o.y1), h = (r() < 0.5 ? -1 : 1) * Math.pow(10, -r() * 9); return { x: o.x1 + u * (o.x2 - o.x1) - h * (o.y2 - o.y1) / L, y: o.y1 + u * (o.y2 - o.y1) + h * (o.x2 - o.x1) / L }; };
      for (let i = 0; i < n; i++) { const pts = [at]; const legs = 1 + Math.floor(r() * 3); for (let k = 0; k < legs; k++) pts.push(aim()); const e = move(pts); if (Math.hypot(e.x - at.x, e.y - at.y) > 1) moved++; if (!window.__in(e.x, e.y)) { out++; at = { ...start }; continue; } for (const o of window.__sides) near = Math.min(near, T.Geometry.pointToSegmentDist(e.x, e.y, o.x1, o.y1, o.x2, o.y2)); at = { x: e.x, y: e.y }; }
      return { out, near: Math.round(near * 1e4) / 1e4, moved };
    };
  });
  const drags = await dm.evaluate(() => { const T = window.__T, S = T.State; const tok = T.TokenManager.makeTokenObject({ type: 'player', name: 'ZZ Test Tamsin', x: 560, y: 490 }); S.obstacles = window.__sides; S.viewMode = 'player'; const out = {}; for (const snap of [false, true]) { S.grid.snapToGrid = snap; out[snap ? 'snap on' : 'snap off'] = window.__walk(snap ? 2 : 1, 40000, (pts) => T.Movement.resolvePath(pts, tok).finalPos); } S.grid.snapToGrid = true; S.viewMode = 'dm'; return out; });
  chk('B15-W1', '40,000 random drags with Snap off and 40,000 with Snap on: nobody leaves a sealed room, and nobody stops within half a pixel of a side', Object.values(drags).every(d => d.out === 0 && d.near >= 0.499 && d.moved > 4000), drags);
  // The DM's page checking what players' pages ask for: a move, a Co-DM's group move, and both in the tavern during prep
  const A = await join(b, 'HOLD-4821-K7QM', LUX); await dm.evaluate(async () => { const T = window.__T; await T.CoDm.grant(T.OnlineRoom.connections[0]); }); await wait(dm, 500);
  const asked = await dm.evaluate(() => {
    const T = window.__T, S = T.State, conn = T.OnlineRoom.connections[0]; const send = T.SyncManager.broadcastNow, ins = T.UI.renderInspector, toast = T.UI.showToast, log = T.CoDm.logBy, F = T.FogEngine, fog = [F.recompute, F.stampCommittedPath, F.markDirty]; F.recompute = F.stampCommittedPath = F.markDirty = () => {}; T.SyncManager.broadcastNow = T.UI.renderInspector = T.UI.showToast = T.CoDm.logBy = () => {};
    const act = (action) => T.SyncManager.handleIncoming({ type: 'player-action', action, __vttSync: true, senderId: 'zz' }, null, conn); const out = {}; const sc = T.SceneManager.scenes.find(s => s.waitingRoom); const mk = () => T.TokenManager.makeTokenObject({ type: 'player', name: 'ZZ Test Tamsin', x: 560, y: 490 });
    const run = (list, seed) => { const tok = mk(); list.push(tok); const put = (p) => { tok.x = p.x; tok.y = p.y; }; const r = [window.__walk(seed, 2500, (pts) => { put(pts[0]); const e = pts[pts.length - 1]; act({ kind: 'move-token', tokenId: tok.id, x: e.x, y: e.y, path: pts }); return { x: tok.x, y: tok.y }; }), window.__walk(seed + 1, 2500, (pts) => { put(pts[0]); const e = pts[pts.length - 1]; act({ kind: 'move-group', moves: [{ tokenId: tok.id, x: e.x, y: e.y }] }); return { x: tok.x, y: tok.y }; })]; list.splice(list.indexOf(tok), 1); return r; };
    [out.prepMove, out.prepGroup] = (() => { sc.snapshot.obstacles = window.__sides; sc.snapshot.map.width = 1400; return run(sc.snapshot.tokens, 11); })();
    S.obstacles = window.__sides; const live = T.SceneManager.liveSceneId; T.SceneManager.liveSceneId = T.SceneManager.activeSceneId; [out.move, out.group] = run(S.tokens, 21); T.SceneManager.liveSceneId = live;
    Object.assign(T.UI, { renderInspector: ins, showToast: toast }); T.SyncManager.broadcastNow = send; T.CoDm.logBy = log; [F.recompute, F.stampCommittedPath, F.markDirty] = fog; return out;
  });
  chk('B15-W2', "Moves the DM's page is asked for (a player's, a Co-DM's group, both also in the Waiting Room during prep), 2,500 each: 0 crossings", Object.values(asked).every(d => d.out === 0 && d.near >= 0.499 && d.moved > 100), asked);
  // What must still work
  const ok = await dm.evaluate(() => {
    const T = window.__T, S = T.State, M = T.Movement; const tok = T.TokenManager.makeTokenObject({ type: 'player', name: 'ZZ Test Tamsin', x: 0, y: 0 }); const go = (...p) => M.resolvePath(p.map(([x, y]) => ({ x, y })), tok).finalPos; const is = (e, x, y) => Math.hypot(e.x - x, e.y - y) < 0.01; const O = (type, x1, y1, x2, y2, open) => T.ObstacleManager.make({ type, x1, y1, x2, y2, open }); S.viewMode = 'player';
    const out = {}; for (const snap of [true, false]) { S.grid.snapToGrid = snap; const k = snap ? ' snap' : ' free';
      S.obstacles = [O('wall', 0, 420, 350, 420), O('door', 350, 420, 420, 420, true), O('wall', 420, 420, 1400, 420)];
      out['through an open one-square door' + k] = is(go([385, 385], [385, 455]), 385, 455); out['in the doorway, then on' + k] = snap || (is(go([385, 385], [385, 420]), 385, 420) && is(go([385, 420], [385, 455]), 385, 455)); out['along the wall' + k] = is(go([35, 385], [1015, 385]), 1015, 385); S.obstacles[1].open = false; out['shut again' + k] = go([385, 385], [385, 455]).y < 420; out['standing in the doorway when it shut' + k] = is(go([385, 420], [385, 455]), 385, 455) && is(go([385, 420], [385, 385]), 385, 385); }
    for (const h of [0.3, 0.01, 1e-5, 1e-8]) { out[`${h} from a wall: away`] = is(go([595, 420 - h], [595, 385]), 595, 385); out[`${h} from a wall: not through`] = go([595, 420 - h], [595, 455]).y < 420; }
    S.viewMode = 'dm'; S.grid.snapToGrid = true; S.obstacles = []; return out;
  });
  chk('B15-W3', 'Open doors, walking along a wall, one-square doors and standing in a doorway still work; a hero already a hair from a wall can walk away but not through', Object.values(ok).every(Boolean), ok);
  const round = await dm.evaluate(() => { const T = window.__T, S = T.State; const tok = T.TokenManager.makeTokenObject({ type: 'player', name: 'ZZ Test Tamsin', x: 385, y: 385 }); S.tokens.push(tok); S.obstacles = [T.ObstacleManager.make({ type: 'wall', x1: 0, y1: 420, x2: S.map.width, y2: 420 })]; const live = T.SceneManager.liveSceneId; T.SceneManager.liveSceneId = T.SceneManager.activeSceneId; T.SyncManager.handleIncoming({ type: 'player-action', action: { kind: 'move-token', tokenId: tok.id, x: 385, y: 500, path: [{ x: 385, y: 385 }, { x: -200, y: 385 }, { x: -200, y: 500 }, { x: 385, y: 500 }] }, __vttSync: true, senderId: 'zz' }, null, T.OnlineRoom.connections[0]); T.SceneManager.liveSceneId = live; return tok.y; });
  chk('B15-W4', "A path off the map's edge doesn't lead round the end of a wall", round < 420, { round });
  await close(A, dm);
}

// ---------- B15: darts ----------
const panel = (p) => p.evaluate(() => { const m = document.getElementById('darts-panel'); if (!m || !m.classList.contains('visible')) return null; const c = m.querySelector('.darts-card').getBoundingClientRect(); return { text: document.getElementById('darts-msg').textContent, throw: document.getElementById('btn-darts-throw').textContent.trim(), off: document.getElementById('btn-darts-throw').disabled, min: Math.min(...[...m.querySelectorAll('button')].map(b => b.getBoundingClientRect().height)), fits: c.left >= 0 && c.right <= innerWidth && c.top >= 0 && c.bottom <= innerHeight, focus: document.activeElement && document.activeElement.id }; });
const slate = (p) => p.evaluate(() => { const b = window.__T.WaitingRoom.bestShown && window.__T.WaitingRoom.bestShown(); return b ? `${b.score} ${b.name}` : 'Darts'; });
const slatePx = (p) => p.evaluate(() => { const T = window.__T, c = document.getElementById('vtt-canvas'), k = c.width / T.Viewport.width; T.Renderer.draw(); const a = T.Coords.worldToScreen(521, 51), z = T.State.camera.zoom; return c.getContext('2d').getImageData(Math.round(a.x * k), Math.round(a.y * k), Math.round(132 * z * k), Math.round(94 * z * k)).data.reduce((n, v, i) => n + (v * (i % 97)), 0); });
async function sectionP(b) {
  const code = 'TAVP-4821-K7QM'; const dm = await dmPage(b, code); const [A, B] = await Promise.all([join(b, code, W, PHONE), join(b, code, LUX)]); const tv = await openPage(dm.__ctx, '#player', 'TV'); await wait(tv, 1200);
  const px0 = await slatePx(B); const before = await secretScene(dm);
  // By touch at 390
  await tapAt(A, 112, 106); const p0 = await panel(A); await L.shot(A, 'b15-darts-390'); const steps = [];
  for (let i = 0; i < 3; i++) { await A.touchscreen.tap(...(await A.evaluate(() => { const r = document.getElementById('btn-darts-throw').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }))); await wait(A, 250); steps.push((await panel(A)).text); }
  const p1 = await panel(A); const total = Number((p1.text.match(/^(\d+) points/) || [])[1]); await wait(A, 500);
  chk('B15-P1', 'At 390 by touch: tapping the board opens the panel, three throws with a total after each, then "Throw again" and Close; 44 px buttons; it fits', p0 && p0.fits && p0.min >= 44 && steps.length === 3 && steps.every(t => /\d+ points?/.test(t)) && Number.isInteger(total) && p1.throw === 'Throw again' && (await slate(dm)) === (total ? `${total} ${W}` : 'Darts'), { p0, steps, p1, total, slate: await slate(dm) });
  await A.click('#btn-darts-close'); const closed = await panel(A);
  // By keyboard only at 1440
  await B.evaluate(() => document.getElementById('btn-tavern-darts').focus()); await B.keyboard.press('Enter'); await wait(B, 200); const k0 = await panel(B); await L.shot(B, 'b15-darts-1440'); for (const key of ['Space', 'Enter', 'Space']) { await B.keyboard.press(key); await wait(B, 250); } const k1 = await panel(B); const cam0 = await B.evaluate(() => JSON.stringify([window.__T.State.camera, window.__T.State.activeTool])); await B.keyboard.press('Escape'); await wait(B, 200); const k2 = await panel(B);
  await tapAt(B, 112, 106); const k3 = await panel(B); await B.keyboard.press('Escape');
  chk('B15-P2', 'By keyboard at 1440: open, throw three times, Esc closes, the map does not react; a mouse click on the board opens it too', !closed && k0 && k0.focus === 'btn-darts-throw' && k0.fits && k1.throw === 'Throw again' && !k2 && k3 && cam0.includes('select'), { closed, k0, k1, k2, k3 });
  const rings = await B.evaluate(() => { const f = window.__T.WaitingRoom.dartScore; return [[0, 0], [16, 0], [17, 0], [0, 38], [0, 39], [-59, 0], [60, 0], [0, 80], [0, 81], [78, 78]].map(([x, y]) => f(x, y)).join(); });
  chk('B15-P3', 'Rings: gold 25, green 15, red 10, cream 5, black 0', rings === '25,25,15,15,10,10,5,5,0,0', rings);
  // The best score: higher wins, a tie keeps the first, impossible or made-up totals are dropped, one result in 3 s
  await dm.evaluate(() => { window.__T.WaitingRoom._best = null; window.__T.WaitingRoom._dartsAt.clear(); }); const put3 = async (p, t, more = {}) => { await send(p, { kind: 'wr-darts', total: t, ...more }); await wait(dm, 250); return slate(dm); }; const again = () => dm.evaluate(() => window.__T.WaitingRoom._dartsAt.clear()); const log = {};
  for (const t of [70, 80, 100, -5, 12, 2.5, '25', null, [25], { valueOf: 25 }, true]) { await again(); if ((await put3(A, t)) !== 'Darts') log.bad = [...(log.bad || []), t]; }
  await again(); log.zero = await put3(A, 0); await again(); log.first = await put3(A, 40, { name: '<b>Boss</b>' }); log.tooSoon = await put3(A, 75); log.tie = await put3(B, 40); await again(); log.lower = await put3(B, 35); await again(); log.higher = await put3(B, 65);
  const X = await join(b, code, ''); await again(); log.watcher = await put3(X, 75); await wait(A, 300); log.all = [await slate(A), await slate(B), await slate(tv), await slate(X), await slate(dm)]; const drawn = (await slatePx(B)) !== px0;
  await L.shot(A, 'b15-slate-390'); await L.shot(B, 'b15-slate-1440');
  chk('B15-P4', "The slate shows the best score and the name the DM's page knows, to players, a late joiner, the TV and the DM; ties keep the first; impossible totals, a second result within 3 s and a watcher's are dropped", !log.bad && log.zero === 'Darts' && log.first === `40 ${W}` && log.tooSoon === `40 ${W}` && log.tie === `40 ${W}` && log.lower === `40 ${W}` && log.higher === `65 ${LUX}` && log.watcher === `65 ${LUX}` && log.all.every(x => x === `65 ${LUX}`) && drawn && (await secretScene(dm)) === before, { log, drawn });
  // Extras off: closed, the board does nothing, the slate says Darts
  await tapAt(A, 112, 106); const o0 = Boolean(await panel(A)); await dm.evaluate(() => window.__T.WaitingRoom.setExtras(false)); await wait(A, 500); const off = [Boolean(await panel(A)), await slate(A), await slate(tv), await slate(dm)]; await tapAt(A, 112, 106); off.push(Boolean(await panel(A))); await again(); await put3(A, 75); await dm.evaluate(() => window.__T.WaitingRoom.setExtras(true)); await wait(A, 500);
  chk('B15-P5', 'Extras off closes the panel, the board does nothing, the slate goes back to "Darts" and results are refused; on again it shows the best', o0 && JSON.stringify(off) === JSON.stringify([false, 'Darts', 'Darts', 'Darts', false]) && (await slate(A)) === `65 ${LUX}`, { o0, off, back: await slate(A) });
  // Less motion: steps instead of gliding
  const ringPos = (p) => p.evaluate(async () => { const s = new Set(); const t0 = performance.now(); while (performance.now() - t0 < 1500) { s.add(document.getElementById('darts-ring').getAttribute('transform')); await new Promise(r => requestAnimationFrame(r)); } return s.size; });
  await tapAt(A, 112, 106); const glide = await ringPos(A); await A.click('#btn-darts-close'); await A.emulateMedia({ reducedMotion: 'reduce' }); await tapAt(A, 112, 106); const stepped = await ringPos(A); await A.click('#btn-darts-throw'); const thrown = (await panel(A)).text; await A.emulateMedia({ reducedMotion: null });
  chk('B15-P6', 'With less motion the ring moves in slow steps and the game still works', glide > 20 && stepped >= 2 && stepped <= 4 && /point/.test(thrown), { glide, stepped, thrown });
  // Leaving, being sent to a map, hosting again
  await tapAt(B, 112, 106); const b0 = Boolean(await panel(B)); await B.evaluate(() => window.__T.OnlineRoom.disconnect()); await wait(B, 500); const b1 = Boolean(await panel(B));
  const a0 = Boolean(await panel(A)); await dm.evaluate(() => { const S = window.__T.SceneManager; S.setLiveScene(S.activeSceneId); }); await wait(A, 900); const a1 = Boolean(await panel(A)); const rx = await A.evaluate(() => window.__T.WaitingRoom.bestShown()); await again(); await send(A, { kind: 'wr-darts', total: 75 }); await wait(dm, 300); const kept = await dm.evaluate(() => window.__T.WaitingRoom._best.score);
  await dm.evaluate((c) => window.__T.OnlineRoom.hostRoom(c), code); await wait(dm, 800); const fresh = await dm.evaluate(() => window.__T.WaitingRoom._best);
  chk('B15-P7', 'The panel closes when the player leaves or is sent to a map, where results are refused; the best is cleared when hosting starts again', b0 && !b1 && a0 && !a1 && !rx && kept === 65 && fresh === null, { b0, b1, a0, a1, rx, kept, fresh });
  await tv.close(); await close(A, B, X, dm);
}

(async () => {
  L.setPass('b14');
  await ctl('reset');
  const b = await L.chromium.launch();
  const sections = { R: sectionR, M: sectionM, T: sectionT, Y: sectionY, V: sectionV, H: sectionH, D: sectionD, S: sectionS, K: sectionK, F: sectionF, W: sectionW, P: sectionP };
  for (const k of Object.keys(sections)) {
    if (!ONLY.includes(k)) continue;
    try { await sections[k](b); } catch (e) { chk(`B14-${k}-section`, 'The section ran to its end', false, String(e.stack || e).split('\n').slice(0, 3).join(' | ').slice(0, 400)); }
  }
  chk('B14-errors', 'No page errors on any page', !errs.length, errs.slice(0, 5));
  await b.close();
  L.save('b14');
})().catch(e => { console.error(e); L.save('b14'); process.exit(1); });
