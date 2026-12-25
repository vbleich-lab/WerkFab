// Options of the 3D operations: pass angle of parallel, spiral modes, direction of the morphed spiral, levels and
// rings of 3D roughing with offset passes. Run: node tools/test-3dopts.mjs
import './lib/node-env.mjs';
const { partBodies, testProject } = await import('./lib/testpart.mjs');
const cam = await import('../js/cam.js');
const ok = (n, c, x = '') => { console.log((c ? 'OK   ' : 'FEHL ') + n + (x === '' ? '' : '  ' + x)); if (!c) process.exitCode = 1; };
const bodies = partBodies();
const run = op => {
  const p = testProject();
  p.cam.ops = [{ id: 'o1', name: op.type, setup: 'S1', enabled: true, tool: 'T1', ...op }];
  const g = cam.generateSetup(p, bodies, p.cam.setups[0], null, null), r = g.results.get('o1');
  const segs = [];
  let prev = null;
  for (const m of r?.moves || []) { if (prev && m.t === 'f' && Number.isFinite(prev.x)) segs.push([[prev.x, prev.y, prev.z], [m.x, m.y, m.z]]); if (Number.isFinite(m.x)) prev = m; }
  return { r, segs, g };
};
const len = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const total = x => x.segs.reduce((s, q) => s + len(q), 0);
const dirs = (x, min = 3) => x.segs.filter(q => len(q) >= min).map(([a, b]) => ((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI + 360) % 180);
{
  const p0 = run({ type: 'parallel3d', stepoverMm: 2 }), p30 = run({ type: 'parallel3d', stepoverMm: 2, angle: 30 }), p90 = run({ type: 'parallel3d', stepoverMm: 2, angle: 90 });
  const d0 = dirs(p0), d30 = dirs(p30), d90 = dirs(p90);
  const near = (d, a) => d.filter(v => Math.min(Math.abs(v - a), 180 - Math.abs(v - a)) < 1.5).length / Math.max(1, d.length);
  ok('Parallel 0°: Bahnen entlang X', !p0.r?.error && near(d0, 0) > 0.8, p0.r?.error || `${(near(d0, 0) * 100).toFixed(0)} % der langen Wege`);
  ok('Parallel 90°: Bahnen entlang Y', !p90.r?.error && near(d90, 90) > 0.8, p90.r?.error || `${(near(d90, 90) * 100).toFixed(0)} % der langen Wege`);
  ok('Parallel 30°: Bahnen unter 30°', !p30.r?.error && near(d30, 30) > 0.8, p30.r?.error || `${(near(d30, 30) * 100).toFixed(0)} % der langen Wege`);
  const st = p30.g.stock, out = p30.segs.flatMap(q => q).filter(q => q[0] < st.minX - 0.01 || q[0] > st.maxX + 0.01 || q[1] < st.minY - 0.01 || q[1] > st.maxY + 0.01).length;
  ok('Parallel 30°: Bahnen bleiben über dem Rohteil, gleiche Fläche wie bei 0°', out === 0 && total(p30) > 0.85 * total(p0) && total(p30) < 1.25 * total(p0), `${out} Punkte außerhalb, Weg ${total(p30).toFixed(0)} mm (0°: ${total(p0).toFixed(0)} mm)`);
  const cr = run({ type: 'parallel3d', stepoverMm: 2, angle: 30, crossPasses: true }), dc = dirs(cr);
  ok('Parallel 30° mit gedrehten Bahnen: zusätzlich unter 120°', !cr.r?.error && near(dc, 30) > 0.35 && near(dc, 120) > 0.35, cr.r?.error || `30°: ${(near(dc, 30) * 100).toFixed(0)} %, 120°: ${(near(dc, 120) * 100).toFixed(0)} %`);
}
{
  const b = { type: 'spiral3d', stepoverMm: 2, innerR: 6, outerR: 30 };
  const s0 = run(b), sc = run({ ...b, spiralMode: 'circles' }), se = run({ ...b, spiralMode: 'spiralCircles' });
  const st = s0.g.stock, cx = (st.minX + st.maxX) / 2, cy = (st.minY + st.maxY) / 2, rad = q => Math.hypot(q[0] - cx, q[1] - cy);
  const radii = x => new Set(x.segs.flatMap(q => q).map(q => Math.round(rad(q) * 20))).size;
  ok('Spirale: Radius wächst stetig', !s0.r?.error && radii(s0) > 100, s0.r?.error || `${radii(s0)} verschiedene Radien`);
  ok('Konzentrische Kreise: nur einzelne Radien im Bahnabstand', !sc.r?.error && radii(sc) <= 40 && radii(sc) < radii(s0) / 3, sc.r?.error || `${radii(sc)} verschiedene Radien`);
  const onR = (x, r) => x.segs.filter(q => Math.abs(rad(q[0]) - r) < 0.03 && Math.abs(rad(q[1]) - r) < 0.03).reduce((s, q) => s + len(q), 0);
  ok('Spirale mit Kreisen: voller Kreis innen und außen', !se.r?.error && onR(se, 6) > 0.9 * 2 * Math.PI * 6 && onR(se, 30) > 0.5 * 2 * Math.PI * 30 && onR(s0, 6) < 5, se.r?.error || `innen ${onR(se, 6).toFixed(1)} mm von ${(2 * Math.PI * 6).toFixed(1)}, außen ${onR(se, 30).toFixed(1)} mm (ohne: ${onR(s0, 6).toFixed(1)} mm)`);
}
{
  const m0 = run({ type: 'morphspiral3d', stepoverMm: 3 }), m1 = run({ type: 'morphspiral3d', stepoverMm: 3, spiralCw: true });
  const st = m0.g.stock, cx = (st.minX + st.maxX) / 2, cy = (st.minY + st.maxY) / 2;
  const turn = x => x.segs.reduce((s, [a, b]) => s + ((a[0] - cx) * (b[1] - cy) - (a[1] - cy) * (b[0] - cx)), 0);
  ok('Morph-Spirale im Uhrzeigersinn dreht andersherum', !m0.r?.error && !m1.r?.error && turn(m0) > 0 && turn(m1) < 0 && Math.abs(total(m0) - total(m1)) < 0.1 * total(m0), m0.r?.error || m1.r?.error || `Drehsinn ${Math.sign(turn(m0))} / ${Math.sign(turn(m1))}`);
}
{
  const b = { type: 'pocket3d', stepdown: 6, stepover: 0.4 };
  const zs = x => [...new Set(x.segs.filter(([a, c]) => Math.abs(a[2] - c[2]) < 1e-6 && len([a, c]) > 1).map(([a]) => +a[2].toFixed(2)))].sort((a, c) => c - a);
  const r0 = run(b), rf = run({ ...b, flatDetect: true }), ra = run({ ...b, orderByArea: true }), rs = run({ ...b, smoothDev: 0.5 }), rm = run({ ...b, morphSpiral: true });
  ok('3D-Tasche: Ebenen', !r0.r?.error && zs(r0).length >= 2, r0.r?.error || `${zs(r0).length} Ebenen`);
  ok('3D-Tasche mit Flachbereichserkennung: zusätzliche Ebenen', !rf.r?.error && zs(rf).length > zs(r0).length, rf.r?.error || `${zs(rf).length} statt ${zs(r0).length} Ebenen`);
  ok('3D-Tasche, Ordnen nach Bereich: gleiche Arbeit', !ra.r?.error && total(ra) > 0.8 * total(r0) && total(ra) < 1.25 * total(r0), ra.r?.error || `Weg ${total(ra).toFixed(0)} mm (nach Tiefe ${total(r0).toFixed(0)} mm)`);
  ok('3D-Tasche mit Glättungsabweichung: Bahn ändert sich, gleiche Größenordnung', !rs.r?.error && Math.abs(total(rs) - total(r0)) > 1 && total(rs) > 0.7 * total(r0) && total(rs) < 1.3 * total(r0), rs.r?.error || `Weg ${total(rs).toFixed(0)} mm (ohne: ${total(r0).toFixed(0)} mm)`);
  ok('3D-Tasche mit Morph-Spirale rechnet', !rm.r?.error && total(rm) > 0.5 * total(r0), rm.r?.error || `Weg ${total(rm).toFixed(0)} mm`);
}
{
  const zs = x => [...new Set(x.segs.filter(([a, c]) => Math.abs(a[2] - c[2]) < 1e-6 && len([a, c]) > 0.5).map(([a]) => +a[2].toFixed(2)))].sort((a, c) => c - a);
  const c0 = run({ type: 'contour3d', stepdown: 3 }), c1 = run({ type: 'contour3d', stepdown: 3, flatDetect: true });
  const extra = zs(c1).filter(z => !zs(c0).some(q => Math.abs(q - z) < 0.02));
  ok('3D-Kontur mit Flachbereichserkennung: Ebene auf den Absätzen', !c0.r?.error && !c1.r?.error && extra.length >= 1, c0.r?.error || c1.r?.error || `zusätzlich bei z = ${extra.join(', ')}`);
  const r0 = run({ type: 'ramp3d', stepdown: 3 }), r1 = run({ type: 'ramp3d', stepdown: 3, flatDetect: true });
  ok('Materialeinfahrt mit Flachbereichserkennung: mehr Umläufe', !r0.r?.error && !r1.r?.error && total(r1) > total(r0) + 10, r0.r?.error || r1.r?.error || `Weg ${total(r1).toFixed(0)} mm (ohne: ${total(r0).toFixed(0)} mm)`);
}
{
  // Leitkurven-Blend between two circles: with "Spirale" one continuous path whose radius grows steadily
  const runG = extra => {
    const p = testProject();
    p.features.push({ id: 'skG', type: 'sketch', name: 'Leitkurven', plane: { o: [0, 0, 30], x: [1, 0, 0], n: [0, 0, 1] }, entities: [{ id: 'g1', type: 'circle', cx: 60, cy: 40, r: 8 }, { id: 'g2', type: 'circle', cx: 60, cy: 40, r: 24 }] });
    p.cam.ops = [{ id: 'o1', name: 'blend', setup: 'S1', enabled: true, tool: 'T1', type: 'blend3d', sketch: 'skG', entities: 'all', stepoverMm: 2, ...extra }];
    const r = cam.generateSetup(p, bodies, p.cam.setups[0], null, null).results.get('o1');
    const f = (r?.moves || []).filter(m => m.t === 'f' && Number.isFinite(m.x)), rad = f.map(m => Math.hypot(m.x - 60, m.y - 40));
    return { r, n: new Set(rad.map(v => Math.round(v * 10))).size, rapids: (r?.moves || []).filter(m => m.t === 'r').length, min: Math.min(...rad), max: Math.max(...rad) };
  };
  const b0 = runG({}), b1 = runG({ blendSpiral: true });
  ok('Leitkurven-Blend zwischen zwei Kreisen', !b0.r?.error && b0.min < 8.5 && b0.max > 23.5, b0.r?.error || `Radien ${b0.min.toFixed(1)} … ${b0.max.toFixed(1)}, ${b0.n} verschiedene`);
  ok('Leitkurven-Blend als Spirale: stetig wachsender Radius, beide Kurven erreicht', !b1.r?.error && b1.n > 3 * b0.n && b1.min < 8.5 && b1.max > 23.5 && b1.rapids <= b0.rapids, b1.r?.error || `${b1.n} verschiedene Radien (Bahnen: ${b0.n}), ${b1.rapids} Eilgänge (Bahnen: ${b0.rapids})`);
}
{
  const holes = [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30], [10, 0], [0, 10], [-10, 0], [0, -10], [1, 1]].map(([x, y], i) => ({ x, y, i }));
  const o = cam.orderHoles(holes, q => [q.x, q.y], 'inout'), d = o.items.map(q => Math.hypot(q.x - 0.1, q.y - 0.1));
  ok('Bohrungen von innen nach außen sortiert', o.items.length === 10 && d.every((v, i) => !i || v >= d[i - 1] - 0.011), o.items.map(q => q.i).join(' '));
}
{
  // steep and shallow: spiral, cusp height of the steep passes, smoothed offsets of the flat passes
  const { checkMoves } = await import('./lib/testpart.mjs');
  const b = { type: 'steep3d', tool: 'T4', stepdown: 0.5, stepoverMm: 1 };
  const rap = x => (x.r?.moves || []).filter(m => m.t === 'r').length;
  const slope = x => x.segs.filter(([a, c]) => Math.abs(a[2] - c[2]) > 1e-4 && len([a, c]) > 5 * Math.abs(a[2] - c[2])).length;
  const s0 = run({ ...b, areas: 'steep' }), s1 = run({ ...b, areas: 'steep', steepSpiral: true });
  ok('Steil & Flach, Spirale: Bahnen fallen entlang der Höhenlinie, weniger Eilgänge', !s1.r?.error && slope(s1) > slope(s0) + 20 && rap(s1) <= rap(s0), s1.r?.error || `geneigte Wege ${slope(s1)} statt ${slope(s0)}, Eilgänge ${rap(s1)} statt ${rap(s0)}`);
  const t4 = testProject().cam.tools.find(q => q.id === 'T4');
  const c1 = checkMoves(s1.r.moves, s1.g.T, { r: t4.dia / 2, ball: t4.type === 'ball' });
  ok('Steil & Flach, Spirale: keine Verletzung des Teils', c1.feed.pen < 0.05, `größte Verletzung ${c1.feed.pen.toFixed(3)} mm`);
  const zs = x => new Set(x.segs.filter(([a, c]) => Math.abs(a[2] - c[2]) < 1e-6).map(q => q[0][2].toFixed(3))).size;
  const k1 = run({ ...b, areas: 'steep', steepCusp: 0.002 });
  ok('Steil & Flach, Spitzenhöhe (steil): feinere Zustellung als 0,5 mm', !k1.r?.error && zs(k1) > 1.5 * zs(s0), k1.r?.error || `${zs(k1)} Ebenen statt ${zs(s0)}`);
  const f0 = run({ ...b, areas: 'flat', flatType: 'scallop' }), f1 = run({ ...b, areas: 'flat', flatType: 'scallop', flatSmooth: true });
  const sharp = x => { let n = 0; for (let i = 1; i < x.segs.length; i++) { const [a, c] = x.segs[i - 1], [d, e] = x.segs[i]; if (Math.hypot(c[0] - d[0], c[1] - d[1]) > 1e-6 || len([a, c]) < 0.3 || len([d, e]) < 0.3) continue; const t = Math.abs(Math.atan2(e[1] - d[1], e[0] - d[0]) - Math.atan2(c[1] - a[1], c[0] - a[0])); if (Math.min(t, 2 * Math.PI - t) > 1.2) n++; } return n; };
  ok('Steil & Flach, Versätze glätten: weniger scharfe Ecken in den flachen Bahnen', !f1.r?.error && sharp(f1) < sharp(f0) && total(f1) > 0.7 * total(f0), f1.r?.error || `${sharp(f1)} statt ${sharp(f0)} Ecken, Weg ${total(f1).toFixed(0)} statt ${total(f0).toFixed(0)} mm`);
}
{
  const b = { type: 'flat3d', flatType: 'scallop', stepoverMm: 2 };
  const f0 = run(b), f1 = run({ ...b, smoothDev: 0.3 });
  const sharp = x => { let n = 0; for (let i = 1; i < x.segs.length; i++) { const [a, c] = x.segs[i - 1], [d, e] = x.segs[i]; if (Math.hypot(c[0] - d[0], c[1] - d[1]) > 1e-6 || len([a, c]) < 0.3 || len([d, e]) < 0.3) continue; const t = Math.abs(Math.atan2(e[1] - d[1], e[0] - d[0]) - Math.atan2(c[1] - a[1], c[0] - a[0])); if (Math.min(t, 2 * Math.PI - t) > 1.2) n++; } return n; };
  ok('3D-Flach, Glättungsabweichung: weniger scharfe Ecken, Fläche bleibt bearbeitet', !f1.r?.error && sharp(f1) < sharp(f0) && total(f1) > 0.8 * total(f0), f1.r?.error || `${sharp(f1)} statt ${sharp(f0)} Ecken, Weg ${total(f1).toFixed(0)} statt ${total(f0).toFixed(0)} mm`);
}
{
  const b = { type: 'deburr3d', tool: 'T4', depth: 0.2 };
  const d0 = run(b), d1 = run({ ...b, tanExt: 2 }), d2 = run({ ...b, deburrReverse: true });
  ok('Entgraten, Tangentiale Verlängerung: längere Bahnen', !d0.r?.error && !d1.r?.error && total(d1) > total(d0) + 1, d0.r?.error || d1.r?.error || `${total(d1).toFixed(1)} statt ${total(d0).toFixed(1)} mm`);
  const f = x => x.segs[0], same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  ok('Entgraten, Richtung umkehren: gleiche Bahnlänge, andere Richtung', !d2.r?.error && Math.abs(total(d2) - total(d0)) < 0.02 * total(d0) && d2.segs.length > 3 && [1, 2, 3].some(i => same(d2.segs[i][1], d0.segs[i][1]) > 1e-3), d2.r?.error || `${total(d2).toFixed(1)} mm`);
}
{
  // "Steile Bereiche bearbeiten": the passes plus, turned by 90°, only the pieces that climb steeply
  const base = run({ type: 'parallel3d', stepoverMm: 2 }), cr = run({ type: 'parallel3d', stepoverMm: 2, crossPasses: true }), st = run({ type: 'parallel3d', stepoverMm: 2, steepPasses: true });
  const yS = x => x.segs.filter(([a, b]) => Math.abs(b[0] - a[0]) < 1e-6 && len([a, b]) > 1e-6), ySegs = yS(st);
  // flat pieces along Y: only the links between the main passes, as without the option
  const flatY = x => yS(x).filter(([a, b]) => Math.abs(b[2] - a[2]) < len([a, b]) - 1e-6).reduce((s, q) => s + len(q), 0);
  const steep = flatY(st) <= flatY(base) + 1 && ySegs.length > yS(base).length;
  const l3 = x => x.segs.reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 0);
  ok('Parallel, steile Bereiche: zusätzliche Bahnen quer, aber nur die steilen Stücke', !st.r?.error && ySegs.length > 0 && steep && l3(st) > l3(base) + 1 && l3(st) < l3(cr) - 10, st.r?.error || `Schnittweg ${l3(base).toFixed(0)} → ${l3(st).toFixed(0)} mm (alle Querbahnen: ${l3(cr).toFixed(0)}), ${ySegs.length} Querstücke`);
}
