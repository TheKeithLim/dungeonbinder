// Getting to a control in the redesigned app (December 2026). Controls moved into pages, More Tools, Your Maps and
// folded parts; the checks in the tests did not change. reachable(page) wraps click, tap, fill, check and the like:
// before the action it opens whatever the control now sits in, by pressing the app's own buttons.
const ALIAS = {
  '#btn-share-menu': '#btn-more',
  '#btn-toggle-grid': '#chk-grid-visible', '#btn-toggle-snap': '#chk-snap-grid',
  '[data-layer="map"]': 'go:map', '[data-layer="tokens"]': '[data-rail="move"]', '[data-layer="walls"]': 'go:walls', '[data-layer="fog"]': 'go:light', '[data-layer="effects"]': 'go:furniture',
  '[data-tool="select"]': '[data-rail="move"]', '[data-tool="ruler"]': 'go:measure', '[data-tool="draw"]': 'go:draw', '[data-tool="ping"]': 'go:point', '[data-tool="aoe"]': 'go:shapes',
  '[data-tool="terrain"]': 'go:ground', '[data-tool="annotate"]': 'go:notes', '[data-tool="tap-path"]': 'go:route', '[data-tool="pan"]': 'go:pan', '[data-tool="align-grid"]': 'go:grid'
};
const norm = (sel) => typeof sel === 'string' ? sel.replace(/^\.tool-btn(?=\[)/, '').replace(/^button(?=\[)/, '').replace(/'/g, '"') : sel;

// In the page: the next thing to press so that `sel` can be used, or null when it can be used now
function nextStep(sel) {
  const vis = (e) => Boolean(e) && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const dm = !document.getElementById('app-shell')?.classList.contains('player-mode');
  const phone = innerWidth <= 768;
  let el = null;
  try { el = document.querySelector(sel); } catch (_) { return null; }
  const shown = [...(() => { try { return document.querySelectorAll(sel); } catch (_) { return []; } })()].find(vis);
  if (shown) el = shown;
  const has = (q) => el && el.closest(q);
  const open = (id) => { const e = document.getElementById(id); return e && !e.hidden && vis(e); };
  if (!document.getElementById('more-tools')) return null;            // a build from before the redesign
  if (document.querySelector('.modal-backdrop.visible, .rp-modal.visible') && !has('.modal-backdrop, .rp-modal')) return null;
  const more = phone && !dm && vis(document.querySelector('[data-rail="me"]')) ? '[data-rail="me"]' : '#btn-more';
  const item = (go) => open('more-tools') ? `#more-tools [data-go="${go}"]:not(.${dm ? 'player' : 'dm'}-only)` : more;
  const page = document.getElementById('rightbar').dataset.page;
  if (!el) {
    if (!dm) return null;
    const by = [[/^#(btn-upload-map|inp-map-url|btn-load-map-url|insp-|btn-rotate|btn-toggle-video|btn-dismiss-url)/, 'map'], [/^#(btn-start-align|num-cell|rng-cell|num-off|rng-off|chk-grid|chk-snap|chk-hover|btn-reset-grid|inp-grid)/, 'grid'],
      [/draw-tool|btn-auto-trace|btn-import-uvtt|btn-clear-walls|btn-seed-walls|chk-wall|btn-obs/, 'walls'], [/^#(btn-light-|btn-fog|btn-reset-fog|btn-place-light|chk-los|rng-fog|sel-light|btn-select-light)|data-fog-shape/, 'light'],
      [/btn-add-(player|monster|custom)|bestiary|mset|btn-copy-party|btn-paste/, 'add']].find(([r]) => r.test(sel));
    if (!by) return null;
    if (by[1] === 'add') return '[data-rail="add"]';
    if (['walls', 'light'].includes(by[1]) && !phone) return `[data-rail="${by[1]}"]`;
    return item(by[1]);
  }
  // Fights: with one running, the turn order opens from the strip
  if (el.id === 'btn-toggle-init' && el.hidden) return null;
  // The turn order closes by itself once everyone has rolled
  if (dm && has('#init-panel') && !vis(el) && !open('init-panel') && !el.hidden) return vis(document.getElementById('fight-open')) ? '#fight-open' : phone ? '[data-rail="fight"]' : '#btn-toggle-init';
  if (has('#scenebar')) return vis(el) ? null : phone ? item('maps') : '#btn-maps';
  if (has('#more-tools')) return vis(el) ? null : (open('more-tools') ? null : more);
  if (dm && has('#token-quick-bar') && !vis(el)) {
    if (!document.getElementById('app-shell').classList.contains('inspector-collapsed')) return phone ? '#btn-mobile-close-inspector' : '#btn-toggle-inspector';
    return null;
  }
  if (has('#dice-others') && !vis(el) && vis(document.getElementById('btn-dice-others'))) return '#btn-dice-others';
  if (has('#tchat-options') && !vis(el) && vis(document.getElementById('btn-tchat-more'))) return '#btn-tchat-more';
  if (has('#rightbar') && !has('#dicechat') && document.getElementById('dicechat').classList.contains('open') && dm && !phone) return '#btn-close-dicechat';
  if (has('.static-page') && !vis(el)) {
    const p = has('.static-page').dataset.static;
    if (page !== p) return p === 'help' && !phone ? '[data-rail="help"]' : p === 'measure' && !phone ? '[data-rail="measure"]' : item(p);
  }
  if (has('#rightbar') && document.getElementById('app-shell').classList.contains('inspector-collapsed') && dm && !vis(el) || (phone && dm && has('#rightbar') && document.getElementById('app-shell').classList.contains('inspector-collapsed'))) {
    if (!phone) return '#btn-toggle-inspector';
    return el.closest('[data-pg="add"]') ? '[data-rail="add"]' : 'open-sheet';
  }
  const part = has('[data-pg]');
  if (part && part.hidden) {
    const p = part.dataset.pg;
    if (p === 'add') return '[data-rail="add"]';
    if (p === 'home') return '[data-rail="move"]';
    if (p === 'token') return null;
    return item(p);
  }
  const card = has('.card.collapsed');
  if (card && !el.closest('.card-title')) return `[data-collapse-card="${card.querySelector(':scope > .card-title').dataset.collapseCard}"]`;
  if (el.hidden && el.matches('.status-chip') && document.getElementById('btn-more-chips')) return '#btn-more-chips';
  return null;
}
async function reach(page, raw) {
  let sel = norm(raw);
  if (typeof sel !== 'string' || /^(text|css|xpath)=|>>/.test(sel)) {
    const m = typeof sel === 'string' && sel.match(/^(#scene-tabs-list [^>]*?|\.scene-tab[^>]*?)\s*>>/);
    if (m) await reach(page, m[1].trim());
    return raw;
  }
  const O = page.__orig;
  const redesigned = await page.evaluate(() => Boolean(document.getElementById('more-tools'))).catch(() => false);
  if (!redesigned) return raw;
  const dm = await page.evaluate(() => !document.getElementById('app-shell').classList.contains('player-mode'));
  if (ALIAS[sel] && (dm || !/grid|snap/.test(sel))) sel = ALIAS[sel];
  if (sel === '#btn-campaign-menu') sel = 'go:save';
  if (sel === '#btn-toggle-init' && await page.evaluate(() => Boolean(document.getElementById('btn-toggle-init').hidden))) sel = '#fight-open';
  const phone = await page.evaluate(() => innerWidth <= 768);
  if (phone && dm) sel = { '#btn-toggle-dice': '[data-rail="dice"]', '#btn-toggle-chat': 'go:chat', '#btn-toggle-init': '[data-rail="fight"]', '#btn-view-player': 'go:preview' }[sel] || sel;
  if (phone && !dm) sel = { '#btn-toggle-dice': '[data-rail="dice"]', '#btn-toggle-chat': '[data-rail="chat"]', '#btn-toggle-init': '#turn-banner' }[sel] || sel;
  // On a phone the sheet of someone picked opens with them (a tap on the map does the same)
  if (phone && dm && sel === '#btn-toggle-inspector' && await page.evaluate(() => { const T = window.__T, id = T.SelectionManager.getIds('tokens')[0]; if (!id || !document.getElementById('app-shell').classList.contains('inspector-collapsed')) return false; T.UI.showTokenSheet(id); T.UI.renderInspector(); return true; })) { await page.waitForTimeout(300); return '#inspector-title'; }
  if (phone && dm && sel === '#btn-toggle-inspector') sel = await page.evaluate(() => document.getElementById('app-shell').classList.contains('inspector-collapsed')) ? 'go:home' : '#btn-mobile-close-inspector';
  const press = async (s) => { if (page.__touch) await O.tap(s, { timeout: 4000 }).catch(() => O.click(s, { timeout: 4000 })); else await O.click(s, { timeout: 4000 }); await page.waitForTimeout(60); };
  const go = sel.match(/^go:(\w+)$/);
  if (go) {
    const id = go[1];
    const rail = await page.evaluate((g) => { const r = document.querySelector(`.leftbar [data-rail="${g === 'point' ? 'ping' : g}"]`); return r && r.getClientRects().length ? r.dataset.rail : null; }, id);
    if (rail) return `[data-rail="${rail}"]`;
    sel = `#more-tools [data-go="${id}"]:not(.${dm ? 'player' : 'dm'}-only)`;
  }
  for (let i = 0; i < 7; i++) {
    const step = await page.evaluate(nextStep, sel).catch(() => null);
    if (!step) break;
    if (step === 'open-sheet') { await page.evaluate(() => window.__T.UI.setInspectorCollapsed(false)); await page.waitForTimeout(260); continue; }
    await press(step);
  }
  return sel;
}
function reachable(page, { touch = false } = {}) {
  if (page.__orig) return page;
  page.__orig = {};
  page.__touch = touch;
  for (const m of ['click', 'tap', 'fill', 'check', 'uncheck', 'dblclick', 'focus', 'hover', 'selectOption', 'press', 'type', 'setChecked']) {
    page.__orig[m] = page[m].bind(page);
    page[m] = async (sel, ...a) => {
      const real = await reach(page, sel);
      const r = await page.__orig[m](real, ...a);
      // A die is picked first and rolled with the button under it
      if ((m === 'click' || m === 'tap') && /^\[data-quick-die/.test(String(real))) await page.__orig[m]('#btn-dice-go');
      return r;
    };
  }
  return page;
}
module.exports = { reachable, reach };
