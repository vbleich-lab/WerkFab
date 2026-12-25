// Adaptive clearing. The remaining material is kept twice: as polygons and on a grid. The tool works along the
// material front: every pass is the curve on which the tool takes the wanted radial width off the front – the front
// offset outwards by radius − width, cut to the allowed region. Along a straight front that is a straight line,
// around a corner an arc. Passes run in the chosen cutting direction, with a return move through the cleared area in
// between. In a closed pocket the tool enters with a helix at the widest place and widens it ring by ring. The grid
// answers how much material lies under the tool (return moves, entries). Where no pass fits (narrow slots) the tool
// advances in small steps and at every step picks the heading whose newly removed area matches the target.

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
export function adaptiveLevel(P, { allowed, material, z, zFrom, tool, ae, rampDeg = 2, climb = true, finishPass = true, predrill = null, leadR = 0, leadV = 0, lift = 0, both = false, minCutRadius = 0, helixDia = 0, slotWidth = 0, maxStay = 0, stayClear = 0, stayLevel = 100, linkFeed = 0, taperDeg = 0, minRampDia = 0, rampMaxStep = 0, helixClear = 0, noHelix = false }) {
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
  const allowS = shrink(allowed, res * Math.SQRT1_2);
  const allow = rasterize(allowS, g);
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
  const engOf = mat => (x, y) => {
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
  const engagement = engOf(mat);
  // the material at the start of the level: the pass along the outline only runs where there was some
  const mat0 = mat.slice(), engagement0 = engOf(mat0);
  // clear slightly more than the radius so sub-cell slivers do not survive
  const clearDisc = (x, y, R = r) => { visitDisc(x, y, R + 0.5 * res, k => { mat[k] = 0; }); };
  const cutSeg = (a, c) => {
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / (2 * res)));
    for (let k = 1; k <= n; k++) clearDisc(a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n);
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

  const helix = (cx, cy, rh0) => {
    // "Rampenverjüngungswinkel": the helix narrows on the way down, at most to the "Minimaler Rampendurchmesser"
    const rMin = Math.min(rh0, minRampDia > 0 ? minRampDia / 2 : 0.15 * tool.dia);
    const rAt = zz => (taperDeg > 0 ? Math.max(rMin, rh0 - (zFrom - zz) * Math.tan(taperDeg * (Math.PI / 180))) : rh0);
    const rh = rAt(z);
    if (taperDeg > 0) {
      const circ0 = 2 * Math.PI * rh0, drop0 = Math.min(rampMaxStep > 0 ? rampMaxStep : Infinity, circ0 * Math.tan(Math.max(0.5, rampDeg) * (Math.PI / 180)));
      let zz = zFrom, a = 0;
      P.moveAbove(cx + rh0, cy);
      P.rapid(cx + rh0, cy, zFrom);
      const dir = climb ? 1 : -1;
      while (zz > z + 1e-6) for (let k = 1; k <= 36 && zz > z + 1e-6; k++) {
        a += (dir * 2 * Math.PI) / 36;
        zz = Math.max(z, zz - (drop0 * rAt(zz)) / rh0 / 36);
        P.feed(cx + rAt(zz) * Math.cos(a), cy + rAt(zz) * Math.sin(a), zz, tool.plunge);
      }
      for (let k = 1; k <= 36; k++) { a += (dir * 2 * Math.PI) / 36; P.feed(cx + rh * Math.cos(a), cy + rh * Math.sin(a), z, tool.feed); }
      P.feed(cx, cy, z, tool.feed);
      clearDisc(cx, cy, r + rh);
      swept([[cx, cy]], r + rh);
      return;
    }
    const circ = 2 * Math.PI * rh;
    // "Maximale Rampentiefenzustellung": at most this far down in one turn
    const drop = Math.min(rampMaxStep > 0 ? rampMaxStep : Infinity, circ * Math.tan(Math.max(0.5, rampDeg) * (Math.PI / 180)));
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
    swept([[cx, cy]], r + rh);
  };

  // entry next to the nearest remaining material, as far in the cleared area as possible
  const findEntry = pos => {
    for (let guard = 0; guard < 2000; guard++) {
      let best = -1, bd = Infinity;
      for (let k = 0; k < N; k++) {
        if (!mat[k] || fin[k]) continue;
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
  const L = globalThis.ClipperLib;
  const offP = (paths, d, open = false) => {
    if (!paths.length) return [];
    const co = new L.ClipperOffset(2, 0.005 * S), out = new L.Paths();
    co.AddPaths(paths, L.JoinType.jtRound, open ? L.EndType.etOpenRound : L.EndType.etClosedPolygon);
    co.Execute(out, d * S);
    return out;
  };
  const boolP = (a, b, type, fill = L.PolyFillType.pftNonZero) => {
    const c = new L.Clipper(), out = new L.Paths();
    c.AddPaths(a, L.PolyType.ptSubject, true);
    if (b.length) c.AddPaths(b, L.PolyType.ptClip, true);
    c.Execute(type, out, fill, L.PolyFillType.pftNonZero);
    return out;
  };
  // the material the tool can reach, as polygons; what the tool sweeps is taken off before the next pass is laid
  let matP = boolP(boolP(material, [], L.ClipType.ctUnion, L.PolyFillType.pftEvenOdd), offP(boolP(allowed, [], L.ClipType.ctUnion, L.PolyFillType.pftEvenOdd), r), L.ClipType.ctIntersection);
  const pend = [];
  function swept(pts, R = r) {
    if (pts.length === 1) {
      // fine enough that the rings growing out of this circle stay round
      const p = [], n = Math.max(48, Math.ceil(Math.PI / Math.acos(1 - 0.002 / R)));
      for (let k = 0; k < n; k++) p.push({ X: Math.round((pts[0][0] + R * Math.cos((2 * k * Math.PI) / n)) * S), Y: Math.round((pts[0][1] + R * Math.sin((2 * k * Math.PI) / n)) * S) });
      pend.push(p);
    } else if (pts.length > 1) pend.push(...offP([pts.map(q => ({ X: Math.round(q[0] * S), Y: Math.round(q[1] * S) }))], R, true));
  }
  const settle = () => {
    if (!pend.length) return;
    matP = boolP(matP, pend, L.ClipType.ctDifference);
    pend.length = 0;
    // slivers thinner than a few hundredths are no material
    // (and no edges of a few thousandths: offset far, their direction is noise)
    matP = L.Clipper.CleanPolygons(offP(offP(matP, -0.03), 0.03), 0.002 * S).filter(q => q.length > 2);
  };
  const lineLen = pts => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; };
  const matAt = (x, y) => { const [i, j] = cell(x, y); return i >= 0 && j >= 0 && i < g.nx && j < g.ny ? mat[j * g.nx + i] : 0; };
  // material on the right of the travel direction = climb milling (spindle turning clockwise); a line beside
  // which the grid knows no material is no pass (null)
  const orient = (pts, lv) => {
    let sum = 0, hits = 0;
    const total = lineLen(pts), n = Math.max(6, Math.min(40, Math.ceil(total / (4 * res))));
    let i = 1, acc = 0;
    for (let s = 0; s < n; s++) {
      const want = ((s + 0.5) / n) * total;
      let sl = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      while (i < pts.length - 1 && acc + sl < want) { acc += sl; i++; sl = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); }
      if (sl < 1e-9) continue;
      const a = pts[i - 1], c = pts[i], t = Math.min(1, Math.max(0, (want - acc) / sl)), dx = (c[0] - a[0]) / sl, dy = (c[1] - a[1]) / sl;
      const mx = a[0] + (c[0] - a[0]) * t, my = a[1] + (c[1] - a[1]) * t;
      for (const o of [lv + res, lv + 2 * res]) {
        const rt = matAt(mx + dy * o, my - dx * o), lf = matAt(mx - dy * o, my + dx * o);
        sum += rt - lf; hits += rt + lf;
      }
    }
    if (!hits) return null;
    return (sum >= 0) === climb ? pts : pts.slice().reverse();
  };
  const minLen = Math.max(3 * res, 0.25 * r);
  // inside corners of a pass are rounded with this radius (the tool does not stop and turn in the material)
  const rr = minCutRadius > 0 ? Math.min(minCutRadius, r) : Math.min(ae, 0.25 * r);
  let ref = null;
  // undefined: no slot yet; polygons: the passes stay inside them; null: the slot is done
  let focus;
  const candidates = lv => {
    settle();
    if (!matP.length) return [];
    const loops = offP(L.Clipper.CleanPolygons(offP(matP, lv + rr), 0.002 * S).filter(q => q.length > 2), -rr).filter(lp => lp.length > 2);
    if (!loops.length) return [];
    const c = new L.Clipper(), tree = new L.PolyTree();
    for (const lp of loops) c.AddPath(lp.concat([lp[0]]), L.PolyType.ptSubject, false);
    c.AddPaths(focus || allowS, L.PolyType.ptClip, true);
    c.Execute(L.ClipType.ctIntersection, tree, L.PolyFillType.pftNonZero, L.PolyFillType.pftEvenOdd);
    const parts = L.Clipper.OpenPathsFromPolyTree(tree).filter(p => p.length > 1);
    // a loop cut by the outline comes back in pieces; the two at its first point belong together
    const key = q => q.X + ',' + q.Y, seams = new Map(loops.map(lp => [key(lp[0]), []]));
    const out = [];
    for (const p of parts) {
      const a = seams.get(key(p[0])), b = seams.get(key(p[p.length - 1]));
      if (a && a === b) { out.push({ p, closed: true }); continue; }
      if (a) a.push([p, 0]); else if (b) b.push([p, 1]); else out.push({ p, closed: false });
    }
    for (const list of seams.values()) {
      if (list.length === 2) {
        // first piece ends at the seam, second starts there
        const A = list[0][1] ? list[0][0] : list[0][0].slice().reverse(), B = list[1][1] ? list[1][0].slice().reverse() : list[1][0];
        out.push({ p: A.concat(B.slice(1)), closed: false });
      } else for (const [p] of list) out.push({ p, closed: false });
    }
    const res2 = [];
    for (const o of out) {
      const raw = o.p.map(q => [q.X / S, q.Y / S]);
      if (raw.length < 2 || lineLen(raw) < minLen) continue;
      const pts = orient(raw, lv);
      if (pts) res2.push({ pts, closed: o.closed });
    }
    return res2;
  };
  // the next pass: the one that starts nearest to where the last one started (so one area is finished before the
  // tool moves on); a closed pass starts at its nearest point
  const pickNear = list => {
    // "Beide Richtungen": the next pass starts where the last one ended, cut the other way round
    const from = both ? pos : ref || pos;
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
        if (both) { const e = c.pts[c.pts.length - 1], d2 = (e[0] - from[0]) ** 2 + (e[1] - from[1]) ** 2; if (d2 < bd) { bd = d2; best = { ...c, pts: c.pts.slice().reverse(), rev: true }; } }
      }
    }
    return best;
  };
  const nextPass = () => {
    for (const lv of [d0, (d0 + r) / 2]) {
      if (lv >= r - 0.5 * res) continue;
      let best = pickNear(candidates(lv));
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
  // what the pass along the outline takes with it at no more than the wanted width does not have to be cleared
  // before: these cells do not count as left
  const fin = new Uint8Array(N);
  const outline = [];
  if (finishPass) for (const path of allowed) for (let i = 0; i < path.length; i++) {
    const a = path[i], c = path[(i + 1) % path.length], ax = a.X / S, ay = a.Y / S, bx = c.X / S, by = c.Y / S;
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (2 * res)));
    for (let k = 0; k < n; k++) outline.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  const finLim = (() => { const a = Math.min(r, ae + res), u = 1 - a / r; return (disc.length * (Math.acos(u) - u * Math.sqrt(1 - u * u))) / Math.PI; })();
  const markFin = () => { fin.fill(0); for (const [x, y] of outline) if (engagement(x, y) <= finLim) visitDisc(x, y, r, k => { fin[k] = 1; }); };
  const coreLeft = () => { let n = 0; for (let k = 0; k < N; k++) n += mat[k] & (fin[k] ^ 1); return n; };
  // a move at depth to the start of a pass: free on the way, into the material only at the very end
  const linkClear = (a, c) => {
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const n = Math.max(1, Math.ceil(L / res)), eT = engagement(c[0], c[1]);
    for (let k = 1; k < n; k++) {
      const x = a[0] + ((c[0] - a[0]) * k) / n, y = a[1] + ((c[1] - a[1]) * k) / n;
      if (!allowedAt(x, y) || ((L * k) / n > r + stayClear && L * (1 - k / n) > r + stayClear && !wallOk(x, y))) return false;
      const e = engagement(x, y);
      if (e > eT || (e > 0 && L * (1 - k / n) > r)) return false;
    }
    return true;
  };
  // no material within the radius and a cell more: the tool can come down here
  const freeAt = (x, y) => { let n = 0; visitDisc(x, y, r + res, k => { n += mat[k]; }); return n === 0; };
  // a return move as a curve: it leaves the end of a pass towards the cleared side, swings round and meets the next
  // pass in its direction ("Abhebhöhe": lifted by that much on the way, down again before it reaches the material).
  // Null where such a curve would touch material or leave the allowed region: then the straight ways below are used.
  let lastDir = null, lastRev = false;
  // how far the tool may travel at depth: the entered distance, scaled by the level (50 % = as entered, 100 % = no limit)
  const stayLimit = stayLevel >= 100 ? (maxStay > 0 ? maxStay : Infinity) : stayLevel <= 0 ? 0 : (maxStay > 0 ? maxStay : 20 * tool.dia) * (stayLevel / 50);
  // "Minimaler Flächenkontaktabstand": at depth the tool keeps this far from the walls (not at the ends of the way)
  const wallOk = (x, y) => { if (!(stayClear > 0)) return true; const [i, j] = cell(x, y); return i >= 0 && j >= 0 && i < g.nx && j < g.ny && Math.sqrt(dA2[j * g.nx + i]) * res >= stayClear; };
  const sideOf = (d, rev) => (climb !== !!rev ? [-d[1], d[0]] : [d[1], -d[0]]);
  const curveTo = (a, d0, c, d1, rev1) => {
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (L < 4 * res || (!d0 && !d1)) return null;
    const eT = engagement(c[0], c[1]), n0 = d0 && sideOf(d0, lastRev), n1 = d1 && sideOf(d1, rev1), q = Math.SQRT1_2;
    const outs = d0 ? [[(n0[0] + d0[0]) * q, (n0[1] + d0[1]) * q], n0] : [[0, 0]];
    const ins = d1 ? [[(n1[0] - d1[0]) * q, (n1[1] - d1[1]) * q], n1] : [[0, 0]];
    for (const k of [Math.min(0.5 * L, 1.5 * r), Math.min(0.3 * L, 0.7 * r)]) for (let v = 0; v < 2; v++) {
      const o = outs[Math.min(v, outs.length - 1)], i = ins[Math.min(v, ins.length - 1)];
      const p1 = [a[0] + o[0] * k, a[1] + o[1] * k], p2 = [c[0] + i[0] * k, c[1] + i[1] * k];
      const n = Math.max(8, Math.ceil((L + 2 * k) / (2 * res))), pts = [], cum = [0];
      for (let s = 0; s <= n; s++) {
        const t = s / n, u = 1 - t;
        pts.push([u * u * u * a[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * c[0], u * u * u * a[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * c[1]]);
        if (s) cum.push(cum[s - 1] + Math.hypot(pts[s][0] - pts[s - 1][0], pts[s][1] - pts[s - 1][1]));
      }
      const tot = cum[n];
      let ok = true;
      for (let s = 1; s < n && ok; s++) {
        const [x, y] = pts[s];
        if (!allowedAt(x, y) || (cum[s] > r + stayClear && tot - cum[s] > r + stayClear && !wallOk(x, y))) { ok = false; break; }
        const e = engagement(x, y);
        if (e > eT || (e > 0 && tot - cum[s] > r)) ok = false;
      }
      if (ok) return { pts, cum, tot };
    }
    return null;
  };
  const goTo = (q, zq = z, d1 = null, rev1 = false) => {
    // the free part of a return move runs at the transition feed (cut data of the operation), the last bit into
    // the material at the cutting feed
    const fl = linkFeed > 0 ? linkFeed : tool.transitionFeed ?? tool.feed;
    const freeTo = (a, c) => {
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]), keep = r + 2 * res;
      if (fl !== tool.feed && L > 2 * keep) { const t = 1 - keep / L; feedTo(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, zq, fl); }
      feedTo(c[0], c[1], zq, tool.feed);
    };
    // "Maximaler Flächenkontaktabstand" and "Werkzeug unten halten": a way longer than that goes over the top
    const far = Math.hypot(q[0] - pos[0], q[1] - pos[1]) > stayLimit;
    const cv = atDepth && !far ? curveTo(pos, lastDir, q, d1, rev1) : null;
    if (cv) {
      const keep = r + 2 * res, up = Math.min(r, cv.tot / 4), zl = cv.tot > 2 * keep + 2 * up ? zq + lift : zq;
      for (let s = 1; s < cv.pts.length; s++) {
        const d = cv.cum[s], rem = cv.tot - d;
        const zz = zl === zq ? zq : d < up ? zq + (lift * d) / up : rem > keep + up ? zl : rem > keep ? zq + (lift * (rem - keep)) / up : zq;
        feedTo(cv.pts[s][0], cv.pts[s][1], zz, rem >= keep - 1e-9 ? fl : tool.feed);
      }
      return;
    }
    if (atDepth && !far && linkClear(pos, q)) { freeTo(pos, q); return; }
    // back to where the last pass started (free: just cut), then the short step to the new start
    if (atDepth && !far && ref && pathClear(pos, ref) && engagement(ref[0], ref[1]) === 0 && linkClear(ref, q)) { feedTo(ref[0], ref[1], zq, fl); feedTo(q[0], q[1], zq, tool.feed); return; }
    // come down in free space next to the start, if there is some
    let fp = null, fd = Infinity;
    const [qi, qj] = cell(q[0], q[1]), w = Math.ceil((2.5 * r) / res);
    for (let dj = -w; dj <= w; dj += 2) for (let di = -w; di <= w; di += 2) {
      const ii = qi + di, jj = qj + dj;
      if (ii < 0 || jj < 0 || ii >= g.nx || jj >= g.ny || !allow[jj * g.nx + ii] || !freeAt(cx(ii), cy(jj))) continue;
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
      clearDisc(pre[0], pre[1]); swept([pre]);
      pos = [pre[0], pre[1]]; atDepth = true;
      return true;
    }
    // without "Kavitäten bearbeiten" nothing is entered from above: only what can be reached from the side is cut
    if (noHelix) return false;
    let best = -1, bd = 0;
    for (let k = 0; k < N; k++) if (mat[k] && allow[k] && !fin[k] && dA2[k] > bd) { bd = dA2[k]; best = k; }
    if (best < 0) return false;
    // several places are equally wide (a long pocket): the one in their middle
    let sx = 0, sy = 0, cnt = 0;
    const lim = (Math.sqrt(bd) - 1) ** 2;
    for (let k = 0; k < N; k++) if (mat[k] && allow[k] && !fin[k] && dA2[k] >= lim) { sx += k % g.nx; sy += Math.floor(k / g.nx); cnt++; }
    sx /= cnt; sy /= cnt;
    let md = Infinity;
    for (let k = 0; k < N; k++) if (mat[k] && allow[k] && !fin[k] && dA2[k] >= lim) { const d = (k % g.nx - sx) ** 2 + (Math.floor(k / g.nx) - sy) ** 2; if (d < md) { md = d; best = k; } }
    bd = dA2[best];
    const room = Math.sqrt(bd) * res - res - Math.max(0, helixClear);
    // "Helix-Rampendurchmesser": the diameter of the circle the tool centre runs on
    const rh = helixDia > 0 ? Math.min(helixDia / 2, room) : Math.min(0.45 * tool.dia, 0.3 * tool.dia + 0.5, room);
    if (rh < (minRampDia > 0 ? minRampDia / 2 - 1e-9 : 0.15 * tool.dia)) return false;
    const x = cx(best % g.nx), y = cy(Math.floor(best / g.nx));
    helix(x, y, rh);
    pos = [x, y]; atDepth = true;
    // "Nut-Freiräumen": first a slot through the entry along the longer side of the area, then outwards from it
    if (slotWidth > 0 && focus === undefined) {
      const hw = Math.max(slotWidth / 2 - r, 2 * res), big = (b.x1 - b.x0) + (b.y1 - b.y0) + 4 * r, hor = b.x1 - b.x0 >= b.y1 - b.y0;
      const rect = hor ? [[x - big, y - hw], [x + big, y - hw], [x + big, y + hw], [x - big, y + hw]] : [[x - hw, y - big], [x + hw, y - big], [x + hw, y + big], [x - hw, y + big]];
      focus = boolP(allowS, [rect.map(q => ({ X: Math.round(q[0] * S), Y: Math.round(q[1] * S) }))], L.ClipType.ctIntersection);
      if (!focus.length) focus = null;
    }
    return true;
  };
  const matLeft = () => { let n = 0; for (let k = 0; k < N; k++) n += mat[k]; return n; };

  let afterHelix = false, stalled = 0, left = matLeft(), nLead = 0;
  for (let entries = 0, passes = 0; entries < 400 && passes < 20000 && left > 0;) {
    const pass = nextPass();
    if (pass) {
      passes++;
      const li = pass.pts.length > 1 ? leadArc(pass.pts[0], dirOf(pass.pts[0], pass.pts[1]), true) : null;
      goTo(li ? li[0] : pass.pts[0], li && leadV > 0 ? z + leadV : z, li ? dirOf(li[0], li[1]) : pass.pts.length > 1 ? dirOf(pass.pts[0], pass.pts[1]) : null, pass.rev);
      if (li) {
        const zs = P.p.z;
        li.slice(1).forEach(([x, y], i) => { feedTo(x, y, i === NL - 1 ? z : z + (zs - z) * (1 - Math.sin(((i + 1) / NL) * (Math.PI / 2))), tool.leadInFeed ?? tool.feed); clearDisc(x, y); });
        swept(li);
        nLead++;
      }
      clearDisc(pass.pts[0][0], pass.pts[0][1]);
      for (let i = 1; i < pass.pts.length; i++) { feedTo(pass.pts[i][0], pass.pts[i][1], z, tool.feed); cutSeg(pass.pts[i - 1], pass.pts[i]); }
      swept(pass.pts);
      ref = pass.pts[0];
      pos = pass.pts[pass.pts.length - 1];
      const lo = pass.pts.length > 1 ? leadArc(pos, dirOf(pass.pts[pass.pts.length - 2], pos), false) : null;
      if (lo) {
        lo.slice(1).forEach(([x, y], i) => feedTo(x, y, z + leadV * (1 - Math.cos(((i + 1) / NL) * (Math.PI / 2))), tool.leadOutFeed ?? tool.feed));
        pos = lo[NL];
      }
      lastRev = !!pass.rev;
      lastDir = lo ? dirOf(lo[NL - 1], lo[NL]) : pass.pts.length > 1 ? dirOf(pass.pts[pass.pts.length - 2], pos) : null;
      afterHelix = false;
      const now = matLeft();
      stalled = now < left ? 0 : stalled + 1;
      left = now;
      if (stalled < 2) continue;
    } else {
      if (focus) { focus = null; continue; }
      if (finishPass) { markFin(); if (!coreLeft()) break; }
      if (!afterHelix && centreEntry()) { afterHelix = true; ref = null; lastDir = null; left = matLeft(); continue; }
    }
    // no pass fits here: advance in small steps
    afterHelix = false; stalled = 0;
    entries++;
    const en = findEntry(pos);
    if (!en) break;
    const [ex, ey] = en.p;
    if (atDepth && pathClear(pos, en.p)) feedTo(ex, ey, z, tool.feed);
    else if (noHelix && en.frac > 1e-6) break;
    else if (en.frac < 0.04) {
      // mostly air or already cleared: straight down
      P.moveAbove(ex, ey);
      if (zFrom < P.clear) P.rapid(ex, ey, zFrom);
      P.feed(ex, ey, z, tool.plunge);
    } else if (noHelix) break;
    else {
      let rh = Math.min(0.45 * tool.dia, 0.3 * tool.dia + 0.5);
      const fits = R => Array.from({ length: 12 }, (_, k) => [ex + R * Math.cos((k * Math.PI) / 6), ey + R * Math.sin((k * Math.PI) / 6)]).every(([x, y]) => allowedAt(x, y));
      while (rh > 0.1 * tool.dia && !fits(rh)) rh *= 0.7;
      if (fits(rh)) helix(ex, ey, rh);
      else { P.moveAbove(ex, ey); P.feed(ex, ey, z, tool.plunge); }
    }
    atDepth = true;
    pos = [ex, ey];
    clearDisc(ex, ey);
    const trail = [[ex, ey]];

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
      trail.push([pick.nx, pick.ny]);
      pos = [pick.nx, pick.ny];
      heading = pick.ang;
    }
    swept(trail);
    ref = null; lastDir = null;
    left = matLeft();
  }

  if (finishPass) {
    // one pass along the boundary removes the scallops left between adaptive loops. It runs only where there was
    // material within reach at the start of the level: beside the stock, and where the stock ends at the part,
    // nothing is cut.
    const some = 2 * Math.sqrt(2 * r * res) / res; // cells of a strip one cell thick under the tool
    const toStart = q => {
      if (atDepth && pathClear(pos, q)) feedTo(q[0], q[1], z, tool.feed);
      else { P.moveAbove(q[0], q[1]); if (zFrom < P.clear) P.rapid(q[0], q[1], zFrom); P.feed(q[0], q[1], z, tool.plunge); atDepth = true; }
    };
    for (const path of allowed) {
      const loop = path.map(q => [q.X / S, q.Y / S]);
      if (loop.length < 3) continue;
      let bi = 0, bd = Infinity;
      loop.forEach(([x, y], i) => { const d = (x - pos[0]) ** 2 + (y - pos[1]) ** 2; if (d < bd) { bd = d; bi = i; } });
      const L0 = loop.slice(bi).concat(loop.slice(0, bi));
      const seq = climb ? L0 : [L0[0], ...L0.slice(1).reverse()];
      // the loop in short steps, each marked: was there material under the tool here?
      const pts = [], need = [];
      for (let k = 0; k < seq.length; k++) {
        const a = seq[k], c = seq[(k + 1) % seq.length], n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / (2 * res)));
        for (let q = 0; q < n; q++) { const p = [a[0] + ((c[0] - a[0]) * q) / n, a[1] + ((c[1] - a[1]) * q) / n]; pts.push(p); need.push(engagement0(p[0], p[1]) >= some && (!noHelix || engagement(p[0], p[1]) < 0.5 * engagement0(p[0], p[1]))); }
      }
      const nN = need.reduce((a, v) => a + (v ? 1 : 0), 0);
      if (!nN) continue;
      if (nN === pts.length) {
        toStart(seq[0]);
        for (const [x, y] of seq.slice(1)) feedTo(x, y, z, tool.feed);
        feedTo(seq[0][0], seq[0][1], z, tool.feed);
        pos = seq[0];
        continue;
      }
      // stretches with material, each a little longer at both ends
      const n = pts.length, ext = Math.max(1, Math.ceil(r / (2 * res)));
      let s0 = 0;
      while (need[s0]) s0++; // a point without material: the stretches do not wrap around it
      for (let k = 1; k <= n;) {
        if (!need[(s0 + k) % n]) { k++; continue; }
        let e = k;
        while (e + 1 <= n && need[(s0 + e + 1) % n]) e++;
        const a = Math.max(1, k - ext), b = Math.min(n - 1, e + ext);
        if (e - k >= 1) {
          toStart(pts[(s0 + a) % n]);
          for (let q = a + 1; q <= b; q++) feedTo(pts[(s0 + q) % n][0], pts[(s0 + q) % n][1], z, tool.feed);
          pos = pts[(s0 + b) % n];
        }
        k = e + 1;
      }
    }
  }
  P.retract();
  return { leads: nLead };
}
