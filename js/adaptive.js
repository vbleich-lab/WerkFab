// Adaptive clearing. Remaining material is tracked on a grid. The tool works along the material front: every pass
// is the curve on which the tool takes the wanted radial width off the front (a level line of the distance to the
// material), always in the chosen cutting direction, with a return move through the cleared area in between. In a
// closed pocket the tool enters with a helix at the widest place and widens it ring by ring. Where no such pass
// fits (narrow slots, thin leftovers) the tool advances in small steps and at every step picks the heading whose
// newly removed area matches the target engagement.

const S = 1000; // Clipper scale (matches cam.js)

function bounds(paths) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of paths) for (const q of p) { x0 = Math.min(x0, q.X); y0 = Math.min(y0, q.Y); x1 = Math.max(x1, q.X); y1 = Math.max(y1, q.Y); }
  return { x0: x0 / S, y0: y0 / S, x1: x1 / S, y1: y1 / S };
}

// Clipper paths offset inwards by d (round joins).
function shrink(paths, d) {
  const L = globalThis.ClipperLib;
  if (!L || !d) return paths;
  const co = new L.ClipperOffset(2, 0.01 * S), out = new L.Paths();
  co.AddPaths(paths, L.JoinType.jtRound, L.EndType.etClosedPolygon);
  co.Execute(out, -d * S);
  return out;
}

// even-odd scanline fill of Clipper paths into a grid
function rasterize(paths, g) {
  const out = new Uint8Array(g.nx * g.ny);
  const edges = [];
  for (const p of paths) for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    if (a.Y !== b.Y) edges.push([a.X / S, a.Y / S, b.X / S, b.Y / S]);
  }
  const xs = [];
  for (let j = 0; j < g.ny; j++) {
    const y = g.y0 + j * g.res;
    xs.length = 0;
    for (const [ax, ay, bx, by] of edges) if ((ay > y) !== (by > y)) xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil((xs[k] - g.x0) / g.res)), i1 = Math.min(g.nx - 1, Math.floor((xs[k + 1] - g.x0) / g.res));
      for (let i = i0; i <= i1; i++) out[j * g.nx + i] = 1;
    }
  }
  return out;
}

// squared distance (in cells) of every cell to the nearest set cell (Felzenszwalb & Huttenlocher, two 1D passes)
function edt2(src, nx, ny) {
  const INF = 1e20, out = new Float64Array(nx * ny);
  for (let k = 0; k < nx * ny; k++) out[k] = src[k] ? 0 : INF;
  const n = Math.max(nx, ny), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const pass = (len, get, set) => {
    for (let q = 0; q < len; q++) f[q] = get(q);
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) {
      let sct;
      for (;;) {
        sct = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
        if (sct <= z[k] && k > 0) k--; else break;
      }
      if (sct <= z[k]) { v[0] = q; z[0] = -INF; z[1] = INF; k = 0; continue; }
      k++; v[k] = q; z[k] = sct; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
    for (let q = 0; q < len; q++) set(q, d[q]);
  };
  for (let j = 0; j < ny; j++) pass(nx, i => out[j * nx + i], (i, val) => { out[j * nx + i] = val; });
  for (let i = 0; i < nx; i++) pass(ny, j => out[j * nx + i], (j, val) => { out[j * nx + i] = val; });
  return out;
}

/**
 * Clears one Z level adaptively and appends the moves to path P.
 * allowed:  Clipper paths of where the tool CENTRE may go (region shrunk by radius + stock to leave)
 * material: Clipper paths of where material exists at this level
 */
export function adaptiveLevel(P, { allowed, material, z, zFrom, tool, ae, rampDeg = 2, climb = true, finishPass = true, predrill = null, leadR = 0, leadV = 0 }) {
  if (!allowed.length) return;
  const r = tool.dia / 2;
  const res = Math.min(0.4, Math.max(0.08, tool.dia / 20));
  const b = bounds(allowed);
  const g = { x0: b.x0 - r - res, y0: b.y0 - r - res, res };
  g.nx = Math.ceil((b.x1 - b.x0 + 2 * r + 2 * res) / res) + 1;
  g.ny = Math.ceil((b.y1 - b.y0 + 2 * r + 2 * res) / res) + 1;
  const N = g.nx * g.ny;
  // a tool position is checked against the nearest cell, so it can lie up to half a cell diagonal beyond that
  // cell's centre: rasterize the allowed region shrunk by that much (the finishing pass runs on the exact outline)
  const allow = rasterize(shrink(allowed, res * Math.SQRT1_2), g);
  const mat = rasterize(material, g);

  const disc = [];
  const rc = r / res;
  for (let dj = -Math.ceil(rc); dj <= Math.ceil(rc); dj++) for (let di = -Math.ceil(rc); di <= Math.ceil(rc); di++) if (di * di + dj * dj <= rc * rc) disc.push([di, dj]);

  // only material the tool can reach at all: within the radius of an allowed centre (distance transform)
  const d2 = edt2(allow, g.nx, g.ny), rc2 = rc * rc + 1e-9;
  for (let k = 0; k < N; k++) if (mat[k] && d2[k] > rc2) mat[k] = 0;

  const cell = (x, y) => [Math.round((x - g.x0) / res), Math.round((y - g.y0) / res)];
  const allowedAt = (x, y) => { const [i, j] = cell(x, y); return i >= 0 && j >= 0 && i < g.nx && j < g.ny && allow[j * g.nx + i] === 1; };
  // Exact cell-centre distances (no rounding of the tool position): rounding
  // would leave one-cell crumbs along the path that the tool then chases.
  const visitDisc = (x, y, R, fn) => {
    const i0 = Math.max(0, Math.ceil((x - R - g.x0) / res)), i1 = Math.min(g.nx - 1, Math.floor((x + R - g.x0) / res));
    const j0 = Math.max(0, Math.ceil((y - R - g.y0) / res)), j1 = Math.min(g.ny - 1, Math.floor((y + R - g.y0) / res));
    const RR = R * R;
    for (let j = j0; j <= j1; j++) {
      const dy = g.y0 + j * res - y, dy2 = dy * dy;
      if (dy2 > RR) continue;
      const row = j * g.nx;
      for (let i = i0; i <= i1; i++) { const dx = g.x0 + i * res - x; if (dx * dx + dy2 <= RR) fn(row + i); }
    }
  };
  // material cells under the tool: per row the span of cells inside the circle, summed in a tight loop
  // (same cells as visitDisc, the hot spot of the whole strategy)
  const engagement = (x, y) => {
    const RR = r * r, fx = (x - g.x0) / res;
    const j0 = Math.max(0, Math.ceil((y - r - g.y0) / res)), j1 = Math.min(g.ny - 1, Math.floor((y + r - g.y0) / res));
    let n = 0;
    for (let j = j0; j <= j1; j++) {
      const dy = g.y0 + j * res - y, w2 = RR - dy * dy;
      if (w2 < 0) continue;
      const w = Math.sqrt(w2) / res;
      let i0 = Math.ceil(fx - w), i1 = Math.floor(fx + w);
      // the float span may differ from dx² + dy² <= RR by one cell at the ends: check those exactly
      if (i0 < 0) i0 = 0;
      if (i1 > g.nx - 1) i1 = g.nx - 1;
      const row = j * g.nx;
      for (let i = i0; i <= i1; i++) n += mat[row + i];
      if (i0 <= i1) {
        let dx = g.x0 + i0 * res - x; if (dx * dx + dy * dy > RR) n -= mat[row + i0];
        if (i1 > i0) { dx = g.x0 + i1 * res - x; if (dx * dx + dy * dy > RR) n -= mat[row + i1]; }
      }
    }
    return n;
  };
  // clear slightly more than the radius so sub-cell slivers do not survive
  // where material was removed since the distances to the material were last worked out
  const dirty = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, R: 0 };
  const clearDisc = (x, y, R = r) => {
    if (x < dirty.x0) dirty.x0 = x; if (x > dirty.x1) dirty.x1 = x; if (y < dirty.y0) dirty.y0 = y; if (y > dirty.y1) dirty.y1 = y; if (R > dirty.R) dirty.R = R;
    visitDisc(x, y, R + 0.5 * res, k => { mat[k] = 0; });
  };

  const step = Math.max(res * 2, 0.1 * tool.dia);
  const target = (ae * step) / (res * res);
  const NA = 25;

  // merge collinear feed moves to keep the program short
  const feedTo = (x, y, zz, f) => {
    const m = P.m, n = m.length;
    if (n >= 2 && m[n - 1].t === 'f' && m[n - 2].z === zz && m[n - 1].z === zz && m[n - 1].f === f) {
      const a = m[n - 2], c = m[n - 1];
      const d1 = [c.x - a.x, c.y - a.y], d2 = [x - c.x, y - c.y];
      const cr = d1[0] * d2[1] - d1[1] * d2[0], dt = d1[0] * d2[0] + d1[1] * d2[1];
      if (dt > 0 && Math.abs(cr) < 0.003 * Math.hypot(...d1) * Math.hypot(...d2)) { c.x = x; c.y = y; P.p = { x, y, z: zz }; return; }
    }
    P.feed(x, y, zz, f);
  };

  const pathClear = (a, c) => {
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const n = Math.ceil(L / res);
    // the target itself touches material by design; everything before it must be cut already
    for (let k = 1; k <= n; k++) {
      const x = a[0] + ((c[0] - a[0]) * k) / n, y = a[1] + ((c[1] - a[1]) * k) / n;
      if (!allowedAt(x, y)) return false;
      if (k < n && engagement(x, y) > 0) return false;
    }
    return true;
  };

  const helix = (cx, cy, rh) => {
    const circ = 2 * Math.PI * rh;
    const drop = circ * Math.tan(Math.max(0.5, rampDeg) * (Math.PI / 180));
    let zz = zFrom, a = 0;
    P.moveAbove(cx + rh, cy);
    P.rapid(cx + rh, cy, zFrom);
    const dir = climb ? 1 : -1;
    while (zz > z + 1e-6) {
      for (let k = 1; k <= 36; k++) {
        a += (dir * 2 * Math.PI) / 36;
        zz = Math.max(z, zz - drop / 36);
        P.feed(cx + rh * Math.cos(a), cy + rh * Math.sin(a), zz, tool.plunge);
      }
    }
    for (let k = 1; k <= 36; k++) { a += (dir * 2 * Math.PI) / 36; P.feed(cx + rh * Math.cos(a), cy + rh * Math.sin(a), z, tool.feed); }
    P.feed(cx, cy, z, tool.feed);
    clearDisc(cx, cy, r + rh);
  };

  // entry next to the nearest remaining material, as far in the cleared area as possible
  const findEntry = pos => {
    for (let guard = 0; guard < 2000; guard++) {
      let best = -1, bd = Infinity;
      for (let k = 0; k < N; k++) {
        if (!mat[k]) continue;
        const x = g.x0 + (k % g.nx) * res, y = g.y0 + Math.floor(k / g.nx) * res;
        const d = (x - pos[0]) ** 2 + (y - pos[1]) ** 2;
        if (d < bd) { bd = d; best = k; }
      }
      if (best < 0) return null;
      const mi = best % g.nx, mj = Math.floor(best / g.nx);
      let cand = null, cc = Infinity;
      const q = Math.ceil(rc);
      for (let dj = -q; dj <= q; dj += 1) for (let di = -q; di <= q; di += 1) {
        if (di * di + dj * dj > rc * rc) continue;
        const ii = mi + di, jj = mj + dj;
        if (ii < 0 || jj < 0 || ii >= g.nx || jj >= g.ny || !allow[jj * g.nx + ii]) continue;
        const x = g.x0 + ii * res, y = g.y0 + jj * res;
        const e = engagement(x, y);
        if (e > 0 && e < cc) { cc = e; cand = [x, y]; }
      }
      if (cand) return { p: cand, frac: cc / disc.length };
      mat[best] = 0; // unreachable leftover
    }
    return null;
  };

  let pos = P.p ? [P.p.x, P.p.y] : [b.x0, b.y0];
  let atDepth = false;

  // ---- passes along the material front ----
  const d0 = Math.max(r - ae, 1.5 * res);
  const cx = i => g.x0 + i * res, cy = j => g.y0 + j * res;
  // distance of every cell to the edge of the allowed region (for the entry at the widest place)
  const notAllow = new Uint8Array(N);
  for (let k = 0; k < N; k++) notAllow[k] = allow[k] ? 0 : 1;
  const dA2 = edt2(notAllow, g.nx, g.ny);
  let phi = null; // distance to the remaining material, in cells
  const phiAt = (x, y) => { const [i, j] = cell(x, y); return i < 0 || j < 0 || i >= g.nx || j >= g.ny ? 0 : phi[j * g.nx + i]; };
  // level lines of phi inside the allowed region (marching squares), chained to polylines
  // win: only this part of the grid; a line that runs out of it is left out (it is found by the search over all)
  const levelLines = (lv, win) => {
    const segs = [], at = new Map();
    const nx = g.nx;
    const I0 = win ? win.i0 : 0, I1 = win ? win.i1 : nx - 1, J0 = win ? win.j0 : 0, J1 = win ? win.j1 : g.ny - 1;
    const atEdge = q => win && ((I0 > 0 && q[0] < cx(I0) + 0.5 * res) || (I1 < nx - 1 && q[0] > cx(I1) - 0.5 * res) || (J0 > 0 && q[1] < cy(J0) + 0.5 * res) || (J1 < g.ny - 1 && q[1] > cy(J1) - 0.5 * res));
    const put = (e, k) => { const a = at.get(e); if (a) a.push(k); else at.set(e, [k]); };
    for (let j = J0; j < J1; j++) for (let i = I0; i < I1; i++) {
      const k = j * nx + i;
      if (!allow[k] || !allow[k + 1] || !allow[k + nx] || !allow[k + nx + 1]) continue;
      const a = phi[k], bq = phi[k + 1], c = phi[k + nx + 1], d = phi[k + nx];
      const idx = (a > lv ? 1 : 0) | (bq > lv ? 2 : 0) | (c > lv ? 4 : 0) | (d > lv ? 8 : 0);
      if (idx === 0 || idx === 15) continue;
      // edges: 0 bottom (a-b), 1 right (b-c), 2 top (d-c), 3 left (a-d)
      const pt = e => {
        if (e === 0) { const t = (lv - a) / (bq - a); return [2 * k, cx(i) + t * res, cy(j)]; }
        if (e === 1) { const t = (lv - bq) / (c - bq); return [2 * (k + 1) + 1, cx(i + 1), cy(j) + t * res]; }
        if (e === 2) { const t = (lv - d) / (c - d); return [2 * (k + nx), cx(i) + t * res, cy(j + 1)]; }
        const t = (lv - a) / (d - a); return [2 * k + 1, cx(i), cy(j) + t * res];
      };
      const pairs = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 2], [0, 1]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[0, 2]], 10: [[0, 3], [1, 2]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[3, 0]] }[idx];
      for (const [e1, e2] of pairs) {
        const p1 = pt(e1), p2 = pt(e2);
        segs.push([p1[0], p2[0], p1[1], p1[2], p2[1], p2[2], 0]);
        put(p1[0], segs.length - 1); put(p2[0], segs.length - 1);
      }
    }
    const lines = [];
    for (let s0 = 0; s0 < segs.length; s0++) {
      if (segs[s0][6]) continue;
      segs[s0][6] = 1;
      const pts = [[segs[s0][2], segs[s0][3]], [segs[s0][4], segs[s0][5]]];
      let closed = false;
      const grow = (edge, add) => {
        for (;;) {
          const nb = (at.get(edge) || []).find(q => !segs[q][6]);
          if (nb == null) return edge;
          const sg = segs[nb]; sg[6] = 1;
          if (sg[0] === edge) { add([sg[4], sg[5]]); edge = sg[1]; } else { add([sg[2], sg[3]]); edge = sg[0]; }
        }
      };
      const endF = grow(segs[s0][1], q => pts.push(q));
      if (endF === segs[s0][0]) closed = true;
      else grow(segs[s0][0], q => pts.unshift(q));
      if (!closed && (atEdge(pts[0]) || atEdge(pts[pts.length - 1]))) continue;
      lines.push({ pts, closed });
    }
    return lines;
  };
  const lineLen = pts => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; };
  // the grid makes small steps in the level line: average them out, keep the ends of an open line
  const smooth = (pts, closed) => {
    let p = pts;
    if (closed) p = p.slice(0, -1);
    for (let it = 0; it < 4; it++) {
      const n = p.length, q = new Array(n);
      for (let i = 0; i < n; i++) {
        if (!closed && (i < 2 || i > n - 3)) { q[i] = p[i]; continue; }
        let sx = 0, sy = 0;
        for (let d = -2; d <= 2; d++) { const w = p[(i + d + n) % n]; sx += w[0]; sy += w[1]; }
        q[i] = allowedAt(sx / 5, sy / 5) ? [sx / 5, sy / 5] : p[i];
      }
      p = q;
    }
    // thin out: points closer than a cell say nothing
    const out = [p[0]];
    for (let i = 1; i < p.length; i++) if (i === p.length - 1 || Math.hypot(p[i][0] - out[out.length - 1][0], p[i][1] - out[out.length - 1][1]) >= res) out.push(p[i]);
    if (closed) out.push(out[0]);
    return out;
  };
  // material on the right of the travel direction = climb milling (spindle turning clockwise)
  const orient = pts => {
    let sum = 0;
    const n = pts.length, st = Math.max(1, Math.floor(n / 12));
    for (let i = st; i < n; i += st) {
      const a = pts[i - 1], c = pts[i], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy) || 1;
      const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, o = 2 * res;
      sum += phiAt(mx - (dy / L) * o, my + (dx / L) * o) - phiAt(mx + (dy / L) * o, my - (dx / L) * o); // left minus right
    }
    return (sum >= 0) === climb ? pts : pts.slice().reverse();
  };
  const minLen = Math.max(3 * res, 0.25 * r);
  let ref = null;
  const candidates = (lv, win) => {
    const out = [];
    for (const ln of levelLines(lv / res, win)) {
      if (ln.pts.length < 4) continue;
      if (lineLen(ln.pts) < minLen) continue;
      out.push({ pts: orient(ln.pts), closed: ln.closed });
    }
    return out;
  };
  // the next pass: the one that starts nearest to where the last one started (so one area is finished before the
  // tool moves on); a closed pass starts at its nearest point
  const pickNear = list => {
    const from = ref || pos;
    let best = null, bd = Infinity;
    for (const c of list) {
      if (c.closed) {
        let bi = 0, d = Infinity;
        for (let i = 0; i < c.pts.length - 1; i++) { const q = (c.pts[i][0] - pos[0]) ** 2 + (c.pts[i][1] - pos[1]) ** 2; if (q < d) { d = q; bi = i; } }
        const open = c.pts.slice(0, -1), rot = open.slice(bi).concat(open.slice(0, bi));
        rot.push(rot[0]);
        if (d < bd) { bd = d; best = { pts: rot, closed: true }; }
      } else {
        const d = (c.pts[0][0] - from[0]) ** 2 + (c.pts[0][1] - from[1]) ** 2;
        if (d < bd) { bd = d; best = c; }
      }
    }
    if (best) {
      const pts = smooth(best.pts, best.closed);
      if (pts.length < 3) return null;
      best = { pts, closed: best.closed };
    }
    return best;
  };
  let passTried = false;
  const nextPass = () => {
    passTried = false;
    // the next pass of an area lies next to the last one: look there first, over everything only if nothing is found
    let win = null;
    if (phi && dirty.x1 >= dirty.x0) {
      const mg = Math.ceil((dirty.R + r + 3 * ae) / res) + 3;
      const [a0, b0] = cell(dirty.x0, dirty.y0), [a1, b1] = cell(dirty.x1, dirty.y1);
      win = { i0: Math.max(0, a0 - mg), j0: Math.max(0, b0 - mg), i1: Math.min(g.nx - 1, a1 + mg), j1: Math.min(g.ny - 1, b1 + mg) };
    }
    if (!phi) {
      const d2m = edt2(mat, g.nx, g.ny);
      phi = new Float32Array(N);
      for (let k = 0; k < N; k++) phi[k] = Math.sqrt(d2m[k]);
    } else if (dirty.x1 >= dirty.x0) {
      // only distances up to about the tool radius are used, and those change only near the removed material:
      // work them out again in a window around it
      const cap = Math.ceil(r / res) + 4, inM = Math.ceil(dirty.R / res) + 2 + cap, outM = inM + cap + 1;
      const [a0, b0] = cell(dirty.x0, dirty.y0), [a1, b1] = cell(dirty.x1, dirty.y1);
      const wi0 = Math.max(0, a0 - outM), wj0 = Math.max(0, b0 - outM), wi1 = Math.min(g.nx - 1, a1 + outM), wj1 = Math.min(g.ny - 1, b1 + outM);
      const w = wi1 - wi0 + 1, hgt = wj1 - wj0 + 1;
      if (w > 0 && hgt > 0) {
        const sub = new Uint8Array(w * hgt);
        for (let j = 0; j < hgt; j++) sub.set(mat.subarray((wj0 + j) * g.nx + wi0, (wj0 + j) * g.nx + wi0 + w), j * w);
        const dd = edt2(sub, w, hgt);
        const ii0 = Math.max(0, a0 - inM), jj0 = Math.max(0, b0 - inM), ii1 = Math.min(g.nx - 1, a1 + inM), jj1 = Math.min(g.ny - 1, b1 + inM);
        for (let j = jj0; j <= jj1; j++) for (let i = ii0; i <= ii1; i++) phi[j * g.nx + i] = Math.min(1e6, Math.sqrt(dd[(j - wj0) * w + (i - wi0)]));
      }
    }
    dirty.x0 = dirty.y0 = Infinity; dirty.x1 = dirty.y1 = -Infinity; dirty.R = 0;
    for (const [lv, wn] of [[d0, win], [d0, null], [(d0 + r) / 2, null]]) {
      if (lv >= r - 0.5 * res || (wn === null && win === null && lv === d0 && passTried)) continue;
      passTried = lv === d0 && wn === null && win === null;
      let best = pickNear(candidates(lv, wn));
      if (!best) continue;
      // a small ring wraps the material around the tool: take less width so the load stays about the same
      if (best.closed && lv === d0) {
        const rho = lineLen(best.pts) / (2 * Math.PI);
        if (rho < 2.5 * r) {
          const lv2 = r - ae * Math.max(0.4, rho / (rho + r));
          const alt = lv2 < r - 0.5 * res ? pickNear(candidates(lv2).filter(c => c.closed)) : null;
          if (alt) best = alt;
        }
      }
      return best;
    }
    return null;
  };
  // a move at depth to the start of a pass: free on the way, into the material only at the very end
  const linkClear = (a, c) => {
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const n = Math.max(1, Math.ceil(L / res)), eT = engagement(c[0], c[1]);
    for (let k = 1; k < n; k++) {
      const x = a[0] + ((c[0] - a[0]) * k) / n, y = a[1] + ((c[1] - a[1]) * k) / n;
      if (!allowedAt(x, y)) return false;
      const e = engagement(x, y);
      if (e > eT || (e > 0 && L * (1 - k / n) > r)) return false;
    }
    return true;
  };
  const goTo = (q, zq = z) => {
    // the free part of a return move runs at the transition feed (cut data of the operation), the last bit into
    // the material at the cutting feed
    const fl = tool.transitionFeed ?? tool.feed;
    const freeTo = (a, c) => {
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]), keep = r + 2 * res;
      if (fl !== tool.feed && L > 2 * keep) { const t = 1 - keep / L; feedTo(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, zq, fl); }
      feedTo(c[0], c[1], zq, tool.feed);
    };
    if (atDepth && linkClear(pos, q)) { freeTo(pos, q); return; }
    // back to where the last pass started (free: just cut), then the short step to the new start
    if (atDepth && ref && pathClear(pos, ref) && engagement(ref[0], ref[1]) === 0 && linkClear(ref, q)) { feedTo(ref[0], ref[1], zq, fl); feedTo(q[0], q[1], zq, tool.feed); return; }
    // come down in free space next to the start, if there is some
    let fp = null, fd = Infinity;
    const [qi, qj] = cell(q[0], q[1]), w = Math.ceil((2.5 * r) / res);
    for (let dj = -w; dj <= w; dj += 2) for (let di = -w; di <= w; di += 2) {
      const ii = qi + di, jj = qj + dj;
      if (ii < 0 || jj < 0 || ii >= g.nx || jj >= g.ny || !allow[jj * g.nx + ii] || phi[jj * g.nx + ii] * res < r + res) continue;
      const d = di * di + dj * dj;
      if (d < fd && linkClear([cx(ii), cy(jj)], q)) { fd = d; fp = [cx(ii), cy(jj)]; }
    }
    const dn = fp || q;
    P.moveAbove(dn[0], dn[1]);
    if (zFrom < P.clear) P.rapid(dn[0], dn[1], zFrom);
    P.feed(dn[0], dn[1], z, tool.plunge);
    if (fp) feedTo(q[0], q[1], z, tool.feed);
    atDepth = true;
  };
  // "Horizontaler Ein-/Ausfahrradius": a pass is entered and left on a quarter arc that meets it in its own
  // direction and runs through what is already cut (tried on both sides, then with half the radius; where neither
  // fits the pass starts and ends as without). "Vertikaler Ein-/Ausfahrradius": the arc out also rises by this
  // amount, the way to the next pass stays that much above the floor and the arc in comes down again.
  const NL = 6;
  const arcPts = (p, d, s, R, a0, a1) => Array.from({ length: NL + 1 }, (_, i) => {
    const th = a0 + ((a1 - a0) * i) / NL, c = 1 - Math.cos(th), sn = Math.sin(th);
    return [p[0] + R * (-d[1] * s * c + d[0] * sn), p[1] + R * (d[0] * s * c + d[1] * sn)];
  });
  const dirOf = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return L > 1e-9 ? [(b[0] - a[0]) / L, (b[1] - a[1]) / L] : null; };
  const leadArc = (p, d, isIn) => {
    if (!(leadR > 0) || !d) return null;
    const eT = isIn ? engagement(p[0], p[1]) : 0;
    for (const R of [leadR, leadR / 2]) for (const s of [1, -1]) {
      const pts = isIn ? arcPts(p, d, s, R, -Math.PI / 2, 0) : arcPts(p, d, s, R, 0, Math.PI / 2);
      if ((isIn ? pts.slice(0, -1) : pts.slice(1)).every(([x, y], i) => allowedAt(x, y) && engagement(x, y) <= (isIn && i > 0 ? eT : 0))) return pts;
    }
    return null;
  };
  // closed pocket: helix at the widest place inside the material
  let preUsed = false;
  const centreEntry = () => {
    // "Vorbohrpositionen": straight down in a hole drilled before instead of the helix
    const pre = !preUsed && predrill ? predrill.find(q => allowedAt(q[0], q[1])) : null;
    if (pre) {
      preUsed = true;
      P.moveAbove(pre[0], pre[1]);
      if (zFrom < P.clear) P.rapid(pre[0], pre[1], zFrom);
      P.feed(pre[0], pre[1], z, tool.plunge);
      clearDisc(pre[0], pre[1]);
      pos = [pre[0], pre[1]]; atDepth = true;
      return true;
    }
    let best = -1, bd = 0;
    for (let k = 0; k < N; k++) if (mat[k] && allow[k] && dA2[k] > bd) { bd = dA2[k]; best = k; }
    if (best < 0) return false;
    // several places are equally wide (a long pocket): the one in their middle
    let sx = 0, sy = 0, cnt = 0;
    const lim = (Math.sqrt(bd) - 1) ** 2;
    for (let k = 0; k < N; k++) if (mat[k] && allow[k] && dA2[k] >= lim) { sx += k % g.nx; sy += Math.floor(k / g.nx); cnt++; }
    sx /= cnt; sy /= cnt;
    let md = Infinity;
    for (let k = 0; k < N; k++) if (mat[k] && allow[k] && dA2[k] >= lim) { const d = (k % g.nx - sx) ** 2 + (Math.floor(k / g.nx) - sy) ** 2; if (d < md) { md = d; best = k; } }
    bd = dA2[best];
    const room = Math.sqrt(bd) * res - res;
    const rh = Math.min(0.45 * tool.dia, 0.3 * tool.dia + 0.5, room);
    if (rh < 0.15 * tool.dia) return false;
    const x = cx(best % g.nx), y = cy(Math.floor(best / g.nx));
    helix(x, y, rh);
    pos = [x, y]; atDepth = true;
    return true;
  };
  const matLeft = () => { let n = 0; for (let k = 0; k < N; k++) n += mat[k]; return n; };

  let afterHelix = false, stalled = 0, left = matLeft(), nLead = 0;
  for (let entries = 0, passes = 0; entries < 400 && passes < 20000 && left > 0;) {
    const pass = nextPass();
    if (pass) {
      passes++;
      const li = pass.pts.length > 1 ? leadArc(pass.pts[0], dirOf(pass.pts[0], pass.pts[1]), true) : null;
      goTo(li ? li[0] : pass.pts[0], li && leadV > 0 ? z + leadV : z);
      if (li) {
        const zs = P.p.z;
        li.slice(1).forEach(([x, y], i) => { feedTo(x, y, i === NL - 1 ? z : z + (zs - z) * (1 - Math.sin(((i + 1) / NL) * (Math.PI / 2))), tool.leadInFeed ?? tool.feed); clearDisc(x, y); });
        nLead++;
      }
      clearDisc(pass.pts[0][0], pass.pts[0][1]);
      for (let i = 1; i < pass.pts.length; i++) { feedTo(pass.pts[i][0], pass.pts[i][1], z, tool.feed); clearDisc(pass.pts[i][0], pass.pts[i][1]); }
      ref = pass.pts[0];
      pos = pass.pts[pass.pts.length - 1];
      const lo = pass.pts.length > 1 ? leadArc(pos, dirOf(pass.pts[pass.pts.length - 2], pos), false) : null;
      if (lo) {
        lo.slice(1).forEach(([x, y], i) => feedTo(x, y, z + leadV * (1 - Math.cos(((i + 1) / NL) * (Math.PI / 2))), tool.leadOutFeed ?? tool.feed));
        pos = lo[NL];
      }
      afterHelix = false;
      const now = matLeft();
      stalled = now < left ? 0 : stalled + 1;
      left = now;
      if (stalled < 2) continue;
    } else if (!afterHelix && centreEntry()) { afterHelix = true; ref = null; left = matLeft(); continue; }
    // no pass fits here: advance in small steps
    afterHelix = false; stalled = 0;
    entries++;
    const en = findEntry(pos);
    if (!en) break;
    const [ex, ey] = en.p;
    if (atDepth && pathClear(pos, en.p)) feedTo(ex, ey, z, tool.feed);
    else if (en.frac < 0.04) {
      // mostly air or already cleared: straight down
      P.moveAbove(ex, ey);
      if (zFrom < P.clear) P.rapid(ex, ey, zFrom);
      P.feed(ex, ey, z, tool.plunge);
    } else {
      let rh = Math.min(0.45 * tool.dia, 0.3 * tool.dia + 0.5);
      const fits = R => Array.from({ length: 12 }, (_, k) => [ex + R * Math.cos((k * Math.PI) / 6), ey + R * Math.sin((k * Math.PI) / 6)]).every(([x, y]) => allowedAt(x, y));
      while (rh > 0.1 * tool.dia && !fits(rh)) rh *= 0.7;
      if (fits(rh)) helix(ex, ey, rh);
      else { P.moveAbove(ex, ey); P.feed(ex, ey, z, tool.plunge); }
    }
    atDepth = true;
    pos = [ex, ey];
    clearDisc(ex, ey);

    // initial heading: towards the material around the entry
    let hx = 0, hy = 0;
    const [ci, cj] = cell(ex, ey);
    const q = Math.ceil(rc * 2);
    for (let dj = -q; dj <= q; dj++) for (let di = -q; di <= q; di++) {
      const ii = ci + di, jj = cj + dj;
      if (ii >= 0 && jj >= 0 && ii < g.nx && jj < g.ny && mat[jj * g.nx + ii]) { hx += di; hy += dj; }
    }
    let heading = Math.atan2(hy, hx);
    let idle = 0;
    for (let s = 0; s < 200000; s++) {
      let best = null, fallback = null;
      for (let k = 0; k < NA; k++) {
        const rel = ((-100 + (200 * k) / (NA - 1)) * Math.PI) / 180;
        const ang = heading + (climb ? rel : -rel);
        const nx = pos[0] + step * Math.cos(ang), ny = pos[1] + step * Math.sin(ang);
        if (!allowedAt(nx, ny)) continue;
        const e = engagement(nx, ny);
        if (e <= target) { if (!best || e > best.e) best = { nx, ny, ang, e }; }
        else if (!fallback || e < fallback.e) fallback = { nx, ny, ang, e };
      }
      const pick = best || fallback;
      if (!pick) break;
      idle = pick.e < target * 0.05 ? idle + 1 : 0;
      if (idle > 8) break;
      feedTo(pick.nx, pick.ny, z, tool.feed);
      clearDisc(pick.nx, pick.ny);
      pos = [pick.nx, pick.ny];
      heading = pick.ang;
    }
    ref = null;
    left = matLeft();
  }

  if (finishPass) {
    // one pass along the boundary removes the scallops left between adaptive loops
    for (const path of allowed) {
      const loop = path.map(q => [q.X / S, q.Y / S]);
      if (loop.length < 3) continue;
      let bi = 0, bd = Infinity;
      loop.forEach(([x, y], i) => { const d = (x - pos[0]) ** 2 + (y - pos[1]) ** 2; if (d < bd) { bd = d; bi = i; } });
      const L = loop.slice(bi).concat(loop.slice(0, bi));
      const seq = climb ? L : [L[0], ...L.slice(1).reverse()];
      if (pathClear(pos, seq[0])) feedTo(seq[0][0], seq[0][1], z, tool.feed);
      else { P.moveAbove(seq[0][0], seq[0][1]); P.feed(seq[0][0], seq[0][1], z, tool.plunge); }
      for (const [x, y] of seq.slice(1)) feedTo(x, y, z, tool.feed);
      feedTo(seq[0][0], seq[0][1], z, tool.feed);
      pos = seq[0];
    }
  }
  P.retract();
  return { leads: nLead };
}
