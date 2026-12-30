// The attack test (Attack in index.html): the rules step by step, a Player in a real room and what they are sent,
// a whole fight alone in one window at 1280 and 390, leaving and reloading in the middle, Undo, and that this copy
// keeps to itself. Dice come from window.__dice. ATK_ONLY=SRDPI (rules, room, the fight at 1280 and 390, isolation) runs only those sections.
const L = require('./lib.js');
const only = process.env.ATK_ONLY || '';
const wait = (p, ms = 250) => p.waitForTimeout(ms);
const DESK = { viewport: { width: 1280, height: 800 } }, PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const ok = (id, kase, good, want, got) => L.check(id, 'Attack', kase, Boolean(good), want, typeof got === 'string' ? got : JSON.stringify(got));
const crash = [];

// The dice: what is queued, then 10s. Every roll is kept, so a test sees how many were rolled.
const rig = (p) => p.evaluate(() => { window.__dice = []; window.__rolled = []; window.__T.Attack.die = (n) => { const v = window.__dice.length ? window.__dice.shift() : Math.min(n, 10); window.__rolled.push([n, v]); return v; }; });
const dice = (p, ...n) => p.evaluate(n => { window.__dice = n; window.__rolled = []; }, n);
const rolled = (p) => p.evaluate(() => window.__rolled.map(r => 'd' + r[0]).join(' '));
const card = (p) => p.evaluate(() => { const e = document.getElementById('atk-card'); return !e || e.hidden ? '' : e.innerText.replace(/\s+/g, ' ').trim(); });
const press = async (p, a) => { await p.click(`#atk-card [data-atk="${a}"]`, { timeout: 8000 }); await wait(p); };
const until = (p, re, ms = 12000) => p.waitForFunction(s => { const e = document.getElementById('atk-card'); return e && !e.hidden && new RegExp(s).test(e.innerText.replace(/\s+/g, ' ')); }, re.source, { timeout: ms }).then(() => true, () => false);
const who = (p, n) => p.evaluate(n => { const t = window.__T.State.tokens.find(t => t.name === n), r = window.__T.Attack.res[t.id] || {}; return { hp: t.hp, max: t.maxHp, slots: { ...r.slots }, action: Boolean(r.action), reaction: Boolean(r.reaction), shield: Boolean(r.shield) }; }, n);
const spot = (p, n) => p.evaluate(n => { const T = window.__T, t = T.State.tokens.find(t => t.name === n), s = T.Coords.worldToScreen(t.x, t.y), r = document.getElementById('viewport').getBoundingClientRect(); return [r.left + s.x, r.top + s.y]; }, n);
const tap = async (p, n) => { const [x, y] = await spot(p, n); if (p.__touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); await wait(p, p.__touch ? 550 : 300); };
// Setup only: where people stand, in squares
const put = async (p, at) => { await p.evaluate(at => { const T = window.__T, c = T.State.grid.cellSize; for (const [n, [x, y, hp]] of Object.entries(at)) { const t = T.State.tokens.find(t => t.name === n); t.x = x * c; t.y = y * c; if (hp !== undefined) t.hp = hp; } T.FogEngine.markDirty(); T.SelectionManager.clear(); T.UI.renderInspector(); T.Viewport.fitToMap(); T.SyncManager.broadcastNow({ includeFog: true }); }, at); await wait(p, 400); };
const START = { Isaura: [6.5, 3.5, 28], Maelis: [2.5, 4.5, 17], 'Goblin 1': [7.5, 3.5, 7], 'Goblin 2': [9.5, 2.5, 7], Skeleton: [9.5, 5.5, 13], Ogre: [12, 4, 59] };
const fresh = async (p, at = {}) => { await p.evaluate(() => { const A = window.__T.Attack; A.cur = null; A.queue = []; A.pick = null; A.results.clear(); A.turn = ''; for (const t of window.__T.State.tokens) { delete A.res[t.id]; A.of(t); } window.__T.InitiativeTracker.clear({ silent: true }); window.__T.UndoManager.stack = []; A.push(); }); await put(p, { ...START, ...at }); };
// The DM attacks: tap them, Attack, tap the target, choose
const attack = async (p, a, t, how, mode) => {
  await tap(p, a); await p.click('[data-atk-start]', { timeout: 8000 }); await wait(p, 350); await tap(p, t);
  if (mode) await press(p, 'mode:' + mode);
  if (how) await press(p, 'go:' + how);
};
const undo = async (p) => { await p.click('#btn-undo-bar', { timeout: 5000 }); await wait(p, 350); };
const chat = (p) => p.evaluate(() => window.__T.TableChat.entries.filter(e => e.kind === 'event').slice(-1)[0]?.text || '');
const fight = (p, order) => p.evaluate(order => { const T = window.__T, I = T.InitiativeTracker; I.clear({ silent: true }); I.entries = order.map((n, i) => { const t = T.State.tokens.find(t => t.name === n); return { id: 'e' + i, tokenId: t.id, name: n, init: 20 - i, isNpc: t.type === 'monster' }; }); I.round = 1; I.activeIndex = 0; I.sync(); }, order);
const nextTurn = async (p) => { await p.evaluate(() => window.__T.InitiativeTracker.nextTurn()); await wait(p); };
async function start(b, opts = {}) {
  const cx = await L.newContext(b, { plainStart: true, keepBook: true, nameWindow: true, ...opts });
  const p = await L.open(cx, '', 'DM'); p.__touch = Boolean(opts.hasTouch);
  await p.click('#fv-learn'); await wait(p, 700); await rig(p);
  return p;
}

async function rules(b) {
  const p = await start(b, DESK);
  await fresh(p);
  await attack(p, 'Isaura', 'Goblin 2');
  let c = await card(p);
  ok('AT-S1', 'Distance is measured; what is out of range says so and can\'t be picked; long range or an enemy beside you is Disadvantage', /15 feet away/.test(c) && /Out of range: 15 feet away, it reaches 5/.test(c) && /Disadvantage: an enemy within 5 feet/.test(c) && await p.isDisabled('[data-atk="go:longsword"]'), 'said, disabled', c);
  await dice(p, 18, 9); await press(p, 'go:javelin');
  ok('AT-S2', 'Disadvantage takes the lower of two d20; 9 + 5 = 14 misses Armor Class 15', await rolled(p) === 'd20 d20' && /misses Goblin 2 with Javelin/.test(await chat(p)) && !await card(p), 'two d20, a miss', `${await rolled(p)} | ${await chat(p)}`);
  await fresh(p, { Isaura: [2.5, 3.5] }); await attack(p, 'Isaura', 'Goblin 2');
  c = await card(p); await press(p, 'close');
  ok('AT-S3', 'More than 30 feet for the javelin: Disadvantage', /35 feet away/.test(c) && /Disadvantage: more than 30 feet away/.test(c), 'long range', c);
  await fresh(p, { Isaura: [3.5, 3.5] });
  await dice(p, 4, 12, 3); await attack(p, 'Isaura', 'Goblin 1', 'javelin', 'adv');
  c = await card(p);
  ok('AT-S4', 'Advantage takes the higher; a thrown javelin never asks about Smite; the DM sees roll, Armor Class, damage and hit points', /12 \+ 5 = 17 \(4 and 12, advantage\) against Armor Class 15/.test(c) && /Hit points 7 → 1 of 7/.test(c) && /Allow 6 Damage/.test(c), 'the DM\'s card', c);
  await press(p, 'change'); await p.fill('#atk-amt', '4'); await press(p, 'use');
  ok('AT-S5', 'Change: the DM\'s number counts', (await who(p, 'Goblin 1')).hp === 3 && /4 damage/.test(await chat(p)), 'hp 3', await chat(p));

  await fresh(p); await dice(p, 15, 6, 4, 5);
  await attack(p, 'Isaura', 'Goblin 1', 'longsword');
  c = await card(p); const before = await rolled(p);
  await press(p, 'smite:1'); const c2 = await card(p);
  ok('AT-S6', 'A melee weapon hit asks about Divine Smite before any damage die; 2d8 radiant for a 1st-level slot', /Use Divine Smite\?/.test(c) && /2d8 radiant/.test(c) && /3 1st-level left/.test(c) && before === 'd20' && /1d8 \+ 3 slashing 9 2d8 radiant 9 Damage 18/.test(c2), 'asked, then 9 + 9', `${before} | ${c} | ${c2}`);
  const mid = await who(p, 'Isaura'); await press(p, 'allow'); const post = await who(p, 'Isaura');
  ok('AT-S7', 'Nothing is used before the end; then one slot, and all of it in one chat line', mid.slots[1] === 3 && post.slots[1] === 2 && (await who(p, 'Goblin 1')).hp === 0 && /Isaura hits Goblin 1 with Longsword and Divine Smite: 18 damage\. Goblin 1 goes down\./.test(await chat(p)), 'slot 3 → 2', await chat(p));
  await undo(p);
  ok('AT-S8', 'One Undo brings back hit points and slot', (await who(p, 'Goblin 1')).hp === 7 && (await who(p, 'Isaura')).slots[1] === 3 && /^Taken back/.test(await chat(p)), '7 and 3', await chat(p));
  await dice(p, 20, 1, 1, 1, 1, 1, 1); await attack(p, 'Isaura', 'Goblin 1', 'longsword'); c = await card(p); await press(p, 'smite:1'); const crit = await card(p); await press(p, 'nohit');
  ok('AT-S9', 'A 20 doubles every damage die, Smite\'s too', /4d8 radiant/.test(c) && /2d8 \+ 3 slashing 5 4d8 radiant 4 Damage 9/.test(crit) && /critical/.test(crit), '2d8 and 4d8', crit);
  ok('AT-S10', 'Cancel the Hit: a miss, no damage, the Smite slot kept', (await who(p, 'Goblin 1')).hp === 7 && (await who(p, 'Isaura')).slots[1] === 3 && /misses/.test(await chat(p)), '7, 3', await chat(p));
  await p.evaluate(() => { const T = window.__T; T.Attack.of(T.State.tokens.find(t => t.name === 'Isaura')).slots[1] = 0; });
  await dice(p, 15, 1); await attack(p, 'Isaura', 'Goblin 1', 'longsword'); c = await card(p); await press(p, 'stop');
  ok('AT-S11', 'No slot, no question', /Isaura Hits Goblin 1/.test(c), 'straight to the DM', c);
  await dice(p, 1); await attack(p, 'Isaura', 'Ogre', null); await press(p, 'close');
  await fresh(p, { Isaura: [10.5, 3.5] }); await dice(p, 1); await attack(p, 'Isaura', 'Ogre', 'longsword');
  ok('AT-S12', 'A 1 misses whatever the total', /misses Ogre/.test(await chat(p)), 'a miss', await chat(p));

  await fresh(p, { Isaura: [8.5, 5.5] }); await dice(p, 15, 2, 1, 1, 1); await attack(p, 'Isaura', 'Skeleton', 'longsword'); await press(p, 'smite:1'); c = await card(p); await press(p, 'stop');
  ok('AT-S13', 'One more Smite die against undead', /3d8 radiant 3/.test(c), '3d8', c);
  ok('AT-S14', 'Stop This Attack changes nothing', (await who(p, 'Skeleton')).hp === 13 && (await who(p, 'Isaura')).slots[1] === 3, 'as before', await who(p, 'Isaura'));
  await fresh(p, { Maelis: [8.5, 5.5], Isaura: [2.5, 2.5] }); await dice(p, 5, 9); await attack(p, 'Maelis', 'Skeleton', 'poison-spray'); c = await card(p); await press(p, 'allow');
  ok('AT-S15', 'Poison Spray: the monster\'s save is rolled (5 + 2 = 7 against 13); the skeleton is immune to poison', /Save: 5 \+ 2 = 7 against 13/.test(c) && /immune/.test(c) && /Damage 0/.test(c) && (await who(p, 'Skeleton')).hp === 13, 'immune', c);
  await fresh(p, { Ogre: [11, 5] });
  const vul = await p.evaluate(() => { const A = window.__T.Attack, T = window.__T, id = (n) => T.State.tokens.find(t => t.name === n).id; window.__dice = [15, 4, 5]; A.go({ att: id('Ogre'), tgt: id('Skeleton'), atk: 'greatclub', mode: '', force: true }); const r = A.cur ? [A.cur.parts[0].raw, A.cur.damage] : A.check(A.tok(id('Ogre')), A.tok(id('Skeleton')), A.stat(A.tok(id('Ogre'))).attacks[0], ''); if (A.cur) A.stop(); return r; });
  ok('AT-S16', 'Bludgeoning is doubled on the skeleton (set up by code: the ogre beside it)', JSON.stringify(vul) === '[13,26]', '13 → 26', vul);
  await fresh(p, { Maelis: [8.5, 3.5], Isaura: [2.5, 2.5] }); await dice(p, 13); await attack(p, 'Maelis', 'Goblin 1', 'poison-spray');
  ok('AT-S17', 'A save that works: nothing happens, nobody is asked', /Goblin 1 saves against Maelis’s Poison Spray/.test(await chat(p)) && !await card(p), 'saved', await chat(p));

  // A monster attacks a hero nobody else plays: the DM gets their questions
  await fresh(p, { Maelis: [6.5, 4.5], Isaura: [2.5, 2.5] }); await dice(p, 10, 5);
  await attack(p, 'Goblin 1', 'Maelis', 'scimitar'); c = await card(p); await press(p, 'yes'); let m = await who(p, 'Maelis');
  ok('AT-S18', 'Shield is asked when 5 more Armor Class turns 14 against 12 into a miss; it costs one slot', /Use Shield\?/.test(c) && /You answer for Maelis/.test(c) && m.hp === 17 && m.slots[1] === 3 && /misses Maelis with Scimitar \(Shield\)/.test(await chat(p)), 'a miss, 4 → 3', `${c} | ${await chat(p)}`);
  await undo(p); m = await who(p, 'Maelis'); ok('AT-S19', 'Undo gives the slot back', m.slots[1] === 4, '4', m);
  await dice(p, 14, 5); await attack(p, 'Goblin 1', 'Maelis', 'scimitar'); c = await card(p); await press(p, 'allow');
  ok('AT-S20', '18 against 12: Shield would not help, so it isn\'t asked', /Goblin 1 Hits Maelis/.test(c) && (await who(p, 'Maelis')).hp === 10, 'no question, 17 → 10', c);
  await dice(p, 20, 1, 1); await attack(p, 'Goblin 1', 'Maelis', 'scimitar'); c = await card(p); await press(p, 'nohit');
  ok('AT-S21', 'A 20 always hits: no Shield question', /Goblin 1 Hits Maelis/.test(c), 'no question', c);
  await p.evaluate(() => { const T = window.__T; Object.assign(T.Attack.of(T.State.tokens.find(t => t.name === 'Maelis')).slots, { 1: 0, 2: 0 }); });
  await dice(p, 10, 1); await attack(p, 'Goblin 1', 'Maelis', 'scimitar'); c = await card(p); await press(p, 'stop');
  ok('AT-S22', 'No slot left: no Shield question', /Goblin 1 Hits Maelis/.test(c), 'no question', c);

  // Action and Reaction in a fight
  await fresh(p, { Maelis: [6.5, 4.5], Isaura: [6.5, 3.5] }); await fight(p, ['Goblin 1', 'Maelis', 'Isaura']); await wait(p);
  await dice(p, 10); await attack(p, 'Goblin 1', 'Maelis', 'scimitar'); await press(p, 'yes'); m = await who(p, 'Maelis');
  ok('AT-T1', 'In a fight Shield uses the Reaction and stays up; the attacker\'s Action is used', m.reaction && m.shield && (await who(p, 'Goblin 1')).action, 'used, up', m);
  await attack(p, 'Goblin 1', 'Maelis'); c = await card(p); const dis = await p.isDisabled('[data-atk="go:scimitar"]');
  await press(p, 'force'); await dice(p, 12, 2); await press(p, 'go:scimitar'); const c3 = await chat(p);
  ok('AT-T2', 'A used Action is shown and not offered; the DM can allow it; 16 now misses Armor Class 17', /Action used until the next turn/.test(c) && dis && /misses Maelis with Scimitar\./.test(c3), 'disabled, then a miss', `${c} | ${c3}`);
  await undo(p); await undoAll(p); m = await who(p, 'Maelis');
  ok('AT-T3', 'Undo brings back Action, Reaction, Shield and slot', !m.reaction && !m.shield && m.slots[1] === 4 && !(await who(p, 'Goblin 1')).action, 'all back', m);
  await dice(p, 10); await attack(p, 'Goblin 1', 'Maelis', 'scimitar'); await press(p, 'yes'); await nextTurn(p); m = await who(p, 'Maelis');
  ok('AT-T4', 'Reaction and Shield end when her turn starts; the goblin\'s Action stays used until its own', !m.reaction && !m.shield && (await who(p, 'Goblin 1')).action, 'fresh', m);
  await attack(p, 'Isaura', 'Goblin 1'); c = await card(p); await press(p, 'close');
  ok('AT-T5', 'Not their turn: said, and only the DM can allow it', /It isn’t Isaura’s turn/.test(c) && /Allow It Anyway/.test(c), 'said', c);
  await tap(p, 'Goblin 1'); await p.click('[data-atk-start]'); await press(p, 'give:action'); await press(p, 'close');
  ok('AT-T6', 'The DM can give an Action back by hand', !(await who(p, 'Goblin 1')).action, 'back', '');

  // Not asked again; the times
  await fresh(p, { Isaura: [10.5, 3.5] }); await p.evaluate(() => { const T = window.__T; T.Attack.of(T.State.tokens.find(t => t.name === 'Isaura')).slots[1] = 0; });
  await dice(p, 15, 5); await attack(p, 'Isaura', 'Ogre', 'longsword'); await p.check('#atk-tick'); await press(p, 'allow');
  await dice(p, 15, 5); await attack(p, 'Isaura', 'Ogre', 'longsword');
  ok('AT-S23', '"Don\'t ask me again for this monster": the next hit counts at once', !await card(p) && (await who(p, 'Ogre')).hp === 59 - 16, '43', await who(p, 'Ogre'));
  await p.click('#btn-more'); await wait(p); const times = await p.innerText('#atk-times'); await p.click('#btn-close-more');
  ok('AT-S24', 'Attack Times in More Tools: with and without a question', /Attack Times/.test(times) && /Without a question: \d+ attacks, [\d.]+ seconds/.test(times) && /With a question: \d+ attacks/.test(times), 'two averages', times);

  // Walls, the queue, someone deleted in the middle
  await fresh(p, { Isaura: [3.5, 1.5] }); await attack(p, 'Isaura', 'Goblin 2'); c = await card(p); await press(p, 'close');
  ok('AT-S25', 'A wall between them: can\'t see', /Isaura can’t see Goblin 2/.test(c), 'said', c);
  await fresh(p); await dice(p, 15, 1);
  await attack(p, 'Isaura', 'Goblin 1', 'longsword');
  await p.evaluate(() => { const T = window.__T, id = (n) => T.State.tokens.find(t => t.name === n).id; T.Attack.go({ att: id('Goblin 2'), tgt: id('Maelis'), atk: 'shortbow', mode: '', force: false }); });
  c = await card(p); await dice(p, 2); await press(p, 'stop');
  ok('AT-S26', 'A second attack waits for the first and then goes on', /One more attack waits/.test(c) && /Goblin 2 misses Maelis/.test(await chat(p)), 'one after the other', `${c} | ${await chat(p)}`);
  await dice(p, 15); await attack(p, 'Isaura', 'Goblin 1', 'longsword');
  await p.evaluate(() => { const T = window.__T; T.TokenManager.deleteToken(T.State.tokens.find(t => t.name === 'Goblin 1').id); }); await wait(p, 1300);
  ok('AT-S27', 'The target is deleted in the middle: the attack ends by itself', !await card(p) && await p.evaluate(() => !window.__T.Attack.cur), 'nothing left waiting', await card(p));
  ok('AT-S28', 'No errors on the page', !p.__errs.length, 'none', p.__errs);
  await p.context().close();
}
const undoAll = async (p) => { await p.keyboard.press('Control+z'); await wait(p, 350); };

const CODE = 'ATTK-4821-K7QM';
const host = async (dm) => { await dm.evaluate(c => window.__T.OnlineRoom.hostRoom(c), CODE); await dm.waitForFunction(() => window.__T.OnlineRoom.status === 'hosting'); };
const linked = (p) => p.waitForFunction(() => window.__T.Attack.remote.heroes.length > 0, null, { timeout: 45000 });
async function join(b, dm, hero, opts = DESK) {
  const cx = await L.newContext(b, { nameWindow: true, plainStart: true, ...opts });
  const p = await L.open(cx, '#room=' + CODE, hero); p.__touch = Boolean(opts.hasTouch);
  await p.waitForSelector('#rp-name-modal.visible', { timeout: 20000 });
  await p.fill('#rp-name-input', hero); await p.click('#rp-join');
  await dm.waitForFunction(() => document.getElementById('prompt-modal').classList.contains('visible'), null, { timeout: 10000 }).catch(async (e) => { throw new Error('no question on the DM page: ' + JSON.stringify([await p.evaluate(() => [document.getElementById('rp-name-msg')?.textContent, document.getElementById('rp-name-modal').className, document.getElementById('rp-name-input').value, window.__T.OnlineRoom.status, window.__T.RoomPlayers.me]), await dm.evaluate(() => [document.getElementById('prompt-modal').className, window.__T.RoomPlayers._asking, window.__T.OnlineRoom.connections.length, window.__T.State.viewMode])])); });
  await dm.click('#btn-prompt-confirm').catch(() => dm.evaluate(() => document.querySelector('#prompt-modal .btn-primary').click()));
  await linked(p); await wait(p, 600);
  return p;
}
async function room(b) {
  const dm = await start(b, DESK); await fresh(dm); await host(dm);
  const pi = await join(b, dm, 'Isaura', PHONE), pm = await join(b, dm, 'Maelis');
  await tap(pi, 'Goblin 1'); let c = await card(pi);
  ok('AT-R1', 'A Player taps a monster and gets their own hero\'s attacks', /Attack Goblin 1/.test(c) && /Longsword 1d8 \+ 3 slashing · \+5 to hit/.test(c), 'the card', c);
  await dice(dm, 15, 6, 4, 5); await press(pi, 'go:longsword'); const asked = await until(pi, /Use Divine Smite/); const cd = await card(dm);
  ok('AT-R2', 'Their page gets the Smite question; the DM sees who is waited for', asked && /Waiting for Isaura’s Player/.test(cd) && /Answer for Them/.test(cd), 'asked, waiting', cd);
  await press(pi, 'smite:1'); await until(dm, /Allow 18/); c = await card(pi);
  ok('AT-R3', 'Meanwhile the Player reads only "Waiting for the DM"', c.replace(/^\S+ (?=Waiting)/, '') === 'Waiting for the DM', 'only that', c);
  await press(dm, 'allow'); await until(pi, /18 Damage/); c = await card(pi);
  ok('AT-R4', 'Then how it went', /A Hit: 18 Damage/.test(c) && /15 \+ 5 = 20/.test(c), 'the result', c);
  await press(pi, 'done');

  await fresh(dm, { Maelis: [6.5, 4.5], Isaura: [2.5, 2.5] }); await wait(pm, 600);
  await dice(dm, 10, 5); await attack(dm, 'Goblin 1', 'Maelis', 'scimitar'); await until(pm, /Use Shield/); c = await card(pm); const other = await card(pi);
  await press(pm, 'no'); await until(pm, /You Take 7 Damage/); const c2 = await card(pm);
  ok('AT-R5', 'A monster attacks: only the hero\'s own Player is asked about Shield, then about the damage', /turns this hit into a miss/.test(c) && !other && /Hit points 17 → 10 of 17/.test(c2) && /Take the Damage/.test(c2), 'two questions', `${c} | ${other} | ${c2}`);
  await press(pm, 'ask'); await until(dm, /Allow 7 Damage/); const w = await card(pm);
  await press(dm, 'change'); await dm.fill('#atk-amt', '3'); await press(dm, 'use'); await wait(pm, 500);
  ok('AT-R6', 'Ask the DM: the DM changes it, the Player waits', /Waiting for the DM/.test(w) && (await who(dm, 'Maelis')).hp === 14, '17 → 14', w);
  // A save by a hero's Player
  await fresh(dm, { Maelis: [6.5, 4.5], Isaura: [7.5, 4.5], 'Goblin 1': [12.5, 6.5] }); await dice(dm, 5, 9); await attack(dm, 'Maelis', 'Isaura', 'poison-spray');
  await until(pi, /Roll a Constitution Save/); await press(pi, 'roll'); await until(pi, /You Take 9 Damage/); await press(pi, 'take'); await wait(dm, 500);
  ok('AT-R7', 'A hero\'s Player rolls the save, then takes the damage', (await who(dm, 'Isaura')).hp === 19, '19', await who(dm, 'Isaura'));

  // Forged and foreign messages
  await fresh(dm); await wait(pi, 400);
  const send = (p, a) => p.evaluate(a => { const T = window.__T, id = (n) => T.State.tokens.find(t => t.name === n)?.id || n; if (a.att) a.att = id(a.att); if (a.tgt) a.tgt = id(a.tgt); T.SyncManager.sendPlayerAction(a); }, a);
  await dice(dm, 15); await send(pm, { kind: 'atk-go', att: 'Isaura', tgt: 'Goblin 1', atk: 'longsword', mode: '' }); await wait(dm, 500);
  const f1 = await dm.evaluate(() => Boolean(window.__T.Attack.cur)); await send(pi, { kind: 'atk-go', att: 'Isaura', tgt: 'Ogre', atk: 'longsword', mode: '', force: true }); await wait(dm, 500);
  const f2 = await dm.evaluate(() => Boolean(window.__T.Attack.cur)); await send(pi, { kind: 'atk-go', att: 'Isaura', tgt: 'Goblin 1', atk: 'longsword', mode: '' }); await until(pi, /Smite/);
  const id = await dm.evaluate(() => window.__T.Attack.cur.id);
  await send(pm, { kind: 'atk-answer', id, step: 'smite', a: 'smite:1' }); await send(pi, { kind: 'atk-answer', id, step: 'dm', a: 'change:999' }); await send(pi, { kind: 'atk-answer', id, step: 'smite', a: 'smite:3' }); await wait(dm, 500);
  const f3 = await dm.evaluate(() => window.__T.Attack.cur.step);
  ok('AT-R8', 'By hand: someone else\'s hero, out of range, someone else\'s answer, the DM\'s answer, a slot she doesn\'t have: all refused', !f1 && !f2 && f3 === 'smite', 'no attack, still smite', [f1, f2, f3]);

  // The Player reloads, then leaves, in the middle of a question
  await pi.reload(); await linked(pi); const back = await until(pi, /Use Divine Smite/, 20000);
  ok('AT-L1', 'A reload in the middle: the question is back', back, 'asked again', await card(pi));
  await pi.context().close(); await until(dm, /Use Divine Smite/, 25000).then(async (gone) => {
    if (!gone) { await press(dm, 'instead'); }
    await dice(dm, 1); await press(dm, 'smite:0'); await press(dm, 'allow');
    ok('AT-L2', 'The Player leaves in the middle: the DM answers and it goes on', (await who(dm, 'Goblin 1')).hp === 3, '7 → 3', `${gone ? 'by itself' : 'Answer for Them'} ${await chat(dm)}`);
  });
  // Someone unseen attacks
  await fresh(dm, { Maelis: [2.5, 4.5], Isaura: [2.5, 2.5] }); await dm.evaluate(() => { const T = window.__T; T.State.tokens.find(t => t.name === 'Ogre').hidden = true; T.SyncManager.broadcastNow({}); });
  await dm.evaluate(() => { const T = window.__T, id = (n) => T.State.tokens.find(t => t.name === n).id; window.__dice = [15, 3, 3]; T.Attack.go({ att: id('Ogre'), tgt: id('Maelis'), atk: 'javelin', mode: 'adv', force: true }); });
  await wait(pm, 600); c = await card(pm); if (c) { await press(pm, 'take').catch(() => {}); } await wait(pm, 500);
  const hid = await pm.evaluate(() => window.__rx.some(r => /"atk-state"|"chat-entry"/.test(JSON.stringify(r.data)) && /Ogre/.test(JSON.stringify(r.data))));
  ok('AT-R9', 'A hidden monster attacks: its name is nowhere in what the Player gets', !hid && !/Ogre/.test(c), 'someone unseen', c);

  // Everything the DM's page sent to a Player in all of this
  const sent = await pm.evaluate(() => { let whole = ''; const texts = []; for (const r of window.__rx) { const d = r.data; if (d && d.__chunk !== undefined) { whole += JSON.stringify(d); continue; } texts.push(typeof d === 'string' ? d : JSON.stringify(d)); } return texts.join('\n') + whole; });
  const cards = await pm.evaluate(() => { const out = []; const dig = (x) => { if (!x || typeof x !== 'object') return; if (x.type === 'atk-state') out.push(x.state); for (const v of Object.values(x)) typeof v === 'string' && v.startsWith('{') ? (() => { try { dig(JSON.parse(v)); } catch (_) {} })() : dig(v); }; for (const r of window.__rx) dig(r.data); return out; });
  const own = new Set(['id', 'act', 'reaction', 'shield', 'slots', 'attacks', 'name', 'hit', 'save', 'dc', 'reach', 'range', 'dmg']), bad = [];
  for (const s of cards) for (const h of s.heroes) { for (const k of Object.keys(h)) if (!own.has(k)) bad.push(k); for (const a of h.attacks) for (const k of Object.keys(a)) if (!own.has(k)) bad.push(k); }
  const text = cards.map(s => JSON.stringify(s.card)).join('\n');
  const leaks = [/against Armor Class/, /of 7\b/, /of 13\b/, /of 59\b/, /immune|resistant|vulnerable/, /Don’t ask me/, /Allow \d/, /"ac"|"saves"|"vulnerable"|"auto"/].filter(r => r.test(text));
  const raw = [/\\*"ac\\*":\s*\d/, /\\*"saves\\*":/, /\\*"maxHp\\*":(7|13|59)\b/, /against Armor Class/].filter(r => r.test(sent));
  ok('AT-R10', 'No monster\'s Armor Class, hit points, saves or resistances in any message to a Player', cards.length > 8 && /\\*"maxHp\\*":100\b/.test(sent) && !bad.length && !leaks.length && !raw.length, 'none, in more than 8 states', { states: cards.length, bad, leaks: leaks.map(String), raw: raw.map(String) });
  ok('AT-R11', 'No errors on either page', !dm.__errs.length && !pm.__errs.length, 'none', [...dm.__errs, ...pm.__errs]);
  await dm.context().close(); await pm.context().close();
}

// Alone in one window to the end of a fight, by the app's own buttons: whoever's turn it is attacks the nearest one they can
async function solo(b, opts, name) {
  const p = await start(b, opts);
  await put(p, { Isaura: [8.5, 3.5], Maelis: [8.5, 4.5], 'Goblin 1': [9.5, 3.5], 'Goblin 2': [9.5, 2.5], Skeleton: [9.5, 4.5], Ogre: [11, 4] });
  await fight(p, ['Isaura', 'Goblin 1', 'Maelis', 'Goblin 2', 'Skeleton', 'Ogre']); await wait(p);
  // Chance, but the same every time
  await p.evaluate(() => { let s = 7; window.__T.Attack.die = (n) => { s = (s * 48271) % 2147483647; return 1 + (s % n); }; });
  const over = [], stuck = []; let n = 0, done = '';
  for (; n < 90 && !done; n++) {
    const now = await p.evaluate(() => { const T = window.__T, A = T.Attack, me = A.tok(T.InitiativeTracker.entries[T.InitiativeTracker.activeIndex].tokenId), foes = T.State.tokens.filter(t => t.type !== me.type && t.hp > 0); if (!foes.length || !T.State.tokens.some(t => t.type === me.type && t.hp > 0)) return { end: true };
      const best = foes.sort((a, b) => A.feet(me, a) - A.feet(me, b))[0], atk = me.hp > 0 && A.stat(me).attacks.find(a => { const c = A.check(me, best, a, A.actState(me)); return !c.no && !c.ask; }); return { me: me.name, foe: best.name, atk: atk && atk.id }; });
    if (now.end) { done = 'over'; break; }
    if (now.atk) {
      await attack(p, now.me, now.foe, now.atk);
      for (let i = 0; i < 6; i++) {
        const q = await p.evaluate(() => { const e = document.getElementById('atk-card'); if (e.hidden) return null; const b = [...e.querySelectorAll('.atk-btns [data-atk]')][0], r = e.getBoundingClientRect(), T = window.__T, c = T.Attack.cur, v = document.getElementById('viewport').getBoundingClientRect();
          const hit = c && [c.att, c.tgt].some(id => { const t = T.Attack.tok(id), s = T.Coords.worldToScreen(t.x, t.y), h = t.size * T.State.grid.cellSize * T.State.camera.zoom / 2, x = v.left + s.x, y = v.top + s.y; return x + h > r.left && x - h < r.right && y + h > r.top && y - h < r.bottom; });
          const small = [...e.querySelectorAll('button')].filter(b => b.getBoundingClientRect().height < 43.5).map(b => b.textContent); return { a: b && b.dataset.atk, hit, small, out: r.right > innerWidth + 1 || r.left < 0 || r.bottom > innerHeight }; });
        if (!q) break;
        if (q.hit || q.small.length || q.out) over.push({ ...now, ...q });
        await press(p, q.a);
      }
      if (await card(p)) stuck.push(await card(p));
    }
    await nextTurn(p);
  }
  const end = await p.evaluate(() => window.__T.State.tokens.map(t => `${t.name} ${t.hp}`).join(', '));
  ok(`AT-F-${name}`, `One person, one window: the whole fight to its end at ${name}`, done === 'over' && !stuck.length, 'over', `${n} turns: ${end} ${stuck}`);
  ok(`AT-F2-${name}`, 'The card never covers either of them, stays on the screen, and its buttons are 44 px', !over.length, 'never', over.slice(0, 3));
  ok(`AT-F3-${name}`, 'No errors', !p.__errs.length, 'none', p.__errs);
  if (name === '390') {
    // The DM's own page reloads in the middle: nothing half done, slots remembered
    const s = await p.evaluate(() => { const T = window.__T; for (const t of T.State.tokens) t.hp = t.maxHp; T.State.hasUnsavedChanges = true; const A = T.Attack, id = (n) => T.State.tokens.find(t => t.name === n).id; A.of(A.tok(id('Isaura'))).slots[1] = 1; A.save(); window.__dice = []; A.die = () => 15; A.go({ att: id('Isaura'), tgt: id('Goblin 1'), atk: 'longsword', mode: '', force: true }); return A.cur && A.cur.step; });
    await p.evaluate(() => window.__T.AutosaveManager.saveNow ? window.__T.AutosaveManager.saveNow() : null); await wait(p, 11000);
    await p.reload(); await p.waitForFunction(() => window.__T); await p.waitForFunction(() => document.getElementById('prompt-modal').classList.contains('visible'), null, { timeout: 8000 }).catch(() => {});
    await p.click('#btn-prompt-confirm').catch(() => {}); await wait(p, 1800);
    const i = await who(p, 'Isaura').catch(e => ({ err: e.message })), g = await who(p, 'Goblin 1').catch(() => ({}));
    ok('AT-L3', 'The DM\'s page reloads in the middle: nothing half done, the slots remembered', s === 'smite' && i.slots && i.slots[1] === 1 && g.hp === 7 && !await card(p), 'slot 1, goblin 7', { s, i, g });
  }
  await p.context().close();
}

async function apart(b) {
  const cx = await L.newContext(b, { plainStart: true, keepBook: true, ...DESK });
  await cx.addInitScript(() => { window.__names = []; const B = window.BroadcastChannel; window.BroadcastChannel = function (n) { window.__names.push('bc:' + n); return new B(n); }; const o = indexedDB.open.bind(indexedDB); indexedDB.open = (n, v) => { window.__names.push('db:' + n); return o(n, v); }; });
  await cx.addInitScript(() => { if (!window.localStorage.getItem('arcanetable_attack_marker')) window.localStorage.setItem('arcanetable_attack_marker', 'x'); window.__before = Object.keys(window.localStorage); });
  const p = await L.open(cx, '', 'DM'); const words = await p.innerText('#first-visit');
  await p.click('#fv-learn'); await wait(p, 500); await rig(p); await fresh(p);
  await dice(p, 1); await attack(p, 'Isaura', 'Goblin 1', 'longsword'); await p.evaluate(() => window.__T.OnlineRoom.hostRoom('APART-4821-K7QM')); await wait(p, 11000);   // not CODE: the sections share one fake network
  const r = await p.evaluate(() => ({ keys: Object.keys(window.localStorage).filter(k => !window.__before.includes(k)), names: window.__names, title: document.title, cf: window.__T.CharForge.enabled, peer: window.__T.OnlineRoom.PEER_PREFIX, pill: document.querySelector('.atk-pill').textContent }));
  ok('AT-I1', 'Own names for everything kept or sent in the browser', r.keys.length > 2 && r.keys.every(k => k.startsWith('attacktest_')) && r.names.length > 1 && r.names.every(n => /^(bc|db):attacktest_/.test(n)), 'all attacktest_', { keys: r.keys, names: [...new Set(r.names)] });
  ok('AT-I2', 'Own rooms, no Herobinder, no request out', r.peer === 'dungeonbinder-attack-test-' && r.cf === false && !p.__net.some(x => /supabase|:876[67]/.test(x)), 'apart', { peer: r.peer, cf: r.cf, net: p.__net });
  ok('AT-I3', 'Title, pill and start screen; no tutorial', r.title === 'Dungeonbinder Attack Test' && r.pill === 'Test Version' && /Play the Test Fight/.test(words) && !/Tutorial|Learn by Playing/.test(words), 'as asked', { t: r.title, words: words.slice(0, 300) });
  await cx.close();
}

(async () => {
  L.setPass('attack');
  const b = await L.chromium.launch();
  const all = { S: () => rules(b), R: () => room(b), D: () => solo(b, DESK, '1280'), P: () => solo(b, PHONE, '390'), I: () => apart(b) };
  await Promise.all(Object.entries(all).filter(([k]) => !only || only.includes(k)).map(([k, fn]) => fn().catch(e => { crash.push(k); ok(`AT-${k}-crash`, 'Section ran to its end', false, 'no crash', e.message.slice(0, 400)); })));
  L.save('attack'); await b.close();
})();
