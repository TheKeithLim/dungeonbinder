// Second review of the redesign: a Player's phone starts at their hero (P), the turn order closes by itself (O), the
// table is saved a few seconds after a change (S), also the Sunken Keep once it is played on (K). RV2_ONLY=POSK runs only those sections; APP picks another build.
const L = require('./lib.js');
const ONLY = process.env.RV2_ONLY || 'POSK';
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const wait = (p, ms) => p.waitForTimeout(ms);
const chk = (id, area, what, ok, got) => L.check(id, area, what, ok, '', typeof got === 'string' ? got : JSON.stringify(got));
const dmPage = async (b) => { const cx = await L.newContext(b, { plainStart: true, viewport: { width: 1280, height: 800 } }); const p = await L.open(cx, '', 'DM'); p.__ctx = cx; return p; };
const keep = async (p) => { await p.evaluate(() => window.__T.MapManager.loadSampleDungeon()); await wait(p, 900); };
const host = async (dm, code) => { await dm.evaluate((c) => window.__T.OnlineRoom.hostRoom(c), code); await wait(dm, 700); await dm.evaluate(() => document.getElementById('btn-close-room-modal')?.click()); };
const phone = async (b, code, name, dm) => {
  const cx = await L.newContext(b, { plainStart: true, nameWindow: true, ...PHONE }), a = await L.open(cx, '#room=' + code, name); a.__ctx = cx; await wait(a, 1500);
  await a.fill('#rp-name-input', name); await a.click('#rp-join'); await wait(dm, 900);
  await dm.evaluate(() => { const m = document.getElementById('prompt-modal'); if (m.classList.contains('visible')) document.getElementById('btn-prompt-confirm').click(); }); await wait(a, 1300); return a;
};
// Is the hero in the middle, a square 64 px wide?
const view = (p, name) => p.evaluate((name) => { const T = window.__T, S = T.State, t = S.tokens.find(t => t.name === name), s = t && T.Coords.worldToScreen(t.x, t.y); return { map: S.map.name, px: Math.round(S.grid.cellSize * S.camera.zoom), mid: Boolean(t) && Math.abs(s.x - T.Viewport.width / 2) < 3 && Math.abs(s.y - T.Viewport.height / 2) < 3, cam: [S.camera.x, S.camera.y, S.camera.zoom].map(v => Math.round(v * 100) / 100).join() }; }, name);
const near = (v) => v.px === 64 && v.mid;
const pan = (p) => p.evaluate(() => { const c = window.__T.State.camera; c.x += 60; c.y -= 40; window.__T.Renderer.requestRender(); });

async function starts(b) {
  const code = 'RVTW-4821-K7QM', dm = await dmPage(b); await keep(dm); await host(dm, code);
  const a = await phone(b, code, 'Isaura', dm);
  await a.reload(); await a.waitForFunction(() => window.__T); await wait(a, 3500); const v1 = await view(a, 'Isaura');
  chk('RV2-P1', 'Phone', 'A Player who reloads while the Sunken Keep is showing starts at their hero', near(v1), v1);
  // Any later change leaves the view; so does the same map sent again after they moved it
  await dm.evaluate(() => { const t = window.__T.State.tokens.find(t => t.name === 'Isaura'); t.hp -= 3; window.__T.SyncManager.broadcastNow({ includeMap: false }); }); await wait(a, 700); const v2 = await view(a, 'Isaura');
  await pan(a); const v3 = await view(a, 'Isaura'); await dm.evaluate(() => { window.__T.State.tokens.find(t => t.name === 'Isaura').hp -= 1; window.__T.SyncManager.broadcastNow({ includeMap: true }); }); await wait(a, 1200); const v4 = await view(a, 'Isaura');
  chk('RV2-P2', 'Phone', 'A later change does not move the view, nor does the same map sent again after they moved it', v2.cam === v1.cam && v3.cam !== v2.cam && v4.cam === v3.cam, { v1, v2, v3, v4 });
  // A picture of the DM's own: starts at the hero, and stays where the Player put it
  await dm.evaluate(async () => { const T = window.__T, S = T.State, c = document.createElement('canvas'); c.width = 2100; c.height = 1400; const g = c.getContext('2d'); g.fillStyle = '#766'; g.fillRect(0, 0, 2100, 1400); const i = new Image(); i.src = c.toDataURL(); await i.decode(); Object.assign(S.map, { image: i, dataUrl: i.src, isSample: false, width: 2100, height: 1400, name: 'Own Map' }); S.grid.cellSize = 70; S.obstacles = []; T.FogEngine.initForMap(2100, 1400); T.SyncManager.broadcastNow({ includeMap: true }); });
  await wait(a, 1300); const w1 = await view(a, 'Isaura'); await pan(a); const w2 = await view(a, 'Isaura'); await dm.evaluate(() => window.__T.SyncManager.broadcastNow({ includeMap: true })); await wait(a, 1200); const w3 = await view(a, 'Isaura');
  chk('RV2-P3', 'Phone', "The DM's own map starts at the hero too, and a view the Player moved stays when it is sent again", w1.map === 'Own Map' && near(w1) && w3.cam === w2.cam && w2.cam !== w1.cam, { w1, w2, w3 });
  await a.__ctx.close(); await dm.__ctx.close();
  // From the Waiting Room
  const code2 = 'RVTX-4821-K7QM', d2 = await dmPage(b); await keep(d2); await d2.evaluate(() => { const S = window.__T.State; S.tokens = S.tokens.filter(t => t.type !== 'player'); window.__T.SyncManager.broadcastNow({ includeMap: true }); }); await host(d2, code2);
  const z = await phone(b, code2, 'Zoe', d2); const t0 = await z.evaluate(() => window.__T.State.map.name);
  await d2.click('#btn-send-scene-live'); await wait(d2, 700); const q = await L.screenPos(d2, 2.5 * 108, 3.5 * 108); await d2.mouse.click(q.x, q.y); await wait(z, 2500); const z1 = await view(z, 'Zoe');
  await d2.evaluate(() => { window.__T.State.tokens.find(t => t.name === 'Zoe').hp -= 1; window.__T.SyncManager.broadcastNow({ includeMap: false }); }); await wait(z, 700); const z2 = await view(z, 'Zoe');
  chk('RV2-P4', 'Phone', 'The first Show Players from the Waiting Room starts at the hero, and nothing moves it later', t0 !== z1.map && near(z1) && z2.cam === z1.cam, { t0, z1, z2 });
  chk('RV2-P5', 'Phone', 'No page errors', !z.__errs.length && !d2.__errs.length, [...z.__errs, ...d2.__errs].slice(0, 3));
  await z.__ctx.close(); await d2.__ctx.close();
}

async function order(b) {
  const code = 'RVTY-4821-K7QM', dm = await dmPage(b); await keep(dm); await dm.evaluate(() => { const S = window.__T.State; S.tokens = S.tokens.filter(t => t.name !== 'Tamsin'); }); await host(dm, code);
  const a = await phone(b, code, 'Isaura', dm); const open = (p) => p.evaluate(() => document.getElementById('init-panel').classList.contains('open'));
  const start = async () => { await dm.evaluate(() => { const T = window.__T; T.InitiativeTracker.setAutoRoll(false); T.InitiativeTracker.toggle(true); T.SelectionManager.setSelection('tokens', T.State.tokens.map(t => t.id)); T.InitiativeTracker.rollSelected(); }); await wait(a, 900); };
  await start(); const o1 = [await open(dm), await open(a)]; await a.click('[data-init-roll][data-mode="normal"]'); await wait(a, 900); const o2 = await open(dm);
  chk('RV2-O1', 'Turn Order', "The DM's list stays while a hero waits and closes when the Player rolls the last number", o1[0] && o1[1] && !o2, { o1, o2 });
  await a.evaluate(() => window.__T.InitiativeTracker.toggle(true)); await dm.click('#btn-end-fight'); await wait(dm, 150); await dm.click('#btn-prompt-confirm'); await wait(a, 900);
  const o3 = await open(a); await a.evaluate(() => window.__T.InitiativeTracker.toggle(true)); await dm.evaluate(() => window.__T.SyncManager.broadcastNow({ includeMap: false })); await wait(a, 600); const o4 = await open(a); await a.evaluate(() => window.__T.InitiativeTracker.toggle(false));
  chk('RV2-O2', 'Turn Order', "End the Fight closes the Players' list; one they open themselves before a fight stays", !o3 && o4, { o3, o4 });
  // The last number from a Herobinder sheet; a correction later doesn't close a list the DM opened
  await start(); const o5 = await dm.evaluate(() => { const T = window.__T, IT = T.InitiativeTracker, is = () => IT.isOpen; const e = IT.entries.find(e => e.init === null), t = T.State.tokens.find(t => t.id === e.tokenId); t.cfHero = 'h1'; const was = is(); IT.applyCfTotal('h1', { roll_id: e.rollId, total: 14, by: 'sheet' }); const then = is(); IT.toggle(true); IT.applyCfTotal('h1', { roll_id: e.rollId, total: 15, by: 'sheet' }); const fixed = is(); t.cfHero = null; return [was, then, fixed]; });
  chk('RV2-O3', 'Turn Order', "It closes on the last number from a Herobinder sheet too; a corrected number leaves the DM's list open", JSON.stringify(o5) === '[true,false,true]', o5);
  // Another map without a fight
  await a.evaluate(() => window.__T.InitiativeTracker.toggle(true)); await dm.evaluate(() => { const IT = window.__T.InitiativeTracker; IT.clear({ silent: true, broadcast: false }); window.__T.SyncManager.broadcastNow({ includeMap: true }); }); await wait(a, 1200); const o6 = await open(a);
  chk('RV2-O4', 'Turn Order', "A map without a fight closes the Players' list", !o6 && !a.__errs.length && !dm.__errs.length, { o6, errs: [...a.__errs, ...dm.__errs].slice(0, 3) });
  await a.__ctx.close(); await dm.__ctx.close();
}

const saved = (p) => p.evaluate(async () => { const r = await window.__T.AutosaveManager.load(); if (!r) return null; const d = JSON.parse(r.json), s = d.scenes[0].snapshot; return { at: r.savedAt, keys: Object.keys(r).sort().join(), names: s.tokens.map(t => t.name), x: s.tokens.map(t => Math.round(t.x)) }; });
const count = (p) => p.evaluate(() => { const A = window.__T.AutosaveManager, o = A._tx; window.__puts = 0; A._tx = function (m, f) { if (m === 'readwrite') window.__puts++; return o.call(this, m, f); }; });
const puts = (p) => p.evaluate(() => window.__puts);
const add = (p, name) => p.evaluate((name) => window.__T.TokenManager.createToken({ type: 'monster', name, x: 594, y: 270 }), name);
async function saves(b) {
  const quick = async () => {
    const p = await dmPage(b); await keep(p); await add(p, 'ZZ One'); await wait(p, 5500); const s1 = await saved(p);
    chk('RV2-S1', 'Autosave', 'A few seconds after a change the table is saved, in the same form', Boolean(s1) && s1.names.includes('ZZ One') && s1.keys === 'dismissed,json,savedAt,sceneNames,videos', s1);
    await wait(p, 8000); await p.click('#btn-view-player'); await wait(p, 300); const q = await L.screenPos(p, 2.5 * 108, 3.5 * 108), z = await L.screenPos(p, 2.5 * 108, 4.5 * 108); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(z.x, z.y, { steps: 5 }); await p.mouse.up(); await wait(p, 300);
    const y = await p.evaluate(() => [window.__T.State.viewMode, window.__T.State.tokens.find(t => t.name === 'Isaura').y]); await wait(p, 5500); const s2 = await p.evaluate(async () => { const r = await window.__T.AutosaveManager.load(); return r && JSON.parse(r.json).scenes[0].snapshot.tokens.find(t => t.name === 'Isaura').y; });
    chk('RV2-S2', 'Autosave', 'Also in See What Players See, with every monster', y[0] === 'player' && Math.round(y[1]) === 486 && s2 === y[1] && (await saved(p)).names.includes('ZZ One'), { y, s2 });
    // Reloaded: the question, and the table as it was
    await p.goto('about:blank'); const p2 = await L.open(p.__ctx, '', 'DM', { keepRestorePrompt: true }); await wait(p2, 500); await p2.click('#btn-prompt-confirm'); await wait(p2, 1500); const back = await p2.evaluate(() => window.__T.State.tokens.map(t => [t.name, Math.round(t.y)]));
    chk('RV2-S3', 'Autosave', 'Carry On from Last Time brings it back', back.some(t => t[0] === 'ZZ One') && back.some(t => t[0] === 'Isaura' && t[1] === 486), back); await p.__ctx.close();
  };
  const drag = async () => {
    const p = await dmPage(b); await keep(p); await count(p); await add(p, 'ZZ Two'); const q = await L.screenPos(p, 2.5 * 108, 3.5 * 108); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(q.x + 40, q.y + 5, { steps: 4 }); await wait(p, 6000); const during = await puts(p); await p.mouse.up(); await wait(p, 4500); const after = await puts(p);
    // Halfway through opening another map nothing is saved; quiet afterwards: nothing more is
    const mid = await p.evaluate(async () => { const T = window.__T, n = window.__puts; T.SceneManager._switching = 1; await T.AutosaveManager.saveNow(); T.SceneManager._switching = 0; return window.__puts - n; }); await wait(p, 12000); const idle = await puts(p);
    chk('RV2-S4', 'Autosave', 'Never during a drag, after it; not halfway through a change of map; not again while nothing changes', during === 0 && after === 1 && mid === 0 && idle - after <= 1, { during, after, mid, idle }); await p.__ctx.close();
  };
  const busy = async () => {
    const p = await dmPage(b); await keep(p); await add(p, 'ZZ Busy'); await count(p); const t = Date.now(); while (Date.now() - t < 24000) { await p.evaluate(() => { const T = window.__T; T.State.tokens[0].hp = 5 + (T.State.tokens[0].hp + 1) % 9; T.State.hasUnsavedChanges = true; T.SyncManager.scheduleBroadcast({}); }); await wait(p, 400); } const n = await puts(p);
    chk('RV2-S5', 'Autosave', 'On a busy table about every 10 seconds', n >= 2 && n <= 3, { n }); await p.__ctx.close();
  };
  const fog = async () => {
    const p = await dmPage(b); await keep(p); const tv = await L.open(p.__ctx, '#player', 'TV'); await wait(tv, 1500);
    // The DM reveals a corner; a save comes before the update goes out to Players
    const flags = await p.evaluate(async () => { const T = window.__T, F = T.FogEngine; F.resetFog(); await new Promise(r => setTimeout(r, 300)); F.applyBrush('reveal', 1400, 800, 1450, 800, 60); F.recompute(); F.exploredDirty = true; const was = [F.exploredDirty, F.manualFogDirty]; const done = T.AutosaveManager.saveNow(), now = [F.exploredDirty, F.manualFogDirty]; await done; return [was, now];   /* read before the update due in 45 ms clears them */ }); await wait(tv, 1200);
    const seen = await tv.evaluate(() => { const F = window.__T.FogEngine; return F.dmRevealCanvas.getContext('2d').getImageData(Math.round(1425 * F.scale), Math.round(800 * F.scale), 1, 1).data[3]; });
    chk('RV2-S6', 'Autosave', 'A save leaves the fog marks as they were, so Players get the update after it', JSON.stringify(flags) === '[[true,true],[true,true]]' && seen > 200, { flags, seen }); await p.__ctx.close();
  };
  if (ONLY.includes('S')) await Promise.all([quick(), drag(), busy(), fog()]);
  // A big picture (about 7 MB): how long one save holds the page up
  const p = await dmPage(b); await p.evaluate(async () => {
    const T = window.__T, S = T.State, c = document.createElement('canvas'); c.width = 4200; c.height = 2800; const g = c.getContext('2d'), d = g.createImageData(4200, 2800); for (let i = 0; i < d.data.length; i += 4) { const n = Math.random() * 60; d.data[i] = 90 + n; d.data[i + 1] = 80 + n; d.data[i + 2] = 70 + n; d.data[i + 3] = 255; } g.putImageData(d, 0, 0);
    const i = new Image(); i.src = c.toDataURL('image/jpeg', 0.92); await i.decode(); Object.assign(S.map, { image: i, dataUrl: i.src, isSample: false, width: 4200, height: 2800, name: 'Big' }); T.FogEngine.initForMap(4200, 2800); T.TokenManager.createToken({ type: 'player', name: 'ZZ', x: 900, y: 900 }); T.FogEngine.recompute(); T.Renderer.draw(); });
  await wait(p, 15000);
  const held = await p.evaluate(async () => { const T = window.__T, out = []; for (let k = 0; k < 5; k++) { T.State.tokens[0].x += 1; let worst = 0, on = true, last = performance.now(); const ch = new MessageChannel(); ch.port1.onmessage = () => { const n = performance.now(); worst = Math.max(worst, n - last); last = n; if (on) ch.port2.postMessage(0); }; ch.port2.postMessage(0); await T.AutosaveManager.saveNow({ inSteps: true }); on = false; await new Promise(r => setTimeout(r, 200)); out.push(Math.round(worst)); } return { mb: Math.round(T.State.map.dataUrl.length / 1e5) / 10, ms: out }; });
  chk('RV2-S7', 'Autosave', 'With a big picture a save holds the page up for less than 50 ms at a time (the middle of five)', held.mb > 5 && [...held.ms].sort((x, y) => x - y)[2] < 50, held); await p.__ctx.close();
}

// The Sunken Keep with only its own heroes and monsters
async function played(b) {
  const look = (p) => p.evaluate(() => { const T = window.__T, S = T.State; return { map: S.map.name, toks: S.tokens.map(t => [t.name, Math.round(t.x), Math.round(t.y), t.hp]), open: S.obstacles.filter(o => o.type === 'door').map(o => o.open), fight: T.InitiativeTracker.entries.map(e => [e.name, e.init]) }; });
  const again = async (p) => { await p.close(); const q = await L.open(p.__ctx, '', 'DM', { keepRestorePrompt: true }); q.__ctx = p.__ctx; await wait(q, 500); return [q, await q.evaluate(() => document.getElementById('prompt-modal').classList.contains('visible') && /Carry On from/.test(document.getElementById('prompt-modal-title').textContent))]; };
  const spot = (p, x, y) => L.screenPos(p, x * 108, y * 108);
  const acts = {
    K2: ['a hero moved', async (p) => { const a = await spot(p, 2.5, 3.5), z = await spot(p, 2.5, 4.5); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(z.x, z.y, { steps: 5 }); await p.mouse.up(); }],
    K3: ['only damage', async (p) => { const a = await spot(p, 2.5, 3.5); await p.mouse.click(a.x, a.y); await wait(p, 300); await p.fill('#tok-amt', '7'); await p.click('#btn-tok-dmg'); }],
    K4: ['a door opened', async (p) => { await p.evaluate(() => { const T = window.__T; T.ObstacleManager.toggleDoorOpen(T.State.obstacles.find(o => o.type === 'door')); }); }],
    K5: ['a fight started', async (p) => { await p.evaluate(() => window.__T.InitiativeTracker.setAutoRoll(true)); await p.click('#btn-toggle-init'); await wait(p, 200); await p.click('#btn-init-roll-sel'); }]
  };
  const one = async ([id, [what, act]]) => {
    const p = await dmPage(b); await keep(p); const s0 = await look(p); await act(p); await wait(p, 5500); const s1 = await look(p);
    const [q, asked] = await again(p); let s2 = null; if (asked) { await q.click('#btn-prompt-confirm'); await wait(q, 6000); s2 = await look(q); } const [r, still] = await again(q);
    chk(`RV2-${id}`, 'Autosave', `The Sunken Keep with ${what}: offered after a reload, comes back as it was, and is offered again after another`, JSON.stringify(s0) !== JSON.stringify(s1) && asked && JSON.stringify(s2) === JSON.stringify(s1) && still, { asked, still, s1, s2 }); await r.__ctx.close();
  };
  const alone = async () => {
    const p = await dmPage(b); await keep(p); const a = await spot(p, 9, 3.5); await p.mouse.move(a.x, a.y); await p.mouse.wheel(0, -300); await wait(p, 300); await p.click('#btn-view-player'); await wait(p, 800); await p.mouse.move(a.x, a.y); await p.mouse.wheel(0, 200); await p.click('#btn-view-dm'); await wait(p, 14000); const [q, asked] = await again(p);
    chk('RV2-K1', 'Autosave', 'The Sunken Keep only opened and looked at: no question after a reload', !asked, { asked }); await q.__ctx.close();
  };
  // A change taken back is saved too; brightness, a light, a condition, a hidden one and revealed fog each count
  const marks = async () => {
    const p = await dmPage(b); await keep(p);
    const r = await p.evaluate(async () => { const T = window.__T, S = T.State, A = T.AutosaveManager, F = T.FogEngine, out = {}; const has = () => { T.SceneManager.captureCurrentIntoActive({ keepFogDirty: true }); return A.hasContent(); };
      for (const [k, f] of Object.entries({ nothing: () => {}, dim: () => { S.lighting.globalMode = S.lighting.globalMode === 'dim' ? 'darkness' : 'dim'; }, light: () => { S.lights[0].enabled = false; }, condition: () => S.tokens[2].statuses.push('Prone'), temp: () => { S.tokens[0].tempHp = 5; }, hidden: () => { S.tokens[3].hidden = true; }, renamed: () => { S.tokens[3].name = 'Grub'; }, deleted: () => S.tokens.pop(), locked: () => { S.obstacles.find(o => o.type === 'door').locked = true; }, fog: () => F.applyBrush('reveal', 1400, 800, 1420, 800, 40) })) { T.MapManager.loadSampleDungeon(); F.recompute(); f(); out[k] = has(); }
      T.MapManager.loadSampleDungeon(); const t = S.tokens[0]; t.hp -= 5; const hurt = has(); t.hp += 5; out.back = hurt && has(); return out; });
    chk('RV2-K6', 'Autosave', 'Brightness, a light, a condition, temporary hit points, hidden, renamed, deleted, locked and fog count; a change taken back is saved as well', r.nothing === false && Object.entries(r).every(([k, v]) => k === 'nothing' || v), r); await p.__ctx.close();
  };
  await Promise.all([alone(), marks(), ...Object.entries(acts).map(one)]);
}

(async () => {
  const b = await L.chromium.launch(); L.setPass('review2');
  const all = { P: starts, O: order, S: saves, K: played };
  await Promise.all(Object.entries(all).filter(([k]) => ONLY.includes(k)).map(async ([k, f]) => { try { await f(b); } catch (e) { chk(`RV2-${k}-crash`, 'Harness', 'Section ran to its end', false, String(e.stack).slice(0, 600)); } }));
  await b.close(); L.save('review2');
})().catch(e => { console.error(e); process.exit(1); });
