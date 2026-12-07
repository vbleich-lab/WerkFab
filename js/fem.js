// Strength check on a block grid: the body is filled with equal cubes (8-node elements, linear elastic), some
// grid points are held, others carry the load; the displacements come from a conjugate-gradient solution that
// never builds the big matrix. Units: mm, N, MPa. Coarse by nature – a quick look, not a proof of strength.
// Also here: shape optimisation on the same grid (which cubes can go for a given share of the material).

const OFF = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];

// elasticity matrix (6 × 6, engineering shear strains)
function elast(E, nu) {
  const l = (E * nu) / ((1 + nu) * (1 - 2 * nu)), m = E / (2 * (1 + nu)), D = Array.from({ length: 6 }, () => new Float64Array(6));
  for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) D[i][j] = l; D[i][i] = l + 2 * m; D[i + 3][i + 3] = m; }
  return D;
}
// strain–displacement matrix of the cube (side h) at the natural point (x, y, z in -1 … 1)
function bMat(h, x, y, z) {
  const B = Array.from({ length: 6 }, () => new Float64Array(24)), s = 2 / h;
  OFF.forEach((o, a) => {
    const xa = 2 * o[0] - 1, ya = 2 * o[1] - 1, za = 2 * o[2] - 1;
    const dx = (s * xa * (1 + ya * y) * (1 + za * z)) / 8, dy = (s * ya * (1 + xa * x) * (1 + za * z)) / 8, dz = (s * za * (1 + xa * x) * (1 + ya * y)) / 8;
    B[0][3 * a] = dx; B[1][3 * a + 1] = dy; B[2][3 * a + 2] = dz;
    B[3][3 * a] = dy; B[3][3 * a + 1] = dx;
    B[4][3 * a + 1] = dz; B[4][3 * a + 2] = dy;
    B[5][3 * a] = dz; B[5][3 * a + 2] = dx;
  });
  return B;
}
// stiffness of one cube (24 × 24, row by row)
export function hexKe(E, nu, h) {
  const D = elast(E, nu), K = new Float64Array(576), g = 1 / Math.sqrt(3), dJ = (h / 2) ** 3, DB = Array.from({ length: 6 }, () => new Float64Array(24));
  for (const x of [-g, g]) for (const y of [-g, g]) for (const z of [-g, g]) {
    const B = bMat(h, x, y, z);
    for (let i = 0; i < 6; i++) for (let c = 0; c < 24; c++) { let v = 0; for (let k = 0; k < 6; k++) v += D[i][k] * B[k][c]; DB[i][c] = v; }
    for (let r = 0; r < 24; r++) for (let c = 0; c < 24; c++) { let v = 0; for (let k = 0; k < 6; k++) v += B[k][r] * DB[k][c]; K[24 * r + c] += v * dJ; }
  }
  return K;
}

// grid: { nx, ny, nz, h, solid: Uint8Array(nx·ny·nz) }; element (i, j, k) = i + nx·(j + ny·k), node likewise with n + 1
export const nodeId = (g, i, j, k) => i + (g.nx + 1) * (j + (g.ny + 1) * k);
export const elemId = (g, i, j, k) => i + g.nx * (j + g.ny * k);
function elements(g) {
  const list = [];
  for (let k = 0; k < g.nz; k++) for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) if (g.solid[elemId(g, i, j, k)]) list.push([i, j, k]);
  const dof = new Int32Array(list.length * 24), id = new Int32Array(list.length);
  list.forEach(([i, j, k], e) => {
    id[e] = elemId(g, i, j, k);
    OFF.forEach((o, a) => { const n = nodeId(g, i + o[0], j + o[1], k + o[2]); dof[24 * e + 3 * a] = 3 * n; dof[24 * e + 3 * a + 1] = 3 * n + 1; dof[24 * e + 3 * a + 2] = 3 * n + 2; });
  });
  return { dof, id, n: list.length };
}

// Solve K u = f. fixed: Uint8Array per degree of freedom (1 = held), load: Float64Array per degree of freedom,
// scale: stiffness factor per solid element (shape optimisation), u0: start values.
export function solveStatic(g, { E = 210000, nu = 0.3, fixed, load, scale = null, u0 = null, tol = 1e-6, maxIter = 4000 } = {}) {
  const els = elements(g), nd = 3 * (g.nx + 1) * (g.ny + 1) * (g.nz + 1), Ke = hexKe(E, nu, g.h), xe = new Float64Array(24);
  const used = new Uint8Array(nd);
  for (let q = 0; q < els.dof.length; q++) used[els.dof[q]] = 1;
  const free = i => used[i] && !fixed[i];
  const mul = (x, y) => {
    y.fill(0);
    for (let e = 0; e < els.n; e++) {
      const o = 24 * e, s = scale ? scale[e] : 1;
      for (let a = 0; a < 24; a++) xe[a] = x[els.dof[o + a]];
      for (let r = 0; r < 24; r++) { let v = 0; const kr = 24 * r; for (let c = 0; c < 24; c++) v += Ke[kr + c] * xe[c]; y[els.dof[o + r]] += s * v; }
    }
    for (let i = 0; i < nd; i++) if (!free(i)) y[i] = 0;
  };
  const diag = new Float64Array(nd);
  for (let e = 0; e < els.n; e++) { const s = scale ? scale[e] : 1; for (let a = 0; a < 24; a++) diag[els.dof[24 * e + a]] += s * Ke[25 * a]; }
  const u = new Float64Array(nd), r = new Float64Array(nd), z = new Float64Array(nd), p = new Float64Array(nd), Ap = new Float64Array(nd);
  if (u0) for (let i = 0; i < nd; i++) u[i] = free(i) ? u0[i] : 0;
  mul(u, Ap);
  let bn = 0;
  for (let i = 0; i < nd; i++) { const b = free(i) ? load[i] : 0; r[i] = b - Ap[i]; bn += b * b; }
  if (!(bn > 0)) return { u, iters: 0, res: 0, els };
  let rz = 0;
  for (let i = 0; i < nd; i++) { z[i] = diag[i] > 0 ? r[i] / diag[i] : 0; p[i] = z[i]; rz += r[i] * z[i]; }
  let it = 0, rn = Infinity;
  for (; it < maxIter; it++) {
    rn = 0;
    for (let i = 0; i < nd; i++) rn += r[i] * r[i];
    if (rn <= tol * tol * bn) break;
    mul(p, Ap);
    let pAp = 0;
    for (let i = 0; i < nd; i++) pAp += p[i] * Ap[i];
    if (!(pAp > 0)) break;
    const al = rz / pAp;
    let rz2 = 0;
    for (let i = 0; i < nd; i++) { u[i] += al * p[i]; r[i] -= al * Ap[i]; z[i] = diag[i] > 0 ? r[i] / diag[i] : 0; rz2 += r[i] * z[i]; }
    const be = rz2 / rz;
    rz = rz2;
    for (let i = 0; i < nd; i++) p[i] = z[i] + be * p[i];
  }
  return { u, iters: it, res: Math.sqrt(rn / bn), els, Ke };
}

// von Mises stress per solid element (at its centre), MPa → Float64Array in the order of els
export function vonMises(g, sol, { E = 210000, nu = 0.3 } = {}) {
  const D = elast(E, nu), B = bMat(g.h, 0, 0, 0), els = sol.els, out = new Float64Array(els.n), eps = new Float64Array(6), sg = new Float64Array(6);
  for (let e = 0; e < els.n; e++) {
    for (let i = 0; i < 6; i++) { let v = 0; for (let c = 0; c < 24; c++) v += B[i][c] * sol.u[els.dof[24 * e + c]]; eps[i] = v; }
    for (let i = 0; i < 6; i++) { let v = 0; for (let k = 0; k < 6; k++) v += D[i][k] * eps[k]; sg[i] = v; }
    out[e] = Math.sqrt(0.5 * ((sg[0] - sg[1]) ** 2 + (sg[1] - sg[2]) ** 2 + (sg[2] - sg[0]) ** 2) + 3 * (sg[3] ** 2 + sg[4] ** 2 + sg[5] ** 2));
  }
  return out;
}

// Shape optimisation: which cubes carry the load best when only the share volfrac of the material may stay
// (stiffest shape for the given amount; densities between 0 and 1 are pushed apart, neighbours are averaged).
// keep: Uint8Array per element of the grid (1 = must stay). Returns { dens: Float64Array per solid element, els, history,
// stay: Uint8Array per element of the grid – the densest cubes that make up the share (a clear yes or no) }
export function optimise(g, { E = 210000, nu = 0.3, fixed, load, volfrac = 0.4, iters = 30, penal = 3, rmin = 1.5, keep = null, onStep = null } = {}) {
  const els = elements(g), n = els.n, x = new Float64Array(n).fill(volfrac), scale = new Float64Array(n), dc = new Float64Array(n), dcf = new Float64Array(n), xn = new Float64Array(n);
  const at = new Int32Array(g.nx * g.ny * g.nz).fill(-1), ijk = new Int32Array(3 * n);
  for (let e = 0; e < n; e++) { at[els.id[e]] = e; const q = els.id[e]; ijk[3 * e] = q % g.nx; ijk[3 * e + 1] = Math.floor(q / g.nx) % g.ny; ijk[3 * e + 2] = Math.floor(q / (g.nx * g.ny)); }
  const must = e => !!(keep && keep[els.id[e]]);
  for (let e = 0; e < n; e++) if (must(e)) x[e] = 1;
  const R = Math.ceil(rmin) - 1 + 1, history = [], ue = new Float64Array(24);
  let u0 = null, Ke = null;
  for (let it = 0; it < iters; it++) {
    for (let e = 0; e < n; e++) scale[e] = 1e-3 + (1 - 1e-3) * x[e] ** penal;
    const sol = solveStatic(g, { E, nu, fixed, load, scale, u0, tol: 1e-4, maxIter: 1500 });
    u0 = sol.u; Ke = sol.Ke;
    let c = 0;
    for (let e = 0; e < n; e++) {
      for (let a = 0; a < 24; a++) ue[a] = sol.u[els.dof[24 * e + a]];
      let w = 0;
      for (let r = 0; r < 24; r++) { let v = 0; for (let k = 0; k < 24; k++) v += Ke[24 * r + k] * ue[k]; w += ue[r] * v; }
      c += scale[e] * w;
      dc[e] = -penal * (1 - 1e-3) * x[e] ** (penal - 1) * w;
    }
    // average the sensitivities over the neighbours (no checkerboard, no hair-thin bars)
    for (let e = 0; e < n; e++) {
      const i = ijk[3 * e], j = ijk[3 * e + 1], k = ijk[3 * e + 2];
      let s = 0, sw = 0;
      for (let dk = -R; dk <= R; dk++) for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
        const a = i + di, b = j + dj, d = k + dk;
        if (a < 0 || b < 0 || d < 0 || a >= g.nx || b >= g.ny || d >= g.nz) continue;
        const o = at[elemId(g, a, b, d)], w = rmin - Math.hypot(di, dj, dk);
        if (o < 0 || w <= 0) continue;
        s += w * x[o] * dc[o]; sw += w;
      }
      dcf[e] = s / (Math.max(1e-3, x[e]) * sw);
    }
    // new densities: more where material helps most, the total held by bisection
    let lo = 0, hi = 1e9, change = 0;
    while ((hi - lo) / (hi + lo + 1e-30) > 1e-4) {
      const mid = (lo + hi) / 2;
      let sum = 0;
      for (let e = 0; e < n; e++) {
        const v = must(e) ? 1 : Math.max(0.001, Math.max(x[e] - 0.2, Math.min(1, Math.min(x[e] + 0.2, x[e] * Math.sqrt(Math.max(0, -dcf[e]) / mid)))));
        xn[e] = v; sum += v;
      }
      if (sum > volfrac * n) lo = mid; else hi = mid;
    }
    for (let e = 0; e < n; e++) { change = Math.max(change, Math.abs(xn[e] - x[e])); x[e] = xn[e]; }
    history.push(c);
    onStep?.(it + 1, iters, c);
    if (change < 0.01) break;
  }
  const order = Array.from({ length: n }, (_, e) => e).sort((a, b) => (must(b) - must(a)) || x[b] - x[a]), stay = new Uint8Array(g.nx * g.ny * g.nz), m = Math.max(1, Math.round(volfrac * n));
  for (let q = 0; q < n; q++) if (q < m || must(order[q])) stay[els.id[order[q]]] = 1;
  return { dens: x, els, history, stay };
}

// rough values for the check: E and yield strength in MPa
export const FEM_MATERIALS = {
  alu: { E: 70000, nu: 0.33, yield: 240 }, steel: { E: 210000, nu: 0.3, yield: 235 }, stainless: { E: 200000, nu: 0.3, yield: 210 },
  brass: { E: 100000, nu: 0.34, yield: 200 }, copper: { E: 120000, nu: 0.34, yield: 70 }, pom: { E: 2800, nu: 0.35, yield: 65 },
  pa: { E: 3000, nu: 0.39, yield: 70 }, pla: { E: 3500, nu: 0.36, yield: 50 }, abs: { E: 2200, nu: 0.35, yield: 40 },
  wood: { E: 14000, nu: 0.3, yield: 60 }, mdf: { E: 3500, nu: 0.25, yield: 18 },
};

// Fill a closed triangle mesh with cubes. tri: flat positions (9 numbers per triangle), n: cubes along the longest side.
// A cube is solid when its centre lies inside (counted along Z). Returns the grid with its origin (lowest corner).
export function voxelise(tri, n = 20) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tri.length; i += 3) for (let d = 0; d < 3; d++) { lo[d] = Math.min(lo[d], tri[i + d]); hi[d] = Math.max(hi[d], tri[i + d]); }
  const size = hi.map((v, d) => v - lo[d]), h = Math.max(...size) / Math.max(1, n);
  if (!(h > 0)) return null;
  const dim = size.map(s => Math.max(1, Math.round(s / h))), [nx, ny, nz] = dim;
  // the grid sits centred on the body
  const origin = lo.map((v, d) => v + (size[d] - dim[d] * h) / 2), solid = new Uint8Array(nx * ny * nz), hits = Array.from({ length: nx * ny }, () => []);
  const ex = h * 1.37e-4, ey = h * 2.11e-4; // the rays miss edges and corners of the mesh
  for (let t = 0; t < tri.length; t += 9) {
    const ax = tri[t], ay = tri[t + 1], az = tri[t + 2], bx = tri[t + 3], by = tri[t + 4], bz = tri[t + 5], cx = tri[t + 6], cy = tri[t + 7], cz = tri[t + 8];
    const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(det) < 1e-14) continue;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - origin[0]) / h - 0.5)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - origin[0]) / h - 0.5));
    const j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - origin[1]) / h - 0.5)), j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by, cy) - origin[1]) / h - 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = origin[0] + (i + 0.5) * h + ex, y = origin[1] + (j + 0.5) * h + ey;
      const l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / det, l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / det, l3 = 1 - l1 - l2;
      if (l1 < 0 || l2 < 0 || l3 < 0) continue;
      hits[i + nx * j].push(l1 * az + l2 * bz + l3 * cz);
    }
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const z = hits[i + nx * j].sort((a, b) => a - b);
    for (let q = 0; q + 1 < z.length; q += 2) for (let k = 0; k < nz; k++) { const c = origin[2] + (k + 0.5) * h; if (c > z[q] && c < z[q + 1]) solid[i + nx * (j + ny * k)] = 1; }
  }
  return { nx, ny, nz, h, solid, origin };
}

// grid points (of solid cubes) next to a face given as triangles (flat positions) → node numbers
export function nodesNear(g, tri) {
  const X = g.nx + 1, Y = g.ny + 1, Z = g.nz + 1, used = new Uint8Array(X * Y * Z), out = new Set(), o = g.origin || [0, 0, 0];
  for (let k = 0; k < g.nz; k++) for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) if (g.solid[elemId(g, i, j, k)]) for (const d of OFF) used[nodeId(g, i + d[0], j + d[1], k + d[2])] = 1;
  const take = (x, y, z) => {
    const fi = (x - o[0]) / g.h, fj = (y - o[1]) / g.h, fk = (z - o[2]) / g.h;
    let best = -1, bd = 1.5 * 1.5;
    for (let k = Math.max(0, Math.floor(fk) - 1); k <= Math.min(Z - 1, Math.ceil(fk) + 1); k++) for (let j = Math.max(0, Math.floor(fj) - 1); j <= Math.min(Y - 1, Math.ceil(fj) + 1); j++) for (let i = Math.max(0, Math.floor(fi) - 1); i <= Math.min(X - 1, Math.ceil(fi) + 1); i++) {
      const n = i + X * (j + Y * k);
      if (!used[n]) continue;
      const dd = (i - fi) ** 2 + (j - fj) ** 2 + (k - fk) ** 2;
      if (dd < bd) { bd = dd; best = n; }
    }
    if (best >= 0) out.add(best);
  };
  for (let t = 0; t < tri.length; t += 9) {
    const a = [tri[t], tri[t + 1], tri[t + 2]], b = [tri[t + 3], tri[t + 4], tri[t + 5]], c = [tri[t + 6], tri[t + 7], tri[t + 8]];
    const m = Math.max(1, Math.min(60, Math.ceil((2 * Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]))) / g.h)));
    for (let p = 0; p <= m; p++) for (let q = 0; q <= m - p; q++) {
      const u = p / m, v = q / m, w = 1 - u - v;
      take(u * a[0] + v * b[0] + w * c[0], u * a[1] + v * b[1] + w * c[1], u * a[2] + v * b[2] + w * c[2]);
    }
  }
  return [...out];
}

// outer skin of the cubes for the display: { pos, val } – three corners per triangle, a value per corner
// (value of a grid point = mean of the cubes around it). solid: which cubes to show, elemVal: value per cube of the grid,
// u / scale: displacements per degree of freedom, added scale times
export function skin(g, { solid = g.solid, elemVal = null, u = null, scale = 0 } = {}) {
  const X = g.nx + 1, Y = g.ny + 1, o = g.origin || [0, 0, 0], sum = new Float64Array(X * Y * (g.nz + 1)), cnt = new Uint16Array(sum.length);
  const S = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < g.nx && j < g.ny && k < g.nz && solid[elemId(g, i, j, k)];
  if (elemVal) for (let k = 0; k < g.nz; k++) for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) if (S(i, j, k)) for (const d of OFF) { const n = nodeId(g, i + d[0], j + d[1], k + d[2]); sum[n] += elemVal[elemId(g, i, j, k)]; cnt[n]++; }
  const FACES = [[[-1, 0, 0], [0, 4, 7, 3]], [[1, 0, 0], [1, 2, 6, 5]], [[0, -1, 0], [0, 1, 5, 4]], [[0, 1, 0], [3, 7, 6, 2]], [[0, 0, -1], [0, 3, 2, 1]], [[0, 0, 1], [4, 5, 6, 7]]];
  const pos = [], val = [];
  const put = (i, j, k) => {
    const n = i + X * (j + Y * k);
    pos.push(o[0] + i * g.h + (u ? scale * u[3 * n] : 0), o[1] + j * g.h + (u ? scale * u[3 * n + 1] : 0), o[2] + k * g.h + (u ? scale * u[3 * n + 2] : 0));
    val.push(cnt[n] ? sum[n] / cnt[n] : 0);
  };
  for (let k = 0; k < g.nz; k++) for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    if (!S(i, j, k)) continue;
    for (const [d, c] of FACES) {
      if (S(i + d[0], j + d[1], k + d[2])) continue;
      for (const q of [0, 1, 2, 0, 2, 3]) { const f = OFF[c[q]]; put(i + f[0], j + f[1], k + f[2]); }
    }
  }
  return { pos: new Float32Array(pos), val: new Float32Array(val) };
}

// Whole check in one go. tri: body triangles, fixedTri / loadTri: triangles of the held and the loaded face,
// force: [Fx, Fy, Fz] in N (spread evenly over the grid points of the loaded face).
export function analyse({ tri, fixedTri, loadTri, force, n = 20, E = 210000, nu = 0.3 }) {
  const g = voxelise(tri, n);
  if (!g || !g.solid.some(v => v)) return { error: 'empty' };
  const fx = nodesNear(g, fixedTri), fixedSet = new Set(fx), ld = nodesNear(g, loadTri).filter(q => !fixedSet.has(q));
  if (!fx.length) return { error: 'fixed' };
  if (!ld.length) return { error: 'load' };
  const nd = 3 * (g.nx + 1) * (g.ny + 1) * (g.nz + 1), fixed = new Uint8Array(nd), load = new Float64Array(nd);
  for (const q of fx) fixed[3 * q] = fixed[3 * q + 1] = fixed[3 * q + 2] = 1;
  for (const q of ld) for (let d = 0; d < 3; d++) load[3 * q + d] = force[d] / ld.length;
  return { g, fixed, load, fixedNodes: fx.length, loadNodes: ld.length };
}
