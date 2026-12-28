const L = require('./lib.js'); const { check, setPass } = L; setPass('1');
(async () => {
  const b = await L.chromium.launch(); const ctx = await L.newContext(b);
  const dm = await L.open(ctx, '', 'DM'); const pl = await L.open(ctx, '#player', 'Player'); await pl.waitForTimeout(1200);
  const id = await dm.evaluate(() => { const T = window.__T; const t = T.TokenManager.createToken({ type: 'monster', name: 'Troll', x: 315, y: 175, hp: 20, maxHp: 20 }); T.UI.setLayer('tokens', { openInspector: true }); return t.id; });
  const setHp = async (v) => { await dm.evaluate((id) => { const T = window.__T; T.SelectionManager.setSelection('tokens', [id]); T.UI.renderInspector(); }, id); await dm.fill('#tok-hp', v); await dm.press('#tok-hp', 'Enter'); await dm.waitForTimeout(1300); };
  await setHp('-11'); await setHp('-9'); await setHp('+4'); await setHp('+16');
  const plLog = await pl.evaluate(() => window.__T.TableChat.entries.filter(e => /^Troll/.test(e.text)).map(e => e.text));
  const dmLog = await dm.evaluate(() => window.__T.TableChat.entries.filter(e => /^Troll/.test(e.text)).map(e => e.text));
  const want = ['Troll took 11 damage (Healthy)', 'Troll took 9 damage — DOWN!', 'Troll healed 4 HP (Bloodied)', 'Troll healed 16 HP (Healthy)'];
  check('P1-hpStates', 'HP log', 'Player log health states: 20→9 Healthy, →0 DOWN, →4 Bloodied, →20 Healthy', JSON.stringify(plLog) === JSON.stringify(want), JSON.stringify(want), JSON.stringify(plLog), { severity: 'High', source: 'user decision (health state)' });
  check('P1-hpStates-dm', 'HP log', 'DM log keeps exact HP for the same changes', dmLog.length === 4 && dmLog.every(t => /\d+\/20 HP/.test(t)), 'exact x/20 HP', JSON.stringify(dmLog), { severity: 'Medium', source: 'user decision' });
  // Players: three states in the data, no bar on the map, blood at 30% or less. The DM keeps the bar.
  const look = (p) => p.evaluate((id) => { const T = window.__T, R = T.Renderer, t = T.State.tokens.find(t => t.id === id); if (!t) return null; let blood = 0; const o = R.drawBloodied; R.drawBloodied = function (...a) { blood++; return o.apply(this, a); }; R.draw(); R.drawBloodied = o; return { hp: t.hp, max: t.maxHp, bar: R.showsHpBar(t), blood: blood > 0 }; }, id);
  await dm.evaluate(() => { window.__T.State.lighting.enabled = false; });   // so the players see it wherever it stands
  const rows = [];
  for (const hp of [20, 7, 6, 1, 0, 19]) {
    await setHp(String(hp)); await pl.waitForTimeout(900);
    rows.push([hp, await dm.evaluate((id) => window.__T.State.tokens.find(t => t.id === id).hp, id), await look(dm), await look(pl)]);
  }
  const st = (hp) => hp <= 0 ? 0 : hp <= 6 ? 30 : 100;
  check('P1-hpStates-data', 'Leak', 'Players get 100, 30 or 0 of 100 for a monster (20 max; bloodied at 6)', rows.every(([hp, now, , p]) => now === hp && p && p.hp === st(hp) && p.max === 100), '100/100/30/30/0/100', JSON.stringify(rows), { severity: 'High' });
  check('P1-hpStates-look', 'Map', 'No monster health bar for players, the DM keeps it; blood on both at 30% or less, not when down', rows.every(([hp, , d, p]) => d.bar && !p.bar && d.blood === (st(hp) === 30) && p.blood === d.blood), 'as described', JSON.stringify(rows), { severity: 'High' });
  L.save('hpstates'); await b.close();
})();
