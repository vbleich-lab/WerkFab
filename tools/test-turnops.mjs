// Turning with the grooving tool (roughing, finishing) and chamfer turning on the example shaft.
// Run: node tools/test-turnops.mjs
import './lib/node-env.mjs';
const THREE = await import('three');
const cam = await import('../js/cam.js');
const { exampleTurning } = await import('../js/example.js');
const ok = (n, c, x = '') => { console.log((c ? 'OK   ' : 'FEHL ') + n + (x === '' ? '' : '  ' + x)); if (!c) process.exitCode = 1; };
const PTS = exampleTurning().features[0].entities[0].pts;
// outer radius of the example shaft at z (from its sketch)
const outer = z => { let r = 0; for (let i = 0; i < PTS.length; i++) { const a = PTS[i], b = PTS[(i + 1) % PTS.length]; if (Math.abs(a[1] - b[1]) < 1e-9) continue; const u = (z - a[1]) / (b[1] - a[1]); if (u >= 0 && u <= 1) r = Math.max(r, a[0] + (b[0] - a[0]) * u); } return r; };
const run = op => {
  const p = exampleTurning();
  p.machines = []; p.posts = [];
  const prof = PTS.map(([r, z]) => new THREE.Vector2(r, z));
  prof.push(prof[0].clone());
  const geo = new THREE.LatheGeometry(prof, 256);
  geo.rotateX(Math.PI / 2);
  const st = p.cam.setups[0];
  p.cam.ops = [{ id: 'o1', setup: st.id, enabled: true, name: op.type, ...op }];
  const r = cam.generateSetup(p, [{ id: 'shaft', geometry: geo.toNonIndexed() }], st, null, null).results.get('o1');
  return { r, feeds: (r?.moves || []).filter(m => m.t === 'f') };
};
{
  // the groove Ø20 between z = 37.5 and 42.5 (walls Ø24), tool 3 mm wide
  const g = run({ type: 'tgrough', tool: 'L2', zStart: 44, zEnd: 36, stockToLeave: 0.2 });
  const m = g.r?.moves || [], xs = g.feeds.map(q => q.x), low = Math.min(...xs);
  ok('Stechdrehen Schruppen: Einstiche bis auf Kontur plus Aufmaß', !g.r?.error && g.feeds.length >= 2 && Math.abs(low - 10.2) < 0.03, g.r?.error || `${g.feeds.length} Einstiche, tiefster Radius ${low.toFixed(3)}`);
  const zs = [...new Set(g.feeds.map(q => +q.z.toFixed(2)))];
  ok('Stechdrehen Schruppen: mehrere Einstiche nebeneinander, nur radial', zs.length >= 2 && m.every((q, i) => !i || q.t !== 'f' || Math.abs(q.z - m[i - 1].z) < 1e-6), `Z = ${zs.join(', ')}`);
  // nowhere below the contour: the insert covers [z - 1.5, z + 1.5]
  const gouge = Math.max(...g.feeds.map(q => Math.max(...[-1.5, -0.75, 0, 0.75, 1.5].map(d => outer(q.z + d))) - q.x));
  ok('Stechdrehen Schruppen: nirgends unter der Kontur', gouge < 0.01 - 0.2 + 0.2, `größte Verletzung ${gouge.toFixed(3)} mm`);
  const pk = run({ type: 'tgrough', tool: 'L2', zStart: 44, zEnd: 36, peck: 1 });
  ok('Stechdrehen Schruppen mit Entspanen: mehr Vorschubwege', !pk.r?.error && pk.feeds.length > g.feeds.length, pk.r?.error || `${pk.feeds.length} statt ${g.feeds.length}`);
}
{
  const g = run({ type: 'tgfinish', tool: 'L2', zStart: 44, zEnd: 36 });
  const xs = g.feeds.map(q => q.x), low = Math.min(...xs);
  ok('Stechdrehen Schlichten: Nutgrund auf Maß', !g.r?.error && Math.abs(low - 10) < 0.02, g.r?.error || `tiefster Radius ${low.toFixed(3)}`);
  // two passes: the tool is lifted once in between
  const m = g.r?.moves || [];
  let passes = 0;
  m.forEach((q, i) => { if (q.t === 'f' && i && m[i - 1].t !== 'f') passes++; });
  ok('Stechdrehen Schlichten: zwei Durchgänge, von beiden Seiten', passes === 2, `${passes} Durchgänge`);
  const gouge = Math.max(...g.feeds.map(q => Math.max(...[-1.5, -0.75, 0, 0.75, 1.5].map(d => outer(q.z + d))) - q.x));
  ok('Stechdrehen Schlichten: nirgends unter der Kontur', gouge < 0.02, `größte Verletzung ${gouge.toFixed(3)} mm`);
}
{
  const c = run({ type: 'tchamfer', tool: 'L1', width: 0.5 });
  const zc = [...new Set(c.feeds.map(q => Math.round(q.z)))];
  ok('Fase drehen: vordere Kante (z = 70) und Schulter (z = 30)', !c.r?.error && zc.includes(70) && zc.includes(30), c.r?.error || `Vorschub bei z ≈ ${zc.join(', ')}`);
  const one = run({ type: 'tchamfer', tool: 'L1', width: 0.5, zStart: 71, zEnd: 60 });
  const z1 = [...new Set(one.feeds.map(q => Math.round(q.z)))];
  ok('Fase drehen: Bereich in Z begrenzt', !one.r?.error && z1.every(z => z >= 60), one.r?.error || `z ≈ ${z1.join(', ')}`);
  const none = run({ type: 'tchamfer', tool: 'L1', width: 0.5, zStart: 20, zEnd: 5 });
  ok('Fase drehen ohne Kante im Bereich: Meldung', /Keine Kante/.test(none.r?.error || ''), none.r?.error || 'keine Meldung');
}
{
  // options read from the dialogs: direction and reduced feed of facing, pecking, passes of groove finishing, chamfer angle
  const fin = run({ type: 'tface', tool: 'L1', stepdown: 0.5 }), fout = run({ type: 'tface', tool: 'L1', stepdown: 0.5, faceDir: 'out' });
  const firstCut = g => { const m = g.r.moves, i = m.findIndex((q, k) => k && q.t === 'f' && Math.abs(q.z - m[k - 1].z) < 1e-9 && Math.abs(q.x - m[k - 1].x) > 1); return m[i].x - m[i - 1].x; };
  ok('Plandrehen: von außen nach innen bzw. von innen nach außen', !fin.r?.error && !fout.r?.error && firstCut(fin) < 0 && firstCut(fout) > 0, `${firstCut(fin).toFixed(1)} / ${firstCut(fout).toFixed(1)} mm`);
  const fs = run({ type: 'tface', tool: 'L1', stepdown: 0.5, slowFeed: true, slowDia: 8, slowPct: 40 });
  const slow = fs.feeds.filter(q => Math.abs(q.f - 300 * 0.4) < 1e-6), fast = fs.feeds.filter(q => Math.abs(q.f - 300) < 1e-6);
  ok('Plandrehen, reduzierter Vorschub zur Mitte: ab Ø8 mit 40 %', slow.length > 0 && fast.length > 0 && fast.every(q => q.x >= 4 - 1e-6) && slow.every(q => q.x <= 4 + 1e-6), `${fast.length} schnelle, ${slow.length} langsame Wege`);
  const p0 = run({ type: 'tpart', tool: 'L2' }), p1 = run({ type: 'tpart', tool: 'L2', peck: 2, slowFeed: true });
  ok('Abstechen mit Entspantiefe und reduziertem Vorschub: bis unter die Mitte', !p1.r?.error && p1.feeds.length > p0.feeds.length + 3 && Math.min(...p1.feeds.map(q => q.x)) < 0 && p1.feeds.some(q => Math.abs(q.f - 30) < 1e-6), p1.r?.error || `${p1.feeds.length} statt ${p0.feeds.length} Wege`);
  const g0 = run({ type: 'tgroove', tool: 'L2', z: 40, width: 5, dia: 20 }), g1 = run({ type: 'tgroove', tool: 'L2', z: 40, width: 5, dia: 20, peck: 0.5 });
  ok('Einstechen mit Entspantiefe: mehr Wege, gleiche Tiefe', !g1.r?.error && g1.feeds.length > g0.feeds.length && Math.abs(Math.min(...g1.feeds.map(q => q.x)) - 10) < 1e-6, g1.r?.error || `${g1.feeds.length} statt ${g0.feeds.length}`);
  const r0 = run({ type: 'tgrough', tool: 'L2', zStart: 44, zEnd: 36 }), r1 = run({ type: 'tgrough', tool: 'L2', zStart: 44, zEnd: 36, grDir: 'back' });
  ok('Stechdrehen Schruppen von hinten nach vorne', !r1.r?.error && r1.feeds[0].z < r0.feeds[0].z - 1 && r1.feeds.length === r0.feeds.length, r1.r?.error || `erster Einstich bei Z ${r1.feeds[0].z.toFixed(1)} statt ${r0.feeds[0].z.toFixed(1)}`);
  const len = g => { let s = 0; const m = g.r.moves; for (let i = 1; i < m.length; i++) if (m[i].t === 'f') s += Math.hypot(m[i].x - m[i - 1].x, m[i].z - m[i - 1].z); return s; };
  const s0 = run({ type: 'tgfinish', tool: 'L2', zStart: 44, zEnd: 36 }), s3 = run({ type: 'tgfinish', tool: 'L2', zStart: 44, zEnd: 36, finishPasses: 3, finishStepover: 0.2 }), sp = run({ type: 'tgfinish', tool: 'L2', zStart: 44, zEnd: 36, springPass: true });
  ok('Stechdrehen Schlichten: drei Querzustellungen, Grund auf Maß', !s3.r?.error && len(s3) > 2.5 * len(s0) && Math.abs(Math.min(...s3.feeds.map(q => q.x)) - 10) < 0.02, s3.r?.error || `${len(s3).toFixed(0)} statt ${len(s0).toFixed(0)} mm`);
  ok('Stechdrehen Schlichten mit Federschnitt: Kontur zweimal', !sp.r?.error && Math.abs(len(sp) - 2 * len(s0)) < 0.05 * len(s0), sp.r?.error || `${len(sp).toFixed(0)} statt ${len(s0).toFixed(0)} mm`);
  const c45 = run({ type: 'tchamfer', tool: 'L1', width: 0.5, zStart: 71, zEnd: 60 }), c30 = run({ type: 'tchamfer', tool: 'L1', width: 0.5, zStart: 71, zEnd: 60, chamferAngle: 30 }), cr = run({ type: 'tchamfer', tool: 'L1', width: 0.5, zStart: 71, zEnd: 60, chamferReverse: true });
  const zlo = g => Math.min(...g.feeds.map(q => q.z));
  ok('Fase drehen mit 30°: längere Fase entlang der Achse', !c30.r?.error && zlo(c30) < zlo(c45) - 0.2, c30.r?.error || `bis Z ${zlo(c30).toFixed(2)} statt ${zlo(c45).toFixed(2)}`);
  ok('Fase drehen, Durchgang umgekehrt: beginnt am Durchmesser', !cr.r?.error && cr.feeds[1].z < c45.feeds[1].z - 0.2, cr.r?.error || `Z ${cr.feeds[1].z.toFixed(2)} statt ${c45.feeds[1].z.toFixed(2)}`);
}
{
  // "Kontur drehen": the profile sketch of the example itself as the curve
  const sk = exampleTurning().features[0];
  const pj = run({ type: 'tproject', tool: 'L1', sketch: sk.id, entities: 'all', stockToLeave: 0.5 });
  const xs = pj.feeds.map(q => q.x), zs = pj.feeds.map(q => q.z);
  ok('Kontur drehen: folgt der Skizze durch die Achse', !pj.r?.error && pj.feeds.length > 10 && Math.max(...zs) > 69 && Math.min(...zs) < 1 && Math.max(...xs) > 15.4, pj.r?.error || `${pj.feeds.length} Wege, Z ${Math.min(...zs).toFixed(1)}…${Math.max(...zs).toFixed(1)}, R bis ${Math.max(...xs).toFixed(2)}`);
  const p3 = run({ type: 'tproject', tool: 'L1', sketch: sk.id, entities: 'all', finishPasses: 3, finishStepover: 0.5 });
  ok('Kontur drehen: drei Querzustellungen', !p3.r?.error && p3.feeds.length > 2.5 * pj.feeds.length, p3.r?.error || `${p3.feeds.length} statt ${pj.feeds.length} Wege`);
}
{
  // part handling: the values of the operation stand in the entered code as {z} {f} {s} {dwell}
  const post = await import('../js/post.js');
  const p = exampleTurning();
  p.machines = []; p.posts = [];
  const prof = PTS.map(([r, z]) => new THREE.Vector2(r, z));
  prof.push(prof[0].clone());
  const geo = new THREE.LatheGeometry(prof, 256);
  geo.rotateX(Math.PI / 2);
  const st = p.cam.setups[0], mo = { setup: st.id, enabled: true, type: 'manual' };
  p.cam.ops = [p.cam.ops[0], { ...mo, id: 'h1', name: 'Greifen', manualKind: 'subGrab', manualText: 'G0 B{z}\nG1 B-5. F{f}\nM3 S{s}\nG4 X{dwell}', manualZ: -120.5, manualF: 800, manualS: 500, manualDwell: 1.5 },
    { ...mo, id: 'h2', name: 'Ohne Wert', manualKind: 'barPull', manualText: 'G1 Z{z} F{f}', manualZ: 30 }];
  const g = cam.generateSetup(p, [{ id: 'shaft', geometry: geo.toNonIndexed() }], st, null, null);
  g.setup = st;
  ok('Bauteilhandhabung: fehlender Wert für {f} wird gemeldet', /\{f\}/.test(g.results.get('h2')?.error || ''), g.results.get('h2')?.error || 'kein Fehler');
  p.cam.ops.pop();
  const g2 = cam.generateSetup(p, [{ id: 'shaft', geometry: geo.toNonIndexed() }], st, null, null);
  g2.setup = st;
  const code = post.postProcess(p, g2, null, {}).code;
  ok('Bauteilhandhabung: Werte im NC-Code eingesetzt', /^G0 B-120\.5$/m.test(code) && /^G1 B-5\. F800$/m.test(code) && /^M3 S500$/m.test(code) && /^G4 X1\.5$/m.test(code) && !/\{/.test(code.split('\n').filter(l => /B-|G4 X/.test(l)).join('')), (code.split('\n').filter(l => /B-|G4 X|M3 S500/.test(l)).join(' | ')));
}
{
  // thread turning: spring passes, multi-start, flank infeed
  const base = { type: 'tthread', tool: 'L3', zStart: 70, zEnd: 55, majorDia: 20, pitch: 1.5, passes: 4 };
  const th = m => (m.r?.moves || []).filter(q => q.t === 'th' || q.thread || q.pitch);
  const a = run(base), b = run({ ...base, threadSpring: 2 }), c = run({ ...base, threadStarts: 2 }), d = run({ ...base, threadInfeed: 29 });
  const na = th(a).length, nb = th(b).length, nc = th(c).length;
  ok('Gewinde: zwei Federschnitte auf der letzten Tiefe', !b.r?.error && na === 4 && nb === 6 && Math.abs(th(b)[5].x - th(b)[3].x) < 1e-9, b.r?.error || `${na} → ${nb} Schnitte`);
  ok('Gewinde zweigängig: doppelte Schnittzahl und doppelte Steigung', !c.r?.error && nc === 8 && Math.abs((th(c)[0].pitch ?? 0) - 3) < 1e-9, c.r?.error || `${nc} Schnitte, Steigung ${th(c)[0]?.pitch}`);
  const starts = m => (m.r?.moves || []).map((q, i, arr) => (th(m).includes(q) ? arr[i - 1].z : null)).filter(v => v != null);
  const sd = starts(d), sa = starts(a);
  ok('Gewinde mit Zustellwinkel: Startpunkt wandert entlang der Flanke', !d.r?.error && sd.length === 4 && sd[0] < sd[3] - 0.1 && Math.abs(sd[3] - sa[3]) < 1e-9 && new Set(sa.map(v => v.toFixed(6))).size === 1, d.r?.error || sd.map(v => v.toFixed(3)).join(' '));
}
{
  // groove: dwell at the bottom before the retract
  const post = await import('../js/post.js');
  const p = exampleTurning();
  p.machines = []; p.posts = [];
  const prof = PTS.map(([r, z]) => new THREE.Vector2(r, z));
  prof.push(prof[0].clone());
  const geo = new THREE.LatheGeometry(prof, 256);
  geo.rotateX(Math.PI / 2);
  const st = p.cam.setups[0];
  p.cam.ops = [{ id: 'g1', setup: st.id, enabled: true, name: 'Einstich', type: 'tgroove', tool: 'L2', z: 40, width: 5, grooveDwell: 0.5 }];
  const g = cam.generateSetup(p, [{ id: 'shaft', geometry: geo.toNonIndexed() }], st, null, null);
  g.setup = st;
  const r = g.results.get('g1'), dw = (r?.moves || []).filter(m => m.dwell);
  const code = r?.error ? '' : post.postProcess(p, g, null, {}).code;
  ok('Einstechen: Verweilen am Nutgrund, als G4 im Programm', !r?.error && dw.length >= 1 && dw.every(m => Math.abs(m.x - 10) < 0.01) && (code.match(/^G0?4 /gm) || []).length === dw.length, r?.error || `${dw.length} Verweilzeiten, ${(code.match(/^G0?4 /gm) || []).length} G4`);
}
{
  // roughing: even depths, start Z, inner limit, no undercut
  const base = { type: 'trough', tool: 'L1', stepdown: 1.5, stockToLeave: 0.3 };
  const lv = m => [...new Set(m.feeds.filter((q, i, a) => i > 0 && Math.abs(q.x - a[i - 1].x) < 1e-9 && Math.abs(q.z - a[i - 1].z) > 0.5).map(q => q.x.toFixed(4)))].map(Number).sort((a, b) => b - a);
  const a = run(base), e = run({ ...base, evenStep: true }), la = lv(a), le = lv(e);
  const gaps = l => l.slice(1).map((x, i) => l[i] - x);
  ok('Schruppen: gleichmäßige Schnitttiefen', !e.r?.error && le.length > 2 && Math.max(...gaps(le)) - Math.min(...gaps(le)) < 1e-3 && Math.abs(gaps(le)[0] - 1.5) > 0.01 && Math.abs(gaps(la)[0] - 1.5) < 1e-3, e.r?.error || `gleich ${gaps(le).map(v => v.toFixed(3)).join(' ')} | sonst ${gaps(la).map(v => v.toFixed(3)).join(' ')}`);
  const il = run({ ...base, innerLimit: 12 });
  ok('Schruppen: Innenradius begrenzt die Tiefe', !il.r?.error && Math.min(...il.feeds.map(q => q.x)) >= 12 - 1e-6 && Math.min(...a.feeds.map(q => q.x)) < 11, il.r?.error || `tiefster Radius ${Math.min(...il.feeds.map(q => q.x)).toFixed(2)} statt ${Math.min(...a.feeds.map(q => q.x)).toFixed(2)}`);
  const zs = run({ ...base, zStart: 50 });
  ok('Schruppen: Start Z', !zs.r?.error && Math.max(...zs.feeds.map(q => q.z)) <= 51.5 && zs.feeds.length > 3, zs.r?.error || `höchstes Z ${Math.max(...zs.feeds.map(q => q.z)).toFixed(2)}`);
  // the groove Ø20 between z = 37.5 and 42.5 (walls Ø24)
  const lowG = m => Math.min(...m.feeds.filter(q => q.z > 37.5 && q.z < 42.5).map(q => q.x));
  const nu = run({ ...base, noUndercut: true });
  ok('Schruppen ohne Hinterschnitt: der Einstich bleibt stehen', !nu.r?.error && lowG(nu) >= 12.29 && lowG(a) < 12.25 && nu.feeds.length > 5, nu.r?.error || `tiefster Radius am Einstich ${lowG(nu).toFixed(2)} (sonst ${lowG(a).toFixed(2)})`);
}
{
  const a = run({ type: 'trough', tool: 'L1', stepdown: 1.5 }), b = run({ type: 'trough', tool: 'L1', stepdown: 1.5, clearDist: 5 });
  const mx = m => Math.max(...(m.r?.moves || []).map(q => q.x));
  ok('Drehen: Rohteilabstand', !b.r?.error && Math.abs(mx(b) - mx(a) - 3) < 1e-6, b.r?.error || `größter Radius ${mx(a).toFixed(2)} → ${mx(b).toFixed(2)}`);
}
{
  // allowance along the axis: the shoulders keep it, the diameters do not
  const base = { type: 'tfinish', tool: 'L1' };
  const a = run(base), b = run({ ...base, stockZ: 0.3 });
  // distance in Z between the two paths at a radius inside a shoulder
  const zAt = (m, x) => { let best = null; for (let i = 1; i < m.feeds.length; i++) { const p = m.feeds[i - 1], q = m.feeds[i]; if ((p.x - x) * (q.x - x) <= 0 && Math.abs(p.x - q.x) > 0.05) { const u = (x - p.x) / (q.x - p.x), z = p.z + u * (q.z - p.z); if (best == null || z > best) best = z; } } return best; };
  const lowA = Math.min(...a.feeds.map(q => q.x)), lowB = Math.min(...b.feeds.map(q => q.x));
  const xs = [...new Set(a.feeds.map(q => +q.x.toFixed(1)))].sort((p, q) => p - q), xm = (xs[0] + xs[xs.length - 1]) / 2;
  const za = zAt(a, xm), zb = zAt(b, xm);
  ok('Schlichten mit Aufmaß Z: Schulter bleibt um das Aufmaß stehen', !b.r?.error && za != null && zb != null && Math.abs(zb - za - 0.3) < 0.06, b.r?.error || `Z an der Schulter ${za?.toFixed(3)} → ${zb?.toFixed(3)}`);
  ok('Schlichten mit Aufmaß Z: Durchmesser bleiben auf Maß', Math.abs(lowA - lowB) < 0.01, `kleinster Radius ${lowA.toFixed(3)} / ${lowB.toFixed(3)}`);
}
{
  const base = { type: 'trough', tool: 'L1', stepdown: 1.5 };
  const a = run(base), b = run({ ...base, outerLimit: 13 });
  const top = m => Math.max(...m.feeds.filter((q, i, l) => i && Math.abs(q.x - l[i - 1].x) < 1e-6 && Math.abs(q.z - l[i - 1].z) > 1).map(q => q.x));
  ok('Schruppen: Außenradius – die Schnitte beginnen dort', !b.r?.error && top(b) <= 13 - 1.5 + 1e-6 && top(a) > 13 && b.feeds.length < a.feeds.length, b.r?.error || `oberster Schnitt ${top(a).toFixed(2)} → ${top(b).toFixed(2)}`);
}
{
  // spindle and feed modes in the NC program
  const post = await import('../js/post.js');
  const code = (ops, id = 'fanuc-lathe') => {
    const p = exampleTurning();
    p.machines = []; p.posts = [];
    const prof = PTS.map(([r, z]) => new THREE.Vector2(r, z));
    prof.push(prof[0].clone());
    const geo = new THREE.LatheGeometry(prof, 256);
    geo.rotateX(Math.PI / 2);
    const st = p.cam.setups[0];
    p.cam.ops = ops.map((op, i) => ({ id: 'o' + i, setup: st.id, enabled: true, name: op.type + i, ...op }));
    const g = cam.generateSetup(p, [{ id: 'shaft', geometry: geo.toNonIndexed() }], st, null, null);
    g.setup = st;
    return post.postProcess(p, g, null, { postId: id }).code;
  };
  const plain = code([{ type: 'tfinish', tool: 'L1' }]);
  ok('NC ohne die neuen Schalter: G97, kein G96, kein G99', /G97 S\d+ M3/.test(plain) && !/G96|G99|G95/.test(plain));
  const css = code([{ type: 'tfinish', tool: 'L1', css: true, cssVc: 180, cssMax: 2500 }]);
  ok('Fanuc: konstante Schnittgeschwindigkeit mit Drehzahlgrenze', /G50 S2500\s+G96 S180 M3/.test(css) && !/G97/.test(css), css.split('\n').filter(l => /G50|G96|G97/.test(l)).join(' | '));
  const lc = code([{ type: 'tfinish', tool: 'L1', css: true, cssVc: 180, cssMax: 2500 }], 'linuxcnc-lathe');
  ok('LinuxCNC: G96 D… S…', /G96 D2500 S180 M3/.test(lc), lc.split('\n').filter(l => /G96|G97/.test(l)).join(' | '));
  const auto = code([{ type: 'tfinish', tool: 'L1', css: true }]);
  ok('Schnittgeschwindigkeit ohne Angabe: aus Drehzahl und Rohteildurchmesser', /G96 S[1-9]\d* M3/.test(auto), (auto.match(/G96 S\d+/) || [''])[0]);
  const ccw = code([{ type: 'tfinish', tool: 'L1', spinDir: 'ccw' }]);
  ok('Spindelrotation gegen den Uhrzeigersinn: M4', /G97 S\d+ M4/.test(ccw) && !/ M3\b/.test(ccw));
  const fr = code([{ type: 'tfinish', tool: 'L1', feedRev: true }]);
  const fs = [...fr.matchAll(/F(\d*\.?\d+)/g)].map(m => +m[1]);
  ok('Fanuc: Vorschub pro Umdrehung – G99 und F in mm/U', /\bG99\b/.test(fr.split('G98')[1] || '') && fs.length > 0 && fs.every(f => f > 0 && f < 3), `F: ${[...new Set(fs)].join(', ')}`);
  const mix = code([{ type: 'tfinish', tool: 'L1', feedRev: true, css: true }, { type: 'tfinish', tool: 'L1' }]);
  const tail = mix.split('tfinish1')[1] || '';
  ok('Nächste Operation ohne die Schalter: zurück auf G97 und Vorschub pro Minute', /G97 S\d+ M3/.test(tail) && /\bG98\b/.test(tail) && [...tail.matchAll(/F(\d*\.?\d+)/g)].every(m => +m[1] >= 10), tail.split('\n').filter(l => /G9[6-9]/.test(l)).join(' | '));
  const th = code([{ type: 'tthread', tool: 'L3', zStart: 60, zEnd: 50, pitch: 1.5, passes: 4, css: true, feedRev: true }]);
  ok('Gewinde: immer feste Drehzahl', !/G96|G99/.test(th) || /Passendes/.test(th), th.split('\n').filter(l => /G9[6-9]/.test(l)).join(' | '));
  const nc = code([{ type: 'tthread', tool: 'L3', majorDia: 20, zStart: 60, zEnd: 50, pitch: 1.5, passes: 4, threadFade: true }]);
  ok('Gewindeauslauf im NC-Programm: der Auslaufsatz trägt X und Z', /G3[23] X[\d.]+ Z[\d.-]+/.test(nc) && !/G76|G92 /.test(nc), (nc.match(/G3[23][^\n]*/g) || []).slice(0, 3).join(' | '));
}
{
  const a = run({ type: 'tfinish', tool: 'L1' }), b = run({ type: 'tfinish', tool: 'L1', finishPasses: 3, finishStepover: 0.25 });
  const lifts = m => (m.r?.moves || []).filter((q, i, l) => i && q.t === 'r' && l[i - 1].t === 'f').length;
  // radius of the passes on the Ø24 collar next to the groove (z = 45)
  const at = m => [...new Set(m.feeds.filter(q => Math.abs(q.z - 45) < 0.6).map(q => +q.x.toFixed(2)))].sort((p, q) => p - q);
  ok('Schlichten mit drei Querzustellungen: drei Durchgänge, der letzte auf Maß', !b.r?.error && lifts(b) === lifts(a) + 2 && b.feeds.length > 2.5 * a.feeds.length, b.r?.error || `${lifts(a)} → ${lifts(b)} Rückzüge, Radien bei Z45: ${at(b).join(', ')}`);
  const zs = run({ type: 'tfinish', tool: 'L1', zStart: 50 });
  ok('Schlichten: Start Z', !zs.r?.error && Math.max(...zs.feeds.map(q => q.z)) <= 50 + 1e-6, zs.r?.error || '');
  const g1 = run({ type: 'tgroove', tool: 'L2', z: 40, width: 3, dia: 20 }), g3 = run({ type: 'tgroove', tool: 'L2', z: 40, width: 3, dia: 20, zList: '30; 20,5' });
  const zz = [...new Set(g3.feeds.map(q => +q.z.toFixed(2)))].sort((p, q) => p - q);
  ok('Einstechen an mehreren Positionen', !g3.r?.error && zz.join() === '20.5,30,40' && g3.feeds.length === 3 * g1.feeds.length, g3.r?.error || `Z = ${zz.join(', ')}`);
}
{
  // finishing: groove suppression and direction
  const a = run({ type: 'tfinish', tool: 'L1' }), n = run({ type: 'tfinish', tool: 'L1', noUndercut: true }), b = run({ type: 'tfinish', tool: 'L1', finDir: 'back' });
  const lowG = m => Math.min(...m.feeds.filter(q => q.z > 38 && q.z < 42).map(q => q.x), Infinity);
  ok('Schlichten mit Nutunterdrückung: der Einstich wird überfahren', !n.r?.error && lowG(n) >= 12 - 0.01 && lowG(a) < 11.9, n.r?.error || `Radius im Einstich ${lowG(a).toFixed(2)} → ${lowG(n).toFixed(2)}`);
  const fa = a.feeds, fb = b.feeds;
  ok('Schlichten von hinten nach vorne: gleiche Kontur, umgekehrte Richtung', !b.r?.error && fb[0].z < fb[fb.length - 2].z && fa[0].z > fa[fa.length - 2].z && Math.abs(Math.min(...fa.map(q => q.z)) - Math.min(...fb.map(q => q.z))) < 1e-6, b.r?.error || `Z ${fb[0].z.toFixed(1)} → ${fb[fb.length - 2].z.toFixed(1)}`);
}
{
  // rest machining: after a roughing pass that leaves the groove, a second one cuts only there
  const p = exampleTurning();
  p.machines = []; p.posts = [];
  const prof = PTS.map(([r, z]) => new THREE.Vector2(r, z));
  prof.push(prof[0].clone());
  const geo = new THREE.LatheGeometry(prof, 256);
  geo.rotateX(Math.PI / 2);
  const st = p.cam.setups[0];
  const mk = rest => { p.cam.ops = [{ id: 'a', setup: st.id, enabled: true, name: 'a', type: 'trough', tool: 'L1', stepdown: 1.5, innerLimit: 12.2 }, { id: 'b', setup: st.id, enabled: true, name: 'b', type: 'trough', tool: 'L1', stepdown: 1.5, restMach: rest }]; return cam.generateSetup(p, [{ id: 'shaft', geometry: geo.toNonIndexed() }], st, null, null).results.get('b'); };
  const full = mk(false), rest = mk(true);
  const fz = r => (r.moves || []).filter(m => m.t === 'f');
  const xr = fz(rest).map(q => q.x), cuts = r => fz(r).filter((q, i, l) => i && Math.abs(q.x - l[i - 1].x) < 1e-6 && Math.abs(q.z - l[i - 1].z) > 1);
  ok('Restmaterialbearbeitung: nur unterhalb dessen, was die Operation davor geschnitten hat', !rest.error && cuts(rest).length > 0 && cuts(rest).length < cuts(full).length && cuts(rest).every(q => q.x < 12.2) && cuts(full).some(q => q.x > 13), rest.error || `Schnitte ${cuts(full).length} → ${cuts(rest).length}, größter Radius ${Math.max(...cuts(rest).map(q => q.x)).toFixed(2)}`);
}
{
  const a = run({ type: 'tpart', tool: 'L2' }), b = run({ type: 'tpart', tool: 'L2', partRapid: false });
  const last = m => { const l = m.r?.moves || [], i = l.findIndex(q => q.x < 0); return l[i + 1]; }; // the move after the cut has reached the axis
  ok('Abstechen ohne Eilgangrückzug: der Rückzug läuft im Vorschub', !b.r?.error && last(a).t === 'r' && last(b).t === 'f' && Math.abs(last(a).x - last(b).x) < 1e-9, b.r?.error || `${last(a).t} → ${last(b).t}`);
}
{
  const a = run({ type: 'tpart', tool: 'L2' }), b = run({ type: 'tpart', tool: 'L2', partFinish: true, partFinishStock: 0.3 });
  const zs = m => [...new Set((m.r?.moves || []).filter(q => q.t === 'f').map(q => +q.z.toFixed(3)))].sort((p, q) => p - q);
  const za = zs(a), zb = zs(b), minX = (m, z) => Math.min(...m.r.moves.filter(q => q.t === 'f' && Math.abs(q.z - z) < 1e-6).map(q => q.x));
  ok('Abstechen mit Schlichtdurchgang: erst ein Schnitt 0,3 mm neben dem Teil, der einen Kern lässt, dann der Schnitt am Maß', !b.r?.error && za.length === 1 && zb.length === 2 && Math.abs(zb[1] - za[0]) < 1e-6 && Math.abs(zb[1] - zb[0] - 0.3) < 1e-6 && minX(b, zb[0]) >= 1 && minX(b, zb[1]) < 0, b.r?.error || JSON.stringify(zb));
}
{
  const base = { type: 'tthread', tool: 'L3', zStart: 70, zEnd: 55, majorDia: 20, pitch: 1.5, passes: 4 };
  const a = run(base), b = run({ ...base, threadFade: true });
  const th = m => (m.r?.moves || []).filter(q => q.t === 't');
  const ta = th(a), tb = th(b), l2 = tb[tb.length - 1], l1 = tb[tb.length - 2];
  ok('Gewinde mit ausgeblendetem Ende: letzter Gang läuft bei gleicher Steigung auf den Außendurchmesser aus', !b.r?.error && tb.length === 2 * ta.length && Math.abs(l1.z - 56.5) < 1e-6 && Math.abs(l2.z - 55) < 1e-6 && Math.abs(l2.x - 10) < 1e-6 && l1.x < 10 && l2.pitch === l1.pitch, b.r?.error || `${ta.length} → ${tb.length}, X ${l1?.x} → ${l2?.x}`);
}
{
  const b = { type: 'tgrough', tool: 'L2', zStart: 44, zEnd: 36 };
  const zs = m => new Set((m.r?.moves || []).filter(q => q.t === 'f').map(q => +q.z.toFixed(3))).size;
  const r0 = run(b), r1 = run({ ...b, grOverlap: 60 }), r2 = run({ ...b, grRapid: false }), r3 = run({ ...b, peck: 1, grRetract: 0.8 });
  const rap = m => (m.r?.moves || []).filter(q => q.t === 'r').length;
  ok('Stechdrehen schruppen: mehr Überlappung gibt mehr Einstiche', !r1.r?.error && zs(r1) > zs(r0), `${zs(r0)} → ${zs(r1)}`);
  ok('Stechdrehen schruppen ohne Eilgangrückzug: aus der Nut im Vorschub', !r2.r?.error && rap(r2) < rap(r0) && zs(r2) === zs(r0), `Eilgänge ${rap(r0)} → ${rap(r2)}`);
  const mv = r3.r?.moves || [], i = mv.findIndex((q, k) => k > 0 && q.t === 'r' && mv[k - 1].t === 'f' && q.x > mv[k - 1].x && q.x - mv[k - 1].x < 5);
  ok('Stechdrehen schruppen: Rückzugsabstand beim Entspanen', i > 0 && Math.abs(mv[i].x - mv[i - 1].x - 0.8) < 1e-6, i > 0 ? `${(mv[i].x - mv[i - 1].x).toFixed(2)} mm` : 'kein Entspanen');
}
