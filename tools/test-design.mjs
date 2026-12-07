// Design helpers without a browser: moments of inertia from a mesh, scaling of sketch elements.
// Run: npm run test:design
import './lib/node-env.mjs';
const THREE = await import('three');
const { meshInertia, rotateInertia } = await import('../js/mesh.js');
const { scaleEntity, translateEntity, rotateEntity } = await import('../js/profiles.js');

const ok = (n, c, x = '') => { console.log((c ? 'OK   ' : 'FEHL ') + n + '  ' + x); if (!c) process.exitCode = 1; };
const near = (a, b, rel = 1e-6) => Math.abs(a - b) <= rel * Math.max(1, Math.abs(b));

// ---- moments of inertia ----
{
  // box 40 x 20 x 10 with a corner at (5, 7, -3): I = V (b² + c²) / 12 about the centre
  const a = 40, b = 20, c = 10, g = new THREE.BoxGeometry(a, b, c).translate(5 + a / 2, 7 + b / 2, -3 + c / 2);
  const m = meshInertia(g), V = a * b * c;
  ok('Quader: Volumen und Schwerpunkt', near(m.volume, V) && near(m.com[0], 25) && near(m.com[1], 17) && near(m.com[2], 2), `${m.volume} mm³, ${m.com.map(v => +v.toFixed(4))}`);
  ok('Quader: Ixx, Iyy, Izz', near(m.I[0], (V * (b * b + c * c)) / 12) && near(m.I[1], (V * (a * a + c * c)) / 12) && near(m.I[2], (V * (a * a + b * b)) / 12), m.I.slice(0, 3).map(v => Math.round(v)).join(' / '));
  ok('Quader: keine Deviationsmomente', m.I.slice(3).every(v => Math.abs(v) < 1e-6 * V));
  // the same box without an index and turned inside out: same numbers
  const flipped = g.toNonIndexed();
  const p = flipped.attributes.position;
  for (let t = 0; t < p.count; t += 3) { const x = [p.getX(t + 1), p.getY(t + 1), p.getZ(t + 1)]; p.setXYZ(t + 1, p.getX(t + 2), p.getY(t + 2), p.getZ(t + 2)); p.setXYZ(t + 2, ...x); }
  const m2 = meshInertia(flipped);
  ok('Quader mit umgekehrten Dreiecken: gleiche Werte', near(m2.volume, V) && near(m2.I[0], m.I[0]) && near(m2.I[2], m.I[2]));
  // cylinder R 10, height 30 along Y (three.js): Iyy = V R² / 2, Ixx = V (3 R² + h²) / 12 – fine facets
  const R = 10, hgt = 30, cyl = meshInertia(new THREE.CylinderGeometry(R, R, hgt, 720, 1));
  const Vc = Math.PI * R * R * hgt;
  ok('Zylinder: Iyy = V·R²/2, Ixx = V·(3R² + h²)/12', near(cyl.volume, Vc, 1e-4) && near(cyl.I[1], (Vc * R * R) / 2, 1e-4) && near(cyl.I[0], (Vc * (3 * R * R + hgt * hgt)) / 12, 1e-4), `${cyl.I.slice(0, 3).map(v => Math.round(v)).join(' / ')}`);
  // the same box turned 90° about Z in an assembly: Ixx and Iyy swap; turned 45°: the tensor matches the turned mesh
  const turn = (deg, ax) => new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(...ax).normalize(), (deg * Math.PI) / 180);
  const r90 = rotateInertia(m.I, turn(90, [0, 0, 1]).elements);
  ok('Gedrehte Komponente (90° um Z): Ixx und Iyy tauschen', near(r90[0], m.I[1]) && near(r90[1], m.I[0]) && near(r90[2], m.I[2]), r90.slice(0, 3).map(v => Math.round(v)).join(' / '));
  const M = turn(37, [1, 2, 3]), r37 = rotateInertia(m.I, M.elements), mt = meshInertia(g.clone().applyMatrix4(M));
  ok('Gedrehte Komponente (37° schräg): gleich wie das gedrehte Netz', r37.every((v, i) => Math.abs(v - mt.I[i]) < 1e-6 * V * 100), r37.map(v => Math.round(v)).join(' / '));
  ok('Offenes Netz ohne Volumen: kein Ergebnis', meshInertia(new THREE.PlaneGeometry(10, 10)) === null);
}

// ---- scaling sketch elements ----
{
  const poly = { id: 'a', type: 'poly', closed: true, pts: [[0, 0], [10, 0], [10, 5], [0, 5]], radii: { 1: 1 }, chamfers: { 2: [0.5, 1] } };
  const s = scaleEntity(poly, 2, [0, 0]);
  ok('Skalieren: Linienzug mit Eckenradius und Fase', s.pts[2][0] === 20 && s.pts[2][1] === 10 && s.radii[1] === 2 && s.chamfers[2][0] === 1 && s.chamfers[2][1] === 2 && s.id === 'a' && poly.pts[2][0] === 10);
  const r = scaleEntity({ id: 'r', type: 'rect', x: 10, y: 10, w: 20, h: 10, r: 2 }, 0.5, [10, 10]);
  ok('Skalieren: Rechteck um seine Ecke', r.x === 10 && r.y === 10 && r.w === 10 && r.h === 5 && r.r === 1);
  const c = scaleEntity({ id: 'c', type: 'circle', cx: 4, cy: 0, r: 3 }, 3, [1, 0]);
  ok('Skalieren: Kreis um einen Fixpunkt', c.cx === 10 && c.cy === 0 && c.r === 9);
  const sl = scaleEntity({ id: 's', type: 'slot', cx: 0, cy: 0, len: 12, w: 4, rot: 30 }, 1.5);
  ok('Skalieren: Langloch behält die Drehung', sl.len === 18 && sl.w === 6 && sl.rot === 30);
  const el = scaleEntity({ id: 'e', type: 'ellipse', cx: 2, cy: 2, rx: 5, ry: 3 }, 2, [2, 2]);
  ok('Skalieren: Ellipse', el.cx === 2 && el.rx === 10 && el.ry === 6);
  const tx = scaleEntity({ id: 't', type: 'text', x: 1, y: 1, text: 'A', size: 10 }, 2);
  ok('Skalieren: Text', tx.x === 2 && tx.size === 20);
  // move and turn keep the id (in place) and give numbers
  const mv = translateEntity({ id: 'c', type: 'circle', cx: 4, cy: 0, r: 3 }, 5, -2), rt = rotateEntity({ id: 'p', type: 'poly', pts: [[1, 0], [2, 0]] }, 90, [0, 0]);
  ok('Verschieben und Drehen', mv.cx === 9 && mv.cy === -2 && mv.id === 'c' && Math.abs(rt.pts[1][0]) < 1e-12 && Math.abs(rt.pts[1][1] - 2) < 1e-12);
}

// ---- projection of a mesh onto a plane ----
{
  const { silhouette, planeCut, curveEntity, chainLoop } = await import('../js/projection.js');
  // box 40 x 20 x 10 with a corner at the origin; a square hole 10 x 10 through it along Z would need CSG – a plain box suffices
  const g = new THREE.BoxGeometry(40, 20, 10).translate(20, 10, 5), idx = g.index.array, pos = g.attributes.position.array;
  const tri = (t, k) => idx[t * 3 + k], nT = idx.length / 3;
  const top = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2] - 4];           // plane z = 4, seen from above
  const side = i => [pos[i * 3], pos[i * 3 + 2], -(pos[i * 3 + 1] - 5)];        // plane y = 5 (XZ)
  const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2);
  const sil = silhouette(nT, tri, top);
  ok('Körperumriss eines Quaders von oben: ein Rechteck 40 × 20', sil.length === 1 && sil[0].pts.length === 4 && Math.abs(area(sil[0].pts) - 800) < 1e-3, `${sil[0]?.pts.length} Punkte`);
  const cut = planeCut(nT, tri, top), cutS = planeCut(nT, tri, side);
  ok('Schnitt bei Z 4: Rechteck 40 × 20; Schnitt bei Y 5: Rechteck 40 × 10', cut.length === 1 && cut[0].closed && Math.abs(area(cut[0].pts) - 800) < 1e-3 && cutS.length === 1 && Math.abs(area(cutS[0].pts) - 400) < 1e-3, `${cut[0]?.pts.length} / ${cutS[0]?.pts.length} Punkte`);
  ok('Ebene neben dem Körper: kein Schnitt', planeCut(nT, tri, i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2] - 50]).length === 0);
  // a circle seen from above stays a circle, seen at 60° it becomes a closed curve, seen end-on nothing
  const ring = t => Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * 2 * Math.PI; return [5 + 3 * Math.cos(a), 2 + 3 * Math.sin(a) * Math.cos(t), 3 * Math.sin(a) * Math.sin(t)]; });
  const c0 = curveEntity(ring(0)), c60 = curveEntity(ring(Math.PI / 3)), line = curveEntity([[0, 0, 0], [0, 0, 5]]);
  ok('Kante: Kreis bleibt Kreis, schräg gesehen eine Ellipse als Linienzug, von vorn gesehen nichts', c0.type === 'circle' && c0.cx === 5 && c0.cy === 2 && c0.r === 3 && c60.type === 'poly' && c60.closed && line === null, `${c60.pts.length} Punkte`);
  const loop = chainLoop([[[0, 0, 0], [4, 0, 0]], [[4, 3, 0], [4, 0, 0]], [[4, 3, 0], [0, 3, 0]], [[0, 3, 0], [0, 0, 0]]]);
  ok('Kanten einer Fläche in beliebiger Richtung werden zu einer Schleife', !!loop && loop.length === 5 && loop[2][0] === 4 && loop[2][1] === 3 && curveEntity(loop).pts.length === 4);
}
{
  const { curveEntity } = await import('../js/projection.js');
  const half = Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * Math.PI; return [10 + 4 * Math.cos(a), 10 + 4 * Math.sin(a), 0]; });
  const e = curveEntity(half);
  ok('Kante: Halbkreis wird ein Drei-Punkt-Bogen', e.curve === 'arc' && e.pts.length === 3 && e.pts[0][0] === 14 && e.pts[1][1] === 14 && e.pts[2][0] === 6, JSON.stringify(e.pts));
}

// ---- sketch areas ("Profile") clicked for an extrusion ----
{
  const { allCells, cellShapes, loopsAt, signedArea } = await import('../js/profiles.js');
  const { profileItems } = await import('../js/model.js');
  const sk = { entities: [{ id: 'a', type: 'circle', cx: 0, cy: 0, r: 10 }, { id: 'b', type: 'circle', cx: 12, cy: 0, r: 10 }, { id: 'r', type: 'rect', x: -30, y: -20, w: 70, h: 40 }, { id: 'k', type: 'poly', closed: false, pts: [[-40, 30], [50, 30]] }] };
  const items = profileItems(sk);
  const cells = allCells(items).map(c => c.join('+')).sort();
  ok('Profile: zwei überlappende Kreise im Rechteck = 4 Bereiche', cells.join(' ') === 'a+b+r a+r b+r r', cells.join(' '));
  ok('Profile: Klick in die Linse liegt in beiden Kreisen und im Rechteck', loopsAt(items, [6, 0]).join('+') === 'a+b+r' && loopsAt(items, [-5, 0]).join('+') === 'a+r' && loopsAt(items, [100, 0]).length === 0);
  // lens area: 2 r² acos(d / 2r) − (d / 2) √(4r² − d²)
  const lens = 2 * 100 * Math.acos(12 / 20) - 6 * Math.sqrt(400 - 144);
  const sh = cellShapes(items, ['a', 'b', 'r']), ring = cellShapes(items, ['r']);
  ok('Profile: Fläche der Linse', sh.length === 1 && Math.abs(Math.abs(signedArea(sh[0].outer)) - lens) < 0.5, `${Math.abs(signedArea(sh[0]?.outer || [])).toFixed(2)} / ${lens.toFixed(2)}`);
  ok('Profile: Rechteck ohne die Kreise hat ein Loch', ring.length === 1 && ring[0].holes.length === 1 && Math.abs(Math.abs(signedArea(ring[0].outer)) - 2800) < 0.01);
  ok('Profile: Bereich mit gelöschter Kontur gibt nichts', cellShapes(items, ['a', 'x']).length === 0);
}

// ---- hole centres: circles and sketch points of the sketch ----
{
  const { holeCentres } = await import('../js/model.js');
  const sk = { entities: [{ id: 'c', type: 'circle', cx: 5, cy: 6, r: 2 }, { id: 'p', type: 'point', x: -30, y: 15 }, { id: 'l', type: 'poly', pts: [[0, 0], [1, 1]] }] };
  const all = holeCentres(sk, { points: 'all' }), some = holeCentres(sk, { points: ['p'] });
  ok('Bohrung: Mittelpunkte aus Kreisen und Skizzenpunkten', all.length === 2 && all.some(q => q[0] === -30 && q[1] === 15) && some.length === 1 && some[0][0] === -30, JSON.stringify(all));
}

// construction geometry: place on a path, three planes, edge and plane, plane square to a path
{
  const J = JSON.stringify;
  const { pathAt, planes3Point, linePlanePoint, constructionPlane } = await import('../js/plane.js');
  const path = [[0, 0, 0], [10, 0, 0], [10, 10, 0]];
  const a = pathAt(path, 0.75);
  ok('Pfad: Ort und Richtung bei 75 %', J(a.p) === J([10, 5, 0]) && J(a.d) === J([0, 1, 0]) && a.len === 20, J(a));
  ok('Pfad: Anfang, Ende, zu kurz', J(pathAt(path, 0).p) === J([0, 0, 0]) && J(pathAt(path, 1).p) === J([10, 10, 0]) && pathAt([[1, 1, 1]], 0.5) === null);
  const feats = [{ id: 'p1', type: 'plane', kind: 'offset', base: 'XY', offset: 7 }, { id: 'p2', type: 'plane', kind: 'offset', base: 'XZ', offset: 3 }];
  const q = planes3Point(['p1', 'p2', 'YZ'], feats);
  ok('Punkt an drei Ebenen', !!q && q[0] === 0 && Math.abs(q[1]) === 3 && q[2] === 7, J(q));
  ok('Punkt an drei Ebenen: zwei parallel → null', planes3Point(['p1', 'XY', 'YZ'], feats) === null);
  ok('Punkt an Kante und Ebene', J(linePlanePoint([[2, 3, 0], [2, 3, 1]], 'p1', feats)) === J([2, 3, 7]) && linePlanePoint([[0, 0, 1], [5, 0, 1]], 'p1', feats) === null);
  const pl = constructionPlane({ kind: 'path', path, t: 0.25 }, feats);
  ok('Ebene entlang Pfad: quer zur Kante', !!pl && J(pl.o) === J([5, 0, 0]) && J(pl.n) === J([1, 0, 0]) && Math.abs(pl.x[0]) < 1e-9, J(pl));
  ok('Ebene entlang Pfad ohne Kante → null', constructionPlane({ kind: 'path', path: [], t: 0.5 }, feats) === null);
}
