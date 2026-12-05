// The edges of bodies as DXF entities: straight edges as lines, circular edges as true circles and arcs, anything
// else as a fine polyline. Seen along a view they are flat, split where they pass behind the part, and joined to
// closed outlines wherever the pieces meet end to end.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const V3 = THREE.Vector3;
const key = p => Math.round(p.x * 1e4) + ',' + Math.round(p.y * 1e4) + ',' + Math.round(p.z * 1e4);

// the edges of one body as runs of points, one per edge of the part
function edgeChains(b) {
  const P = b.edges.attributes.position.array, G = b.segEdge, out = [];
  let cur = null, last = null;
  for (let s = 0; s * 6 < P.length; s++) {
    const a = new V3(P[s * 6], P[s * 6 + 1], P[s * 6 + 2]), c = new V3(P[s * 6 + 3], P[s * 6 + 4], P[s * 6 + 5]);
    if (a.distanceToSquared(c) < 1e-12) continue;
    const g = G ? G[s] : 0;
    if (!cur || g !== last || cur.pts.at(-1).distanceToSquared(a) > 1e-10) { cur = { pts: [a] }; out.push(cur); }
    cur.pts.push(c);
    last = g;
  }
  return out;
}

// loose segments (outlines of round faces) joined where exactly two of them meet
function chainSegments(segs) {
  const at = new Map();
  segs.forEach((s, i) => { for (const p of s) { const k = key(p); if (!at.has(k)) at.set(k, []); at.get(k).push(i); } });
  const used = new Uint8Array(segs.length), out = [];
  const walk = (i, from) => {
    const pts = [from, segs[i][0] === from ? segs[i][1] : segs[i][0]];
    used[i] = 1;
    for (;;) {
      const l = at.get(key(pts.at(-1)));
      if (l.length !== 2) break;
      const n = l[0] === i ? l[1] : l[0];
      if (used[n]) break;
      used[n] = 1; i = n;
      pts.push(key(segs[n][0]) === key(pts.at(-1)) ? segs[n][1] : segs[n][0]);
    }
    return { pts };
  };
  segs.forEach((s, i) => { if (used[i]) return; for (const p of s) if (!used[i] && at.get(key(p)).length !== 2) out.push(walk(i, p)); });
  segs.forEach((s, i) => { if (!used[i]) out.push(walk(i, s[0])); });
  return out;
}

// outlines of round faces seen along d: triangle edges between a triangle facing the viewer and one facing away
function silhouettes(b, d) {
  const g = b.geometry, idx = g.index.array, P = g.attributes.position.array, nT = idx.length / 3, out = [];
  const pt = v => new V3(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
  const sign = new Int8Array(nT), nrm = [], e1 = new V3(), e2 = new V3();
  for (let t = 0; t < nT; t++) {
    const p0 = pt(idx[t * 3]);
    e1.copy(pt(idx[t * 3 + 1])).sub(p0); e2.copy(pt(idx[t * 3 + 2])).sub(p0);
    const n = new V3().crossVectors(e1, e2);
    nrm.push(n);
    sign[t] = n.dot(d) < -1e-9 * n.length() ? -1 : 1;
  }
  // flat faces have no outline of their own
  const ref = new Map(), curved = new Set();
  for (let t = 0; t < nT; t++) {
    const f = b.faceOf ? b.faceOf[t] : 0, n = nrm[t].clone().normalize();
    if (!ref.has(f)) ref.set(f, n); else if (Math.abs(ref.get(f).dot(n)) < 0.9999) curved.add(f);
  }
  const pid = new Int32Array(P.length / 3), seen = new Map();
  for (let i = 0; i < pid.length; i++) { const k = key(pt(i)); let id = seen.get(k); if (id === undefined) { id = seen.size; seen.set(k, id); } pid[i] = id; }
  const edge = new Map();
  for (let t = 0; t < nT; t++) {
    const f = b.faceOf ? b.faceOf[t] : 0;
    if (!curved.has(f)) continue;
    for (let k = 0; k < 3; k++) {
      const ia = idx[t * 3 + k], ib = idx[t * 3 + (k + 1) % 3], pa = pid[ia], pb = pid[ib];
      if (pa === pb) continue;
      const kk = f + ':' + (pa < pb ? pa + ',' + pb : pb + ',' + pa), other = edge.get(kk);
      if (other === undefined) edge.set(kk, t); else if (sign[other] * sign[t] < 0) out.push([pt(ia), pt(ib)]);
    }
  }
  return chainSegments(out);
}

// Splits a run of points where it passes behind the bodies (seen along d). Answers [{ pts, hidden, whole }].
function splitHidden(chain, occluded, d) {
  const pts = chain.pts, runs = [], side = new V3();
  const test = (p, graze) => { let h = occluded(p); if (h && graze) h = occluded(p.clone().add(graze)) && occluded(p.clone().sub(graze)); return h; };
  const cut = (a, sa, b, graze) => { // the place between a (state sa) and b where the state changes
    let lo = a.clone(), hi = b.clone();
    for (let i = 0; i < 14; i++) { const m = lo.clone().lerp(hi, 0.5); if (test(m, graze) === sa) lo = m; else hi = m; }
    return lo.lerp(hi, 0.5);
  };
  let run = { pts: [pts[0]], hidden: null }, prev = null, prevGraze = null;
  const flip = (at, h) => { run.pts.push(at); runs.push(run); run = { pts: [at.clone()], hidden: h }; };
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1];
    side.subVectors(b, a).cross(d);
    const graze = side.lengthSq() > 1e-12 ? side.clone().normalize().multiplyScalar(0.05) : null;
    const n = Math.max(1, Math.ceil(a.distanceTo(b) / 1));
    for (let k = 0; k < n; k++) {
      const m = a.clone().lerp(b, (k + 0.5) / n), h = test(m, graze);
      if (run.hidden === null) run.hidden = h;
      else if (h !== run.hidden) {
        if (k === 0) { // the change lies around the corner point a: on which side of it?
          const ha = test(a, graze);
          if (ha === run.hidden) flip(cut(a, ha, m, graze), h); else { run.pts.pop(); flip(cut(prev, run.hidden, a, prevGraze), h); run.pts.push(a); }
        } else flip(cut(prev, run.hidden, m, graze), h);
      }
      prev = m; prevGraze = graze;
    }
    run.pts.push(b);
  }
  runs.push(run);
  if (runs.length === 1) run.whole = true;
  return runs;
}

// What kind of curve a run of points is: { line }, { circle: { c, r, n } } or nothing (free curve).
function fit(pts, noArc) {
  const p0 = pts[0];
  let far = pts.at(-1), fd = p0.distanceToSquared(far);
  if (fd < 1e-8) for (const p of pts) { const q = p0.distanceToSquared(p); if (q > fd) { fd = q; far = p; } }
  if (fd < 1e-12) return null;
  const dir = far.clone().sub(p0).normalize(), tmp = new V3();
  // (outlines of round faces follow the triangles: there a hair off the line is still straight)
  const off = noArc ? 4e-4 : 1e-8;
  if (pts.every(p => tmp.copy(p).sub(p0).cross(dir).lengthSq() < off)) return { line: true };
  if (pts.length < 4 || noArc) return null;
  const closed = p0.distanceToSquared(pts.at(-1)) < 1e-8, n1 = pts.length - 1;
  const p1 = pts[Math.round(n1 / (closed ? 3 : 2))], p2 = closed ? pts[Math.round(n1 * 2 / 3)] : pts[n1];
  const a = p1.clone().sub(p0), b = p2.clone().sub(p0), n = new V3().crossVectors(a, b), nn = n.lengthSq();
  if (nn < 1e-14) return null;
  const c = p0.clone().add(new V3().crossVectors(b, n).multiplyScalar(a.lengthSq()).add(new V3().crossVectors(n, a).multiplyScalar(b.lengthSq())).divideScalar(2 * nn));
  const r = c.distanceTo(p0), tol = Math.max(2e-4, r * 2e-5);
  if (r > 1e5) return null;
  n.normalize();
  for (const p of pts) { tmp.copy(p).sub(c); if (Math.abs(tmp.length() - r) > tol || Math.abs(tmp.dot(n)) > tol) return null; }
  // the normal about which the points run counter-clockwise
  const w = new V3().crossVectors(p0.clone().sub(c), pts[1].clone().sub(c));
  if (w.dot(n) < 0) n.negate();
  // the points must really run round the centre, all in one direction: a closed edge once round, an open one by
  // an angle worth calling an arc (points that merely lie close together fit many circles)
  let sweep = 0;
  const u = new V3(), v = new V3();
  for (let i = 0; i + 1 < pts.length; i++) {
    u.copy(pts[i]).sub(c); v.copy(pts[i + 1]).sub(c);
    const st = Math.atan2(tmp.crossVectors(u, v).dot(n), u.dot(v));
    if (st < -1e-6) return null;
    sweep += st;
  }
  if (closed ? Math.abs(sweep - 2 * Math.PI) > 0.01 : sweep < 0.02 || sweep > 2 * Math.PI + 0.01) return null;
  return { circle: { c, r, n } };
}

// the axes DXF uses for a plane with the normal n ("arbitrary axis algorithm")
function ocs(n) {
  const ax = Math.abs(n.x) < 1 / 64 && Math.abs(n.y) < 1 / 64 ? new V3(0, 1, 0).cross(n) : new V3(0, 0, 1).cross(n);
  ax.normalize();
  return { ax, ay: new V3().crossVectors(n, ax) };
}

/**
 * bodies: [{ geometry, edges, segEdge, faceOf }]. opt.view: { dir, u, v } – flat, seen along dir (towards the
 * viewer); without it the edges stay in space. opt.dir: the viewing direction that decides what is hidden (space).
 * opt.hidden: true – hidden parts go to the layer VERDECKT (view) or stay (space); false – they are left out.
 * Answers entities for writeDXFEntities.
 */
export function dxfEntities(bodies, opt = {}) {
  const view = opt.view || null, d = new V3(...(view ? view.dir : opt.dir || [0, 0, 1])).normalize();
  const needHide = !!view || !opt.hidden;
  let occluded = () => false;
  if (needHide) {
    const bvh = bodies.map(b => { const g = b.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); return new MeshBVH(g); });
    const ray = new THREE.Ray();
    occluded = p => {
      ray.origin.copy(p).addScaledVector(d, 0.02); ray.direction.copy(d);
      for (const q of bvh) { const hit = q.raycastFirst(ray, THREE.DoubleSide); if (hit && hit.distance > 0.01) return true; }
      return false;
    };
  }
  const U = view && new V3(...view.u), W = view && new V3(...view.v);
  const flat = p => (view ? new V3(p.dot(U), p.dot(W), 0) : p);
  const prims = [];
  for (const b of bodies) {
    const chains = edgeChains(b);
    if (view) chains.push(...silhouettes(b, d).map(c => ({ ...c, outline: true })));
    for (const ch of chains) {
      const runs = needHide ? splitHidden(ch, occluded, d) : [{ pts: ch.pts, hidden: false, whole: true }];
      const all = ch.pts.map(flat), kind = fit(all, ch.outline);
      for (const run of runs) {
        if (run.hidden && !opt.hidden) continue;
        const layer = run.hidden && view ? 'VERDECKT' : '0', pts = run.pts.map(flat), a = pts[0], e = pts.at(-1);
        if (kind?.line) {
          // a straight edge (also a circle seen edge-on): from end to end of what the run covers
          let lo = a, hi = e;
          if (a.distanceToSquared(e) < 1e-10 || pts.length > 2) {
            const far = all.reduce((m, p) => (p.distanceToSquared(all[0]) > m.distanceToSquared(all[0]) ? p : m), all[0]), dir = far.clone().sub(all[0]).normalize();
            let t0 = Infinity, t1 = -Infinity;
            for (const p of pts) { const t = p.clone().sub(all[0]).dot(dir); if (t < t0) { t0 = t; lo = p; } if (t > t1) { t1 = t; hi = p; } }
          }
          if (lo.distanceToSquared(hi) > 1e-10) prims.push({ t: 'line', a: lo, b: hi, layer });
        } else if (kind?.circle) {
          const { c, r, n } = kind.circle;
          if (run.whole && a.distanceToSquared(e) < 1e-8) { prims.push({ t: 'circle', c, r, n, layer }); continue; }
          if (a.distanceToSquared(e) < 1e-10) continue;
          // counter-clockwise about n from a to e; a normal pointing down is turned up (plain 2D readers)
          const down = n.z < -0.999999, N = down ? new V3(0, 0, 1) : n.z > 0.999999 ? new V3(0, 0, 1) : n;
          prims.push({ t: 'arc', c, r, n: N, a: down ? e : a, b: down ? a : e, layer });
        } else if (pts.length > 1) prims.push({ t: 'poly', pts, closed: run.whole && a.distanceToSquared(e) < 1e-8, a, b: e, layer });
      }
    }
  }
  // the same piece twice (the upper and the lower rim of a wall seen from above): once is enough, visible first
  const seen = new Set(), uniq = [];
  const sig = p => {
    if (p.t === 'circle') return 'c' + key(p.c) + '|' + Math.round(p.r * 1e4) + '|' + key(p.n.clone().multiplyScalar(p.n.z < 0 || (p.n.z === 0 && (p.n.y < 0 || (p.n.y === 0 && p.n.x < 0))) ? -1 : 1));
    const ka = key(p.a), kb = key(p.b), mid = p.t === 'poly' ? key(p.pts[p.pts.length >> 1]) : p.t === 'arc' ? key(p.c) + '|' + Math.round(p.r * 1e4) : '';
    return p.t[0] + (ka < kb ? ka + '|' + kb : kb + '|' + ka) + '|' + mid;
  };
  for (const layer of ['0', 'VERDECKT']) for (const p of prims) { if (p.layer !== layer) continue; const s = sig(p); if (!seen.has(s)) { seen.add(s); uniq.push(p); } }
  return view ? joinFlat(uniq) : uniq.map(space);
}

// one piece in space
function space(p) {
  const xyz = v => [v.x, v.y, v.z];
  if (p.t === 'line') return { t: 'line', a: xyz(p.a), b: xyz(p.b), layer: p.layer };
  if (p.t === 'poly') return { t: 'pline3', pts: (p.closed ? p.pts.slice(0, -1) : p.pts).map(xyz), closed: p.closed, layer: p.layer };
  const { ax, ay } = ocs(p.n), c = [p.c.dot(ax), p.c.dot(ay), p.c.dot(p.n)], ang = v => { const q = v.clone().sub(p.c); return (Math.atan2(q.dot(ay), q.dot(ax)) * 180 / Math.PI + 360) % 360; };
  if (p.t === 'circle') return { t: 'circle', c, r: p.r, n: xyz(p.n), layer: p.layer };
  return { t: 'arc', c, r: p.r, a0: ang(p.a), a1: ang(p.b), n: xyz(p.n), layer: p.layer };
}

// flat pieces joined end to end: closed outlines become closed polylines (arcs as bulges)
function joinFlat(prims) {
  const out = [], open = [];
  for (const p of prims) {
    if (p.t === 'circle') out.push({ t: 'circle', c: [p.c.x, p.c.y, 0], r: p.r, layer: p.layer });
    else if (p.t === 'poly' && p.closed) out.push({ t: 'pline', v: p.pts.slice(0, -1).map(q => [q.x, q.y, 0]), closed: true, layer: p.layer });
    else open.push(p);
  }
  const k2 = (p, layer) => layer + ':' + Math.round(p.x * 1e4) + ',' + Math.round(p.y * 1e4);
  const at = new Map();
  open.forEach((p, i) => { for (const q of [p.a, p.b]) { const k = k2(q, p.layer); if (!at.has(k)) at.set(k, []); at.get(k).push(i); } });
  const used = new Uint8Array(open.length);
  // the vertices of one piece run from "from": [[x, y, bulge], …] without its last point
  const verts = (p, fwd) => {
    if (p.t === 'line') return [[(fwd ? p.a : p.b).x, (fwd ? p.a : p.b).y, 0]];
    if (p.t === 'arc') {
      const a0 = Math.atan2(p.a.y - p.c.y, p.a.x - p.c.x), a1 = Math.atan2(p.b.y - p.c.y, p.b.x - p.c.x);
      let sw = a1 - a0; while (sw <= 1e-9) sw += 2 * Math.PI;
      const bulge = Math.tan(sw / 4), s = fwd ? p.a : p.b;
      return [[s.x, s.y, fwd ? bulge : -bulge]];
    }
    const l = fwd ? p.pts : [...p.pts].reverse();
    return l.slice(0, -1).map(q => [q.x, q.y, 0]);
  };
  const single = p => {
    if (p.t === 'line') return { t: 'line', a: [p.a.x, p.a.y, 0], b: [p.b.x, p.b.y, 0], layer: p.layer };
    if (p.t === 'arc') { const ang = v => (Math.atan2(v.y - p.c.y, v.x - p.c.x) * 180 / Math.PI + 360) % 360; return { t: 'arc', c: [p.c.x, p.c.y, 0], r: p.r, a0: ang(p.a), a1: ang(p.b), layer: p.layer }; }
    return { t: 'pline', v: p.pts.map(q => [q.x, q.y, 0]), closed: false, layer: p.layer };
  };
  const walk = (i, startKey) => {
    const list = [];
    let k = startKey, closed = false;
    for (;;) {
      const p = open[i], fwd = k2(p.a, p.layer) === k;
      used[i] = 1; list.push([p, fwd]);
      k = k2(fwd ? p.b : p.a, p.layer);
      if (k === startKey) { closed = true; break; }
      const l = at.get(k);
      if (l.length !== 2) break;
      const n = l[0] === i ? l[1] : l[0];
      if (used[n] || n === i) break;
      i = n;
    }
    if (list.length === 1 && !closed) return out.push(single(list[0][0]));
    const v = list.flatMap(([p, fwd]) => verts(p, fwd));
    if (!closed) { const [p, fwd] = list.at(-1), e = fwd ? p.b : p.a; v.push([e.x, e.y, 0]); }
    out.push({ t: 'pline', v, closed, layer: list[0][0].layer });
  };
  open.forEach((p, i) => { for (const q of [p.a, p.b]) { const k = k2(q, p.layer); if (!used[i] && at.get(k).length !== 2) walk(i, k); } });
  open.forEach((p, i) => { if (!used[i]) walk(i, k2(p.a, p.layer)); });
  return out;
}
