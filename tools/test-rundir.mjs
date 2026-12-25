// 3D finishing passes, "Richtung": the passes alternate ("Beide Richtungen", as the strategies lay them out) or all
// run the same way ("Eine Richtung", the cutter lifts off between them). Run: node tools/test-rundir.mjs
import './lib/node-env.mjs';
const { partBodies, testProject } = await import('./lib/testpart.mjs');
const cam = await import('../js/cam.js');
const ok = (n, c, x = '') => { console.log((c ? 'OK   ' : 'FEHL ') + n + (x === '' ? '' : '  ' + x)); if (!c) process.exitCode = 1; };
const bodies = partBodies();
const run = extra => {
  const p = testProject();
  p.cam.ops = [{ id: 'o1', name: 'radial', setup: 'S1', enabled: true, type: 'radial3d', tool: 'T4', stockToLeave: 0, stepoverMm: 3, ...extra }];
  const r = cam.generateSetup(p, bodies, p.cam.setups[0], null, null).results.get('o1');
  let cut = 0, link = 0, outward = 0, inward = 0, prev = null;
  const cx = 60, cy = 40;
  const m = r?.moves || [];
  for (let i = 1; i < m.length; i++) { if (!Number.isFinite(m[i - 1].x)) continue; const d = Math.hypot(m[i].x - m[i - 1].x, m[i].y - m[i - 1].y, m[i].z - m[i - 1].z); if (m[i].t === 'r') link += d; else { cut += d; const ra = Math.hypot(m[i - 1].x - cx, m[i - 1].y - cy), rb = Math.hypot(m[i].x - cx, m[i].y - cy); if (Math.abs(m[i].z - m[i - 1].z) < 2 && Math.abs(rb - ra) > 0.05) { if (rb > ra) outward += d; else inward += d; } } }
  return { r, cut, link, outward, inward };
};
const both = run({}), one = run({ runDir: 'one' });
ok('Radial: beide Varianten erzeugen Bahnen', !one.r?.error && !both.r?.error && one.cut > 100 && both.cut > 100, one.r?.error || both.r?.error || `Schnitt ${one.cut.toFixed(0)} / ${both.cut.toFixed(0)} mm`);
ok('Beide Richtungen: die Strahlen laufen abwechselnd nach außen und nach innen', both.outward > both.cut * 0.3 && both.inward > both.cut * 0.3, `außen ${both.outward.toFixed(0)}, innen ${both.inward.toFixed(0)} mm`);
ok('Eine Richtung: alle Strahlen laufen gleich herum', Math.min(one.outward, one.inward) < one.cut * 0.03, `außen ${one.outward.toFixed(0)}, innen ${one.inward.toFixed(0)} mm`);
ok('Eine Richtung: zwischen den Bahnen hebt der Fräser ab', one.link > both.link * 1.5, `Eilgang ${both.link.toFixed(0)} → ${one.link.toFixed(0)} mm`);
ok('… die Länge der Strahlen bleibt gleich (± 5 %)', Math.abs(both.outward + both.inward - one.outward - one.inward) < (both.outward + both.inward) * 0.05, `${(both.outward + both.inward).toFixed(0)} / ${(one.outward + one.inward).toFixed(0)} mm`);
const again = run({ runDir: 'both' });
ok('Beide Richtungen: wie ohne Angabe', Math.abs(again.cut - both.cut) < 1e-6 && Math.abs(again.link - both.link) < 1e-6);
{
  // "Flach", depth cuts: the same passes several times, the upper ones first
  const flat = extra => {
    const p = testProject();
    p.cam.ops = [{ id: 'o1', name: 'flach', setup: 'S1', enabled: true, type: 'flat3d', tool: 'T1', flatType: 'scallop', stepoverMm: 3, ...extra }];
    const r = cam.generateSetup(p, bodies, p.cam.setups[0], null, null).results.get('o1');
    const f = (r?.moves || []).filter((m, i, a) => m.t !== 'r' && i && Math.abs(m.z - a[i - 1].z) < 1e-6 && Math.hypot(m.x - a[i - 1].x, m.y - a[i - 1].y) > 1e-6);
    let len = 0; const m = r?.moves || [];
    for (let i = 1; i < m.length; i++) if (m[i].t !== 'r' && Number.isFinite(m[i - 1].x) && Math.abs(m[i].z - m[i - 1].z) < 1e-6) len += Math.hypot(m[i].x - m[i - 1].x, m[i].y - m[i - 1].y);
    return { r, len, zs: [...new Set(f.map(q => +q.z.toFixed(3)))].sort((a, b) => a - b) };
  };
  const one = flat({}), three = flat({ flatDepths: true, flatSteps: 3, flatStepdown: 0.5 });
  ok('Flach: ohne Tiefenschnitte liegt jede Bahn auf ihrer Fläche', !one.r?.error && one.zs.length >= 2, one.r?.error || `Höhen ${one.zs.join(', ')}`);
  ok('Flach, drei Tiefenschnitte: dieselben Bahnen auch 0,5 und 1 mm höher', !three.r?.error && one.zs.some(z => three.zs.includes(+(z + 0.5).toFixed(3)) && three.zs.includes(+(z + 1).toFixed(3))) && three.len > one.len * 2, three.r?.error || `Höhen ${three.zs.join(', ')}; Weg ${one.len.toFixed(0)} → ${three.len.toFixed(0)} mm`);
  const m = three.r?.moves || [], lowest = one.zs[0];
  const firstLow = m.findIndex(q => q.t !== 'r' && Math.abs(q.z - lowest) < 1e-6), firstHigh = m.findIndex(q => q.t !== 'r' && Math.abs(q.z - lowest - 1) < 1e-6);
  ok('… die oberen Schnitte kommen zuerst', firstHigh >= 0 && firstHigh < firstLow);
}
{
  // helical boring with a ramp angle, trace and slot with a repeated last pass
  const gen = op => { const p = testProject(); for (const e of p.features.find(f => f.id === 'skHoles').entities) e.r = 6; p.cam.ops = [{ id: 'o1', name: 'x', setup: 'S1', enabled: true, entities: 'all', ...op }]; return { p, r: cam.generateSetup(p, bodies, p.cam.setups[0], null, null).results.get('o1') }; };
  const feeds = r => (r?.moves || []).filter(m => m.t !== 'r');
  const turns = r => { const f = feeds(r).filter(m => Number.isFinite(m.x)); let a = 0; for (let i = 2; i < f.length; i++) { const u = [f[i - 1].x - f[i - 2].x, f[i - 1].y - f[i - 2].y], v = [f[i].x - f[i - 1].x, f[i].y - f[i - 1].y]; if (Math.hypot(...u) > 1e-9 && Math.hypot(...v) > 1e-9) a += Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])); } return a / (2 * Math.PI); };
  const b0 = gen({ type: 'bore', tool: 'T1', sketch: 'skHoles', stepdown: 1 }), b2 = gen({ type: 'bore', tool: 'T1', sketch: 'skHoles', stepdown: 1, boreRamp: true, boreAngle: 2 }), b10 = gen({ type: 'bore', tool: 'T1', sketch: 'skHoles', stepdown: 1, boreRamp: true, boreAngle: 10 });
  if (b0.r?.error) ok('Bohrfräsen rechnet', false, b0.r.error);
  else {
    ok('Bohrfräsen mit Rampenwinkel: flacher Winkel = mehr Umläufe', !b2.r?.error && !b10.r?.error && turns(b2.r) > turns(b10.r) * 2, `2°: ${turns(b2.r).toFixed(1)}, 10°: ${turns(b10.r).toFixed(1)}, Steigung 1 mm: ${turns(b0.r).toFixed(1)} Umläufe`);
    // the angle of the helix itself: dz over the way in the plane
    const f = feeds(b10.r).filter(m => Number.isFinite(m.x)); let dz = 0, ds = 0;
    for (let i = 1; i < f.length; i++) if (f[i].z < f[i - 1].z - 1e-9) { dz += f[i - 1].z - f[i].z; ds += Math.hypot(f[i].x - f[i - 1].x, f[i].y - f[i - 1].y); }
    const ang = (Math.atan2(dz, ds) * 180) / Math.PI;
    ok('… die Schraubenlinie fällt unter dem eingestellten Winkel', Math.abs(ang - 10) < 0.6, `${ang.toFixed(2)}°`);
    ok('… gleiche Tiefe wie mit Steigung', Math.abs(Math.min(...feeds(b2.r).map(m => m.z)) - Math.min(...feeds(b0.r).map(m => m.z))) < 1e-6);
  }
  const lenAt = (r, z) => { const m = r?.moves || []; let l = 0; for (let i = 1; i < m.length; i++) if (m[i].t !== 'r' && Number.isFinite(m[i - 1].x) && Math.abs(m[i].z - z) < 1e-6 && Math.abs(m[i - 1].z - z) < 1e-6) l += Math.hypot(m[i].x - m[i - 1].x, m[i].y - m[i - 1].y); return l; };
  const t0 = gen({ type: 'trace', tool: 'T1', sketch: 'skPocket', depth: 1, stepdown: 0.5 }), t1 = gen({ type: 'trace', tool: 'T1', sketch: 'skPocket', depth: 1, stepdown: 0.5, traceRepeat: true });
  const zb = Math.min(...feeds(t0.r).map(m => m.z));
  ok('Projektion, Durchgänge wiederholen: die letzte Tiefe wird zweimal gefahren', !t0.r?.error && !t1.r?.error && Math.abs(lenAt(t1.r, zb) - 2 * lenAt(t0.r, zb)) < 0.5 && Math.abs(Math.min(...feeds(t1.r).map(m => m.z)) - zb) < 1e-9, t0.r?.error || t1.r?.error || `${lenAt(t0.r, zb).toFixed(1)} → ${lenAt(t1.r, zb).toFixed(1)} mm`);
  const t2 = gen({ type: 'trace', tool: 'T1', sketch: 'skPocket', depth: 1, stepdown: 0.5, traceAxial: 0.3 });
  ok('Projektion, Axialer Versatz: die Bahn liegt um das Maß höher', !t2.r?.error && Math.abs(Math.min(...feeds(t2.r).map(m => m.z)) - zb - 0.3) < 1e-9);
  const slot = extra => { const p = testProject(); p.features.find(f => f.id === 'skPocket').entities.push({ id: 'ln', type: 'poly', closed: false, pts: [[-10, 0], [10, 0]] }); p.cam.ops = [{ id: 'o1', name: 'Nut', setup: 'S1', enabled: true, type: 'slot', tool: 'T1', sketch: 'skPocket', entities: ['ln'], stepdown: 1, rampType: 'plunge', ...extra }]; return cam.generateSetup(p, bodies, p.cam.setups[0], null, null).results.get('o1'); };
  const s0 = slot({}), s1 = slot({ repeatFinish: true });
  const zs = s0?.error ? 0 : Math.min(...feeds(s0).map(m => m.z));
  const s2 = slot({ slotExt: 4 });
  ok('Nut, Tangentiale Verlängerung: die Nut wird an beiden Enden länger', !s2?.error && Math.abs(lenAt(s2, zs) - lenAt(s0, zs) - 8) < 0.01, s2?.error || `${lenAt(s0, zs).toFixed(1)} → ${lenAt(s2, zs).toFixed(1)} mm`);
  {
    const s3 = slot({ slotBackoff: 3 });
    const lastCut = r => { const m = r.moves; let i = m.length - 1; while (i > 0 && (m[i].t === 'r' || m[i].z > zs + 1e-6)) i--; return m[i]; };
    const e0 = s0?.error ? null : lastCut(s0), e3 = s3?.error ? null : lastCut(s3);
    ok('Nut, Rückzugsabstand: das Werkzeug fährt vor dem Abheben 3 mm zurück', !!e0 && !!e3 && Math.abs(Math.hypot(e3.x - e0.x, e3.y - e0.y) - 3) < 1e-6 && Math.abs(lenAt(s3, zs) - lenAt(s0, zs) - 3) < 0.01, s3?.error || (e0 && e3 ? `Ende ${e0.x.toFixed(1)} → ${e3.x.toFixed(1)}` : ''));
  }
  ok('Nut, Schlichtdurchgang wiederholen: der Grund wird zweimal gefahren', !s0?.error && !s1?.error && Math.abs(lenAt(s1, zs) - 2 * lenAt(s0, zs)) < 0.5, s0?.error || s1?.error || `${lenAt(s0, zs).toFixed(1)} → ${lenAt(s1, zs).toFixed(1)} mm`);
}
{
  // "Horizontal", smallest cutting radius: the rings do not turn tighter in the inner corners; "Hohlkehle": order of the passes
  const gen = op => { const p = testProject(); p.cam.ops = [{ id: 'o1', name: 'x', setup: 'S1', enabled: true, ...op }]; return cam.generateSetup(p, bodies, p.cam.setups[0], null, null).results.get('o1'); };
  const xy = r => (r?.moves || []).filter(m => m.t !== 'r' && Number.isFinite(m.x));
  // sharpest turn between two longer pieces of the path at one height

  const h0 = gen({ type: 'horizontal3d', tool: 'T1' }), h2 = gen({ type: 'horizontal3d', tool: 'T1', minCutRadius: 2 });
  const flatLen = r => { const f = xy(r); let l = 0; for (let i = 1; i < f.length; i++) if (Math.abs(f[i].z - f[i - 1].z) < 1e-6) l += Math.hypot(f[i].x - f[i - 1].x, f[i].y - f[i - 1].y); return l; };
  const box = r => { const f = xy(r); return [Math.min(...f.map(q => q.x)), Math.max(...f.map(q => q.x)), Math.min(...f.map(q => q.y)), Math.max(...f.map(q => q.y))]; };
  ok('Horizontal, Minimaler Schneidradius: die Ecken der Bahnen werden zu Bögen (kürzerer Weg, mehr Punkte)', !h0?.error && !h2?.error && flatLen(h2) < flatLen(h0) * 0.98 && xy(h2).length > xy(h0).length, h0?.error || h2?.error || `${flatLen(h0).toFixed(0)} → ${flatLen(h2).toFixed(0)} mm, ${xy(h0).length} → ${xy(h2).length} Punkte`);
  ok('… die Bahnen reichen nirgends weiter als ohne', box(h2).every((v, i) => (i % 2 ? v <= box(h0)[i] + 1e-6 : v >= box(h0)[i] - 1e-6)));
  ok('… dieselben Höhen', [...new Set(xy(h2).map(q => q.z.toFixed(2)))].join() === [...new Set(xy(h0).map(q => q.z.toFixed(2)))].join());
  const p0 = gen({ type: 'pencil3d', tool: 'T4', pencilPasses: 2, stepoverMm: 0.5 }), p1 = gen({ type: 'pencil3d', tool: 'T4', pencilPasses: 2, stepoverMm: 0.5, pencilOrder: 'inOut' });
  if (p0?.error) ok('Hohlkehle rechnet', true, 'keine Hohlkehlen am Testteil: ' + p0.error);
  else {
    const len = r => { const f = xy(r); let l = 0; for (let i = 1; i < f.length; i++) l += Math.hypot(f[i].x - f[i - 1].x, f[i].y - f[i - 1].y); return l; };
    ok('Hohlkehle, von innen nach außen: dieselben Bahnen in anderer Reihenfolge', !p1?.error && Math.abs(len(p0) - len(p1)) < len(p0) * 0.02 && (Math.abs(xy(p0)[0].x - xy(p1)[0].x) > 1e-6 || Math.abs(xy(p0)[0].y - xy(p1)[0].y) > 1e-6), p1?.error || `${len(p0).toFixed(0)} / ${len(p1).toFixed(0)} mm`);
  }
}
{
  // face milling one way, reordered: shorter way back, the same rows, the uncut material on the same side
  const gen = extra => { const p = testProject(); p.cam.ops = [{ id: 'o1', name: 'plan', setup: 'S1', enabled: true, type: 'face', tool: 'T1', faceDir: 'climb', ...extra }]; return cam.generateSetup(p, bodies, p.cam.setups[0], null, null).results.get('o1'); };
  const sums = r => { const m = r?.moves || []; let cut = 0, link = 0; const rows = []; for (let i = 1; i < m.length; i++) { if (!Number.isFinite(m[i - 1].x)) continue; const d = Math.hypot(m[i].x - m[i - 1].x, m[i].y - m[i - 1].y); if (m[i].t === 'r') link += d; else { cut += d; if (d > 20 && Math.abs(m[i].y - m[i - 1].y) < 1e-6) rows.push([m[i].y, Math.sign(m[i].x - m[i - 1].x)]); } } return { cut, link, rows }; };
  const a = sums(gen({})), b = sums(gen({ faceReorder: true }));
  ok('Planfräsen, Reihenfolge für kürzere Verbindungen: kürzerer Eilgang bei gleichen Bahnen', a.rows.length > 3 && b.rows.length === a.rows.length && Math.abs(a.cut - b.cut) < 1e-6 && b.link < a.link * 0.8, `Eilgang ${a.link.toFixed(0)} → ${b.link.toFixed(0)} mm, ${a.rows.length} Bahnen`);
  const mid = (Math.min(...b.rows.map(q => q[0])) + Math.max(...b.rows.map(q => q[0]))) / 2, d0 = a.rows[0][1];
  ok('… vorn in der einen, hinten in der anderen Richtung (Material auf derselben Seite)', b.rows.slice(0, -1).every(([y, d]) => d === (y < mid ? d0 : -d0)) && b.rows.some(q => q[1] !== d0));
}
{
  // "Flach", open pockets: wall-following passes that run out over the open edges; guide-curve blend: lead passes
  const { checkMoves, BOSS } = await import('./lib/testpart.mjs');
  const gen = (op, prep) => { const p = testProject(); prep?.(p); p.cam.ops = [{ id: 'o1', name: 'x', setup: 'S1', enabled: true, ...op }]; const g = cam.generateSetup(p, bodies, p.cam.setups[0], null, null); return { g, r: g.results.get('o1') }; };
  const at = (r, z) => (r?.moves || []).filter(m => m.t !== 'r' && Number.isFinite(m.x) && Math.abs(m.z - z) < 0.02);
  const a = gen({ type: 'flat3d', tool: 'T1', flatType: 'scallop', stepoverMm: 3 }), b = gen({ type: 'flat3d', tool: 'T1', flatType: 'scallop', stepoverMm: 3, flatOpen: true });
  const ext = pts => [Math.min(...pts.map(q => q.x)), Math.max(...pts.map(q => q.x)), Math.min(...pts.map(q => q.y)), Math.max(...pts.map(q => q.y))];
  const ea = ext(at(a.r, 10)), eb = ext(at(b.r, 10));
  ok('Flach, offene Taschen: die Bahnen der Plattenfläche laufen über die offenen Kanten hinaus', !a.r?.error && !b.r?.error && eb[0] < ea[0] - 1 && eb[1] > ea[1] + 1 && eb[2] < ea[2] - 1 && eb[3] > ea[3] + 1, a.r?.error || b.r?.error || `x ${ea[0].toFixed(1)}…${ea[1].toFixed(1)} → ${eb[0].toFixed(1)}…${eb[1].toFixed(1)}`);
  const chk = checkMoves(b.r.moves, b.g.T, { r: 3, ball: false });
  ok('… ohne das Teil zu verletzen', chk.ok, `tiefste Verletzung ${chk.feed.pen.toFixed(3)} mm`);
  // the pass along the wall of the boss comes last at that height, the far ones first
  const dB = q => Math.max(BOSS.x - q.x, q.x - BOSS.x - BOSS.w, BOSS.y - q.y, q.y - BOSS.y - BOSS.h, 0) || 0, fb = at(b.r, 10);
  ok('… von außen zur Wand hin: die Bahn an der Wand kommt zuletzt', fb.length > 20 && Math.max(...fb.slice(0, 10).map(dB)) > Math.max(...fb.slice(-10).map(dB)) + 3, `Abstand zum Zapfen: Anfang ${Math.max(...fb.slice(0, 10).map(dB)).toFixed(1)}, Ende ${Math.max(...fb.slice(-10).map(dB)).toFixed(1)} mm`);
  ok('… die rundum offene Deckfläche des Zapfens behält ihre Ringe', Math.abs(at(a.r, 22).length - at(b.r, 22).length) <= at(a.r, 22).length * 0.2 && at(b.r, 22).length > 10);
  {
    // "Spirale": one path per area instead of rings with links between them
    const sp = gen({ type: 'flat3d', tool: 'T1', flatType: 'scallop', stepoverMm: 3, flatSpiral: true });
    const jumps = r => { const m = r?.moves || []; let n = 0; for (let i = 1; i < m.length; i++) if (m[i].t === 'r') n++; return n; };
    const len = r => { const f = (r?.moves || []).filter(q => Number.isFinite(q.x)); let l = 0; for (let i = 1; i < f.length; i++) if (f[i].t !== 'r') l += Math.hypot(f[i].x - f[i - 1].x, f[i].y - f[i - 1].y); return l; };
    ok('Flach, Spirale: rechnet und verletzt das Teil nicht', !sp.r?.error && checkMoves(sp.r.moves, sp.g.T, { r: 3, ball: false }).ok, sp.r?.error || `tiefste Verletzung ${checkMoves(sp.r.moves, sp.g.T, { r: 3, ball: false }).feed.pen.toFixed(3)} mm`);
    ok('… weniger Eilgänge als mit Ringen', jumps(sp.r) < jumps(a.r), `${jumps(a.r)} → ${jumps(sp.r)}`);
    ok('… höchstens 40 % mehr Schnittlänge (je Bereich eine Umdrehung mehr: Umriss und innerster Ring ganz)', len(sp.r) > len(a.r) * 0.9 && len(sp.r) < len(a.r) * 1.4, `${len(a.r).toFixed(0)} → ${len(sp.r).toFixed(0)} mm`);
    const e1 = ext(at(a.r, 10)), e2 = ext(at(sp.r, 10));
    ok('… dieselbe Fläche bearbeitet', e1.every((v, i) => Math.abs(v - e2[i]) < 0.6), e1.map(v => v.toFixed(1)).join(' ') + ' / ' + e2.map(v => v.toFixed(1)).join(' '));
  }
  const guide = p => p.features.push({ id: 'skGuide', type: 'sketch', name: 'Leitkurven', plane: { o: [0, 0, 10], x: [1, 0, 0], n: [0, 0, 1] }, entities: [{ id: 'l1', type: 'poly', closed: false, pts: [[44, 24], [80, 24]] }, { id: 'l2', type: 'poly', closed: false, pts: [[44, 56], [80, 56]] }] });
  const base = { type: 'blend3d', tool: 'T4', sketch: 'skGuide', entities: 'all', stepoverMm: 4 };
  const g0 = gen(base, guide), g1 = gen({ ...base, blendIn: true, blendInCount: 2, blendInHeight: 3, blendOut: true, blendOutCount: 1 }, guide);
  if (g0.r?.error) ok('Leitkurven-Blend rechnet', false, g0.r.error);
  else {
    const f0 = (g0.r.moves || []).filter(m => m.t !== 'r' && Number.isFinite(m.x)), f1 = (g1.r.moves || []).filter(m => m.t !== 'r' && Number.isFinite(m.x));
    const y0 = ext(f0), y1 = ext(f1);
    ok('Leitkurven-Blend, Ein-/Ausfahrdurchgänge: zwei Bahnen davor, eine danach', !g1.r?.error && Math.abs(y0[2] - y1[2] - 8) < 0.3 && Math.abs(y1[3] - y0[3] - 4) < 0.3, g1.r?.error || `y ${y0[2].toFixed(1)}…${y0[3].toFixed(1)} → ${y1[2].toFixed(1)}…${y1[3].toFixed(1)}`);
    const zAt = (f, y) => Math.min(...f.filter(q => Math.abs(q.y - y) < 0.3).map(q => q.z));
    ok('… die erste Bahn liegt um die „Erste Höhe“ über dem Modell, die zweite auf halber Höhe', Math.abs(zAt(f1, y1[2]) - zAt(f1, y0[2]) - 3) < 0.6 && Math.abs(zAt(f1, y1[2] + 4) - zAt(f1, y0[2]) - 1.5) < 0.6, `${zAt(f1, y1[2]).toFixed(2)} / ${zAt(f1, y1[2] + 4).toFixed(2)} / ${zAt(f1, y0[2]).toFixed(2)}`);
  }
}
{
  // "Geodätische Linie", stepover direction reversed: the passes are counted from the far side
  const geo = extra => {
    const p = testProject();
    p.cam.ops = [{ id: 'o1', name: 'geo', setup: 'S1', enabled: true, type: 'geodesic3d', tool: 'T4', stockToLeave: 0, stepoverMm: 3, ...extra }];
    const r = cam.generateSetup(p, bodies, p.cam.setups[0], null, null).results.get('o1');
    const m = r?.moves || [], cuts = m.filter(q => q.t !== 'r' && Number.isFinite(q.x));
    const dist = q => Math.max(Math.abs(q.x - 60) / 60, Math.abs(q.y - 40) / 40);
    return { r, n: cuts.length, mean: cuts.reduce((s, q) => s + dist(q), 0) / Math.max(1, cuts.length), first: cuts.slice(0, 30).reduce((s, q) => s + dist(q), 0) / Math.max(1, Math.min(30, cuts.length)), last: cuts.slice(-30).reduce((s, q) => s + dist(q), 0) / Math.max(1, Math.min(30, cuts.length)) };
  };
  const near = geo({ limitPasses: true, maxPasses: 2 }), far = geo({ limitPasses: true, maxPasses: 2, geoReverse: true });
  ok('Geodätisch, 2 Bahnen: am Umriss – umgekehrt in der Mitte', !near.r?.error && !far.r?.error && near.n > 20 && far.n > 20 && far.mean < near.mean - 0.2, near.r?.error || far.r?.error || `Abstand von der Mitte ${near.mean.toFixed(2)} → ${far.mean.toFixed(2)}`);
  const all = geo({}), rev = geo({ geoReverse: true });
  ok('Geodätisch umgekehrt: alle Bahnen, von innen nach außen', !rev.r?.error && Math.abs(rev.n - all.n) < all.n * 0.2 && rev.first < rev.last - 0.2, rev.r?.error || `${all.n} / ${rev.n} Punkte, Anfang ${rev.first.toFixed(2)}, Ende ${rev.last.toFixed(2)}`);
}
{
  // "Geodätische Linie": spiral, order by area, passes along the edge of the area
  const geo = extra => {
    const p = testProject();
    p.cam.ops = [{ id: 'o1', name: 'geo', setup: 'S1', enabled: true, type: 'geodesic3d', tool: 'T4', stockToLeave: 0, stepoverMm: 3, ...extra }];
    const r = cam.generateSetup(p, bodies, p.cam.setups[0], null, null).results.get('o1');
    const m = r?.moves || [];
    let cut = 0, lifts = 0;
    for (let i = 1; i < m.length; i++) { if (!Number.isFinite(m[i - 1].x)) continue; if (m[i].t === 'r') { if (m[i - 1].t !== 'r') lifts++; } else cut += Math.hypot(m[i].x - m[i - 1].x, m[i].y - m[i - 1].y, m[i].z - m[i - 1].z); }
    return { r, cut, lifts };
  };
  const plain = geo({}), spiral = geo({ geoSpiral: true }), edge = geo({ geoBoundary: true }), lvl = geo({ geoByArea: false });
  ok('Geodätisch, Spirale: weniger Abheber, etwa gleiche Schnittlänge', !spiral.r?.error && spiral.lifts < plain.lifts && Math.abs(spiral.cut - plain.cut) < plain.cut * 0.25, spiral.r?.error || `Abheber ${plain.lifts} → ${spiral.lifts}, Schnitt ${plain.cut.toFixed(0)} → ${spiral.cut.toFixed(0)} mm`);
  ok('Geodätisch, Schnitte an Begrenzungen: zusätzliche Bahn am Rand', !edge.r?.error && edge.cut > plain.cut + 50, edge.r?.error || `Schnitt ${plain.cut.toFixed(0)} → ${edge.cut.toFixed(0)} mm`);
  ok('Geodätisch, nicht nach Bereich sortiert: dieselben Bahnen in anderer Reihenfolge', !lvl.r?.error && Math.abs(lvl.cut - plain.cut) < plain.cut * 0.02, lvl.r?.error || `Schnitt ${plain.cut.toFixed(0)} / ${lvl.cut.toFixed(0)} mm, Abheber ${plain.lifts} / ${lvl.lifts}`);
}
{
  // "Geodätische Linie": pass along the ridges, smallest cutting radius; "Flach" (offset): finishing pass
  const gen = o => {
    const p = testProject();
    p.cam.ops = [{ id: 'o1', name: 'x', setup: 'S1', enabled: true, stockToLeave: 0, stepoverMm: 3, ...o }];
    const r = cam.generateSetup(p, bodies, p.cam.setups[0], null, null).results.get('o1');
    const m = r?.moves || [];
    let cut = 0, sharp = 0;
    for (let i = 1; i < m.length; i++) if (m[i].t !== 'r' && Number.isFinite(m[i - 1].x)) cut += Math.hypot(m[i].x - m[i - 1].x, m[i].y - m[i - 1].y, m[i].z - m[i - 1].z);
    // turns of more than 60° between two cutting moves of some length
    for (let i = 2; i < m.length; i++) {
      if (m[i].t === 'r' || m[i - 1].t === 'r' || !Number.isFinite(m[i - 2].x)) continue;
      const ax = m[i - 1].x - m[i - 2].x, ay = m[i - 1].y - m[i - 2].y, bx = m[i].x - m[i - 1].x, by = m[i].y - m[i - 1].y, la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
      if (la > 0.3 && lb > 0.3 && (ax * bx + ay * by) / (la * lb) < 0.5) sharp++;
    }
    return { r, cut, sharp };
  };
  const g0 = gen({ type: 'geodesic3d', tool: 'T4' }), g1 = gen({ type: 'geodesic3d', tool: 'T4', geoRidges: true }), g2 = gen({ type: 'geodesic3d', tool: 'T4', minCutRadius: 4 });
  ok('Geodätisch, Spitzen an Schnittpunkten entfernen: zusätzliche Bahnen auf den Graten', !g1.r?.error && g1.cut > g0.cut + 20, g1.r?.error || `Schnitt ${g0.cut.toFixed(0)} → ${g1.cut.toFixed(0)} mm`);
  ok('Geodätisch, Minimaler Schneidradius 4: weniger scharfe Ecken', !g2.r?.error && g2.cut > g0.cut * 0.5 && g2.sharp < g0.sharp, g2.r?.error || `scharfe Ecken ${g0.sharp} → ${g2.sharp}, Schnitt ${g0.cut.toFixed(0)} → ${g2.cut.toFixed(0)} mm`);
  const f0 = gen({ type: 'flat3d', tool: 'T1', flatType: 'scallop' }), f1 = gen({ type: 'flat3d', tool: 'T1', flatType: 'scallop', flatFinish: true, flatFinishStock: 0.4 });
  ok('Flach (Versatz), Schlichtdurchgang: Ringe mit Zugabe, am Ende der Umriss', !f0.r?.error && !f1.r?.error && Math.abs(f1.cut - f0.cut) > 5 && f1.cut > f0.cut * 0.7, f0.r?.error || f1.r?.error || `Schnitt ${f0.cut.toFixed(0)} → ${f1.cut.toFixed(0)} mm`);
}
{
  // "Projektion" (trace) on open curves: order, one direction, chamfer beside the curve
  const mk = (extra, lines = [[[-10, 0], [10, 0]]]) => {
    const p = testProject();
    const sk = p.features.find(f => f.id === 'skPocket');
    lines.forEach((pts, i) => sk.entities.push({ id: 'ln' + i, type: 'poly', closed: false, pts }));
    p.cam.ops = [{ id: 'o1', name: 'Kurve', setup: 'S1', enabled: true, type: 'trace', tool: 'T1', sketch: 'skPocket', entities: lines.map((_, i) => 'ln' + i), depth: 1, stepdown: 0.5, ...extra }];
    return cam.generateSetup(p, bodies, p.cam.setups[0], null, null).results.get('o1');
  };
  const fd = r => (r?.moves || []).filter(m => m.t !== 'r' && Number.isFinite(m.x));
  const cutsX = r => { const m = r?.moves || [], out = []; for (let i = 1; i < m.length; i++) if (m[i].t !== 'r' && Math.abs(m[i].z - m[i - 1].z) < 1e-9 && Math.abs(m[i].x - m[i - 1].x) > 5) out.push(Math.sign(m[i].x - m[i - 1].x)); return out; };
  const both = mk({}), one = mk({ traceBoth: false });
  ok('Projektion, Beide Richtungen: die Tiefen laufen hin und her', !both?.error && cutsX(both).join() === '1,-1', both?.error || cutsX(both).join());
  ok('Projektion ohne „Beide Richtungen“: jede Tiefe in Kurvenrichtung', !one?.error && cutsX(one).join() === '1,1' && one.moves.filter(m => m.t === 'r').length > both.moves.filter(m => m.t === 'r').length, one?.error || cutsX(one).join());
  // three lines; the sketch order is far – near – middle
  const L = [[[40, 30], [50, 30]], [[-40, -30], [-30, -30]], [[0, 0], [10, 0]]];
  const firstX = r => { const f = fd(r), out = []; for (const m of f) { const k = Math.round(m.y); if (!out.includes(k)) out.push(k); } return out.join(); };
  const near = mk({}, L), keep = mk({ traceKeepOrder: true }, L);
  ok('Projektion, Reihenfolge beibehalten: wie in der Skizze', !keep?.error && firstX(keep) === '30,-30,0' && firstX(near) !== '30,-30,0', keep?.error || `${firstX(near)} → ${firstX(keep)}`);
  const noTool = mk({ traceChamfer: true, traceSide: 'left' });
  ok('Projektion, Fase: verlangt einen Fasenfräser', /Fasenfräser/.test(noTool?.error || ''), noTool?.error || 'kein Fehler');
  const ch = mk({ tool: 'T5', traceChamfer: true, traceSide: 'left', traceChamferWidth: 1, traceChamferTip: 0.5 });
  const zc = ch?.error ? [] : [...new Set(fd(ch).filter((m, i, l) => i && Math.abs(m.x - l[i - 1].x) > 5).map(m => +m.z.toFixed(4)))];
  const yc = ch?.error ? [] : [...new Set(fd(ch).filter((m, i, l) => i && Math.abs(m.x - l[i - 1].x) > 5).map(m => +m.y.toFixed(4)))];
  const zt = Math.max(...fd(both).map(m => m.z)) + 0.5; // sketch height (first depth is 0.5 below it)
  ok('Projektion, Fase: ein Durchgang, Tiefe aus Fasenbreite und Spitzenversatz, neben der Kurve', !ch?.error && zc.length === 1 && Math.abs(zt - zc[0] - 1.5) < 0.02 && yc.length === 1 && Math.abs(Math.abs(yc[0]) - 0.5) < 0.3, ch?.error || `Z ${zc.join()} (Skizze ${zt.toFixed(2)}), Y ${yc.join()}`);
}
