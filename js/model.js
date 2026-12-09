// Parametric history replay on the OpenCascade B-rep kernel (replicad).
import * as THREE from 'three';
import { R } from './kernel.js';
import { registerKernel, activeKernel, getKernel } from './kern/index.js';
import { entityPolys, entityOutlines, entityOutline, buildRegions, chainLoops, circle3, curvePts, cellShapes } from './profiles.js';
import { cornerPlan, hasCorners } from './sketchcorner.js';
import { basis, planeMatrix, sketchPlane, toWorld, toLocal, axisRef, planeRef } from './plane.js';
import { fillPoints } from './sketchtools.js';
import { sheetSolid, sheetDims } from './sheetmetal.js';
import { stepSolids, solidsFromStepText, fullKernelReady, requestFullKernel, fullRemoveFaces, fullFilletLaw } from './interop.js';
import { silhouette, planeCut, curveEntity, chainLoop } from './projection.js';
import { EXTRA_TYPES, EXTRA_SOURCES, runExtra } from './features2.js';

export const FEATURE_TYPES = {
  sketch: 'Skizze', extrude: 'Extrusion', revolve: 'Rotation', hole: 'Bohrung',
  loft: 'Erhebung', sweep: 'Sweep', freeform: 'Freiformfläche', sheet: 'Blech', box: 'Quader', cylinder: 'Zylinder', sphere: 'Kugel',
  fillet: 'Verrundung', chamfer: 'Fase', shell: 'Schale', thicken: 'Aufdicken', delface: 'Fläche löschen', movefaces: 'Flächen verschieben', replaceface: 'Fläche ersetzen', offsetface: 'Fläche versetzen', align: 'Ausrichten',
  surfloft: 'Flächen-Erhebung', surftrim: 'Trimmen', surfextend: 'Verlängern', fill: 'Rand füllen', surfextrude: 'Flächen-Extrusion', surfrevolve: 'Flächen-Rotation', patch: 'Flicken', offsetsurf: 'Versatzfläche', stitch: 'Zusammenfügen', draft: 'Formschräge', split: 'Körper teilen',
  pattern: 'Muster', mirror: 'Spiegeln', move: 'Verschieben', combine: 'Kombinieren', import: 'Import',
  pipe: 'Rohr', coil: 'Feder', scale: 'Skalieren', thread: 'Gewinde',
  plane: 'Konstruktionsebene', axis: 'Konstruktionsachse', point: 'Konstruktionspunkt', rib: 'Rippe', torus: 'Torus',
  meshimport: 'Netz einfügen', meshop: 'Netz bearbeiten', emboss: 'Prägen',
  canvas: 'Ansichtsbereich', decal: 'Aufkleber', pointcloud: 'Punktwolke', curve3d: '3D-Kurve',
  ...EXTRA_TYPES,
};
export const OPS = { new: 'Neuer Körper', join: 'Verbinden', cut: 'Ausschneiden', intersect: 'Schnittmenge' };
export const SOLID_SOURCES = ['thicken', 'emboss', 'extrude', 'revolve', 'hole', 'loft', 'sweep', 'freeform', 'sheet', 'box', 'cylinder', 'sphere', 'pipe', 'coil', 'rib', 'torus',
  ...EXTRA_SOURCES]; // (the steps of features2.js run before this list is consulted in runFeature)

const DEG = Math.PI / 180;
const fail = msg => { throw new Error(msg); };

// One item per closed polygon; text entities yield several (id "entity#k").
export function profileItems(sketch, ids) {
  // construction geometry (dashed) never forms a profile
  const ents = sketch.entities.filter(e => !e.cons);
  const items = ents
    .filter(e => !Array.isArray(ids) || ids.includes(e.id))
    .flatMap(e => {
      const polys = entityPolys(e);
      return polys.map((poly, k) => ({ id: polys.length > 1 || e.type === 'text' ? `${e.id}#${k}` : e.id, e, poly }));
    });
  // closed loops made of separate lines / arcs / splines
  for (const L of chainLoops(ents)) {
    if (Array.isArray(ids) && !ids.includes(L.id)) continue;
    items.push({ id: L.id, e: { id: L.id, type: 'chain', parts: L.parts.map(p => ({ e: ents.find(x => x.id === p.id), rev: p.rev })) }, poly: L.poly });
  }
  return items;
}
const pathPts = e => entityOutline(e).pts;

function polyDrawing(pts) {
  // drop zero-length segments, which the wire builder rejects
  const p = pts.filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 1e-6);
  while (p.length > 2 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 1e-6) p.pop();
  let d = R.draw(p[0]);
  for (let i = 1; i < p.length; i++) d = d.lineTo(p[i]);
  return d.close();
}

// polyline with sketch fillets / chamfers: straight lines and true arcs (the solid gets cylindrical faces)
function cornerDrawing(e) {
  const { segs, closed } = cornerPlan(e);
  if (!segs.length) return null;
  let d = R.draw(segs[0].a);
  const last = segs.length - 1;
  segs.forEach((s, i) => {
    if (closed && i === last && s.k === 'L') return; // close() draws it
    d = s.k === 'L' ? d.lineTo(s.b) : d.threePointsArcTo(s.b, s.m);
  });
  return closed ? d.close() : d.done();
}

// a loop of separate curves (from chainLoops): lines stay lines, arcs and sketch fillets true arcs; splines as points
function chainDrawing(parts) {
  const segs = [];
  for (const { e, rev } of parts) {
    if (!e) return null;
    const P = q => [+q[0], +q[1]], lines = p => p.slice(1).map((q, i) => ({ k: 'L', a: p[i], b: q }));
    let s;
    if (e.curve === 'arc' && e.pts.length === 3) s = [{ k: 'A', a: P(e.pts[0]), m: P(e.pts[1]), b: P(e.pts[2]) }];
    else if (e.curve) s = lines(curvePts(e));
    else if (hasCorners(e)) s = cornerPlan(e).segs.map(x => ({ ...x }));
    else s = lines(e.pts.map(P));
    if (rev) s = s.reverse().map(x => ({ ...x, a: x.b, b: x.a }));
    segs.push(...s);
  }
  if (segs.length < 2) return null;
  const start = segs[0].a, far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6;
  segs[segs.length - 1].b = start;
  let d = R.draw(start), pen = start;
  segs.forEach((x, i) => {
    if (i === segs.length - 1 && x.k === 'L') return; // close() draws it
    if (!far(x.b, pen)) return;
    d = x.k === 'A' ? d.threePointsArcTo(x.b, x.m) : d.lineTo(x.b);
    pen = x.b;
  });
  return d.close();
}

function entityDrawing(e) {
  switch (e.type) {
    case 'rect': {
      const r = Math.min(e.r || 0, e.w / 2 - 1e-3, e.h / 2 - 1e-3);
      return R.drawRoundedRectangle(e.w, e.h, r > 0 ? r : 0).translate(e.x + e.w / 2, e.y + e.h / 2);
    }
    case 'circle':
      return R.drawCircle(e.r).translate(e.cx, e.cy);
    case 'slot': {
      if (e.len <= 1e-6) return R.drawCircle(e.w / 2).translate(e.cx, e.cy);
      return R.drawRoundedRectangle(e.len + e.w, e.w, (e.w / 2) * 0.9999).rotate(e.rot || 0, [0, 0]).translate(e.cx, e.cy);
    }
    default: {
      const p = entityPolys(e)[0];
      return p ? polyDrawing(p) : null;
    }
  }
}

const rPlane = p => new R.Plane(p.o, p.x, p.n);
// a plane moved along its normal by off mm (trim and split face: "Versatz")
const offsetPlane = (p, off) => (p && +off ? { ...p, o: p.o.map((c, i) => c + p.n[i] * +off) } : p);

const EXACT = new Set(['rect', 'circle', 'slot']);

// exact arcs for native shapes, polygons for everything else (text, polylines)
const drawingsBy = byId => id => {
  const it = byId[id];
  if (it.id === it.e.id && hasCorners(it.e) && it.e.closed) { try { const d = cornerDrawing(it.e); if (d) return d; } catch { /* fall back to the polygon */ } }
  if (it.e.type === 'chain' && it.e.parts && it.e.parts.some(p => p.e && (p.e.curve === 'arc' || hasCorners(p.e)))) { try { const d = chainDrawing(it.e.parts); if (d) return d; } catch { /* fall back to the polygon */ } }
  return EXACT.has(it.e.type) && it.id === it.e.id ? entityDrawing(it.e) : polyDrawing(it.poly);
};
const polyBox = poly => poly.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);

// Clicked areas of the sketch ("Profile"): every area is the set of closed loops it lies in – inside all of them,
// outside every other loop. Built exactly: the loops intersected, the others cut away. A loop that is gone
// (deleted in the sketch) drops its area.
function cellDrawings(sk, cells) {
  const items = profileItems(sk);
  const byId = Object.fromEntries(items.map(i => [i.id, i]));
  const drawingOf = drawingsBy(byId);
  const out = [];
  for (const cell of cells) {
    if (!Array.isArray(cell) || !cell.length || !cell.every(id => byId[id])) continue;
    let d = drawingOf(cell[0]), box = polyBox(byId[cell[0]].poly);
    for (const id of cell.slice(1)) {
      d = d.intersect(drawingOf(id));
      const b = polyBox(byId[id].poly);
      box = [Math.max(box[0], b[0]), Math.max(box[1], b[1]), Math.min(box[2], b[2]), Math.min(box[3], b[3])];
    }
    for (const it of items) {
      if (cell.includes(it.id)) continue;
      const b = polyBox(it.poly);
      if (b[0] > box[2] || b[2] < box[0] || b[1] > box[3] || b[3] < box[1]) continue;
      d = d.cut(drawingOf(it.id));
    }
    out.push(d);
  }
  return out;
}

function regionDrawings(sk, ids, cells) {
  if (Array.isArray(cells) && cells.length) return cellDrawings(sk, cells);
  const items = profileItems(sk, ids);
  const { regions } = buildRegions(items);
  const byId = Object.fromEntries(items.map(i => [i.id, i]));
  const drawingOf = drawingsBy(byId);
  return regions.map(r => {
    let d = drawingOf(r.id);
    for (const h of r.holeIds) d = d.cut(drawingOf(h));
    // the outline and the openings on their own (tapered extrusion of round profiles with openings)
    d.__parts = { outer: () => drawingOf(r.id), holes: r.holeIds.map(h => () => drawingOf(h)) };
    return d;
  });
}

const fuseAll = shapes => shapes.reduce((a, b) => (a ? a.fuse(b) : b), null);

function extrudeTool(sk, f) {
  const ds = regionDrawings(sk, f.profiles, f.regions);
  if (!ds.length) fail('Kein geschlossenes Profil');
  const d = +f.distance;
  if (!d) fail('Abstand ist 0');
  const p = sketchPlane(sk);
  const shifted = off => rPlane({ ...p, o: p.o.map((c, i) => c + p.n[i] * off) });
  const solids = [];
  // "Schrägungswinkel": the side faces lean by the angle, measured from the sketch plane where the profile keeps
  // its size. Positive = the body gets wider away from the sketch, negative = narrower.
  const taper0 = +f.taper || 0, taper = taper0;
  if (Math.abs(taper) >= 89) fail('Schrägungswinkel muss kleiner als 89° sein');
  const side = (dr, dist, taper = taper0) => {
    const straight = dr.clone().sketchOnPlane(rPlane(p)).extrude(dist);
    if (!taper) return straight;
    const lean = ang => straight.clone().draft(ang, ff => ff.not(x => x.parallelTo(rPlane(p))), rPlane(p));
    const v0 = R.measureVolume(straight), right = s => !!s && (R.measureVolume(s) > v0) === (taper > 0);
    try {
      let out = lean(taper);
      // the kernel's sign depends on the pulling direction: the volume tells which way it went
      if (!right(out)) out = lean(-taper);
      if (right(out)) return out;
    } catch { /* round profiles: second way below */ }
    try {
      // circles, ellipses, curves: straight walls from the profile to its offset at the far end (a cone for a circle)
      const delta = Math.abs(dist) * Math.tan((taper * Math.PI) / 180);
      const a = dr.clone().sketchOnPlane(rPlane(p)), b = dr.clone().offset(delta).sketchOnPlane(shifted(dist));
      if (typeof a.loftWith === 'function' && typeof b.loftWith === 'function') {
        const out = a.loftWith([b], { ruled: true });
        if (right(out)) return out;
      }
    } catch { /* next way below */ }
    // a round profile with openings (a ring): the outline and every opening on their own – an opening gets
    // narrower where the body gets wider
    const parts = dr.__parts;
    if (parts?.holes.length) {
      let out = side(parts.outer(), dist, taper);
      for (const hole of parts.holes) out = out.cut(side(hole(), dist, -taper));
      if (right(out)) return out;
    }
    fail('Schrägungswinkel lässt sich an diesem Profil nicht erzeugen (zu großer Winkel: die Wände würden sich schneiden, oder Freiformkurven)');
  };
  for (const dr of ds) {
    if (f.extent === 'sym' && !taper) solids.push(dr.clone().sketchOnPlane(shifted(-d / 2)).extrude(d));
    else if (f.extent === 'sym') solids.push(side(dr, d / 2), side(dr, -d / 2));
    else {
      solids.push(side(dr, d));
      if (f.extent === 'two' && +f.distance2) solids.push(side(dr, -f.distance2));
    }
  }
  return fuseAll(solids);
}

// Extrude planar faces of the bodies (a face as the profile), along their outward normal
function faceExtrudeTool(f, bodies) {
  const d = +f.distance;
  if (!d) fail('Abstand ist 0');
  const solids = [], info = [];
  let body = null;
  for (const p of f.faces || []) {
    let found = false;
    for (const b of bodies) {
      const bb = b.shape.boundingBox.bounds;
      if (![0, 1, 2].every(k => p[k] >= bb[0][k] - 1e-3 && p[k] <= bb[1][k] + 1e-3)) continue;
      const fs = new R.FaceFinder().containsPoint(p).find(b.shape);
      if (!fs.length) continue;
      const fc = fs[0];
      if (fc.geomType !== 'PLANE') fail('Nur ebene Flächen können extrudiert werden');
      const nv = fc.normalAt(p);
      const L = Math.hypot(nv.x, nv.y, nv.z) || 1, n = [nv.x / L, nv.y / L, nv.z / L];
      const ext = (from, len) => R.basicFaceExtrusion(from ? fc.clone().translate(n.map(c => c * from)) : fc.clone(), new R.Vector(n.map(c => c * len)));
      if (f.extent === 'sym') solids.push(ext(-d / 2, d));
      else {
        solids.push(ext(0, d));
        if (f.extent === 'two' && +f.distance2) solids.push(ext(0, -f.distance2));
      }
      body ||= b.id;
      info.push({ p: [...p], n });
      found = true;
      break;
    }
    if (!found) fail('Gewählte Fläche nicht mehr gefunden – neu auswählen');
  }
  if (!solids.length) fail('Keine Fläche gewählt');
  return { tool: solids.length > 1 ? solids.slice(1).reduce((a, x) => a.fuse(x), solids[0]) : solids[0], body, info };
}

function revolveAxis(sk, f, features = []) {
  const b = basis(sk);
  let dir, origin;
  const ca = axisRef(f.axis, features);
  if (ca) { dir = new THREE.Vector3(...ca.d); origin = new THREE.Vector3(...ca.o); }   // origin axis or construction axis
  else if (f.axis === 'x') { dir = b.x; origin = b.o; }
  else if (f.axis === 'y') { dir = b.y; origin = b.o; }
  else {
    const e = sk.entities.find(x => x.id === f.axis);
    if (!e || e.type !== 'poly') fail('Rotationsachse fehlt');
    const p0 = toWorld(b, ...e.pts[0]), p1 = toWorld(b, ...e.pts[e.pts.length - 1]);
    dir = p1.clone().sub(p0).normalize();
    origin = p0;
  }
  return { dir, origin };
}
function revolveTool(sk, f, features = []) {
  const ds = regionDrawings(sk, f.profiles, f.regions);
  if (!ds.length) fail('Kein geschlossenes Profil');
  const { dir, origin } = revolveAxis(sk, f, features);
  const angle = +f.angle || 360;
  return fuseAll(ds.map(d => d.sketchOnPlane(rPlane(sketchPlane(sk))).revolve(dir.toArray(), { origin: origin.toArray(), angle })));
}

export function holeProfile(f) {
  const r = f.dia / 2;
  const D = f.through ? 2000 : +f.depth;
  const e = 0.02;
  const prof = [[0, -e]];
  if (f.kind === 'cbore') prof.push([f.cbDia / 2, -e], [f.cbDia / 2, +f.cbDepth], [r, +f.cbDepth]);
  else if (f.kind === 'csink') {
    const half = (f.csAngle / 2) * DEG;
    const rs = f.csDia / 2;
    prof.push([rs + e * Math.tan(half), -e], [r, (rs - r) / Math.tan(half)]);
  } else prof.push([r, -e]);
  prof.push([r, D]);
  prof.push([0, f.tip && !f.through ? D + r / Math.tan(59 * DEG) : D]);
  return prof;
}

// A tapped hole ("Gewindebohrung"): the size decides the diameter – the hole is the tap drill (core) hole.
export function tappedHole(f) {
  if (!f.tapped) return null;
  const t = THREAD_SIZES.find(x => x[0] === f.threadSize) || THREAD_SIZES.find(x => x[0] === 'M8');
  return { name: t[0], D: t[1], P: t[2], core: t[3] };
}

// Centres of a hole feature in sketch coordinates: every chosen circle or sketch point, repeated by the feature's own pattern
// ("Bohrbild"): a grid (n1 × n2 with spacings in sketch X / Y) or a circle of holes around a centre.
export function holeCentres(sk, f) {
  const base = sk.entities.filter(e => (e.type === 'circle' || e.type === 'point') && (!Array.isArray(f.points) || f.points.includes(e.id))).map(e => (e.type === 'point' ? [+e.x, +e.y] : [+e.cx, +e.cy]));
  const kind = f.patKind || 'none', out = [];
  const add = p => { if (!out.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6)) out.push(p); };
  for (const [x, y] of base) {
    if (kind === 'linear') {
      const n1 = Math.max(1, Math.round(+f.patN1 || 1)), n2 = Math.max(1, Math.round(+f.patN2 || 1));
      if (n1 * n2 > 2000) fail('Bohrbild: mehr als 2000 Bohrungen');
      for (let j = 0; j < n2; j++) for (let i = 0; i < n1; i++) add([x + i * (+f.patDx || 0), y + j * (+f.patDy || 0)]);
    } else if (kind === 'circular') {
      const n = Math.max(1, Math.round(+f.patN1 || 1)), total = +f.patAngle || 360, cx = +f.patCx || 0, cy = +f.patCy || 0;
      if (n > 2000) fail('Bohrbild: mehr als 2000 Bohrungen');
      const stepA = Math.abs(Math.abs(total) - 360) < 1e-9 ? total / n : total / Math.max(1, n - 1);
      for (let i = 0; i < n; i++) { const a = (stepA * i * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a); add([cx + (x - cx) * c - (y - cy) * sn, cy + (x - cx) * sn + (y - cy) * c]); }
    } else add([x, y]);
  }
  return out;
}
function holeTool(sk, f) {
  const tap = tappedHole(f);
  if (tap) f = { ...f, dia: tap.core };
  const b = basis(sk);
  const circles = holeCentres(sk, f).map(([cx, cy]) => ({ cx, cy }));
  if (!circles.length) fail('Keine Kreise oder Punkte als Bohrungsmittelpunkte in der Skizze');
  if (!(f.dia > 0)) fail('Durchmesser fehlt');
  const prof = holeProfile(f);
  return fuseAll(circles.map(c => {
    const o = toWorld(b, c.cx, c.cy);
    // Plane through the hole axis: local x = radial, local y = -normal (into material).
    const pl = new R.Plane(o.toArray(), b.x.toArray(), b.y.toArray());
    return polyDrawing(prof).sketchOnPlane(pl).revolve(b.n.toArray(), { origin: o.toArray() });
  }));
}

// A sheet metal transition piece (rectangle below, circle above; f.transition = { outer, inner: { w, d, r }, h,
// ox, oy (circle off centre), gap (open seam in the middle of the side at −Y) }):
// each side of the rectangle runs up to one point of the circle, each corner to a quarter of it. The two outlines
// are drawn with as many edges as the other has – a hair of an arc for every corner and for every such point – so
// the ruled surface between them is the flat triangles and the pieces of a cone.
function transitionTool(tr) {
  const ox = +tr.ox || 0, oy = +tr.oy || 0, gap = +tr.gap || 0;
  const sec = ({ w, d, r }) => {
    const W = w / 2, D = d / 2, e = Math.min(0.02, W / 10, D / 10), k = e * (1 - Math.SQRT1_2), dl = (0.5 * Math.PI) / 180, P = a => [ox + r * Math.cos(a), oy + r * Math.sin(a)];
    const a = R.draw([-W + e, -D]).lineTo([W - e, -D]).threePointsArcTo([W, -D + e], [W - k, -D + k]).lineTo([W, D - e]).threePointsArcTo([W - e, D], [W - k, D - k])
      .lineTo([-W + e, D]).threePointsArcTo([-W, D - e], [-W + k, D - k]).lineTo([-W, -D + e]).threePointsArcTo([-W + e, -D], [-W + k, -D + k]).close();
    let b = R.draw(P(-Math.PI / 2 - dl));
    for (let i = 0; i < 4; i++) { const s = -Math.PI / 2 + (i * Math.PI) / 2; b = b.threePointsArcTo(P(s + dl), P(s)).threePointsArcTo(P(s + Math.PI / 2 - dl), P(s + Math.PI / 4)); }
    return a.sketchOnPlane('XY', 0).loftWith([b.close().sketchOnPlane('XY', +tr.h)], { ruled: true });
  };
  try {
    let s = sec(tr.outer).cut(sec(tr.inner));
    if (gap > 0) {
      // the seam: a slab around the plane through the seam line and the Y direction, only as deep as the wall there
      const t = tr.outer.r - tr.inner.r, M = [0, -tr.outer.d / 2, 0], Q = [ox, oy - tr.outer.r, +tr.h], sd = [Q[0] - M[0], Q[1] - M[1], Q[2] - M[2]];
      const nl = Math.hypot(sd[2], sd[0]), n = [sd[2] / nl, 0, -sd[0] / nl], up = [-n[2], 0, n[0]];   // n = Y × seam, up = n × Y
      const reach = Math.max(0, sd[1]) + 4 * t + 1, back = Math.max(0, -sd[1]) + 2 * t + 1, len = sd[0] * up[0] + sd[2] * up[2];
      const slab = R.draw([-back, -1]).lineTo([reach, -1]).lineTo([reach, len + 1]).lineTo([-back, len + 1]).close()
        .sketchOnPlane(new R.Plane([M[0] - n[0] * gap / 2, M[1], M[2] - n[2] * gap / 2], [0, 1, 0], n)).extrude(gap);
      s = s.cut(slab);
    }
    return s;
  } catch { fail('Übergangsstück nicht möglich – Maße prüfen'); }
}

function loftTool(f, sketches) {
  if (f.transition) return transitionTool(f.transition);
  const secs = (f.sections || []).map(id => sketches[id]).filter(Boolean);
  if (secs.length < 2) fail('Mindestens zwei Skizzen als Querschnitte wählen');
  const key = s => JSON.stringify(sketchPlane(s));
  if (new Set(secs.map(key)).size < secs.length) fail('Die Querschnitte müssen auf verschiedenen Ebenen liegen');
  const sk = secs.map(s => {
    const ds = regionDrawings(s);
    if (!ds.length) fail(`${s.name}: kein geschlossenes Profil`);
    return ds[0].sketchOnPlane(rPlane(sketchPlane(s)));
  });
  try {
    return sk[0].loftWith(sk.slice(1), { ruled: !!f.ruled });
  } catch {
    fail('Erhebung nicht möglich – Querschnitte prüfen (je ein geschlossenes Profil, nicht verdreht)');
  }
}

function sweepTool(f, sketches) {
  const sk = sketches[f.sketch], ps = sketches[f.pathSketch];
  if (!sk) fail('Profil-Skizze fehlt');
  const e = ps && ps.entities.find(x => x.id === f.pathEntity);
  if (!e || e.type !== 'poly') fail('Pfad wählen (Linie/Linienzug in einer Skizze)');
  const ds = regionDrawings(sk, f.profiles, f.regions);
  if (!ds.length) fail('Kein geschlossenes Profil');
  const spine = () => {
    const pp = pathPts(e);
    let d = R.draw(pp[0]);
    for (let i = 1; i < pp.length; i++) d = d.lineTo(pp[i]);
    return (e.closed ? d.close() : d.done()).sketchOnPlane(rPlane(sketchPlane(ps))).wires();
  };
  return fuseAll(ds.map(dr => R.genericSweep(dr.sketchOnPlane(rPlane(sketchPlane(sk))).wires(), spine(), { frenet: true, transitionMode: 'round' }, false)));
}

// ---------- pipe, coil, thread ----------
const V = {
  sub: (a, b) => a.map((v, i) => v - b[i]), add: (a, b) => a.map((v, i) => v + b[i]), mul: (a, k) => a.map(v => v * k),
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); },
};
const perp = d => V.norm(V.cross(d, Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));

// Pipe: circle (optionally hollow) swept along a line/polyline of a sketch
function pipeTool(f, sketches) {
  const ps = sketches[f.pathSketch];
  const e = ps && ps.entities.find(x => x.id === f.pathEntity);
  if (!e || e.type !== 'poly') fail('Pfad wählen (Linie/Linienzug in einer Skizze)');
  const D = +f.dia, wall = +f.wall || 0;
  if (!(D > 0)) fail('Durchmesser fehlt');
  if (wall && wall * 2 >= D) fail('Wandstärke zu groß');
  const pl = sketchPlane(ps);
  const b = { o: pl.o, x: V.norm(pl.x), n: V.norm(pl.n) };
  b.y = V.cross(b.n, b.x);
  const W = ([u, v]) => V.add(b.o, V.add(V.mul(b.x, +u), V.mul(b.y, +v)));
  const p0 = W(pathPts(e)[0]), p1 = W(pathPts(e)[1]);
  const dir = V.norm(V.sub(p1, p0));
  // rounded corners of the path as true arcs: a bend is one torus face instead of a row of short cylinders (the
  // inside is cut out of that – with the short pieces this took seconds)
  const spine = () => {
    let d;
    if (hasCorners(e)) {
      const { segs } = cornerPlan(e);
      d = R.draw(segs[0].a);
      for (const s of segs) d = s.k === 'A' ? d.threePointsArcTo(s.b, s.m) : d.lineTo(s.b);
    } else {
      const pp = pathPts(e);
      d = R.draw(pp[0]);
      for (let i = 1; i < pp.length; i++) d = d.lineTo(pp[i]);
    }
    return (e.closed ? d.close() : d.done()).sketchOnPlane(rPlane(pl)).wires();
  };
  const plane = new R.Plane(p0, perp(dir), dir);
  const sweep = r => R.genericSweep(R.drawCircle(r).sketchOnPlane(plane).wires(), spine(), { frenet: false, transitionMode: 'round' }, false);
  let solid = sweep(D / 2);
  if (wall > 0) solid = solid.cut(sweep(D / 2 - wall));
  return solid;
}

// Coil (helical spring): circle/square/triangle section swept along a helix
function coilTool(f) {
  const D = +f.dia, n = +f.turns, H = +f.height, sz = +f.section;
  if (!(D > 0 && n > 0 && H > 0 && sz > 0)) fail('Durchmesser, Windungen, Höhe und Querschnitt angeben');
  const pitch = H / n;
  if (f.shape !== 'triangle' && sz >= pitch - 1e-6) fail(`Querschnitt (${sz}) muss kleiner als die Steigung (${pitch.toFixed(2)}) sein`);
  const ax = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[f.axis || 'z'];
  const c = [+f.x || 0, +f.y || 0, +f.z || 0];
  const helix = R.makeHelix(pitch, H, D / 2, c, ax, f.hand === 'left');
  const sp = helix.startPoint;
  const start = [sp.x, sp.y, sp.z];
  const u = V.norm(V.sub(start, V.add(c, V.mul(ax, V.dot(V.sub(start, c), ax)))));
  // section in the plane through the axis (local x = radial, local y = axial)
  const plane = new R.Plane(start, u, V.cross(u, ax));
  const h2 = sz / 2;
  const sec = f.shape === 'square' ? R.drawRectangle(sz, sz)
    : f.shape === 'triangle' ? R.draw([-h2, -h2]).lineTo([h2, 0]).lineTo([-h2, h2]).close()
    : R.drawCircle(h2);
  return R.genericSweep(sec.sketchOnPlane(plane).wires(), helix, { frenet: true }, false);
}

export const THREAD_SIZES = [
  ['M3', 3, 0.5, 2.5], ['M4', 4, 0.7, 3.3], ['M5', 5, 0.8, 4.2], ['M6', 6, 1, 5], ['M8', 8, 1.25, 6.8], ['M10', 10, 1.5, 8.5],
  ['M12', 12, 1.75, 10.2], ['M14', 14, 2, 12], ['M16', 16, 2, 14], ['M20', 20, 2.5, 17.5], ['M24', 24, 3, 21], ['M30', 30, 3.5, 26.5],
];

// Finds the cylindrical face through point p: axis, radius, inside (hole) or outside (shaft), axial extent.
function cylinderAt(bodies, p) {
  const oc = R.getOC();
  const v = R.makeVertex(p);
  for (const b of bodies) {
    if (!b.shape.wrapped) continue; // not an OpenCascade shape
    for (const fc of b.shape.faces) {
      if (fc.geomType !== 'CYLINDRE') continue;
      let d;
      try { d = R.measureDistanceBetween(fc, v); } catch { continue; }
      if (d > 0.05) continue;
      const cy = new oc.BRepAdaptor_Surface(fc.wrapped, true).Cylinder();
      const ax = cy.Axis(), L = ax.Location(), Dd = ax.Direction();
      const loc = [L.X(), L.Y(), L.Z()];
      let dir = V.norm([Dd.X(), Dd.Y(), Dd.Z()]);
      // consistent orientation: the largest component points positive (holes from above start at the top)
      const big = dir.reduce((m, v, i) => (Math.abs(v) > Math.abs(dir[m]) ? i : m), 0);
      if (dir[big] < 0) dir = V.mul(dir, -1);
      const nn = fc.normalAt(p);
      const radial = V.sub(V.sub(p, loc), V.mul(dir, V.dot(V.sub(p, loc), dir)));
      const outside = V.dot([nn.x, nn.y, nn.z], radial) > 0;
      const [lo, hi] = fc.boundingBox.bounds;
      const ts = [];
      for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) ts.push(V.dot(V.sub([x, y, z], loc), dir));
      return { body: b, loc, dir, r: cy.Radius(), outside, t0: Math.min(...ts), t1: Math.max(...ts) };
    }
  }
  return null;
}

// Cylinder through a point on a body (for CAM hole selection): axis, radius, extent.
export function cylinderInfo(bodies, p) {
  try { return cylinderAt(bodies, p); } catch { return null; }
}

// All cylindrical faces of the bodies (for picking holes from above).
export function cylinderFaces(bodies) {
  const oc = R.getOC();
  const out = [];
  bodies.forEach((b, bi) => {
    if (!b.shape.wrapped) return; // not an OpenCascade shape
    for (const fc of b.shape.faces) {
      if (fc.geomType !== 'CYLINDRE') continue;
      try {
        const cy = new oc.BRepAdaptor_Surface(fc.wrapped, true).Cylinder();
        const ax = cy.Axis(), L = ax.Location(), Dd = ax.Direction();
        const loc = [L.X(), L.Y(), L.Z()];
        const dir = V.norm([Dd.X(), Dd.Y(), Dd.Z()]);
        const q = fc.pointOnSurface(0.5, 0.5);
        const pt = [q.x, q.y, q.z];
        const nn = fc.normalAt(q);
        const radial = V.sub(V.sub(pt, loc), V.mul(dir, V.dot(V.sub(pt, loc), dir)));
        const [lo, hi] = fc.boundingBox.bounds;
        const ts = [];
        for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) ts.push(V.dot(V.sub([x, y, z], loc), dir));
        // how far the face goes around the axis (a hole is 2π over its faces, a fillet a quarter turn)
        let span = null;
        try { const ad = new oc.BRepAdaptor_Surface(fc.wrapped, true); span = Math.abs(ad.LastUParameter() - ad.FirstUParameter()); } catch { /* not in this kernel build */ }
        out.push({ bi, loc, dir, r: cy.Radius(), pt, span, outside: V.dot([nn.x, nn.y, nn.z], radial) > 0, t0: Math.min(...ts), t1: Math.max(...ts) });
      } catch { /* skip faces OpenCascade cannot evaluate */ }
    }
  });
  return out;
}

// Douglas–Peucker for a closed loop: keeps the points that matter within tol
function simplifyLoop(pts, tol) {
  if (pts.length < 8) return pts;
  const dist = (p, a, c) => { const dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy); return L < 1e-12 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs(dx * (a[1] - p[1]) - dy * (a[0] - p[0])) / L; };
  const keep = new Uint8Array(pts.length);
  const rec = (i, j) => {
    let best = -1, bd = tol;
    for (let k = i + 1; k < j; k++) { const d = dist(pts[k], pts[i], pts[j % pts.length]); if (d > bd) { bd = d; best = k; } }
    if (best >= 0) { keep[best] = 1; rec(i, best); rec(best, j); }
  };
  // split the loop at its two farthest-apart points
  let far = 0, fd = 0;
  for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k][0] - pts[0][0], pts[k][1] - pts[0][1]); if (d > fd) { fd = d; far = k; } }
  keep[0] = keep[far] = 1;
  rec(0, far);
  rec(far, pts.length);
  const out = pts.filter((_, k) => keep[k]);
  return out.length >= 3 ? out : pts;
}

// ---------- Flächen (surface bodies: open shells like the usual surface workspace) ----------
export const SURFACE_TYPES = ['surfextrude', 'surfrevolve', 'patch', 'offsetsurf', 'surfloft', 'fill'];
// true when a shape holds at least one closed solid (bodies without one are surface bodies)
export function hasSolid(shape) {
  if (!shape?.wrapped) return true; // other kernels only make solids
  const oc = R.getOC();
  const ex = new oc.TopExp_Explorer(shape.wrapped, oc.TopAbs_ShapeEnum.TopAbs_SOLID, oc.TopAbs_ShapeEnum.TopAbs_SHAPE);
  const r = ex.More();
  ex.delete();
  return r;
}
// every chosen sketch curve as a 3D wire: lines straight, arcs / circles / rectangles exact, splines as fine polylines
function curveWires(sk, ids) {
  const plane = () => rPlane(sketchPlane(sk));
  const wires = [];
  for (const e of sk.entities) {
    if (e.cons || e.type === 'text' || e.type === 'point') continue;
    if (Array.isArray(ids) && !ids.includes(e.id)) continue;
    let d = null;
    if (EXACT.has(e.type)) d = entityDrawing(e);
    else if (e.type === 'poly' && e.curve === 'arc' && e.pts.length === 3) d = R.draw(e.pts[0]).threePointsArcTo(e.pts[2], e.pts[1]).done();
    else if (hasCorners(e)) d = cornerDrawing(e);
    else if (e.type === 'poly') {
      const pts = (e.curve ? entityPolys(e)[0] : e.pts).filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 1e-6);
      if (pts.length < 2) continue;
      if (e.closed) { d = polyDrawing(pts); } else {
        let dr = R.draw(pts[0]);
        for (let i = 1; i < pts.length; i++) dr = dr.lineTo(pts[i]);
        d = dr.done();
      }
    }
    if (!d) continue;
    const s = d.sketchOnPlane(plane());
    for (const one of s.sketches || [s]) wires.push(one.wire);
  }
  if (!wires.length) fail('Keine Kurven gewählt');
  return wires;
}
const compound = shapes => (shapes.length === 1 ? shapes[0] : R.makeCompound(shapes));
// open sheets from several pieces: sew them where they touch (one surface body), otherwise keep them together
function sewSheets(shapes) {
  if (shapes.length === 1) return shapes[0];
  try { return R.weldShellsAndFaces(shapes, true); } catch { return compound(shapes); }
}
function prism(shape, v) {
  const oc = R.getOC();
  const mk = new oc.BRepPrimAPI_MakePrism(shape.wrapped, new R.Vector(v).wrapped, false, true);
  const out = R.cast(mk.Shape());
  mk.delete();
  return out;
}
function surfExtrudeTool(sk, f) {
  const d = +f.distance;
  if (!d) fail('Abstand ist 0');
  const n = sketchPlane(sk).n;
  const sheets = [];
  for (const w of curveWires(sk, f.curves)) {
    if (f.extent === 'sym') sheets.push(prism(w.clone().translate(n.map(c => (-c * d) / 2)), n.map(c => c * d)));
    else {
      sheets.push(prism(w.clone(), n.map(c => c * d)));
      if (f.extent === 'two' && +f.distance2) sheets.push(prism(w.clone(), n.map(c => -c * f.distance2)));
    }
  }
  return sewSheets(sheets);
}
function surfRevolveTool(sk, f, features) {
  const { dir, origin } = revolveAxis(sk, f, features);
  const angle = +f.angle || 360;
  return sewSheets(curveWires(sk, f.curves).map(w => R.revolution(w, origin.toArray(), dir.toArray(), angle)));
}
// Flicken: closed profiles become flat faces
function patchTool(sk, f) {
  const ds = regionDrawings(sk, f.profiles, f.regions);
  if (!ds.length) fail('Kein geschlossenes Profil');
  const faces = [];
  for (const d of ds) {
    const s = d.sketchOnPlane(rPlane(sketchPlane(sk)));
    for (const one of s.sketches || [s]) faces.push(one.face());
  }
  return sewSheets(faces);
}
// Versatzfläche: copies of the picked faces at a distance along their normals
function offsetSurfTool(f, bodies) {
  const faces = pickedFaces(f, bodies);
  const oc = R.getOC();
  const sheet = sewSheets(faces.map(fc => fc.clone()));
  const mk = new oc.BRepOffsetAPI_MakeOffsetShape();
  mk.PerformByJoin(sheet.wrapped, +f.distance || 0, 1e-4, oc.BRepOffset_Mode.BRepOffset_Skin, false, false, oc.GeomAbs_JoinType.GeomAbs_Arc, false, new oc.Message_ProgressRange());
  if (!mk.IsDone()) fail('Versatz nicht möglich (Abstand größer als der Krümmungsradius?)');
  const out = R.cast(mk.Shape());
  mk.delete();
  return out;
}
function pickedFaces(f, bodies) {
  const faces = [];
  for (const { b, own } of bodiesWithPoints(bodies, f.faces || [])) {
    for (const p of own) for (const fc of new R.FaceFinder().containsPoint(p).find(b.shape)) if (!faces.some(x => x.isSame?.(fc))) faces.push(fc);
  }
  if (!faces.length) fail('Flächen wählen');
  return faces;
}
// Erhebung als Fläche: one curve (open or closed) per section sketch, joined by a skin
function surfLoftTool(f, sketches) {
  const secs = (f.sections || []).map(id => sketches[id]).filter(Boolean);
  if (secs.length < 2) fail('Mindestens zwei Skizzen als Querschnitte wählen');
  const wires = secs.map(s => curveWires(s, 'all')[0]);
  try { return R.loft(wires, { ruled: !!f.ruled }, true); } catch { fail('Erhebung nicht möglich – je Skizze eine Kurve, gleiche Richtung, nicht verdreht'); }
}
// Trimmen: the surface is split where the trim tool crosses it; the clicked regions are removed
function trimToolShape(f, bodies, ctx) {
  if (f.toolKind === 'plane') {
    const p = offsetPlane(planeRef(f.plane || 'XY', ctx.features), f.offset);
    if (!p) fail('Ebene fehlt');
    return R.drawRectangle(20000, 20000).sketchOnPlane(rPlane(p)).face();
  }
  if (f.toolKind === 'sketch') {
    const sk = ctx.sketches[f.sketch];
    if (!sk) fail('Skizze fehlt');
    const n = sketchPlane(sk).n, L = 10000;
    return sewSheets(curveWires(sk, f.curves).map(w => prism(w.clone().translate(n.map(c => -c * L)), n.map(c => 2 * c * L))));
  }
  const tb = bodies.find(b => b.id === f.tool);
  if (!tb) fail('Trimmwerkzeug (Körper oder Fläche) wählen');
  return tb.shape;
}
function trimSurface(f, bodies, ctx) {
  const b = bodies.find(x => x.id === f.body);
  if (!b) fail('Fläche wählen, die getrimmt wird');
  if (f.tool === f.body && f.toolKind === 'body') fail('Werkzeug und Fläche müssen verschieden sein');
  const oc = R.getOC();
  const args = new oc.NCollection_List_TopoDS_Shape(), tls = new oc.NCollection_List_TopoDS_Shape();
  args.Append(b.shape.wrapped);
  tls.Append(trimToolShape(f, bodies, ctx).wrapped);
  const sp = new oc.BRepAlgoAPI_Splitter();
  sp.SetArguments(args);
  sp.SetTools(tls);
  sp.Build(new oc.Message_ProgressRange());
  if (!sp.IsDone()) fail('Trimmen nicht möglich');
  const split = R.cast(sp.Shape());
  sp.delete();
  const faces = split.faces;
  if (faces.length <= b.shape.faces.length) fail('Das Werkzeug schneidet die Fläche nicht');
  const pts = f.faces || [];
  const keep = faces.filter(fc => !pts.some(p => { try { return new R.FaceFinder().containsPoint(p).find(fc).length > 0; } catch { return false; } }));
  if (!keep.length) fail('Es würde nichts übrig bleiben');
  b.shape = sewSheets(keep);
  return faces.length;
}
// round along a curved edge: a quarter disc (between the two offset normals) swept along the edge
function curvedRound(e, fa, fb, r, s) {
  const A = P3(e.pointAt(0)), m = P3(e.pointAt(0.5));
  // normalAt is not always a unit vector (on cylinders its length is the radius)
  const nAt = (fc, p) => { const n = fc.normalAt(p); return V.norm([n.x, n.y, n.z]); };
  const t = V.norm(V.sub(P3(e.pointAt(0.502)), P3(e.pointAt(0.498))));
  const into = fc => { const c = fc.center, v = V.sub([c.x, c.y, c.z], m); return V.norm(V.sub(v, V.mul(t, V.dot(v, t)))); };
  if (V.dot(V.mul(nAt(fb, m), s), into(fa)) >= -1e-6 || V.dot(V.mul(nAt(fa, m), s), into(fb)) >= -1e-6) return null; // inner corner
  const u = V.mul(nAt(fa, A), s * r), w = V.mul(nAt(fb, A), s * r);
  const mid = V.add(A, V.mul(V.norm(V.add(u, w)), r));
  try {
    const prof = R.assembleWire([R.makeLine(A, V.add(A, u)), R.makeThreePointArc(V.add(A, u), mid, V.add(A, w)), R.makeLine(V.add(A, w), A)]);
    const sw = R.genericSweep(prof, R.assembleWire([e.clone()]), { frenet: true }, false);
    return R.measureVolume(sw) < 0 ? R.cast(sw.wrapped.Reversed()) : sw;
  } catch { return null; }
}
// Aufdicken: fill the gap at outer corners between two picked faces with a round (arc join)
function thickenCorners(faces, off) {
  const fills = [];
  const r = Math.abs(off), s = Math.sign(off);
  for (let i = 0; i < faces.length; i++) for (let j = i + 1; j < faces.length; j++) {
    for (const e of faces[i].edges) {
      if (!faces[j].edges.some(x => x.isSame(e))) continue;
      if (e.geomType !== 'LINE') { const r0 = curvedRound(e, faces[i], faces[j], r, s); if (r0) fills.push(r0); continue; }
      const a = e.startPoint, z = e.endPoint;
      const A = [a.x, a.y, a.z], Z = [z.x, z.y, z.z], m = A.map((v, k) => (v + Z[k]) / 2);
      const d = V.norm(V.sub(Z, A));
      const nOf = fc => { const n = fc.normalAt(m); return V.norm([n.x, n.y, n.z]); };
      const intoFace = fc => { const c = fc.center, v = V.sub([c.x, c.y, c.z], m); return V.norm(V.sub(v, V.mul(d, V.dot(v, d)))); };
      const n1 = nOf(faces[i]), n2 = nOf(faces[j]);
      // outer corner (seen in the thickening direction): the faces turn away from each other
      if (V.dot(V.mul(n2, s), intoFace(faces[i])) >= -1e-6 || V.dot(V.mul(n1, s), intoFace(faces[j])) >= -1e-6) continue;
      const len = V.dot(V.sub(Z, A), d);
      // only the quarter outside both faces: the cylinder around the edge cut to the wedge between the offset normals
      const u = V.mul(n1, s * r * 1.01), w = V.mul(n2, s * r * 1.01);
      const wedge = prism(R.makePolygon([A, V.add(A, u), V.add(V.add(A, u), w), V.add(A, w)]), V.mul(d, len));
      fills.push(R.makeCylinder(r, len, A, d).intersect(wedge));
    }
  }
  return fills;
}
// picked edges (midpoint refs) → the edges of the bodies, with the body they belong to
function pickedEdges(refs, bodies) {
  const out = [];
  for (const b of bodies) {
    const m = edgeMatcher(b.shape, refs || []);
    if (!m.count) continue;
    for (const e of b.shape.edges) if (m.fn(e)) out.push({ e, b });
  }
  return out;
}
const P3 = p => [p.x, p.y, p.z];
// Verlängern: the surface grows past the picked edges, tangent to the surface ("Tangential")
function extendSurface(f, bodies) {
  const d = +f.distance;
  if (!(d > 0)) fail('Abstand fehlt');
  const hits = pickedEdges(f.edges, bodies);
  if (!hits.length) fail('Randkanten der Fläche wählen');
  const byBody = new Map();
  for (const { e, b } of hits) {
    const fc = b.shape.faces.find(x => x.edges.some(y => y.isSame(e)));
    if (!fc) continue;
    const N = e.geomType === 'LINE' ? 1 : 24;
    const tan = u => V.norm(V.sub(P3(e.pointAt(Math.min(1, u + 0.002))), P3(e.pointAt(Math.max(0, u - 0.002)))));
    const dirAt = u => { const p = P3(e.pointAt(u)), n = fc.normalAt(p); return V.norm(V.cross(tan(u), V.norm([n.x, n.y, n.z]))); };
    // outwards = away from the face
    const m = P3(e.pointAt(0.5)), c = fc.center;
    const sgn = V.dot(dirAt(0.5), V.sub([c.x, c.y, c.z], m)) > 0 ? -1 : 1;
    const pts = [];
    for (let k = 0; k <= N; k++) { const u = k / N; pts.push(V.add(P3(e.pointAt(u)), V.mul(dirAt(u), sgn * d))); }
    const far = N === 1 ? R.makeLine(pts[0], pts[1]) : R.makeBSplineApproximation(pts);
    const strip = R.loft([R.assembleWire([e.clone()]), R.assembleWire([far])], { ruled: true }, true);
    if (!byBody.has(b)) byBody.set(b, []);
    byBody.get(b).push(strip);
  }
  if (!byBody.size) fail('Die gewählten Kanten gehören zu keiner Fläche');
  for (const [b, strips] of byBody) {
    const oc = R.getOC();
    const sew = new oc.BRepBuilderAPI_Sewing(1e-3, true, true, true, false);
    sew.Add(b.shape.wrapped);
    for (const s of strips) sew.Add(s.wrapped);
    sew.Perform(new oc.Message_ProgressRange());
    b.shape = R.cast(sew.SewedShape());
    sew.delete();
  }
}
// Rand füllen: a surface spanned into a closed chain of edges (any shape, not only flat)
function fillTool(f, bodies) {
  const hits = pickedEdges(f.edges, bodies);
  if (hits.length < 1) fail('Kanten wählen, die einen geschlossenen Rand bilden');
  const oc = R.getOC();
  const mk = new oc.BRepOffsetAPI_MakeFilling(3, 15, 2, false, 1e-5, 1e-4, 0.01, 0.1, 8, 9);
  for (const { e, b } of hits) {
    const fc = f.tangent ? b.shape.faces.find(x => x.edges.some(y => y.isSame(e))) : null;
    if (fc) mk.Add(e.wrapped, fc.wrapped, oc.GeomAbs_Shape.GeomAbs_G1, true);
    else mk.Add(e.wrapped, oc.GeomAbs_Shape.GeomAbs_C0, true);
  }
  try { mk.Build(new oc.Message_ProgressRange()); } catch { fail('Rand ist nicht geschlossen oder lässt sich nicht füllen'); }
  if (!mk.IsDone()) fail('Rand ist nicht geschlossen oder lässt sich nicht füllen');
  return R.cast(mk.Shape());
}
// Zusammenfügen (stitch): surface bodies sewn along shared edges; a closed result becomes a solid
function stitchBodies(f, bodies) {
  const ids = Array.isArray(f.bodies) && f.bodies.length ? f.bodies : bodies.filter(b => !hasSolid(b.shape)).map(b => b.id);
  const picked = bodies.filter(b => ids.includes(b.id));
  if (picked.length < 1) fail('Flächenkörper wählen');
  const oc = R.getOC();
  const sew = new oc.BRepBuilderAPI_Sewing(+f.tolerance || 0.01, true, true, true, false);
  for (const b of picked) sew.Add(b.shape.wrapped);
  sew.Perform(new oc.Message_ProgressRange());
  let out = R.cast(sew.SewedShape());
  // only a hull without free (unshared) edges is closed and may become a solid
  const open = sew.NbFreeEdges() > 0;
  sew.delete();
  let closed = false;
  if (!open) try {
    const sol = R.cast(new oc.ShapeFix_Solid().SolidFromShell(out.wrapped));
    if (sol instanceof R.Solid && R.measureVolume(sol) > 1e-6) { out = sol; closed = true; }
  } catch { /* stays a surface */ }
  const first = bodies.indexOf(picked[0]);
  for (const b of picked.slice(1)) bodies.splice(bodies.indexOf(b), 1);
  bodies[first] = { ...picked[0], shape: out };
  return closed;
}

// ---------- Aufdicken (thicken) ----------
// The picked faces (any shape: planar, cylindrical, freeform) are sewn into one sheet and given a thickness
// along their normals: outward, inward or to both sides. The result is a new solid (new body, join or cut).
function thickenTool(f, bodies) {
  const t = +f.thickness;
  if (!(t > 0)) fail('Dicke fehlt');
  const hits = bodiesWithPoints(bodies, f.faces || []);
  const faces = [];
  for (const { b, own } of hits) {
    for (const p of own) for (const fc of new R.FaceFinder().containsPoint(p).find(b.shape)) if (!faces.some(x => x.isSame?.(fc))) faces.push(fc);
  }
  if (!faces.length) fail('Flächen wählen, die aufgedickt werden sollen');
  const oc = R.getOC();
  // every face on its own (a simple offset is exact for planes, cylinders and freeform faces), then fused.
  // Work on copies: a solid sharing the very faces of the body confuses the following join / cut.
  const thickFace = (fc, off) => {
    const mk = new oc.BRepOffsetAPI_MakeThickSolid();
    mk.MakeThickSolidBySimple(fc.clone().wrapped, off);
    mk.Build(new oc.Message_ProgressRange());
    if (!mk.IsDone()) fail('Diese Fläche lässt sich nicht aufdicken (z. B. Kugelfläche, oder Dicke größer als der Krümmungsradius)');
    // depending on the face orientation the solid comes out inside-out (negative volume): turn it around
    const out = R.cast(mk.Shape());
    return R.measureVolume(out) < 0 ? R.cast(mk.Shape().Reversed()) : out;
  };
  // corner rounds go in between the plates: plates that only touch along an edge stay separate pieces,
  // and fusing such a group with a further solid loses the plates
  const thick = off => {
    const plates = faces.map(fc => thickFace(fc, off)), rounds = thickenCorners(faces, off);
    let out = plates[0];
    for (const r of rounds) out = out.fuse(r);
    for (const pl of plates.slice(1)) out = out.fuse(pl);
    return out;
  };
  const dir = f.direction || 'out';
  if (dir === 'both') return thick(t / 2).fuse(thick(-t / 2));
  return thick(dir === 'in' ? -t : t);
}

// ---------- Prägen (emboss / deboss) ----------
// Flat: the profiles are raised from / sunk into the sketch plane. On a cylinder: the profiles are wrapped
// around it true to length (distance across the axis becomes arc length) and built from planar triangles,
// subdivided finely enough that the top follows the curvature.
function embossTool(sk, f, bodies) {
  const d = +f.depth;
  if (!(d > 0)) fail('Tiefe fehlt');
  const raise = f.mode !== 'deboss';
  if (f.wrap !== 'cyl') return extrudeTool(sk, { profiles: f.profiles, regions: f.regions, extent: 'one', distance: raise ? d : -d });
  followCylinder(f, bodies);
  if (!Array.isArray(f.pts) || f.pts.length !== 2 || !(+f.r > 0)) fail('Zylinderfläche wählen');
  const R0 = +f.r;
  const A = new THREE.Vector3(...f.pts[0]), D = new THREE.Vector3(...f.pts[1]).sub(A).normalize();
  const b = basis(sk);
  if (Math.abs(b.n.dot(D)) > 1e-3) fail('Die Skizzenebene muss parallel zur Zylinderachse liegen (z. B. eine Tangentialebene).');
  const e1 = b.n.clone().addScaledVector(D, -b.n.dot(D)).normalize();
  if (b.o.clone().sub(A).dot(e1) < 0) e1.negate();
  const w = new THREE.Vector3().crossVectors(D, e1);
  // work in (s, t): s = arc length across the axis, t = position along it (both linear in the sketch)
  const st = q => { const P = toWorld(b, q[0], q[1]).sub(A); return [P.dot(w), P.dot(D)]; };
  const wrap = ([sv, tv], rho) => { const a = sv / R0; return A.clone().addScaledVector(D, tv).addScaledVector(e1, rho * Math.cos(a)).addScaledVector(w, rho * Math.sin(a)).toArray(); };
  const [rIn, rOut] = raise ? [R0 - 0.02, R0 + d] : [R0 - d, R0 + 0.02];
  if (rIn <= 0) fail('Tiefe größer als der Zylinderradius');
  const CL = globalThis.ClipperLib;
  if (!CL) fail('Polygon-Bibliothek fehlt');
  // the region is cut into narrow strips across s: each strip is nearly flat on the cylinder, so a few planar
  // triangles per strip follow the curvature (far fewer faces than subdividing everything)
  // strip width: the flat chord stays within ~0.02 mm of the true cylinder
  const step = Math.max(0.05, Math.min(R0 * 0.12, 2 * Math.sqrt(2 * R0 * 0.02))), SC = 1e5;
  const grid = v => Math.round(v * SC) / SC;
  // clicked areas of the sketch, or the closed profiles (all or the ticked ones)
  const regions = Array.isArray(f.regions) && f.regions.length
    ? (items => f.regions.flatMap(c => cellShapes(items, c)))(profileItems(sk))
    : buildRegions(profileItems(sk, f.profiles)).regions;
  if (!regions.length) fail('Kein geschlossenes Profil');
  const solids = [];
  for (const rg of regions) {
    // drop points that change the outline by less than 0.01 mm (font curves come very finely divided)
    let loops = [rg.outer, ...rg.holes].map(l => simplifyLoop(l.map(st), 0.01));
    const all = loops.flat(), smin = Math.min(...all.map(q => q[0])), smax = Math.max(...all.map(q => q[0]));
    const tmin = Math.min(...all.map(q => q[1])), tmax = Math.max(...all.map(q => q[1]));
    const off = step * 0.318309; // strip lines never coincide with straight profile edges
    const cuts = [];
    for (let x = Math.floor((smin - off) / step) * step + off; x < smax; x += step) if (x > smin) cuts.push(x);
    // insert the strip crossings into every loop, then snap all points to the clipping grid
    loops = loops.map(loop => {
      const out = [];
      for (let i = 0; i < loop.length; i++) {
        const p = loop[i], q = loop[(i + 1) % loop.length];
        out.push(p);
        const xs = cuts.filter(x => (x - p[0]) * (x - q[0]) < 0).sort((a, c) => (q[0] > p[0] ? a - c : c - a));
        for (const x of xs) { const k = (x - p[0]) / (q[0] - p[0]); out.push([x, p[1] + (q[1] - p[1]) * k]); }
      }
      return out.map(q => [grid(q[0]), grid(q[1])]);
    });
    const faces = [];
    const tri = (p, q, r) => { try { faces.push(R.makePolygon([p, q, r])); } catch { /* degenerate */ } };
    // top and bottom: one clipping per strip
    const paths = loops.map(l => l.map(([x, y]) => ({ X: Math.round(x * SC), Y: Math.round(y * SC) })));
    const edges = [smin - 1, ...cuts, smax + 1];
    for (let k = 0; k + 1 < edges.length; k++) {
      const c = new CL.Clipper();
      c.PreserveCollinear = true;
      c.AddPaths(paths, CL.PolyType.ptSubject, true);
      const x0 = Math.round(edges[k] * SC), x1 = Math.round(edges[k + 1] * SC), y0 = Math.round((tmin - 1) * SC), y1 = Math.round((tmax + 1) * SC);
      c.AddPath([{ X: x0, Y: y0 }, { X: x1, Y: y0 }, { X: x1, Y: y1 }, { X: x0, Y: y1 }], CL.PolyType.ptClip, true);
      const tree = new CL.PolyTree();
      c.Execute(CL.ClipType.ctIntersection, tree, CL.PolyFillType.pftEvenOdd, CL.PolyFillType.pftNonZero);
      const walk = node => {
        for (const ch of node.Childs()) {
          if (!ch.IsHole()) {
            const toV = pts => pts.map(p => new THREE.Vector2(p.X / SC, p.Y / SC));
            const outerV = toV(ch.Contour()), holesV = ch.Childs().map(hh => toV(hh.Contour()));
            const flat = [outerV, ...holesV].flat();
            for (const t of THREE.ShapeUtils.triangulateShape(outerV, holesV)) {
              const [p, q, r] = t.map(i => [flat[i].x, flat[i].y]);
              tri(wrap(p, rOut), wrap(q, rOut), wrap(r, rOut));
              tri(wrap(p, rIn), wrap(r, rIn), wrap(q, rIn));
            }
          }
          walk(ch);
        }
      };
      walk(tree);
    }
    // side walls along the (crossing-refined) profile loops
    for (const loop of loops) {
      for (let i = 0; i < loop.length; i++) {
        const p = loop[i], q = loop[(i + 1) % loop.length];
        tri(wrap(p, rIn), wrap(q, rIn), wrap(q, rOut));
        tri(wrap(p, rIn), wrap(q, rOut), wrap(p, rOut));
      }
    }
    solids.push(R.makeSolid(faces));
  }
  // separate letters/profiles do not touch: a compound is enough (fusing them first costs seconds)
  return solids.length > 1 ? R.makeCompound(solids) : solids[0];
}

// Axis through a cylinder / tangent plane: find the picked cylinder again in the current bodies
// (parallel axis close to the stored one) and take over its position, ends and radius – so it moves
// with the hole when that changes. Without a match the stored geometry is kept.
function followCylinder(f, bodies) {
  if (!Array.isArray(f.pts) || f.pts.length !== 2) return;
  const [p0, p1] = f.pts;
  const d0 = V.norm(V.sub(p1, p0)), mid = V.mul(V.add(p0, p1), 0.5), r0 = +f.r || 0;
  let best = null;
  for (const c of cylinderFaces(bodies)) {
    const dot = V.dot(c.dir, d0);
    if (Math.abs(dot) < 0.999) continue;
    const w = V.sub(mid, c.loc), off = V.sub(w, V.mul(c.dir, V.dot(w, c.dir)));
    const dist = Math.hypot(...off), score = dist + 0.2 * Math.abs(c.r - r0);
    if (dist <= Math.max(2, 2 * r0) && (!best || score < best.score)) best = { c, score, sign: Math.sign(dot) };
  }
  if (!best) return;
  const { c, sign } = best;
  const at = t => c.loc.map((v, i) => +(v + c.dir[i] * t).toFixed(4));
  f.pts = sign > 0 ? [at(c.t0), at(c.t1)] : [at(c.t1), at(c.t0)];
  f.r = +c.r.toFixed(4);
}

export function threadSpec(f, cyl) {
  if (f.size && f.size !== 'auto') {
    const t = THREAD_SIZES.find(x => x[0] === f.size);
    if (t) return { name: t[0], D: t[1], P: +f.pitch || t[2] };
  }
  const D2 = 2 * cyl.r;
  const t = THREAD_SIZES.reduce((best, x) => (Math.abs((cyl.outside ? x[1] : x[3]) - D2) < Math.abs((cyl.outside ? best[1] : best[3]) - D2) ? x : best));
  return { name: t[0], D: t[1], P: +f.pitch || t[2] };
}

function applyThread(f, ctx) {
  const p = (f.faces || [])[f.faces?.length - 1];
  if (!p) fail('Zylinderfläche wählen (Bohrung oder Bolzen)');
  // (f.body: the thread of a standard part – its shank may lie in a hole of the same diameter)
  const cyl = cylinderAt(f.body ? ctx.bodies.filter(b => b.id === f.body) : ctx.bodies, p);
  if (!cyl) fail('Gewählte Fläche ist keine Zylinderfläche');
  const { name, D, P } = threadSpec(f, cyl);
  const span = cyl.t1 - cyl.t0;
  const L = f.full !== false ? span : Math.min(span, +f.length || span);
  // start at the chosen end and run into the part
  const fromTop = !f.flip;
  const d = fromTop ? V.mul(cyl.dir, -1) : cyl.dir;
  const startT = fromTop ? cyl.t1 : cyl.t0;
  const c0 = V.add(cyl.loc, V.mul(cyl.dir, startT));
  ctx.threads.push({ id: f.id, name: `${name}×${P}`, c: c0, d, r: cyl.outside ? D / 2 : D / 2 - 0.5413 * P, L, P, outside: cyl.outside });
  if (!f.modeled) return;
  const H5 = 0.5413 * P, t30 = Math.tan(Math.PI / 6);
  // groove profile (radial a, axial b); external: root P/4 wide, internal: tip P/8 wide
  let prof;
  if (cyl.outside) {
    const r0 = D / 2 - H5, r1 = D / 2 + 0.1 * P;
    const w0 = P / 8, w1 = w0 + (r1 - r0) * t30;
    prof = [[r0, -w0], [r1, -w1], [r1, w1], [r0, w0]];
  } else {
    const r1 = D / 2, r0 = D / 2 - H5 - 0.1 * P;
    const w1 = P / 16, w0 = w1 + (r1 - r0) * t30;
    prof = [[r0, -w0], [r1, -w1], [r1, w1], [r0, w0]];
  }
  const c = V.sub(c0, V.mul(d, P)); // one pitch of run-out outside the face
  const helix = R.makeHelix(P, L + P, prof[0][0], c, d, f.hand === 'left');
  const sp = helix.startPoint;
  const start = [sp.x, sp.y, sp.z];
  const u = V.norm(V.sub(V.sub(start, c), V.mul(d, V.dot(V.sub(start, c), d))));
  const plane = new R.Plane(c, u, V.cross(u, d));
  let dr = R.draw(prof[0]);
  for (const q of prof.slice(1)) dr = dr.lineTo(q);
  const groove = R.genericSweep(dr.close().sketchOnPlane(plane).wires(), helix, { frenet: true }, false);
  cyl.body.shape = cyl.body.shape.cut(groove);
}

// Bodies whose bounding box contains at least one picked point.
function bodiesWithPoints(bodies, refs) {
  return bodies.map(b => {
    const bb = b.shape.boundingBox.bounds;
    const own = refs.filter(r => [0, 1, 2].every(k => r[k] >= bb[0][k] - 1e-3 && r[k] <= bb[1][k] + 1e-3));
    return { b, own };
  }).filter(x => x.own.length);
}
const faceFilter = pts => ff => ff.either(pts.map(p => g => g.containsPoint(p)));

// Freeform: smooth spline rows through a grid of control heights, lofted into a solid.
function freeformTool(f) {
  const rows = (f.heights || []).map(r => r.map(Number));
  const ny = rows.length, nx = rows[0]?.length || 0;
  if (ny < 2 || nx < 2) fail('Mindestens 2 × 2 Kontrollpunkte');
  const x0 = +f.x, y0 = +f.y, w = +f.w, d = +f.d, base = +f.base;
  if (!(w > 0 && d > 0)) fail('Größe fehlt');
  if (rows.some(r => r.some(hz => !(hz > base + 1e-3)))) fail('Alle Höhen müssen über der Grundfläche liegen');
  const sections = rows.map((row, j) => {
    const pts = row.map((hz, i) => [x0 + (w * i) / (nx - 1), hz]);
    let dr = R.draw([x0, base]).lineTo(pts[0]);
    // Catmull-Rom through the control points, written as cubic Béziers (C1-smooth)
    for (let i = 0; i < nx - 1; i++) {
      const P0 = pts[i - 1] || pts[i], P1 = pts[i], P2 = pts[i + 1], P3 = pts[i + 2] || pts[i + 1];
      const c1 = [P1[0] + (P2[0] - P0[0]) / 6, P1[1] + (P2[1] - P0[1]) / 6];
      const c2 = [P2[0] - (P3[0] - P1[0]) / 6, P2[1] - (P3[1] - P1[1]) / 6];
      dr = f.smooth === false ? dr.lineTo(P2) : dr.cubicBezierCurveTo(P2, c1, c2);
    }
    dr = dr.lineTo([x0 + w, base]).close();
    return dr.sketchOnPlane(new R.Plane([0, y0 + (d * j) / (ny - 1), 0], [1, 0, 0], [0, -1, 0]));
  });
  try {
    return sections[0].loftWith(sections.slice(1), { ruled: f.smooth === false });
  } catch {
    fail('Freiformfläche konnte nicht erzeugt werden – Höhen prüfen');
  }
}

// Base polygon of a sheet-metal part: first closed profile of an XY sketch, in world XY.
// With the feature f and a way to find sketches, the result also carries f with the 'sketch' cut-outs of its
// flanges resolved to outlines (the closed profiles of that sketch: u along the edge, v along the flange).
export function sheetBase(sk, f = null, findSketch = null) {
  const b = basis(sk);
  if (Math.abs(Math.abs(b.n.z) - 1) > 1e-6) fail('Blech braucht eine Skizze parallel zur XY-Ebene');
  // the largest closed profile is the plate, the profiles inside it are cut-outs
  const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(a / 2); };
  const items = profileItems(sk).filter(i => i.e.type !== 'text' && i.poly.length >= 3).sort((p, q) => area(q.poly) - area(p.poly));
  const it = items[0];
  if (!it) fail('Kein geschlossenes Profil in der Skizze');
  const inside = ([x, y], P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const world = poly => poly.map(([u, v]) => { const p = toWorld(b, u, v); return [p.x, p.y]; });
  let rf = f;
  if (f && findSketch && (f.flanges || []).some(fl => (fl.holes || []).some(q => q.kind === 'sketch'))) {
    rf = { ...f, flanges: f.flanges.map(fl => ({ ...fl, holes: (fl.holes || []).flatMap(q => {
      if (q.kind !== 'sketch') return [q];
      const hs = findSketch(q.sketch);
      return hs ? profileItems(hs).filter(i => i.e.type !== 'text' && i.poly.length >= 3).map(i => ({ kind: 'poly', lv: q.lv, s: +q.s || 0, d: +q.d || 0, pts: i.poly.map(p => [p[0], p[1]]) })) : [];
    }) })) };
  }
  const cuts = items.slice(1).filter(i => i.poly.every(p => inside(p, it.poly))), holeIds = cuts.map(i => i.id);
  // straight lines of the sketch that belong to no profile (construction lines too): bend lines and beads
  const onProfile = p => items.some(i => i.poly.some((a, j) => {
    const c = i.poly[(j + 1) % i.poly.length], dx = c[0] - a[0], dy = c[1] - a[1], l2 = dx * dx + dy * dy, s = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
    return Math.hypot(p[0] - a[0] - dx * s, p[1] - a[1] - dy * s) < 0.01;
  }));
  const lines = sk.entities.filter(e => e.type === 'poly' && !e.closed && !e.curve && e.pts?.length === 2 && Math.hypot(e.pts[1][0] - e.pts[0][0], e.pts[1][1] - e.pts[0][1]) > 1e-6
    && !onProfile([(e.pts[0][0] + e.pts[1][0]) / 2, (e.pts[0][1] + e.pts[1][1]) / 2])).map(e => { const [a, c] = world(e.pts); return { id: e.id, a, b: c }; });
  if (rf && ((rf.lines || []).length || (rf.collars || []).length)) {
    const kindOf = q => (q.on === false ? '' : q.kind || 'collar'), pick = k => (rf.collars || []).filter(q => kindOf(q) === k && +q.h && holeIds.includes(q.id)).map(q => ({ hole: holeIds.indexOf(q.id), h: +q.h, wall: +q.wall || 0 }));
    const L = id => lines.find(l => l.id === id);
    rf = { ...rf,
      folds: (rf.lines || []).filter(q => q.kind === 'bend' && L(q.id)).map(q => ({ a: L(q.id).a, b: L(q.id).b, angle: +q.angle || 90, ...(q.r != null && q.r !== '' ? { r: +q.r } : {}), ...(q.free ? { free: true } : {}) })),
      beads: (rf.lines || []).filter(q => q.kind === 'bead' && L(q.id)).map(q => ({ a: L(q.id).a, b: L(q.id).b, w: +q.w || 8, h: +q.h || 2 })),
      louvers: (rf.lines || []).filter(q => q.kind === 'louver' && L(q.id)).map(q => ({ a: L(q.id).a, b: L(q.id).b, w: +q.w || 8, h: +q.h || 3 })),
      collars: pick('collar'), embosses: pick('emboss'), dimples: pick('dimple') };
  }
  return { poly: world(it.poly), holes: cuts.map(i => world(i.poly)), holeIds, lines, z0: b.o.z, f: rf && sheetDims(rf) };
}

// Rib / web: an open sketch line thickened in the sketch plane and extruded
// along the sketch normal (one side or symmetric); joints are rounded.
function ribTool(f, sketches) {
  const sk = sketches[f.sketch];
  const e = sk && sk.entities.find(x => x.id === f.entity);
  if (!e || e.type !== 'poly') fail('Offene Linie in einer Skizze wählen');
  const t = +f.thickness, hgt = +f.height;
  if (!(t > 0)) fail('Dicke fehlt');
  if (!hgt) fail('Höhe ist 0');
  const pts = pathPts(e);
  const pl = sketchPlane(sk);
  const plane = f.symmetric ? rPlane({ ...pl, o: pl.o.map((c, i) => c - pl.n[i] * hgt / 2) }) : rPlane(pl);
  const parts = [];
  const n = e.closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    if (L < 1e-6) continue;
    const ox = (-dy / L) * t / 2, oy = (dx / L) * t / 2;
    parts.push(polyDrawing([[a[0] + ox, a[1] + oy], [b[0] + ox, b[1] + oy], [b[0] - ox, b[1] - oy], [a[0] - ox, a[1] - oy]]).sketchOnPlane(plane).extrude(hgt));
  }
  // round joints between segments (dense polylines of arcs and splines do not need them)
  if (!e.curve) for (let i = e.closed ? 0 : 1; i < (e.closed ? pts.length : pts.length - 1); i++) parts.push(R.drawCircle(t / 2).translate(pts[i][0], pts[i][1]).sketchOnPlane(plane).extrude(hgt));
  if (!parts.length) fail('Linie ist leer');
  return fuseAll(parts);
}

function primitiveTool(f) {
  if (f.type === 'torus') {
    if (!(f.R > 0 && f.r > 0)) fail('Radien fehlen');
    if (+f.r >= +f.R) fail('Rohrradius muss kleiner als der Ringradius sein');
    let s = R.drawCircle(+f.r).translate(+f.R, 0).sketchOnPlane('XZ').revolve([0, 0, 1], { origin: [0, 0, 0], angle: 360 });
    if (f.axis === 'x') s = s.rotate(90, [0, 0, 0], [0, 1, 0]);
    else if (f.axis === 'y') s = s.rotate(90, [0, 0, 0], [1, 0, 0]);
    return s.translate([+f.x || 0, +f.y || 0, +f.z || 0]);
  }
  if (f.type === 'box') {
    if (!(f.w > 0 && f.d > 0 && f.h)) fail('Maße fehlen');
    return R.drawRectangle(f.w, f.d).translate(+f.x + f.w / 2, +f.y + f.d / 2).sketchOnPlane('XY', +f.z).extrude(+f.h);
  }
  if (f.type === 'cylinder') {
    if (!(f.r > 0 && f.h)) fail('Maße fehlen');
    return R.drawCircle(+f.r).translate(+f.x, +f.y).sketchOnPlane('XY', +f.z).extrude(+f.h);
  }
  if (!(f.r > 0)) fail('Radius fehlt');
  return R.makeSphere(+f.r).translate(+f.x, +f.y, +f.z);
}

const near = (p, r, tol) => Math.hypot(p.x - r[0], p.y - r[1], p.z - r[2]) < tol;

// Picked edges are stored by their midpoint; match exactly first, then the nearest one.
// The middles of all edges of a shape, in the order of shape.edges – asked for by every step with picked edges,
// and a point on an edge costs a call into the kernel: kept per shape (a changed body is a new shape).
const midCache = new WeakMap();
function edgeMids(shape, edges = null) {
  let m = midCache.get(shape);
  if (!m) { m = (edges || shape.edges).map(e => { const q = e.pointAt(0.5); return [q.x, q.y, q.z]; }); midCache.set(shape, m); }
  return m;
}
function edgeMatcher(shape, refs) {
  // (a point away from the body names none of its edges: on a design with many bodies most bodies are done with
  // here, without a look at their edges – a thread or a lettering has thousands)
  try {
    const bb = shape.boundingBox.bounds, T = 1.5 + (0.02 * Math.max(bb[1][0] - bb[0][0], bb[1][1] - bb[0][1], bb[1][2] - bb[0][2])) / 48 || 1.5;
    if (bb && bb[0].every(Number.isFinite) && bb[1].every(Number.isFinite)) refs = refs.filter(r => [0, 1, 2].every(k => r[k] >= bb[0][k] - T && r[k] <= bb[1][k] + T));
  } catch { /* no box: all edges are looked at */ }
  if (!refs.length) return { count: 0, fn: () => false };
  let edges = null;
  const mids = edgeMids(shape), keyOf = m => `${m[0].toFixed(4)},${m[1].toFixed(4)},${m[2].toFixed(4)}`;
  const chosen = new Set();
  // (for the search along the edges below: the box of every edge, made once – an edge whose box the point is not
  // in is not walked along. A body of many edges with a point in its box but on none of its edges took seconds.)
  let boxes = null;
  const edgeBox = i => {
    boxes ||= (edges ||= shape.edges).map(e => { try { const q = e.boundingBox.bounds; return q[0].every(Number.isFinite) && q[1].every(Number.isFinite) ? q : null; } catch { return null; } });
    return boxes[i];
  };
  for (const r of refs) {
    let bi = -1, bd = 1.0;
    mids.forEach((m, i) => { const d = Math.hypot(m[0] - r[0], m[1] - r[1], m[2] - r[2]); if (d < bd) { bd = d; bi = i; } });
    if (bi >= 0) { chosen.add(keyOf(mids[bi])); continue; }
    // no middle there: the point may still lie on an edge (a full circle starts where its kernel put the seam –
    // the middle another program gives for it is somewhere else on the same circle)
    let ei = -1, ed = Infinity;
    (edges ||= shape.edges).forEach((e, i) => {
      const q0 = edgeBox(i);
      if (q0) { const tl = 0.06 + 0.02 * Math.hypot(q0[1][0] - q0[0][0], q0[1][1] - q0[0][1], q0[1][2] - q0[0][2]); if (![0, 1, 2].every(k => r[k] >= q0[0][k] - tl && r[k] <= q0[1][k] + tl)) return; }
      let last = null, dmin = Infinity, seg = 0;
      for (let k = 0; k <= 48; k++) {
        let q;
        try { q = e.pointAt(k / 48); } catch { return; }
        if (last) {
          const ax = q.x - last.x, ay = q.y - last.y, az = q.z - last.z, L2 = ax * ax + ay * ay + az * az || 1e-12;
          const t = Math.max(0, Math.min(1, ((r[0] - last.x) * ax + (r[1] - last.y) * ay + (r[2] - last.z) * az) / L2));
          dmin = Math.min(dmin, Math.hypot(last.x + ax * t - r[0], last.y + ay * t - r[1], last.z + az * t - r[2]));
          seg = Math.max(seg, Math.sqrt(L2));
        }
        last = q;
      }
      // the 48 chords of a curve lie inside it by a sliver: allow that much
      if (dmin <= 0.05 + 0.02 * seg && dmin < ed) { ed = dmin; ei = i; }
    });
    if (ei >= 0) chosen.add(keyOf(mids[ei]));
  }
  // "is this edge chosen" is asked for every edge of the body (by fillet and chamfer): answered by the identity of
  // the edge (its hash, then isSame) instead of a point on it – by its middle only where that gives nothing
  let picked = null;
  const byMid = e => { const m = e.pointAt(0.5); return chosen.has(keyOf([m.x, m.y, m.z])); };
  const fn = e => {
    if (picked === null) {
      try {
        const es = edges || shape.edges, map = new Map();
        mids.forEach((m, i) => { if (!chosen.has(keyOf(m))) return; const h = es[i].hashCode; if (!map.has(h)) map.set(h, []); map.get(h).push(es[i]); });
        picked = map;
      } catch { picked = false; }
    }
    if (!picked) return byMid(e);
    let h;
    try { h = e.hashCode; } catch { return byMid(e); }
    const c = picked.get(h);
    return !!c && c.some(q => q.isSame(e));
  };
  return { count: chosen.size, fn };
}

// The message of a failed feature: an exception from inside the geometry kernel (WebAssembly) carries no text –
// say instead what usually makes this kind of feature fail.
const KERNEL_HINTS = {
  fillet: 'Verrundung mit diesem Radius nicht möglich – Radius verkleinern oder weniger Kanten wählen (der Radius darf nicht über angrenzende Flächen hinausreichen).',
  chamfer: 'Fase mit diesem Maß nicht möglich – Maß verkleinern oder weniger Kanten wählen.',
  draft: 'Formschräge nicht möglich – tangential anschließende Flächen (z. B. gerundete Ecken) mitwählen oder den Winkel verkleinern.',
  shell: 'Schale mit dieser Wandstärke nicht möglich – Wandstärke verkleinern (am besten kleiner als die Rundungsradien des Teils).',
};
function kernelError(f, err) {
  if (typeof err === 'string') return err;
  const msg = err && typeof err.message === 'string' ? err.message : '';
  if (msg) return msg;
  return KERNEL_HINTS[f.type] || 'Der Geometriekern konnte dieses Feature nicht berechnen – Maße und gewählte Kanten oder Flächen prüfen.';
}

// Holes that do not meet any body ("Bohrung außerhalb"): the hole axis is sampled from the sketch plane down to
// the hole depth; a hole counts as outside when none of the samples lies in a solid. A hole whose axis is in
// the material but whose rim leaves the body sideways counts as partly outside: a rim point in the open with
// no material further out (a rim point in another hole or pocket has material behind it and does not count).
// → { out, partial } numbers of such holes
function holesOutside(sk, f, bodies) {
  // the single solids: the distance to a compound (a body after a cut) is measured to its skin only, the
  // distance to a solid is zero anywhere inside it
  const solids = [];
  for (const b of bodies) {
    if (!b.shape?.wrapped) continue;
    const oc = R.getOC(), ex = new oc.TopExp_Explorer(b.shape.wrapped, oc.TopAbs_ShapeEnum.TopAbs_SOLID, oc.TopAbs_ShapeEnum.TopAbs_SHAPE);
    for (; ex.More(); ex.Next()) solids.push({ shape: { wrapped: ex.Current() }, box: b.shape.boundingBox.bounds });
    ex.delete();
  }
  if (!solids.length) return { out: 0, partial: 0 };
  const bs = basis(sk), n = bs.n.toArray(), d = n.map(v => -v);
  const boxes = solids.map(b => b.box);
  const centres = holeCentres(sk, f);
  const samples = centres.length > 500 ? 3 : 6;
  const inSolid = p => {
    for (let bi = 0; bi < solids.length; bi++) {
      const [lo, hi] = boxes[bi];
      if (![0, 1, 2].every(q => p[q] >= lo[q] - 1e-6 && p[q] <= hi[q] + 1e-6)) continue;
      let v = null, hit = false;
      try { v = R.makeVertex(p); hit = R.measureDistanceBetween(solids[bi].shape, v) < 1e-6; } catch { hit = true; /* cannot tell: no warning */ }
      try { v?.delete(); } catch { /* already gone */ }
      if (hit) return true;
    }
    return false;
  };
  const rim = Math.max(0.05, (+f.dia || 0) / 2 - 0.01);
  let diag = 0;
  for (const [lo, hi] of boxes) diag = Math.max(diag, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]));
  const checkRim = centres.length <= 200 && +f.dia > 0;
  let out = 0, partial = 0;
  for (const [hx, hy] of centres) {
    const o = toWorld(bs, hx, hy).toArray();
    let depth = +f.depth || 1;
    if (f.through) {
      depth = 0;
      for (const [lo, hi] of boxes) for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) depth = Math.max(depth, (x - o[0]) * d[0] + (y - o[1]) * d[1] + (z - o[2]) * d[2]);
      if (!(depth > 0)) { out++; continue; }
    }
    let hit = false, tHit = 0;
    const depthAt = k => Math.min(depth, 0.02) + ((depth - Math.min(depth, 0.04)) * k) / (samples - 1);
    for (let k = 0; k < samples && !hit; k++) {
      tHit = depthAt(k);
      hit = inSolid(o.map((v, i) => v + d[i] * tHit));
    }
    if (!hit) {
      // the axis runs through the open: a hole that widens an existing bore still cuts with its rim
      let rimHit = false;
      if (+f.dia > 0) for (let k = 0; k < samples && !rimHit; k++) for (let a = 0; a < 8 && !rimHit; a++) rimHit = inSolid(toWorld(bs, hx + rim * Math.cos((a * Math.PI) / 4), hy + rim * Math.sin((a * Math.PI) / 4)).toArray().map((v, i) => v + d[i] * depthAt(k)));
      if (!rimHit) out++;
      continue;
    }
    if (!checkRim) continue;
    // eight points on the rim, at the depth where the axis first meets the material
    let open = false;
    for (let a = 0; a < 8 && !open; a++) {
      const ca = Math.cos((a * Math.PI) / 4), sa = Math.sin((a * Math.PI) / 4);
      const at = rr => toWorld(bs, hx + rr * ca, hy + rr * sa).toArray().map((v, i) => v + d[i] * tHit);
      if (inSolid(at(rim))) continue;
      open = true;
      for (let k = 1; k <= 12 && open; k++) if (inSolid(at(rim + (diag * k) / 12))) open = false;
    }
    if (open) partial++;
  }
  return { out, partial };
}

// measures for "this step changed nothing": the material of all bodies and the number of separate lumps
function bodiesVolume(bodies) {
  return bodies.reduce((s, b) => { try { return s + (hasSolid(b.shape) ? R.measureVolume(b.shape) : 0); } catch { return NaN; } }, 0);
}
function bodiesLumps(bodies) {
  let n = 0;
  for (const b of bodies) {
    if (!b.shape?.wrapped) return NaN; // other kernels: cannot tell
    const oc = R.getOC(), ex = new oc.TopExp_Explorer(b.shape.wrapped, oc.TopAbs_ShapeEnum.TopAbs_SOLID, oc.TopAbs_ShapeEnum.TopAbs_SHAPE);
    for (; ex.More(); ex.Next()) n++;
    ex.delete();
  }
  return n;
}
const sameVolume = (a, b) => Math.abs(a - b) <= 1e-9 * a + 1e-6;

function applyOp(bodies, tool, op, id, target, only = null) {
  if (op === 'new' || (!bodies.length && op === 'join')) {
    bodies.push({ id, name: `Körper${bodies.length + 1}`, shape: tool });
    return;
  }
  if (!bodies.length) fail('Kein Körper vorhanden');
  if (op === 'cut') {
    // (only: a cut that belongs to one body – the socket of a screw must not reach into the part it sits in)
    // bodies the tool does not reach stay as they are (saves a boolean per body); a surface made of a
    // single face or shell has no cut and is not touched either
    const box = s => { try { return s.boundingBox.bounds; } catch { return null; } };
    const tb = box(tool), apart = (a, b) => a && b && [0, 1, 2].some(i => a[0][i] > b[1][i] + 1e-6 || b[0][i] > a[1][i] + 1e-6);
    for (const b of bodies) {
      if ((only && b.id !== only) || typeof b.shape?.cut !== 'function' || apart(tb, box(b.shape))) continue;
      b.shape = b.shape.cut(tool.clone());
    }
    return;
  }
  const t = bodies.find(b => b.id === target) || [...bodies].reverse().find(b => hasSolid(b.shape)) || bodies[bodies.length - 1];
  t.shape = op === 'intersect' ? t.shape.intersect(tool) : t.shape.fuse(tool);
}

// axis of a circular pattern: X/Y/Z through the centre, or a construction axis
export function patternAxis(f, features = []) {
  const ca = !['x', 'y', 'z'].includes(f.axis || 'z') && axisRef(f.axis, features);
  if (f.axis && !['x', 'y', 'z'].includes(f.axis) && !ca) fail('Konstruktionsachse fehlt');
  return ca ? { c: ca.o, d: ca.d } : { c: [+f.cx || 0, +f.cy || 0, +f.cz || 0], d: { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[f.axis || 'z'] };
}
// Pattern along a sketch path ("Muster entlang Pfad"): one placement per copy, relative to the path start.
// → [{ tr: [x,y,z], rot: { deg, c, axis } | null }] for copies 1…n-1
export function pathPlacements(f, features = []) {
  const ps = features.find(x => x.id === f.pathSketch);
  const e = ps && ps.entities.find(x => x.id === f.pathEntity);
  if (!e || e.type !== 'poly') fail('Pfad wählen (Linie, Bogen oder Linienzug in einer Skizze)');
  const b = basis(ps);
  const P = entityOutline(e).pts.map(q => toWorld(b, q[0], q[1]));
  if (e.closed) P.push(P[0].clone());
  if (f.flip) P.reverse();
  const L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1]));
  const total = L[L.length - 1];
  if (!(total > 1e-9)) fail('Pfad hat keine Länge');
  const n = Math.max(1, Math.round(+f.n || 1));
  const D = +f.dist > 0 ? +f.dist : total;
  // extent: the copies share the distance (closed path: evenly around); spacing: fixed gap
  const step = f.distType === 'spacing' ? D : e.closed && !(+f.dist > 0) ? D / n : D / Math.max(1, n - 1);
  // arcs: exact tangent from the circle (the polygon chords would be off by half a segment angle)
  const circ = e.curve === 'arc' && e.pts.length === 3 ? circle3(...e.pts) : null;
  const C = circ && toWorld(b, circ.cx, circ.cy);
  const at = s => {
    let i = 1;
    while (i < L.length - 1 && L[i] < s) i++;
    const seg = P[i].clone().sub(P[i - 1]), len = L[i] - L[i - 1];
    const t = len > 0 ? Math.min(1, Math.max(0, (s - L[i - 1]) / len)) : 0;
    const p = P[i - 1].clone().addScaledVector(seg, t);
    let d = seg.clone().normalize();
    if (C) {
      const tan = new THREE.Vector3().crossVectors(b.n, p.clone().sub(C)).normalize();
      d = tan.dot(seg) < 0 ? tan.negate() : tan;
    }
    return { p, d };
  };
  const a0 = at(0), out = [];
  for (let k = 1; k < n; k++) {
    const s = k * step;
    if (s > total + 1e-6) break;
    const a = at(s);
    let rot = null;
    if (f.orient === 'path') {
      const dot = Math.max(-1, Math.min(1, a0.d.dot(a.d)));
      const deg = (Math.acos(dot) * 180) / Math.PI;
      if (deg > 1e-6) {
        let axis = new THREE.Vector3().crossVectors(a0.d, a.d);
        if (axis.lengthSq() < 1e-12) axis = new THREE.Vector3().crossVectors(a0.d, Math.abs(a0.d.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0));
        rot = { deg, c: a0.p.toArray(), axis: axis.normalize().toArray() };
      }
    }
    out.push({ tr: a.p.clone().sub(a0.p).toArray(), rot });
  }
  return out;
}
// Geometrische Anordnung: the copies fill the closed outlines of a sketch (grid, staggered or rings). The rows run
// through the original (its middle, seen in the sketch plane); it stays where it is. → shifts of the copies
export function geoPlacements(f, features, src) {
  const sk = features.find(x => x.id === f.region && x.type === 'sketch');
  if (!sk) fail('Skizze mit dem Umriss für die Anordnung wählen');
  const polys = profileItems(sk).map(i => i.poly.map(q => [q[0], q[1]]));
  if (!polys.length) fail('Die Skizze der Anordnung hat keinen geschlossenen Umriss');
  const B = basis(sk), [lo, hi] = src.boundingBox.bounds, a = toLocal(B, new THREE.Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2));
  const pts = fillPoints(polys, { layout: f.layout || 'hex', spacing: Math.max(0.01, +f.s1 || 10), spacing2: +f.s2 || 0, margin: Math.max(0, +f.margin || 0), angle: +f.turn || 0, anchor: a, limit: 400 });
  const A = toWorld(B, a[0], a[1]);
  return pts.filter(p => Math.hypot(p[0] - a[0], p[1] - a[1]) > 1e-6).map(p => toWorld(B, p[0], p[1]).sub(A).toArray());
}
function patternTools(src, f, features = []) {
  const out = [], base = patBase(src);
  const tag = (s, M) => { if (base) try { s.__pat = { g: base.g, m: M.multiply(base.m) }; } catch { /* not taggable */ } return s; };
  if (f.kind === 'path') {
    for (const pl of pathPlacements(f, features)) {
      let s = src.clone();
      const M = new THREE.Matrix4();
      if (pl.rot) { s = s.rotate(pl.rot.deg, pl.rot.c, pl.rot.axis); M.copy(rotAbout(pl.rot.deg, pl.rot.c, pl.rot.axis)); }
      out.push(tag(s.translate(pl.tr), new THREE.Matrix4().makeTranslation(...pl.tr).multiply(M)));
    }
    return out;
  }
  if (f.kind === 'geo') {
    for (const v of geoPlacements(f, features, src)) out.push(tag(src.clone().translate(v), new THREE.Matrix4().makeTranslation(...v)));
    return out;
  }
  if (f.kind === 'circ') {
    const n = Math.max(1, Math.round(+f.n));
    const ang = +f.angle || 360;
    const step = Math.abs(ang) >= 360 ? ang / n : ang / Math.max(1, n - 1);
    const { c, d } = patternAxis(f, features);
    for (let k = 1; k < n; k++) out.push(tag(src.clone().rotate(step * k, c, d), rotAbout(step * k, c, d)));
  } else {
    const dirs = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
    // a direction is a main axis or a construction axis (through two points, a cylinder, two planes)
    const dirOf = (k, def) => { if (dirs[k || def]) return dirs[k || def]; const ca = axisRef(k, features); if (!ca) fail('Konstruktionsachse für die Musterrichtung fehlt'); return V.norm(ca.d); };
    const d1 = dirOf(f.dir1, 'x'), d2 = dirOf(f.dir2, 'y');
    const n1 = Math.max(1, Math.round(+f.n1)), n2 = Math.max(1, Math.round(+f.n2 || 1));
    for (let i = 0; i < n1; i++) for (let j = 0; j < n2; j++) {
      if (!i && !j) continue;
      const v = [0, 1, 2].map(k => d1[k] * f.s1 * i + d2[k] * (f.s2 || 0) * j);
      out.push(tag(src.clone().translate(v), new THREE.Matrix4().makeTranslation(...v)));
    }
  }
  return out;
}
// Pattern copies are the same shape moved: they are meshed once per group, the others get the mesh moved
// (shape.__pat = { g: the group, m: the place relative to the group's first shape }). Any later operation makes
// a new shape without the mark.
function patBase(src) {
  try { return src.__pat || (src.__pat = { g: { meshes: {} }, m: new THREE.Matrix4() }); } catch { return null; }
}
const rotAbout = (deg, c = [0, 0, 0], axis = [0, 0, 1]) => {
  const C = new THREE.Vector3(...c);
  return new THREE.Matrix4().makeTranslation(C.x, C.y, C.z)
    .multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(...axis).normalize(), deg * Math.PI / 180))
    .multiply(new THREE.Matrix4().makeTranslation(-C.x, -C.y, -C.z));
};

// ---------- steps that run in the full kernel ----------
// The body goes there and back as STEP text. Results are kept by the content of the body and the arguments, so
// a step is computed once per state of the body. Until the full kernel is loaded the step reports that (the
// app recomputes when it is there).
function stepTextOf(shape) {
  const oc = R.getOC(), w = new oc.STEPControl_Writer(), pr = new oc.Message_ProgressRange();
  try {
    oc.Interface_Static.SetIVal('write.step.schema', 5);
    w.Transfer(shape.wrapped, oc.STEPControl_StepModelType.STEPControl_AsIs, true, pr);
    if (w.Write('fk.step') !== oc.IFSelect_ReturnStatus.IFSelect_RetDone) throw new Error('Körper konnte nicht übergeben werden');
    const text = oc.FS.readFile('/fk.step', { encoding: 'utf8' });
    oc.FS.unlink('/fk.step');
    return text;
  } finally { w.delete(); pr.delete(); }
}
const fullCache = new Map();
const textHash = t => { let h1 = 5381, h2 = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h1 = (h1 * 33) ^ c; h2 = (h2 * 33) ^ c; } return ((h1 >>> 0) * 4096 + (h2 >>> 0)).toString(36); };
function viaFullKernel(shape, args, fn) {
  if (!shape?.wrapped) fail('Dieser Schritt braucht einen Körper des Standardkerns');
  const text = stepTextOf(shape), data = text.slice(Math.max(0, text.indexOf('DATA;'))); // the header carries a time stamp
  const key = textHash(data + JSON.stringify(args));
  let out = fullCache.get(key);
  if (!out) {
    if (!fullKernelReady()) { requestFullKernel(); fail(WAIT_FULL); }
    try { out = fn(text).step; } catch (err) { fail(err.message || String(err)); }
    fullCache.set(key, out);
    while (fullCache.size > 40) fullCache.delete(fullCache.keys().next().value);
  }
  const solids = solidsFromStepText(out, 'fk' + key);
  if (!solids.length) fail('Das Ergebnis des Geometriekerns ist unlesbar');
  return solids[0];
}

const EXTRA_HELPERS = {
  get fuseAll() { return fuseAll; }, get ribTool() { return ribTool; }, get regionDrawings() { return regionDrawings; }, get rPlane() { return rPlane; },
  get extrudeTool() { return extrudeTool; }, get applyOp() { return applyOp; }, get hasSolid() { return hasSolid; }, get prism() { return prism; },
  get sewSheets() { return sewSheets; }, get curveWires() { return curveWires; }, get pickedEdges() { return pickedEdges; },
  get bodiesWithPoints() { return bodiesWithPoints; }, get profileItems() { return profileItems; }, get cellShapes() { return cellShapes; }, get planeRef() { return planeRef; }, get offsetPlane() { return offsetPlane; },
};
// ---- picked faces and edges after a change ("Referenzen nachführen") ----
// Faces and edges are picked as points on them (faces: a point on the face, edges: the edge's midpoint). When a
// dimension changes, a point may no longer lie on its face. Whenever a pick is found, what it hit is remembered
// (kind of surface or curve, direction, where); when it is lost later, the face or edge of the same kind and
// direction nearest to the old point takes its place – but only when that one is clearly the nearest.
const REF_FACES = ['fillet', 'chamfer', 'shell', 'draft', 'thread', 'offsetface', 'delface', 'movefaces', 'replaceface', 'splitface'];
const REF_EDGES = ['fillet', 'chamfer'];
const refSigs = new Map();
const rememberRef = (key, sig) => { if (refSigs.size > 20000) refSigs.clear(); refSigs.set(key, sig); };
const v3 = q => [q.x, q.y, q.z];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// smallest distance of two shapes (faces, edges, corners) and the two nearest points: { d, p, q } or null
export function shapeDistance(s1, s2) {
  const oc = R.getOC(), d = new oc.BRepExtrema_DistShapeShape();
  try {
    d.LoadS1(s1.wrapped); d.LoadS2(s2.wrapped); d.Perform();
    if (!d.IsDone() || d.NbSolution() < 1) return null;
    const p = d.PointOnShape1(1), q = d.PointOnShape2(1), out = { d: d.Value(), p: [p.X(), p.Y(), p.Z()], q: [q.X(), q.Y(), q.Z()] };
    p.delete(); q.delete();
    return out;
  } catch { return null; } finally { d.delete(); }
}
// distance from a point to a shape and the nearest point on it
function closestOn(shape, p) {
  const oc = R.getOC(), d = new oc.BRepExtrema_DistShapeShape(), vx = R.makeVertex(p);
  try {
    d.LoadS1(vx.wrapped); d.LoadS2(shape.wrapped); d.Perform();
    if (!d.IsDone() || d.NbSolution() < 1) return null;
    const q = d.PointOnShape2(1), out = { d: d.Value(), q: [q.X(), q.Y(), q.Z()] };
    q.delete();
    return out;
  } catch { return null; } finally { d.delete(); }
}
const facesAt = (shape, p) => new R.FaceFinder().containsPoint(p).find(shape);
// a point inside the face near q (q itself may lie on its border, where it would also pick the neighbour)
function insidePoint(shape, face, q) {
  if (facesAt(shape, q).length === 1) return q;
  try {
    const { uMin, uMax, vMin, vMax } = face.UVBounds, [U, V] = face.uvCoordinates(q);
    const un = (U - uMin) / (uMax - uMin || 1), vn = (V - vMin) / (vMax - vMin || 1);
    for (const st of [0.002, 0.01, 0.03, 0.08]) for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, c = v3(face.pointOnSurface(Math.min(1, Math.max(0, un + st * Math.cos(a))), Math.min(1, Math.max(0, vn + st * Math.sin(a)))));
      const at = facesAt(shape, c);
      if (at.length === 1 && at[0].isSame(face)) return c.map(x => +x.toFixed(6));
    }
  } catch { /* no inner point */ }
  return null;
}
// a curved face is compared by its normal in the middle of the face (a moved face meets the old point elsewhere)
const midNormal = face => unit(v3(face.normalAt(face.pointOnSurface(0.5, 0.5))));
function faceSig(face, p) {
  try { return { t: face.geomType, n: face.geomType === 'PLANE' ? unit(v3(face.normalAt(p))) : midNormal(face), p: p.slice() }; } catch { return null; }
}
function edgeSig(e) {
  try { return { t: e.geomType, dir: unit(v3(e.tangentAt(0.5))), p: v3(e.pointAt(0.5)) }; } catch { return null; }
}
// of the candidates [{ d, … }] the nearest, when it is clearly nearer than the next one
function clearBest(c) {
  c.sort((a, b) => a.d - b.d);
  return c.length && (c.length === 1 || c[0].d < 0.6 * c[1].d) ? c[0] : null;
}
function refindFace(bodies, sig) {
  const c = [];
  for (const b of bodies) for (const face of b.shape.faces) {
    if (face.geomType !== sig.t) continue;
    const hit = closestOn(face, sig.p);
    if (!hit) continue;
    let n;
    try { n = sig.t === 'PLANE' ? unit(v3(face.normalAt(hit.q))) : midNormal(face); } catch { continue; }
    if (dot3(n, sig.n) < 0.94) continue;
    c.push({ d: hit.d, b, face, q: hit.q });
  }
  const best = clearBest(c);
  return best ? insidePoint(best.b.shape, best.face, best.q) : null;
}
function refindEdge(bodies, sig) {
  const c = [];
  for (const b of bodies) for (const e of b.shape.edges) {
    if (e.geomType !== sig.t) continue;
    let es;
    try { es = edgeSig(e); } catch { continue; }
    if (!es || (sig.t === 'LINE' && Math.abs(dot3(es.dir, sig.dir)) < 0.94)) continue;
    c.push({ d: Math.hypot(es.p[0] - sig.p[0], es.p[1] - sig.p[1], es.p[2] - sig.p[2]), q: es.p });
  }
  const best = clearBest(c);
  return best ? best.q.map(x => +x.toFixed(6)) : null;
}
const inBox = (b, p) => { const bb = b.shape.boundingBox.bounds; return [0, 1, 2].every(k => p[k] >= bb[0][k] - 1e-3 && p[k] <= bb[1][k] + 1e-3); };
// the feature with its picks brought up to date; lost: how many picks found nothing
export function healRefs(f, bodies) {
  let faces = f.faces, edges = f.edges, lost = 0;
  const live = bodies.filter(b => b.shape && b.shape.faces);
  if (REF_FACES.includes(f.type) && Array.isArray(f.faces) && f.faces.length) {
    faces = f.faces.map(p => {
      if (!Array.isArray(p) || p.length < 3) return p;
      const key = `${f.id}|f|${p.join(',')}`;
      for (const b of live) {
        if (!inBox(b, p)) continue;
        const at = facesAt(b.shape, p);
        if (at.length) { const sg = faceSig(at[0], p); if (sg) rememberRef(key, sg); return p; }
      }
      const sig = refSigs.get(key), q = sig && refindFace(live, sig);
      if (q) return q;
      lost++;
      return p;
    });
  }
  if (REF_EDGES.includes(f.type) && !f.all && Array.isArray(f.edges) && f.edges.length) {
    const lists = new Map(), edgesOf = b => { let l = lists.get(b); if (!l) lists.set(b, (l = b.shape.edges)); return l; };
    edges = f.edges.map(p => {
      if (!Array.isArray(p) || p.length < 3) return p;
      const key = `${f.id}|e|${p.join(',')}`;
      const near = live.filter(b => inBox(b, p));
      // the edge whose middle the point is at (the middles are kept per shape: a lettering has thousands of edges)
      for (const b of near) {
        const mids = edgeMids(b.shape), i = mids.findIndex(m => Math.hypot(m[0] - p[0], m[1] - p[1], m[2] - p[2]) < 1);
        if (i < 0) continue;
        const sg = edgeSig(edgesOf(b)[i]);
        if (sg) rememberRef(key, sg);
        return p;
      }
      // a point anywhere on the edge (e.g. on a circle) stands for the edge – only edges whose box the point is in
      // are measured (the measuring is a projection in the kernel)
      for (const b of near) {
        const es = edgesOf(b), mids = edgeMids(b.shape, es);
        for (let i = 0; i < es.length; i++) {
          try { const q = es[i].boundingBox.bounds; if (![0, 1, 2].every(k => p[k] >= q[0][k] - 0.1 && p[k] <= q[1][k] + 0.1)) continue; } catch { /* no box: measured */ }
          const h = closestOn(es[i], p);
          if (h && h.d < 0.05) return mids[i].map(x => +x.toFixed(6));
        }
      }
      const sig = refSigs.get(key), q = sig && refindEdge(live, sig);
      if (q) return q;
      lost++;
      return p;
    });
  }
  return { f: faces !== f.faces || edges !== f.edges ? { ...f, faces, edges } : f, lost };
}

function runFeature(f0, ctx) {
  const { bodies, sketches, tools } = ctx;
  // picks that a change moved off their face or edge are brought up to date; what stays lost is noted
  const healed = REF_FACES.includes(f0.type) || REF_EDGES.includes(f0.type) ? healRefs(f0, bodies) : { f: f0, lost: 0 };
  const f = healed.f;
  // the profiles are picked by clicking areas of the sketch: none picked yet → nothing to make (no error)
  if (f.type !== 'hole' && f.sketch && f.profiles === 'pick' && !(Array.isArray(f.regions) && f.regions.length)) {
    if (ctx.notes) ctx.notes[f.id] = 'Noch kein Profil gewählt – Bereiche der Skizze anklicken.';
    return;
  }
  if (healed.lost > 0 && ctx.notes) ctx.notes[f.id] = healed.lost === 1 ? 'Eine der gewählten Kanten oder Flächen wurde nicht mehr gefunden – neu wählen.' : `${healed.lost} der gewählten Kanten oder Flächen wurden nicht mehr gefunden – neu wählen.`;
  if (EXTRA_TYPES[f.type]) return runExtra(f, ctx, EXTRA_HELPERS);
  if (f.type === 'import') {
    // STEP data (IGES is converted to STEP on import); every solid becomes a body
    const solids = stepSolids(f.blob);
    // a state of the whole model (timeline of another program): it takes the place of the bodies so far
    if (f.replace && solids.length) bodies.length = 0;
    solids.forEach((s0, k) => {
      let s = s0;
      const sc = +f.scale || 1;
      if (sc !== 1) s = s.scale(sc, [0, 0, 0]);
      if (f.yUp) s = s.rotate(90, [0, 0, 0], [1, 0, 0]);
      if (+f.rz) s = s.rotate(+f.rz, [0, 0, 0], [0, 0, 1]);
      s = s.translate([+f.dx || 0, +f.dy || 0, +f.dz || 0]);
      applyOp(bodies, s, f.op || 'new', k ? `${f.id}#${k}` : f.id, f.target);
    });
    return;
  }
  if (SURFACE_TYPES.includes(f.type)) {
    const sk = sketches[f.sketch];
    if (!['offsetsurf', 'surfloft', 'fill'].includes(f.type) && !sk) fail('Skizze fehlt');
    const tool = f.type === 'surfextrude' ? surfExtrudeTool(sk, f) : f.type === 'surfrevolve' ? surfRevolveTool(sk, f, ctx.features) : f.type === 'patch' ? patchTool(sk, f)
      : f.type === 'surfloft' ? surfLoftTool(f, sketches) : f.type === 'fill' ? fillTool(f, bodies) : offsetSurfTool(f, bodies);
    tools[f.id] = { tool: tool.clone(), op: 'new' };
    bodies.push({ id: f.id, name: '', shape: tool });
    return;
  }
  if (f.type === 'stitch') {
    stitchBodies(f, bodies);
    return;
  }
  if (f.type === 'surftrim') {
    trimSurface(f, bodies, ctx);
    return;
  }
  if (f.type === 'surfextend') {
    extendSurface(f, bodies);
    return;
  }
  if (SOLID_SOURCES.includes(f.type)) {
    let tool;
    let faceInfo = null;
    if (f.type === 'extrude' && f.source === 'faces') {
      faceInfo = faceExtrudeTool(f, bodies);
      tool = faceInfo.tool;
      ctx.faceExtrude[f.id] = faceInfo.info; // where the faces were (for the manipulator)
    } else if (f.type === 'thicken') {
      tool = thickenTool(f, bodies);
    } else if (f.type === 'emboss') {
      const sk = sketches[f.sketch];
      if (!sk) fail('Skizze fehlt');
      tool = embossTool(sk, f, bodies);
    } else if (f.type === 'extrude' || f.type === 'revolve' || f.type === 'hole') {
      const sk = sketches[f.sketch];
      if (!sk) fail('Skizze fehlt');
      // the profiles are picked by clicking areas of the sketch: none picked yet → nothing to make (no error)
      if (f.type !== 'hole' && f.profiles === 'pick' && !(Array.isArray(f.regions) && f.regions.length)) {
        if (ctx.notes) ctx.notes[f.id] = 'Noch kein Profil gewählt – Bereiche der Skizze anklicken.';
        return;
      }
      tool = f.type === 'extrude' ? extrudeTool(sk, f) : f.type === 'revolve' ? revolveTool(sk, f, ctx.features) : holeTool(sk, f);
      // tapped holes carry their thread (drawn as a cosmetic thread, named in drawings): it starts below a
      // counterbore / countersink and runs as deep as given, or down the whole hole
      if (f.type === 'hole' && ctx.notes) {
        const total = holeCentres(sk, f).length, { out, partial } = holesOutside(sk, f, bodies);
        const msg = [];
        if (out) msg.push(total === 1 ? 'Die Bohrung liegt außerhalb des Körpers – sie nimmt kein Material weg.' : out === total ? `Alle ${total} Bohrungen liegen außerhalb des Körpers – sie nehmen kein Material weg.` : out === 1 ? `1 von ${total} Bohrungen liegt außerhalb des Körpers.` : `${out} von ${total} Bohrungen liegen außerhalb des Körpers.`);
        if (partial) msg.push(total === 1 ? 'Die Bohrung ragt seitlich über den Körper hinaus.' : partial === 1 ? `1 von ${total} Bohrungen ragt seitlich über den Körper hinaus.` : `${partial} von ${total} Bohrungen ragen seitlich über den Körper hinaus.`);
        if (msg.length) ctx.notes[f.id] = msg.join(String.fromCharCode(10)); // one sentence per line: each is translated by itself
      }
      const tap = f.type === 'hole' && tappedHole(f);
      if (tap) {
        const bs = basis(sk), n = bs.n.toArray(), d = n.map(v => -v);
        const skip = f.kind === 'cbore' ? +f.cbDepth || 0 : f.kind === 'csink' ? Math.max(0, ((+f.csDia || 0) - tap.core) / 2 / Math.tan((((+f.csAngle || 90) / 2) * Math.PI) / 180)) : 0;
        for (const [hx, hy] of holeCentres(sk, f)) {
          const c = { cx: hx, cy: hy }, o = toWorld(bs, c.cx, c.cy).toArray(), start = o.map((v, i) => v + d[i] * skip);
          // how far the material goes below the start (through holes): the far side of the bodies' boxes
          let far = 0;
          for (const bd of bodies) { try { const [lo, hi] = bd.shape.boundingBox.bounds; for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) far = Math.max(far, (x - start[0]) * d[0] + (y - start[1]) * d[1] + (z - start[2]) * d[2]); } catch { /* no box */ } }
          const full = f.through ? far : Math.max(0, (+f.depth || 0) - skip);
          const L = +f.threadDepth > 0 ? Math.min(+f.threadDepth, full || +f.threadDepth) : full;
          if (L > 1e-6) ctx.threads.push({ id: f.id, name: `${tap.name}×${tap.P}`, c: start, d, r: tap.core / 2, L, P: tap.P, outside: false });
        }
      }
    } else if (f.type === 'loft') tool = loftTool(f, sketches);
    else if (f.type === 'freeform') tool = freeformTool(f);
    else if (f.type === 'sheet') {
      const sk = sketches[f.sketch];
      if (!sk) fail('Skizze fehlt');
      const { poly, holes, z0, f: rf } = sheetBase(sk, f, id => sketches[id]);
      tool = sheetSolid(R, poly, z0, rf, holes);
    }
    else if (f.type === 'sweep') tool = sweepTool(f, sketches);
    else if (f.type === 'pipe') tool = pipeTool(f, sketches);
    else if (f.type === 'coil') tool = coilTool(f);
    else if (f.type === 'rib') tool = ribTool(f, sketches);
    else tool = primitiveTool(f);
    let op = f.type === 'hole' ? 'cut' : f.type === 'emboss' ? (f.mode === 'deboss' ? 'cut' : 'join') : f.op, target = f.target;
    // faces pulled outwards add material to their body, pushed inwards they cut ("Automatisch")
    if (faceInfo) {
      if (!op || op === 'auto') op = +f.distance < 0 && f.extent !== 'sym' ? 'cut' : 'join';
      if (!target) target = faceInfo.body;
    }
    // thicken joins / cuts the body whose faces were picked (does the same)
    if (f.type === 'thicken' && !target) target = bodiesWithPoints(bodies, f.faces || [])[0]?.b.id;
    tools[f.id] = { tool: tool.clone(), op, target };
    // a cut that misses every body changes nothing: say so instead of leaving a step without effect
    const before = op === 'cut' && f.type !== 'hole' && ctx.notes && bodies.length ? bodiesVolume(bodies) : 0;
    // a join that does not touch its body leaves a loose piece in it
    const lumps = op === 'join' && ctx.notes && bodies.length ? bodiesLumps(bodies) : NaN;
    applyOp(bodies, tool, op, f.id, target, f.cutOnly || null);
    if (before > 0 && sameVolume(before, bodiesVolume(bodies))) ctx.notes[f.id] = 'Der Schnitt trifft keinen Körper – es wird kein Material entfernt.';
    if (bodiesLumps(bodies) > lumps) ctx.notes[f.id] = 'Die Form berührt den Körper nicht – im selben Körper entsteht ein loses Stück.';
    return;
  }
  if (f.type === 'delface') {
    // the chosen faces go, the neighbours grow together over the gap (holes, pockets, fillets, chamfers)
    if (!(f.faces || []).length) fail('Flächen wählen, die verschwinden sollen');
    // (f.body: only this body – two bodies can lie in the same place, as a mesh and the body made from it)
    const hit = bodiesWithPoints(f.body ? bodies.filter(b => b.id === f.body) : bodies, f.faces).sort((p, q) => q.own.length - p.own.length)[0];
    if (!hit) fail('Gewählte Flächen nicht mehr gefunden – neu auswählen');
    hit.b.shape = viaFullKernel(hit.b.shape, ['delface', hit.own], text => fullRemoveFaces(text, hit.own));
    return;
  }
  if (f.type === 'movefaces') {
    // direct edit: the chosen faces of a hole, pocket or boss move (or are copied) by a vector – also on imported
    // bodies without a history. The faces are removed (the neighbours close the gap → B0); what B0 has and the body
    // has not is a cavity, what the body has and B0 has not is a boss. That piece moves and is cut / added again.
    const dv = [+f.dx || 0, +f.dy || 0, +f.dz || 0];
    if (!(f.faces || []).length) fail('Flächen wählen, die verschoben werden (bei einer Bohrung die Wand, bei einer Tasche Wände und Boden)');
    if (!(Math.hypot(...dv) > 1e-9)) fail('Die Verschiebung ist 0');
    const hit = bodiesWithPoints(bodies, f.faces).sort((p, q) => q.own.length - p.own.length)[0];
    if (!hit) fail('Gewählte Flächen nicht mehr gefunden – neu auswählen');
    const B = hit.b.shape, B0 = viaFullKernel(B, ['delface', hit.own], text => fullRemoveFaces(text, hit.own));
    const vB = R.measureVolume(B), tiny = 1e-6 * Math.max(1, Math.abs(vB));
    const piece = (a, b) => { try { const r = a.clone().cut(b.clone()); return r && !r.isNull && R.measureVolume(r) > tiny ? r : null; } catch { return null; } };
    const cav = piece(B0, B), boss = piece(B, B0);
    if (!cav && !boss) fail('Die gewählten Flächen begrenzen kein Merkmal, das sich verschieben lässt');
    const moved = (cav ? R.measureVolume(cav) : 0) + (boss ? R.measureVolume(boss) : 0);
    let res = f.copy ? B.clone() : B0;
    if (cav) res = res.cut(cav.translate(dv));
    if (boss) res = res.fuse(boss.translate(dv));
    if (!res || res.isNull || !(R.measureVolume(res) > tiny)) fail('Von dem Körper bliebe nichts übrig');
    hit.b.shape = res;
    if (moved > 0.5 * Math.abs(vB)) ctx.notes[f.id] = 'Das verschobene Stück ist sehr groß – waren alle Flächen eines Merkmals gewählt?';
    return;
  }
  if (f.type === 'offsetface') {
    // a face moves along its normal: a flat face shifts, a hole or a pin changes its diameter.
    // Positive = outwards (more material): a hole gets narrower, a pin thicker.
    const d = +f.distance || 0;
    if (!d) fail('Abstand ist 0');
    if (!(f.faces || []).length) fail('Flächen wählen, die versetzt werden sollen');
    const oc = R.getOC();
    let done = 0;
    ctx.faceExtrude[f.id] = [];
    for (const p of f.faces) {
      const hit = bodies.find(b => { const bb = b.shape.boundingBox?.bounds; return bb && [0, 1, 2].every(k => p[k] >= bb[0][k] - 1e-3 && p[k] <= bb[1][k] + 1e-3) && new R.FaceFinder().containsPoint(p).find(b.shape).length; });
      if (!hit) continue;
      const fc = new R.FaceFinder().containsPoint(p).find(hit.shape)[0];
      const nv = fc.normalAt(p), n = V.norm([nv.x, nv.y, nv.z]);
      (ctx.faceExtrude[f.id] ||= []).push({ p: [...p], n }); // where the face was (for the arrow in the view)
      if (fc.geomType === 'PLANE') {
        if (d > 0) hit.shape = hit.shape.fuse(R.basicFaceExtrusion(fc.clone(), new R.Vector(V.mul(n, d))));
        else {
          const oP = V.add(p, V.mul(n, d)), [lo, hi] = hit.shape.boundingBox.bounds, S = 4 * Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) + 10;
          const xd = V.norm(Math.abs(n[2]) < 0.9 ? V.cross(n, [0, 0, 1]) : V.cross(n, [1, 0, 0]));
          const res = hit.shape.cut(R.drawRectangle(2 * S, 2 * S).sketchOnPlane(new R.Plane(oP, xd, n)).extrude(2 * S));
          if (!res || res.isNull || !(R.measureVolume(res) > 1e-9)) fail('Von dem Körper bliebe nichts übrig – Abstand prüfen');
          hit.shape = res;
        }
      } else if (fc.geomType === 'CYLINDRE') {
        const cy = new oc.BRepAdaptor_Surface(fc.wrapped, true).Cylinder(), ax = cy.Axis(), L = ax.Location(), Dd = ax.Direction();
        const loc = [L.X(), L.Y(), L.Z()], dir = V.norm([Dd.X(), Dd.Y(), Dd.Z()]), r = cy.Radius();
        const radial = V.sub(V.sub(p, loc), V.mul(dir, V.dot(V.sub(p, loc), dir))), outside = V.dot(n, radial) > 0;
        const [lo, hi] = fc.boundingBox.bounds, ts = [];
        for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) ts.push(V.dot(V.sub([x, y, z], loc), dir));
        const t0 = Math.min(...ts), t1 = Math.max(...ts), rn = outside ? r + d : r - d;
        if (!(rn > 0.01)) fail('Der Durchmesser würde null oder negativ – Abstand verkleinern');
        const cyl = rad => R.makeCylinder(rad, t1 - t0, V.add(loc, V.mul(dir, t0)), dir);
        if (outside) hit.shape = d > 0 ? hit.shape.fuse(cyl(rn)) : hit.shape.cut(cyl(r).cut(cyl(rn)));
        else hit.shape = d < 0 ? hit.shape.cut(cyl(rn)) : hit.shape.fuse(cyl(r).cut(cyl(rn)));
      } else fail('Nur ebene Flächen und Zylinderflächen (Bohrungen, Zapfen) lassen sich versetzen');
      done++;
    }
    if (!done) fail('Gewählte Flächen nicht mehr gefunden – neu auswählen');
    return;
  }
  if (f.type === 'align') {
    // the body of the first face moves so that this face lies on the second one (facing it, or the same way round)
    if (f.mode === 'edge') {
      // two edges: straight ones are laid onto each other, round ones (holes, pins) made concentric
      const [ea, eb] = f.edges || [];
      if (!ea || !eb) fail('Zwei Kanten wählen: erst die am Körper, der bewegt wird, dann die Zielkante');
      const edgeOn = ref => {
        for (const b of bodies) {
          if (!b.shape?.wrapped) continue;
          for (const e of b.shape.edges) {
            const c = e.pointAt(0.5);
            if (Math.hypot(c.x - ref[0], c.y - ref[1], c.z - ref[2]) > 1e-3) continue;
            const A = e.pointAt(0), M = e.pointAt(0.5), Z = e.pointAt(1), a = [A.x, A.y, A.z], mm = [M.x, M.y, M.z], z = [Z.x, Z.y, Z.z];
            if (e.geomType === 'LINE') return { b, p: mm, d: V.norm(V.sub(z, a)) };
            if (e.geomType === 'CIRCLE') {
              // centre and axis from three points of the arc
              const q = e.pointAt(0.25), p3 = [q.x, q.y, q.z], nrm = V.norm(V.cross(V.sub(p3, a), V.sub(mm, a)));
              const u = V.sub(p3, a), w = V.sub(mm, a), uu = V.dot(u, u), ww = V.dot(w, w), uw = V.dot(u, w), den = 2 * (uu * ww - uw * uw);
              if (Math.abs(den) < 1e-12) return null;
              const s1 = (ww * (uu - uw)) / den, s2 = (uu * (ww - uw)) / den;
              return { b, p: V.add(a, V.add(V.mul(u, s1), V.mul(w, s2))), d: nrm };
            }
            return null;
          }
        }
        return null;
      };
      const A = edgeOn(ea), B = edgeOn(eb);
      if (!A || !B) fail('Gewählte Kanten nicht mehr gefunden oder keine Gerade / kein Kreis – neu auswählen');
      if (A.b === B.b) fail('Die beiden Kanten müssen an verschiedenen Körpern liegen');
      const want = f.flip ? V.mul(B.d, -1) : B.d, dot = Math.max(-1, Math.min(1, V.dot(A.d, want)));
      let shape = A.b.shape;
      if (dot < 1 - 1e-9) shape = shape.rotate((Math.acos(dot) * 180) / Math.PI, A.p, dot > -1 + 1e-9 ? V.norm(V.cross(A.d, want)) : perp(A.d));
      A.b.shape = shape.translate(V.add(V.sub(B.p, A.p), V.mul(want, +f.offset || 0)));
      return;
    }
    const [from, to] = f.faces || [];
    if (!from || !to) fail('Zwei Flächen wählen: erst die am Körper, der bewegt wird, dann die Zielfläche');
    const faceOn = p => { for (const b of bodies) { const bb = b.shape.boundingBox?.bounds; if (!bb || ![0, 1, 2].every(k => p[k] >= bb[0][k] - 1e-3 && p[k] <= bb[1][k] + 1e-3)) continue; const fs = new R.FaceFinder().containsPoint(p).find(b.shape); if (fs.length) { const nv = fs[0].normalAt(p); return { b, n: V.norm([nv.x, nv.y, nv.z]) }; } } return null; };
    const A = faceOn(from), B = faceOn(to);
    if (!A || !B) fail('Gewählte Flächen nicht mehr gefunden – neu auswählen');
    if (A.b === B.b) fail('Die beiden Flächen müssen an verschiedenen Körpern liegen');
    const want = f.flip ? B.n : V.mul(B.n, -1), dot = Math.max(-1, Math.min(1, V.dot(A.n, want)));
    let shape = A.b.shape;
    if (dot < 1 - 1e-9) {
      const axis = dot > -1 + 1e-9 ? V.norm(V.cross(A.n, want)) : perp(A.n);
      shape = shape.rotate((Math.acos(dot) * 180) / Math.PI, from, axis);
    }
    A.b.shape = shape.translate(V.add(V.sub(to, from), V.mul(B.n, +f.offset || 0)));
    return;
  }
  if (f.type === 'replaceface') {
    // a flat face moves onto another plane: the body is extended up to it or cut back to it, the side walls follow
    if (!(f.faces || []).length) fail('Die Fläche wählen, die ersetzt werden soll');
    const pl = planeRef(f.planeRef || 'XY', ctx.features);
    if (!pl) fail('Zielebene fehlt');
    const off = +f.offset || 0, nP0 = V.norm(pl.n), oP = pl.o.map((c, i) => c + nP0[i] * off);
    let done = 0;
    for (const p of f.faces) {
      const hit = bodies.find(b => { const bb = b.shape.boundingBox?.bounds; return bb && [0, 1, 2].every(k => p[k] >= bb[0][k] - 1e-3 && p[k] <= bb[1][k] + 1e-3) && new R.FaceFinder().containsPoint(p).find(b.shape).length; });
      if (!hit) continue;
      const fc = new R.FaceFinder().containsPoint(p).find(hit.shape)[0];
      if (fc.geomType !== 'PLANE') fail('Nur ebene Flächen lassen sich ersetzen');
      const nv = fc.normalAt(p), n = V.norm([nv.x, nv.y, nv.z]);
      let nP = nP0, along = V.dot(n, nP);
      if (Math.abs(along) < 0.05) fail('Die Zielebene steht senkrecht zur Fläche – so lässt sie sich nicht ersetzen');
      if (along < 0) { nP = V.mul(nP, -1); along = -along; }
      // how far the face has to travel along its normal to reach the plane, at its farthest corner
      let far = -Infinity;
      for (const ed of fc.edges) for (const t of [0, 0.25, 0.5, 0.75, 1]) { const q = ed.pointAt(t); far = Math.max(far, V.dot(V.sub(oP, [q.x, q.y, q.z]), nP) / along); }
      let shape = hit.shape;
      if (far > 1e-6) shape = shape.fuse(R.basicFaceExtrusion(fc.clone(), new R.Vector(V.mul(n, far + 1))));
      // everything beyond the plane goes
      const [lo, hi] = shape.boundingBox.bounds, S = 4 * Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) + 10;
      const xd = V.norm(Math.abs(nP[2]) < 0.9 ? V.cross(nP, [0, 0, 1]) : V.cross(nP, [1, 0, 0]));
      const block = R.drawRectangle(2 * S, 2 * S).sketchOnPlane(new R.Plane(oP, xd, nP)).extrude(2 * S);
      const res = shape.cut(block);
      if (!res || res.isNull || !(R.measureVolume(res) > 1e-9)) fail('Von dem Körper bliebe nichts übrig – Zielebene oder Versatz prüfen');
      hit.shape = res;
      done++;
    }
    if (!done) fail('Gewählte Fläche nicht mehr gefunden – neu auswählen');
    return;
  }
  if (f.type === 'fillet' || f.type === 'chamfer') {
    const v = f.type === 'fillet' ? +f.radius : +f.distance;
    if (!(v > 0)) fail('Größe fehlt');
    // "Veränderlicher Radius": the radius runs from one value at the start of each edge to another at its end
    const v2 = f.type === 'fillet' && f.variable ? +f.radius2 : 0;
    // picked faces stand for every edge around them: [{ e, face, mid }] of one body
    const faceHits = shape => {
      const out = [];
      if (!(f.faces || []).length) return out;
      const bb = shape.boundingBox.bounds;
      for (const p of f.faces) {
        if (![0, 1, 2].every(k => p[k] >= bb[0][k] - 1e-3 && p[k] <= bb[1][k] + 1e-3)) continue;
        for (const fc of new R.FaceFinder().containsPoint(p).find(shape)) for (const e of fc.edges) {
          if (out.some(q => q.e.isSame(e))) continue;
          const c = e.pointAt(0.5);
          out.push({ e, face: fc, mid: [c.x, c.y, c.z] });
        }
      }
      return out;
    };
    const refsOf = (shape, hits = faceHits(shape)) => [...(f.edges || []), ...hits.map(q => q.mid)];
    if (f.type === 'fillet' && f.variable) {
      if (!(v2 > 0)) fail('Endradius fehlt');
      if (f.all) fail('Veränderlicher Radius: einzelne Kanten wählen statt „Alle Kanten“');
      // further radius points along the edge: [[position 0…1, radius] …] – computed in the full kernel
      const mid = (f.law || []).map(q => [+q[0], +q[1]]).filter(q => q[0] > 0 && q[0] < 1 && q[1] > 0).sort((p, q) => p[0] - q[0]);
      if (f.chain) {
        // one radius course over the whole chain of edges: every edge gets the piece that falls on it
        const course = [[0, f.flip ? v2 : v], ...(f.flip ? mid.map(([u, r]) => [1 - u, r]).reverse() : mid), [1, f.flip ? v : v2]];
        const rAt = u => { for (let k = 1; k < course.length; k++) if (u <= course[k][0] + 1e-12) { const [u0, r0] = course[k - 1], [u1, r1] = course[k]; return r0 + ((r1 - r0) * (u - u0)) / Math.max(1e-12, u1 - u0); } return course[course.length - 1][1]; };
        let nc = 0;
        for (const b of bodies) {
          const m = edgeMatcher(b.shape, refsOf(b.shape));
          if (!m.count) continue;
          const es = b.shape.edges.filter(e => m.fn(e)).map(e => { const a = e.pointAt(0), z = e.pointAt(1), c = e.pointAt(0.5); return { a: [a.x, a.y, a.z], b: [z.x, z.y, z.z], p: [c.x, c.y, c.z], len: e.length }; });
          const near3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.01;
          // order the edges end to end, starting at an end that no other edge shares
          const left = es.slice(), chain = [];
          const freeEnd = e => [e.a, e.b].find(p => !es.some(o => o !== e && (near3(o.a, p) || near3(o.b, p))));
          let cur = left.find(freeEnd) || left[0], at = freeEnd(cur) || cur.a;
          while (cur) {
            left.splice(left.indexOf(cur), 1);
            const fwd = near3(cur.a, at);
            chain.push({ e: cur, fwd });
            at = fwd ? cur.b : cur.a;
            cur = left.find(o => near3(o.a, at) || near3(o.b, at));
          }
          if (left.length) fail('Durchlaufender Radius: Die gewählten Kanten müssen eine zusammenhängende Kette bilden');
          const total = chain.reduce((t, c) => t + c.e.len, 0);
          let run = 0;
          const laws = chain.map(({ e, fwd }) => {
            const u0 = run / total, u1 = (run + e.len) / total;
            run += e.len;
            // radius points of the course that fall on this edge, as positions from its end a to its end b
            const inner = course.filter(([u]) => u > u0 + 1e-9 && u < u1 - 1e-9).map(([u, r]) => { const t = (u - u0) / (u1 - u0); return [fwd ? t : 1 - t, r]; }).sort((p, q) => p[0] - q[0]);
            return { p: e.p, a: e.a, b: e.b, ra: rAt(fwd ? u0 : u1), rb: rAt(fwd ? u1 : u0), inner };
          });
          nc += laws.length;
          b.shape = viaFullKernel(b.shape, ['filletchain', laws], text => fullFilletLaw(text, laws, []));
        }
        if (!nc) fail('Keine Kanten gewählt (oder nicht mehr gefunden)');
        return;
      }
      if (mid.length) {
        const law = [[0, v], ...mid, [1, v2]].map(([u, r]) => [f.flip ? 1 - u : u, r]).sort((p, q) => p[0] - q[0]);
        let nl = 0;
        for (const b of bodies) {
          const seen = new Set();
          const refs = refsOf(b.shape).filter(r => { if (!edgeMatcher(b.shape, [r]).count) return false; const key = r.map(x => (+x).toFixed(3)).join(','); if (seen.has(key)) return false; seen.add(key); return true; });
          if (!refs.length) continue;
          nl += refs.length;
          b.shape = viaFullKernel(b.shape, ['filletlaw', refs, law], text => fullFilletLaw(text, refs, law));
        }
        if (!nl) fail('Keine Kanten gewählt (oder nicht mehr gefunden)');
        return;
      }
      let nv = 0;
      for (const b of bodies) {
        const m = edgeMatcher(b.shape, refsOf(b.shape));
        if (!m.count) continue;
        nv += m.count;
        const rr = f.flip ? [v2, v] : [v, v2];
        try { b.shape = b.shape.fillet(e => (m.fn(e) ? rr : null)); } catch { fail('Verrundung mit veränderlichem Radius nicht möglich – Radien verkleinern oder die Kante einzeln wählen'); }
      }
      if (!nv) fail('Keine Kanten gewählt (oder nicht mehr gefunden)');
      return;
    }
    // chamfer with two distances or distance and angle: measured on one of the two faces at the edge – the one
    // facing more upwards (Z), or the other one with "Seiten tauschen"
    const kind = f.type === 'chamfer' ? f.chamferKind || 'equal' : 'equal';
    if (kind !== 'equal') {
      const d2 = +f.distance2, ang = +f.angle;
      if (kind === 'two' && !(d2 > 0)) fail('Zweiter Abstand fehlt');
      if (kind === 'angle' && !(ang > 0 && ang < 90)) fail('Winkel zwischen 0° und 90° angeben');
      if (f.all) fail('Fase mit zwei Abständen oder Winkel: einzelne Kanten wählen statt „Alle Kanten“');
      let nk = 0;
      for (const b of bodies) {
        const hits = faceHits(b.shape);
        const m = edgeMatcher(b.shape, refsOf(b.shape, hits));
        if (!m.count) continue;
        nk += m.count;
        const shape = b.shape;
        const cfg = e => {
          const c = e.pointAt(0.5), faces = new R.FaceFinder().containsPoint([c.x, c.y, c.z]).find(shape);
          if (faces.length < 2) return v;
          // an edge of a picked face: the first distance is measured on that face
          const own = hits.find(q => q.e.isSame(e));
          const onPicked = own && faces.find(x => x.isSame(own.face));
          if (onPicked) {
            const other = faces.find(x => !x.isSame(own.face)) || onPicked, refFace = f.flip ? other : onPicked;
            const selectedFace = ff => ff.when(({ element }) => element.isSame(refFace));
            return kind === 'two' ? { distances: [v, d2], selectedFace } : { distance: v, angle: ang, selectedFace };
          }
          const up = fc => { try { const q = fc.pointOnSurface(0.5, 0.5), nv = fc.normalAt(q); return nv.z / (Math.hypot(nv.x, nv.y, nv.z) || 1); } catch { return 0; } };
          const sorted = faces.slice(0, 2).sort((p, q) => up(q) - up(p)), ref = f.flip ? sorted[1] : sorted[0];
          const selectedFace = ff => ff.when(({ element }) => element.isSame(ref));
          return kind === 'two' ? { distances: [v, d2], selectedFace } : { distance: v, angle: ang, selectedFace };
        };
        try { b.shape = shape.chamfer(e => (m.fn(e) ? cfg(e) : null)); } catch { fail('Fase mit diesen Maßen nicht möglich – Abstände verkleinern'); }
      }
      if (!nk) fail('Keine Kanten oder Flächen gewählt (oder nicht mehr gefunden)');
      return;
    }
    let n = 0;
    for (const b of bodies) {
      if (f.all) { b.shape = f.type === 'fillet' ? b.shape.fillet(v) : b.shape.chamfer(v); n++; continue; }
      const m = edgeMatcher(b.shape, f.edges || []);
      // picked faces: every edge around them counts as chosen
      const faceEdges = [];
      for (const p of f.faces || []) {
        const bb = b.shape.boundingBox.bounds;
        if (![0, 1, 2].every(k => p[k] >= bb[0][k] - 1e-3 && p[k] <= bb[1][k] + 1e-3)) continue;
        for (const fc of new R.FaceFinder().containsPoint(p).find(b.shape)) faceEdges.push(...fc.edges);
      }
      if (!m.count && !faceEdges.length) continue;
      const chosen = e => m.fn(e) || faceEdges.some(q => q.isSame(e));
      n += m.count + faceEdges.length;
      b.shape = f.type === 'fillet' ? b.shape.fillet(e => (chosen(e) ? v : null)) : b.shape.chamfer(e => (chosen(e) ? v : null));
    }
    if (!n) fail('Keine Kanten oder Flächen gewählt (oder nicht mehr gefunden)');
    return;
  }
  if (f.type === 'shell') {
    if (!(f.thickness > 0)) fail('Wandstärke fehlt');
    const hits = bodiesWithPoints(bodies, f.faces || []);
    if (!hits.length) fail('Mindestens eine offene Fläche wählen');
    // where the opening was and which way is out (for the arrow in the view)
    try { const p = hits[0].own[0], fc = new R.FaceFinder().containsPoint(p).find(hits[0].b.shape)[0], nv = fc?.normalAt(p); if (nv) ctx.faceExtrude[f.id] = [{ p: [...p], n: V.norm([nv.x, nv.y, nv.z]) }]; } catch { /* no arrow */ }
    for (const { b, own } of hits) b.shape = b.shape.shell(+f.thickness, faceFilter(own));
    return;
  }
  if (f.type === 'draft') {
    if (!+f.angle) fail('Winkel fehlt');
    const hits = bodiesWithPoints(bodies, f.faces || []);
    if (!hits.length || healed.lost >= (f.faces || []).length) fail('Flächen wählen, die geneigt werden sollen (oder nicht mehr gefunden)');
    const neutral = new R.Plane([0, 0, +f.z || 0], [1, 0, 0], [0, 0, 1]);
    for (const { b, own } of hits) b.shape = b.shape.draft(+f.angle, faceFilter(own), neutral);
    return;
  }
  if (f.type === 'split') {
    const b = bodies.find(x => x.id === f.body) || bodies[bodies.length - 1];
    if (!b) fail('Kein Körper');
    // with a cutting body: what lies inside it becomes a body of its own
    if (f.by === 'body') {
      if (!f.tool) return; // still being chosen
      const t = bodies.find(x => x.id === f.tool);
      if (!t || t === b) fail('Schneidkörper wählen – einen anderen Körper als den zu teilenden');
      const vol = s => { try { return s && hasSolid(s) ? Math.abs(R.measureVolume(s)) : 0; } catch { return 0; } };
      const v0 = vol(b.shape), inside = b.shape.clone().intersect(t.shape.clone()), rest = b.shape.clone().cut(t.shape.clone()), vi = vol(inside), vr = vol(rest);
      if (!(vi > 1e-6 * v0)) fail('Der Schneidkörper trifft den Körper nicht');
      if (!(vr > 1e-6 * v0)) fail('Der Schneidkörper umschließt den ganzen Körper – es bleibt nichts zu teilen');
      b.shape = rest;
      bodies.splice(bodies.indexOf(b) + 1, 0, { id: f.id, name: '', shape: inside });
      if (f.keepTool === false) bodies.splice(bodies.indexOf(t), 1);
      return;
    }
    const pos = b.shape.clone().cutPlane(f.plane || 'XY', +f.offset || 0, 'positive');
    const neg = b.shape.clone().cutPlane(f.plane || 'XY', +f.offset || 0, 'negative');
    if (!pos || !neg) fail('Die Ebene schneidet den Körper nicht');
    b.shape = pos;
    bodies.splice(bodies.indexOf(b) + 1, 0, { id: f.id, name: '', shape: neg });
    return;
  }
  if ((f.type === 'pattern' || f.type === 'mirror') && f.source === 'body') {
    const b = bodies.find(x => x.id === f.body);
    if (!b) fail('Körper wählen');
    const off = +f.offset || 0;
    const copies = f.type === 'pattern'
      ? patternTools(b.shape, f, ctx.features)
      : [b.shape.clone().mirror(f.plane || 'YZ', { XY: [0, 0, off], XZ: [0, off, 0], YZ: [off, 0, 0] }[f.plane || 'YZ'])];
    copies.forEach((c, i) => { if (f.joinBodies) b.shape = b.shape.fuse(c); else bodies.push({ id: `${f.id}_${i}`, name: '', shape: c }); });
    return;
  }
  if (f.type === 'pattern' || f.type === 'mirror') {
    const src = tools[f.target];
    if (!src) fail('Ziel-Feature fehlt oder erzeugt keinen Körper');
    const copies = f.type === 'pattern'
      ? patternTools(src.tool, f, ctx.features)
      : [src.tool.clone().mirror(f.plane || 'YZ', { XY: [0, 0, +f.offset || 0], XZ: [0, +f.offset || 0, 0], YZ: [+f.offset || 0, 0, 0] }[f.plane || 'YZ'])];
    // copies without effect: a cut that meets no body, a join that does not touch its body
    const watch = ctx.notes && bodies.length && copies.length <= 60 && (src.op === 'cut' || src.op === 'join');
    let idle = 0;
    copies.forEach((t, i) => {
      const v0 = watch && src.op === 'cut' ? bodiesVolume(bodies) : 0, l0 = watch && src.op === 'join' ? bodiesLumps(bodies) : NaN;
      applyOp(bodies, t, src.op, `${f.id}_${i}`, src.target);
      if (v0 > 0 && sameVolume(v0, bodiesVolume(bodies))) idle++;
      else if (bodiesLumps(bodies) > l0) idle++;
    });
    if (idle) {
      const n = copies.length, mirror = f.type === 'mirror';
      ctx.notes[f.id] = src.op === 'cut'
        ? (mirror ? 'Die Spiegelung trifft keinen Körper – es wird kein Material entfernt.' : idle === n ? 'Keine der Kopien trifft einen Körper – es wird kein Material entfernt.' : idle === 1 ? `1 von ${n} Kopien trifft keinen Körper.` : `${idle} von ${n} Kopien treffen keinen Körper.`)
        : (mirror ? 'Die gespiegelte Form berührt den Körper nicht – es entsteht ein loses Stück.' : idle === 1 ? `1 von ${n} Kopien berührt den Körper nicht – es entsteht ein loses Stück.` : `${idle} von ${n} Kopien berühren den Körper nicht – es entstehen lose Stücke.`);
    }
    return;
  }
  if (f.type === 'thread') { applyThread(f, ctx); return; }
  if (f.type === 'scale') {
    const b = bodies.find(x => x.id === f.body) || bodies[bodies.length - 1];
    if (!b) fail('Kein Körper');
    const k = +f.factor;
    if (!(k > 0)) fail('Faktor muss größer 0 sein');
    let c = [+f.cx || 0, +f.cy || 0, +f.cz || 0];
    if (f.center === 'body') { const [lo, hi] = b.shape.boundingBox.bounds; c = lo.map((v, i) => (v + hi[i]) / 2); }
    const s = (f.copy ? b.shape.clone() : b.shape).scale(k, c);
    if (f.copy) bodies.push({ id: f.id, name: `Körper${bodies.length + 1}`, shape: s });
    else b.shape = s;
    return;
  }
  if (f.type === 'move') {
    const b = bodies.find(x => x.id === f.body) || bodies[bodies.length - 1];
    if (!b) fail('Kein Körper');
    let s = (f.copy ? b.shape.clone() : b.shape).translate(+f.dx || 0, +f.dy || 0, +f.dz || 0);
    if (+f.rz) s = s.rotate(+f.rz, [+f.cx || 0, +f.cy || 0, 0], [0, 0, 1]);
    if (f.copy) bodies.push({ id: f.id, name: `Körper${bodies.length + 1}`, shape: s });
    else b.shape = s;
    return;
  }
  if (f.type === 'combine') {
    const t = bodies.find(x => x.id === f.body), tl = bodies.find(x => x.id === f.tool);
    if (!t || !tl || t === tl) fail('Zielkörper und Werkzeugkörper wählen');
    t.shape = f.op === 'cut' ? t.shape.cut(tl.shape.clone()) : f.op === 'intersect' ? t.shape.intersect(tl.shape.clone()) : t.shape.fuse(tl.shape.clone());
    if (!f.keep) bodies.splice(bodies.indexOf(tl), 1);
  }
}

// how finely curved faces are divided into triangles in the view: [chord tolerance mm, angle rad]
export const VIEW_TESS = { coarse: [0.08, 0.4], normal: [0.02, 0.2], fine: [0.006, 0.1], ultra: [0.002, 0.05] };
let viewTess = 'normal';
export function setViewTessellation(level) { viewTess = VIEW_TESS[level] ? level : 'normal'; }
export const viewTessellation = () => viewTess;
function viewMesh(shape, K) {
  const t = shape?.__pat, lv = viewTess + ':' + K.id;
  if (!t) return K.mesh(shape, ...VIEW_TESS[viewTess]);
  const c = t.g.meshes[lv];
  if (!c) { const m = K.mesh(shape, ...VIEW_TESS[viewTess]); t.g.meshes[lv] = { m, inv: t.m.clone().invert() }; return m; }
  const M = t.m.clone().multiply(c.inv), e = M.elements, N = new THREE.Matrix3().getNormalMatrix(M).elements;
  const move = (a, n) => {
    const o = new Float32Array(a.length);
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i], y = a[i + 1], z = a[i + 2];
      if (n) { o[i] = N[0] * x + N[3] * y + N[6] * z; o[i + 1] = N[1] * x + N[4] * y + N[7] * z; o[i + 2] = N[2] * x + N[5] * y + N[8] * z; }
      else { o[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; o[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; o[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
    }
    return o;
  };
  meshCopies++;
  return { ...c.m, vertices: move(c.m.vertices), normals: move(c.m.normals, true), lines: move(c.m.lines) };
}
let meshCopies = 0;
export const meshCopyCount = () => meshCopies;
// tess: [linear, angular] tolerance of its own (an export that wants finer curves than the view shows)
export function meshBody(shape, K = activeKernel(), tess = null) {
  const m = tess ? K.mesh(shape, ...tess) : viewMesh(shape, K);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.vertices, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(m.normals, 3));
  g.setIndex(Array.isArray(m.triangles) ? m.triangles : new THREE.BufferAttribute(m.triangles, 1));
  const faceOf = new Int32Array(m.triangles.length / 3);
  m.faceGroups.forEach((fg, i) => faceOf.fill(i, fg.start / 3, (fg.start + fg.count) / 3));
  const segPts = [], segEdge = [];
  // The line where a round face closes on itself (the seam of a cylinder, a cone, a fillet running all the way
  // round) is no edge of the part and is not drawn. It is known by this: along it only one face has points, and
  // that face has them twice (once for each side of the seam).
  const seam = new Set();
  {
    const V = m.vertices, T = m.triangles, vface = new Int32Array(V.length / 3).fill(-1);
    m.faceGroups.forEach((fg, i) => { for (let t = fg.start; t < fg.start + fg.count; t++) vface[T[t]] = i; });
    const hash = (x, y, z) => (Math.round(x * 1000) * 73856093) ^ (Math.round(y * 1000) * 19349663) ^ (Math.round(z * 1000) * 83492791);
    // only the places asked for are collected: the ends and the middle of every edge
    const want = new Map(), samples = m.edgeGroups.map(eg => (eg.count < 2 ? [] : eg.count === 2 ? [eg.start, eg.start + 1] : [eg.start, eg.start + (eg.count >> 1), eg.start + eg.count - 1]));
    for (const sm of samples) for (const q of sm) want.set(hash(m.lines[q * 3], m.lines[q * 3 + 1], m.lines[q * 3 + 2]), null);
    for (let v = 0; v < vface.length; v++) { const h = hash(V[v * 3], V[v * 3 + 1], V[v * 3 + 2]); if (want.has(h)) { const l = want.get(h); if (l) l.push(v); else want.set(h, [v]); } }
    const facesAt = q => {
      const x = m.lines[q * 3], y = m.lines[q * 3 + 1], z = m.lines[q * 3 + 2], cnt = new Map();
      for (const v of want.get(hash(x, y, z)) || []) if (vface[v] >= 0 && Math.abs(V[v * 3] - x) + Math.abs(V[v * 3 + 1] - y) + Math.abs(V[v * 3 + 2] - z) < 3e-3) cnt.set(vface[v], (cnt.get(vface[v]) || 0) + 1);
      return cnt;
    };
    samples.forEach((sm, gi) => {
      if (!sm.length) return;
      const at = sm.map(facesAt);
      // faces that have points at every one of the places; in the middle of an edge no other face comes near
      const common = [...at[0].keys()].filter(fc => at.every(c => c.has(fc)));
      if (common.length === 1 && at.every(c => c.get(common[0]) >= 2) && (sm.length < 3 || at[1].size === 1)) seam.add(gi);
    });
  }
  m.edgeGroups.forEach((eg, gi) => {
    if (seam.has(gi)) return;
    for (let k = eg.start; k + 1 < eg.start + eg.count; k++) {
      for (const q of [k, k + 1]) segPts.push(m.lines[q * 3], m.lines[q * 3 + 1], m.lines[q * 3 + 2]);
      segEdge.push(gi);
    }
  });
  const eg = new THREE.BufferGeometry();
  eg.setAttribute('position', new THREE.Float32BufferAttribute(segPts, 3));
  return { geometry: g, edges: eg, faceOf, segEdge };
}

// upTo: number of features to replay (rollback); null = all.
// ---------- timeline cache (only the edited feature and what follows is recomputed) ----------
// After every feature a snapshot of the bodies, feature tools, threads and results is kept, keyed by the
// timeline up to that feature (and the kernel). Snapshots hold copies; restoring copies them again, because
// many kernel operations consume their input shapes.
const SNAP_MAX = 400;
const snapCache = new Map(); // key → snapshot (Map keeps insertion order: oldest first)
// (msRun / msSnap / msMesh: where the time of recomputing went – the steps, their snapshots, the triangles)
let cacheStats = { hits: 0, skipped: 0, ran: 0, msRun: 0, msSnap: 0, msMesh: 0, slow: [] };
export const timelineCacheStats = () => ({ ...cacheStats, entries: snapCache.size });
// the full kernel has loaded: only the snapshots taken while a step waited for it are stale (that step and
// everything after it); the steps before it are kept
export const WAIT_FULL = 'Der große Geometriekern wird geladen – dieser Schritt rechnet gleich von selbst nach';
export function dropWaitingSnaps() {
  for (const [k, s] of [...snapCache]) if (Object.values(s.errors || {}).includes(WAIT_FULL)) { snapCache.delete(k); dropSnap(s); }
}
// an imported file has arrived: the steps that failed for want of it (and everything after them) are stale
export function dropMissingFileSnaps() {
  for (const [k, s] of [...snapCache]) if (Object.values(s.errors || {}).some(e => String(e).startsWith('Importdatei fehlt'))) { snapCache.delete(k); dropSnap(s); }
}
export function clearTimelineCache() {
  for (const s of snapCache.values()) dropSnap(s);
  snapCache.clear();
}
const cloneMarked = sh => { const c = sh.clone(); if (sh.__pat) c.__pat = sh.__pat; return c; };
const copyShape = sh => { try { return cloneMarked(sh); } catch { return null; } };
const dropShape = sh => { try { sh?.delete?.(); } catch { /* already gone */ } };
function dropSnap(s) {
  for (const b of s.bodies) dropShape(b.shape);
  for (const t of Object.values(s.tools)) dropShape(t.tool);
}
// ---------- projected sketch geometry that follows the bodies ----------
// A link says what is projected: { kind: 'edge', ref (edge midpoint), gt (curve type) }, { kind: 'face', ref (face
// centre), gt, n (normal) }, { kind: 'body' | 'cut', body (id) }. projectGeometry finds it again on the bodies as
// they are now (the nearest edge / face of the same kind) and returns its picture on the sketch plane B plus the
// link with the new reference. A face link may carry `at` (a clicked point) to name the face exactly.
export function projectGeometry(link, bodies, B) {
  const v = new THREE.Vector3(), r4 = x => +x.toFixed(4), r5 = x => +x.toFixed(5);
  const L = p => { v.set(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2]).sub(B.o); return [v.dot(B.x), v.dot(B.y), v.dot(B.n)]; };
  const dist = (p, r) => Math.hypot(p.x - r[0], p.y - r[1], p.z - r[2]);
  const occ = bodies.filter(b => b.shape?.wrapped);
  const sample = ed => { const N = ed.geomType === 'LINE' ? 1 : 64; return Array.from({ length: N + 1 }, (_, i) => L(ed.pointAt(i / N))); };
  if (link.kind === 'edge') {
    let best = null, bd = Infinity, same = null, sd = Infinity;
    for (const b of occ) for (const ed of b.shape.edges) {
      const m = ed.pointAt(0.5), d = dist(m, link.ref);
      if (d < bd) { bd = d; best = { ed, m, b }; }
      if (ed.geomType === link.gt && d < sd) { sd = d; same = { ed, m, b }; }
    }
    const hit = same || best;
    if (!hit) return null;
    // unsure: no edge of the same kind, or the edge has moved and another one of the same kind lies about as near
    const moved = dist(hit.m, link.ref);
    let unsure = !!link.gt && !same;
    if (!unsure && moved > 0.01) {
      for (const b of occ) for (const ed of b.shape.edges) {
        if (ed.geomType !== hit.ed.geomType) continue;
        const q = ed.pointAt(0.5);
        if (Math.hypot(q.x - hit.m.x, q.y - hit.m.y, q.z - hit.m.z) < 1e-9) continue; // the chosen edge itself
        if (dist(q, link.ref) < moved * 1.5 + 0.2) { unsure = true; break; }
      }
    }
    const ent = curveEntity(sample(hit.ed));
    return { ents: ent ? [ent] : [], link: { kind: 'edge', ref: [hit.m.x, hit.m.y, hit.m.z].map(r5), gt: hit.ed.geomType, body: hit.b.id, ...(unsure ? { warn: true } : {}) } };
  }
  if (link.kind === 'face') {
    const centre = fc => { try { const c = fc.center; if (c) return c; } catch { /* below */ } return fc.pointOnSurface(0.5, 0.5); };
    const normal = (fc, c) => { const nv = fc.normalAt(c), l = Math.hypot(nv.x, nv.y, nv.z) || 1; return [nv.x / l, nv.y / l, nv.z / l]; };
    let hit = null, second = Infinity, first = Infinity;
    if (link.at) {
      for (const b of [...occ].sort((p, q) => (q.id === link.body) - (p.id === link.body))) {
        const fs = new R.FaceFinder().containsPoint(link.at).find(b.shape);
        if (fs.length) { hit = { fc: fs[0], b }; break; }
      }
    } else {
      let bd = Infinity;
      for (const b of occ) for (const fc of b.shape.faces) {
        if (link.gt && fc.geomType !== link.gt) continue;
        const c = centre(fc);
        if (link.n) { const n = normal(fc, c); if (n[0] * link.n[0] + n[1] * link.n[1] + n[2] * link.n[2] < 0.7) continue; }
        const d = dist(c, link.ref);
        if (d < bd) { second = bd; bd = d; first = d; hit = { fc, b }; } else if (d < second) second = d;
      }
    }
    if (!hit) return null;
    const ents = [];
    for (const w of hit.fc.wires) {
      const loop = chainLoop(w.edges.map(sample));
      const e = loop && curveEntity(loop, !w.edges.every(ed => ed.geomType === 'LINE'));
      if (e && e.closed !== false) ents.push(e);
    }
    const c = centre(hit.fc);
    const unsureF = !link.at && first > 0.01 && second < first * 1.5 + 0.2;
    return { ents, link: { kind: 'face', ref: [c.x, c.y, c.z].map(r5), gt: hit.fc.geomType, n: normal(hit.fc, c).map(r5), body: hit.b.id, ...(unsureF ? { warn: true } : {}) } };
  }
  const b = bodies.find(x => x.id === link.body) || bodies[0];
  if (!b) return null;
  let nTri, tri, loc;
  if (b.geometry?.index) {
    const idx = b.geometry.index.array, pos = b.geometry.attributes.position.array;
    nTri = idx.length / 3; tri = (t, k) => idx[t * 3 + k]; loc = i => L([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
  } else {
    const m = kernelOf(b.shape).mesh(b.shape);
    nTri = m.triangles.length / 3; tri = (t, k) => m.triangles[t * 3 + k]; loc = i => L([m.vertices[i * 3], m.vertices[i * 3 + 1], m.vertices[i * 3 + 2]]);
  }
  const polys = link.kind === 'body' ? silhouette(nTri, tri, loc) : planeCut(nTri, tri, loc);
  return { ents: polys.map(p => ({ type: 'poly', closed: p.closed, pts: p.pts.map(q => q.map(r4)) })), link: { kind: link.kind, body: b.id } };
}
// Bring the linked elements of a sketch up to date with the bodies (while the timeline is recomputed).
export function updateProjections(sk, bodies) {
  const groups = new Map();
  for (const e of sk.entities || []) if (e.proj?.g) (groups.get(e.proj.g) || groups.set(e.proj.g, []).get(e.proj.g)).push(e);
  if (!groups.size) return false;
  const B = basis(sk);
  for (const [g, olds] of groups) {
    let res = null;
    try { res = projectGeometry(olds[0].proj, bodies, B); } catch { /* keep the old picture */ }
    if (!res || !res.ents.length) continue;
    const at = sk.entities.indexOf(olds[0]), cons = olds[0].cons ? { cons: true } : {};
    // a doubt stays until the user has looked at it (the next pass finds the edge where it is now, without doubt)
    const warn = res.link.warn || olds[0].proj.warn ? { warn: true } : {};
    const fresh = res.ents.map((e, k) => ({ ...e, id: olds[k]?.id || `${g}_${k}`, projected: true, proj: { ...res.link, g, ...warn }, ...cons }));
    sk.entities = sk.entities.filter(e => !olds.includes(e));
    sk.entities.splice(Math.min(at, sk.entities.length), 0, ...fresh);
  }
  return true;
}

// derived values a feature writes back (followed cylinder axes, sketch planes on construction planes)
const PATCH_KEYS = ['pts', 'r', 'plane'];
function takeSnap(ctx, errors, patches) {
  return {
    bodies: ctx.bodies.map(b => ({ id: b.id, name: b.name, shape: copyShape(b.shape) })),
    tools: Object.fromEntries(Object.entries(ctx.tools).map(([k, t]) => [k, { ...t, tool: copyShape(t.tool) }])),
    threads: JSON.parse(JSON.stringify(ctx.threads)),
    faceExtrude: JSON.parse(JSON.stringify(ctx.faceExtrude || {})),
    errors: { ...errors },
    notes: { ...(ctx.notes || {}) },
    patches: JSON.parse(JSON.stringify(patches)),
  };
}
// A feature's key is taken before regeneration changes it (derived values are written into the features).
// Name and visibility do not change the geometry: renaming or hiding recomputes nothing.
export function featureKey(f) {
  if (!Object.prototype.hasOwnProperty.call(f, '__key0')) {
    const k = JSON.stringify(f, function (key, v) { return this === f && (key === 'name' || key === 'hidden') ? undefined : v; });
    Object.defineProperty(f, '__key0', { value: k, enumerable: false });
  }
  return f.__key0;
}

// measured time per timeline prefix (ms), to estimate whether a recomputation will take long
const featTime = new Map(Object.entries({ emboss: 2500, thread: 800, shell: 400, loft: 400, sweep: 400, pipe: 300, coil: 600, fillet: 200, chamfer: 150, draft: 300, import: 400 }).map(([k, v]) => ['type:' + k, v]));
const DEFAULT_MS = 60;

// Same as regenerate, but only estimates the time it would take (cached prefixes cost nothing).
export function estimateRegen(project, upTo = null) {
  const K = activeKernel();
  const list = upTo == null ? project.features : project.features.slice(0, upTo);
  const keys = [];
  let key = K.id;
  for (const f of list) { key += '' + featureKey(f); keys.push(key); }
  let start = 0;
  for (let i = list.length - 1; i >= 0; i--) if (snapCache.has(keys[i])) { start = i + 1; break; }
  let ms = 0;
  for (let i = start; i < list.length; i++) {
    const f = list[i];
    if (f.suppressed || ['sketch', 'plane', 'axis', 'point', 'meshimport', 'meshop', 'canvas', 'decal'].includes(f.type)) continue;
    ms += featTime.get(keys[i]) ?? featTime.get('type:' + f.type) ?? DEFAULT_MS;
  }
  return { ms, start, total: list.length };
}

// Synchronous recomputation (as before).
export function regenerate(project, upTo = null) {
  const g = regenSteps(project, upTo);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// Recomputation feature by feature: pauses between features so the window can draw and react.
// onStep({ i, n, name }) reports progress; cancelled() → true stops (finished features stay cached).
export async function regenerateAsync(project, upTo = null, { onStep, cancelled } = {}) {
  const g = regenSteps(project, upTo);
  let r = g.next();
  while (!r.done) {
    if (cancelled?.()) { g.return(); return null; }
    onStep?.(r.value);
    await paintPause();
    if (cancelled?.()) { g.return(); return null; }
    r = g.next();
  }
  return r.value;
}
// let the browser paint once (requestAnimationFrame does not run in hidden windows: timeout as fallback)
const paintPause = () => new Promise(res => {
  let done = false;
  const go = () => { if (!done) { done = true; setTimeout(res, 0); } };
  try { requestAnimationFrame(go); } catch { /* no window */ }
  setTimeout(go, 40);
});

// Steps that need no kernel: sketches, construction geometry, meshes (handled in main.js)
const kernelFailed = new Set(); // timeline prefixes whose last step another kernel could not build
const NO_KERNEL = new Set(['sketch', 'plane', 'axis', 'point', 'meshimport', 'meshop', 'canvas', 'decal', 'pointcloud', 'curve3d']);

function* regenSteps(project, upTo = null, forced = null) {
  const K = forced || activeKernel();
  const ctx = { bodies: [], sketches: {}, tools: {}, threads: [], faceExtrude: {}, notes: {}, features: project.features };
  let errors = {};
  let patches = {};
  const list = upTo == null ? project.features : project.features.slice(0, upTo);
  // Another kernel builds a design only when it can build every step of it; otherwise OpenCascade builds the
  // whole design (bodies are not handed from kernel to kernel: that would cost accuracy).
  if (K !== occKernel) {
    const no = list.find(f => !f.suppressed && !NO_KERNEL.has(f.type) && K.supports(f) !== true);
    if (no) { const r = yield* regenSteps(project, upTo, occKernel); return { ...r, byOcc: no.name || FEATURE_TYPES[no.type] || no.type }; }
  }
  // keys of every timeline prefix
  const keys = [];
  let key = K.id;
  for (const f of list) { key += '' + featureKey(f); keys.push(key); }
  // (a step this kernel failed at before: not tried again as long as nothing before it changes)
  if (K !== occKernel) {
    const at = keys.findIndex(k => kernelFailed.has(k));
    if (at >= 0) { const r = yield* regenSteps(project, upTo, occKernel); return { ...r, byOcc: list[at].name || FEATURE_TYPES[list[at].type] || list[at].type }; }
  }
  // resume after the last cached prefix
  let start = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    const snap = snapCache.get(keys[i]);
    if (!snap || snap.bodies.some(b => !b.shape) || Object.values(snap.tools).some(t => !t.tool)) continue;
    snapCache.delete(keys[i]); snapCache.set(keys[i], snap); // most recently used
    try {
      ctx.bodies = snap.bodies.map(b => ({ ...b, shape: cloneMarked(b.shape) }));
      ctx.tools = Object.fromEntries(Object.entries(snap.tools).map(([k, t]) => [k, { ...t, tool: t.tool.clone() }]));
    } catch {
      // snapshot no longer usable (e.g. the Rust kernel restarted): recompute everything
      clearTimelineCache();
      ctx.bodies = [];
      ctx.tools = {};
      break;
    }
    ctx.threads = JSON.parse(JSON.stringify(snap.threads));
    ctx.faceExtrude = JSON.parse(JSON.stringify(snap.faceExtrude));
    errors = { ...snap.errors };
    ctx.notes = { ...(snap.notes || {}) };
    patches = JSON.parse(JSON.stringify(snap.patches));
    start = i + 1;
    cacheStats.hits++;
    break;
  }
  cacheStats.skipped += start;
  // features before the resume point: sketches are needed by later features, derived values are re-applied
  for (let i = 0; i < start; i++) {
    const f = list[i];
    if (patches[f.id]) Object.assign(f, patches[f.id]);
    if (f.type === 'sketch' && !f.suppressed) ctx.sketches[f.id] = f;
  }
  for (let i = start; i < list.length; i++) {
    const f = list[i];
    run: {
      if (f.suppressed) break run;
      if (f.type === 'sketch') {
        // a sketch on a construction plane follows it (the plane may depend on a cylinder updated just before)
        if (f.planeRef) { const pl = planeRef(f.planeRef, project.features); if (pl) f.plane = pl; }
        // projected geometry follows the bodies as they are at this point of the timeline
        if (f.entities?.some(e => e.proj)) { try { updateProjections(f, ctx.bodies); } catch { /* keeps the stored picture */ } }
        ctx.sketches[f.id] = f;
        break run;
      }
      if ((f.type === 'axis' && f.kind === 'cyl') || (f.type === 'plane' && f.kind === 'tangent')) { followCylinder(f, ctx.bodies); break run; }
      if (f.type === 'plane' || f.type === 'axis' || f.type === 'point' || f.type === 'meshimport' || f.type === 'meshop' || f.type === 'canvas' || f.type === 'decal' || f.type === 'pointcloud' || f.type === 'curve3d') break run; // construction geometry / meshes (handled in main.js)
      yield { i, n: list.length, name: f.name || FEATURE_TYPES[f.type] || f.type, type: f.type };
      cacheStats.ran++;
      const t0 = performance.now();
      delete ctx.notes[f.id];
      try {
        K.runFeature(f, ctx);
      } catch (err) {
        // another kernel failed at a step it should be able to build: OpenCascade builds this design
        if (K !== occKernel) { kernelFailed.add(keys[i]); if (kernelFailed.size > 2000) kernelFailed.clear(); const r = yield* regenSteps(project, upTo, occKernel); return { ...r, byOcc: f.name || FEATURE_TYPES[f.type] || f.type, byOccWhy: String(err.message || err) }; }
        errors[f.id] = kernelError(f, err);
      }
      const dt = performance.now() - t0;
      featTime.set(keys[i], dt);
      cacheStats.msRun += dt; if (dt > 300) { cacheStats.slow.push([f.name || f.type, Math.round(dt)]); if (cacheStats.slow.length > 40) cacheStats.slow.shift(); }
      featTime.set('type:' + f.type, Math.max(dt, (featTime.get('type:' + f.type) || 0) * 0.5));
    }
    // remember derived values of this feature, then snapshot
    const pv = {};
    for (const k of PATCH_KEYS) if (f[k] !== undefined && (k !== 'plane' || f.planeRef)) pv[k] = f[k];
    if (Object.keys(pv).length && (f.planeRef || f.kind === 'cyl' || f.kind === 'tangent' || f.type === 'emboss')) patches[f.id] = JSON.parse(JSON.stringify(pv));
    if (f.type === 'sketch' && !f.suppressed && f.entities?.some(e => e.proj)) patches[f.id] = { ...(patches[f.id] || {}), entities: JSON.parse(JSON.stringify(f.entities)) };
    if (!snapCache.has(keys[i])) {
      const ts = performance.now();
      snapCache.set(keys[i], takeSnap(ctx, errors, patches));
      cacheStats.msSnap += performance.now() - ts;
      while (snapCache.size > SNAP_MAX) { const [k0, s0] = snapCache.entries().next().value; snapCache.delete(k0); dropSnap(s0); }
    }
  }
  const bodies = [];
  if (ctx.bodies.length) yield { i: list.length, n: list.length, name: 'Darstellung', type: 'mesh' };
  const tm = performance.now();
  for (const [i, b] of ctx.bodies.entries()) {
    try {
      bodies.push({ id: b.id, name: `Körper${i + 1}`, shape: b.shape, surface: !hasSolid(b.shape), ...meshBody(b.shape, kernelOf(b.shape)) });
    } catch (err) {
      errors[b.id] = 'Vernetzung fehlgeschlagen: ' + (err.message || err);
    }
  }
  cacheStats.msMesh += performance.now() - tm;
  return { bodies, errors, notes: ctx.notes, threads: ctx.threads, faceExtrude: ctx.faceExtrude || {}, kernel: K.id, resumedAt: start, featureCount: list.length };
}

// Triangles of a body for 3D printing: the chord tolerance is a share of the body size (standard 0.02 %, fine
// 0.005 %, finest 0.001 %), never coarser than the view. Returns a BufferGeometry, or null when the kernel cannot.
export const EXPORT_QUALITY = { standard: [2e-4, 0.2], fine: [5e-5, 0.1], finest: [1e-5, 0.05] };
export function exportGeometry(body, quality = 'standard') {
  const q = EXPORT_QUALITY[quality];
  if (!q || !body.shape) return null;
  body.geometry.computeBoundingBox();
  const size = body.geometry.boundingBox.getSize(new THREE.Vector3()).length() || 1;
  const tol = Math.max(5e-4, Math.min(0.02, q[0] * size));
  try {
    const m = kernelOf(body.shape).mesh(body.shape, tol, q[1]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(m.vertices, 3));
    g.setIndex(Array.isArray(m.triangles) ? m.triangles : new THREE.BufferAttribute(m.triangles, 1));
    return g;
  } catch { return null; }
}

export function edgeMidpoint(body, edgeIndex) {
  const p = body.shape.edges[edgeIndex].pointAt(0.5);
  return [+p.x.toFixed(5), +p.y.toFixed(5), +p.z.toFixed(5)];
}

export function edgeRefMatches(body, edgeIndex, refs) {
  const p = body.shape.edges[edgeIndex].pointAt(0.5);
  return refs.findIndex(r => near(p, r, 1e-3));
}

// the kernel that built a shape (OpenCascade shapes carry `wrapped`)
// a body with finer triangles and edge points than the view (the shape itself stays)
export const fineBody = (b, tess = [0.002, 0.05]) => ({ ...b, ...meshBody(b.shape, kernelOf(b.shape), tess) });
const kernelOf = shape => (shape && !shape.wrapped && shape.kernel ? getKernel(shape.kernel) : occKernel);

// Pairs of bodies whose boxes come closer than tol (mm): a sweep along X over the boxes sorted by their lower
// end. Bodies whose box cannot be read meet every other one. → [[P, Q], …] in the order of the body list.
export function boxPairs(bodies, tol = 1e-6, pair = null) {
  const box = s => { try { const b = s.boundingBox.bounds; return b && b[0].every(Number.isFinite) && b[1].every(Number.isFinite) ? b : null; } catch { return null; } };
  const items = bodies.map((b, k) => ({ b, k, box: box(b.shape) }));
  const inf = [-Infinity, -Infinity, -Infinity], sup = [Infinity, Infinity, Infinity];
  const lo = it => (it.box ? it.box[0] : inf), hi = it => (it.box ? it.box[1] : sup);
  const order = [...items].sort((p, q) => lo(p)[0] - lo(q)[0] || p.k - q.k);
  const out = [];
  for (let a = 0; a < order.length; a++) {
    const A = order[a];
    for (let c = a + 1; c < order.length; c++) {
      const B = order[c];
      if (lo(B)[0] > hi(A)[0] + tol) break;
      if (lo(B)[1] > hi(A)[1] + tol || lo(A)[1] > hi(B)[1] + tol || lo(B)[2] > hi(A)[2] + tol || lo(A)[2] > hi(B)[2] + tol) continue;
      const [P, Q] = A.k < B.k ? [A, B] : [B, A];
      if (pair && !pair(P.b, Q.b)) continue;
      out.push([P.b, Q.b, P.k, Q.k]);
    }
  }
  return out.sort((p, q) => p[2] - q[2] || p[3] - q[3]).map(([P, Q]) => [P, Q]);
}
// shortest distance between two boxes (0 when they touch or overlap)
export const boxGap = (a, b) => gapOf(boundsOf(a), boundsOf(b));
// hands the thread back for a moment (input, drawing); a message is not slowed down like a timer in a background tab
export const yieldUI = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
// work in slices of about 50 ms; pause() hands the thread back in between
export function slicer(len = 50) {
  let t = performance.now();
  return {
    due: () => performance.now() - t > len,
    async pause() { await yieldUI(); t = performance.now(); },
  };
}
const boxCache = new WeakMap();
const boundsOf = s => {
  if (!s || typeof s !== 'object') return null;
  if (boxCache.has(s)) return boxCache.get(s);
  let b = null;
  try { b = s.boundingBox.bounds; if (!(b && b[0].every(Number.isFinite) && b[1].every(Number.isFinite))) b = null; } catch { b = null; }
  boxCache.set(s, b);
  return b;
};
const boxesMeet = (A, B, tol = 1e-6) => !A || !B || [0, 1, 2].every(k => A[0][k] <= B[1][k] + tol && B[0][k] <= A[1][k] + tol);
const gapOf = (A, B) => {
  if (!A || !B) return 0;
  let d2 = 0;
  for (let k = 0; k < 3; k++) { const g = Math.max(0, B[0][k] - A[1][k], A[0][k] - B[1][k]); d2 += g * g; }
  return Math.sqrt(d2);
};

// A body that meets many others – the side rail of a conveyor with hundreds of bores – makes every boolean with
// it slow (170 ms against 10 ms for simple parts). Such a body is halved along its longest side a few times,
// once; each pair then only meets the pieces next to the other body. A generator: the async check pauses
// between the cuts. → [{ shape, box }] or null (the kernel cannot clip, or a cut failed: the whole body is used)
const SPLIT_FROM = 12;
function* splitBody(shape, partners) {
  const K = kernelOf(shape), b = boundsOf(shape);
  if (!K.clip || !b) return null;
  let pieces = [{ shape, box: b }];
  for (let d = Math.min(6, Math.ceil(Math.log2(partners / 6))); d > 0; d--) {
    const next = [];
    for (const p of pieces) {
      const [lo, hi] = p.box, ax = [0, 1, 2].reduce((m, k) => (hi[k] - lo[k] > hi[m] - lo[m] ? k : m), 0), mid = (lo[ax] + hi[ax]) / 2;
      for (const half of [0, 1]) {
        // the cutting box reaches 1 mm past the piece except at the cut itself
        const blo = lo.map((v, k) => (k === ax && half ? mid : v - 1)), bhi = hi.map((v, k) => (k === ax && !half ? mid : v + 1));
        let piece;
        try { piece = K.clip(p.shape, blo, bhi); } catch { return null; }
        yield;
        const pb = piece && boundsOf(piece);
        if (pb) next.push({ shape: piece, box: pb });
      }
    }
    pieces = next;
  }
  return pieces;
}
// The pieces of the bodies in a pair list. Bodies with many partners (within near mm) are split on first use.
function pieceStore(pairs, near = 1e-6) {
  const n = new Map(), pieces = new Map();
  for (const [P, Q] of pairs) if (gapOf(boundsOf(P.shape), boundsOf(Q.shape)) <= near) for (const B of [P, Q]) n.set(B, (n.get(B) || 0) + 1);
  return {
    *ready(B) {
      if ((n.get(B) || 0) < SPLIT_FROM || pieces.has(B)) return;
      const g = splitBody(B.shape, n.get(B));
      let r;
      while (!(r = g.next()).done) yield;
      pieces.set(B, r.value);
    },
    of: B => pieces.get(B) || [{ shape: B.shape, box: boundsOf(B.shape) }],
  };
}
// overlapping volume of two bodies from their pieces (only pieces whose boxes meet are intersected)
function volumeOf(ps, qs) {
  let v = 0;
  for (const p of ps) for (const q of qs) {
    if (!boxesMeet(p.box, q.box)) continue;
    try { v += kernelOf(p.shape).intersectVolume(p.shape, q.shape); } catch { /* no volume */ }
  }
  return v;
}
// shortest distance of two bodies from their pieces: nearest boxes first, until no box can be nearer (NaN: unknown)
function distanceOf(ps, qs) {
  const cand = [];
  for (const p of ps) for (const q of qs) cand.push([gapOf(p.box, q.box), p, q]);
  cand.sort((x, y) => x[0] - y[0]);
  let best = Infinity;
  for (const [g, p, q] of cand) {
    if (g >= best) break;
    const K = kernelOf(p.shape);
    if (!K.distance) return NaN;
    try { best = Math.min(best, K.distance(p.shape, q.shape)); } catch { /* no distance */ }
  }
  return best === Infinity ? NaN : best;
}
// the work over a pair list as steps: pieces are cut on the way; yields the number of pairs done
function* interferenceSteps(pairs, store) {
  const out = [];
  for (let i = 0; i < pairs.length; i++) {
    const [P, Q] = pairs[i];
    yield* store.ready(P);
    yield* store.ready(Q);
    const v = volumeOf(store.of(P), store.of(Q));
    if (v > 1e-4) out.push({ a: P, b: Q, volume: v });
    yield i + 1;
  }
  return out;
}
function* contactSteps(pairs, store) {
  const out = [];
  for (let i = 0; i < pairs.length; i++) {
    const [P, Q] = pairs[i];
    yield* store.ready(P);
    yield* store.ready(Q);
    const ps = store.of(P), qs = store.of(Q), volume = volumeOf(ps, qs);
    out.push({ a: P, b: Q, volume, gap: volume > 1e-4 ? 0 : distanceOf(ps, qs) });
    yield i + 1;
  }
  return out;
}
const runSync = g => { let r; while (!(r = g.next()).done); return r.value; };
// in slices so the window stays usable: progress(done, total) after each slice; stop() → true ends early (null)
async function runAsync(g, total, { progress = null, stop = null } = {}) {
  const slice = slicer();
  let r, done = 0;
  while (!(r = g.next()).done) {
    if (typeof r.value === 'number') done = r.value;
    if (slice.due()) {
      progress?.(done, total);
      await slice.pause();
      if (stop?.()) return null;
    }
  }
  progress?.(total, total);
  return r.value;
}

// Overlapping volume of every pair of bodies. Only pairs whose boxes overlap are intersected: with hundreds
// of bodies a boolean for every pair would take hours. pair(a, b): optional filter (e.g. moving against fixed).
export function interference(bodies, pair = null) {
  const pairs = boxPairs(bodies, 1e-6, pair);
  return runSync(interferenceSteps(pairs, pieceStore(pairs)));
}
// The same, in slices (see runAsync).
export function interferenceAsync(bodies, { pair = null, progress = null, stop = null } = {}) {
  const pairs = boxPairs(bodies, 1e-6, pair);
  return runAsync(interferenceSteps(pairs, pieceStore(pairs)), pairs.length, { progress, stop });
}
// Contact of the given pairs: [{ a, b, volume (overlap, mm³), gap (shortest distance, mm; NaN: unknown) }].
// near: bodies with many partners within this distance are split first. In slices (see runAsync).
export function contactAsync(pairs, { near = 5, progress = null, stop = null } = {}) {
  return runAsync(contactSteps(pairs, pieceStore(pairs, near)), pairs.length, { progress, stop });
}

export function bodyProps(body) {
  return kernelOf(body.shape).props(body.shape);
}

export function exportSTEP(bodies) {
  if (!bodies.length) return new Blob([''], { type: 'application/step' });
  return kernelOf(bodies[0].shape).exportSTEP(bodies.map(b => ({ shape: b.shape, name: b.name })));
}

// ---------- OpenCascade (über replicad) als Kern der Schnittstelle (kern/index.js) ----------
const occKernel = {
  id: 'occ',
  name: 'OpenCascade',
  info: 'Bewährter B-rep-Kern (C++, über replicad): alle Konstruktionsfunktionen.',
  native: true,
  get ready() { return !!R; },
  async load() { const { loadKernel } = await import('./kernel.js'); await loadKernel(); },
  supports: () => true,
  runFeature,
  mesh(shape, tolerance = 0.02, angularTolerance = 0.2) {
    const m = shape.mesh({ tolerance, angularTolerance });
    const em = shape.meshEdges({ tolerance, angularTolerance });
    return { vertices: m.vertices, normals: m.normals, triangles: m.triangles, faceGroups: m.faceGroups, lines: em.lines, edgeGroups: em.edgeGroups };
  },
  props(shape) {
    const v = R.measureShapeVolumeProperties(shape);
    return { volume: v.volume, com: v.centerOfMass, area: R.measureArea(shape) };
  },
  intersectVolume(a, b) {
    const x = a.clone().intersect(b.clone());
    return x && !x.isNull ? R.measureVolume(x) : 0;
  },
  distance: (a, b) => R.measureDistanceBetween(a, b),
  // the part of a body inside a box (null: nothing left)
  clip(shape, lo, hi) {
    const x = shape.clone().intersect(R.makeBox(lo, hi));
    return x && !x.isNull && R.measureVolume(x) > 1e-9 ? x : null;
  },
  exportSTEP: list => R.exportSTEP(list),
};
registerKernel(occKernel);

// ---------- sketch visuals ----------
const lineMats = {};
const lineMat = (color, onTop) => {
  const k = color + (onTop ? 't' : '');
  return (lineMats[k] ||= new THREE.LineBasicMaterial({ color, depthTest: !onTop, transparent: onTop }));
};
const consMats = {};
const consMat = (color, onTop) => (consMats[color + (onTop ? 't' : '')] ||= new THREE.LineDashedMaterial({ color, dashSize: 2, gapSize: 1.4, depthTest: !onTop, transparent: onTop }));
const fillMat = new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });

export function sketchVisual(sketch, { active = false, selectedId = null, dark = false, constrained = false, fill = true, cons = true, proj = true } = {}) {
  const g = new THREE.Group();
  g.matrixAutoUpdate = false;
  g.matrix.copy(planeMatrix(sketch));
  const z = 0.02;
  for (const e of sketch.entities) {
    // (sketch palette: construction and projected geometry can be hidden while the sketch is open)
    if ((!cons && e.cons) || (!proj && (e.projected || e.proj))) continue;
    for (const o of entityOutlines(e)) {
      if (o.pts.length < 2) continue;
      const pts = o.pts.map(p => new THREE.Vector3(p[0], p[1], z));
      if (o.closed) pts.push(pts[0].clone());
      //: under-defined geometry is blue, fully defined is black/white
      const base = active ? (constrained ? (dark ? 0xe6edf3 : 0x1d2733) : dark ? 0x5aaaf0 : 0x1f6fd1) : o.closed ? (dark ? 0xe0b25a : 0x7a5a1e) : dark ? 0x9aa7b4 : 0x8a96a3;
      const col = e.id === selectedId ? 0x0696d7 : e.cons ? (dark ? 0xff9a3c : 0xe07000) : e.proj?.warn ? 0xe8590c : e.projected && active ? (dark ? 0xc98bea : 0x9b3fc4) : base;
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), e.cons ? consMat(col, active) : lineMat(col, active));
      if (e.cons) line.computeLineDistances();
      line.renderOrder = 5;
      g.add(line);
    }
  }
  if (active && fill) {
    const { regions } = buildRegions(profileItems(sketch));
    if (regions.length) {
      const v2 = p => new THREE.Vector2(p[0], p[1]);
      const shapes = regions.map(r => {
        const s = new THREE.Shape(r.outer.map(v2));
        for (const h of r.holes) s.holes.push(new THREE.Path(h.map(v2)));
        return s;
      });
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shapes), fillMat);
      mesh.renderOrder = 4;
      g.add(mesh);
    }
  }
  return g;
}
