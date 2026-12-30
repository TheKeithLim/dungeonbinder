// The arrow and fade that say "there is more below", in every panel that scrolls (MoreBelow).
const L = require('./lib.js');
const chk = (id, what, ok, got) => L.check(id, 'More below', what, ok, '', typeof got === 'string' ? got : JSON.stringify(got));
const wait = (p, ms) => p.waitForTimeout(ms);
const SIZES = [['390x640', { viewport: { width: 390, height: 640 }, hasTouch: true, isMobile: true }], ['844x390', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }], ['1280x650', { viewport: { width: 1280, height: 650 } }]];
const page = async (b, opts, hash = '', o = {}) => { const cx = await L.newContext(b, { plainStart: true, ...opts, ...o }); const p = await L.open(cx, hash, 'P'); p.__ctx = cx; return p; };
const CONTROLS = 'button, a[href], input, select, textarea, [role="button"], [data-collapse-card], .token-row';
// What a panel shows now. `left` is what stays below the panel at its full height
const look = (p, sel) => p.evaluate(({ sel, CONTROLS }) => {
  const e = [...document.querySelectorAll(sel)].find(x => x.getClientRects().length); if (!e) return null;
  const strip = e.classList.contains('has-below') ? 44 : 0, s = e.nextElementSibling, on = Boolean(s && s.classList.contains('more-below') && s.getClientRects().length), out = { on, strip, top: Math.round(e.scrollTop), h: e.offsetHeight, over: e.scrollHeight - e.clientHeight - strip, left: Math.round(e.scrollHeight - e.clientHeight - strip - e.scrollTop) };
  if (!on) return out;
  const k = s.querySelector('button'), q = k.getBoundingClientRect(), r = e.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2;
  out.btn = [q.width, q.height]; out.name = k.getAttribute('aria-label'); out.free = k.contains(document.elementFromPoint(x, y)); out.fits = Math.abs(q.bottom - r.bottom) < 2 && q.bottom <= innerHeight + 1; out.at = [x, y];
  // Beside the arrow and in the fade: presses reach the panel, never the sign; and no control is under the arrow
  const side = document.elementFromPoint(r.left + 12, y), fade = document.elementFromPoint(x, q.top - 8); out.under = [side, fade].map(n => n && (n.id || n.className || n.tagName)); out.through = [side, fade].every(n => n && !n.closest('.more-below') && e.contains(n));
  out.covered = [...e.querySelectorAll(CONTROLS)].filter(c => { const b = c.getBoundingClientRect(), hit = b.width && b.bottom > q.top + 1 && b.top < q.bottom && b.right > q.left && b.left < q.right; if (!hit) return false; k.style.visibility = 'hidden'; const n = document.elementFromPoint(x, Math.max(b.top, q.top) + 2); k.style.visibility = ''; return c.contains(n); }).length;
  return out;
}, { sel, CONTROLS });
const press = (p, at, touch) => touch ? p.touchscreen.tap(at[0], at[1]) : p.mouse.click(at[0], at[1]);
// Presses to the end, back up, and the last control in reach
async function panel(p, id, name, sel, touch) {
  await p.evaluate(() => window.__T.UI.hideToast()); await wait(p, 420); const a = await look(p, sel); if (!a) return { name, gone: true };
  if (a.over <= 16 || a.h < (/tabs-scroll|feed/.test(sel) ? 160 : 90)) return { name, fits: true, ok: !a.on, a };
  const bad = []; if (!a.on) return { name, ok: false, bad: ['no arrow'], a };
  if (a.btn.some(v => v < 44) || !a.name || !a.free || !a.fits || !a.through || a.covered) bad.push(['first', a]);
  if (process.env.BELOW_SHOTS) await p.screenshot({ path: `${L.S}/shots/below-${id}-${name.replace(/\W+/g, '-')}.png` });
  let now = a, n = 0;
  while (now.on && n++ < 40) { const was = now.top; await press(p, now.at, touch); await p.waitForFunction(({ sel, was }) => { const e = [...document.querySelectorAll(sel)].find(x => x.getClientRects().length); return !e || e.scrollTop > was + 20 || !e.classList.contains('has-below'); }, { sel, was }, { timeout: 2000 }).catch(() => {}); await wait(p, 380);
    const next = await look(p, sel); if (!next) { bad.push('the press closed it'); break; } if (next.on && next.top < was + 40) { bad.push(['stuck', was, next.top]); break; } if (next.on && (next.covered || !next.through)) bad.push(['later', next]); now = next; }
  if (now.on || now.strip || now.left > 16) bad.push(['end', now]);
  const last = await p.evaluate(({ sel, CONTROLS }) => { const e = [...document.querySelectorAll(sel)].find(x => x.getClientRects().length); if (!e) return null; e.scrollTop = e.scrollHeight; const c = [...e.querySelectorAll(CONTROLS)].filter(x => x.getClientRects().length && !x.disabled && getComputedStyle(x).opacity !== '0' && ![x.closest('.tchat-feed, .token-list')].some(q => q && q !== e && q.scrollHeight > q.clientHeight + 2)).sort((x, y) => x.getBoundingClientRect().bottom - y.getBoundingClientRect().bottom).pop(); if (!c) return true; const r = c.getBoundingClientRect(), n = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return Boolean(n) && (c.contains(n) || n.contains(c)) && r.bottom <= e.getBoundingClientRect().bottom + 1; }, { sel, CONTROLS });
  if (!last) bad.push('last control out of reach');
  await p.evaluate((sel) => { const e = [...document.querySelectorAll(sel)].find(x => x.getClientRects().length); if (e) e.scrollTop = 0; }, sel); await wait(p, 200); const up = await look(p, sel); if (!up || !up.on) bad.push('not back at the top');
  return { name, ok: !bad.length, bad, taps: n };
}
const tell = (id, what, list) => { const shown = list.filter(x => !x.fits && !x.gone); console.log(`  ${id} scroll: ${shown.map(x => x.name).join(', ')} | fit: ${list.filter(x => x.fits).map(x => x.name).join(', ')} | not there: ${list.filter(x => x.gone).map(x => x.name).join(', ')}`); chk(id, what, shown.length > 0 && list.every(x => x.gone || x.ok), list.filter(x => !x.gone && !x.ok)); };

async function size(b, name, opts) {
  const touch = Boolean(opts.hasTouch), p = await page(b, opts), list = [], errs = []; p.on('pageerror', e => errs.push(e.message)); const add = async (n, sel) => list.push(await panel(p, name, n, sel, touch));
  const v = await page(b, opts, '', { keepBook: true }); list.push(await panel(v, name, 'First visit', '.first-visit', touch)); await v.__ctx.close();
  await p.evaluate(() => window.__T.MapManager.loadSampleDungeon()); await wait(p, 900);
  await add('Tools', '.leftbar');
  const go = (g) => p.evaluate((g) => { const U = window.__T.UI; U.go(g); U.setInspectorCollapsed(false); }, g);
  await p.evaluate(() => { const T = window.__T; T.UI.go('move'); T.SelectionManager.setSelection('tokens', [T.State.tokens[0].id]); T.UI.renderInspector(); T.UI.setInspectorCollapsed(false); }); await add('A hero', '#inspector-body');
  await p.evaluate(() => window.__T.SelectionManager.clear('tokens'));
  for (const g of ['home', 'add', 'walls', 'light', 'draw', 'shapes', 'ground', 'furniture', 'notes', 'map', 'grid']) { await go(g); await add(g, '#inspector-body'); await add(g + ' settings', '#tool-settings'); }
  for (const g of ['measure', 'save', 'help']) { await go(g); await add(g, `.static-page[data-static="${g}"]`); }
  await p.evaluate(() => { const U = window.__T.UI; U.go('move'); U.toggleMore(true); }); await add('More Tools', '#more-tools');
  await p.evaluate(() => { const T = window.__T; T.UI.toggleMore(false); for (let i = 0; i < 9; i++) T.SceneManager.scenes.push({ ...T.SceneManager.scenes[0], id: 'x' + i, name: 'Map ' + i }); T.SceneManager.renderTabs?.(); T.UI.toggleMaps(true); }); await add('Your Maps', '.scene-tabs-scroll');
  await p.evaluate(() => { const T = window.__T; T.UI.toggleMaps(false); T.SceneManager.scenes = T.SceneManager.scenes.filter(s => !/^x\d$/.test(s.id)); T.UI.setDiceChat(true); document.getElementById('dice-others').hidden = false; for (let i = 0; i < 30; i++) T.TableChat.logEvent('Line ' + i); }); await wait(p, 200);
  await p.evaluate(() => { document.querySelector('.tchat-feed').scrollTop = 0; document.getElementById('dicechat').scrollTop = 0; }); await add('Dice and Chat', '#dicechat'); await p.evaluate(() => { document.getElementById('dicechat').scrollTop = 9999; document.querySelector('.tchat-feed').scrollTop = 0; }); await add('Chat', '.tchat-feed');
  await p.evaluate(() => { const T = window.__T; T.UI.setDiceChat(false); T.InitiativeTracker.addTokens(T.State.tokens.concat(T.State.tokens.map((t, i) => ({ ...t, id: 'f' + i, name: 'F' + i })))); T.InitiativeTracker.toggle(true); }); await add('Turn Order', '#init-panel .float-panel-body');
  await p.evaluate(() => { const T = window.__T; T.InitiativeTracker.toggle(false); T.UI.toggleShortcutsModal(true); }); await add('Keyboard Keys', '#shortcuts-modal .modal-body');
  await p.evaluate(() => { const T = window.__T; T.UI.toggleShortcutsModal(false); T.OnlineRoom.openModal('host'); }); await add('Invite', '#room-modal .modal-body');
  await p.evaluate(() => window.__T.OnlineRoom.closeModal());
  tell(`MB-1-${name}`, `DM at ${name}: every panel that scrolls shows it, each tap goes on, it goes at the end, covers nothing and comes back; none where all fits`, list);
  chk(`MB-2-${name}`, `At ${name}: no page errors`, !errs.length, errs.slice(0, 3)); await p.__ctx.close();
}

// A Player's My Hero and Help, in a room
async function player(b, name, opts) {
  const dm = await page(b, SIZES[2][1]); await dm.evaluate(() => window.__T.MapManager.loadSampleDungeon()); await wait(dm, 900); const code = `BELO-${name.slice(0, 3)}-K7QM`; await dm.evaluate((c) => window.__T.OnlineRoom.hostRoom(c), code); await wait(dm, 700);
  const a = await page(b, opts, '#room=' + code, { nameWindow: true }), touch = Boolean(opts.hasTouch), list = []; await wait(a, 1500); await a.fill('#rp-name-input', 'Mira'); await a.click('#rp-join'); await wait(a, 1500);
  await a.evaluate(() => window.__T.UI.toggleMore(true)); list.push(await panel(a, 'P' + name, 'My Hero', '#more-tools', touch)); const still = await a.evaluate(() => !document.getElementById('more-tools').hidden);
  await a.evaluate(() => { const U = window.__T.UI; U.toggleMore(false); U.go('help'); }); list.push(await panel(a, 'P' + name, 'Help', '.static-page[data-static="help"]', touch));
  tell(`MB-3-${name}`, `A Player at ${name}: My Hero and Help the same way, and a tap on the arrow closes nothing`, list); chk(`MB-3b-${name}`, 'My Hero stayed open', still, still); await dm.__ctx.close(); await a.__ctx.close();
}

async function changes(b) {
  const p = await page(b, SIZES[2][1]); await p.evaluate(() => window.__T.MapManager.loadSampleDungeon()); await wait(p, 900); const at = async (sel) => { await wait(p, 350); const r = await look(p, sel); return r && { on: r.on, over: r.over }; };
  const go = (g) => p.evaluate((g) => window.__T.UI.go(g), g), fold = (on) => p.evaluate((on) => document.querySelectorAll('#inspector-body .card').forEach(c => c.classList.toggle('collapsed', on)), on);
  await go('light'); await fold(false); const open = await at('#inspector-body'); await fold(true); const shut = await at('#inspector-body'); await fold(false); const again = await at('#inspector-body');
  chk('MB-4', 'Closing the parts of a page takes it away, opening them brings it back', open.on && !shut.on && again.on, { open, shut, again });
  await p.setViewportSize({ width: 1280, height: 1600 }); const tall = await at('#inspector-body'); await p.setViewportSize({ width: 1280, height: 500 }); const low = await at('#inspector-body');
  chk('MB-5', 'It follows the size of the window', !tall.on && low.on, { tall, low });
  await go('route'); await wait(p, 300); const none = await p.evaluate(() => [...document.querySelectorAll('.rightbar .more-below')].filter(e => e.getClientRects().length).length); await go('help'); const help = await at('.static-page[data-static="help"]'); await p.fill('#help-search', 'torch'); await wait(p, 300); const found = await at('.static-page[data-static="help"]');
  chk('MB-6', 'Another page shows its own; Help follows its list of answers', none === 0 && help.on && found.on === found.over > 16, { none, help, found });
  // The end from the keyboard, and typing isn't interrupted by a press on the arrow
  await p.fill('#help-search', ''); await wait(p, 300); await p.focus('#help-search'); const r = await look(p, '.static-page[data-static="help"]'); await p.mouse.click(...r.at); await wait(p, 500); const kept = await p.evaluate(() => [document.activeElement.id, document.querySelector('.static-page[data-static="help"]').scrollTop]);
  chk('MB-7', 'A press on the arrow leaves the field being typed in alone', kept[0] === 'help-search' && kept[1] > 40, kept); await p.__ctx.close();
  // Less motion: there at once
  const q = await page(b, { ...SIZES[2][1], reducedMotion: 'reduce' }); await q.evaluate(() => { window.__T.MapManager.loadSampleDungeon(); window.__T.UI.go('help'); }); await wait(q, 900);
  const jump = await q.evaluate(() => { const e = document.querySelector('.static-page[data-static="help"]'); e.nextElementSibling.querySelector('button').click(); return [e.scrollTop, e.clientHeight, e.scrollHeight - e.clientHeight]; });
  chk('MB-8', 'With less motion the next part is there at once', jump[0] > Math.min(jump[1] * 0.7, jump[2] - 60) && jump[0] <= jump[1], jump); await q.__ctx.close();
  // A finger that starts on the arrow and slides
  const f = await page(b, SIZES[0][1]); await f.evaluate(() => { window.__T.MapManager.loadSampleDungeon(); window.__T.UI.go('help'); window.__T.UI.setInspectorCollapsed(false); }); await wait(f, 1000); const s = await look(f, '.static-page[data-static="help"]'), c = await f.__ctx.newCDPSession(f), t = (type, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: y === null ? [] : [{ x: s.at[0], y }] });
  await t('touchStart', s.at[1]); for (let i = 1; i <= 6; i++) await t('touchMove', s.at[1] - i * 15); await t('touchEnd', null); await wait(f, 500); const slid = (await look(f, '.static-page[data-static="help"]')).top;
  chk('MB-9', 'A finger that starts on the arrow slides the page, no more', slid > 60 && slid < 110, slid); await f.__ctx.close();
}
(async () => {
  const b = await L.chromium.launch(); L.setPass('below'); const go = async (n, f) => { try { await f(); } catch (e) { chk(`MB-${n}-crash`, 'Ran to its end', false, String(e.stack).slice(0, 600)); } };
  await Promise.all([...SIZES.map(([n, o]) => go(n, () => size(b, n, o))), ...SIZES.map(([n, o]) => go('P' + n, () => player(b, n, o))), go('changes', () => changes(b))]);
  await b.close(); L.save('below');
})().catch(e => { console.error(e); process.exit(1); });
