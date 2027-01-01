// Campaigns: several tables side by side, kept in this browser and in files. CAMP_ONLY=SLWTFOVHPNKDGAE runs only those
// sections. live-app.html is the build before campaigns (25965cf, made by run-all.sh): tables, sessions and autosaves
// are written by it, so what is opened here is real.
const L = require('./lib.js');
const fs = require('fs'), path = require('path'), os = require('os');
const ONLY = process.env.CAMP_ONLY || 'SLWTFOVHPNKDGAE';
const URL0 = 'http://127.0.0.1:8765/', APP = URL0 + (process.env.APP || 'app.html'), CFAPP = URL0 + (process.env.CF_APP || 'app-cf.html'), LIVE = URL0 + 'live-app.html';
const chk = (id, what, ok, got) => L.check(id, 'Campaign', what, Boolean(ok), 'as described', typeof got === 'string' ? got : JSON.stringify(got));
const wait = (p, ms = 300) => p.waitForTimeout(ms);
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'camp-'));
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
let b;
const ctxOf = (o = {}) => L.newContext(b, { plainStart: true, viewport: { width: 1280, height: 800 }, ...o });
async function page(ctx, { url = APP, hash = '', keep = false } = {}) {
  const p = await ctx.newPage(); p.__errs = [];
  p.on('pageerror', e => p.__errs.push(e.message)); p.on('dialog', d => d.accept().catch(() => {}));
  await p.goto(url + hash); await p.waitForFunction(() => window.__T && window.__T.State); await wait(p, 600);
  if (!keep) for (let i = 0; i < 2; i++) if (/Carry On from/.test(await title(p))) { await p.click('#btn-prompt-cancel'); await wait(p, 300); }
  return p;
}
const title = (p) => p.evaluate(() => { const m = document.getElementById('prompt-modal'); return m.classList.contains('visible') ? document.getElementById('prompt-modal-title').textContent : ''; });
const label = (p) => p.evaluate(() => document.getElementById('prompt-modal-label').textContent);
const yes = (p) => p.click('#btn-prompt-confirm'), no = (p) => p.click('#btn-prompt-cancel');
const h1 = (p) => p.evaluate(() => (document.getElementById('camp').hidden ? '' : document.getElementById('camp-title')?.innerText.trim() || ''));
const note = (p) => p.evaluate(() => { const n = document.getElementById('camp-note'); return n.hidden ? '' : n.innerText.trim(); });
const save = (p) => p.evaluate(() => window.__T.Campaign.save());
const names = (p) => p.evaluate(async () => (await window.__T.CampaignStore.list()).map(r => r.name).sort());
const rec = (p, name) => p.evaluate(async (n) => (await window.__T.CampaignStore.list()).find(r => r.name === n), name);
const openList = (p) => p.evaluate(() => window.__T.CampaignPage.show('list')).then(() => wait(p, 300));
const latest = (p) => p.evaluate(async () => { const r = await window.__T.AutosaveManager.load(); return r ? r.json : null; });
const row = (p, name) => p.locator('.camp-row', { hasText: name });
async function make(p, name) { await openList(p); await p.click('[data-camp=new]'); await p.fill('#prompt-modal-input', name); await yes(p); await wait(p, 500); if (/Close This Table|Players Are/.test(await title(p))) { await yes(p); } await p.waitForFunction((n) => window.__T.Campaign.current?.rec.name === n && !window.__T.Campaign.current.loading, name); await wait(p, 300); }
async function openC(p, name) { await openList(p); await row(p, name).locator('[data-camp=open]').click(); await p.waitForFunction((n) => window.__T.Campaign.current?.rec.name === n && !window.__T.Campaign.current.loading, name, { timeout: 10000 }); await wait(p, 300); }
const toMap = (p) => p.evaluate(() => window.__T.CampaignPage.close());
const tok = (p, name, type = 'player', x = 315, y = 315) => p.evaluate(([name, type, x, y]) => { const T = window.__T; T.State.tokens.push(T.TokenManager.makeTokenObject({ type, name, x, y })); T.State.hasUnsavedChanges = true; T.FogEngine.markDirty(true); T.Renderer.requestRender(); }, [name, type, x, y]);
const wall = (p, id) => p.evaluate((id) => window.__T.State.obstacles.push({ id, type: 'wall', x1: 70, y1: 490, x2: 700, y2: 490, open: false, locked: false, secret: false, opaque: false, thickness: null, seen: true }), id);
async function saveFile(p, act) {
  const [dl] = await Promise.all([p.waitForEvent('download'), act ? act() : p.evaluate(() => { window.__T.Campaign.saveFile(); })]);
  const f = path.join(DIR, `${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${dl.suggestedFilename()}`); await dl.saveAs(f); await wait(p, 300); f.toString(); return { f, name: dl.suggestedFilename(), o: JSON.parse(fs.readFileSync(f, 'utf8')) };
}
const put = (o, n = 'x.json') => { const f = path.join(DIR, `${Math.random().toString(36).slice(2, 8)}-${n}`); fs.writeFileSync(f, typeof o === 'string' ? o : JSON.stringify(o)); return f; };
const give = (p, f) => p.setInputFiles('#camp-file-input', f);
// Everything on the table, without what is new at every save
const table = (p) => p.evaluate(() => { const T = window.__T, S = T.SceneManager; S.captureCurrentIntoActive({ keepFogDirty: true }); return JSON.parse(JSON.stringify({ live: S.liveSceneId, active: S.activeSceneId, scenes: S.scenes.map(s => ({ id: s.id, name: s.name, chosen: Boolean(s.nameChosen), wr: Boolean(s.waitingRoom), snap: { ...s.snapshot, exportedAt: 0, chatLog: 0, initiative: { ...s.snapshot.initiative, visStamp: 0 } } })) })); });
const flat = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([, y]) => y !== null && y !== undefined).sort(([p], [q]) => (p < q ? -1 : 1))) : x));   // whatever the order of its keys; null is as good as not there
const eq = (a, b) => flat(a) === flat(b);
const diff = (a, b, at = '') => { if (eq(a, b)) return ''; if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return `${at}: ${JSON.stringify(a)?.slice(0, 80)} / ${JSON.stringify(b)?.slice(0, 80)}`; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = diff(a[k], b[k], `${at}.${k}`); if (d) return d; } return 'order'; };

async function S() {                                                                         // two campaigns, side by side
  const ctx = await ctxOf(), p = await page(ctx);
  await make(p, 'The Drowned Road'); await toMap(p);
  await p.evaluate(() => window.__T.MapManager.loadSampleDungeon()); await wait(p, 400);
  await p.evaluate(() => { const T = window.__T; const o = T.State.tokens.find(t => t.name === 'Ogre'); o.hp = 31; T.HpUndo.note(o, -28); T.InitiativeTracker.addTokens(T.State.tokens.filter(t => t.type === 'monster'), { start: true }); T.TableChat.logEvent('Road talk', { category: 'world' }); const g = T.FogEngine.dmRevealCanvas.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(3, 3, 40, 40); T.FogEngine.manualFogDirty = true; });
  await p.evaluate(() => window.__T.CampaignPage.show('next')); await p.fill('#camp-notes', 'Open at the bridge. Tamsin has the key.');
  await p.click('[data-camp-tab=party]'); await p.fill('[data-hero="0"]', 'Owes a crown'); await p.click('[data-camp-tab=maps]'); await p.check('[data-camp=pick]');
  await toMap(p); await p.evaluate(() => window.__T.SceneManager.createNewScene()); await wait(p, 500); await tok(p, 'Merrow', 'monster'); await save(p);
  const a1 = await table(p);
  await make(p, 'Winter at Harrow'); await toMap(p); await tok(p, 'Lux'); await wall(p, 'w_harrow'); await save(p);
  const b1 = await table(p), inB = await p.evaluate(() => { const T = window.__T; return { undo: T.UndoManager.canUndo() || T.MapManager.undoStack.length > 0, fight: T.InitiativeTracker.entries.length, chat: JSON.stringify(T.TableChat.entries), notes: T.Campaign.current.rec.next, party: T.Campaign.party().map(x => x.name), hist: T.DiceRoller.history.length }; });
  chk('CA-S1', 'A second campaign starts with nothing of the first: no maps, party, notes, undo, fight or chat', b1.scenes.length === 1 && !inB.undo && inB.fight === 0 && !/Road talk/.test(inB.chat) && inB.notes.notes === '' && !inB.notes.maps.length && eq(inB.party, ['Lux']), inB);
  await openC(p, 'The Drowned Road'); await toMap(p);
  const a2 = await table(p), inA = await p.evaluate(() => { const T = window.__T; return { notes: T.Campaign.current.rec.next, hero: T.Campaign.party().find(x => x.name === 'Isaura')?.note?.text, chat: JSON.stringify(T.TableChat.entries), undo: T.UndoManager.canUndo() }; });
  chk('CA-S2', 'Back in the first: maps, walls, hit points, fight, fog, notes and chat exactly as they were', eq(a1, a2) && /bridge/.test(inA.notes.notes) && inA.notes.maps.length === 1 && inA.hero === 'Owes a crown' && /Road talk/.test(inA.chat) && !/w_harrow|Lux/.test(JSON.stringify(a2)), diff(a1, a2) || inA);
  const fog = await p.evaluate(async () => { const T = window.__T; await T.SceneManager.switchToScene(T.SceneManager.scenes[0].id); const d = T.FogEngine.dmRevealCanvas.getContext('2d').getImageData(10, 10, 1, 1).data[3]; return { d, hp: T.State.tokens.find(t => t.name === 'Ogre').hp, fight: T.InitiativeTracker.entries.length }; });
  chk('CA-S3', 'On its first map: the area shown by hand, the Ogre at 31 and both monsters in the fight', fog.d > 200 && fog.hp === 31 && fog.fight === 2, fog);
  await save(p); await wait(p, 1200); await save(p);
  const c0 = (await rec(p, 'The Drowned Road')); for (let i = 0; i < 3; i++) { await wait(p, 900); await p.evaluate(async () => { const T = window.__T; await T.SceneManager.switchToScene(T.SceneManager.scenes.find(s => s.id !== T.SceneManager.activeSceneId).id); T.State.camera.x += 9; await T.Campaign.save(); }); }
  const c1 = (await rec(p, 'The Drowned Road')); chk('CA-S4', 'Looking around, going from map to map and waiting is no change: the counter stays', c0.counter === c1.counter && c0.stamp === c1.stamp, [c0.counter, c1.counter]);
  // Reload in the middle, a moment after a change
  await tok(p, 'Late Ghoul', 'monster'); await p.evaluate(() => { window.__T.AutosaveManager.changed(); });
  await p.waitForFunction(() => !window.__T.Campaign.pending(), null, { timeout: 16000 }); await wait(p, 500);   // by itself: 3 s after a change, but at most every 10 s
  const before = await table(p); await p.reload(); await p.waitForFunction(() => window.__T && window.__T.State); await wait(p, 700);
  const t = await title(p), lab = await label(p); await yes(p); await p.waitForFunction(() => window.__T.Campaign.current && !window.__T.Campaign.current.loading); await wait(p, 400);
  const after = await table(p); chk('CA-S5', 'A reload offers the campaign by name; Carry On brings the same map back with the last change, on the map itself', /Carry On/.test(t) && /Drowned Road/.test(lab) && eq(before, after) && (await h1(p)) === '', diff(before, after) || lab);
  // Go to the Map: same map, same view
  const v0 = await p.evaluate(() => { const s = window.__T.State; s.camera.x = 77; s.camera.y = 55; s.camera.zoom = 1.3; return [s.camera.x, s.camera.y, s.camera.zoom, window.__T.SceneManager.activeSceneId]; });
  await p.click('#btn-rail-campaign'); const rail = await h1(p); await p.click('#btn-camp-map'); const v1 = await p.evaluate(() => { const s = window.__T.State; return [s.camera.x, s.camera.y, s.camera.zoom, window.__T.SceneManager.activeSceneId]; });
  chk('CA-S6', 'The Campaign button goes to the prep screen, Go to the Map back to the same map and view', rail === 'Next Session' && eq(v0, v1), [rail, v0, v1]);
  // Start the Session opens the first picked map
  await p.click('#btn-rail-campaign'); await p.locator('[data-camp=start]:visible').click(); await wait(p, 700);
  const st = await p.evaluate(() => { const T = window.__T; return [T.SceneManager.activeSceneId === T.Campaign.current.rec.next.maps[0], T.CampaignPage.isOpen(), T.SceneManager.getActiveScene().name]; });
  chk('CA-S7', 'Start the Session opens the first picked map', st[0] && !st[1], st);
  // Maps: rename, add, delete with the app's own question
  await p.click('#btn-rail-campaign'); await p.click('[data-camp-tab=maps]'); await p.locator('[data-camp=rename-map]').nth(1).click(); await p.fill('#prompt-modal-input', 'Flooded Crypt'); await yes(p); await wait(p, 200);
  const seen = await p.locator('.camp-row', { hasText: 'Flooded Crypt' }).innerText(); await p.locator('.camp-row', { hasText: 'Flooded Crypt' }).locator('[data-camp=delete-map]').click(); const q = await title(p); await yes(p); await wait(p, 500); await save(p);
  const left = await p.evaluate(async () => { const T = window.__T, id = T.Campaign.current.rec.id, got = await T.CampaignStore.load(id); const keys = await new Promise(res => { const r = indexedDB.open(T.CampaignStore.DB_NAME); r.onsuccess = () => { const q = r.result.transaction('maps').objectStore('maps').getAllKeys(); q.onsuccess = () => { r.result.close(); res(q.result.filter(k => k.startsWith(id)).length); }; }; }); return { maps: got.rec.maps.map(m => m.name), keys }; });
  chk('CA-S8', 'Maps: renamed there, monsters counted, deleted with the usual question, gone from the browser too', /2 monsters/.test(seen) && /Close This Map/.test(q) && eq(left.maps, ['The Sunken Keep']) && left.keys === 1, { seen, q, left });
  // Delete one: the other is whole
  await openList(p); await row(p, 'The Drowned Road').locator('[data-camp=delete]').click(); const dq = await h1(p), offers = await p.locator('[data-camp=save-other]').count(); const f = await saveFile(p, () => p.click('[data-camp=save-other]')); await p.click('[data-camp=delete-now]'); await wait(p, 900);
  const n = await names(p), blank = await p.evaluate(() => [window.__T.Campaign.current === null, window.__T.SceneManager.scenes.length, window.__T.State.tokens.length]);
  await openC(p, 'Winter at Harrow'); const b2 = await table(p);
  chk('CA-S9', 'Deleting asks, offers Save Campaign, leaves an empty table, and the other campaign is whole', /Delete/.test(dq) && offers === 1 && f.o.name === 'The Drowned Road' && eq(n, ['Winter at Harrow']) && eq(blank, [true, 1, 0]) && eq(b1, b2), diff(b1, b2) || { dq, n, blank });
  chk('CA-S10', 'No page errors', !p.__errs.length, p.__errs.slice(0, 3)); await ctx.close();
}

async function Ltable() {                                                                         // the table without a campaign
  const ctx = await ctxOf(), p = await page(ctx);
  await tok(p, 'Mo'); await wall(p, 'w_mo'); await p.evaluate(() => { window.__T.SceneManager.getActiveScene().name = 'My Old Map'; return window.__T.AutosaveManager.saveNow(); });
  const l0 = await latest(p), t0 = await table(p);
  await openList(p); await p.click('[data-camp=new]'); await p.fill('#prompt-modal-input', 'Road'); await yes(p); await wait(p, 500);
  const q = [await title(p), await label(p)]; await no(p); await wait(p, 300); const stay = await table(p);
  chk('CA-L1', 'With a table open, a new campaign asks first; Cancel changes nothing', /Close This Table/.test(q[0]) && /My Old Map/.test(q[1]) && eq(t0, stay) && !(await names(p)).length, q);
  await toMap(p); await p.click('[data-rail=more]'); await p.click('#btn-make-campaign'); await p.fill('#prompt-modal-input', 'Mo and Friends'); await yes(p); await wait(p, 900);
  const same = diff(t0, await table(p)), l1 = await latest(p); await toMap(p); await tok(p, 'Ghoul', 'monster', 525, 525); await p.evaluate(() => window.__T.AutosaveManager.saveNow()); await wait(p, 200);
  const l2 = await latest(p), one = await p.evaluate(async () => { const T = window.__T; return JSON.stringify(await T.CampaignStore.load(T.Campaign.current.rec.id)); });
  const strip = (j) => JSON.stringify(JSON.parse(j).scenes.map(s => ({ ...s, snapshot: { ...s.snapshot, exportedAt: 0 } })));
  chk('CA-L2', 'Make This Table a Campaign copies it as it is; the table\'s own save stays, and later changes go to the campaign only', !same && strip(l0) === strip(l1) && l1 === l2 && /Ghoul/.test(one) && !/Ghoul/.test(l2), same || 'latest changed');
  await p.reload(); await p.waitForFunction(() => window.__T && window.__T.State); await wait(p, 700); const a = await label(p); await no(p); await wait(p, 500); const c = [await title(p), await label(p)]; await yes(p); await wait(p, 900);
  const back = await table(p); chk('CA-L3', 'No to the campaign: the old table is still offered, and comes back as it was', /Mo and Friends/.test(a) && /Carry On/.test(c[0]) && /My Old Map/.test(c[1]) && !diff(t0, back) && (await p.evaluate(() => window.__T.Campaign.current === null)), diff(t0, back) || c);
  await tok(p, 'Ash', 'player', 595, 315); await p.evaluate(() => window.__T.AutosaveManager.saveNow()); chk('CA-L4', 'That table saves itself in its own place again, not in the campaign', /Ash/.test(await latest(p)) && !/Ash/.test(await p.evaluate(async () => { const T = window.__T, r = (await T.CampaignStore.list())[0]; return JSON.stringify(await T.CampaignStore.load(r.id)); })), 'see');
  // From a campaign to a table again: Just Use a Map
  await openC(p, 'Mo and Friends').catch(() => {}); if (/Close This Table/.test(await title(p))) { await yes(p); await wait(p, 900); } await openList(p); await p.click('[data-camp=just]'); await wait(p, 900);
  const j = [await title(p), await label(p)]; await yes(p); await wait(p, 800); chk('CA-L5', 'Just Use a Map puts the campaign away and offers the last table', /Carry On/.test(j[0]) && /My Old Map/.test(j[1]) && /Ash/.test(JSON.stringify(await table(p))) && (await p.evaluate(() => !window.__T.Campaign.current && !document.getElementById('btn-rail-campaign').hidden)), j);
  chk('CA-L6', 'No page errors', !p.__errs.length, p.__errs.slice(0, 3)); await ctx.close();
  const c2 = await ctxOf({ keepBook: true }), q2 = await page(c2); await q2.evaluate(async () => { const T = window.__T; await T.Campaign.create('Kept'); await T.Campaign.save(); }); await q2.reload(); await q2.waitForFunction(() => window.__T && window.__T.State); await wait(q2, 600); await no(q2); await wait(q2, 500);
  const see = await q2.innerText('#fv-campaigns'); await q2.click('#btn-fv-campaigns'); await wait(q2, 300); const at = await h1(q2); await q2.click('[data-camp=just]'); await wait(q2, 200);
  chk('CA-L7', 'From the start screen, with a campaign kept: Your Campaigns, and Just Use a Map goes back to it with nothing changed', /Your Campaigns/.test(see) && at === 'Your Campaigns' && (await q2.evaluate(() => !document.getElementById('first-visit').hidden)) && !(await latest(q2)), [see, at]); await c2.close();
}

async function W() {                                                                         // writing that goes wrong
  const ctx = await ctxOf(), p = await page(ctx); await make(p, 'Road'); await toMap(p); await tok(p, 'Lux'); await p.evaluate(() => window.__T.SceneManager.createNewScene()); await wait(p, 400); await tok(p, 'Brom'); await save(p);
  const good = await p.evaluate(async () => JSON.stringify(await window.__T.CampaignStore.load(window.__T.Campaign.current.rec.id)));
  for (const [n, how] of [['the last of its records', 'last'], ['the second record', 'second'], ['a full browser', 'full']]) {
    await p.evaluate((how) => { const P = IDBObjectStore.prototype; window.__put ||= P.put; let i = 0; P.put = function (v, k) { i++; if (how === 'last' ? this.name === 'campaigns' : how === 'second' ? i === 2 : true) { if (how === 'full') { const r = window.__put.call(this, v, k); setTimeout(() => {}, 0); try { this.transaction.abort(); } catch (_) {} return r; } throw new DOMException('no room', 'QuotaExceededError'); } return window.__put.call(this, v, k); }; }, how);
    await p.evaluate(async () => { const T = window.__T, S = T.SceneManager; T.State.tokens[0].hp--; S.captureCurrentIntoActive(); await S.switchToScene(S.scenes.find(s => s.id !== S.activeSceneId).id); T.State.tokens[0].hp--; });
    const ok = await save(p), now = await p.evaluate(async () => JSON.stringify(await window.__T.CampaignStore.load(window.__T.Campaign.current.rec.id)));
    chk(`CA-W1-${how}`, `A write that fails at ${n}: the version before is whole, and it says so with Save Campaign`, ok === false && now === good && /can't keep your changes/.test(await note(p)) && /Save Campaign/.test(await note(p)), { ok, same: now === good, note: await note(p) });
  }
  const hp = await p.evaluate(() => window.__T.State.tokens[0].hp), f = await saveFile(p); const inFile = JSON.stringify(f.o); await p.click('#btn-camp-note-hide').catch(() => {});
  chk('CA-W2', 'Work goes on in memory, and Save Campaign has it all', inFile.includes(`"hp":${hp}`) && f.o.scenes.length === 2, hp);
  await p.evaluate(() => { IDBObjectStore.prototype.put = window.__put; }); const again = await save(p), now = await p.evaluate(async () => { const T = window.__T, g = await T.CampaignStore.load(T.Campaign.current.rec.id); return g.maps.map(m => JSON.parse(m.json).snap.tokens[0].hp); });
  chk('CA-W3', 'Once there is room again everything is written, and the message goes', again === true && now.includes(hp) && (await note(p)) === '', now);
  // Unsaved and no room: it can't be closed by accident
  await p.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('no room', 'QuotaExceededError'); }; window.__T.State.tokens[0].hp--; }); await openList(p); await p.click('[data-camp=just]'); await wait(p, 500);
  chk('CA-W4', 'A campaign the browser can\'t keep isn\'t put away before it is in a file', /Save It to a File/.test(await title(p)) && await p.evaluate(() => Boolean(window.__T.Campaign.current)), await title(p)); await ctx.close();
  // A browser that keeps nothing at all
  const c2 = await ctxOf(); await c2.addInitScript(() => { const o = indexedDB.open.bind(indexedDB); IDBFactory.prototype.open = function (n) { if (/campaigns/.test(n)) throw new DOMException('denied', 'SecurityError'); return o(...arguments); }; });
  const q = await page(c2); await openList(q); const said = await q.locator('#camp-sheet').innerText(); await q.click('[data-camp=new]'); await q.fill('#prompt-modal-input', 'Only Here'); await yes(q); await wait(q, 900); const n1 = await note(q); await toMap(q); await tok(q, 'Lux'); const g = await saveFile(q);
  chk('CA-W5', 'Storage refused: said plainly, the campaign works, and Save Campaign saves it', /doesn't allow saving/.test(said) && /can't keep/.test(n1) && /Lux/.test(JSON.stringify(g.o)) && !q.__errs.length, { n1, errs: q.__errs }); await c2.close();
}

async function T() {                                                                         // the same campaign in two tabs
  const ctx = await ctxOf(), a = await page(ctx); await make(a, 'Road'); await toMap(a); await tok(a, 'Lux'); await save(a);
  const c = await page(ctx, { keep: true }); await yes(c); await wait(c, 1200);
  chk('CA-T1', 'The second tab is told, the first isn\'t bothered', /another tab too/.test(await note(c)) && (await note(a)) === '', [await note(c), await note(a)]);
  await c.click('#btn-camp-note-hide');
  await tok(a, 'Brom', 'player', 525, 315); await save(a); const ra = await rec(a, 'Road');
  await c.evaluate(() => { window.__T.State.camera.x += 40; }); await save(c); await wait(c, 200); const rc = await rec(c, 'Road');
  chk('CA-T2', 'A tab that changed nothing never writes over the newer one, and offers to show it', ra.write === rc.write && /changed in another tab/.test(await note(c)), await note(c));
  await c.click('#camp-note .btn-primary'); await wait(c, 1200); chk('CA-T3', 'Show the Newer One does', /Brom/.test(JSON.stringify(await table(c))) && (await names(c)).length === 1, await names(c));
  // Both change
  await tok(a, 'Only in A', 'monster', 735, 315); await save(a); await tok(c, 'Only in B', 'monster', 735, 525); await save(c); await wait(c, 300);
  const n = await names(c), full = await c.evaluate(async () => { const T = window.__T, out = {}; for (const r of await T.CampaignStore.list()) out[r.name] = (await T.CampaignStore.load(r.id)).maps.map(m => m.json).join(); return out; });
  const other = n.find(x => x !== 'Road'); chk('CA-T4', 'Both changed: both are kept, each with its own change, and the tab says so', n.length === 2 && /Only in A/.test(full.Road) && !/Only in B/.test(full.Road) && /Only in B/.test(full[other]) && !/Only in A/.test(full[other]) && /Nothing is lost/.test(await note(c)), { n, note: await note(c) });
  await tok(a, 'A again', 'monster', 805, 315); await save(a); await tok(c, 'B again', 'monster', 805, 525); await save(c); chk('CA-T5', 'From then on each tab saves its own', (await names(c)).length === 2 && /A again/.test(await a.evaluate(async () => JSON.stringify(await window.__T.CampaignStore.load(window.__T.Campaign.current.rec.id)))), await names(c));
  // Coming back to a tab
  const d = await page(ctx, { keep: true }); await yes(d); await wait(d, 1000); await tok(c, 'B third', 'monster', 875, 525); await save(c); await d.evaluate(() => window.__T.Campaign.check()); await wait(d, 300); chk('CA-T6', 'Back on an older tab: told before anything is changed', /changed in another tab/.test(await note(d)), await note(d));
  // Deleted elsewhere
  await c.evaluate(() => { const T = window.__T; return T.Campaign.remove(T.Campaign.current.rec.id); }); await tok(d, 'Kept', 'player', 945, 525); await save(d); await wait(d, 200); chk('CA-T7', 'Deleted in one tab, changed in the other: the change is kept as a campaign of its own', (await names(d)).length === 2 && /Kept/.test(await d.evaluate(async () => JSON.stringify(await window.__T.CampaignStore.load(window.__T.Campaign.current.rec.id)))), await names(d));
  chk('CA-T8', 'No page errors', !a.__errs.length && !c.__errs.length && !d.__errs.length, [a.__errs, c.__errs, d.__errs]); await ctx.close();
}

async function F() {                                                                         // its file
  const ctx = await ctxOf(), p = await page(ctx); await make(p, 'Der Fluß: Drowned Road!'); await toMap(p); await p.evaluate(() => window.__T.MapManager.loadSampleDungeon()); await wait(p, 300);
  await p.evaluate(() => { const T = window.__T, r = T.Campaign.current.rec; r.next.notes = 'Secret note'; r.next.maps = [T.SceneManager.scenes[0].id]; T.TableChat.logEvent('chat line', { category: 'world' }); T.Campaign.changed(); });
  await p.click('#btn-rail-campaign'); const s0 = await p.innerText('#camp-sign'); const f1 = await saveFile(p, () => p.click('#btn-camp-save')); await wait(p, 300); const s1 = await p.innerText('#camp-sign'), late1 = await p.evaluate(() => document.getElementById('camp-sign').classList.contains('late'));
  const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  chk('CA-F1', 'One file with name and date in its name, a format, a version, an id, a counter and room for what comes', f1.name === `Der-Fluß-Drowned-Road-${day}.json` && f1.o.format === 'dungeonbinder-campaign' && f1.o.formatVersion === 1 && /^cmp_/.test(f1.o.campaignId) && f1.o.counter > 0 && f1.o.savedAt && Array.isArray(f1.o.scenes) && Array.isArray(f1.o.monsterSets) && ['monsters', 'items', 'handouts', 'journal'].every(k => eq(f1.o[k], [])), [f1.name, Object.keys(f1.o)]);
  await p.fill('#camp-notes', 'Secret note 2'); await wait(p, 100); await save(p); const s2 = await p.innerText('#camp-sign'), late2 = await p.evaluate(() => document.getElementById('camp-sign').classList.contains('late'));
  chk('CA-F2', 'The sign: never saved, saved today, amber again after a change', /Not saved to a file yet/.test(s0) && /Last saved to a file: today/.test(s1) && !late1 && /Not saved to a file since/.test(s2) && late2, [s0, s1, s2]);
  // Older than the browser's
  await give(p, f1.f); await wait(p, 600); const o1 = await h1(p), text = await p.innerText('#camp-sheet'); await p.click('[data-camp=back]'); await wait(p, 200); const n0 = await names(p); await give(p, f1.f); await wait(p, 500); await p.click('[data-camp=both]'); await wait(p, 700);
  const n1 = await names(p), notes = await p.evaluate(async () => (await window.__T.CampaignStore.list()).map(r => r.next.notes).sort());
  chk('CA-F3', 'An older file: its own page; Cancel changes nothing, Keep Both adds it to the list', o1 === 'This File Is an Older Copy' && /Newer/.test(text) && /Older/.test(text) && n0.length === 1 && n1.length === 2 && eq(notes, ['Secret note', 'Secret note 2']), { o1, n1, notes });
  const f2 = await saveFile(p); await give(p, f2.f); await wait(p, 700); chk('CA-F4', 'The same version just opens', (await h1(p)) === 'Next Session' && (await names(p)).length === 2 && /same as/.test(await p.innerText('#camp-say')), await p.innerText('#camp-say'));
  // On another device: opened, changed, saved, brought back
  const c2 = await ctxOf(), q = await page(c2); await openList(q); await give(q, f2.f); await wait(q, 1200); const there = await table(q), here = await table(p);
  const st = await q.evaluate(() => window.__T.CampaignPage.fileState()); chk('CA-F5', 'On another device it is the same campaign, and nothing to save yet', !diff(there.scenes, here.scenes) && !st.late && (await q.inputValue('#camp-notes')) === 'Secret note 2' && await q.evaluate(() => window.__T.Campaign.current.rec.next.maps.length === 1), diff(there.scenes, here.scenes) || st);
  await q.fill('#camp-notes', 'Written there'); await save(q); const f3 = await saveFile(q); await give(p, f3.f); await wait(p, 1200);
  chk('CA-F6', 'Newer, and unchanged here since the last match: the file is used', (await p.inputValue('#camp-notes')) === 'Written there' && (await names(p)).length === 2, await names(p));
  await p.fill('#camp-notes', 'Here'); await save(p); await q.fill('#camp-notes', 'There'); await save(q); const f4 = await saveFile(q); await give(p, f4.f); await wait(p, 600); const o2 = await h1(p); await p.click('[data-camp=both]'); await wait(p, 600);
  chk('CA-F7', 'Changed on both sides: Keep Both or Cancel, and both are there', o2 === 'Two Different Versions' && (await names(p)).length === 3 && (await p.evaluate(() => window.__T.Campaign.current.rec.next.notes)) === 'Here', [o2, await names(p)]);
  // The one that is open was only looked at in between: still the file, and no copy
  { const g1 = await saveFile(p); const cz = await ctxOf(), z = await page(cz); await openList(z); await give(z, g1.f); await wait(z, 1200); await z.fill('#camp-notes', 'From Z'); await save(z); const g2 = await saveFile(z); await cz.close(); await p.evaluate(() => { window.__T.State.camera.x += 33; }); const n = (await names(p)).length; await give(p, g2.f); await wait(p, 1300); chk('CA-F15', 'A newer file replaces the open campaign, also after looking around in it', (await p.inputValue('#camp-notes')) === 'From Z' && (await names(p)).length === n, [n, await names(p)]); await p.fill('#camp-notes', 'Here'); await save(p); }
  // A higher counter alone is not newer: the browser's version went into a file this one never saw
  const f5 = await saveFile(p); await q.fill('#camp-notes', 'x1'); await save(q); for (let i = 0; i < 6; i++) { await q.fill('#camp-notes', 'x' + i); await save(q); } const f6 = await saveFile(q); await give(p, f6.f); await wait(p, 600);
  chk('CA-F8', 'A higher counter alone never replaces what a file doesn\'t build on', f6.o.counter > f5.o.counter && (await h1(p)) === 'Two Different Versions', [f6.o.counter, f5.o.counter, await h1(p)]); await p.click('[data-camp=back]');
  // Unknown fields, two of them on a hero and a map
  const u = JSON.parse(JSON.stringify(f2.o)); u.campaignId = 'cmp_' + 'ab'.repeat(10); u.name = 'From Later'; u.weather = { rain: 3 }; u.journal = [{ id: 1, text: 'later' }]; u.next.fights = ['f1']; u.scenes[0].mood = 'grim'; u.scenes[0].snapshot.smell = 'moss'; u.scenes[0].snapshot.map.biome = 'cave'; u.scenes[0].snapshot.tokens[0].secretLoot = 'ZZLOOT'; u.scenes[0].snapshot.obstacles[0].runes = 'ZZRUNE'; u.partyNotes = [{ name: 'Isaura', text: 'hm', oath: 'ZZOATH' }];
  await openList(p); await give(p, put(u)); await wait(p, 1200); const inSnap = JSON.stringify(await table(p)); await toMap(p); await p.evaluate(() => { window.__T.State.tokens[0].hp--; }); await save(p); await p.reload(); await p.waitForFunction(() => window.__T && window.__T.State); await wait(p, 600); await yes(p); await wait(p, 900); const f7 = await saveFile(p), t7 = f7.o.scenes[0].snapshot;
  chk('CA-F9', 'Fields this app doesn\'t know survive opening, a change, a reload and saving, and are never on the map itself', f7.o.weather?.rain === 3 && f7.o.journal[0]?.text === 'later' && eq(f7.o.next.fights, ['f1']) && f7.o.scenes[0].mood === 'grim' && t7.smell === 'moss' && t7.map.biome === 'cave' && t7.tokens[0].secretLoot === 'ZZLOOT' && t7.obstacles[0].runes === 'ZZRUNE' && f7.o.partyNotes[0].oath === 'ZZOATH' && !/ZZLOOT|ZZRUNE|"smell"|"biome"/.test(inSnap), { top: f7.o.weather, tok: t7.tokens[0].secretLoot, onMap: /ZZLOOT|ZZRUNE|"smell"|"biome"/.test(inSnap) });
  // The other buttons that save everything save the campaign while one is open
  if (await p.locator('#btn-maps-save').count()) { await toMap(p); await p.evaluate(() => window.__T.UI.toggleMaps(true)); const says = await p.innerText('.maps-save'), g = await saveFile(p, () => p.click('#btn-maps-save')); await p.evaluate(() => window.__T.Campaign.toBlank()); const plain = await p.evaluate(() => document.querySelector('.maps-save').textContent); await openC(p, 'From Later'); chk('CA-F16', 'Your Maps saves the campaign while one is open, and says so', /Save Campaign/.test(says) && /Your Campaigns/.test(says) && g.o.format === 'dungeonbinder-campaign' && /Save the Whole Table/.test(plain), [says, plain]); }
  // Newer format, damaged
  const cnt = await names(p), was = await table(p); await openList(p); await give(p, put({ ...f2.o, formatVersion: 2 })); await wait(p, 400); const nt = await title(p); await yes(p); const says = []; for (const bad of [{ ...f2.o, formatVersion: '1' }, { ...f2.o, scenes: 'x' }, { ...f2.o, scenes: [null, 3] }, { format: 'dungeonbinder-campaign' }]) { await give(p, put(bad)); await wait(p, 300); says.push(await p.innerText('#camp-say')); } await give(p, put('{"a":')); await wait(p, 300); says.push(await p.innerText('#camp-say'));
  chk('CA-F10', 'A newer format is refused with a clear message, a damaged file too, and nothing changes', /Newer Dungeonbinder/.test(nt) && says.every(s => /damaged|can't be read/.test(s)) && eq(cnt, await names(p)) && eq(was, await table(p)), { nt, says });
  // Nothing that opens a room or a hero
  const keys = new Set(); (function walk(o) { if (o && typeof o === 'object') for (const k in o) { keys.add(k); walk(o[k]); } })(f2.o); const bad = [...keys].filter(k => /secret$|token$|^key$|room$|code|ticket|grant|device|chat/i.test(k) && !['secret', 'waitingRoom'].includes(k));
  chk('CA-F11', 'No room code, table key, Co-DM secret, Player link or chat in it', !bad.length && !/chat line/.test(JSON.stringify(f2.o)), bad);
  // As a table in the app as it is live now
  const c3 = await ctxOf(), l = await page(c3, { url: LIVE }); await l.setInputFiles('#session-file-input', f2.f); await wait(l, 1500); const old = await table(l); chk('CA-F12', 'The live app opens it as a table', !diff(old.scenes, here.scenes), diff(old.scenes, here.scenes)); await c3.close();
  // Every way in: Save or Open, dropped on the map, beside other maps
  for (const [n, how] of [['Save or Open', (x) => x.setInputFiles('#session-file-input', f2.f)], ['Your Maps', (x) => x.setInputFiles('#scene-import-input', f2.f)], ['a drop on the map', async (x) => { const d = await x.evaluateHandle((t) => { const d = new DataTransfer(); d.items.add(new File([t], 'c.json', { type: 'application/json' })); return d; }, fs.readFileSync(f2.f, 'utf8')); await x.dispatchEvent('#viewport', 'drop', { dataTransfer: d }); }], ['the campaign list', (x) => give(x, f2.f)]]) {
    const cx = await ctxOf(), x = await page(cx); await how(x); await wait(x, 1500); chk(`CA-F13-${n}`, `By way of ${n} it opens as the campaign`, (await h1(x)) === 'Next Session' && (await names(x)).length === 1 && !x.__errs.length, [await h1(x), x.__errs]); await cx.close();
  }
  chk('CA-F14', 'No page errors', !p.__errs.length && !q.__errs.length, [p.__errs, q.__errs]); await ctx.close(); await c2.close();
}

async function O() {                                                                         // tables, sessions and autosaves from before
  const c0 = await ctxOf(), l = await page(c0, { url: LIVE });
  await l.evaluate(() => window.__T.MapManager.loadSampleDungeon()); await wait(l, 400); await l.evaluate(() => { const T = window.__T; T.State.tokens[0].hp = 7; T.InitiativeTracker.addTokens(T.State.tokens.slice(), { start: true }); });
  const session = await saveFile(l, () => l.evaluate(() => { window.__T.SessionManager.exportToFile(); }));
  await l.evaluate(() => window.__T.SceneManager.createNewScene()); await wait(l, 500); await tok(l, 'Merrow', 'monster'); await wall(l, 'w_old'); await l.setInputFiles('#map-file-input', path.join(__dirname, 'fx/red.png')); await wait(l, 600); if (await title(l)) await yes(l); await wait(l, 500);
  await l.evaluate(() => { const s = window.__T.SceneManager.getActiveScene(); s.name = 'Red Cave'; s.nameChosen = true; });
  const whole = await saveFile(l, () => l.evaluate(() => { window.__T.SceneManager.exportCampaignToFile(); }));
  const ways = { button: (x, f) => x.setInputFiles('#session-file-input', f), beside: (x, f) => x.setInputFiles('#scene-import-input', f), drop: async (x, f) => { const d = await x.evaluateHandle((t) => { const d = new DataTransfer(); d.items.add(new File([t], 'c.json', { type: 'application/json' })); return d; }, fs.readFileSync(f, 'utf8')); await x.dispatchEvent('#viewport', 'drop', { dataTransfer: d }); }, folder: (x, f) => x.evaluate((t) => { const T = window.__T, file = new File([t], 'c.json', { type: 'application/json' }); T.LocalFolderManager.handle = {}; T.LocalFolderManager.permission = 'granted'; T.LocalFolderManager.folderName = 'Maps'; T.LocalFolderManager.getFileByRelPath = async () => file; return T.LocalFolderManager.openSceneLink('c.json').then(String); }, fs.readFileSync(f, 'utf8')) };
  const noIds = (t) => JSON.parse(JSON.stringify({ ...t, live: 0, active: 0, scenes: t.scenes.map(s => ({ ...s, id: 0 })) }));
  for (const [kind, f] of [['table', whole.f], ['session', session.f]]) for (const w in ways) {
    const got = []; for (const url of [LIVE, APP]) { const cx = await ctxOf(), x = await page(cx, { url }); let k = ''; try { k = await ways[w](x, f); } catch (e) { k = e.message; } await wait(x, 1300); if (await title(x)) { await yes(x); await wait(x, 1000); } got.push({ t: await table(x), errs: x.__errs, title: await title(x), k, camp: await x.evaluate(() => Boolean(window.__T.Campaign?.current)) }); await cx.close(); }
    // The first map of a session opened beside a blank one is made new each time, ids and all
    const d = diff(noIds(got[0].t), noIds(got[1].t)); chk(`CA-O1-${kind}-${w}`, `A ${kind} file from the live app opens the same by ${w}`, !d && !got[1].errs.length && !got[1].camp && got[1].t.scenes.length >= 1 && /Merrow|Isaura/.test(JSON.stringify(got[1].t)), d || got.map(g => [g.t.scenes.length, g.errs, g.k]));
  }
  // The autosave of the live app, read by this one
  const still = (s) => String(s).replace(/"exportedAt":"[^"]*"/g, '');      // the live app may save once more as its page closes: only the time differs
  await l.evaluate(() => window.__T.AutosaveManager.saveNow()); const lt = await table(l), raw = await latest(l); await l.close();
  const n = await page(c0, { keep: true }); const q = [await title(n), await label(n)]; await yes(n); await wait(n, 1200); const nt = await table(n);
  chk('CA-O2', 'The live app\'s own autosave is offered and comes back the same, and stays there', /Carry On/.test(q[0]) && /Red Cave/.test(q[1]) && !diff(lt, nt) && still(raw) === still(await latest(n)), diff(lt, nt) || q);
  // Opened over a campaign: the campaign stays whole
  await make(n, 'Road').catch(() => {}); await toMap(n); await tok(n, 'Lux'); await save(n); const camp = await table(n); await n.setInputFiles('#session-file-input', whole.f); await wait(n, 700); const ask = [await title(n), await label(n)]; await yes(n); await wait(n, 1300);
  const after = await table(n), un = await n.evaluate(() => window.__T.Campaign.current === null); await openC(n, 'Road').catch(() => {}); if (await title(n)) { await yes(n); await wait(n, 1000); } const again = await table(n);
  chk('CA-O3', 'A table file opened while a campaign is open says so, opens as a table, and the campaign is whole', /stays in Your Campaigns/.test(ask[1]) && un && /Red Cave/.test(JSON.stringify(after)) && !diff(camp, again), diff(camp, again) || ask);
  await toMap(n); await n.setInputFiles('#scene-import-input', session.f); await wait(n, 1300); await save(n); chk('CA-O4', 'A saved map opened beside the campaign\'s maps joins the campaign', (await rec(n, 'Road')).maps.length === 2, (await rec(n, 'Road')).maps.map(m => m.name)); chk('CA-O5', 'No page errors', !n.__errs.length, n.__errs); await c0.close();
}

async function V() {                                                                         // a map that moves
  const ctx = await ctxOf(), p = await page(ctx); await make(p, 'Moving'); await p.setInputFiles('#camp-map-input', path.join(__dirname, 'fx/map.webm')); await wait(p, 1500); await tok(p, 'Lux', 'player', 60, 60); await save(p);
  const vid = (x) => x.evaluate(() => { const m = window.__T.State.map; return [m.isVideo, m.videoBlob?.size || 0, m.width, m.height]; }), v0 = await vid(p), n0 = await p.evaluate(() => window.__T.SceneManager.scenes.length);
  await p.evaluate(() => { window.__puts = []; const o = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v, k) { window.__puts.push(this.name + ':' + k); return o.call(this, v, k); }; window.__T.State.tokens[0].hp--; }); await save(p); const puts = await p.evaluate(() => window.__puts.map(x => x.replace(/cmp_\w+/, 'C')));
  chk('CA-V1', 'Added to the campaign in place of its empty grid; a small change writes one map, not the video', v0[0] && v0[1] > 0 && n0 === 1 && puts.length === 2 && !puts.some(x => /media/.test(x)), { v0, n0, puts });
  await p.reload(); await p.waitForFunction(() => window.__T && window.__T.State); await wait(p, 600); await yes(p); await wait(p, 1500); chk('CA-V2', 'After a reload it moves, with the hero on it', eq(await vid(p), v0) && await p.evaluate(() => window.__T.State.tokens.length === 1), await vid(p));
  await p.evaluate(() => window.__T.SceneManager.createNewScene()); await wait(p, 600); const f = await saveFile(p), vs = f.o.scenes.find(s => s.snapshot.map.isVideo); const c2 = await ctxOf(), q = await page(c2); await openList(q); await give(q, f.f); await wait(q, 1500); await q.evaluate(() => { const S = window.__T.SceneManager; return S.switchToScene(S.scenes[0].id); }); await wait(q, 900);
  chk('CA-V3', 'The file has the video in it, and another device plays it', /^data:video/.test(vs?.snapshot.map.videoDataUrl || '') && eq(await vid(q), v0), await vid(q));
  // Very big: leaving them out is offered
  await q.evaluate(() => { window.__T.CampaignFile.BIG_VIDEOS = 10; }); await q.evaluate(() => { window.__T.Campaign.saveFile(); }); await wait(q, 400); const ask = [await title(q), await label(q)]; const g = await saveFile(q, () => yes(q)), said = await q.evaluate(() => window.__T.CampaignPage.isOpen() ? document.getElementById('camp-say').textContent : document.getElementById('toast').textContent), out = g.o.scenes[0].snapshot.map;
  chk('CA-V4', 'Very big: leaving the videos out is offered, with the names of the maps; a still goes in instead', /Leave the Videos Out/.test(ask[0]) && /map/.test(ask[1]) && !out.videoDataUrl && /^data:image/.test(out.posterDataUrl || '') && /need their video again/.test(said), { ask, said });
  await p.evaluate(() => window.__T.Campaign.save()); await q.evaluate(() => { window.__T.Campaign.current.rec.next.notes = 'n'; window.__T.Campaign.changed(); return window.__T.Campaign.save(); }); await q.evaluate(() => { window.__T.Campaign.saveFile(); }); await wait(q, 400); const g2 = await saveFile(q, () => yes(q));
  await openList(p); await give(p, g2.f); await wait(p, 1600); await p.evaluate(() => { const S = window.__T.SceneManager; return S.switchToScene(S.scenes[0].id); }); await wait(p, 1000); chk('CA-V5', 'A newer file without its video, opened where the video still is: it keeps moving', (await p.evaluate(() => window.__T.Campaign.current.rec.next.notes)) === 'n' && eq(await vid(p), v0), await vid(p));
  const c3 = await ctxOf(), r = await page(c3); await openList(r); await give(r, g2.f); await wait(r, 1500); const need = await r.innerText('#camp-say'); await r.evaluate(() => { const S = window.__T.SceneManager; return S.switchToScene(S.scenes[0].id); }); await wait(r, 900); chk('CA-V6', 'Where it isn\'t: the still at the same size with the hero, and the maps that need it are named', /need their video again/.test(need) && eq((await vid(r)).slice(2), v0.slice(2)) && await r.evaluate(() => window.__T.State.tokens.length === 1), [need, await vid(r)]);
  chk('CA-V7', 'No page errors', ![p, q, r].some(x => x.__errs.length), [p.__errs, q.__errs, r.__errs]); await ctx.close(); await c2.close(); await c3.close();
}

async function H() {                                                                         // hostile files
  const ctx = await ctxOf(), p = await page(ctx); await p.evaluate(() => { window.__pwn = 0; }); const X = '<img src=x onerror="window.__pwn=1">"\'><script>window.__pwn=1</script>', snap = (more = {}) => ({ app: 'ArcaneTable VTT', version: 1, map: { name: X, width: 700, height: 700, dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' }, grid: { cellSize: 70 }, tokens: [{ id: X, name: X, label: X, type: 'player', x: 100, y: 100, avatarDataUrl: `javascript:window.__pwn=1` }, { id: '__proto__', name: 'Proto', type: 'player', x: 170, y: 100, polluted: 1 }, null, 7], ...more });
  const o = `{"format":"dungeonbinder-campaign","formatVersion":1,"__proto__":{"polluted":1},"campaignId":${JSON.stringify(X)},"name":${JSON.stringify(X)},"counter":-5,"stamp":{"a":1},"trail":"x","savedAt":"never","activeSceneId":"nope","liveSceneId":7,"next":{"maps":["zz",${JSON.stringify(X)}],"notes":${JSON.stringify(X + 'y'.repeat(60000))},"__proto__":{"polluted":1}},"partyNotes":[{"cf":${JSON.stringify(X)},"ids":[1,{}],"name":${JSON.stringify(X)},"text":${JSON.stringify(X)}},"x",null],"monsterSets":[{"id":${JSON.stringify(X)},"name":${JSON.stringify(X)},"monsters":[{"name":${JSON.stringify(X)}}]},4],"scenes":${JSON.stringify([{ id: 's1', name: X, snapshot: snap(), camera: { x: 'a' }, partyGone: [{}, X] }, { id: 's1', name: { a: 1 }, snapshot: snap({ map: { name: 'V', isVideo: true, videoDataUrl: 'data:video/mp4;base64,@@@@', width: 9e9, height: -1 } }) }, { id: X, name: 'C', snapshot: 'zz' }, { id: '__proto__', snapshot: [] }])}}`;
  await openList(p); await give(p, put(o)); await wait(p, 1500); const st = await p.evaluate(() => { const T = window.__T, c = T.Campaign.current; return c && { n: T.SceneManager.scenes.length, ids: T.SceneManager.scenes.map(s => s.id), id: c.rec.id, counter: c.rec.counter, stamp: c.rec.stamp, notes: c.rec.next.notes.length, maps: c.rec.next.maps, name: c.rec.name.length }; });
  for (const v of ['maps', 'party', 'next', 'list']) { await p.evaluate((v) => window.__T.CampaignPage.show(v), v); await wait(p, 250); } await openList(p); await p.locator('[data-camp=delete]').first().click(); await wait(p, 200); await openList(p); await p.evaluate(() => { const S = window.__T.SceneManager; return S.switchToScene(S.scenes[2].id); }); await wait(p, 400);
  const bad = await p.evaluate(() => ({ pwn: window.__pwn, poll: ({}).polluted, tags: document.querySelectorAll('#camp script, #camp img[src="x"]').length }));
  chk('CA-H1', 'A file full of code, wrong types and doubled ids opens as text, with ids of our own, and runs nothing', st && st.n === 4 && new Set(st.ids).size === 4 && st.ids.every(i => /^[\w.:-]+$/.test(i)) && /^cmp_[0-9a-f]+$/.test(st.id) && st.counter === 1 && /^[0-9a-f]+$/.test(st.stamp) && st.notes === 50000 && !st.maps.length && st.name <= 60 && !bad.pwn && bad.poll === undefined && !bad.tags, { st, bad });
  const f = await saveFile(p); await save(p); await p.reload(); await p.waitForFunction(() => window.__T && window.__T.State); await wait(p, 600); await yes(p); await wait(p, 900); chk('CA-H2', 'It can be saved and opened again', f.o.scenes.length === 4 && await p.evaluate(() => window.__T.SceneManager.scenes.length === 4 && ({}).polluted === undefined && !window.__pwn), await p.evaluate(() => [window.__T.SceneManager.scenes.length, window.__pwn, window.__T.Campaign.current?.rec.name, document.getElementById('prompt-modal-title').textContent, document.getElementById('toast').textContent]));
  chk('CA-H3', 'No page errors', !p.__errs.length, p.__errs.slice(0, 4)); await ctx.close();
}

async function P() {                                                                         // nothing is sent
  const ctx = await ctxOf(), dm = await page(ctx); const W = ['ZZCAMPNAME', 'ZZNOTES', 'ZZHERONOTE', 'ZZHIDDENMAP', 'ZZLATERLOOT', 'cmp_', 'campaign', 'Campaign'];
  await make(dm, 'ZZCAMPNAME'); await toMap(dm); await dm.evaluate(() => window.__T.MapManager.loadSampleDungeon()); await wait(dm, 300); await dm.evaluate(() => window.__T.OnlineRoom.hostRoom('CAMP-4821-K7QM')); await wait(dm, 1200);
  const tv = await page(ctx, { hash: '#player' }); const c2 = await ctxOf(PHONE), pl = await page(c2, { hash: '#room=CAMP-4821-K7QM' }); await wait(pl, 2000);
  const c3 = await ctxOf(), co = await page(c3, { hash: '#room=CAMP-4821-K7QM' }); await wait(co, 1800); await dm.evaluate(() => { const T = window.__T, c = T.OnlineRoom.connections.filter(x => x.open).pop(); T.CoDm.grant(c); }).catch(() => {}); await wait(co, 500); const isCo = await co.evaluate(() => window.__T.CoDm.isCoDmClient());
  await dm.click('#btn-rail-campaign'); await dm.fill('#camp-notes', 'ZZNOTES'); await dm.click('[data-camp-tab=party]'); await dm.fill('[data-hero="0"]', 'ZZHERONOTE'); await dm.click('[data-camp-tab=maps]'); await dm.check('[data-camp=pick]'); await save(dm);
  const during = await pl.evaluate(() => [window.__T.State.map.name, window.__T.State.tokens.length]); const during2 = await tv.evaluate(() => [window.__T.State.map.name, window.__T.State.tokens.length]);
  chk('CA-P1', 'While the DM is on the prep screen Players and the TV keep the live map', during[0] === 'The Sunken Keep' && during[1] === 4 && eq(during, during2), [during, during2]);
  await dm.click('[data-camp=add-empty]'); await dm.waitForFunction(() => window.__T.SceneManager.scenes.length === 2 && !window.__T.SceneManager._switching); await dm.locator('[data-camp=map]').last().click(); await wait(dm, 700); await dm.evaluate(() => { const T = window.__T, s = T.SceneManager.getActiveScene(); s.name = 'ZZHIDDENMAP'; T.State.map.name = 'ZZHIDDENMAP'; T.SceneManager.renderSceneBar(); const live = T.SceneManager.getLiveScene(); live.keep = { lists: 1, tokens: { [live.snapshot.tokens[0].id]: { secretLoot: 'ZZLATERLOOT' } } }; T.Campaign.changed(); T.SyncManager.broadcastNow({ includeMap: true, includeFog: true }); }); await save(dm); await saveFile(dm);
  await dm.click('#btn-rail-campaign'); await dm.locator('[data-camp=start]:visible').click(); await wait(dm, 900); await tok(dm, 'Mo'); await dm.evaluate(() => window.__T.SyncManager.broadcastNow({ includeMap: true, includeFog: true })); await wait(dm, 700);
  await dm.evaluate(() => { window.__T.SyncManager.stopSharing; }); await openList(dm); await dm.click('[data-camp=new]'); await dm.fill('#prompt-modal-input', 'ZZCAMPNAME two'); await yes(dm); await wait(dm, 600); const watch = [await title(dm), await label(dm)]; await yes(dm); await wait(dm, 1300);
  const hits = []; let count = 0; for (const [n, x] of [['Player', pl], ['TV', tv], ['Co-DM', co]]) { const rx = await x.evaluate(() => (window.__rx || []).map(m => JSON.stringify(m))); count += rx.length; for (const w of W) { const m = rx.find(r => r.includes(w)); if (m) hits.push([n, w, m.slice(Math.max(0, m.indexOf(w) - 60), m.indexOf(w) + 40)]); } const dom = await x.evaluate((W) => { const h = document.documentElement.outerHTML.replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, ''); return [W.filter(w => w.startsWith('ZZ') && h.includes(w)), Boolean(document.querySelector('#camp, #camp-note, #btn-campaigns, #btn-rail-campaign, #btn-make-campaign, #fv-campaigns')), window.__T.Campaign.current]; }, W); if (dom[0].length || dom[1] || dom[2]) hits.push([n, 'page', dom]); }
  chk('CA-P2', 'In every message to a Player, a Co-DM and the TV: no campaign, name, note, or that one is open. Their pages have none of it', isCo && count > 20 && !hits.length, { isCo, count, hits });
  chk('CA-P3', 'With Players watching, opening another one says their map changes', /Players Are Watching/.test(watch[0]) && /see its map/.test(watch[1]) && (await pl.evaluate(() => window.__T.State.tokens.length)) === 0, watch);
  const store = await pl.evaluate(async () => [Object.keys(window.localStorage).filter(k => /campaign/i.test(k)), indexedDB.databases ? (await indexedDB.databases()).map(d => d.name).filter(n => /campaign/i.test(n)) : []]); chk('CA-P4', 'Nothing of it is kept on a Player\'s device', !store[0].length && !store[1].length, store);
  chk('CA-P5', 'No page errors', ![dm, tv, pl, co].some(x => x.__errs.length), [dm, tv, pl, co].map(x => x.__errs)); await ctx.close(); await c2.close(); await c3.close();
}

async function N() {                                                                         // sizes, words, keys
  for (const [n, o] of [['390x844', PHONE], ['390x640', { ...PHONE, viewport: { width: 390, height: 640 } }], ['820x1180', { viewport: { width: 820, height: 1180 }, hasTouch: true }], ['1280x800', {}]]) {
    const ctx = await ctxOf(o), p = await page(ctx); await make(p, 'A Rather Long Name for a Campaign on the Drowned Road'); await toMap(p); await p.evaluate(() => window.__T.MapManager.loadSampleDungeon()); await wait(p, 300); await p.evaluate(() => window.__T.SceneManager.createNewScene()); await wait(p, 500); await p.evaluate(() => { const T = window.__T; T.Campaign.current.rec.next.maps = T.SceneManager.scenes.map(s => s.id); }); await save(p); const f = await saveFile(p); await p.evaluate(() => { window.__T.Campaign.current.rec.next.notes = 'x'; }); await save(p);
    const bad = [];
    for (const v of ['next', 'maps', 'party', 'list', 'older', 'delete']) {
      if (v === 'older') { await give(p, f.f); await wait(p, 500); } else if (v === 'delete') { await openList(p); await p.click('[data-camp=delete]'); } else await p.evaluate((v) => window.__T.CampaignPage.show(v), v); await wait(p, 350);
      bad.push(...await p.evaluate((v) => {
        const out = [], root = document.getElementById('camp'), W = innerWidth, vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
        if (root.scrollWidth > W || document.getElementById('camp-sheet').scrollWidth > document.getElementById('camp-sheet').clientWidth + 1) out.push([v, 'wider than the screen']);
        for (const e of root.querySelectorAll('button, textarea, label.camp-pick')) if (vis(e) && !e.closest('.more-below')) { const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) out.push([v, 'small', e.textContent.trim() || e.id, r.width, r.height]); if (r.left < -1 || r.right > W + 1) out.push([v, 'off', e.textContent.trim()]); }
        for (const e of root.querySelectorAll('*')) if (vis(e) && [...e.childNodes].some(c => c.nodeType === 3 && c.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 15) out.push([v, 'tiny', e.textContent.slice(0, 20)]);
        for (const e of root.querySelectorAll('.camp-sheet .btn, .camp-sheet h1, .camp-sheet h2, .strap-btn')) if (vis(e)) for (const w of e.innerText.trim().split(/\s+/).slice(0, 8)) if (/^[a-z]/.test(w) && !/^(a|an|the|to|of|for|on|in|is|with|and)$/.test(w)) out.push([v, 'words', e.innerText]);
        const p = document.getElementById('camp-sheet'), more = p.scrollHeight - p.clientHeight > 60, sign = [...document.querySelectorAll('.more-below')].some(s => s.previousElementSibling === p && !s.hidden); if (more !== sign) out.push([v, 'arrow for more below', more, sign]);
        if (!/camp/.test(document.activeElement?.id || '') && !document.activeElement?.closest('#camp')) out.push([v, 'focus', document.activeElement?.outerHTML.slice(0, 60)]);
        return out;
      }, v));
      if (process.env.CAMP_SHOTS) await p.screenshot({ path: `${L.S}/shots/camp-${n}-${v}.png` });
    }
    chk(`CA-N1-${n}`, `At ${n}: every page fits, 44 px targets, 15 px text, capitals, the arrow for more below, focus inside`, !bad.length, bad.slice(0, 8));
    await p.keyboard.press('Escape'); const e1 = await h1(p); await p.keyboard.press('Escape'); const e2 = await h1(p); chk(`CA-N2-${n}`, `At ${n}: Esc goes back to the list, then to the map`, e1 === 'Your Campaigns' && e2 === '', [e1, e2]);
    const rail = await p.evaluate(() => { const l = document.querySelector('.leftbar'), r = document.getElementById('btn-rail-campaign').getBoundingClientRect(); return [l.scrollWidth <= l.clientWidth + 1, r.left >= 0 && r.right <= innerWidth && r.width >= 44 && r.height >= 44, [...l.querySelectorAll('.tool-btn')].filter(b => b.offsetWidth && b.scrollWidth > b.clientWidth + 1).map(b => b.textContent)]; }); chk(`CA-N3-${n}`, `At ${n}: the Campaign button fits in the tool bar`, rail[0] && rail[1] && !rail[2].length, rail);
    if (n === '1280x800') {
      const tool = await p.evaluate(() => { const T = window.__T; T.UI.go('move'); return T.State.activeTool; }); await p.click('#btn-rail-campaign'); await p.keyboard.press('w'); await p.keyboard.press('Delete'); await p.keyboard.press('Control+z'); const t2 = await p.evaluate(() => window.__T.State.activeTool); chk('CA-N4', 'Keys for the map do nothing while the page is open', tool === t2, [tool, t2]);
      const out = []; for (let i = 0; i < 14; i++) { await p.keyboard.press('Tab'); out.push(await p.evaluate(() => Boolean(document.activeElement === document.body || document.activeElement.closest('#camp, #camp-note')))); } chk('CA-N5', 'Tab stays on the page', out.every(Boolean), out); await p.keyboard.press('Escape'); chk('CA-N6', 'Closing gives the focus back to the button it was opened with', (await p.evaluate(() => document.activeElement.id)) === 'btn-rail-campaign', await p.evaluate(() => document.activeElement.id));
    }
    chk(`CA-N7-${n}`, 'No page errors', !p.__errs.length, p.__errs.slice(0, 3)); await ctx.close();
  }
}

async function E() {                                                                         // the way in: the button, the start page, the first page, Getting Ready
  const vis = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); return Boolean(e) && e.getClientRects().length > 0; }, sel);
  const shot = async (p, n) => { if (process.env.CAMP_SHOTS) await p.screenshot({ path: `${L.S}/shots/camp-entry-${n}.png` }); };
  for (const [n, o] of [['1280x800', {}], ['1024x768', { viewport: { width: 1024, height: 768 } }], ['390x844', PHONE], ['360x640', { ...PHONE, viewport: { width: 360, height: 640 } }]]) {
    const ctx = await ctxOf({ ...o, keepBook: true }), p = await page(ctx), phone = Boolean(o.hasTouch);
    // The first page: campaigns come first, every row can be reached
    const rows = await p.evaluate(() => { const box = document.getElementById('first-visit'), out = [...box.querySelectorAll('.fv-own')].map(r => { const b = r.querySelector('.btn'); b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return [r.innerText.replace(/\s+/g, ' ').trim(), b.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)) && q.height >= 44 && r.scrollWidth <= r.clientWidth + 1]; }); box.scrollTop = 0; return out; });
    await shot(p, `book-${n}`);
    await p.click('#btn-fv-campaigns'); const asks = await title(p); await shot(p, `name-${n}`); await p.keyboard.press('Escape'); await wait(p, 150);
    chk(`CA-E1-${n}`, `At ${n}: a campaign is the first row of the first page, and asks for its name straight away; Esc leaves the first page as it was`, rows.length === 4 && /Campaign.*Maps, monsters, party and notes, kept together/.test(rows[0][0]) && rows.every(r => r[1]) && asks === 'New Campaign' && await vis(p, '#first-visit') && (await title(p)) === '', [rows, asks]);
    // Without a campaign: the button, two presses to its name
    await p.click('#fv-empty'); await wait(p, 300); await p.evaluate(() => { document.getElementById('tutor-note').hidden = true; });
    const rail = () => p.evaluate(() => { const l = document.querySelector('.leftbar'), r = document.getElementById('btn-rail-campaign').getBoundingClientRect(), all = [...l.querySelectorAll('.tool-btn')].filter(b => b.offsetWidth); return { fits: l.scrollWidth <= l.clientWidth + 1 && (l.scrollHeight <= l.clientHeight + 1 || innerWidth <= 768) && all.every(b => { const q = b.getBoundingClientRect(), t = b.querySelector('span').getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth && q.width >= 44 && t.left >= q.left - 0.5 && t.right <= q.right + 0.5; }), size: r.width >= 44 && r.height >= 44, all: all.map(b => b.innerText.trim()) }; });
    const r0 = await rail(); await shot(p, `map-${n}`); await p.click('#btn-rail-campaign'); await wait(p, 250);
    const start = await p.evaluate(() => ({ t: document.getElementById('camp-sheet').innerText, b: [...document.querySelectorAll('#camp-sheet button')].map(b => b.innerText.split('\n')[0]), small: [...document.querySelectorAll('#camp-sheet button, #btn-camp-close')].filter(b => b.getBoundingClientRect().height < 44).length })); await shot(p, `start-${n}`);
    await p.keyboard.press('Escape'); await wait(p, 100); const gone = await h1(p); await p.click('#btn-rail-campaign'); await wait(p, 200); await p.click('#btn-camp-close'); const gone2 = await h1(p);
    chk(`CA-E2-${n}`, `At ${n}: the Campaign button is there without one and fits; it opens a short start page that closes by Esc and x`, r0.fits && r0.size && eq(start.b, ['New Campaign', 'Open a File']) && /in one place/.test(start.t) && !start.small && gone === '' && gone2 === '', [r0, start, gone, gone2]);
    await p.click('#btn-rail-campaign'); await p.click('[data-camp=new]'); const named = await title(p); await p.fill('#prompt-modal-input', 'Mill Road'); await yes(p); await p.waitForFunction(() => window.__T.Campaign.current && !window.__T.Campaign.current.loading); await wait(p, 300);
    const steps = await vis(p, '#camp-steps'), sheet = await p.innerText('#camp-sheet'); await toMap(p); await wait(p, 150); const r1 = await rail(); await p.click('#btn-rail-campaign'); const next = await vis(p, '#camp-notes');
    await openList(p); const top = await p.evaluate(() => { const a = document.querySelector('[data-camp=new]').getBoundingClientRect(), b = document.getElementById('camp-list').getBoundingClientRect(); return a.bottom <= b.top; }); await shot(p, `list-${n}`);
    chk(`CA-E3-${n}`, `At ${n}: named after two presses, it opens on Next Session with First Steps; the button then leads there, and New Campaign is above the list`, named === 'New Campaign' && steps && /Next Session|Mill Road/.test(sheet) && r1.fits && r1.all.includes('Campaign') && next && top, [named, steps, r1, next, top]);
    chk(`CA-E4-${n}`, 'No page errors', !p.__errs.length, p.__errs.slice(0, 3)); await ctx.close();
  }
  for (const [n, o] of [['1280', {}], ['390', PHONE]]) {                                       // Getting Ready, a table with something on it, the practice map
    const ctx = await ctxOf(o), p = await page(ctx), sheet = () => p.evaluate(() => { window.__T.UI.go('home'); window.__T.UI.setInspectorCollapsed(false); }).then(() => wait(p, 300));
    await sheet(); const link = await vis(p, '#btn-gr-campaign'); await shot(p, `ready-${n}`); await p.click('#btn-gr-campaign'); const asks = await title(p); await no(p);
    await tok(p, 'Lux'); await wait(p, 100); await p.evaluate(() => window.__T.CampaignPage.show('next')); await wait(p, 300); const has = await p.innerText('#camp-sheet'); await shot(p, `table-${n}`);
    await p.click('[data-camp=table]'); await p.fill('#prompt-modal-input', 'From Here'); await yes(p); await p.waitForFunction(() => window.__T.Campaign.current); await wait(p, 500); const kept = await p.evaluate(() => window.__T.State.tokens.map(t => t.name)); await toMap(p); await sheet();
    chk(`CA-E5-${n}`, `At ${n}: Getting Ready offers a campaign instead of a map, only without one; a table with someone on it can become one from the start page`, link && asks === 'New Campaign' && /Make This Table a Campaign\s+A copy\. This table stays too/.test(has) && eq(kept, ['Lux']) && !(await vis(p, '#btn-gr-campaign')), [link, asks, has, kept]);
    const more = await p.evaluate(() => Boolean(document.getElementById('btn-campaigns'))); await p.evaluate(() => window.__T.Tutorial.start(1)); await wait(p, 900); const prac = await vis(p, '#btn-rail-campaign'); await p.evaluate(() => window.__T.Tutorial.goHome()); await wait(p, 900);
    const home = await vis(p, '#btn-rail-campaign'); await p.evaluate(() => window.__T.UI.setViewMode('player')); await wait(p, 200); const eye = await vis(p, '#btn-rail-campaign');
    chk(`CA-E6-${n}`, `At ${n}: no Campaign button on the practice map or in See What Players See; it is back on the DM's own map`, !more && !prac && home && !eye, [more, prac, home, eye]);
    const tv = await page(ctx, { hash: '#player' }); chk(`CA-E7-${n}`, 'None on the TV', !(await vis(tv, '#btn-rail-campaign')) && !(await tv.evaluate(() => document.body.innerText)).includes('Campaign'), 'there');
    chk(`CA-E8-${n}`, 'No page errors', !p.__errs.length && !tv.__errs.length, p.__errs.slice(0, 3)); await ctx.close();
  }
}

async function K() {                                                                         // the tutorial, and the reminder
  const ctx = await ctxOf(), p = await page(ctx); await make(p, 'Road'); await toMap(p); await p.evaluate(() => window.__T.Tutorial.start(1)); await wait(p, 900); const on = await p.evaluate(() => window.__T.SceneManager.scenes.some(s => s.practice)); await p.evaluate(() => { window.__T.State.tokens[0].hp = 3; }); await save(p); const during = await rec(p, 'Road'), f = await saveFile(p);
  await p.evaluate(() => window.__T.Tutorial.skip()); await wait(p, 1200); if (await title(p)) await yes(p); await wait(p, 500); await save(p); const after = await rec(p, 'Road');
  chk('CA-K1', 'The tutorial\'s map is never part of a campaign: not while on it, not in the file, not afterwards', on && during.maps.length === 1 && f.o.scenes.length === 1 && after.maps.length === 1 && !/Isaura/.test(JSON.stringify(f.o)) && await p.evaluate(() => !window.__T.SceneManager.scenes.some(s => s.practice)), { on, d: during.maps.length, a: after.maps.map(m => m.name) });
  // The reminder: once, after a fight, or when the room closes
  const fight = () => p.evaluate(() => { const T = window.__T; T.State.tokens.push(T.TokenManager.makeTokenObject({ type: 'monster', name: 'Imp', x: 315, y: 315 })); T.InitiativeTracker.addTokens([T.State.tokens[T.State.tokens.length - 1]], { start: true }); T.InitiativeTracker.clear(); }); await toMap(p);
  await fight(); await wait(p, 2000); const r1 = await note(p); await p.keyboard.press('Escape'); await wait(p, 200); const r2 = await note(p); await fight(); await wait(p, 2000); const r3 = await note(p); chk('CA-K2', 'After a fight one reminder to save, closed by Esc, and it doesn\'t come back', /Save the campaign to a file/.test(r1) && r2 === '' && r3 === '', [r1, r2, r3]);
  await p.reload(); await p.waitForFunction(() => window.__T && window.__T.State); await wait(p, 600); await yes(p); await wait(p, 900); await p.evaluate(() => window.__T.OnlineRoom.hostRoom('CAMP-1111-K7QM')); await wait(p, 900); await fight(); await wait(p, 1900); const s1 = await note(p); await p.evaluate(() => window.__T.OnlineRoom.disconnect()); await wait(p, 1900); const s2 = await note(p), g = await saveFile(p, () => p.click('#camp-note .btn-primary')); chk('CA-K3', 'With a room open it waits until the room closes; its button saves the file', s1 === '' && /Save Campaign/.test(s2) && g.o.name === 'Road' && (await note(p)) === '', [s1, s2]);
  // Only a TV, and the page closed at the end of the evening: said at the next start, once
  await p.evaluate(() => { window.__T.SyncManager.hasTv = () => true; }); await fight(); await wait(p, 1900); const w1 = await note(p); await save(p); const again = async () => { await p.reload(); await p.waitForFunction(() => window.__T && window.__T.State); await wait(p, 600); await yes(p); await wait(p, 2600); return note(p); }; const w2 = await again(), w3 = await again(); chk('CA-K5', 'With only a TV: nothing during the session, one reminder at the next start, then no more', w1 === '' && /Save Campaign/.test(w2) && w3 === '', [w1, w2, w3]);
  chk('CA-K4', 'No page errors', !p.__errs.length, p.__errs); await ctx.close();
}

async function D() {                                                                         // heroes from Herobinder
  const CF = 'http://127.0.0.1:8766', ctl = async (n, o = {}) => (await fetch(`${CF}/__ctl/${n}`, { method: 'POST', body: JSON.stringify(o) })).json(); await ctl('reset');
  const ctx = await ctxOf(), p = await page(ctx, { url: CFAPP }); const heroes = () => p.evaluate(() => window.__T.State.tokens.filter(t => t.cfHero).map(t => t.name)); await make(p, 'Road'); await toMap(p);
  await p.evaluate(() => window.__T.CharForge.createTable('Thursday')); await wait(p, 400); await ctl('join', { hero: 'h_brin' }); await wait(p, 4500); const a = await heroes(); await save(p); await make(p, 'Harrow'); await toMap(p); await wait(p, 4500); const h = await heroes();
  chk('CA-D1', 'A hero who joined for one campaign doesn\'t walk into another by itself', a.length === 1 && h.length === 0, { a, h });
  await ctl('join', { hero: 'h_mira' }); await wait(p, 4500); const h2 = await heroes(); await p.evaluate(() => window.__T.CharForge.placeAgain('h_brin')); await wait(p, 400); const h3 = await heroes(); chk('CA-D2', 'One who joins now is placed, and Place Token brings the other', h2.length === 1 && h3.length === 2, { h2, h3 });
  await save(p); await openC(p, 'Road'); await wait(p, 4000); const f = await saveFile(p), key = await p.evaluate(() => window.__T.CharForge.key); chk('CA-D3', 'Back in the first: its own hero only, still linked; the table\'s key isn\'t in the file', eq(await heroes(), a) && key && !JSON.stringify(f.o).includes(key), await heroes()); chk('CA-D4', 'No page errors', !p.__errs.length, p.__errs); await ctx.close();
}

async function G() {                                                                         // a preview build keeps its own
  const d = path.join(__dirname, 'runs/camp/preview'); fs.mkdirSync(d, { recursive: true }); fs.copyFileSync(path.join(__dirname, process.env.APP || 'app.html'), path.join(d, 'index.html')); const ctx = await ctxOf(), p = await page(ctx); await make(p, 'On Live'); const q = await page(ctx, { url: URL0 + 'runs/camp/preview/' }); await openList(q); const n = await names(q); await make(q, 'On Preview');
  chk('CA-G1', 'A preview build has campaigns of its own', !n.length && eq(await names(p), ['On Live']) && eq(await names(q), ['On Preview']), [n, await names(p), await names(q)]); await ctx.close();
}

async function A() {                                                                         // adding maps, the way back, first steps
  const fx = (n) => path.join(__dirname, 'fx', n), scenes = (p) => p.evaluate(() => window.__T.SceneManager.scenes.map(s => s.name));
  const said = (p) => p.evaluate(() => document.getElementById('camp-added')?.innerText.trim() || '');
  const add = async (p, f) => { await p.evaluate(() => window.__T.CampaignPage.tell(null)); await p.setInputFiles('#camp-map-input', f); await p.waitForFunction(() => window.__T.CampaignPage._added && !window.__T.CampaignPage._added.busy && !window.__T.CampaignPage._hold, null, { timeout: 20000 }); await wait(p, 200); return said(p); };
  const at = (p) => p.evaluate(() => { const T = window.__T, S = T.State; return JSON.stringify([T.SceneManager.activeSceneId, T.SceneManager.liveSceneId, S.map.name, S.camera, S.tokens.map(t => ({ ...t, avatarHash: 0 })), S.obstacles, S.lights, T.InitiativeTracker.entries, T.AoEManager.templates, T.UndoManager.stack.length, T.MapManager.undoStack.length]); });
  { const ctx = await ctxOf(), p = await page(ctx); await make(p, 'Road');
    // First steps, and the empty grid that makes room
    const s0 = await p.innerText('#camp-steps'); await p.click('[data-camp=step-map]'); const on = await h1(p), blank = await p.evaluate(() => window.__T.SceneManager.scenes[0].id);
    const a1 = await add(p, fx('map.png')), one = await p.evaluate(() => { const T = window.__T, S = T.SceneManager; return [S.scenes.length, S.scenes[0].id, S.liveSceneId, S.activeSceneId, T.Campaign.current.rec.next.maps.join()]; }), pic = await p.locator('.camp-map .camp-pic img').count();
    chk('CA-A1', 'A picture for a new campaign: still on Maps, in the list with its picture and name, picked, and the page says so. The empty first map is used up', on === 'Maps' && (await h1(p)) === 'Maps' && eq(one, [1, blank, blank, blank, blank]) && pic === 1 && eq(await scenes(p), ['map']) && /map.*added.*next time/.test(a1) && await p.isChecked('[data-camp=pick]'), { on, a1, one, pic });
    // With things on the open map, every other kind leaves them alone
    await toMap(p); await tok(p, 'Lux'); await wall(p, 'w_road'); await p.evaluate(() => { const T = window.__T; T.HpUndo.note(T.State.tokens[0], -1); T.State.camera.x = 33; T.InitiativeTracker.addTokens(T.State.tokens, { start: true }); T.LightManager.create({ preset: 'torch', x: 200, y: 200 }); T.SceneManager.captureCurrentIntoActive(); }); await wait(p, 300); await p.evaluate(() => window.__T.CampaignPage.show('maps')); await wait(p, 200);
    const t0 = await at(p), bad = []; let n = 1;
    for (const [f, more, name] of [['map.webm', 1, 'map'], ['map.webp', 1, 'map'], ['map.jpg', 1, 'map'], ['map.dd2vtt', 1, 'map'], ['map.uvtt', 1, 'map'], ['rt-session.json', 1, ''], ['foundry-scene.json', 1, 'QA Foundry'], ['foundry.zip', 1, 'QA Foundry'], ['foundry.db', 1, 'QA Foundry'],
      ['corrupt.png', 0], ['empty.png', 0], ['notimage.png', 0], ['malformed.dd2vtt', 0], ['noimage.dd2vtt', 0], ['malformed.json', 0], ['unrelated.json', 0], ['broken.zip', 0], ['notes.txt', 0]]) {
      const w = await add(p, fx(f)), l = await scenes(p), picked = await p.evaluate(() => { const T = window.__T, m = T.Campaign.current.rec.next.maps; return T.SceneManager.scenes.every(s => m.includes(s.id)) && m.length === T.SceneManager.scenes.length; }), t1 = await at(p); n += more;
      if (l.length !== n || !picked || (more ? !/added and picked/.test(w) || (name && l[n - 1] !== name) : !/wasn’t added/.test(w)) || !eq(JSON.parse(t0), JSON.parse(t1)) || (await h1(p)) !== 'Maps') bad.push([f, w, l.length, n, picked, diff(JSON.parse(t0), JSON.parse(t1))]);
    }
    chk('CA-A2', 'Video, pictures, .dd2vtt, .uvtt, a saved map, Foundry JSON, ZIP and DB: each one more map, picked. Broken ones: said on the page, no map left behind. The open map, its fight, view and undo steps stay', !bad.length, bad);
    const got = await p.evaluate(() => { const S = window.__T.SceneManager.scenes, v = S[1], u = S[4], f = S[7]; return [Boolean(v.videoBlob), u.snapshot.obstacles.length > 0, f.snapshot.obstacles.length > 0, f.pendingMedia, S.every((s, i) => i === 0 || !s.snapshot.tokens.some(t => t.name === 'Lux'))]; });
    chk('CA-A3', 'What the files hold is there: the video, the walls, and the name of a picture that is missing', eq(got, [true, true, true, 'qa.png', true]), got);
    // Its picture can still be given to it, with the walls staying
    await p.locator('.camp-map').nth(7).locator('[data-camp=map]').click(); await wait(p, 900); const w0 = await p.evaluate(() => [window.__T.State.obstacles.length, window.__T.State.map.foundryPendingMedia, window.__T.State.map.width]); await p.evaluate(() => window.__T.CampaignPage.show('maps')); await p.locator('.camp-map').nth(0).locator('[data-camp=map]').click(); await wait(p, 700); await p.evaluate(() => window.__T.CampaignPage.show('maps')); await p.locator('.camp-map').nth(7).locator('[data-camp=map]').click(); await wait(p, 900);
    const w1 = await p.evaluate(() => [window.__T.State.obstacles.length, window.__T.State.map.foundryPendingMedia, window.__T.State.map.width]); await p.evaluate(async () => { const x = await (await fetch('fx/map.png')).blob(); await new Promise(res => window.__T.MapManager.loadFromFile(new File([x], 'qa.png', { type: 'image/png' }), { onReady: res })); }); const w2 = await p.evaluate(() => [window.__T.State.obstacles.length, window.__T.State.map.name]);
    chk('CA-A4', 'A Foundry map without its picture: going to another map and back keeps it as it is, and its picture can be added with the walls staying', w0[0] > 0 && eq(w0, w1) && w2[0] === w0[0] && w2[1] === 'qa.png', [w0, w1, w2]);
    // Unticking, two files one right after the other, stopping, and a reload
    await p.evaluate(() => window.__T.CampaignPage.show('maps')); await p.locator('[data-camp=pick]').last().uncheck(); const less = await p.evaluate(() => window.__T.Campaign.current.rec.next.maps.length);
    await p.evaluate(async () => { const f = async (n, t) => new File([await (await fetch('fx/' + n)).blob()], n, { type: t }), C = window.__T.CampaignPage, a = await f('red.png', 'image/png'), b = await f('blue.png', 'image/png'); await Promise.all([C.addMap(a), C.addMap(b), C.addMap(null)]); }); await wait(p, 200); const l3 = await scenes(p);
    chk('CA-A5', 'Unticking works as before; several one right after the other all come in, in that order', less === n - 1 && eq(l3.slice(n), ['red', 'blue', `Scene ${n + 3}`]), [less, l3]);
    await p.evaluate(() => { const C = window.__T.CampaignPage; C._read = C.readMap; C.readMap = () => new Promise(() => {}); }); await p.setInputFiles('#camp-map-input', fx('green.webm')); await wait(p, 200); const busy = await said(p); await p.click('[data-camp=added-hide]'); await wait(p, 200); const off = [await said(p), (await scenes(p)).length, await p.evaluate(() => document.activeElement.dataset.camp)]; await p.evaluate(() => { const C = window.__T.CampaignPage; C.readMap = C._read; });
    chk('CA-A6', 'While a file is read the page says so; the x stops it, and the focus stays on the page', /Adding “green.webm”/.test(busy) && eq(off, ['', n + 3, 'add-file']), [busy, off]);
    // Failing halfway, once something is on the table
    const h0 = await table(p); await p.evaluate(() => { const M = window.__T.MapManager; M._l = M.loadFromFile; M.loadFromFile = (f, o) => { window.__T.State.map.name = 'Half'; window.__T.State.obstacles = []; o.onReady(false); }; }); const hs = await add(p, fx('red.png')); await p.evaluate(() => { const M = window.__T.MapManager; M.loadFromFile = M._l; });
    chk('CA-A7', 'A map that fails halfway leaves nothing behind, and all maps as they were', /wasn’t added/.test(hs) && !diff(h0, await table(p)), [hs, diff(h0, await table(p))]);
    // A whole table: the question is over the page, and Cancel stays there
    await p.setInputFiles('#camp-map-input', fx('rt-campaign.json')); await wait(p, 600); const q = await title(p); await no(p); await wait(p, 200); chk('CA-A8', 'A file with a whole table still asks, over the page; Cancel stays on Maps', /Another Table/.test(q) && (await h1(p)) === 'Maps', [q, await h1(p)]);
    const b0 = await table(p); await save(p); await p.reload(); await p.waitForFunction(() => window.__T && window.__T.State); await wait(p, 600); await yes(p); await wait(p, 1200); chk('CA-A9', 'All of them are there after a reload', eq((await scenes(p)), b0.scenes.map(s => s.name)), await scenes(p));
    chk('CA-A10', 'No page errors', !p.__errs.length, p.__errs.slice(0, 3)); await ctx.close(); }
  // Players
  { const ctx = await ctxOf(), dm = await page(ctx); await make(dm, 'Road'); await toMap(dm); await dm.evaluate(() => window.__T.MapManager.loadSampleDungeon()); await wait(dm, 300); await dm.evaluate(() => window.__T.OnlineRoom.hostRoom('CAMP-4821-K7QM')); await wait(dm, 900);
    const tv = await page(ctx, { hash: '#player' }), c2 = await ctxOf(PHONE), pl = await page(c2, { hash: '#room=CAMP-4821-K7QM' }); await wait(pl, 2000);
    const see = (x) => x.evaluate(() => { const S = window.__T.State; return JSON.stringify([S.map.name, S.map.width, S.tokens.map(t => [t.name, t.x, t.y]), S.obstacles.length, S.camera.x, S.camera.y, S.camera.zoom, window.__T.FogEngine.exploredCanvas.toDataURL().length]); });
    await dm.evaluate(() => window.__T.CampaignPage.show('maps')); await wait(dm, 800); const v0 = [await see(pl), await see(tv)]; for (const x of [pl, tv]) await x.evaluate(() => { window.__rx.length = 0; });
    for (const f of ['red.png', 'map.webm', 'map.dd2vtt', 'foundry.zip', 'corrupt.png']) await add(dm, fx(f)); await dm.click('[data-camp=add-empty]'); await dm.waitForFunction(() => window.__T.SceneManager.scenes.length === 6 && !window.__T.SceneManager._switching); await wait(dm, 700);
    const rx = await tv.evaluate(() => window.__rx.filter(m => m.data?.type && !/alive|ping|camera/.test(m.data.type)).map(m => [m.data.type, m.data.payload?.map?.name, Boolean(m.data.payload?.map?.dataUrl)])), names = []; for (const x of [pl, tv]) names.push(await x.evaluate(() => /QA Foundry|red.png|blue.png|map.webm|Scene 6/.test(JSON.stringify(window.__rx))));
    chk('CA-A11', 'With a room and a TV open, adding maps changes nothing Players see; all they get is the live map as it is, never a new one', eq(v0, [await see(pl), await see(tv)]) && rx.every(m => eq(m, ['dm-state', 'The Sunken Keep', false])) && eq(names, [false, false]), { rx, names });
    // A step taken while a map comes in is made, not refused
    const id = await pl.evaluate(() => window.__T.State.tokens.find(t => t.name === 'Isaura').id), p0 = await dm.evaluate((id) => window.__T.State.tokens.find(t => t.id === id).x, id); const adding = add(dm, fx('blue.png')); await dm.waitForFunction(() => window.__T.CampaignPage._hold, null, { polling: 5 }).catch(() => {});
    await pl.evaluate((id) => { const T = window.__T, t = T.State.tokens.find(t => t.id === id); T.SyncManager.sendPlayerAction({ kind: 'move-token', tokenId: id, x: t.x + T.State.grid.cellSize, y: t.y }); }, id).catch(e => console.log(e.message)); await adding; await wait(dm, 900); const p1 = await dm.evaluate((id) => window.__T.State.tokens.find(t => t.id === id).x, id);
    chk('CA-A12', 'A step a Player takes while a map comes in is made right after', p1 !== p0, [p0, p1]);
    chk('CA-A13', 'No page errors', ![dm, tv, pl].some(x => x.__errs.length), [dm, tv, pl].map(x => x.__errs)); await ctx.close(); await c2.close(); }
  { const ctx = await ctxOf(), dm = await page(ctx), tv = await page(ctx, { hash: '#player' }); await wait(tv, 900); await openList(dm); await dm.click('[data-camp=new]'); await dm.fill('#prompt-modal-input', 'Road'); await yes(dm); await wait(dm, 500); if (/Players Are|Close/.test(await title(dm))) await yes(dm); await wait(dm, 900); await dm.evaluate(() => window.__T.CampaignPage.show('maps')); await add(dm, fx('red.png')); await wait(dm, 600);
    const v = await tv.evaluate(() => [window.__T.State.map.name, window.__T.State.map.width]), l = await scenes(dm); chk('CA-A14', 'A new campaign with the TV open: the first map isn\'t shown there by itself, so the empty one stays beside it', v[0] === 'Scene 1' && eq(l, ['Scene 1', 'red']), [v, l]); await ctx.close(); }
  // Back to the Campaign, First Steps, at every size
  for (const [n, o] of [['390', PHONE], ['800', { viewport: { width: 800, height: 900 } }], ['1024', { viewport: { width: 1024, height: 768 } }], ['1280', {}]]) {
    const ctx = await ctxOf(o), p = await page(ctx), back = () => p.isVisible('#btn-camp-return'); await make(p, 'Road'); const fit = (sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth).map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim() || e.id, r.width >= 43.5 && r.height >= 43.5 && r.left >= 0 && r.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1 && (e.closest('.camp') ? true : document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button') === e)]; }).filter(x => !x[1]), sel);
    const small = await fit('#camp-steps button'), none = await back(); await p.click('[data-camp=step-map]'); await add(p, fx('red.png')); await add(p, fx('blue.png')); await p.evaluate(() => { window.__T.SceneManager.scenes[1].name = 'A Rather Long Name for a Map, Really'; });
    await p.locator('[data-camp=map]').last().click(); await wait(p, 800); const there = [await back(), await h1(p), await p.evaluate(() => window.__T.SceneManager.getActiveScene().name.slice(0, 8))], cover = await fit('.topbar button'), wide = await p.evaluate(() => { const t = document.querySelector('.topbar'); return t.scrollWidth <= t.clientWidth + 1; });
    if (process.env.CAMP_SHOTS) await p.screenshot({ path: `${L.S}/shots/camp-${n}-back.png` });
    await p.click('#btn-camp-return'); const r1 = [await h1(p), await p.evaluate(() => document.activeElement.id)]; await p.evaluate(() => window.__T.CampaignPage.close()); const gone1 = await back();
    await p.click('#btn-rail-campaign'); const tab = await h1(p); await p.locator('[data-camp=map]').first().click(); await wait(p, 600); const b2 = await back(); await p.click('#btn-camp-return'); const r2 = await h1(p); await p.locator('[data-camp=map]').first().click(); await wait(p, 600); await p.click('#btn-camp-return-hide'); const gone2 = await back();
    await p.click('#btn-rail-campaign'); await p.locator('[data-camp=start]:visible').click(); await wait(p, 600); const gone3 = await back();
    chk(`CA-A15-${n}`, `At ${n}: Set Up the Map opens the map, with Back to the Campaign in the strap, whole and pressable; it leads to the tab they came from and goes when used, closed or when the session starts`, !small.length && !none && eq(there, [true, '', 'A Rather']) && !cover.length && wide && eq(r1, ['Maps', 'camp-title']) && !gone1 && b2 && r2 === tab && !gone2 && !gone3, { small, none, there, cover, wide, r1, gone1, b2, tab, r2, gone2, gone3 });
    if (n === '1280') {
      await p.click('#btn-rail-campaign'); const step = () => p.evaluate(() => [...document.querySelectorAll('#camp-steps [data-camp^=step-]')].map(b => b.classList.contains('done'))), s1 = await step(); await p.click('[data-camp=step-monster]'); const m = await h1(p); await p.locator('[data-camp=srd-pick]').first().click(); await p.click('#srd-one [data-camp=srd-add]'); await p.click('[data-camp-tab=next]'); const s2 = await step();
      await p.click('[data-camp=step-fight]'); const f1 = await h1(p).catch(() => ''), v = await p.evaluate(() => window.__T.CampaignPage.view); await p.click('[data-camp-tab=next]'); const s3 = await step(); await p.click('[data-camp=step-fight]'); const fights = await p.evaluate(() => window.__T.Monsters.fights.length); await p.locator('[data-camp=fight-add]').first().click(); await p.click('[data-camp-tab=next]'); const s4 = await p.locator('#camp-steps').count();
      chk('CA-A16', 'First Steps: each leads there and is ticked by itself; an empty fight doesn\'t count and isn\'t made twice; gone when all three are there', eq(s1, [true, false, false]) && m === 'Add a Monster' && eq(s2, [true, true, false]) && v === 'fight' && eq(s3, s2) && fights === 1 && s4 === 0, { s1, m, s2, f1, v, s3, fights, s4 });
      // Closed for good; the app from before keeps that
      await make(p, 'Hidden'); await p.click('[data-camp=steps-hide]'); const foc = await p.evaluate(() => document.activeElement.id), c0 = await p.locator('#camp-steps').count(); await save(p); const f = await saveFile(p); await p.close();
      const q = await page(ctx, { url: URL0 + 'old1-app.html' }); await openC(q, 'Hidden'); await toMap(q); await tok(q, 'Old'); await save(q); const g = await saveFile(q), oe = q.__errs.length; await q.close();
      const r = await page(ctx); await openC(r, 'Hidden'); const c1 = [await r.locator('#camp-steps').count(), await r.evaluate(() => window.__T.State.tokens.length)]; await openC(r, 'Road'); await r.evaluate(() => { const T = window.__T; T.Monsters.x.fights = []; T.CampaignPage.show('next'); }); const other = await r.locator('#camp-steps').count();
      chk('CA-A17', 'Closed for good for this campaign only: also after the app from before worked on it and saved a file; format version still 1', c0 === 0 && foc === 'camp-title' && eq(c1, [0, 1]) && other === 1 && f.o.formatVersion === 1 && f.o.stepsHidden === true && g.o.stepsHidden === true && !oe, { c0, foc, c1, other, oe });
    }
    await ctx.close(); }
}

(async () => {
  b = await L.chromium.launch(); const all = { S, L: Ltable, W, T, F, O, V, H, P, N, K, D, G, A, E };
  for (const k of ONLY) try { await all[k](); } catch (e) { chk(`CA-${k}-run`, `Section ${k} ran to its end`, false, String(e.stack || e).slice(0, 500)); }
  await b.close(); fs.rmSync(DIR, { recursive: true, force: true }); L.save('campaign');
})();
