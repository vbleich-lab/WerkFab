// Adaptive clearing: the passes follow the material front exactly (straight along a straight edge), and nothing
// is cut where there is no stock beside the part. Run: node tools/test-adaptive.mjs
import './lib/node-env.mjs';
const { partBodies, testProject, POCKET } = await import('./lib/testpart.mjs');
const cam = await import('../js/cam.js');
const ok = (n, c, x = '') => { console.log((c ? 'OK   ' : 'FEHL ') + n + (x === '' ? '' : '  ' + x)); if (!c) process.exitCode = 1; };

const bodies = partBodies();
const run = (op, setup = {}) => {
  const p = testProject();
  Object.assign(p.cam.setups[0], setup);
  p.cam.ops = [{ id: 'o1', name: 'adaptiv', setup: 'S1', enabled: true, tool: 'T1', stepdown: 6, stepover: 0.3, ...op }];
  const g = cam.generateSetup(p, bodies, p.cam.setups[0], null, null), r = g.results.get('o1');
  const tool = g.tools?.find?.(t => t.id === 'T1') || (p.cam.tools || []).find(t => t.id === 'T1');
  // feed moves as segments in the part's coordinates
  const M = q => (g.T?.toModel ? g.T.toModel([q.x, q.y, q.z]) : [q.x, q.y, q.z]);
  const segs = [];
  let prev = null;
  for (const m of r?.moves || []) {
    if (!Number.isFinite(m.x)) continue;
    if (prev && m.t !== 'r') segs.push([M(prev), M(m)]);
    prev = m;
  }
  return { g, r, segs, tool };
};
const flat = (segs, z) => segs.filter(([a, b]) => Math.abs(a[2] - z) < 1e-3 && Math.abs(b[2] - z) < 1e-3);
const len = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);

{
  // adaptive 3D roughing with stock all around: on the level above the plate (z = 11) the tool works inwards from
  // the outline of the stock – straight passes parallel to its edges
  const { r, segs, g, tool } = run({ type: 'rough3d', strategy: 'adaptive' });
  const R = tool.dia / 2, st = g.stock;
  const lv = flat(segs, 11), long = lv.filter(s => len(s) >= 30);
  ok('Adaptives Schruppen erzeugt Bahnen', !r?.error && lv.length > 50, r?.error || `${lv.length} Vorschubwege auf z = 11`);
  const skew = long.map(([a, b]) => Math.min(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])));
  ok('Entlang der geraden Rohteilkante laufen die Bahnen gerade (ein Satz je Bahn, achsparallel)', skew.filter(d => d < 0.005).length >= 40 && skew.filter(d => d >= 0.005).length <= 0.1 * long.length, `${long.length} lange Wege, davon ${skew.filter(d => d >= 0.005).length} schräg (Verbindungswege): ${skew.filter(d => d >= 0.005).map(d => d.toFixed(2)).join(" ")}`);
  // the passes lie the radial width apart
  const ys = [...new Set(long.filter(([a, b]) => Math.abs(b[1] - a[1]) < 0.005 && a[1] < 10).map(([a]) => +a[1].toFixed(2)))].sort((a, b) => a - b);
  const gaps = ys.slice(1).map((y, i) => y - ys[i]), ae = tool.dia * 0.3;
  ok('Abstand der Bahnen = radiale Zustellung', gaps.length >= 3 && gaps.every(d => Math.abs(d - ae) < 0.05), `Abstände ${gaps.map(d => d.toFixed(2)).join(' ')}, Zustellung ${ae.toFixed(2)}`);
  // no pass through the air far outside the stock
  const far = Math.max(...segs.flatMap(([a, b]) => [a, b]).map(q => Math.max(st.minX - q[0], q[0] - st.maxX, st.minY - q[1], q[1] - st.maxY)));
  ok('Kein Umlauf in der Luft neben dem Rohteil', far <= R + 1, `weitester Vorschubpunkt ${far.toFixed(2)} mm neben dem Rohteil, Radius ${R}`);
  const low = flat(segs, 0);
  ok('Mit Rohteil neben dem Teil wird der Rand der Platte geräumt', low.length > 4, `${low.length} Vorschubwege auf z = 0`);
}
{
  // the stock ends at the part (no side offset): beside the plate there is nothing to cut
  const { r, segs } = run({ type: 'rough3d', strategy: 'adaptive' }, { marginSide: 0 });
  const below = segs.filter(([a, b]) => Math.min(a[2], b[2]) < 9.9 && !(Math.max(a[0], b[0]) > POCKET.x - 1 && Math.min(a[0], b[0]) < POCKET.x + POCKET.w + 1 && Math.max(a[1], b[1]) > POCKET.y - 1 && Math.min(a[1], b[1]) < POCKET.y + POCKET.h + 1));
  const outside = below.filter(([a, b]) => [a, b].some(q => q[0] < 0.5 || q[1] < 0.5 || q[0] > 119.5 || q[1] > 79.5));
  ok('Rohteil = Bauteil: neben der Platte wird nichts bearbeitet', !r?.error && outside.length === 0, r?.error || `${outside.length} Vorschubwege neben der Platte unterhalb ihrer Oberseite`);
  ok('… darüber, wo Rohteil steht, wird geräumt', flat(segs, 11).length > 50);
}
{
  // 2D adaptive in a closed pocket: rings from the helix outwards, then arcs; no crumbs chased in small steps
  const { r, segs, tool } = run({ type: 'adaptive', sketch: 'skPocket', entities: 'all', stockToLeave: 0.3 });
  const R = tool.dia / 2 + 0.3;
  const z = Math.min(...segs.map(([a]) => a[2])), lv = flat(segs, z);
  const inside = lv.every(([a, b]) => [a, b].every(q => q[0] >= POCKET.x + R - 0.02 && q[0] <= POCKET.x + POCKET.w - R + 0.02 && q[1] >= POCKET.y + R - 0.02 && q[1] <= POCKET.y + POCKET.h - R + 0.02));
  ok('2D-Adaptiv in der Tasche: die Wand bleibt stehen', !r?.error && lv.length > 30 && inside, r?.error || `${lv.length} Vorschubwege`);
  const total = lv.reduce((a, s) => a + len(s), 0), area = (POCKET.w - 2 * R) * (POCKET.h - 2 * R);
  ok('Weg im Verhältnis zur Fläche (keine Krümeljagd)', total < 2.2 * (area / (tool.dia * 0.3)) + 2 * (POCKET.w + POCKET.h), `${total.toFixed(0)} mm Vorschubweg, Fläche/Zustellung ${(area / (tool.dia * 0.3)).toFixed(0)} mm`);
}
