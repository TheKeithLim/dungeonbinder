// Help: the search, the answers, Show Me with its gold ring, for the DM and for Players. HELP_ONLY=DSPL picks sections.
const L = require('./lib.js');
const ONLY = process.env.HELP_ONLY || 'DSPL';
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, DESK = { viewport: { width: 1280, height: 800 } };
const wait = (p, ms) => p.waitForTimeout(ms);
const chk = (id, what, ok, got) => L.check(id, 'Help', what, ok, '', typeof got === 'string' ? got : JSON.stringify(got));
const page = async (b, opts, hash = '', o = {}) => { const cx = await L.newContext(b, { plainStart: true, ...opts, ...o }); const p = await L.open(cx, hash, 'P'); p.__ctx = cx; return p; };
const keep = async (p) => { await p.evaluate(() => window.__T.MapManager.loadSampleDungeon()); await wait(p, 900); };
const host = async (p, code) => { await p.evaluate((c) => window.__T.OnlineRoom.hostRoom(c), code); await wait(p, 700); };
const join = async (b, opts, code, name, dm) => {
  const a = await page(b, opts, '#room=' + code, { nameWindow: true }); await wait(a, 1500);
  if (name) await a.fill('#rp-name-input', name); await a.click(name ? '#rp-join' : '#rp-watch'); await wait(dm, 900);
  await dm.evaluate(() => { const m = document.getElementById('prompt-modal'); if (m.classList.contains('visible')) document.getElementById('btn-prompt-confirm').click(); }); await wait(a, 900); return a;
};
// Every Show Me of the topics there are now, pressed on the page: where it lands, what changed, and the bold names
const tour = async (p, ready) => {
  const ids = await p.evaluate(() => window.__T.Help.topics().filter(t => t.show).map(t => t.id)), bad = [], none = []; let n = 0;
  for (const id of ids) {
    const s = await p.evaluate(({ id, ready }) => {
      const T = window.__T, U = T.UI, H = T.Help; T.Spotlight.hide(); T.OnlineRoom.closeModal(); T.InitiativeTracker.toggle(false); U.setDiceChat(false); U.toggleMore(false); U.toggleMaps(false); document.getElementById('undo-bar')?.classList.remove('show', 'visible'); document.querySelectorAll('.toast').forEach(t => { t.style.display = 'none'; });
      const dm = T.State.viewMode === 'dm'; if (dm) { U.go('move'); if (ready) T.SelectionManager.setSelection('tokens', [T.State.tokens[0].id]); }
      window.__ser = () => { const s = T.SessionManager.serialize({ keepFogDirty: true }); delete s.exportedAt; return JSON.stringify(s) + T.Coords.isSnapEnabled() + T.State.showVisionRings + JSON.stringify(Object.entries(localStorage).filter(([k]) => !/chat_log|charforge|codm|room_players/.test(k))); };
      window.__was = window.__ser(); window.__tool = T.State.activeTool; U.go('help'); const t = H.topics().find(t => t.id === id); H.setQuery(t.title);
      const btn = document.querySelector(`[data-help-show="${id}"]`); if (!btn) return null; window.__say = H.textOf(t); btn.click(); return true;
    }, { id, ready });
    if (!s) { none.push(id); continue; }
    n++; await wait(p, 420);
    const r = await p.evaluate(() => {
      const T = window.__T, ring = document.querySelector('.spotlight'), out = {}; if (!ring) return { ring: false };
      const q = ring.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2, at = document.elementFromPoint(x, y);
      out.inside = q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight && q.width > 20 && q.height > 20;
      const c = at && at.closest('button, label, input, select, textarea, .token-row, #codm-panel'); const b = c && c.getBoundingClientRect(); out.free = Boolean(b) && Math.abs(b.left + b.width / 2 - x) < 8 && Math.abs(b.top + b.height / 2 - y) < 8; out.at = c ? c.id || c.textContent.trim().slice(0, 30) : String(at && at.className);
      out.same = window.__ser() === window.__was; out.tool = T.State.viewMode === 'dm' ? T.State.activeTool === 'select' : T.State.activeTool === window.__tool;
      const seen = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT); while (w.nextNode()) { const e = w.currentNode; if (e.closest('[data-static="help"]') || !T.Spotlight.visible(e)) continue; seen.push(e.getAttribute('aria-label') || '', [...e.childNodes].filter(n => n.nodeType === 3 || n.nodeName === 'B').map(n => n.textContent).join('').trim()); }
      out.lost = [...window.__say.matchAll(/\*\*(.+?)\*\*/g)].map(m => m[1]).filter(k => !seen.some(s => s === k || s.replace(/ \(\d+\)$/, '') === k)); return out;
    });
    if (r.ring === false || !r.inside || !r.free || !r.same || !r.tool || r.lost.length) bad.push({ id, ...r });
  }
  return { n, bad, none };
};

async function dmTopics(b) {
  await Promise.all([['1280', DESK], ['390', PHONE]].flatMap(([w, opts]) => [false, true].map(async (ready) => {
    const p = await page(b, opts); await keep(p); let a = null;
    if (ready) { const code = `HELP-${w}-K7QM`; await host(p, code); a = await join(b, PHONE, code, 'Isaura', p); await p.evaluate(() => { const T = window.__T; T.InitiativeTracker.setAutoRoll(true); T.InitiativeTracker.addTokens(T.State.tokens, { start: true }); }); }
    const r = await tour(p, ready); const count = await p.evaluate(() => window.__T.Help.topics().length);
    chk(`HP-D1-${w}-${ready ? 'ready' : 'bare'}`, `The DM at ${w}, ${ready ? 'with a room, a Player, a fight and a hero picked' : 'with nobody picked and no room'}: every Show Me lands on a control in plain sight, changes nothing and leaves no drawing tool in hand; every bold name is there`, count >= 30 && r.n >= 28 && !r.bad.length && !r.none.length, { count, ...r });
    if (p.__errs.length) chk(`HP-D1-errs-${w}-${ready}`, 'No page errors', false, p.__errs.slice(0, 3)); await p.__ctx.close(); if (a) await a.__ctx.close();
  })));
}

async function searching(b) {
  const p = await page(b, DESK); await keep(p);
  const want = { 'snap to grid': 'snap', magnet: 'snap', initiative: 'fight', combat: 'fight', 'make co dm': 'codm', 'co-host': 'codm', 'second DM helper': 'codm', fog: 'hide-map', save: 'save', 'how do I hide a monster': 'hide-token', 'hit points': 'damage', 'how do i heal': 'damage', 'lock doors': 'door', 'secret doors': 'secret', torches: 'dark', 'darkvision': 'light-token', mp4: 'video-map', 'animated map': 'video-map', dungeondraft: 'foundry', 'import foundry': 'foundry', tv: 'tv', 'invite players': 'invite', 'room code': 'invite', fireball: 'shapes', 'difficult terrain': 'ground', ruler: 'measure', undo: 'undo', 'temp hp': 'temp', autosave: 'carry-on', 'lost connection': 'room-lost', poisoned: 'condition', 'align the grid': 'grid', shortcuts: 'keys', 'upload my own map': 'own-map', initative: 'fight', dungeondarft: 'foundry' };
  const miss = await p.evaluate((want) => Object.entries(want).map(([q, id]) => [q, id, window.__T.Help.search(q).slice(0, 3).map(t => t.id)]).filter(([, id, got]) => !got.includes(id)), want);
  chk('HP-S1', `${Object.keys(want).length} real questions find the right answer among the first three, also with a letter wrong`, !miss.length, miss);
  const odd = await p.evaluate(() => { const s = (q) => window.__T.Help.search(q).length; return { none: s('xylophone'), short: s('snpa'), spaces: s('   '), html: s('<img src=x>'), small: s('how do i') }; });
  chk('HP-S2', 'Nonsense finds nothing; a short word with a wrong letter is not guessed at', !odd.none && !odd.short && !odd.spaces && !odd.html, odd);
  // By hand
  await p.click('[data-rail="help"]'); await wait(p, 200); const first = await p.evaluate(() => ({ focus: document.activeElement.id, often: [...document.querySelectorAll('.help-ask')].map(e => e.textContent.trim()), clear: document.getElementById('btn-help-clear').hidden, steps: document.getElementById('btn-show-steps').offsetParent !== null }));
  await p.click('[data-help-open="dark"]'); const open = await p.evaluate(() => [document.querySelectorAll('.help-row.open').length, document.querySelector('.help-row.open p').textContent, document.querySelector('[data-help-open="dark"]').getAttribute('aria-expanded')]); await L.shot(p, 'help-often-1280');
  chk('HP-S3', 'Help opens with Often Asked: six rows, each opens in place; then the first steps', first.focus === 'help-search' && first.often.length === 6 && first.often[0] === 'Invite my Players' && first.clear && first.steps && open[0] === 1 && /Dark/.test(open[1]) && open[2] === 'true', { first, open });
  await p.click('#help-search'); await p.keyboard.type('snap to grid'); await wait(p, 700); const typed = await p.evaluate(() => ({ top: document.querySelector('.help-say h3').firstChild.textContent, cap: document.querySelector('.help-say .key-cap')?.textContent, heard: document.getElementById('help-status').textContent, more: document.getElementById('help-more').hidden, tool: window.__T.State.activeTool })); await L.shot(p, 'help-snap-1280');
  await p.click('[data-help-show="snap"]'); await wait(p, 300); const ring = await p.evaluate(() => { const q = document.querySelector('.spotlight')?.getBoundingClientRect(), t = document.getElementById('btn-toggle-snap').getBoundingClientRect(); return Boolean(q) && Math.abs(q.left + 5 - t.left) < 2 && Math.abs(q.bottom - 5 - t.bottom) < 2; }); await L.shot(p, 'help-ring-1280'); await wait(p, 3100); const gone = await p.evaluate(() => !document.querySelector('.spotlight'));
  chk('HP-S4', 'Typing shows the answer at once with its key, says how many were found, and Show Me puts the ring on the switch for about three seconds', typed.top === 'Snap to Squares' && typed.cap === 'X' && /answers? found/.test(typed.heard) && typed.more && typed.tool === 'select' && ring && gone, { typed, ring, gone });
  await p.evaluate(() => window.__T.UI.toggleMore(false)); await p.fill('#help-search', 'xylophone'); await wait(p, 650); const none = await p.evaluate(() => [document.querySelector('.help-none').textContent, document.querySelectorAll('.help-ask').length, document.getElementById('help-status').textContent]); await p.click('#btn-help-clear'); const cleared = await p.evaluate(() => [document.getElementById('help-search').value, document.activeElement.id, Boolean(document.querySelector('.help-none'))]);
  chk('HP-S5', 'Nothing found says so and shows Often Asked; the clear button empties the field', /Nothing found/.test(none[0]) && none[1] === 6 && none[2] === 'Nothing found' && JSON.stringify(cleared) === '["","help-search",false]', { none, cleared });
  await p.__ctx.close();
  // Less motion; a line of text on the ring, for the tour to come
  const m = await page(b, { ...DESK, reducedMotion: 'reduce' }); const still = await m.evaluate(() => { const S = window.__T.Spotlight; S.show(document.querySelector('[data-rail="add"]'), { text: 'Start here', ms: 500 }); const e = document.querySelector('.spotlight'); return [getComputedStyle(e).animationName, e.textContent]; }); await wait(m, 700);
  chk('HP-S6', 'The ring does not pulse with less motion; it can carry a line of text and any length of time', still[0] === 'none' && still[1] === 'Start here' && await m.evaluate(() => !document.querySelector('.spotlight')), still); await m.__ctx.close();
}

async function players(b) {
  const code = 'HELP-PLAY-K7QM', dm = await page(b, DESK); await keep(dm); await host(dm, code);
  await dm.evaluate(() => { const T = window.__T; T.InitiativeTracker.setAutoRoll(true); T.InitiativeTracker.addTokens(T.State.tokens, { start: true }); T.SyncManager.broadcastNow({ includeMap: true }); });
  for (const [w, opts] of [['390', PHONE], ['1280', DESK]]) {
    const a = await join(b, opts, code, '', dm);
    await a.evaluate(() => window.__T.UI.toggleMore(true)); await a.click('#more-tools .player-only[data-go="help"]'); await wait(a, 400);
    const s = await a.evaluate(() => { const T = window.__T, H = T.Help, r = document.getElementById('rightbar').getBoundingClientRect(); return { on: r.width > 200 && r.height > 300 && r.left < innerWidth && r.top < innerHeight, title: document.getElementById('inspector-title').textContent, focus: document.activeElement.id, ids: H.topics().map(t => t.id), steps: document.getElementById('btn-show-steps').offsetParent !== null, words: H.topics().map(t => [t.title, H.textOf(t), t.more].join(' ')).join(' ').match(/secret|hidden|hide|monster|co-?dm|unseen|fog|darkvision/gi), found: ['secret door', 'hide a monster', 'co dm', 'fog', 'save', 'undo', 'invite'].map(q => H.search(q).length), tool: T.State.activeTool, body: document.getElementById('inspector-body').offsetParent !== null }; }); await L.shot(a, `help-player-${w}`);
    chk(`HP-P1-${w}`, `A Player at ${w} has Help in More Tools: only their own topics, nothing about hidden things, no DM answer in a search`, s.on && s.title === 'Help' && s.ids.length >= 10 && s.ids.length <= 13 && !s.steps && !s.words && s.found.every(n => n === 0) && !s.body && (w === '390' ? s.focus !== 'help-search' : s.focus === 'help-search'), s);
    const r = await tour(a, false); chk(`HP-P2-${w}`, `A Player at ${w}: every Show Me lands in plain sight and changes nothing; every bold name is there`, r.n >= 9 && !r.bad.length && !r.none.length, r);
    await a.evaluate(() => { window.__T.OnlineRoom.closeModal(); window.__T.UI.setDiceChat(false); window.__T.UI.go('help'); }); await wait(a, 300); await a.click('#page-foot [data-foot="done"]'); await wait(a, 300); const shut = await a.evaluate(() => { const r = document.getElementById('rightbar').getBoundingClientRect(); return r.width === 0 || document.getElementById('rightbar').offsetParent === null; });
    await a.evaluate(() => { const U = window.__T.UI; U.go('help'); U.setTvCleanMode(true); }); const tv = await a.evaluate(() => { const v = window.__T.Spotlight.visible; return [v(document.getElementById('rightbar')), v(document.getElementById('more-tools'))]; });
    chk(`HP-P3-${w}`, `At ${w} Done closes it, and TV Mode never shows it`, shut && !tv[0] && !tv[1] && !a.__errs.length, { shut, tv, errs: a.__errs.slice(0, 3) }); await a.__ctx.close();
  }
  // The DM, seeing what Players see, gets the Players' Help; back in their own view, their own
  await dm.evaluate(() => { const U = window.__T.UI; U.setViewMode('player'); U.go('help'); }); const pv = await dm.evaluate(() => window.__T.Help.topics().some(t => t.id === 'secret')); await dm.evaluate(() => { const U = window.__T.UI; U.setViewMode('dm'); U.go('help'); }); await wait(dm, 300);
  const back = await dm.evaluate(() => [window.__T.Help.topics().some(t => t.id === 'secret'), document.getElementById('app-shell').classList.contains('player-help'), document.getElementById('btn-show-steps').offsetParent !== null]); chk('HP-P4', "In See What Players See it is the Players' Help; back in the DM's view, the DM's", !pv && JSON.stringify(back) === '[true,false,true]' && !dm.__errs.length, { pv, back, errs: dm.__errs.slice(0, 3) }); await dm.__ctx.close();
}

async function layout(b) {
  for (const [w, opts] of [['390', PHONE], ['1024', { viewport: { width: 1024, height: 768 } }], ['1280', DESK]]) {
    const p = await page(b, opts); await keep(p); await p.evaluate(() => { const U = window.__T.UI; U.toggleMore(true); }); if (w === '390') await p.click('#more-tools .dm-only[data-go="help"]'); else await p.click('[data-rail="help"]'); await wait(p, 400);
    const look = () => p.evaluate(() => { const pg = document.querySelector('[data-static="help"]'), v = window.__T.Spotlight.visible; return { over: pg.scrollWidth > pg.clientWidth || document.documentElement.scrollWidth > innerWidth, small: [...pg.querySelectorAll('button, input')].filter(v).filter(e => e.getBoundingClientRect().height < 43.5).map(e => e.id || e.textContent.trim()), out: [...pg.querySelectorAll('*')].filter(v).filter(e => !e.matches('.only-heard') && e.getBoundingClientRect().right > pg.getBoundingClientRect().right + 1).length }; });
    const one = await look(), field = await p.evaluate(() => [document.getElementById('help-search').getBoundingClientRect().height, document.activeElement.id, Math.min(...[...document.querySelectorAll('.help-ask')].map(e => e.getBoundingClientRect().height))]);
    await L.shot(p, `help-${w}`); await p.evaluate(() => window.__T.Help.setQuery('map')); const two = await look(); await L.shot(p, `help-found-${w}`);
    const n = await p.evaluate(() => document.querySelectorAll('.help-say').length);
    chk(`HP-L-${w}`, `At ${w}: 48 px field and rows, 44 px targets, nothing runs over, at most eight answers${w === '390' ? ', no keyboard by itself' : ''}`, !one.over && !two.over && !one.small.length && !two.small.length && !one.out && !two.out && field[0] >= 48 && field[2] >= 48 && (field[1] === 'help-search') === (w !== '390') && n > 3 && n <= 8, { one, two, field, n }); await p.__ctx.close();
  }
}

(async () => {
  const b = await L.chromium.launch(); L.setPass('help');
  const all = { D: dmTopics, S: searching, P: players, L: layout };
  await Promise.all(Object.entries(all).filter(([k]) => ONLY.includes(k)).map(async ([k, f]) => { try { await f(b); } catch (e) { chk(`HP-${k}-crash`, 'Section ran to its end', false, String(e.stack).slice(0, 700)); } }));
  await b.close(); L.save('help');
})().catch(e => { console.error(e); process.exit(1); });
