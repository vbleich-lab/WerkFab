// Strength check on a block grid (js/fem.js): a bar under tension, a cantilever, the shape optimisation.
// Run: node tools/test-fem.mjs
import { hexKe, solveStatic, vonMises, optimise, nodeId, elemId } from '../js/fem.js';

const ok = (n, c, x = '') => { console.log((c ? 'OK   ' : 'FEHL ') + n + (x === '' ? '' : '  ' + x)); if (!c) process.exitCode = 1; };
const grid = (nx, ny, nz, h = 1) => ({ nx, ny, nz, h, solid: new Uint8Array(nx * ny * nz).fill(1) });
const nd = g => 3 * (g.nx + 1) * (g.ny + 1) * (g.nz + 1);

// stiffness of one cube
{
  const K = hexKe(1000, 0.3, 2);
  let sym = 0, rigid = 0;
  for (let r = 0; r < 24; r++) for (let c = 0; c < 24; c++) sym = Math.max(sym, Math.abs(K[24 * r + c] - K[24 * c + r]));
  // moving the whole cube along X costs no force
  for (let r = 0; r < 24; r++) { let v = 0; for (let a = 0; a < 8; a++) v += K[24 * r + 3 * a]; rigid = Math.max(rigid, Math.abs(v)); }
  ok('Würfelsteifigkeit: symmetrisch, starre Verschiebung ohne Kraft', sym < 1e-9 && rigid < 1e-9, `${sym} ${rigid}`);
}

// bar 10 × 2 × 2 under tension: stretch F·L / (E·A), stress F / A
{
  const g = grid(10, 2, 2), E = 1000, fixed = new Uint8Array(nd(g)), load = new Float64Array(nd(g)), F = 8;
  // held at x = 0 only along X (and just enough to stop it sliding), so it can get thinner freely
  for (let k = 0; k <= 2; k++) for (let j = 0; j <= 2; j++) fixed[3 * nodeId(g, 0, j, k)] = 1;
  fixed[3 * nodeId(g, 0, 0, 0) + 1] = fixed[3 * nodeId(g, 0, 0, 0) + 2] = fixed[3 * nodeId(g, 0, 2, 0) + 2] = 1;
  // even pull on the end face: corner points a quarter, edge points half, the middle point whole
  for (let k = 0; k <= 2; k++) for (let j = 0; j <= 2; j++) load[3 * nodeId(g, 10, j, k)] = (F / 4) * (j === 1 ? 1 : 0.5) * (k === 1 ? 1 : 0.5);
  const s = solveStatic(g, { E, nu: 0.3, fixed, load }), ux = s.u[3 * nodeId(g, 10, 1, 1)], vm = vonMises(g, s, { E, nu: 0.3 });
  ok('Zugstab: Verlängerung F·L/(E·A) = 0,02', Math.abs(ux - 0.02) < 1e-5, `${ux} nach ${s.iters} Schritten`);
  ok('Zugstab: Spannung überall F/A = 2 MPa', vm.every(v => Math.abs(v - 2) < 1e-3), `${Math.min(...vm)} … ${Math.max(...vm)}`);
}

// cantilever 40 × 4 × 4, load at the free end: deflection near F·L³ / (3·E·I)
{
  const g = grid(40, 4, 4), E = 1000, fixed = new Uint8Array(nd(g)), load = new Float64Array(nd(g));
  for (let k = 0; k <= 4; k++) for (let j = 0; j <= 4; j++) for (let d = 0; d < 3; d++) fixed[3 * nodeId(g, 0, j, k) + d] = 1;
  for (let k = 0; k <= 4; k++) for (let j = 0; j <= 4; j++) load[3 * nodeId(g, 40, j, k) + 2] = -1 / 25;
  const s = solveStatic(g, { E, nu: 0.3, fixed, load }), w = -s.u[3 * nodeId(g, 40, 2, 2) + 2], exact = 40 ** 3 / (3 * E * (4 * 4 ** 3 / 12));
  ok('Kragbalken: Durchbiegung nahe F·L³/(3·E·I) (grobes Raster, etwas zu steif)', w > 0.8 * exact && w < 1.05 * exact, `${w.toFixed(4)} gegen ${exact.toFixed(4)}`);
  const vm = vonMises(g, s, { E, nu: 0.3 }), at = (i, j, k) => vm[elemId(g, i, j, k)];
  ok('Kragbalken: größte Spannung an der Einspannung außen, Mitte der Höhe fast frei', at(0, 1, 3) > 3 * at(0, 1, 1) && at(0, 1, 3) > 5 * at(38, 1, 3), `${at(0, 1, 3).toFixed(3)} / ${at(0, 1, 1).toFixed(3)} / ${at(38, 1, 3).toFixed(3)}`);
}

// holes in the grid are left out
{
  const g = grid(6, 3, 1);
  g.solid[elemId(g, 2, 1, 0)] = 0; g.solid[elemId(g, 3, 1, 0)] = 0;
  const fixed = new Uint8Array(nd(g)), load = new Float64Array(nd(g));
  for (let k = 0; k <= 1; k++) for (let j = 0; j <= 3; j++) for (let d = 0; d < 3; d++) fixed[3 * nodeId(g, 0, j, k) + d] = 1;
  for (let k = 0; k <= 1; k++) for (let j = 0; j <= 3; j++) load[3 * nodeId(g, 6, j, k)] = 1;
  const a = solveStatic(g, { E: 1000, fixed, load }), b = solveStatic(grid(6, 3, 1), { E: 1000, fixed, load });
  ok('Raster mit Loch: 16 Würfel, gibt mehr nach als der volle Stab', a.els.n === 16 && a.u[3 * nodeId(g, 6, 1, 0)] > 1.1 * b.u[3 * nodeId(g, 6, 1, 0)], `${a.u[3 * nodeId(g, 6, 1, 0)]} / ${b.u[3 * nodeId(g, 6, 1, 0)]}`);
}

// shape optimisation: a short beam held on the left, pulled down at the right end
{
  const g = grid(16, 1, 8), fixed = new Uint8Array(nd(g)), load = new Float64Array(nd(g));
  for (let k = 0; k <= 8; k++) for (let j = 0; j <= 1; j++) for (let d = 0; d < 3; d++) fixed[3 * nodeId(g, 0, j, k) + d] = 1;
  for (let j = 0; j <= 1; j++) load[3 * nodeId(g, 16, j, 4) + 2] = -0.5;
  const r = optimise(g, { E: 1000, fixed, load, volfrac: 0.5, iters: 25 });
  const sum = r.dens.reduce((a, b) => a + b, 0) / r.els.n, clear = r.dens.filter(v => v < 0.2 || v > 0.8).length / r.els.n;
  ok('Formoptimierung: hält den Materialanteil 50 %', Math.abs(sum - 0.5) < 0.01, sum.toFixed(4));
  ok('Formoptimierung: wird steifer als die gleichmäßig verteilte Ausgangsform', r.history[r.history.length - 1] < 0.7 * r.history[0], `${r.history[0].toFixed(3)} → ${r.history[r.history.length - 1].toFixed(3)}`);
  // the clear shape (densest half) still carries the load, far better than an arbitrary half would
  const cut = { ...g, solid: r.stay }, sc = solveStatic(cut, { E: 1000, fixed, load }), su = solveStatic(g, { E: 1000, fixed, load });
  const work = s => { let c = 0; for (let i = 0; i < load.length; i++) c += load[i] * s.u[i]; return c; };
  ok('Formoptimierung: die klare Form (dichteste Hälfte) hat 64 Würfel und trägt klar besser als die gleichmäßig verteilte Ausgangsform', r.stay.reduce((a, b) => a + b, 0) === 64 && work(sc) < 0.6 * r.history[0], `${work(su).toFixed(4)} voll, ${work(sc).toFixed(4)} Form, klar ${clear.toFixed(2)}`);
  const d = (i, k) => r.dens[r.els.id.indexOf(elemId(g, i, 0, k))];
  ok('Formoptimierung: Material an der Einspannung oben und unten, die freie Ecke bleibt leer', d(0, 7) > 0.8 && d(0, 0) > 0.8 && d(15, 0) < 0.3 && d(15, 7) < 0.3, `${d(0, 7).toFixed(2)} ${d(0, 0).toFixed(2)} ${d(15, 0).toFixed(2)} ${d(15, 7).toFixed(2)}`);
}

// a body made of triangles becomes a grid: box 40 × 10 × 10 as 12 triangles
{
  const { voxelise, nodesNear, skin, analyse } = await import('../js/fem.js');
  const box = (x0, y0, z0, x1, y1, z1) => {
    const P = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    const Q = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]], out = [], quads = [];
    for (const q of Q) { const t = [q[0], q[1], q[2], q[0], q[2], q[3]].flatMap(i => P[i]); out.push(...t); quads.push(t); }
    return { tri: out, quads };
  };
  const b = box(5, 5, 5, 45, 15, 15), g = voxelise(b.tri, 16);
  ok('Raster aus Dreiecken: Quader 40 × 10 × 10 → 16 × 4 × 4 Würfel, alle voll, Ursprung an der Ecke', g.nx === 16 && g.ny === 4 && g.nz === 4 && g.solid.every(v => v === 1) && Math.abs(g.h - 2.5) < 1e-9 && g.origin.every(v => Math.abs(v - 5) < 1e-9), `${g.nx} ${g.ny} ${g.nz} ${g.h}`);
  // an L: two boxes side by side leave the corner empty
  const l = voxelise([...box(0, 0, 0, 40, 10, 10).tri, ...box(0, 0, 10, 10, 10, 40).tri], 16), full = l.solid.reduce((a, v) => a + v, 0);
  ok('Raster aus Dreiecken: L-Form lässt die Ecke frei', l.nx === 16 && l.nz === 16 && full === 16 * 4 * 4 + 4 * 4 * 12, String(full));
  const left = nodesNear(g, b.quads[4]), right = nodesNear(g, b.quads[5]);
  ok('Rasterpunkte an einer Fläche: beide Stirnflächen je 5 × 5 Punkte', left.length === 25 && right.length === 25 && left.every(n => n % 17 === 0) && right.every(n => n % 17 === 16), `${left.length} ${right.length}`);
  const s = skin(g);
  ok('Außenhaut der Würfel: 2 Dreiecke je freier Würfelseite', s.pos.length / 9 === 2 * 2 * (16 * 4 + 16 * 4 + 4 * 4), String(s.pos.length / 9));
  // the whole way: bar held on the left, pulled on the right with 100 N → 1 MPa, stretch F·L / (E·A)
  const a = analyse({ tri: b.tri, fixedTri: b.quads[4], loadTri: b.quads[5], force: [100, 0, 0], n: 16 });
  const sol = solveStatic(a.g, { E: 1000, nu: 0, fixed: a.fixed, load: a.load }), vm = vonMises(a.g, sol, { E: 1000, nu: 0 });
  const mid = vm[elemId(a.g, 8, 1, 1)], ux = sol.u[3 * nodeId(a.g, 16, 2, 2)];
  ok('Ganzer Weg am Zugstab: Spannung in der Mitte 1 MPa, Verlängerung 0,04 mm', Math.abs(mid - 1) < 0.05 && Math.abs(ux - 0.04) < 0.004, `${mid.toFixed(4)} MPa, ${ux.toFixed(5)} mm`);
  ok('Ganzer Weg: fehlende Flächen werden gemeldet', analyse({ tri: b.tri, fixedTri: [], loadTri: b.quads[5], force: [1, 0, 0] }).error === 'fixed' && analyse({ tri: b.tri, fixedTri: b.quads[4], loadTri: b.quads[4], force: [1, 0, 0] }).error === 'load');
}
