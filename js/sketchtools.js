// Geometry of the extra sketch drawing methods (variants of rectangle, circle and arc).
import { circle3 } from './profiles.js';

const TAU = Math.PI * 2;
const r4 = v => Math.round(v * 1e4) / 1e4;

// rectangle from its centre and one corner → rect entity fields
export function centerRect(c, corner) {
  const hw = Math.abs(corner[0] - c[0]), hh = Math.abs(corner[1] - c[1]);
  return { x: r4(c[0] - hw), y: r4(c[1] - hh), w: r4(2 * hw), h: r4(2 * hh) };
}

// rotated rectangle: first edge a→b, the third point sets the width (perpendicular to a→b) → 4 corners
export function rect3(a, b, p) {
  const ux = b[0] - a[0], uy = b[1] - a[1], L = Math.hypot(ux, uy);
  if (L < 1e-9) return null;
  const nx = -uy / L, ny = ux / L;
  const h = (p[0] - b[0]) * nx + (p[1] - b[1]) * ny;
  if (Math.abs(h) < 1e-9) return null;
  return [a, b, [b[0] + nx * h, b[1] + ny * h], [a[0] + nx * h, a[1] + ny * h]].map(q => [r4(q[0]), r4(q[1])]);
}

// circle through two opposite points (the diameter)
export function circle2(a, b) {
  const r = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2;
  return r > 1e-9 ? { cx: r4((a[0] + b[0]) / 2), cy: r4((a[1] + b[1]) / 2), r: r4(r) } : null;
}

// circle through three points
export function circleThrough(a, b, c) {
  const k = circle3(a, b, c);
  return k && k.r > 1e-9 ? { cx: r4(k.cx), cy: r4(k.cy), r: r4(k.r) } : null;
}

// arc around a centre from the start point to the direction of the end point (the shorter way round)
// → [start, point on the arc, end] as stored for 3-point arcs
export function centerArc(c, s, e) {
  const r = Math.hypot(s[0] - c[0], s[1] - c[1]);
  if (r < 1e-9) return null;
  const a0 = Math.atan2(s[1] - c[1], s[0] - c[0]), a1 = Math.atan2(e[1] - c[1], e[0] - c[0]);
  let sw = a1 - a0;
  while (sw > Math.PI) sw -= TAU;
  while (sw <= -Math.PI) sw += TAU;
  if (Math.abs(sw) < 1e-6) return null;
  const P = t => [r4(c[0] + r * Math.cos(t)), r4(c[1] + r * Math.sin(t))];
  return [[r4(s[0]), r4(s[1])], P(a0 + sw / 2), P(a0 + sw)];
}

// tangent direction leaving an open line / arc at one of its end points (ref "id:pK") → { p, T } or null
export function endTangent(entities, ref) {
  const [id, k] = String(ref || '').split(':');
  const e = entities.find(x => x.id === id);
  if (!e || e.type !== 'poly' || e.closed || !k || k[0] !== 'p') return null;
  const i = +k.slice(1), P = e.pts.map(q => [+q[0], +q[1]]), n = P.length;
  if (i !== 0 && i !== n - 1) return null;
  const unit = v => { const l = Math.hypot(v[0], v[1]); return l > 1e-12 ? [v[0] / l, v[1] / l] : null; };
  if (e.curve === 'arc' && n === 3) {
    const c = circle3(P[0], P[1], P[2]);
    if (!c) return null;
    const p = P[i], rad = [p[0] - c.cx, p[1] - c.cy], perp = unit([-rad[1], rad[0]]);
    const away = i === 2 ? [P[2][0] - P[1][0], P[2][1] - P[1][1]] : [P[0][0] - P[1][0], P[0][1] - P[1][1]];
    const s = perp[0] * away[0] + perp[1] * away[1] >= 0 ? 1 : -1;
    // k: how the circle bends when it is followed on beyond the end (left turn positive)
    const T = [perp[0] * s, perp[1] * s], k = (T[0] * -rad[1] - T[1] * -rad[0]) / (c.r * c.r);
    return { p, T, k, curve: `${id}:o` };
  }
  if (e.curve) return null; // splines: no tangent arc
  const T = i === n - 1 ? unit([P[n - 1][0] - P[n - 2][0], P[n - 1][1] - P[n - 2][1]]) : unit([P[0][0] - P[1][0], P[0][1] - P[1][1]]);
  // the curve the new arc is tangent to: the end segment of the line
  return T ? { p: P[i], T, k: 0, curve: `${id}:l${i === n - 1 ? n - 2 : 0}` } : null;
}

// arc starting at S in direction T and ending at E ("Tangentialbogen") → [S, point on arc, E] or null
export function tangentArc(S, T, E) {
  const N = [-T[1], T[0]], d = [E[0] - S[0], E[1] - S[1]];
  const dn = d[0] * N[0] + d[1] * N[1];
  if (Math.abs(dn) < 1e-9) return null; // straight ahead: no arc
  const r = (d[0] * d[0] + d[1] * d[1]) / (2 * dn); // signed: > 0 centre on the left (counter-clockwise)
  const C = [S[0] + N[0] * r, S[1] + N[1] * r];
  const a0 = Math.atan2(S[1] - C[1], S[0] - C[0]), a1 = Math.atan2(E[1] - C[1], E[0] - C[0]);
  let sw = a1 - a0;
  if (r > 0) { while (sw <= 0) sw += TAU; while (sw > TAU) sw -= TAU; } else { while (sw >= 0) sw -= TAU; while (sw < -TAU) sw += TAU; }
  const R = Math.abs(r), m = a0 + sw / 2;
  return [[r4(S[0]), r4(S[1])], [r4(C[0] + R * Math.cos(m)), r4(C[1] + R * Math.sin(m))], [r4(E[0]), r4(E[1])]];
}

// ---------- circles tangent to straight lines ----------
// the straight piece of a sketch entity nearest to p (line, polyline or rectangle side), within tol
export function lineSegAt(entities, p, tol) {
  let best = null, bd = tol;
  for (const e of entities) {
    let pts = null, closed = false;
    if (e.type === 'poly' && !e.curve) { pts = e.pts.map(q => [+q[0], +q[1]]); closed = !!e.closed; }
    else if (e.type === 'rect' && !(+e.rot)) { const x = +e.x, y = +e.y, w = +e.w, h = +e.h; pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; closed = true; }
    if (!pts) continue;
    for (let i = 0; i + 1 < pts.length + (closed ? 1 : 0); i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      if (l2 < 1e-12) continue;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)), d = Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
      if (d < bd) { bd = d; best = { a, b, id: e.id }; }
    }
  }
  return best;
}
// a line as unit normal n and distance c (n · x = c)
const lineNC = ({ a, b }) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); const n = [-dy / l, dx / l]; return { n, c: n[0] * a[0] + n[1] * a[1] }; };
// circle touching two lines: its centre lies on the bisector of the corner the point p is in, nearest to p
export function circleTan2(lines, p) {
  const [A, B] = lines.map(lineNC);
  const sa = Math.sign(A.n[0] * p[0] + A.n[1] * p[1] - A.c) || 1, sb = Math.sign(B.n[0] * p[0] + B.n[1] * p[1] - B.c) || 1;
  const m = [sa * A.n[0] - sb * B.n[0], sa * A.n[1] - sb * B.n[1]], k = sa * A.c - sb * B.c, m2 = m[0] * m[0] + m[1] * m[1];
  if (m2 < 1e-12) return null; // parallel lines and the point not between them
  const t = (k - (m[0] * p[0] + m[1] * p[1])) / m2, cx = p[0] + t * m[0], cy = p[1] + t * m[1];
  const r = sa * (A.n[0] * cx + A.n[1] * cy - A.c);
  return r > 1e-6 ? { cx, cy, r } : null;
}
// circle touching three lines: of the up to four, the one whose centre is nearest to the clicked places
export function circleTan3(lines, near) {
  const L = lines.map(lineNC);
  let best = null, bd = Infinity;
  for (let s = 0; s < 8; s++) {
    const M = L.map((l, i) => [l.n[0], l.n[1], s & (1 << i) ? 1 : -1, l.c]);
    const det = (a, b, c) => a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    const D = det(M[0], M[1], M[2]);
    if (Math.abs(D) < 1e-9) continue;
    const col = k => M.map(r => r.map((v, j) => (j === k ? r[3] : v)));
    const [X, Y, R] = [0, 1, 2].map(k => { const C = col(k); return det(C[0], C[1], C[2]) / D; });
    if (!(R > 1e-6)) continue;
    const d = Math.hypot(X - near[0], Y - near[1]);
    if (d < bd) { bd = d; best = { cx: X, cy: Y, r: R }; }
  }
  return best;
}

// ---------- conic curve, blend curve, slot along an arc, breaking a line ----------
// conic from a to b, pulled towards the apex (rho 0.5: parabola, below: ellipse, above: hyperbola) → points on it
export function conicPts(a, b, apex, rho = 0.5, n = 12) {
  const w = rho / (1 - rho), out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t, k0 = u * u, k1 = 2 * t * u * w, k2 = t * t, d = k0 + k1 + k2;
    out.push([r4((k0 * a[0] + k1 * apex[0] + k2 * b[0]) / d), r4((k0 * a[1] + k1 * apex[1] + k2 * b[1]) / d)]);
  }
  return out;
}
// smooth link between two open ends (p0 leaving in T0, p1 leaving in T1): a cubic that continues both → points on it
export function blendPts(p0, T0, p1, T1, n = 12) {
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / 3;
  if (L < 1e-9) return null;
  const c0 = [p0[0] + T0[0] * L, p0[1] + T0[1] * L], c1 = [p1[0] + T1[0] * L, p1[1] + T1[1] * L], out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    out.push([r4(k[0] * p0[0] + k[1] * c0[0] + k[2] * c1[0] + k[3] * p1[0]), r4(k[0] * p0[1] + k[1] * c0[1] + k[2] * c1[1] + k[3] * p1[1])]);
  }
  return out;
}
// slot along an arc (centre c, from s towards e, half width h) → four arcs [start, middle, end]: outer, cap at the
// end, inner (back), cap at the start – a closed outline
export function arcSlot(c, s, e, h) {
  const r = Math.hypot(s[0] - c[0], s[1] - c[1]);
  if (!(h > 1e-6) || r - h < 1e-6) return null;
  const a0 = Math.atan2(s[1] - c[1], s[0] - c[0]);
  let sw = Math.atan2(e[1] - c[1], e[0] - c[0]) - a0;
  while (sw > Math.PI) sw -= TAU;
  while (sw <= -Math.PI) sw += TAU;
  if (Math.abs(sw) < 1e-6) return null;
  const a1 = a0 + sw, sg = Math.sign(sw);
  const P = (rad, t) => [r4(c[0] + rad * Math.cos(t)), r4(c[1] + rad * Math.sin(t))];
  // cap middle: h beyond the end of the centre arc, along the arc's direction there
  const cap = (t, dir) => [r4(c[0] + r * Math.cos(t) - dir * sg * h * Math.sin(t)), r4(c[1] + r * Math.sin(t) + dir * sg * h * Math.cos(t))];
  return [
    [P(r + h, a0), P(r + h, a0 + sw / 2), P(r + h, a1)],
    [P(r + h, a1), cap(a1, 1), P(r - h, a1)],
    [P(r - h, a1), P(r - h, a0 + sw / 2), P(r - h, a0)],
    [P(r - h, a0), cap(a0, -1), P(r + h, a0)],
  ];
}
// break an open line or polyline at the place nearest to p → { id, seg, q } or null
export function breakAt(entities, p, tol) {
  let best = null, bd = tol;
  for (const e of entities) {
    if (e.type !== 'poly' || e.curve || e.closed) continue;
    const P = e.pts.map(q => [+q[0], +q[1]]);
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      if (l2 < 1e-12) continue;
      const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2;
      if (t < 0.02 || t > 0.98) continue; // not at an end: nothing to break there
      const q = [a[0] + t * dx, a[1] + t * dy], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d < bd) { bd = d; best = { id: e.id, seg: i, q: [r4(q[0]), r4(q[1])] }; }
    }
  }
  return best;
}
// references of a broken polyline: points and edges before the break stay, those after it move to the new piece,
// the broken edge itself has no successor (null)
export function breakRef(ref, id, seg, newId) {
  const [eid, k] = String(ref).split(':');
  if (eid !== id || !k) return ref;
  const n = +k.slice(1);
  if (k[0] === 'p' && Number.isFinite(n)) return n <= seg ? ref : `${newId}:p${n - seg}`;
  if (k[0] === 'l' && Number.isFinite(n)) return n < seg ? ref : n === seg ? null : `${newId}:l${n - seg}`;
  return null;
}

// curve steered by control points (clamped B-spline, degree 3 or lower with few points): it starts at the first
// and ends at the last point and is pulled towards the ones between → points on the curve
export function bsplinePts(ctrl, per = 8) {
  const n = ctrl.length, p = Math.min(3, n - 1);
  if (n < 2) return null;
  const spans = n - p, U = [];
  for (let i = 0; i < n + p + 1; i++) U.push(i <= p ? 0 : i >= n ? spans : i - p);
  const at = u => {
    let k = Math.min(n - 1, Math.max(p, Math.floor(u) + p));
    const d = [];
    for (let j = 0; j <= p; j++) d.push(ctrl[k - p + j].slice(0, 2).map(Number));
    for (let r = 1; r <= p; r++) for (let j = p; j >= r; j--) {
      const i = k - p + j, den = U[i + p - r + 1] - U[i], a = den > 1e-12 ? (u - U[i]) / den : 0;
      d[j] = [(1 - a) * d[j - 1][0] + a * d[j][0], (1 - a) * d[j - 1][1] + a * d[j][1]];
    }
    return [r4(d[p][0]), r4(d[p][1])];
  };
  const m = Math.max(2, Math.min(240, spans * per)), out = [];
  for (let i = 0; i <= m; i++) out.push(at((i / m) * spans));
  return out;
}

// Geometrische Anordnung: points that fill an outline. polys: closed polygons ([[x, y], …]; one inside another is a
// hole), layout 'grid' | 'hex' | 'rings', spacing along the rows, spacing2 between them (0 = the same; for hex the
// rows sit at spacing · √3 / 2), margin = least distance to the outline, angle turns the rows, anchor = a point the
// rows run through (it is part of the result when it lies inside). At most `limit` points.
export function fillPoints(polys, { layout = 'grid', spacing = 10, spacing2 = 0, margin = 0, angle = 0, anchor = null, limit = 2000 } = {}) {
  polys = (polys || []).filter(p => p && p.length >= 3);
  const s = +spacing;
  if (!polys.length || !(s > 1e-6)) return [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const q of p) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
  const A = anchor || [(x0 + x1) / 2, (y0 + y1) / 2], R = Math.hypot(Math.max(x1 - A[0], A[0] - x0), Math.max(y1 - A[1], A[1] - y0));
  const inside = (x, y) => {
    let c = false, dmin = Infinity;
    for (const p of polys) for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const ax = p[j][0], ay = p[j][1], bx = p[i][0], by = p[i][1];
      if ((ay > y) !== (by > y) && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) c = !c;
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
      dmin = Math.min(dmin, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    }
    return c && dmin >= margin - 1e-9;
  };
  const out = [], ca = Math.cos((angle * Math.PI) / 180), sa = Math.sin((angle * Math.PI) / 180);
  const put = (u, v) => { const x = A[0] + u * ca - v * sa, y = A[1] + u * sa + v * ca; if (out.length < limit && inside(x, y)) out.push([+x.toFixed(6), +y.toFixed(6)]); };
  if (layout === 'rings') {
    put(0, 0);
    for (let k = 1; k * s <= R + 1e-9; k++) { const n = Math.max(6, Math.round((2 * Math.PI * k * s) / s)); for (let i = 0; i < n; i++) { const t = (2 * Math.PI * i) / n; put(k * s * Math.cos(t), k * s * Math.sin(t)); } }
    return out;
  }
  const hex = layout === 'hex', sv = hex ? (s * Math.sqrt(3)) / 2 : +spacing2 > 1e-6 ? +spacing2 : s, nu = Math.ceil(R / s) + 1, nv = Math.ceil(R / sv) + 1;
  for (let j = -nv; j <= nv; j++) for (let i = -nu; i <= nu; i++) put((i + (hex && j & 1 ? 0.5 : 0)) * s, j * sv);
  return out;
}

// Link between two open ends that also continues their curvature (k0, k1: bend of each curve when followed on
// beyond its end, left turn positive; a line has 0, an arc ±1/r) → points on it
export function blendG2(p0, T0, k0, p1, T1, k1, n = 24) {
  const ch = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  if (ch < 1e-9) return null;
  // speed at the ends: the length of the circular arc that would make the same turn over this chord
  const th = Math.min(5, Math.acos(Math.max(-1, Math.min(1, -(T0[0] * T1[0] + T0[1] * T1[1]))))), L = th > 1e-6 ? (ch * th) / 2 / Math.sin(th / 2) : ch;
  const v0 = [T0[0] * L, T0[1] * L], v1 = [-T1[0] * L, -T1[1] * L], a0 = [-T0[1] * k0 * L * L, T0[0] * k0 * L * L], a1 = [-T1[1] * k1 * L * L, T1[0] * k1 * L * L], out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, t2 = t * t, t3 = t2 * t, t4 = t3 * t, t5 = t4 * t;
    const h = [1 - 10 * t3 + 15 * t4 - 6 * t5, t - 6 * t3 + 8 * t4 - 3 * t5, 0.5 * t2 - 1.5 * t3 + 1.5 * t4 - 0.5 * t5, 0.5 * t3 - t4 + 0.5 * t5, -4 * t3 + 7 * t4 - 3 * t5, 10 * t3 - 15 * t4 + 6 * t5];
    out.push([0, 1].map(d => r4(h[0] * p0[d] + h[1] * v0[d] + h[2] * a0[d] + h[3] * a1[d] + h[4] * v1[d] + h[5] * p1[d])));
  }
  return out;
}
