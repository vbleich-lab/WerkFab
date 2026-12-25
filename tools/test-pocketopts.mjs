// Options of the 2D pocket, the 2D contour and facing: order, both ways, spiral, smoothing, helix limits, lead
// feed, vertical leads. Run: node tools/test-pocketopts.mjs
import './lib/node-env.mjs';
const { partBodies, testProject, POCKET } = await import('./lib/testpart.mjs');
const cam = await import('../js/cam.js');
const ok = (n, c, x = '') => { console.log((c ? 'OK   ' : 'FEHL ') + n + (x === '' ? '' : '  ' + x)); if (!c) process.exitCode = 1; };
const bodies = partBodies();
const run = (op, toolPatch = null) => {
  const p = testProject();
  if (toolPatch) Object.assign(p.cam.tools.find(t => t.id === op.tool), toolPatch);
  p.cam.ops = [{ id: 'o1', name: op.type, setup: 'S1', enabled: true, ...op }];
  const g = cam.generateSetup(p, bodies, p.cam.setups[0], null, null), r = g.results.get('o1');
  const tool = p.cam.tools.find(t => t.id === op.tool);
  return { r, tool, feeds: (r?.moves || []).filter(m => m.t === 'f'), rapids: (r?.moves || []).filter(m => m.t === 'r').length };
};
const base = { type: 'pocket', tool: 'T2', sketch: 'skPocket', entities: 'all' };
const P0 = run(base), R = P0.tool.dia / 2;
const inside = x => x.feeds.every(m => m.x >= POCKET.x + R - 0.02 && m.x <= POCKET.x + POCKET.w - R + 0.02 && m.y >= POCKET.y + R - 0.02 && m.y <= POCKET.y + POCKET.h - R + 0.02);
// the wall is reached everywhere: some move lies on each of the four wall lines
const wall = x => [m => Math.abs(m.x - (POCKET.x + R)), m => Math.abs(m.x - (POCKET.x + POCKET.w - R)), m => Math.abs(m.y - (POCKET.y + R)), m => Math.abs(m.y - (POCKET.y + POCKET.h - R))].every(d => x.feeds.some(m => d(m) < 0.03));
ok('2D-Tasche ohne Optionen', !P0.r?.error && inside(P0) && wall(P0), P0.r?.error || `${P0.feeds.length} Vorschubwege, Weg ${P0.r.length.toFixed(0)} mm`);

const sp = run({ ...base, morphSpiral: true });
ok('Morph-Spirale: durchgehende Bahn, die Wand wird erreicht', !sp.r?.error && inside(sp) && wall(sp) && sp.rapids <= P0.rapids, sp.r?.error || `Weg ${sp.r.length.toFixed(0)} mm, ${sp.rapids} Eilgänge (Ringe: ${P0.rapids})`);
// rings keep a few fixed distances from the wall; the spiral passes through all distances in between
{
  const dist = x => { const zb = Math.min(...x.feeds.map(m => m.z)); return new Set(x.feeds.filter(m => Math.abs(m.z - zb) < 1e-6).map(m => Math.round(Math.min(m.x - POCKET.x, POCKET.x + POCKET.w - m.x, m.y - POCKET.y, POCKET.y + POCKET.h - m.y) * 20))).size; };
  ok('Morph-Spirale: die Bahn wandert stetig nach außen', dist(sp) > 3 * dist(P0), `${dist(sp)} verschiedene Wandabstände (Ringe: ${dist(P0)})`);
}
const bw = run({ ...base, bothWays: true });
// turning sense of the closed passes: with "both ways" both senses occur
const senses = x => { const zb = Math.min(...x.feeds.map(m => m.z)), l = x.feeds.filter(m => Math.abs(m.z - zb) < 1e-6); let pos = 0, neg = 0; const cx = POCKET.x + POCKET.w / 2, cy = POCKET.y + POCKET.h / 2; for (let i = 1; i < l.length; i++) { const c = (l[i - 1].x - cx) * (l[i].y - cy) - (l[i - 1].y - cy) * (l[i].x - cx); if (c > 1e-6) pos += c; else if (c < -1e-6) neg -= c; } return [pos, neg]; };
const [a0, b0] = senses(P0), [a1, b1] = senses(bw);
ok('Beide Richtungen: die Ringe laufen abwechselnd andersherum', !bw.r?.error && inside(bw) && wall(bw) && Math.min(a1, b1) > 0.2 * Math.max(a1, b1) && Math.min(a0, b0) < 0.1 * Math.max(a0, b0), `Umlaufsinn ${a1.toFixed(0)} / ${b1.toFixed(0)} (ohne: ${a0.toFixed(0)} / ${b0.toFixed(0)})`);
const sd = run({ ...base, smoothDev: 0.5 });
ok('Glättungsabweichung: Bahn wird berechnet, die Wand bleibt genau', !sd.r?.error && inside(sd) && wall(sd) && Math.abs(sd.r.length - P0.r.length) > 0.5, sd.r?.error || `Weg ${sd.r.length.toFixed(0)} mm statt ${P0.r.length.toFixed(0)} mm`);
const nc = run({ ...base, stepover: 0.95, allowCusps: false }), wc = run({ ...base, stepover: 0.95 });
ok('Ohne Querzustellungsspitzen: die Zustellung wird begrenzt', !nc.r?.error && !wc.r?.error && nc.r.length > wc.r.length * 1.1 && inside(nc), nc.r?.error || wc.r?.error || `Weg ${nc.r.length.toFixed(0)} mm statt ${wc.r.length.toFixed(0)} mm`);
// helix entry
const zs = x => x.feeds.filter((m, i, a) => i > 0 && m.z < a[i - 1].z - 1e-9 && Math.hypot(m.x - a[i - 1].x, m.y - a[i - 1].y) > 1e-4);
const hx = run({ ...base, rampType: 'helix', ramp: 3 }), hm = run({ ...base, rampType: 'helix', ramp: 3, rampMaxStep: 0.1 });
ok('Helix mit maximaler Rampentiefenzustellung: mehr Umläufe', !hx.r?.error && !hm.r?.error && zs(hm).length > 1.5 * zs(hx).length && inside(hm), hx.r?.error || hm.r?.error || `${zs(hm).length} statt ${zs(hx).length} Stücke abwärts`);
const hbig = run({ ...base, rampType: 'helix', ramp: 3, helixDia: 40 }), hmin = run({ ...base, rampType: 'helix', ramp: 3, helixDia: 40, minRampDia: 4 });
const span = x => { const d = zs(x); return d.length ? Math.max(...d.map(m => m.x)) - Math.min(...d.map(m => m.x)) : 0; };
ok('Minimaler Rampendurchmesser: kleinere Helix, wo die große nicht passt', !hmin.r?.error && inside(hmin) && span(hmin) > 3 && span(hmin) < 30 && zs(hmin).length > 30, hmin.r?.error || `Helixbreite ${span(hmin).toFixed(1)} mm (ohne Mindestmaß: ${span(hbig).toFixed(1)} mm)`);
const hc = run({ ...base, rampType: 'helix', ramp: 3, helixClear: 3 });
ok('Radialer Helix-Sicherheitsabstand: die Helix hält Abstand zur Wand', !hc.r?.error && zs(hc).every(m => m.x >= POCKET.x + R + 3 - 0.05 && m.x <= POCKET.x + POCKET.w - R - 3 + 0.05 && m.y >= POCKET.y + R + 3 - 0.05 && m.y <= POCKET.y + POCKET.h - R - 3 + 0.05) && zs(hc).length > 30, hc.r?.error || `${zs(hc).length} Stücke abwärts`);

// contour
const cb = { type: 'contour', tool: 'T2', sketch: 'skPocket', entities: 'all', side: 'inside', leadInOn: true, leadIn: 2, leadOutOn: true };
const c0 = run(cb, { leadOutFeed: 333 }), c1 = run({ ...cb, leadEndDist: 5 }, { leadOutFeed: 333 });
const slow = x => { let s = 0; const zb = Math.min(...x.feeds.map(m => m.z)); for (let i = 1; i < x.feeds.length; i++) { const a = x.feeds[i - 1], b = x.feeds[i]; if (b.f === 333 && Math.abs(b.z - zb) < 1e-6 && Math.abs(a.z - zb) < 1e-6) s += Math.hypot(b.x - a.x, b.y - a.y); } return s; };
ok('Endabstand Ein-/Ausfahrt: 5 mm vor dem Ende schon im Ausfahrvorschub', !c0.r?.error && !c1.r?.error && Math.abs(c0.r.length - c1.r.length) < 1e-6 && Math.abs(slow(c1) - slow(c0) - 5) < 0.05, c0.r?.error || c1.r?.error || `${slow(c1).toFixed(2)} mm statt ${slow(c0).toFixed(2)} mm im Ausfahrvorschub (unterste Ebene)`);
const ca = run({ ...cb, compType: 'wear' }), cz = run({ ...cb, compType: 'wear', compAllowance: 2 });
ok('Kompensationsradius-Zugabe rundet die Innenecken', !ca.r?.error && !cz.r?.error && cz.r.length < ca.r.length - 1, ca.r?.error || cz.r?.error || `Weg ${cz.r.length.toFixed(1)} mm statt ${ca.r.length.toFixed(1)} mm`);

// facing with vertical leads
const f0 = run({ type: 'face', tool: 'T1' }), f1 = run({ type: 'face', tool: 'T1', faceLeadIn: true, faceLeadOut: true, faceLeadV: 3 });
const zmin = x => Math.min(...x.feeds.map(m => m.z));
const arcs = f1.feeds.filter(m => m.z > zmin(f1) + 1e-6 && m.z < zmin(f1) + 3 - 1e-6).length;
ok('Planfräsen mit vertikalem Ein-/Ausfahrradius', !f0.r?.error && !f1.r?.error && arcs >= 14 && Math.abs(zmin(f0) - zmin(f1)) < 1e-9, f0.r?.error || f1.r?.error || `${arcs} Bogenpunkte über der Fläche`);
