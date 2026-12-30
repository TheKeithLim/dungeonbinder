// The attack test (Attack in index.html): the rules step by step, a Player in a real room and what they are sent,
// a whole fight alone in one window at 1280 and 390, leaving and reloading in the middle, Undo, and that this copy
// keeps to itself. Dice come from window.__dice. ATK_ONLY=SRDPQNIXYWZ (rules, room, the fight at 1280, 390 and 844x390, the button and the first line, isolation, all 54 monsters, typed numbers at 1280 and 390, typed numbers in a room) runs only those sections.
const L = require('./lib.js');
const pickOnly = process.env.ATK_ONLY || '';
const wait = (p, ms = 250) => p.waitForTimeout(ms);
const DESK = { viewport: { width: 1280, height: 800 } }, PHONE = { viewport: { width: 390, height: 640 }, hasTouch: true, isMobile: true }, LAND = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
const ok = (id, kase, good, want, got) => L.check(id, 'Attack', kase, Boolean(good), want, typeof got === 'string' ? got : JSON.stringify(got));
const crash = [];

// The dice: what is queued, then 10s. Every roll is kept, so a test sees how many were rolled.
const rig = (p) => p.evaluate(() => { window.__dice = []; window.__rolled = []; window.__T.Attack.die = (n) => { const v = window.__dice.length ? window.__dice.shift() : Math.min(n, 10); window.__rolled.push([n, v]); return v; }; });
const dice = (p, ...n) => p.evaluate(n => { window.__dice = n; window.__rolled = []; }, n);
const rolled = (p) => p.evaluate(() => window.__rolled.map(r => 'd' + r[0]).join(' '));
const card = (p) => p.evaluate(() => { const e = document.getElementById('atk-card'); return !e || e.hidden ? '' : e.innerText.replace(/\s+/g, ' ').trim(); });
const press = async (p, a) => { await p.click(`#atk-card [data-atk="${a}"]`, { timeout: 8000 }); await wait(p); };
const until = (p, re, ms = 12000) => p.waitForFunction(s => { const e = document.getElementById('atk-card'); return e && !e.hidden && new RegExp(s).test(e.innerText.replace(/\s+/g, ' ')); }, re.source, { timeout: ms }).then(() => true, () => false);
// What everyone is told: the line on the map
const told = (p) => p.evaluate(() => { const e = document.getElementById('atk-told'); return e.hidden ? '' : e.innerText.replace(/\s+/g, ' ').trim(); });
const heard = (p, re, ms = 8000) => p.waitForFunction(s => { const e = document.getElementById('atk-told'); return !e.hidden && new RegExp(s).test(e.innerText.replace(/\s+/g, ' ')); }, re.source, { timeout: ms }).then(() => true, () => false);
const who = (p, n) => p.evaluate(n => { const t = window.__T.State.tokens.find(t => t.name === n), r = window.__T.Attack.res[t.id] || {}; return { hp: t.hp, max: t.maxHp, slots: { ...r.slots }, action: Boolean(r.action), reaction: Boolean(r.reaction), shield: Boolean(r.shield) }; }, n);
const spot = (p, n) => p.evaluate(n => { const T = window.__T, t = T.State.tokens.find(t => t.name === n), s = T.Coords.worldToScreen(t.x, t.y), r = document.getElementById('viewport').getBoundingClientRect(); return [r.left + s.x, r.top + s.y]; }, n);
const tap = async (p, n) => { const [x, y] = await spot(p, n); if (p.__touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); await wait(p, p.__touch ? 550 : 300); };
// Setup only: where people stand, in squares
const put = async (p, at) => { await p.evaluate(at => { const T = window.__T, c = T.State.grid.cellSize; for (const [n, [x, y, hp]] of Object.entries(at)) { const t = T.State.tokens.find(t => t.name === n); t.x = x * c; t.y = y * c; if (hp !== undefined) t.hp = hp; } T.FogEngine.markDirty(); T.SelectionManager.clear(); T.UI.renderInspector(); T.Viewport.fitToMap(); T.SyncManager.broadcastNow({ includeFog: true }); }, at); await wait(p, 400); };
const START = { Isaura: [6.5, 3.5, 28], Maelis: [2.5, 4.5, 17], 'Goblin 1': [7.5, 3.5, 7], 'Goblin 2': [9.5, 2.5, 7], Skeleton: [9.5, 5.5, 13], Ogre: [12, 4, 59] };
const fresh = async (p, at = {}) => { await p.evaluate(() => { const A = window.__T.Attack; A.cur = null; A.queue = []; A.pick = null; A._tales = []; A.hideTold(); A.turn = ''; for (const t of window.__T.State.tokens) { delete A.res[t.id]; A.of(t); } window.__T.InitiativeTracker.clear({ silent: true }); window.__T.UndoManager.stack = []; A.push(); }); await put(p, { ...START, ...at }); };
// The DM attacks: tap them, Attack, tap the target, choose
const attack = async (p, a, t, how, mode) => {
  // Whoever's turn it is, is picked already
  if (!await p.evaluate(a => { const b = document.getElementById('atk-near'); return !b.hidden && b.dataset.atkStart === window.__T.State.tokens.find(t => t.name === a).id; }, a)) {
    // On a low screen the turn strip can lie over them: then their picture in the strip picks them
    const [x, y] = await spot(p, a);
    const strip = await p.evaluate(([x, y, a]) => { const t = window.__T.State.tokens.find(t => t.name === a), q = `#fight-strip [data-fight-tok="${t.id}"]`; return document.elementFromPoint(x, y)?.closest('.leather') && document.querySelector(q) ? q : ''; }, [x, y, a]);
    if (strip) { await p.click(strip); await wait(p, 400); } else await tap(p, a);
  }
  await p.click('#atk-near', { timeout: 8000 }).catch(async (e) => { await L.shot(p, 'attack-stuck'); throw new Error(`${a} > ${t}: ${JSON.stringify(await p.evaluate(() => { const T = window.__T; return [T.SelectionManager.count('tokens'), T.TokenManager.getSelected()?.name, T.State.activeLayer, T.State.activeTool, document.getElementById('atk-near').hidden, document.getElementById('atk-card').innerText.slice(0, 80), T.UI.pageOpen()]; }))} ${e.message.slice(-300)}`); }); await wait(p, 350); await tap(p, t);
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
  ok('AT-S2', 'Disadvantage takes the lower of two d20; 9 + 5 = 14 misses Armor Class 15', await rolled(p) === 'd20 d20' && /^Isaura attacks Goblin 2 with a Javelin\. 9 \+ 5 = 14 with disadvantage\. Miss!$/.test(await chat(p)) && !await card(p), 'two d20, a miss', `${await rolled(p)} | ${await chat(p)}`);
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
  ok('AT-S7', 'Nothing is used before the end; then one slot, and all of it in one chat line', mid.slots[1] === 3 && post.slots[1] === 2 && (await who(p, 'Goblin 1')).hp === 0 && /Isaura attacks Goblin 1 with a Longsword\. 15 \+ 5 = 20\. Hit! Longsword: 1d8 \+ 3 = 9 slashing \(6 \+ 3\)\. Divine Smite: 2d8 = 9 radiant \(4 \+ 5\)\. Goblin 1 takes 18 damage\. Goblin 1 goes down\./.test(await chat(p)), 'slot 3 → 2', await chat(p));
  await undo(p);
  ok('AT-S8', 'One Undo brings back hit points and slot', (await who(p, 'Goblin 1')).hp === 7 && (await who(p, 'Isaura')).slots[1] === 3 && /^Taken back/.test(await chat(p)), '7 and 3', await chat(p));
  await dice(p, 20, 1, 1, 1, 1, 1, 1); await attack(p, 'Isaura', 'Goblin 1', 'longsword'); c = await card(p); await press(p, 'smite:1'); const crit = await card(p); await press(p, 'nohit');
  ok('AT-S9', 'A 20 doubles every damage die, Smite\'s too', /4d8 radiant/.test(c) && /2d8 \+ 3 slashing 5 4d8 radiant 4 Damage 9/.test(crit) && /critical/.test(crit), '2d8 and 4d8', crit);
  ok('AT-S10', 'Cancel the Hit: a miss, no damage, the Smite slot kept', (await who(p, 'Goblin 1')).hp === 7 && (await who(p, 'Isaura')).slots[1] === 3 && /with a Longsword\. Miss!$/.test(await chat(p)), '7, 3, no roll that would show it', await chat(p));
  await p.evaluate(() => { const T = window.__T; T.Attack.of(T.State.tokens.find(t => t.name === 'Isaura')).slots[1] = 0; });
  await dice(p, 15, 1); await attack(p, 'Isaura', 'Goblin 1', 'longsword'); c = await card(p); await press(p, 'stop');
  ok('AT-S11', 'No slot, no question', /Isaura Hits Goblin 1/.test(c), 'straight to the DM', c);
  await dice(p, 1); await attack(p, 'Isaura', 'Ogre', null); await press(p, 'close');
  await fresh(p, { Isaura: [10.5, 3.5] }); await dice(p, 1); await attack(p, 'Isaura', 'Ogre', 'longsword');
  ok('AT-S12', 'A 1 misses whatever the total', /Ogre with a Longsword\. 1 \+ 5 = 6\. Miss!/.test(await chat(p)), 'a miss', await chat(p));

  await fresh(p, { Isaura: [8.5, 5.5] }); await dice(p, 15, 2, 1, 1, 1); await attack(p, 'Isaura', 'Skeleton', 'longsword'); await press(p, 'smite:1'); c = await card(p); await press(p, 'stop');
  ok('AT-S13', 'One more Smite die against undead', /3d8 radiant 3/.test(c), '3d8', c);
  ok('AT-S14', 'Stop This Attack changes nothing', (await who(p, 'Skeleton')).hp === 13 && (await who(p, 'Isaura')).slots[1] === 3, 'as before', await who(p, 'Isaura'));
  await fresh(p, { Maelis: [8.5, 5.5], Isaura: [2.5, 2.5] }); await dice(p, 5, 9); await attack(p, 'Maelis', 'Skeleton', 'poison-spray'); c = await card(p); await press(p, 'allow');
  ok('AT-S15', 'Poison Spray: the monster\'s save is rolled (5 + 2 = 7 against 13); the skeleton is immune to poison', /Save: 5 \+ 2 = 7 against 13/.test(c) && /immune/.test(c) && /Damage 0/.test(c) && (await who(p, 'Skeleton')).hp === 13, 'immune', c);
  await fresh(p, { Ogre: [11, 5] });
  const vul = await p.evaluate(() => { const A = window.__T.Attack, T = window.__T, id = (n) => T.State.tokens.find(t => t.name === n).id; window.__dice = [15, 4, 5]; A.go({ att: id('Ogre'), tgt: id('Skeleton'), atk: 'greatclub', mode: '', force: true }); const r = A.cur ? [A.cur.parts[0].raw, A.cur.damage] : A.check(A.tok(id('Ogre')), A.tok(id('Skeleton')), A.stat(A.tok(id('Ogre'))).attacks[0], ''); if (A.cur) A.stop(); return r; });
  ok('AT-S16', 'Bludgeoning is doubled on the skeleton (set up by code: the ogre beside it)', JSON.stringify(vul) === '[13,26]', '13 → 26', vul);
  await fresh(p, { Maelis: [8.5, 3.5], Isaura: [2.5, 2.5] }); await dice(p, 13); await attack(p, 'Maelis', 'Goblin 1', 'poison-spray');
  ok('AT-S17', 'A save that works: nothing happens, nobody is asked', /Maelis casts Poison Spray on Goblin 1\. 13 \+ 0 = 13\. Goblin 1 saves! No damage\./.test(await chat(p)) && !await card(p), 'saved', await chat(p));

  // A monster attacks a hero nobody else plays: the DM gets their questions
  await fresh(p, { Maelis: [6.5, 4.5], Isaura: [2.5, 2.5] }); await dice(p, 10, 5);
  await attack(p, 'Goblin 1', 'Maelis', 'scimitar'); c = await card(p); await press(p, 'yes'); let m = await who(p, 'Maelis');
  ok('AT-S18', 'Shield is asked when 5 more Armor Class turns 14 against 12 into a miss; it costs one slot', /Use Shield\?/.test(c) && /You answer for Maelis/.test(c) && m.hp === 17 && m.slots[1] === 3 && /Goblin 1 attacks Maelis with a Scimitar\. 10 \+ 4 = 14\. Shield! The attack misses\./.test(await chat(p)), 'a miss, 4 → 3', `${c} | ${await chat(p)}`);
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
  ok('AT-T2', 'A used Action is shown and not offered; the DM can allow it; 16 now misses Armor Class 17', /Action used until the next turn/.test(c) && dis && /Scimitar\. 12 \+ 4 = 16\. Miss!/.test(c3), 'disabled, then a miss', `${c} | ${c3}`);
  await undoAll(p); m = await who(p, 'Maelis');   // the second one used nothing up, so there is one step
  ok('AT-T3', 'Undo brings back Action, Reaction, Shield and slot', !m.reaction && !m.shield && m.slots[1] === 4 && !(await who(p, 'Goblin 1')).action, 'all back', m);
  await dice(p, 10); await attack(p, 'Goblin 1', 'Maelis', 'scimitar'); await press(p, 'yes'); await nextTurn(p); m = await who(p, 'Maelis');
  ok('AT-T4', 'Reaction and Shield end when her turn starts; the goblin\'s Action stays used until its own', !m.reaction && !m.shield && (await who(p, 'Goblin 1')).action, 'fresh', m);
  await attack(p, 'Isaura', 'Goblin 1'); c = await card(p); await press(p, 'close');
  ok('AT-T5', 'Not their turn: said, and only the DM can allow it', /It isn’t Isaura’s turn/.test(c) && /Allow It Anyway/.test(c), 'said', c);
  await tap(p, 'Goblin 1'); await p.click('.atk-start'); await press(p, 'give:action'); await press(p, 'close');
  ok('AT-T6', 'The DM can give an Action back by hand', !(await who(p, 'Goblin 1')).action, 'back', '');

  // Not asked again; the times
  await fresh(p, { Isaura: [10.5, 3.5] }); await p.evaluate(() => { const T = window.__T; T.Attack.of(T.State.tokens.find(t => t.name === 'Isaura')).slots[1] = 0; });
  await dice(p, 15, 5); await attack(p, 'Isaura', 'Ogre', 'longsword'); await p.check('#atk-tick'); await press(p, 'allow');
  await dice(p, 15, 5); await attack(p, 'Isaura', 'Ogre', 'longsword');
  ok('AT-S23', '"Don\'t ask me again for this monster": the next hit counts at once', !await card(p) && (await who(p, 'Ogre')).hp === 59 - 16, '43', await who(p, 'Ogre'));
  await p.click('#btn-more'); await wait(p); const times = await p.innerText('#atk-times'); await p.click('#btn-close-more');
  ok('AT-S24', 'Attack Times in More Tools: with and without a question', /Attack Times/.test(times) && /Without a question: \d+ attacks, [\d.]+ seconds/.test(times) && /With a question: \d+ attacks/.test(times), 'two averages', times);

  await fresh(p, { Isaura: [8.5, 5.5] }); const vulTold = await p.evaluate(() => { const A = window.__T.Attack, id = (n) => window.__T.State.tokens.find(t => t.name === n).id, c = { atk: { ...A.MONSTERS.Ogre.attacks[0], weapon: true }, d: { nat: 15 }, total: 21, damage: 26, parts: [{ dice: '2d8 + 4', type: 'bludgeoning', rolls: [4, 5], bonus: 4, raw: 13, note: 'vulnerable, double', final: 26 }] }; return A.storyText(A.story('hit', c, A.tok(id('Ogre')), A.tok(id('Skeleton')), false)); });
  ok('AT-S29', 'It hurts more than usual, with the final number', vulTold === 'Ogre attacks Skeleton with a Greatclub. Hit! 2d8 + 4 = 13 bludgeoning (4 + 5 + 4). It hurts Skeleton more than usual: 26. Skeleton takes 26 damage.', 'the words', vulTold);
  await p.emulateMedia({ reducedMotion: 'reduce' }); const still = await p.evaluate(() => { const T = window.__T, A = T.Attack; A.mark({ kind: 'hit', mark: '−8', tgt: T.State.tokens.find(t => t.name === 'Goblin 1').id }); const m = document.getElementById('atk-mark'), b = m.querySelector('b'), k = getComputedStyle(b); return [k.animationName, k.opacity, getComputedStyle(m.querySelector('i')).animationName]; }); await p.emulateMedia({ reducedMotion: null });
  ok('AT-S30', 'With reduced motion the number is just shown', still.join() === 'none,1,none', 'no movement', still);

  // Walls, the queue, someone deleted in the middle
  await fresh(p, { Isaura: [3.5, 1.5] }); await attack(p, 'Isaura', 'Goblin 2'); c = await card(p); await press(p, 'close');
  ok('AT-S25', 'A wall between them: can\'t see', /Isaura can’t see Goblin 2/.test(c), 'said', c);
  await fresh(p); await dice(p, 15, 1);
  await attack(p, 'Isaura', 'Goblin 1', 'longsword');
  await p.evaluate(() => { const T = window.__T, id = (n) => T.State.tokens.find(t => t.name === n).id; T.Attack.go({ att: id('Goblin 2'), tgt: id('Maelis'), atk: 'shortbow', mode: '', force: false }); });
  c = await card(p); await dice(p, 2); await press(p, 'stop');
  ok('AT-S26', 'A second attack waits for the first and then goes on', /One more attack waits/.test(c) && /Goblin 2 attacks Maelis with a Shortbow.*Miss!/.test(await chat(p)), 'one after the other', `${c} | ${await chat(p)}`);
  await dice(p, 15); await attack(p, 'Isaura', 'Goblin 1', 'longsword');
  await p.evaluate(() => { const T = window.__T; T.TokenManager.deleteToken(T.State.tokens.find(t => t.name === 'Goblin 1').id); }); await wait(p, 1300);
  ok('AT-S27', 'The target is deleted in the middle: the attack ends by itself', !await card(p) && await p.evaluate(() => !window.__T.Attack.cur), 'nothing left waiting', await card(p));
  // The Player TV hears it too, in the Players' words
  await p.evaluate(() => window.__T.MapManager.loadSampleDungeon()); await wait(p, 500);
  await fresh(p, { Maelis: [6.5, 4.5], Isaura: [2.5, 2.5] }); const tv = await L.open(p.context(), '#player', 'TV'); await wait(tv, 1500);
  await dice(p, 6); await attack(p, 'Goblin 1', 'Maelis', 'scimitar'); await heard(tv, /Miss!/); const onTv = await told(tv), mark = await tv.evaluate(() => document.getElementById('atk-mark')?.textContent);
  ok('AT-M8', 'The Player TV shows it too, without the monster\'s roll, with the mark on the target', onTv === 'Goblin 1 attacks Maelis with a Scimitar. Miss!' && mark === 'Miss' && !tv.__errs.length, 'the same words', [onTv, mark, tv.__errs]);
  ok('AT-S28', 'No errors on the page', !p.__errs.length, 'none', p.__errs);
  await p.context().close();
}
const undoAll = async (p) => { await p.keyboard.press('Control+z'); await wait(p, 350); };

const CODE = 'ATTK-4821-K7QM';
const host = async (dm, code = CODE) => { await dm.evaluate(c => window.__T.OnlineRoom.hostRoom(c), code); await dm.waitForFunction(() => window.__T.OnlineRoom.status === 'hosting'); };
const linked = (p) => p.waitForFunction(() => window.__T.Attack.remote.heroes.length > 0, null, { timeout: 45000 });
async function join(b, dm, hero, opts = DESK, code = CODE) {
  const cx = await L.newContext(b, { nameWindow: true, plainStart: true, ...opts });
  const p = await L.open(cx, '#room=' + code, hero); p.__touch = Boolean(opts.hasTouch);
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
  await press(dm, 'allow'); await heard(pi, /18 damage/); c = await told(pi);
  ok('AT-R4', 'Then how it went', /Hit! 15 \+ 5 = 20/.test(c) && !await card(pi), 'told, and nothing to press', `${c} | ${await card(pi)}`);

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

  // What everyone is told, on the Players' pages
  const seenTold = [];
  const tellFrom = async (at, a, t, atk, d, extra) => { await fresh(dm, at); await dice(dm, ...d); await dm.evaluate(([a, t, atk]) => { const T = window.__T, id = (n) => T.State.tokens.find(t => t.name === n).id; T.Attack._tales = []; T.Attack._telling = false; T.Attack.hideTold(); T.Attack.go({ att: id(a), tgt: id(t), atk, mode: '', force: true }); }, [a, t, atk]); await wait(dm, 400); if (extra) await extra(); await wait(pm, 2000); const x = [await told(pm), await told(dm)]; seenTold.push(x[0]); return x; };
  const m1 = await tellFrom({ Maelis: [6.5, 4.5], Isaura: [2.5, 2.5] }, 'Goblin 1', 'Maelis', 'scimitar', [6], null);
  ok('AT-M1', 'A monster\'s roll goes only to the DM', m1[0] === 'Goblin 1 attacks Maelis with a Scimitar. Miss!' && /6 \+ 4 = 10/.test(m1[1]), 'Miss, without numbers', m1);
  const m2 = await tellFrom({ Maelis: [6.5, 4.5], Isaura: [2.5, 2.5] }, 'Goblin 1', 'Maelis', 'scimitar', [18, 4], async () => { await until(pm, /You Take/); await press(pm, 'take'); });
  ok('AT-M2', 'Nor when it hits', m2[0] === 'Goblin 1 attacks Maelis with a Scimitar. Hit! Maelis takes 1d6 + 2 = 6 slashing damage (4 + 2).', 'the damage only', m2);
  const m3 = await tellFrom({ Isaura: [8.5, 5.5] }, 'Isaura', 'Skeleton', 'longsword', [15, 5], async () => { if (/Waiting for/.test(await card(dm))) await press(dm, 'instead'); await press(dm, 'smite:0'); await press(dm, 'change'); await dm.fill('#atk-amt', '3'); await press(dm, 'use'); });
  ok('AT-M3', 'The DM changed it: only that number', m3[0] === 'Isaura attacks Skeleton with a Longsword. Hit! 15 + 5 = 20 Skeleton takes 3 damage.', '3, no dice', m3);
  const m4 = await tellFrom({ Isaura: [8.5, 5.5] }, 'Isaura', 'Skeleton', 'longsword', [15, 5], async () => { if (/Waiting for/.test(await card(dm))) await press(dm, 'instead'); await press(dm, 'smite:0'); await press(dm, 'nohit'); });
  ok('AT-M4', 'Cancelled: a plain miss', m4[0] === 'Isaura attacks Skeleton with a Longsword. Miss!', 'a miss', m4);
  const m5 = await tellFrom({ Maelis: [8.5, 5.5], Isaura: [2.5, 2.5] }, 'Maelis', 'Skeleton', 'poison-spray', [5, 9], async () => { await press(dm, 'allow'); });
  ok('AT-M5', 'No effect, in plain words; the monster\'s save only for the DM', m5[0] === 'Maelis casts Poison Spray on Skeleton. Skeleton fails the save! 1d12 = 9 poison. It does nothing to Skeleton. Skeleton takes 0 damage.' && /5 \+ 2 = 7/.test(m5[1]), 'the words', m5);
  const mk = await pm.evaluate(() => { const T = window.__T; T.State.tokens.find(t => t.name === 'Skeleton').hidden = true; T.Attack.mark({ mark: 'Miss', tgt: T.State.tokens.find(t => t.name === 'Skeleton').id }); return Boolean(document.getElementById('atk-mark')); });
  await tellFrom({ Maelis: [2.5, 4.5], Isaura: [8.5, 5.5] }, 'Isaura', 'Goblin 2', 'javelin', [2], null); await dm.evaluate(() => { const T = window.__T; T.State.tokens.find(t => t.name === 'Skeleton').hidden = true; T.SyncManager.broadcastNow({}); });
  const n0 = await pm.evaluate(() => window.__rx.filter(r => /atk-told/.test(JSON.stringify(r.data))).length);
  await dm.evaluate(() => { const T = window.__T, id = (n) => T.State.tokens.find(t => t.name === n).id; window.__dice = [2]; T.Attack.go({ att: id('Isaura'), tgt: id('Skeleton'), atk: 'longsword', mode: '', force: true }); }); await wait(pm, 700);
  const n1 = await pm.evaluate(() => window.__rx.filter(r => /atk-told/.test(JSON.stringify(r.data))).length);
  ok('AT-M6', 'Someone Players can\'t see: no mark, and nothing is sent at all', !mk && n0 > 3 && n1 === n0, 'nothing', [mk, n0, n1]);

  // Everything the DM's page sent to a Player in all of this
  const sent = await pm.evaluate(() => { let whole = ''; const texts = []; for (const r of window.__rx) { const d = r.data; if (d && d.__chunk !== undefined) { whole += JSON.stringify(d); continue; } texts.push(typeof d === 'string' ? d : JSON.stringify(d)); } return texts.join('\n') + whole; });
  const cards = await pm.evaluate(() => { const out = []; const dig = (x) => { if (!x || typeof x !== 'object') return; if (x.type === 'atk-state') out.push(x.state); for (const v of Object.values(x)) typeof v === 'string' && v.startsWith('{') ? (() => { try { dig(JSON.parse(v)); } catch (_) {} })() : dig(v); }; for (const r of window.__rx) dig(r.data); return out; });
  const tales = await pm.evaluate(() => { const out = []; const dig = (x) => { if (!x || typeof x !== 'object') return; if (x.type === 'atk-told') out.push(x.story); for (const v of Object.values(x)) typeof v === 'string' && v.startsWith('{') ? (() => { try { dig(JSON.parse(v)); } catch (_) {} })() : dig(v); }; for (const r of window.__rx) dig(r.data); return out; });
  const tale = tales.map(t => JSON.stringify(t)), keys = [...new Set(tales.flatMap(t => Object.keys(t)))].filter(k => !['kind', 'first', 'roll', 'big', 'lines', 'tgt', 'mark'].includes(k));
  // A roll may only be a hero's own; no word of Armor Class, hit points left or what a monster resists by name
  const rolls = tales.filter(t => t.roll && !/^(Isaura|Maelis) (attacks|casts)/.test(t.first) && !/(Isaura|Maelis) (saves|fails)/.test(t.big)), wrong = tales.filter(t => t.roll && /Poison Spray on (Goblin|Skeleton|Ogre)/.test(t.first)), said = tale.filter(t => /Armor|Ogre|immune|resist|vulnerable|hit points| of \d+/i.test(t));
  ok('AT-R12', 'The same search through every message about what happened', tales.length > 6 && !keys.length && !rolls.length && !wrong.length && !said.length, 'none, in more than 6', { n: tales.length, keys, rolls, wrong, said });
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

// The button beside whoever is picked, the rings and the first line, for the DM and for a Player
const near = (p, n) => p.evaluate(n => {
  const b = document.getElementById('atk-near'), T = window.__T, v = document.getElementById('viewport').getBoundingClientRect(), z = T.State.camera.zoom;
  if (b.hidden || !b.offsetWidth) return null;
  const r = b.getBoundingClientRect(), box = (t) => { const s = T.Coords.worldToScreen(t.x, t.y), h = t.size * T.State.grid.cellSize * z * 0.44; return { l: v.left + s.x - h, r: v.left + s.x + h, t: v.top + s.y - h, b: v.top + s.y + h + 5 + 19, x: v.left + s.x, y: v.top + s.y }; };
  const hits = (q, name = 24) => r.left < q.r && r.right > q.l && r.top < q.b - 24 + name && r.bottom > q.t;
  const me = box(T.State.tokens.find(t => t.name === n)), top = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
  return { x: r.left, y: r.top, h: r.height, icon: !!b.querySelector('svg'), word: b.textContent.trim(), own: hits(me), over: T.State.tokens.filter(t => t.name !== n && hits(box(t), innerHeight < 500 ? 0 : 24)).map(t => t.name), gap: Math.hypot(Math.max(r.left - me.r, me.l - r.right, 0), Math.max(r.top - me.b, me.t - r.bottom, 0)), free: b.contains(top), inside: r.left >= v.left && r.right <= v.right && r.top >= v.top && r.bottom <= v.bottom, tok: [me.x, me.y] };
}, n);
const good = (q) => q && q.h >= 44 && q.icon && q.word === 'Attack' && !q.own && !q.over.length && q.free && q.inside && q.gap < 60;
const hint = (p) => p.evaluate(() => { const e = document.getElementById('atk-hint'); return e.hidden ? '' : e.innerText.trim(); });
// Is there gold where the ring of each one is drawn?
const ringed = (p) => p.evaluate(() => { const T = window.__T, c = document.querySelector('#viewport canvas'), g = c.getContext('2d'), k = c.width / c.getBoundingClientRect().width, z = T.State.camera.zoom; T.Renderer.render?.();
  return T.State.tokens.filter(t => { const s = T.Coords.worldToScreen(t.x, t.y), r = t.size * T.State.grid.cellSize * 0.44 * z + 6; let n = 0; for (let a = 0; a < 24; a++) { const d = g.getImageData(Math.round((s.x + Math.cos(a * Math.PI / 12) * r) * k), Math.round((s.y + Math.sin(a * Math.PI / 12) * r) * k), 1, 1).data; if (Math.abs(d[0] - 243) < 14 && Math.abs(d[1] - 185) < 14 && Math.abs(d[2] - 60) < 30) n++; } return n > 12; }).map(t => t.name).sort().join(); });
async function beside(b, opts, name) {
  const code = `NEAR-${name.replace(/\D/g, '').padStart(4, '0').slice(0, 4)}-K7QM`;
  const p = await start(b, opts);
  ok(`AT-N1-${name}`, 'After Play the Test Fight, one line for the DM', await hint(p) === 'Tap a hero or monster, then Attack.', 'the line', await hint(p));
  await wait(p, 2600); const bad = [], got = {};
  for (const n of ['Isaura', 'Maelis', 'Goblin 1', 'Goblin 2', 'Skeleton', 'Ogre']) { if (opts === PHONE) { await p.evaluate(n => { const T = window.__T; T.UI.setInspectorCollapsed(true); T.UI.focusToken(T.State.tokens.find(t => t.name === n).id); T.SelectionManager.clear(); }, n); await wait(p, 300); } await tap(p, n); const q = await near(p, n); got[n] = q; if (!good(q)) bad.push([n, q]); }
  ok(`AT-N2-${name}`, 'The DM picks anyone: Attack stands beside them, 44 px, over nobody', !bad.length, 'six times', bad);
  // Two side by side; and the panel's own button, without scrolling
  await fresh(p); if (opts === PHONE) await p.evaluate(() => { const T = window.__T; T.UI.focusToken(T.State.tokens.find(t => t.name === 'Isaura').id); T.SelectionManager.clear(); T.UI.setInspectorCollapsed(true); }); await wait(p, 300);
  await tap(p, 'Isaura'); const side = await near(p, 'Isaura'), row = await p.evaluate(() => { const b = document.querySelector('#page-foot .atk-start'), r = b && b.getBoundingClientRect(), at = r && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return b && { h: r.height, in: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, free: b.contains(at), fits: [...document.querySelectorAll('#page-foot button')].every(k => k.scrollWidth <= k.clientWidth + 1) }; });
  ok(`AT-N11-${name}`, 'Isaura left of Goblin 1: the button shows and covers neither; the panel has Attack in its fixed row', good(side) && row && row.h >= 44 && row.in && row.free && row.fits, 'both in sight', [side, row]);
  await fresh(p, { Isaura: [3.5, 3.5] });
  await p.evaluate(() => { const T = window.__T; T.UI.setInspectorCollapsed(true); T.SelectionManager.clear(); T.UI.renderInspector(); T.Viewport.fitToMap(); }); await wait(p, 500);
  await p.evaluate(() => { const T = window.__T, t = T.State.tokens.find(t => t.name === 'Isaura'); T.SelectionManager.setSelection('tokens', [t.id]); T.Renderer.requestRender(); }); await wait(p, 300);
  const q1 = await near(p, 'Isaura');
  await p.evaluate(() => { const T = window.__T; T.State.camera.x += 30; T.State.camera.y += 14; T.Renderer.requestRender(); }); await wait(p); const q2 = await near(p, 'Isaura');
  await p.evaluate(() => { const T = window.__T, t = T.State.tokens.find(t => t.name === 'Isaura'); t.y -= 2 * T.State.grid.cellSize; T.Renderer.requestRender(); }); await wait(p); const q3 = await near(p, 'Isaura');
  const stays = q1 && q2 && Math.abs(q2.x - q1.x - 30) < 3 && Math.abs(q2.y - q1.y - 14) < 3;
  ok(`AT-N3-${name}`, 'With the panel hidden it is there too, and follows the map and the token', good(q1) && good(q2) && good(q3) && (stays || q2.gap < 40) && q3.gap < 40, 'beside her each time', [q1, q2, q3]);
  await p.evaluate(() => { const T = window.__T, t = T.State.tokens.find(t => t.name === 'Isaura'); t.y += 2 * T.State.grid.cellSize; T.Renderer.requestRender(); }); await wait(p);
  await p.click('#atk-near'); await wait(p, 400); const c = await card(p), rg = await ringed(p), hid = !await near(p, 'Isaura');
  ok(`AT-N4-${name}`, 'It asks who she attacks and rings them; the button steps aside', /Tap who Isaura attacks/.test(c) && rg === 'Goblin 1,Goblin 2,Ogre,Skeleton' && hid, 'four rings', `${c} | ${rg} | ${hid}`);
  await dice(p, 2); await tap(p, 'Goblin 1'); await press(p, 'go:javelin'); await wait(p, 300);
  ok(`AT-N5-${name}`, 'The first attack ends the line', !await hint(p) && /Goblin 1 with a Javelin.*Miss!/.test(await chat(p)), 'gone', await hint(p));
  // What happened: inside the screen, not over the one attacked, the number on them, gone by itself
  await fresh(p, { Isaura: [6.5, 3.5] }); await dice(p, 20, 5, 6, 1, 2, 3, 4); await attack(p, 'Isaura', 'Goblin 1', 'longsword'); await press(p, 'smite:1'); await p.click('#atk-card [data-atk="allow"]'); await wait(p, 900);
  const tl = await p.evaluate(() => { const e = document.getElementById('atk-told'), r = e.getBoundingClientRect(), v = document.getElementById('viewport').getBoundingClientRect(), T = window.__T, t = T.State.tokens.find(t => t.name === 'Goblin 1'), s = T.Coords.worldToScreen(t.x, t.y), h = t.size * T.State.grid.cellSize * T.State.camera.zoom * 0.44, x = v.left + s.x, y = v.top + s.y, m = document.getElementById('atk-mark'), q = m && m.getBoundingClientRect(); return { over: x + h > r.left && x - h < r.right && y + h > r.top && y - h < r.bottom, in: r.left >= 0 && r.right <= innerWidth && r.top >= v.top && r.bottom <= innerHeight, mark: m && m.textContent, on: q && Math.hypot(q.left - x, q.top - y) < 4, undo: !document.getElementById('undo-bar').hidden }; });
  const words = await told(p); await L.shot(p, `attack-told-${name}`); await wait(p, 4600);
  ok(`AT-M7-${name}`, 'A critical with Smite, line by line; it covers neither target nor edge, the number is on the target, and it goes by itself', words === 'Isaura attacks Goblin 1 with a Longsword. Critical Hit! 20 + 5 = 25 Longsword: 2d8 + 3 = 14 slashing (5 + 6 + 3). Divine Smite: 4d8 = 10 radiant (1 + 2 + 3 + 4). Goblin 1 takes 24 damage. Goblin 1 goes down.' && !tl.over && tl.in && tl.mark === '−24' && tl.on && tl.undo && !await told(p), 'as asked', { words, tl });
  await p.evaluate(() => window.__T.MapManager.loadSampleDungeon()); await wait(p, 500); const again = await hint(p); await p.click('#btn-atk-hint'); await wait(p, 1200);
  ok(`AT-N6-${name}`, 'Its x ends it too', again && !await hint(p), 'gone', again);
  // A Player
  await fresh(p, { Isaura: [6.5, 3.5], Skeleton: [1.5, 1.5] }); await p.evaluate(() => { const T = window.__T; T.State.tokens.find(t => t.name === 'Ogre').hidden = true; T.SyncManager.broadcastNow({ includeFog: true }); });
  await host(p, code); const pl = await join(b, p, 'Isaura', opts, code); await wait(pl, 3000);
  const h = await hint(pl); await tap(pl, 'Isaura'); await wait(pl, 300); const a = await near(pl, 'Isaura');
  await p.evaluate(() => window.__T.SyncManager.broadcastNow({ includeFog: false })); await wait(pl, 700); const a2 = await near(pl, 'Isaura');
  ok(`AT-N7-${name}`, 'A Player: their line, and Attack beside their own hero, also after news from the DM', h === 'Tap a monster to attack it.' && good(a) && good(a2), 'line and button', [h, a, a2]);
  await tap(pl, 'Maelis').catch(() => {}); const no = await pl.evaluate(() => { const b = document.getElementById('atk-near'); return !b.hidden && b.dataset.atkStart === window.__T.State.tokens.find(t => t.name === 'Maelis').id; });
  await tap(pl, 'Isaura'); await wait(pl); await pl.click('#atk-near'); await wait(pl, 500); const c2 = await card(pl), rp = await ringed(pl);
  ok(`AT-N8-${name}`, 'Not beside someone else\'s hero; the rings show only monsters she can see', !no && /Tap who Isaura attacks/.test(c2) && !/Give/.test(c2) && rp === 'Goblin 1,Goblin 2', 'two rings', `${JSON.stringify(no)} | ${c2} | ${rp}`);
  await dice(p, 2); await tap(pl, 'Goblin 1'); const c3 = await card(pl); await press(pl, 'go:longsword'); await heard(pl, /Miss!/); const over = await card(pl); await pl.click('#atk-told'); await wait(pl);
  ok(`AT-N9-${name}`, 'Then the attack goes on as before, and the line is gone', /Attack Goblin 1/.test(c3) && !await hint(pl) && !over && !await told(pl), 'a miss, a tap closes the line', [c3, over]);
  await tap(pl, 'Goblin 2'); const direct = await card(pl); await press(pl, 'close');
  ok(`AT-N10-${name}`, 'Tapping a monster directly still works', /Attack Goblin 2/.test(direct) && !p.__errs.length && !pl.__errs.length, 'the card', [direct, p.__errs, pl.__errs]);
  await p.context().close(); await pl.context().close();
}

// ---- Any fight: the numbers of all 54, typed numbers, Multiattack, reminders ----
async function srd(b) {
  // The table against the SRD's own text of every action (qa/srd/monsters.py checks each number and average)
  let out = ''; try { out = require('child_process').execFileSync('python3', ['-I', __dirname + '/../srd/monsters.py', '--check']).toString(); } catch (e) { out = String(e.stdout || e.message); }
  ok('AT-X1', 'All 54 match the SRD\'s text: to hit, reach, range, damage and its average, saves asked for, Multiattack', /^54 monsters, 88 attacks, \d+ reminders, \d+ bytes, 0 problems/m.test(out), '0 problems', out.slice(0, 500));
  const p = await start(b, DESK);
  const res = await p.evaluate(() => {
    const T = window.__T, A = T.Attack, bad = [], none = []; let n = 0, notes = 0;
    const list = T.Bestiary5e.BESTIARY, c = T.State.grid.cellSize; T.State.obstacles = []; T.State.lighting.enabled = false;
    A.show = () => {}; const src = JSON.parse(JSON.stringify(A.MONSTERS));
    for (const e of list) {
      T.State.tokens = [];
      const m = T.TokenManager.createToken({ type: 'monster', name: e.name + ' 2', x: 3.5 * c, y: 3.5 * c, size: e.size, hp: e.hp, maxHp: e.hp }), h = T.TokenManager.createToken({ type: 'player', name: 'Boris', x: 0, y: 0, hp: 500, maxHp: 500 });
      const s = A.stat(m);
      if (!s) { none.push(e.name); continue; }
      const want = src[e.name];
      if (s.ac !== want.ac || want.hp !== e.hp || Object.values(s.saves).join() !== want.sv.join()) bad.push([e.name, 'numbers']);
      for (const a of s.attacks) {
        n++; h.hp = 500; h.statuses = []; A.memo = null; A.pick = null; A.cur = null; A.queue = [];
        // As far as it reaches
        const near = a.reach !== undefined ? a.reach : a.range[0]; h.x = m.x + (near ? (near / 5 + (m.size - 1) / 2) * c : 0); h.y = m.y + (m.size % 2 ? 0 : c / 2);
        A.die = (d) => (d === 20 ? 19 : Math.ceil(d / 2));
        A.go({ att: m.id, tgt: h.id, atk: a.id, mode: '', force: true });
        if (A.cur && A.cur.step === 'hit') A.answer(A.cur.id, 'hit', 'yes');
        const w = want.attacks.find(q => q.name === a.name), sum = (d) => (d ? d[0] * Math.ceil(d[1] / 2) + d[2] : 0), exp = sum(w.dmg) + sum(w.dmg2);
        if (w.dmg) { if (!A.cur || A.cur.step !== 'dm' || A.cur.damage !== exp || A.cur.total !== 19 + w.hit) { bad.push([e.name, a.name, A.cur && [A.cur.step, A.cur.damage, exp]]); A.cur = null; continue; } A.answer(A.cur.id, 'dm', 'allow'); }
        if (500 - h.hp !== exp) bad.push([e.name, a.name, 'hit points', h.hp]);
        if (Boolean(A.memo) !== Boolean(w.note) || (A.memo && /\{t\}/.test(A.memo.text))) bad.push([e.name, a.name, 'reminder']);
        if (A.memo) notes++;
        if (w.cond && !T.TokenManager.STATUS_LIST.includes(w.cond)) bad.push([e.name, 'condition', w.cond]);
        // What Multiattack offers next exists
        if (A.pick && A.pick.names.some(x => !s.attacks.some(q => q.name === x))) bad.push([e.name, 'next', A.pick.names]);
      }
    }
    const seq = (n, ...u) => { const q = A.after(A.MONSTERS[n].multi, u, true); return q.names.sort().join('+') + ' of ' + q.of; };
    return { n, notes, bad, none: none.sort(), multi: [seq('Troll', 'Claw'), seq('Troll', 'Claw', 'Bite'), seq('Troll', 'Claw', 'Claw', 'Bite'), seq('Wight', 'Life Drain'), seq('Wight', 'Longbow'), seq('Vampire Spawn', 'Bite'), seq('Hill Giant', 'Rock'), seq('Grick', 'Tentacles'), A.after(A.MONSTERS.Grick.multi, ['Tentacles'], false).names.join() || 'none', seq('Werewolf', 'Bite'), seq('Bandit Captain', 'Dagger')] };
  });
  ok('AT-X2', 'Each of the 88 attacks hits with exactly its own numbers; reminders where there is more', res.n === 88 && res.notes >= 20 && !res.bad.length, '88, nothing off', { n: res.n, notes: res.notes, bad: res.bad.slice(0, 6) });
  ok('AT-X3', 'The other 13 have no numbers', res.none.join() === 'Banshee,Bear,Beholder,Broom of Animated Attack,Demon,Elemental,Giant,Goblin Boss,Golem,Mind Flayer,Skeleton Archer,Wyrmling,Young Dragon', 'thirteen', res.none.join());
  ok('AT-X4', 'Multiattack: what may follow what', res.multi.join(' | ') === 'Bite+Claw of 3 | Claw of 3 |  of 0 | Longsword+Longsword (Two Hands) of 2 | Longbow of 2 | Claws of 2 |  of 0 | Beak of 2 | none | Claws of 2 | Dagger+Scimitar of 3', 'as in the SRD', res.multi.join(' | '));
  const res2 = await p.evaluate(() => { const A = window.__T.Attack, c = (x, t, a) => A.covers(x, t, a), w = { weapon: true }; return [c('nonmagical', 'slashing', w), c('nonmagical', 'slashing', { ...w, made: 'magic' }), c('nonmagical', 'fire', w), c('nonmagical-unsilvered', 'piercing', { ...w, made: 'silver' }), c('nonmagical-unsilvered', 'piercing', { ...w, made: 'adamantine' }), c('nonmagical-not-adamantine', 'piercing', { ...w, made: 'adamantine' }), c('spell', 'fire', { weapon: false }), c('spell', 'slashing', w), c('nonmagical', 'radiant', {})].join(); });
  ok('AT-X5', 'Ordinary, silver, adamantine and magic weapons, and spells', res2 === 'true,false,false,false,true,false,true,false,false', 'as in the SRD', res2);
  const d = await p.evaluate(() => ['1d8+3', '2D6 - 1', 'd4', '7', '1d8 + 3', '1d7', '0d6', 'two', '1d8+', '1d83x', '-3', '99d6'].map(x => JSON.stringify(window.__T.Attack.readDice(x))).join(' '));
  ok('AT-X6', 'Dice text: what is read and what is refused', d === '[1,8,3] [2,6,-1] [1,4,0] [0,0,7] [1,8,3] null null null null null null null', 'five read', d);
  await p.context().close();
}
const typed = async (p, key, v) => { const q = `#an-${key}`; if (await p.evaluate(q => document.querySelector(q).tagName, q) === 'SELECT') await p.selectOption(q, v); else { await p.fill(q, v); await p.press(q, 'Enter'); } await wait(p, 200); };
const said = (p) => p.evaluate(() => document.getElementById('toast').textContent);
const add = (p, o) => p.evaluate(o => { const T = window.__T, c = T.State.grid.cellSize; const t = T.TokenManager.createToken({ ...o, x: o.x * c, y: o.y * c }); T.FogEngine.markDirty(); T.UI.renderInspector(); T.Renderer.requestRender(); return t.id; }, o);
const only = async (p, ...names) => { await p.evaluate(names => { const T = window.__T; T.State.tokens = T.State.tokens.filter(t => names.includes(t.name)); T.SelectionManager.clear(); T.Attack.pick = null; T.Attack.memo = null; T.UI.setInspectorCollapsed(true); T.Viewport.fitToMap(); T.UI.renderInspector(); }, names); await wait(p, 300); };
const atkOf = (p, n) => p.evaluate(n => { const t = window.__T.State.tokens.find(t => t.name === n); return t && t.atk ? JSON.parse(JSON.stringify(t.atk)) : null; }, n);
async function numbers(b, opts, name) {
  const p = await start(b, opts), phone = opts === PHONE;
  await only(p, 'Goblin 1'); await add(p, { name: 'Boris', type: 'player', x: 6.5, y: 3.5, hp: 20, maxHp: 20 }); await add(p, { name: 'Beholder', type: 'monster', x: 6.5, y: 4.5, hp: 40, maxHp: 40 });
  await tap(p, 'Boris'); await p.click('#atk-near'); await wait(p, 500);
  const open = await p.evaluate(() => { const e = document.getElementById('atk-numbers'), r = e.getBoundingClientRect(); return { shut: e.classList.contains('collapsed'), top: r.top, seen: r.top < innerHeight - 60 && r.bottom > 60, page: window.__T.UI.pageOpen() }; }), msg = await said(p);
  ok(`AT-Y1-${name}`, 'Attack on someone without numbers opens Attack Numbers and says what is missing', !open.shut && open.seen && open.page && /Boris has no attack yet/.test(msg) && !await card(p), 'open, said', { open, msg });
  await p.click('[data-an-do="add"]'); await wait(p); await typed(p, '0-name', 'Rapier'); await typed(p, '0-hit', '+6'); await typed(p, '0-dmg', '1d8+x'); const no = [await said(p), await p.innerText('#atk-numbers .an-bad')];
  await typed(p, '0-dmg', '1d8+4'); await typed(p, '0-type', 'piercing'); await typed(p, '0-hit', 'six'); const no2 = await said(p);
  let a = await atkOf(p, 'Boris');
  ok(`AT-Y2-${name}`, 'A new attack is typed; what is no dice or no number is refused in plain words and changes nothing', no.every(x => /Damage is dice and a bonus, like 1d8\+3/.test(x)) && /To Hit is a number like \+5/.test(no2) && JSON.stringify(a.at) === '[{"name":"Rapier","hit":6,"dmg":[1,8,4,"piercing"],"reach":5}]', 'Rapier +6 1d8+4', { no, no2, a });
  if (phone) await p.evaluate(() => window.__T.UI.setInspectorCollapsed(true)); await wait(p, 400);
  // The Beholder has no Armor Class: the DM is asked, with the roll
  await dice(p, 9, 5); await attack(p, 'Boris', 'Beholder', 'rapier'); let c = await card(p); await press(p, 'yes'); const c2 = await card(p); await press(p, 'allow'); await wait(p, 900);
  ok(`AT-Y3-${name}`, 'No Armor Class: "Does It Hit?" with the roll, then on as usual', /Does It Hit\?/.test(c) && /9 \+ 6 = 15/.test(c) && /Allow 9 Damage/.test(c2) && (await who(p, 'Beholder')).hp === 31 && /Boris attacks Beholder with a Rapier\. 9 \+ 6 = 15\. Hit! Beholder takes 1d8 \+ 4 = 9 piercing damage/.test(await chat(p)), 'asked, 40 → 31', { c, c2, chat: await chat(p) });
  await dice(p, 9); await attack(p, 'Boris', 'Beholder', 'rapier'); await press(p, 'no');
  ok(`AT-Y4-${name}`, 'And "It Misses"', /Miss!/.test(await chat(p)) && (await who(p, 'Beholder')).hp === 31, 'a miss', await chat(p));
  // Armor Class typed for the one; built-in numbers changed for this goblin, and back; Undo
  await tap(p, 'Goblin 1'); if (phone) await wait(p, 500); await p.evaluate(() => document.getElementById('atk-numbers').scrollIntoView());
  const shown = await p.evaluate(() => ['ac', '0-name', '0-hit', '0-dmg', '0-type', '0-reach', '1-range'].map(k => document.getElementById('an-' + k).value).join('|'));
  await typed(p, 'ac', '19'); await typed(p, '1-dmg', '3d4'); const g = await atkOf(p, 'Goblin 1'), st = await p.evaluate(() => { const T = window.__T, s = T.Attack.stat(T.State.tokens.find(t => t.name === 'Goblin 1')); return [s.ac, s.attacks[1].dmg.join(), s.saves.dex, s.attacks[0].name].join('|'); });
  await undoAll(p); await undoAll(p); const g2 = await atkOf(p, 'Goblin 1');
  await typed(p, 'ac', '19'); await p.click('[data-an-do="reset"]'); await wait(p); const g3 = await atkOf(p, 'Goblin 1');
  ok(`AT-Y5-${name}`, 'Built-in numbers show filled in and change for that one only; Undo step by step; back to built in', shown === '15|Scimitar|+4|1d6+2|slashing|5|80/320' && st === '19|3,4,0,piercing|2|Scimitar' && g.k === 'Goblin' && !('ac' in g2) && !g2.at && !('ac' in g3) && !g3.at, 'shown, changed, back', { shown, st, g2, g3 });
  // A copy, a new name, a saved table and an older one
  await typed(p, 'ac', '19'); await p.evaluate(() => { const T = window.__T, t = T.State.tokens.find(t => t.name === 'Goblin 1'); T.State.selectedTokenId = t.id; T.TokenManager.duplicateSelected(); T.SelectionManager.setSelection('tokens', [t.id]); T.TokenManager.copySelected(); T.TokenManager.pasteClipboard?.(); t.name = 'Grik'; });
  const saved = await p.evaluate(async () => { const T = window.__T, A = T.Attack, d = JSON.parse(JSON.stringify(T.SessionManager.serialize({ includeMap: true }))); const names = d.tokens.map(t => [t.name, t.atk && t.atk.ac, t.atk && t.atk.k]); const old = JSON.parse(JSON.stringify(d)); old.tokens.forEach(t => { delete t.atk; }); old.tokens.push({ ...old.tokens[0], id: 'tok_bad1', name: 'Odd', atk: { ac: '<img>', at: [{ name: '<b>x</b>', hit: 1e9, dmg: [1, 7, 0, 'fire'], note: 5, cond: 'Rich' }, 7] } });
    await T.SessionManager.importFromObject(d); const back = T.State.tokens.map(t => { const s = A.stat(t); return [t.name, s && s.ac, s && s.attacks.length]; });
    await T.SessionManager.importFromObject(old); const o = T.State.tokens.map(t => { const s = A.stat(t); return [t.name, s && s.ac, s && s.attacks.length]; }), odd = T.State.tokens.find(t => t.name === 'Odd').atk;
    await T.SessionManager.importFromObject(d); return { names, back, o, odd }; });
  await wait(p, 500);
  const copies = saved.names.filter(x => /Goblin/.test(x[0]));
  ok(`AT-Y6-${name}`, 'Typed numbers go along with a copy, into the saved table and back; a renamed goblin stays one', copies.length >= 1 && copies.every(x => x[1] === 19) && saved.back.some(x => x.join() === 'Grik,19,2') && saved.back.some(x => x.join() === 'Boris,,1') && saved.names.some(x => x[0] === 'Grik' && x[2] === 'Goblin'), '19 everywhere', saved);
  ok(`AT-Y7-${name}`, 'A table without these fields opens as before; nonsense in a file is dropped', saved.o.some(x => x[0] === 'Boris' && x[1] === null) && saved.odd.ac === null && saved.odd.at.length === 1 && saved.odd.at[0].hit === 30 && saved.odd.at[0].dmg === null && !saved.odd.at[0].note && !saved.odd.at[0].cond, 'as before', saved);
  const wide = await p.evaluate(() => { const T = window.__T; T.SelectionManager.setSelection('tokens', [T.State.tokens.find(t => t.name === 'Grik').id]); T.UI.collapsedCards['tok-attack'] = false; T.UI.setInspectorCollapsed(false); T.UI.renderInspector(); const e = document.getElementById('atk-numbers'), r = e.getBoundingClientRect(); return { over: [...e.querySelectorAll('input, select, button, p')].filter(q => { const k = q.getBoundingClientRect(); return k.width && (k.right > r.right + 1 || k.left < r.left - 1); }).length, small: [...e.querySelectorAll('input, select, button')].filter(q => { const k = q.getBoundingClientRect(); return k.width && k.height < 43.5; }).map(q => q.id || q.textContent) }; });
  await wait(p, 400); await p.evaluate(() => document.getElementById('atk-numbers').scrollIntoView()); await L.shot(p, `attack-numbers-${name}`);
  ok(`AT-Y8-${name}`, 'Everything in it fits and is 44 px', !wide.over && !wide.small.length, 'fits', wide);

  // Multiattack and a reminder
  await p.evaluate(() => window.__T.UI.setInspectorCollapsed(true)); await only(p, 'Boris'); await put(p, { Boris: [6.5, 3.5, 20] }); await add(p, { name: 'Troll', type: 'monster', x: 8, y: 4, size: 2, hp: 84, maxHp: 84 }); await add(p, { name: 'Wolf', type: 'monster', x: 5.5, y: 3.5, hp: 11, maxHp: 11 });
  await p.evaluate(() => { const T = window.__T, t = T.State.tokens.find(t => t.name === 'Boris'); t.atk = { ...t.atk, ac: 14 }; }); await fight(p, ['Troll', 'Boris', 'Wolf']); await wait(p, 300);
  await dice(p, 10, 1, 1); await attack(p, 'Troll', 'Boris', 'claw'); await press(p, 'allow'); c = await card(p);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#atk-card [data-atk^="go:"]')].map(b => b.dataset.atk + (b.disabled ? '-' : '+')).join());
  ok(`AT-Y9-${name}`, 'Multiattack: "Attack Again", 1 of 3 used, the same target, although the Action is used', /Attack Again/.test(c) && /1 of 3 used/.test(c) && /Boris/.test(c) && rows === 'go:bite+,go:claw+' && (await who(p, 'Troll')).action, 'offered', { c, rows });
  await dice(p, 2); await press(p, 'go:claw'); c = await card(p); const rows2 = await p.evaluate(() => [...document.querySelectorAll('#atk-card [data-atk^="go:"]')].map(b => b.dataset.atk + (b.disabled ? '-' : '+')).join());
  await L.shot(p, `attack-again-${name}`); await dice(p, 2); await press(p, 'go:bite'); const end = await card(p);
  ok(`AT-Y10-${name}`, 'After two claws only the bite is left; after that nothing', /2 of 3 used/.test(c) && rows2 === 'go:bite+,go:claw-' && !end, 'bite, then done', { c, rows2, end });
  await undoAll(p); const act = (await who(p, 'Troll')).action; const hp = (await who(p, 'Boris')).hp;
  ok(`AT-Y11-${name}`, 'Undo takes back the one that did something, with the Action it used', !act && hp === 20, 'fresh, 20', { act, hp });
  await dice(p, 10, 1, 1); await attack(p, 'Troll', 'Boris', 'claw'); await press(p, 'allow'); const bar = await p.evaluate(() => !document.getElementById('undo-bar').hidden); await press(p, 'undo'); const back = (await who(p, 'Boris')).hp; await dice(p, 10, 1, 1); await attack(p, 'Troll', 'Boris', 'claw'); await press(p, 'allow'); await press(p, 'close'); const stopd = await card(p); await nextTurn(p); await nextTurn(p);
  ok(`AT-Y12-${name}`, 'The card has the Undo in it instead of a message over it; and the DM can stop there', !stopd && !bar && back === 20, 'gone', { stopd, bar, back });
  await dice(p, 15, 2, 2); await attack(p, 'Wolf', 'Boris', 'bite'); await press(p, 'allow'); c = await card(p); const sec = await p.evaluate(() => { const e = window.__T.TableChat.entries.filter(e => /Don’t forget/.test(e.text)).slice(-1)[0]; return e && e.secret; });
  await L.shot(p, `attack-memo-${name}`); await press(p, 'make'); const prone = await p.evaluate(() => window.__T.State.tokens.find(t => t.name === 'Boris').statuses.join());
  ok(`AT-Y13-${name}`, 'A wolf\'s bite: a reminder for the DM alone, with a button for the condition', /Don’t Forget/.test(c) && /Boris must make a DC 11 Strength save or fall prone/.test(c) && sec === true && prone === 'Prone' && !await card(p), 'said, Prone', { c, sec, prone });
  ok(`AT-Y14-${name}`, 'No errors', !p.__errs.length, 'none', p.__errs);
  await p.context().close();
}
// A Player with typed numbers, and what is sent when the monsters have typed ones too
async function typedRoom(b) {
  const dm = await start(b, DESK), code = 'TYPE-4821-K7QM'; await only(dm, 'Goblin 1');
  await add(dm, { name: 'Boris', type: 'player', x: 6.5, y: 3.5, hp: 20, maxHp: 20 }); await add(dm, { name: 'Nadia', type: 'player', x: 6.5, y: 4.5, hp: 20, maxHp: 20 });
  await dm.evaluate(() => { const T = window.__T, A = T.Attack, f = (n) => T.State.tokens.find(t => t.name === n); A.setNumbers(f('Boris'), { ac: 14, at: [{ name: 'Rapier', hit: 6, dmg: [1, 8, 4, 'piercing'], reach: 5 }, { name: 'Half Done', hit: null, dmg: null, reach: 5 }] }, 'x'); A.setNumbers(f('Nadia'), { ac: 13, at: [{ name: 'Moonblade', hit: 11, dmg: [9, 4, 31, 'cold'], reach: 5 }] }, 'x'); A.setNumbers(f('Goblin 1'), { ac: 23, at: [{ name: 'Zapper', hit: 17, dmg: [7, 12, 29, 'thunder'], reach: 5, note: 'SECRETNOTE {t} DC 27', cond: 'Prone' }] }, 'x'); });
  await host(dm, code); const pl = await join(b, dm, 'Boris', PHONE, code); await wait(pl, 2500);
  await tap(pl, 'Goblin 1'); const c = await card(pl); await dice(dm, 18, 5); await press(pl, 'go:rapier'); await until(dm, /Allow 9 Damage/); const cd = await card(dm); await press(dm, 'allow'); await heard(pl, /9 piercing/); const t = await told(pl);
  ok('AT-Z1', 'A Player attacks with typed numbers as Isaura does; what isn\'t finished isn\'t shown', /Attack Goblin 1/.test(c) && /Rapier 1d8 \+ 4 piercing · \+6 to hit/.test(c) && !/Half Done/.test(c) && /against Armor Class 23/.test(cd) && /18 \+ 6 = 24/.test(t), 'the Rapier', { c, cd, t });
  await dm.evaluate(() => { const T = window.__T, f = (n) => T.State.tokens.find(t => t.name === n); f('Goblin 1').hp = 7; const A = T.Attack; window.__dice = [15, 1, 1, 1, 1, 1, 1, 1]; A.go({ att: f('Goblin 1').id, tgt: f('Boris').id, atk: 'zapper', mode: '', force: true }); }); await until(pl, /You Take/); await press(pl, 'ask'); await until(dm, /Hits Boris/); await press(dm, 'change'); await dm.fill('#atk-amt', '2'); await press(dm, 'use'); await wait(dm, 500);
  const memo = await card(dm), quiet = await card(pl); await press(dm, 'forget');
  await dm.evaluate(() => { const T = window.__T, f = (n) => T.State.tokens.find(t => t.name === n), A = T.Attack; window.__dice = [15, 1, 1, 1, 1, 1, 1, 1]; A.go({ att: f('Goblin 1').id, tgt: f('Nadia').id, atk: 'zapper', mode: '', force: true }); }); await wait(dm, 300); await press(dm, 'nohit');
  await pl.reload(); await linked(pl); await wait(pl, 1500);   // the whole table is sent again
  const tv = await L.open(dm.context(), '#player', 'TV'); await wait(tv, 1500);
  const all = async (q) => q.evaluate(() => { const T = window.__T; return JSON.stringify(window.__rx.map(r => r.data)) + JSON.stringify(T.State.tokens.map(t => ({ ...t, avatarDataUrl: null }))) + JSON.stringify(T.TableChat.entries); });
  const x = await all(pl), y = await all(tv), low = [/\\*"atk\\*":\s*\{/, /Zapper[^.]{0,40}17|\b23\b[^0-9]{0,3}Armor|Armor Class 23/, /SECRETNOTE|DC 27/, /Moonblade/, /\[7,12,29/, /\+ 29|\+31/, /\\*"k\\*":\\*"Goblin/, /Don’t forget/];
  const hits = [x, y].map(z => low.filter(q => q.test(z)).map(String));
  ok('AT-Z2', 'Typed numbers, reminders and someone else\'s attacks are nowhere in what a Player or the TV gets: messages, map state, chat', !hits[0].length && !hits[1].length && x.length > 5000 && y.length > 3000 && /Goblin 1/.test(x) && /SECRETNOTE Boris DC 27/.test(memo) && !/SECRETNOTE/.test(quiet), 'none', { hits, memo, quiet });
  ok('AT-Z3', 'No errors', !dm.__errs.length && !pl.__errs.length && !tv.__errs.length, 'none', [dm.__errs, pl.__errs, tv.__errs]);
  await dm.context().close(); await pl.context().close();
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
  const all = { S: () => rules(b), R: () => room(b), D: () => solo(b, DESK, '1280'), P: () => solo(b, PHONE, '390'), Q: () => solo(b, LAND, '844'), N: () => Promise.all([beside(b, DESK, '1280'), beside(b, PHONE, '390'), beside(b, LAND, '844x390')]), I: () => apart(b), X: () => srd(b), Y: () => numbers(b, DESK, '1280'), W: () => numbers(b, PHONE, '390'), Z: () => typedRoom(b) };
  await Promise.all(Object.entries(all).filter(([k]) => !pickOnly || pickOnly.includes(k)).map(([k, fn]) => fn().catch(e => { crash.push(k); ok(`AT-${k}-crash`, 'Section ran to its end', false, 'no crash', e.message.slice(0, 400)); })));
  L.save('attack'); await b.close();
})();
