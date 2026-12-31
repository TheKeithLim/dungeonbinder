// Help: the search, the answers, Show Me with its gold ring, for the DM and for Players. every control is named by an answer. HELP_ONLY=DSPLC picks sections.
const L = require('./lib.js');
const ONLY = process.env.HELP_ONLY || 'DSPLC';
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, DESK = { viewport: { width: 1280, height: 800 } };
const wait = (p, ms) => p.waitForTimeout(ms);
const chk = (id, what, ok, got) => L.check(id, 'Help', what, ok, '', typeof got === 'string' ? got : JSON.stringify(got));
const twice = (p) => p.evaluate(() => { const ids = window.__T.Help.topics().map(t => t.id); return ids.filter((x, i) => ids.indexOf(x) !== i); });
const page = async (b, opts, hash = '', o = {}) => { const cx = await L.newContext(b, { plainStart: true, ...opts, ...o }); const p = await L.open(cx, hash, 'P'); p.__ctx = cx; return p; };
const keep = async (p) => { await p.evaluate(() => window.__T.MapManager.loadSampleDungeon()); await wait(p, 900); };
const host = async (p, code) => { await p.evaluate((c) => window.__T.OnlineRoom.hostRoom(c), code); await wait(p, 700); };
const join = async (b, opts, code, name, dm) => {
  const a = await page(b, opts, '#room=' + code, { nameWindow: true }); await wait(a, 1500);
  if (name) await a.fill('#rp-name-input', name); await a.click(name ? '#rp-join' : '#rp-watch'); await wait(dm, 900);
  await dm.evaluate(() => { const m = document.getElementById('prompt-modal'); if (m.classList.contains('visible')) document.getElementById('btn-prompt-confirm').click(); }); await wait(a, 900); return a;
};
// Every Show Me of the topics there are now, pressed on the page: where it lands, what changed, and the bold names
const tour = async (p, ready, again = false) => {
  const dup = await twice(p); chk('HP-ID', 'No two answers share an id: their buttons are found by it', !dup.length, dup);
  const ids = await p.evaluate(() => window.__T.Help.topics().filter(t => t.show).map(t => t.id)), bad = [], none = []; let n = 0;
  for (const id of ids) {
    const s = await p.evaluate(({ id, ready }) => {
      const T = window.__T, U = T.UI, H = T.Help; T.Spotlight.hide(); T.CampaignPage?.close(); T.OnlineRoom.closeModal(); T.InitiativeTracker.toggle(false); U.setDiceChat(false); U.toggleMore(false); U.toggleMaps(false); document.getElementById('undo-bar')?.classList.remove('show', 'visible'); document.querySelectorAll('.toast').forEach(t => { t.style.display = 'none'; });
      const dm = T.State.viewMode === 'dm'; if (dm) { U.go('move'); if (ready) T.SelectionManager.setSelection('tokens', [(ready === 'camp' ? T.State.tokens.find(t => t.mon) : T.State.tokens[0]).id]); }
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
      const c = at && at.closest('button, a, label, input, select, textarea, .token-row, #codm-panel'); const b = c && c.getBoundingClientRect(); out.free = Boolean(b) && Math.abs(b.left + b.width / 2 - x) < 8 && Math.abs(b.top + b.height / 2 - y) < 8; out.at = c ? c.id || c.textContent.trim().slice(0, 30) : String(at && at.className);
      out.same = window.__ser() === window.__was; out.tool = T.State.viewMode === 'dm' ? T.State.activeTool === 'select' : T.State.activeTool === window.__tool;
      const seen = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT); while (w.nextNode()) { const e = w.currentNode; if (e.closest('[data-static="help"]') || !T.Spotlight.visible(e)) continue; seen.push(e.getAttribute('aria-label') || '', [...e.childNodes].filter(n => n.nodeType === 3 || n.nodeName === 'B').map(n => n.textContent).join('').trim()); }
      out.lost = [...window.__say.matchAll(/\*\*(.+?)\*\*/g)].map(m => m[1]).filter(k => !seen.some(s => s === k || s.replace(/ \(\d+\)$/, '') === k)); return out;
    });
    if (r.ring === false || !r.inside || !r.free || !r.same || !r.tool || r.lost.length) bad.push({ id, ...r });
  }
  // An update from the DM may fall between the two looks at a Player's table: look once more
  if (!again && bad.length && bad.every(x => x.same === false && x.free && x.inside)) return tour(p, ready, true);
  return { n, bad, none };
};

async function dmTopics(b) {
  await Promise.all([['1280', DESK], ['390', PHONE]].flatMap(([w, opts]) => [false, true, 'camp'].map(async (ready) => {
    const p = await page(b, opts); await keep(p); let a = null;
    if (ready === 'camp') { await p.evaluate(async () => { const T = window.__T, M = T.Monsters; await T.Campaign.create('Road'); T.CampaignPage.close(); T.MapManager.loadSampleDungeon(); M.add(M.fromSrd(T.Srd.get('Adult Red Dragon'))); M.push('fights', { id: 'f1', name: 'Ambush', monsters: [{ id: M.all[0].id, n: 1 }], map: '', note: '', hidden: true }); T.TokenManager.spawnFromBestiary(T.Bestiary5e.all().find(b => b.name === 'Wight')); await T.Campaign.save(); T.UndoManager.clear(); }); await wait(p, 500); await p.addStyleTag({ content: '.toast { display: none !important; }' }); }      // the short messages of this setup, one after the other, would stand over a control

    else if (ready) { const code = `HELP-${w}-K7QM`; await host(p, code); a = await join(b, PHONE, code, 'Isaura', p); await p.evaluate(() => { const T = window.__T; T.InitiativeTracker.setAutoRoll(true); T.InitiativeTracker.addTokens(T.State.tokens, { start: true }); }); }
    const r = await tour(p, ready); const count = await p.evaluate(() => window.__T.Help.topics().length);
    chk(`HP-D1-${w}-${ready === 'camp' ? 'camp' : ready ? 'ready' : 'bare'}`, `The DM at ${w}, ${ready === 'camp' ? 'with a campaign, monsters and one of them picked' : ready ? 'with a room, a Player, a fight and a hero picked' : 'with nobody picked and no room'}: every Show Me lands on a control in plain sight, changes nothing and leaves no drawing tool in hand; every bold name is there`, count >= 30 && r.n >= 28 && !r.bad.length && !r.none.length, { count, ...r });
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
    const s = await a.evaluate(() => { const T = window.__T, H = T.Help, r = document.getElementById('rightbar').getBoundingClientRect(); return { on: r.width > 200 && r.height > 300 && r.left < innerWidth && r.top < innerHeight, title: document.getElementById('inspector-title').textContent, focus: document.activeElement.id, ids: H.topics().map(t => t.id), steps: document.getElementById('btn-show-steps').offsetParent !== null, words: H.topics().map(t => [t.title, H.textOf(t), t.more].join(' ')).join(' ').match(/secret|hidden|\bhide|monster|co-?dm|unseen|fog|darkvision/gi), found: ['secret door', 'hide a monster', 'co dm', 'fog', 'save', 'invite'].map(q => H.search(q).length), tool: T.State.activeTool, body: document.getElementById('inspector-body').offsetParent !== null }; }); await L.shot(a, `help-player-${w}`);
    chk(`HP-P1-${w}`, `A Player at ${w} has Help in More Tools: only their own topics, nothing about hidden things, no DM answer in a search`, s.on && s.title === 'Help' && s.ids.length >= 10 && s.ids.length <= 26 && !s.steps && !s.words && s.found.every(n => n === 0) && !s.body && (w === '390' ? s.focus !== 'help-search' : s.focus === 'help-search'), s);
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

// ---------- C: no control without an answer ----------
// Left out on purpose: closing and finishing, one of a set of swatches, pictures, dice or steps (their answer names the
// set), the rows of a list (people, maps), and what a number box beside it does already
const NOT = [[/^(Detect|Tail Attack|Wing Attack)/, 'a monster\'s own legendary actions'], [/^(Close|Done|Cancel|Help|More|More Tools|Undo|Delete|Duplicate|Clear)$/, 'says what it does, or closes'], [/^Welcome|^$/, 'no name']];
const ROWS = ['fight-open', 'turn-banner', 'next-slip'];   // say what is going on now; 'See whose turn it is' and the first steps are about them
const SETS = ['drawColor', 'drawSize', 'aoeColor', 'aoeSize', 'trType', 'trRad', 'pickFxType', 'spawnBuiltinProp', 'tokColor', 'litColor', 'noteColor', 'noteSize', 'fxColor', 'fxRad', 'gridColor', 'ambientTint', 'dvSet', 'nudgeSize', 'nudgeOx', 'nudgeOy', 'hpDelta', 'propScale', 'propRot', 'quickDie', 'selectTok', 'fightTok', 'tokStatus', 'editMsetMon', 'sceneId'];
async function covered(b) {
  const miss = {}, seen = new Set(); let n = 0;
  const grab = async (p, where) => { const r = await p.evaluate(({ SETS, ROWS }) => {
    const T = window.__T, v = T.Spotlight.visible, plain = (s) => String(s).toLowerCase().replace(/[’']/g, "'").replace(/\((ft|px|squares)\)/g, ' ').replace(/^take .* out of the fight$/, 'take out of the fight').replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const texts = T.Help.topics().map(t => ' ' + plain([t.title, T.Help.textOf(t), ...(t.acts || (t.act ? [t.act] : [])).map(a => a[1])].join(' ')) + ' '), names = T.Help.topics().flatMap(t => (t.also || '').split('|').map(plain)).filter(Boolean), out = [];
    for (const e of document.querySelectorAll('button, a[href], select, input:not([type="file"]), textarea, [data-collapse-card]')) {
      if (!v(e) || e.closest('[data-static="help"], .first-visit, #prompt-modal, .toast-box') || SETS.some(k => k in e.dataset) || ROWS.some(i => e.closest('#' + i))) continue;
      const c = e.cloneNode(true); c.querySelectorAll('.key-cap, .card-note, .link-btn, .badge-pill, .on-off, .chat-unread-badge, small').forEach(x => x.remove());
      const own = e.matches('input, select, textarea') ? e.labels?.[0]?.querySelector('span')?.firstChild?.textContent || e.labels?.[0]?.textContent || e.getAttribute('aria-label') || e.placeholder || e.title : e.getAttribute('aria-label') || c.querySelector('strong')?.textContent || c.textContent || e.title;
      const name = String(own || '').replace(/\s+/g, ' ').trim(), k = plain(name); if (!k) continue;
      const ok = names.some(x => x === k || (k.startsWith(x) && (x === 'as' || x.length > 3) && /^(roll a|rename map|lock door|unlock door|hide door|show door|initiative for|delete torch|delete window|lock window|as|pick from monsters|table name|dice to roll|room code|name like|set light tint|text box color|search heroes|add a hero for|how many)/.test(k))) || texts.some(t => t.includes(' ' + k + ' '));
      out.push([name, e.id || e.className, ok]);
    } return out; }, { SETS, ROWS });
    for (const [name, id, ok] of r) { const key = name + id; if (seen.has(key)) continue; seen.add(key); n++; if (!ok && !NOT.some(([re]) => re.test(name))) (miss[where] ||= []).push(`${name} (${id})`); } };
  const unfold = (p) => p.evaluate(() => document.querySelectorAll('#inspector-body .card.collapsed').forEach(c => c.classList.remove('collapsed')));
  for (const [w, opts] of [['1280', DESK], ['390', PHONE]]) {
    const p = await page(b, opts); await keep(p); await p.evaluate(() => { const T = window.__T; T.MonsterSetManager.createEmptySet('Set'); T.EffectsManager.createAnnotation({ text: 'A', x: 200, y: 580, visibleToPlayers: true }); }); const at = (s) => `DM ${w} ${s}`;
    await grab(p, at('start')); for (const g of ['home', 'add', 'walls', 'light', 'measure', 'draw', 'shapes', 'ground', 'furniture', 'notes', 'point', 'route', 'map', 'grid', 'save']) { await p.evaluate((g) => { const U = window.__T.UI; U.go(g); U.setInspectorCollapsed(false); }, g); await unfold(p); await grab(p, at(g)); }
    await p.evaluate(() => { const T = window.__T; T.TokenManager.bestiaryOpen = true; T.UI.go('add'); }); await grab(p, at('monster list'));
    const pick = async (name, f) => { await p.evaluate(f); await p.evaluate(() => { const U = window.__T.UI; U.renderInspector(); U.setInspectorCollapsed(false); }); await wait(p, 100); await unfold(p); await grab(p, at(name)); };
    await pick('hero', () => { const T = window.__T; T.UI.go('move'); T.SelectionManager.setSelection('tokens', [T.State.tokens[0].id]); }); await pick('monster', () => { const T = window.__T; T.SelectionManager.setSelection('tokens', [T.State.tokens[2].id]); }); await pick('monster with numbers', () => { const T = window.__T, B = T.Monsters, m = B.fromSrd(T.Srd.get('Adult Red Dragon')); m.powers.push({ kind: 'day', name: 'Call', text: 'x', n: 2 }, { kind: 'hp', name: 'Angry', text: 'x', at: 'half', ac: 12 }); const k = T.TokenManager.createToken({ ...B.token(m), name: 'Red', x: 1200, y: 300, hp: 20 }); T.MonsterPlay.open = { attacks: true, all: true }; k.mon.out = [m.powers.findIndex(p => p.kind === 'roll')]; k.mon.spent = { [m.powers.findIndex(p => p.kind === 'day')]: 1 }; T.SelectionManager.setSelection('tokens', [k.id]); }); await p.evaluate(() => { const T = window.__T; T.UndoManager.clear(); T.State.tokens = T.State.tokens.filter(t => t.name !== 'Red'); });
    await pick('several', () => { const T = window.__T; T.SelectionManager.setSelection('tokens', T.State.tokens.map(t => t.id)); });
    await pick('door', () => { const T = window.__T; T.UI.go('walls'); T.UI.setTool('select'); T.SelectionManager.setSelection('walls', [T.State.obstacles.find(o => o.type === 'door').id]); }); await pick('light', () => { const T = window.__T; T.UI.go('light'); T.SelectionManager.setSelection('fog', [T.State.lights[0].id]); T.State.selectedLightId = T.State.lights[0].id; });
    await pick('note', () => { const T = window.__T; T.UI.go('notes'); T.UI.setTool('select'); T.State.selectedAnnotationId = T.State.annotations[0].id; }); await pick('furniture', () => { const T = window.__T; T.State.selectedAnnotationId = null; T.UI.go('furniture'); document.querySelector('[data-spawn-builtin-prop]').click(); });
    await pick('ground', () => { const T = window.__T, S = T.State; S.selectedPropId = null; T.UI.go('ground'); T.UI.setTool('select'); S.groundEffects.push({ id: 'f1', type: 'fire', shape: 'circle', x: 300, y: 300, radiusFt: 10, opacity: 0.9, seed: 3, label: '', hidden: false, exemptTokenIds: [] }); S.selectedEffectId = 'f1'; });
    await p.evaluate(() => { const T = window.__T; T.State.selectedEffectId = null; T.UI.go('move'); T.UI.setInspectorCollapsed(true); T.SelectionManager.setSelection('tokens', [T.State.tokens[0].id]); T.UI.updateTokenQuickBar(); }); await wait(p, 150); await grab(p, at('bar beside a token'));
    await p.evaluate(() => { const T = window.__T; T.SelectionManager.clear('tokens'); T.UI.toggleMore(true); }); await grab(p, at('More Tools')); await p.evaluate(() => { const U = window.__T.UI; U.toggleMore(false); U.toggleMaps(true); }); await grab(p, at('Your Maps'));
    const talk = (q) => q.evaluate(() => { const U = window.__T.UI; U.toggleMaps(false); U.setDiceChat(true); document.getElementById('dice-others').hidden = false; document.getElementById('tchat-options').hidden = false; }); await talk(p); await grab(p, at('Dice and Chat'));
    await p.evaluate(() => { const T = window.__T; T.UI.setDiceChat(false); T.InitiativeTracker.toggle(true); }); await grab(p, at('before a fight')); await p.evaluate(() => { const T = window.__T; T.InitiativeTracker.setAutoRoll(false); T.InitiativeTracker.addTokens(T.State.tokens, { start: true }); T.InitiativeTracker.toggle(true); }); await grab(p, at('Turn Order'));
    await p.evaluate(() => { const T = window.__T; T.InitiativeTracker.toggle(false); T.OnlineRoom.openModal('host'); }); await grab(p, at('Invite')); const code = `COVR-${w}-K7QM`; await host(p, code); const a = await join(b, opts, code, '', p); await p.evaluate(() => window.__T.OnlineRoom.openModal('host')); await grab(p, at('room'));
    await p.evaluate(() => { const T = window.__T; T.OnlineRoom.closeModal(); T.UI.toggleMore(true); }); await grab(p, at('More Tools, sharing')); await p.evaluate(() => { const T = window.__T; T.UI.toggleMore(false); T.UI.setViewMode('player'); }); await grab(p, at('See What Players See'));
    // A Player, then the same one as a Co-DM
    for (const who of ['Player', 'Co-DM']) {
      const to = (s) => `${who} ${w} ${s}`; if (who === 'Co-DM') { await p.evaluate(() => { const T = window.__T; T.UI.setViewMode('dm'); T.CoDm.grant(T.OnlineRoom.connections.find(c => c.open)); }); await wait(a, 900); seen.clear(); }
      await a.evaluate(() => { const T = window.__T; T.InitiativeTracker.toggle(false); T.UI.setDiceChat(false); T.UI.setTool('select'); }); await grab(a, to('map')); await a.evaluate(() => window.__T.UI.toggleMore(true)); await grab(a, to('More Tools'));
      for (const g of ['shapes', 'ground', 'notes', 'route', 'measure', 'draw', 'point']) { await a.evaluate((g) => window.__T.UI.go(g), g); await grab(a, to(g)); } await a.evaluate(() => window.__T.UI.setTool('select')); await talk(a); await grab(a, to('Dice and Chat'));
      await a.evaluate(() => { const T = window.__T; T.UI.setDiceChat(false); T.InitiativeTracker.toggle(true); }); await grab(a, to('Turn Order')); await a.evaluate(() => { const T = window.__T; T.InitiativeTracker.toggle(false); T.SelectionManager.setSelection('tokens', [T.State.tokens.find(t => t.type === 'player').id]); T.UI.updateTokenQuickBar(); }); await wait(a, 120); await grab(a, to('bar beside a hero'));
    }
    await p.__ctx.close(); await a.__ctx.close();
  }
  chk('HP-C1', `Every control a DM, a Player and a Co-DM can reach is named by an answer (${n} looked at)`, n > 350 && !Object.keys(miss).length, miss);
}

(async () => {
  const b = await L.chromium.launch(); L.setPass('help');
  const all = { D: dmTopics, S: searching, P: players, L: layout, C: covered };
  await Promise.all(Object.entries(all).filter(([k]) => ONLY.includes(k)).map(async ([k, f]) => { try { await f(b); } catch (e) { chk(`HP-${k}-crash`, 'Section ran to its end', false, String(e.stack).slice(0, 700)); } }));
  await b.close(); L.save('help');
})().catch(e => { console.error(e); process.exit(1); });
