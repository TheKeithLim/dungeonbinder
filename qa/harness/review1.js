// Code review 1: what other pages and files send is cleaned, DM updates are applied in order, the room
// comes back after the DM loses the connection server, and terrain effects can be moved on their layer.
const L = require('./lib.js');
const BASE = 'http://127.0.0.1:8765/app-cf.html', CODE = 'REVW-4821-K7QM';
const w = (p, ms) => p.waitForTimeout(ms);
const open = async (b, o, h = '') => {
  const p = await (await L.newContext(b, o)).newPage(); p.__e = []; p.on('pageerror', e => p.__e.push(e.message));
  await p.goto(BASE + h); await p.waitForFunction(() => window.__T && window.__T.State); await w(p, 900); return p;
};
(async () => {
  L.setPass('review1');
  const chk = (id, what, ok, note = '') => L.check(id, 'Review', what, ok, 'as described', String(note).slice(0, 300));
  const b = await L.chromium.launch(), dm = await open(b, {});
  // A large map, so its picture takes a while to load on the player's page
  await dm.evaluate(async (c) => {
    const T = window.__T, cv = document.createElement('canvas'); cv.width = 4000; cv.height = 3000; const g = cv.getContext('2d');
    let q = 7; const rnd = () => (q = (q * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 60000; i++) { g.fillStyle = `hsl(${rnd() * 360},60%,50%)`; g.fillRect(rnd() * 4000, rnd() * 3000, 20, 20); }
    const d = T.SessionManager.serialize(); d.map = { ...d.map, isSample: false, name: 'big', width: 4000, height: 3000, dataUrl: cv.toDataURL('image/png') };
    d.obstacles = []; d.lighting = { ...d.lighting, enabled: false };
    await T.SessionManager.importFromObject(d, { fromSync: false });
    T.TokenManager.createToken({ type: 'player', name: 'H', x: 700, y: 700 }); T.OnlineRoom.hostRoom(c);
  }, CODE);
  await w(dm, 1200);
  const p = await open(b, {}, '#room=' + CODE);
  await p.waitForFunction(() => window.__T.State.tokens.some(t => t.name === 'H'), null, { timeout: 20000 });
  const send = m => p.evaluate(m => { const T = window.__T; T.OnlineRoom.sendChunked(T.OnlineRoom.hostConn, { __vttSync: true, senderId: T.SyncManager.tabId, ...m }); }, m);
  const bad = n => `<img src=x onerror="window.__owned=${n}">`;

  await send({ type: 'dice-roll', entry: { id: 'x1', roller: 'x', formula: '1d20', detail: '', total: bad(1) } });
  await send({ type: 'chat-entry', entry: { id: 'x2', kind: 'roll', roll: { formula: '1d20', total: bad(2) } } });
  await send({ type: 'dice-roll', entry: { id: 'x3', roller: 'x', formula: '1d20+2', detail: '[15]+2', total: 17 } });
  await w(dm, 1200);
  let r = await dm.evaluate(() => ({ owned: window.__owned || 0, log: document.getElementById('dice-log').textContent }));
  chk('RV1-1', 'Marked-up text in a player\'s roll or chat is not put into the page; a normal roll still shows', !r.owned && /17/.test(r.log), JSON.stringify(r));

  r = await p.evaluate(async () => {
    const T = window.__T; return T.State.tokens.find(t => t.name === 'H').x;
  });
  await dm.evaluate(() => { const T = window.__T, S = T.SyncManager; S.broadcastNow({ includeMap: true, includeFog: true }); T.State.tokens.find(t => t.name === 'H').x = 1750; S.broadcastNow({ includeMap: false, includeFog: true }); });
  await w(p, 5000);
  const x = await p.evaluate(() => window.__T.State.tokens.find(t => t.name === 'H').x);
  chk('RV1-2', 'A move sent right after a large map picture is not put back when the picture has loaded', x === 1750, `${r} -> ${x}`);

  // PeerJS after losing its server: an error, then "disconnected"; reconnect() opens the same code again
  r = await dm.evaluate(async () => {
    const O = window.__T.OnlineRoom, P = O.peer; let n = 0; const n0 = O.connections.length, code = O.roomCode;
    P.reconnect = () => { n++; setTimeout(() => (n === 1 ? (P._emit('error', { type: 'unavailable-id' }), P._emit('disconnected')) : P._emit('open', P.id)), 20); };
    P._emit('error', { type: 'network', message: 'Lost connection to server.' }); P._emit('disconnected');
    const during = O.status; await new Promise(ok => setTimeout(ok, 4500));
    return { during, n, status: O.status, err: O.errorMsg, same: O.roomCode === code && O.peer === P, conns: O.connections.length === n0 };
  });
  chk('RV1-3', 'The DM\'s page takes the room code again by itself and keeps the players', r.during === 'hosting' && r.n === 2 && r.status === 'hosting' && !r.err && r.same && r.conns, JSON.stringify(r));

  // Away for longer: a lasting notice and an amber dot, until it's back
  const ui = () => dm.evaluate(() => { const c = id => document.getElementById(id).className, n = document.getElementById('room-lost-notice'); return { notice: !n.hidden && n.offsetParent !== null, share: c('share-live-dot'), online: c('online-sync-dot') }; });
  await dm.evaluate(() => { const P = window.__T.OnlineRoom.peer; window.__up = false; P.reconnect = () => setTimeout(() => (window.__up ? P._emit('open', P.id) : (P._emit('error', { type: 'socket-error' }), P._emit('disconnected'))), 20); P._emit('disconnected'); });
  await w(dm, 9000); const away = await ui(); await dm.evaluate(() => window.__T.UI.showToast('Something else')); const still = await ui(); await L.shot(dm, 'review1-room-lost');
  await dm.evaluate(() => { window.__up = true; }); await dm.waitForFunction(() => !window.__T.OnlineRoom.serverLost, null, { timeout: 15000 }); const back = await ui();
  chk('RV1-8', 'While nobody can join, a notice stays and the Share dots are amber; both go when the room is back', away.notice && /lost/.test(away.share) && !/connected/.test(away.share + away.online) && still.notice && !back.notice && /connected/.test(back.share) && !/lost/.test(back.share), JSON.stringify([away, still, back]));

  r = await dm.evaluate(async () => {
    const T = window.__T, urls = [...Object.values(T.EffectsManager.EFFECT_TEXTURES), ...(T.PropManager ? T.PropManager.getBuiltInPresets().map(p => p.url) : [])];
    const ok = await Promise.all(urls.map(u => new Promise(res => { const i = new Image(); i.onload = () => res(i.naturalWidth > 50); i.onerror = () => res(false); i.src = u; })));
    return { n: urls.length, bad: ok.filter(x => !x).length };
  });
  chk('RV1-9', 'Every built-in effect and prop picture loads', r.n >= 9 && !r.bad, JSON.stringify(r));

  r = await dm.evaluate(async (id) => {
    const T = window.__T, d = T.SessionManager.serialize();
    d.obstacles = [{ id, type: 'door', x1: 10, y1: 10, x2: 80, y2: 10 }, { id: 'obs_keep', type: 'door', x1: 10, y1: 90, x2: 80, y2: 90 }];
    d.lights = [{ id, x: 50, y: 50, color: id }]; d.tokens = [{ id, name: 'T', x: 300, y: 300, color: id }];
    await T.SessionManager.importFromObject(d, { fromSync: false });
    for (const l of ['walls', 'fog', 'tokens']) { T.UI.setLayer(l); await new Promise(ok => setTimeout(ok, 200)); }
    return { owned: window.__owned || 0, keep: T.State.obstacles[1].id, ids: [...T.State.obstacles, ...T.State.lights, ...T.State.tokens].every(o => /^[\w-]+$/.test(o.id)) };
  }, `"><img src=x onerror="window.__owned=3">`);
  chk('RV1-4', 'Marked-up ids in an opened file are replaced; ordinary ids are kept', !r.owned && r.ids && r.keep === 'obs_keep', JSON.stringify(r));

  // Terrain effects: a selected token's bar must not lie over them on their layer
  const at = await dm.evaluate(async () => {
    const T = window.__T, t = T.State.tokens[0]; T.State.camera.zoom = 1; T.State.camera.x = 200; T.State.camera.y = 200;
    T.UI.setInspectorCollapsed(true);   // since the redesign the DM's bar shows only while the page is closed
    T.UI.setTool('select'); T.UI.setLayer('tokens'); T.SelectionManager.setSelection('tokens', [t.id]); T.UI.updateTokenQuickBar();
    const bar = document.getElementById('token-quick-bar'), before = bar.classList.contains('visible');
    T.UI.setLayer('effects'); T.EffectsManager.createEffect({ id: 'fx_rv', type: 'fire', x: 500, y: 300, radiusFt: 10 });
    const s = T.Coords.worldToScreen(500, 300), v = document.getElementById('viewport').getBoundingClientRect();
    return { before, after: bar.classList.contains('visible'), x: s.x + v.left, y: s.y + v.top };
  });
  chk('RV1-5', 'The bar under a selected token goes when the DM leaves the Tokens layer', at.before && !at.after, JSON.stringify(at));
  await dm.mouse.move(at.x, at.y); await dm.mouse.down(); await dm.mouse.move(at.x + 140, at.y + 70, { steps: 5 }); await dm.mouse.up(); await w(dm, 300);
  r = await dm.evaluate(() => { const f = () => { const e = window.__T.State.groundEffects.find(x => x.id === 'fx_rv'); return e && [Math.round(e.x), Math.round(e.y)]; }; const a = f(); window.__T.UndoManager.undo(); return { a, b: f() }; });
  chk('RV1-6', 'The DM drags a terrain effect with Select on the Effects layer; Undo puts it back', r.a && r.a[0] > 580 && r.b && r.b[0] === 500, JSON.stringify(r));
  chk('RV1-7', 'No page errors', !dm.__e.length && !p.__e.length, [...dm.__e, ...p.__e].join(' | '));
  await b.close(); if (L.finish) await L.finish();
})().catch(e => { console.log('ERR', e.stack); process.exit(1); });
