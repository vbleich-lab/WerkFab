// 2D adaptive, "open pocket": an open chain is a wall of the part, the stock on its free side is cleared and the
// cutter comes in from outside the stock. Run: node tools/test-openpocket.mjs
import './lib/node-env.mjs';
const { partBodies, testProject, BOSS } = await import('./lib/testpart.mjs');
const cam = await import('../js/cam.js');
const ok = (n, c, x = '') => { console.log((c ? 'OK   ' : 'FEHL ') + n + (x === '' ? '' : '  ' + x)); if (!c) process.exitCode = 1; };

const bodies = partBodies();
const run = (open, side, extra = {}) => {
  const p = testProject();
  // the plane of the plate (z = 10): the foot of the boss
  p.features.push({ id: 'skOpen', type: 'sketch', name: 'Konturauswahl', plane: p.features.find(f => f.id === 'skPocket').plane, entities: extra.ents || [], camOpen: open, camOpenSide: side, camKeep: extra.keep });
  p.cam.ops = [{ id: 'o1', name: 'offen', setup: 'S1', enabled: true, type: 'adaptive', tool: 'T1', sketch: 'skOpen', entities: [], stockToLeave: 0.3, stepdown: 6, stepover: 0.3, ...(extra.op || {}) }];
  const g = cam.generateSetup(p, bodies, p.cam.setups[0], null, null), r = g.results.get('o1');
  const tool = (p.cam.tools || p.tools || []).find(t => t.id === 'T1') || g.tools?.find?.(t => t.id === 'T1');
  // feed moves in the part's coordinates (the setup's origin is a corner of the stock)
  const T = g.T, pts = (r?.moves || []).filter(m => m.t !== 'r' && Number.isFinite(m.x)).map(m => (T?.toModel ? T.toModel([m.x, m.y, m.z]) : [m.x, m.y, m.z]));
  return { p, g, r, pts, tool };
};

// the right wall of the boss: x = 38, from y = 15 to 55; the boss lies to the left of the chain (direction +y)
const x0 = BOSS.x + BOSS.w;
{
  const { r, pts, g, tool } = run([[[x0, BOSS.y], [x0, BOSS.y + BOSS.h]]], ['R']);
  if (r?.error || !pts.length) ok('Offene Tasche erzeugt Bahnen', false, r?.error || 'keine Bewegungen');
  else {
    const R = (tool?.dia || 0) / 2, st = g.stock, xs = pts.map(q => q[0]);
    ok('Offene Tasche erzeugt Bahnen', pts.length > 50, `${pts.length} Vorschubpunkte, Fräser Ø${tool?.dia}`);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    ok('Die Wand bleibt stehen: kein Punkt näher als Radius + Aufmaß an der Kontur', R > 0 && minX >= x0 + R + 0.3 - 0.02, `kleinstes x ${minX.toFixed(3)}, Grenze ${(x0 + R + 0.3).toFixed(3)}`);
    ok('Der Fräser kommt von außerhalb des Rohteils', maxX > st.maxX + 0.5, `größtes x ${maxX.toFixed(2)}, Rohteil bis ${st.maxX}`);
    ok('Geräumt wird über die ganze Breite des Rohteils (die Kontur gilt verlängert)', Math.min(...pts.map(q => q[1])) < st.minY + R && Math.max(...pts.map(q => q[1])) > st.maxY - R);
    ok('Tiefe: bis auf die Ebene der Kontur', Math.abs(Math.min(...pts.map(q => q[2])) - 10) < 1e-6, `tiefstes z ${Math.min(...pts.map(q => q[2])).toFixed(3)}`);
  }
}
{
  // the other side: the same chain, cleared to its left – everything stays left of the wall
  const { r, pts, tool } = run([[[x0, BOSS.y], [x0, BOSS.y + BOSS.h]]], ['L']);
  const R = (tool?.dia || 0) / 2;
  ok('Andere Seite: geräumt wird links der Kontur', !r?.error && pts.length > 50 && Math.max(...pts.map(q => q[0])) <= x0 - R - 0.3 + 0.02, r?.error || `größtes x ${Math.max(...pts.map(q => q[0])).toFixed(3)}`);
}
{
  // a chain with a corner (an L): the inside of the corner is not cut
  const L = [[60, 0], [60, 40], [120, 40]];
  const { r, pts, tool } = run([L], ['R']);
  const R = (tool?.dia || 0) / 2 + 0.3;
  const dist = q => Math.min(...L.slice(1).map((b, i) => { const a = L[i], dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(q[0] - a[0] - u * dx, q[1] - a[1] - u * dy); }));
  const near = pts.length ? Math.min(...pts.map(dist)) : 0;
  ok('Kontur mit Ecke: Abstand zur ganzen Kontur gehalten, nur die freie Seite geräumt', !r?.error && pts.length > 50 && near >= R - 0.02 && pts.every(q => q[0] > 60 && q[1] < 40), r?.error || `kleinster Abstand ${near.toFixed(3)}, Grenze ${R.toFixed(3)}`);
}
{
  // something of the part that stands higher on the free side (here: a block 80…100 × 30…50) is left alone
  const K = [[80, 30], [100, 30], [100, 50], [80, 50]];
  const { r, pts, tool } = run([[[x0, BOSS.y], [x0, BOSS.y + BOSS.h]]], ['R'], { keep: [K] });
  const R = (tool?.dia || 0) / 2 + 0.3;
  const dBox = q => Math.hypot(Math.max(80 - q[0], 0, q[0] - 100), Math.max(30 - q[1], 0, q[1] - 50));
  const near = pts.length ? Math.min(...pts.map(dBox)) : 0;
  ok('Höher stehende Teile auf der freien Seite bleiben stehen', !r?.error && pts.length > 50 && near >= R - 0.02 && near < R + 1, r?.error || `kleinster Abstand ${near.toFixed(3)}, Grenze ${R.toFixed(3)}`);
}
{
  const { r } = run([[[300, 0], [300, 80]]], ['R']);
  ok('Kontur neben dem Rohteil: klare Meldung', /Offene Tasche/.test(r?.error || ''), r?.error || 'keine Meldung');
}
