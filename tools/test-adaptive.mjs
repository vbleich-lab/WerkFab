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
{
  // return moves: curved instead of a straight line back, and lifted by the "Abhebhöhe" on the way
  const { r, segs, tool } = run({ type: 'adaptive', sketch: 'skPocket', entities: 'all', stockToLeave: 0.3, liftHeight: 0.3 });
  const R = tool.dia / 2 + 0.3, z = Math.min(...segs.map(([a]) => a[2]));
  const up = segs.filter(([a, b]) => Math.abs(a[2] - (z + 0.3)) < 1e-6 && Math.abs(b[2] - (z + 0.3)) < 1e-6);
  const inside = up.every(([a, b]) => [a, b].every(q => q[0] >= POCKET.x + R - 0.02 && q[0] <= POCKET.x + POCKET.w - R + 0.02 && q[1] >= POCKET.y + R - 0.02 && q[1] <= POCKET.y + POCKET.h - R + 0.02));
  const upLen = up.reduce((t, x) => t + len(x), 0);
  // consecutive lifted pieces that join and turn: a curve, not one straight line
  let turns = 0;
  for (let i = 1; i < up.length; i++) { const [a, b] = up[i - 1], [c, d] = up[i]; if (Math.hypot(c[0] - b[0], c[1] - b[1]) > 1e-6) continue; const cr = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(cr) > 0.05 * len(up[i - 1]) * len(up[i])) turns++; }
  ok('Rückwege sind um die Abhebhöhe angehoben', !r?.error && up.length > 10 && inside, r?.error || `${up.length} Wege auf z + 0,3, zusammen ${upLen.toFixed(0)} mm`);
  ok('Rückwege sind geschwungen', turns >= up.length * 0.4, `${turns} Richtungswechsel in ${up.length} angehobenen Stücken`);
}
{
  // options of the passes: both directions, minimum cutting radius, helix diameter
  const base = { type: 'adaptive', sketch: 'skPocket', entities: 'all', stockToLeave: 0.3 };
  const one = run(base), R = one.tool.dia / 2 + 0.3;
  const stats = ({ segs }) => { const z = Math.min(...segs.map(([p]) => p[2])), lv = flat(segs, z); return { z, lv, total: lv.reduce((t, x) => t + len(x), 0), inside: lv.every(([p, q]) => [p, q].every(v => v[0] >= POCKET.x + R - 0.02 && v[0] <= POCKET.x + POCKET.w - R + 0.02 && v[1] >= POCKET.y + R - 0.02 && v[1] <= POCKET.y + POCKET.h - R + 0.02)) }; };
  const s1 = stats(one);
  const two = run({ ...base, bothWays: true }), s2 = stats(two);
  ok('Beide Richtungen: kürzerer Weg, die Wand bleibt stehen', !two.r?.error && s2.inside && s2.total < s1.total, two.r?.error || `${s2.total.toFixed(0)} mm statt ${s1.total.toFixed(0)} mm`);
  const mc = run({ ...base, minCutRadius: 1.5 }), s3 = stats(mc);
  ok('Minimaler Schneidradius: Bahn wird berechnet, die Wand bleibt stehen', !mc.r?.error && s3.inside && s3.lv.length > 30, mc.r?.error || `${s3.lv.length} Vorschubwege`);
  // the helix: feed moves that go down; their width is the helix diameter
  const wide = segs => { const dn = segs.filter(([p, q]) => q[2] < p[2] - 1e-6 && Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-3); const xs = dn.flatMap(([p, q]) => [p[0], q[0]]); return dn.length ? Math.max(...xs) - Math.min(...xs) : 0; };
  const hx = run({ ...base, helixDia: 2 });
  ok('Helix-Rampendurchmesser bestimmt die Helix', !hx.r?.error && Math.abs(wide(hx.segs) - 2) < 0.15 && wide(one.segs) > 3, hx.r?.error || `Breite der Helix ${wide(hx.segs).toFixed(2)} mm (ohne Angabe ${wide(one.segs).toFixed(2)} mm)`);
  // helix taper: wide at the top, narrower at the bottom
  const tp = run({ ...base, stepdown: 20, rampTaper: 10, minRampDia: 1.5 });
  // the last helix of the program: its points by height, their distance from the helix axis
  const all = tp.segs.filter(([p, q]) => q[2] < p[2] - 1e-6 && Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-3);
  let k0 = all.length - 1;
  while (k0 > 0 && Math.abs(all[k0 - 1][1][2] - all[k0][0][2]) < 1e-6) k0--;
  const dn = all.slice(k0), zt = dn[0][0][2], zb = dn[dn.length - 1][1][2];
  const mx = dn.reduce((t, [p]) => t + p[0], 0) / dn.length, my = dn.reduce((t, [p]) => t + p[1], 0) / dn.length;
  const rad = (lo, hi) => { const d = dn.filter(([p]) => p[2] <= hi && p[2] >= lo).map(([p]) => Math.hypot(p[0] - mx, p[1] - my)); return d.reduce((t, v) => t + v, 0) / d.length; };
  const wTop = 2 * rad(zt - (zt - zb) * 0.15, zt), wBot = 2 * rad(zb, zb + (zt - zb) * 0.15);
  ok('Rampenverjüngungswinkel: die Helix wird nach unten enger', !tp.r?.error && wBot < wTop - 0.5 && wBot >= 1.3, tp.r?.error || `Durchmesser oben ${wTop.toFixed(2)} mm, unten ${wBot.toFixed(2)} mm, z ${zt.toFixed(2)} … ${zb.toFixed(2)}`);
  // slot clearing: the first passes after the helix stay in a strip along the longer side
  const sl = run({ ...base, slotClear: true, slotWidth: 9 }), s4 = stats(sl);
  const afterHelix = sl.segs.findIndex(([p, q], i) => i > 0 && Math.abs(p[2] - s4.z) < 1e-6 && Math.abs(q[2] - s4.z) < 1e-6);
  const first = sl.segs.slice(afterHelix + 40, afterHelix + 110).filter(([p, q]) => Math.abs(p[2] - s4.z) < 1e-6 && Math.abs(q[2] - s4.z) < 1e-6);
  const fx = first.flatMap(([p, q]) => [p[0], q[0]]), wx = Math.max(...fx) - Math.min(...fx);
  ok('Nut-Freiräumen: zuerst eine Nut längs durch die Tasche', !sl.r?.error && s4.inside && wx <= 9 - one.tool.dia + 0.6, sl.r?.error || `die ersten Schnitte sind ${wx.toFixed(2)} mm breit (Nut 9 mm, Fräser ${one.tool.dia} mm)`);
  // stay-down: "Nie" lifts between all passes, a wall distance keeps the links away from the wall
  const nv = run({ ...base, stayLevel: 0 }), rapids = x => x.r.moves.filter(m => m.t === 'r').length;
  ok('Werkzeug unten halten „Nie“: mehr Rückzüge', !nv.r?.error && rapids(nv) > rapids(one) + 10 && stats(nv).inside, nv.r?.error || `${rapids(nv)} Eilgänge statt ${rapids(one)}`);
  const lf = run({ ...base, linkFeedrate: 4321 });
  const wc = run({ ...base, minStayClear: 2 }), s5 = stats(wc);
  ok('Minimaler Flächenkontaktabstand: Bahn wird berechnet, die Wand bleibt stehen', !wc.r?.error && s5.inside && s5.lv.length > 30, wc.r?.error || `${s5.lv.length} Vorschubwege`);
  const ms = run({ ...base, maxStayDown: 3 });
  ok('Maximaler Flächenkontaktabstand: längere Wege über die Rückzugshöhe', !ms.r?.error && rapids(ms) > rapids(one) && stats(ms).inside, ms.r?.error || `${rapids(ms)} Eilgänge statt ${rapids(one)}`);
  // helix: at most this far down per turn
  const hl = x => x.segs.filter(([p, q]) => q[2] < p[2] - 1e-6 && Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-3).reduce((s, [p, q]) => s + Math.hypot(q[0] - p[0], q[1] - p[1]), 0);
  const deep = run({ ...base, stepdown: 20 }), mxs = run({ ...base, stepdown: 20, rampMaxStep: 0.2 });
  ok('Maximale Rampentiefenzustellung begrenzt die Helix', !mxs.r?.error && hl(mxs) > 1.5 * hl(deep), mxs.r?.error || `Helixweg ${hl(mxs).toFixed(0)} mm statt ${hl(deep).toFixed(0)} mm`);
  ok('Verbindungsvorschub gilt auf den Rückwegen', !lf.r?.error && lf.r.moves.some(m => m.t === 'f' && m.f === 4321), lf.r?.error || '');
}
{
  // options of adaptive 3D roughing
  const b3 = { type: 'rough3d', strategy: 'adaptive' };
  const zsOf = x => [...new Set(x.segs.filter(([a, b]) => Math.abs(a[2] - b[2]) < 1e-6 && Math.hypot(b[0] - a[0], b[1] - a[1]) > 1).map(([a]) => +a[2].toFixed(2)))].sort((a, b) => b - a);
  const n0 = run(b3), z0 = zsOf(n0);
  const fd = run({ ...b3, flatDetect: true }), z1 = zsOf(fd);
  const extra = z1.filter(z => !z0.some(q => Math.abs(q - z) < 0.02));
  ok('Flachbereichserkennung: eigene Ebenen auf den ebenen Flächen', !fd.r?.error && extra.length >= 1, fd.r?.error || `zusätzliche Ebenen bei z = ${extra.join(', ')} (ohne: ${z0.length} Ebenen)`);
  const ms = run({ ...b3, flatDetect: true, minStepdown: 50 });
  ok('Minimale Tiefenzustellung hält zusätzliche Ebenen auf Abstand', !ms.r?.error && zsOf(ms).length === z0.length, ms.r?.error || `${zsOf(ms).length} Ebenen statt ${z1.length}`);
  // the pocket of the test part can only be entered from above
  const inPocket = x => x.segs.filter(([a, b]) => Math.max(a[2], b[2]) < 9.5 && [a, b].every(q => q[0] > POCKET.x && q[0] < POCKET.x + POCKET.w && q[1] > POCKET.y && q[1] < POCKET.y + POCKET.h)).length;
  const nc = run({ ...b3, machineCavities: false });
  ok('Ohne „Kavitäten bearbeiten“ bleibt die geschlossene Tasche stehen', !nc.r?.error && inPocket(n0) > 20 && inPocket(nc) === 0, nc.r?.error || `${inPocket(nc)} Wege in der Tasche (mit: ${inPocket(n0)})`);
  const oa = run({ ...b3, orderByArea: true });
  const lenOf = x => x.segs.reduce((s, q) => s + len(q), 0);
  ok('Ordnen nach Bereich: gleiche Arbeit in anderer Reihenfolge', !oa.r?.error && Math.abs(zsOf(oa).length - z0.length) <= 1 && inPocket(oa) > 20 && lenOf(oa) > 0.8 * lenOf(n0) && lenOf(oa) < 1.25 * lenOf(n0), oa.r?.error || `Weg ${lenOf(oa).toFixed(0)} mm (nach Tiefe: ${lenOf(n0).toFixed(0)} mm)`);
  const ma = run({ ...b3, stepdown: 1, minAxial: 2.5 });
  const m1 = run({ ...b3, stepdown: 1 });
  ok('Minimaler axialer Eingriff lässt flache Ebenen aus', !ma.r?.error && zsOf(ma).length < zsOf(m1).length, ma.r?.error || `${zsOf(ma).length} statt ${zsOf(m1).length} Ebenen`);
}
