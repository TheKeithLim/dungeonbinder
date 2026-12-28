// Temporary HP and XP from the DM to Herobinder heroes: the token panel, the Give XP window, the
// Co-DM's button, Undo, an unreachable Herobinder, and a database that can't do it yet.
const L = require('./lib.js');
const BASE = 'http://127.0.0.1:8765/' + (process.env.CF_APP || 'app-cf.html');
const CF = 'http://127.0.0.1:8766';
const ctl = async (name, body = {}) => (await fetch(`${CF}/__ctl/${name}`, { method: 'POST', body: JSON.stringify(body) })).json();
const calls = async (n) => (await ctl('log')).filter(x => x.name === n).map(x => x.args);
const CODE = 'GIVE-4821-K7QM';
const wait = (p, ms = 300) => p.waitForTimeout(ms);
const settle = (p) => p.waitForTimeout(3800);
async function openPage(ctx, hash = '') {
  const p = await ctx.newPage(); p.__errs = []; p.on('pageerror', e => p.__errs.push(e.message));
  await p.addInitScript(() => { window.open = () => null; });
  await p.goto(BASE + hash); await p.waitForFunction(() => window.__T && window.__T.State); await wait(p, 700);
  return p;
}
const temp = (p, id) => p.evaluate(id => window.__T.TokenManager.getById(id).tempHp, id);
const toast = (p) => p.evaluate(() => document.getElementById('toast').textContent);
const seen = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return Boolean(e && e.offsetParent !== null); }, sel);
const bar = (p) => p.evaluate(() => { const b = document.getElementById('undo-bar'); return b.hidden ? '' : b.querySelector('.undo-bar-text').textContent; });
const select = async (p, id) => { await p.evaluate(id => { const T = window.__T; T.UI.setLayer('tokens'); T.SelectionManager.setSelection('tokens', [id]); T.State.selectedTokenId = id; T.UI.renderInspector(); T.UI.updateTokenQuickBar(); T.Renderer.requestRender(); }, id); await wait(p); };
const initPanel = async (p) => { await p.evaluate(() => window.__T.InitiativeTracker.isOpen || window.__T.InitiativeTracker.toggle(true)); await wait(p); };
const giveTemp = async (p, n) => { await p.fill('#tok-cf-temp', String(n)); await p.click('#btn-tok-cf-temp'); await wait(p); };
(async () => {
  L.setPass('give');
  await ctl('reset');
  for (const [id, name, set] of [['h_zz1', 'ZZ Lux', { levelling: 'xp', level: 3, hp: 20, max: 30 }], ['h_zz2', 'ZZ Bors', { levelling: 'xp', level: 4, hp: 30, max: 30 }], ['h_zz3', 'ZZ Mira', { level: 3, hp: 30, max: 30 }]]) await ctl('addHero', { id, name, set });
  await ctl('giveOff', { on: true });
  const b = await L.chromium.launch();
  const ctx = await L.newContext(b), dm = await openPage(ctx);
  await dm.evaluate(() => window.__T.CharForge.createTable('ZZ Give'));
  for (const hero of ['h_zz1', 'h_zz2', 'h_zz3']) await ctl('join', { hero });
  await settle(dm);
  const id = await dm.evaluate(() => (window.__T.State.tokens.find(t => t.cfHero === 'h_zz1') || window.__T.TokenManager.createToken({ type: 'player', name: 'ZZ Lux', x: 420, y: 420, hp: 20, maxHp: 30, cfHero: 'h_zz1' })).id);
  const mon = await dm.evaluate(() => window.__T.TokenManager.createToken({ type: 'monster', name: 'Ogre', x: 700, y: 420, hp: 59, maxHp: 59 }).id);
  // An older database: no buttons
  await select(dm, id); await initPanel(dm);
  const off = [await seen(dm, '#btn-tok-cf-temp'), await seen(dm, '#btn-init-xp')];
  L.check('GV-1', 'Give', 'A database that can\'t give them yet: no buttons', !off[0] && !off[1], 'hidden', off.join());
  await ctl('giveOff', { on: false }); await settle(dm);
  const on = [await seen(dm, '#btn-tok-cf-temp'), await seen(dm, '#btn-init-xp')];
  await select(dm, mon); const onMon = await seen(dm, '#btn-tok-cf-temp'); await select(dm, id);
  L.check('GV-2', 'Give', 'They appear once it can; a monster gets no temporary HP button', on[0] && on[1] && !onMon, 'shown, not on a monster', `${on} ${onMon}`);

  // Temporary HP
  await giveTemp(dm, 8); const t3 = await temp(dm, id), l3 = await bar(dm); await wait(dm, 1500);
  const c3 = (await calls('cf_table_hp')).map(a => `${a.p_hero}:${a.p_kind}:${a.p_amount}`).join();
  L.check('GV-3', 'Temp HP', '8 shows at once and is sent once', t3 === 8 && c3 === 'h_zz1:temp_hp:8' && l3 === 'ZZ Lux: 8 temporary HP sent', '8, one call', `${t3} ${c3} "${l3}"`);
  await giveTemp(dm, 5); const m4 = await toast(dm); await wait(dm, 1200);
  L.check('GV-4', 'Temp HP', '5 on top of 8: not sent, and the DM is told why', /already has 8/.test(m4) && (await calls('cf_table_hp')).length === 1, 'told, nothing sent', m4);
  await giveTemp(dm, 0); const m5 = await toast(dm);
  L.check('GV-5', 'Temp HP', '0 is refused', /1 to 999/.test(m5), 'hint', m5);
  await ctl('apply'); await settle(dm);
  await giveTemp(dm, 12); await wait(dm, 1500); await ctl('apply'); await settle(dm);
  await dm.click('#btn-undo-bar'); await wait(dm, 1500);
  const u6 = await calls('cf_table_undo'); await ctl('reverse'); await settle(dm);
  L.check('GV-6', 'Temp HP', 'Undo asks the sheet by the change\'s key', u6.length === 1 && u6[0].p_hero === 'h_zz1' && (await temp(dm, id)) === 0, 'one undo', `${u6.length} temp=${await temp(dm, id)}`);
  // Unreachable: queued, shown, damage uses it; undo before sending drops it
  await ctx.route(CF + '/**', r => r.abort());
  await giveTemp(dm, 6); await dm.click('[data-hp-delta="-5"]'); await wait(dm);
  const s7 = await dm.evaluate(id => { const t = window.__T.TokenManager.getById(id); return `${t.hp}/${t.tempHp}`; }, id);
  await ctx.unroute(CF + '/**'); await dm.evaluate(() => window.__T.CharForge.schedule(0)); await settle(dm); await settle(dm);
  const c7 = (await calls('cf_table_hp')).slice(-2).map(a => `${a.p_kind}:${a.p_amount}`).join();
  L.check('GV-7', 'Temp HP', 'Herobinder unreachable: 6 then 5 damage leaves 1 temporary HP, sent in order later', s7 === '20/1' && c7 === 'temp_hp:6,damage:5', '20/1', `${s7} ${c7}`);
  await ctl('apply'); await settle(dm);

  // XP
  await dm.click('#btn-init-xp'); await wait(dm);
  const w8 = await dm.evaluate(() => ({ rows: [...document.querySelectorAll('.xp-hero')].map(r => `${r.querySelector('span').textContent}:${r.querySelector('input').checked}:${r.querySelector('input').disabled}`).join(), focus: document.activeElement.id, dis: document.getElementById('xp-send').disabled }));
  L.check('GV-8', 'XP', 'The window ticks heroes that use XP; a milestone hero can\'t be ticked', w8.rows === 'ZZ Lux:true:false,ZZ Bors:true:false,ZZ Mira:false:true' && w8.focus === 'xp-amount' && w8.dis, 'Lux, Bors', JSON.stringify(w8));
  const sum = () => dm.evaluate(() => document.getElementById('xp-sum').textContent);
  await dm.fill('#xp-amount', '901'); const s9 = await sum();
  await dm.check('#xp-mode-each'); const s9b = await sum(); await dm.check('#xp-mode-split');
  await dm.fill('#xp-amount', '1'); const s9c = await sum(); await dm.fill('#xp-amount', 'abc'); const s9d = await sum();
  L.check('GV-9', 'XP', 'The window says what each hero gets, and why it can\'t send', s9 === '2 heroes get 450 XP each (1 left over)' && s9b === '2 heroes get 901 XP each' && /Too little/.test(s9c) && /whole number/.test(s9d), 'sums', [s9, s9b, s9c, s9d].join(' | '));
  await dm.fill('#xp-amount', '3,400'); await dm.fill('#xp-note', 'Goblin <b>ambush</b>'); await dm.click('#xp-send'); await wait(dm, 1500);
  const c10 = (await calls('cf_table_xp')).map(a => `${a.p_hero}:${a.p_amount}:${a.p_note}`).join();
  const l10 = await bar(dm), log10 = await dm.evaluate(() => document.body.textContent.includes('ZZ Lux, ZZ Bors: 1,700 XP each (Goblin <b>ambush</b>)'));
  L.check('GV-10', 'XP', '3,400 split: 1,700 each with the note, once, and in the log as plain text', c10 === 'h_zz1:1700:Goblin <b>ambush</b>,h_zz2:1700:Goblin <b>ambush</b>' && l10 === '2 heroes: 1,700 XP each sent' && log10, 'two calls', `${c10} "${l10}" log=${log10}`);
  await settle(dm); await dm.click('#btn-undo-bar'); await wait(dm, 1500);
  const u11 = (await calls('cf_table_undo')).slice(1).map(a => a.p_hero).join();
  L.check('GV-11', 'XP', 'One Undo takes it back from both heroes', u11 === 'h_zz1,h_zz2', 'both', u11);
  await dm.click('#btn-init-xp'); await dm.uncheck('[data-xp-hero="h_zz2"]'); await dm.fill('#xp-amount', '50'); await dm.keyboard.press('Enter'); await settle(dm);
  await dm.click('#btn-init-xp'); await wait(dm);
  const r12 = await dm.evaluate(() => document.querySelector('.xp-hero small').textContent);
  const mark = await dm.evaluate(() => (document.getElementById('tok-cf-wait') || {}).textContent || '');
  L.check('GV-12', 'XP', 'XP waiting for a closed sheet shows in the window, not as an HP change', r12 === 'Level 350 XP waiting for the sheet' && mark === '', '50 waiting', `"${r12}" mark="${mark}"`);
  await dm.keyboard.press('Escape'); await wait(dm);
  L.check('GV-13', 'XP', 'Escape closes the window', !(await seen(dm, '#xp-modal .rp-card')), 'closed', '');

  // A Co-DM: temporary HP, no XP
  await dm.evaluate(c => window.__T.OnlineRoom.hostRoom(c), CODE); await wait(dm, 900);
  const A = await openPage(await L.newContext(b), '#room=' + CODE); await wait(A, 2500);
  const num = await A.evaluate(() => window.__T.CoDm.me.num);
  await dm.evaluate(() => window.__T.OnlineRoom.openModal('host')); await wait(dm);
  const key = await dm.evaluate(n => window.__T.OnlineRoom.connections.find(c => c.__num === n).__key, num);
  await dm.click(`[data-codm-make="${key}"]`); await wait(dm, 900);
  await dm.evaluate(() => window.__T.OnlineRoom.closeModal());
  await A.waitForFunction(() => window.__T.CoDm.isCoDmClient(), null, { timeout: 5000 }).catch(() => {});
  const aSel = (tid) => A.evaluate(tid => { const T = window.__T, t = T.State.tokens.find(t => t.id === tid), z = T.State.camera.zoom; T.State.camera.x = T.Viewport.width / 2 - t.x * z; T.State.camera.y = T.Viewport.height / 2 - t.y * z; T.SelectionManager.setSelection('tokens', [tid]); T.UI.updateTokenQuickBar(); }, tid);
  await aSel(id); await wait(A, 500);
  const a14 = [await seen(A, '#qbar-codm-temp'), await seen(A, '#btn-init-xp'), await A.evaluate(id => { const t = window.__T.State.tokens.find(t => t.id === id); return [t.cfHero, t.tempHp].filter(Boolean).length; }, id)];
  const n14 = (await calls('cf_table_hp')).length;
  await A.fill('#qbar-codm-amt', '9'); await A.click('#qbar-codm-temp'); await settle(dm);
  const c14 = (await calls('cf_table_hp')).slice(n14).map(a => `${a.p_kind}:${a.p_amount}`).join(), l14 = await bar(A);
  L.check('GV-14', 'Co-DM', 'A Co-DM gives a hero temporary HP and can undo it; no XP button, and nothing private is sent to them', a14[0] && !a14[1] && a14[2] === 0 && c14 === 'temp_hp:9' && /9 temporary HP/.test(l14), 'temp_hp:9', `${a14} ${c14} "${l14}"`);
  await A.click('#btn-undo-bar'); await settle(dm);
  L.check('GV-15', 'Co-DM', 'Their Undo takes it back', (await calls('cf_table_undo')).length === 4 && (await temp(dm, id)) < 9, 'undone', `${(await calls('cf_table_undo')).length} ${await temp(dm, id)}`);

  // Looks: desktop, tablet, phone
  for (const [w, h, touch] of [[1440, 900, false], [1024, 768, true], [390, 844, true]]) {
    const c = await L.newContext(b, { viewport: { width: w, height: h }, hasTouch: touch, storageState: await ctx.storageState() });
    const p = await openPage(c); await settle(p);
    await p.evaluate(() => { const m = document.getElementById('prompt-modal'); if (m && m.classList.contains('visible')) document.getElementById('btn-prompt-cancel').click(); });
    await initPanel(p);
    const at = await p.evaluate(() => { const e = document.getElementById('btn-init-xp'), r = e.getBoundingClientRect(); return e.offsetParent !== null && r.right <= innerWidth && r.left >= 0; });
    await p.screenshot({ path: `shots/give-init-${w}.png` });
    await p.evaluate(() => document.getElementById('btn-init-xp').click()); await wait(p);
    await p.fill('#xp-amount', '1350');
    const fit = await p.evaluate(() => { const r = document.querySelector('#xp-modal .rp-card').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth; });
    await p.screenshot({ path: `shots/give-xp-${w}.png` });
    L.check(`GV-L${w}`, 'Look', `Give XP fits at ${w} px`, at && fit && !p.__errs.length, 'fits', `button=${at} window=${fit} ${p.__errs}`);
    await c.close();
  }
  await select(dm, id); await dm.screenshot({ path: 'shots/give-panel.png' });
  L.check('GV-E', 'Errors', 'No page errors', !dm.__errs.length && !A.__errs.length, 'none', [...dm.__errs, ...A.__errs].join());
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
