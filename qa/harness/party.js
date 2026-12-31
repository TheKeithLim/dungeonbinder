// Your Party on the page Add a Hero or Monster: the same heroes on this map too. PARTY_ONLY=UCLRV runs only those sections.
const L = require('./lib.js');
const URL0 = 'http://127.0.0.1:8765/', APP = URL0 + 'app.html', CFAPP = URL0 + 'app-cf.html', CF = 'http://127.0.0.1:8766';
const ONLY = process.env.PARTY_ONLY || 'UCLRV', PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const chk = (id, what, ok, got) => L.check(id, 'Party pick', what, Boolean(ok), 'as described', typeof got === 'string' ? got : JSON.stringify(got));
const ctl = async (n, o = {}) => (await fetch(`${CF}/__ctl/${n}`, { method: 'POST', body: JSON.stringify(o) })).json();
const wait = (p, ms = 300) => p.waitForTimeout(ms), eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let b;
const ctxOf = (o = {}) => L.newContext(b, { plainStart: true, viewport: { width: 1280, height: 800 }, ...o });
async function page(ctx, url = APP) { const p = await ctx.newPage(); p.__errs = []; p.on('pageerror', e => p.__errs.push(e.message)); await p.goto(url); await p.waitForFunction(() => window.__T && window.__T.State); await wait(p, 600); return p; }
const tok = (p, o) => p.evaluate((o) => window.__T.TokenManager.createToken({ type: 'player', x: 315, y: 315, ...o }).id, o);
const fresh = async (p) => { await p.evaluate(() => window.__T.SceneManager.createNewScene()); await wait(p, 400); };
const go = async (p, i) => { await p.evaluate((i) => { const S = window.__T.SceneManager; return S.switchToScene(S.scenes[i].id); }, i); await wait(p, 300); };
const add = async (p) => { await p.evaluate(() => window.__T.UI.go('add')); await wait(p, 200); };
const rows = (p) => p.evaluate(() => [...document.querySelectorAll('#party-pick .token-row')].map(r => `${r.querySelector('strong').textContent}:${r.matches('.party-here') ? 'here' : 'add'}`));
const heroes = (p) => p.evaluate(() => window.__T.State.tokens.filter(t => t.type === 'player').map(t => JSON.parse(JSON.stringify(t))));
const by = (p, name) => p.locator(`#party-pick button.party-here:has-text("${name}"), #party-pick [aria-label^="Add ${name}"]`);

async function U() {                                                                         // no campaign, no Herobinder
  const ctx = await ctxOf(), p = await page(ctx); await add(p); const none = await p.locator('#party-pick').count();
  const pic = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 8; c.getContext('2d').fillRect(0, 0, 8, 8); return c.toDataURL(); });
  const lux = await tok(p, { name: 'Lux', size: 2, hp: 7, maxHp: 19, darkvisionFt: 90, brightLightFt: 20, dimLightFt: 40, statuses: ['Prone', 'Blessed'], color: '#123456', avatarDataUrl: pic }); await tok(p, { name: 'Brom', x: 525, y: 315, hp: 12, maxHp: 30 }); await add(p); const own = await p.locator('#party-pick').count();
  await fresh(p); await tok(p, { name: 'Brom', x: 105, y: 105, hp: 3, maxHp: 30 }); await fresh(p); await add(p); const l1 = await rows(p), all = await p.locator('[data-party-all]').count();
  chk('PP-U1', 'No section without a party on other maps; else each hero once, though Brom stands on two maps', none === 0 && own === 0 && eq(l1, ['Lux:add', 'Brom:add']) && all === 1, { none, own, l1, all });
  await by(p, 'Lux').click(); await wait(p, 300); const [t] = await heroes(p), l2 = await rows(p), foc = await p.evaluate(() => document.activeElement.dataset.party);
  chk('PP-U2', 'Add brings the same hero: name, picture, size, sight, light, color, hit points and conditions. The page stays, and says On this map', t.id === lux && eq([t.name, t.size, t.hp, t.maxHp, t.darkvisionFt, t.brightLightFt, t.dimLightFt, t.color, t.statuses, t.avatarDataUrl], ['Lux', 2, 7, 19, 90, 20, 40, '#123456', ['Prone', 'Blessed'], pic]) && eq(l2, ['Lux:here', 'Brom:add']) && foc === `id:${lux}`, { t: { ...t, avatarDataUrl: 0 }, l2, foc });
  await by(p, 'Brom').click(); await wait(p, 200); const brom = (await heroes(p)).find(x => x.name === 'Brom');
  chk('PP-U3', 'On several maps with different hit points: the one on the map Players see counts', brom.hp === 12, brom.hp);
  await by(p, 'Lux').click(); await wait(p, 200); const sel = await p.evaluate(() => [window.__T.SelectionManager.getIds('tokens'), window.__T.UI.currentPage()]); chk('PP-U4', 'A tap on one who is here picks that token and opens its page; nobody is added', eq(sel, [[lux], 'token']) && (await heroes(p)).length === 2, sel);
  await p.keyboard.press('Control+z'); await wait(p, 200); const u1 = (await heroes(p)).map(x => x.name); await p.keyboard.press('Control+z'); await wait(p, 200); const u2 = (await heroes(p)).length; chk('PP-U5', 'Each is one undo step', eq(u1, ['Lux']) && u2 === 0, [u1, u2]);
  await add(p); await p.click('[data-party-all]'); await wait(p, 300); const both = (await heroes(p)).length, l3 = await rows(p), noAll = await p.locator('[data-party-all]').count(); await p.keyboard.press('Control+z'); await wait(p, 200); chk('PP-U6', 'Add All brings everyone who is missing, in one undo step', both === 2 && noAll === 0 && eq(l3, ['Lux:here', 'Brom:here']) && (await heroes(p)).length === 0, [both, l3]);
  // Walls around the middle, someone in it: free squares only
  const at = await p.evaluate(() => { const T = window.__T, S = T.State, c = S.grid.cellSize, m = T.Coords.screenToWorld(T.Viewport.width / 2, T.Viewport.height / 2), x = Math.floor(m.x / c) * c, y = Math.floor(m.y / c) * c; T.TokenManager.createToken({ type: 'monster', name: 'Orc', x: x + c / 2, y: y + c / 2 }); const w = (x1, y1, x2, y2) => T.ObstacleManager.create({ type: 'wall', x1, y1, x2, y2 }); w(x - c, y - c, x + 3 * c, y - c); w(x - c, y - c, x - c, y + 3 * c); w(x + 3 * c, y - c, x + 3 * c, y + 3 * c); w(x - c, y + 3 * c, x + 3 * c, y + 3 * c); w(x + c / 2, y + 1.5 * c, x + 2 * c, y + 1.5 * c); return [x - c, y - c, x + 3 * c, y + 3 * c, c]; });
  await add(p); await p.click('[data-party-all]'); await wait(p, 300); const sp = await p.evaluate(([x1, y1, x2, y2, c]) => { const T = window.__T, all = T.State.tokens, h = all.filter(t => t.type === 'player'); return { n: h.length, inside: h.every(t => { const r = t.size * c / 2; return t.x - r >= x1 - 1 && t.y - r >= y1 - 1 && t.x + r <= x2 + 1 && t.y + r <= y2 + 1; }), apart: h.every(t => all.every(o => o === t || Math.abs(o.x - t.x) >= c * (t.size + o.size) / 2 - 2 || Math.abs(o.y - t.y) >= c * (t.size + o.size) / 2 - 2)), wall: h.some(t => T.State.obstacles.some(o => { const r = t.size * c / 2 - 6; return T.Placing?.cuts(o, t.x - r, t.y - r, t.x + r, t.y + r); })) }; }, at);
  chk('PP-U7', 'In a small walled room: on free squares, in no wall and not on the other side of one', sp.n === 2 && sp.inside && sp.apart && !sp.wall, sp);
  // Deleted here, then picked again
  const m = await p.evaluate(() => { const T = window.__T, t = T.State.tokens.find(t => t.name === 'Lux'); T.TokenManager.deleteToken(t.id); return T.SceneManager.getActiveScene().partyGone; }); await add(p); await by(p, 'Lux').click(); await wait(p, 200); const m2 = await p.evaluate(() => window.__T.SceneManager.getActiveScene().partyGone); await p.keyboard.press('Control+z'); await wait(p, 200); const m3 = await p.evaluate(() => window.__T.SceneManager.getActiveScene().partyGone);
  chk('PP-U8', 'Deleted from this map and picked again: no longer marked as deleted; Undo brings the mark back', eq(m, [`id:${lux}`]) && eq(m2, []) && eq(m3, m), [m, m2, m3]);
  const others = await p.evaluate(() => window.__T.SceneManager.scenes.slice(0, 2).map(s => s.snapshot.tokens.map(t => [t.name, t.hp, t.x]))); chk('PP-U9', 'Their tokens on the other maps stay as they were', eq(others, [[['Lux', 7, 280], ['Brom', 12, 525]], [['Brom', 3, 105]]]) || eq(others, [[['Lux', 7, 350], ['Brom', 12, 525]], [['Brom', 3, 105]]]), others);
  await p.evaluate(() => window.__T.SceneManager.captureCurrentIntoActive()); chk('PP-U10', 'No page errors', !p.__errs.length, p.__errs); await ctx.close();
}

async function C() {                                                                         // a campaign
  const ctx = await ctxOf(), p = await page(ctx); await p.evaluate(async () => { await window.__T.Campaign.create('Road'); window.__T.CampaignPage.close(); }); await wait(p, 300); await tok(p, { name: 'Lux' }); await add(p); const l0 = await rows(p);
  await p.evaluate(() => { const C = window.__T.Campaign; C.current.rec.party.push({ cf: null, ids: ['gone1'], name: 'Old Friend', text: 'Left us' }); }); const page0 = await p.evaluate(() => window.__T.Campaign.party().map(x => x.name)); await fresh(p); await add(p); const l1 = await rows(p); await by(p, 'Lux').click(); await wait(p, 200); await p.evaluate(() => window.__T.Campaign.save()); const n = await p.evaluate(async () => { const T = window.__T, x = await T.CampaignStore.load(T.Campaign.current.rec.id); return [x.rec.maps.length, JSON.stringify(x.maps).split('"Lux"').length - 1, T.Campaign.party().length]; });
  chk('PP-C1', 'With a campaign: its party, also one who is only here; someone known only from a note is left out. Saved with the campaign', eq(l0, ['Lux:here']) && eq(page0, ['Lux', 'Old Friend']) && eq(l1, ['Lux:add']) && n[0] === 2 && n[2] === 2, { l0, page0, l1, n });
  chk('PP-C2', 'No page errors', !p.__errs.length, p.__errs); await ctx.close();
}

async function Linked() {                                                                    // heroes from Herobinder (stand-in)
  await ctl('reset'); const ctx = await ctxOf(), p = await page(ctx, CFAPP); await p.evaluate(() => window.__T.CharForge.createTable('Thursday')); await wait(p, 400); await tok(p, { name: 'Guard' }); await ctl('join', { hero: 'h_brin' }); await p.waitForFunction(() => window.__T.State.tokens.some(t => t.cfHero === 'h_brin'), null, { timeout: 12000 });
  await p.evaluate(() => { const T = window.__T, t = T.State.tokens.find(t => t.cfHero); T.CharForge.linkedDelta(t, -4); }); await wait(p, 600); await fresh(p); await add(p); const l1 = await rows(p); await by(p, 'Brin').click(); await wait(p, 300); const [t] = await heroes(p), src = await p.evaluate(() => { const t = window.__T.SceneManager.getLiveScene().snapshot.tokens.find(t => t.cfHero); return [t.id, t.hp, t.ac, t.tempHp]; });
  chk('PP-L1', 'A linked hero comes with the link, the hit points of the sheet, armor and temporary hit points', l1.includes('Brin Ashfoot:add') && t.cfHero === 'h_brin' && eq([t.id, t.hp, t.ac, t.tempHp], src) && t.hp === 26, { l1, t: [t.cfHero, t.hp, t.ac], src });
  await p.evaluate(() => { const T = window.__T; T.CharForge.linkedDelta(T.State.tokens.find(t => t.cfHero), -3); }); await wait(p, 4000); const hp = await p.evaluate(() => { const T = window.__T, out = []; T.CharForge.eachHeroToken('h_brin', t => out.push(t.hp)); return out; }); chk('PP-L2', 'Hit points stay the same on both maps from then on', eq([...new Set(hp)], [23]) && hp.length >= 2, hp);
  // Deleted here and picked again: this map goes live, reads come, one Brin stays
  await p.evaluate(() => { const T = window.__T; T.TokenManager.deleteToken(T.State.tokens.find(t => t.cfHero).id); }); const marks = await p.evaluate(() => window.__T.CharForge.deleted.length); await add(p); await by(p, 'Brin').click(); await wait(p, 200); const m2 = await p.evaluate(() => window.__T.CharForge.deleted.length); await p.evaluate(() => { const S = window.__T.SceneManager; S.setLiveScene(S.activeSceneId); }); await wait(p, 4000); const one = (await heroes(p)).filter(t => t.cfHero === 'h_brin').length;
  chk('PP-L3', 'Deleted from this map and picked again: it stays after the map goes live and Herobinder is read, and there is one of it', marks === 1 && m2 === 0 && one === 1, { marks, m2, one });
  // One who joined while on another campaign's table: no token anywhere
  await p.evaluate(() => { window.__T.Campaign.create('Harrow').then(() => window.__T.CampaignPage.close()); }); await wait(p, 900); if (await p.evaluate(() => document.getElementById('prompt-modal').classList.contains('visible'))) { await p.click('#btn-prompt-confirm'); await wait(p, 800); await p.evaluate(() => window.__T.CampaignPage.close()); } await p.waitForFunction(() => window.__T.Campaign.current && !window.__T.Campaign.current.loading).catch(() => {}); await wait(p, 4500);
  const none = (await heroes(p)).length; await add(p); const l2 = await rows(p); await by(p, 'Brin').click(); await wait(p, 300); const [h] = await heroes(p), away = await p.evaluate(() => window.__T.Campaign.current.rec.away); await wait(p, 4000); const still = (await heroes(p)).length; await p.keyboard.press('Control+z'); await wait(p, 4500); const undone = [(await heroes(p)).length, await p.evaluate(() => window.__T.Campaign.current.rec.away)];
  chk('PP-L4', 'A Herobinder hero with no token yet can be picked too, linked; Undo leaves things as before, and the next read doesn\'t bring it back', none === 0 && eq(l2, ['Brin Ashfoot:add']) && h.cfHero === 'h_brin' && h.hp === 23 && eq(away, []) && still === 1 && eq(undone, [0, ['h_brin']]), { none, l2, h: h && [h.cfHero, h.hp], away, still, undone });
  await ctl('join', { hero: 'h_mira' }); await add(p); await p.waitForFunction(() => /Mira/.test(document.getElementById('party-pick')?.textContent || ''), null, { timeout: 9000 }).catch(() => {}); const l3 = await rows(p); chk('PP-L5', 'Someone who joins while the page is open shows up by itself', l3.some(x => /^Mira Vell/.test(x)), l3);
  chk('PP-L6', 'No page errors', !p.__errs.length, p.__errs); await ctx.close();
}

async function R() {                                                                         // a room and a TV
  const ctx = await ctxOf(), dm = await page(ctx); const lux = await tok(dm, { name: 'Lux', hp: 9, maxHp: 21 }); await tok(dm, { name: 'Brom', x: 525 }); await dm.evaluate(() => window.__T.OnlineRoom.hostRoom('PART-4821-K7QM')); await wait(dm, 900);
  const tv = await page(ctx, APP + '#player'), c2 = await ctxOf(PHONE), pl = await page(c2, APP + '#room=PART-4821-K7QM'); await wait(pl, 2000);
  await dm.evaluate(() => { const T = window.__T, R = T.RoomPlayers, c = T.OnlineRoom.connections.find(x => x.open); R.ensure(); const t = T.State.tokens.find(t => t.name === 'Lux'); const l = { id: 'l_test', hash: 'x', num: 1, device: '', heroes: [{ tok: t.id, key: 'lux', name: 'Lux' }], self: null, guest: 0 }; R.links.push(l); c.__link = l.id; }); const owns = () => dm.evaluate(() => { const T = window.__T, c = T.OnlineRoom.connections.find(x => x.open); return T.State.tokens.filter(t => t.type === 'player').map(t => [t.name, T.RoomPlayers.ownsHero(c, t)]); });
  await fresh(dm); await add(dm); await wait(dm, 400); for (const x of [pl, tv]) await x.evaluate(() => { window.__rx.length = 0; }); const v0 = await pl.evaluate(() => JSON.stringify(window.__T.State.tokens.map(t => [t.name, t.x, t.y]))); await dm.click('[data-party-all]'); await wait(dm, 700);
  const own = await owns(), quiet = await tv.evaluate(() => window.__rx.filter(m => m.data?.type === 'dm-state').length), v1 = await pl.evaluate(() => JSON.stringify(window.__T.State.tokens.map(t => [t.name, t.x, t.y])));
  chk('PP-R1', 'On a map being prepared: Players are sent nothing. Who plays the hero plays it here too, and nobody else\'s', eq(own.sort(), [['Brom', false], ['Lux', true]]) && quiet === 0 && v0 === v1, { own, quiet });
  // On the map they see
  await go(dm, 0); await dm.evaluate((id) => window.__T.TokenManager.deleteToken(id), lux); await wait(dm, 600); await add(dm); for (const x of [pl, tv]) await x.evaluate(() => { window.__rx.length = 0; }); await by(dm, 'Lux').click(); await wait(dm, 1200);
  const seen = []; for (const x of [pl, tv]) seen.push(await x.evaluate(() => window.__T.State.tokens.filter(t => t.name === 'Lux').map(t => Object.keys(t).filter(k => ['cfHero', 'mon', 'tempHp', 'joinHold'].includes(k) && t[k])))); const words = await tv.evaluate(() => /party|partyGone|Your Party/i.test(JSON.stringify(window.__rx))); chk('PP-R2', 'On the map Players see: the token appears there once, and nothing else is sent', eq(seen, [[[]], [[]]]) && !words && (await pl.locator('#party-pick').count()) === 0, { seen, words });
  // Shown to Players afterwards: still one of each
  await go(dm, 1); await dm.evaluate(() => { const S = window.__T.SceneManager; window.__T.WaitingRoom.send(S.activeSceneId); }); await wait(dm, 800); const n = (await heroes(dm)).map(t => t.name).sort(); chk('PP-R3', 'Show Players afterwards: each of them once', eq(n, ['Brom', 'Lux']) && await dm.evaluate(() => window.__T.SceneManager.isViewingLiveScene()), n);
  chk('PP-R4', 'No page errors', ![dm, tv, pl].some(x => x.__errs.length), [dm, tv, pl].map(x => x.__errs)); await ctx.close(); await c2.close();
}

async function V() {                                                                         // sizes
  for (const [n, o] of [['1280', {}], ['1024', { viewport: { width: 1024, height: 768 } }], ['390', PHONE]]) {
    const ctx = await ctxOf(o), p = await page(ctx); for (const name of ['Isaura of the Very Long Family Name', 'Tamsin', 'Brom']) await tok(p, { name }); await fresh(p); await add(p); await by(p, 'Tamsin').click(); await wait(p, 300);
    const bad = await p.evaluate(() => [...document.querySelectorAll('#party-pick button')].map(e => { const r = e.getBoundingClientRect(); return [e.textContent, r.width >= 43.5 && r.height >= 43.5 && r.left >= 0 && r.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1]; }).filter(x => !x[1])), top = await p.evaluate(() => { const e = document.querySelector('[data-party-all]'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.matches('[data-party-all]'); });
    if (process.env.PARTY_SHOTS) await p.screenshot({ path: `${L.S}/shots/party-${n}.png` });
    chk(`PP-V1-${n}`, `At ${n}: rows and buttons are whole, 44 px and in reach`, !bad.length && top, { bad, top }); await ctx.close();
  }
}

(async () => {
  L.setPass('party'); b = await L.chromium.launch(); const all = { U, C, L: Linked, R, V };
  for (const k of ONLY) try { await all[k](); } catch (e) { chk(`PP-${k}-run`, `Section ${k} ran to its end`, false, String(e.stack || e).slice(0, 500)); }
  await b.close(); L.save('party');
})();
