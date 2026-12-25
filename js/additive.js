// Additive manufacturing (FFF): slice triangle meshes into layers, plan walls, solid layers, infill, supports and
// skirt, and write G-code. Pure functions – no DOM, no three.js; polygons go through Clipper (window.ClipperLib).

const S = 1000; // Clipper integer scale
const CL = () => globalThis.ClipperLib || globalThis.window?.ClipperLib;

export const PRINT_DEFAULTS = {
  layer: 0.2, firstLayer: 0.25, nozzle: 0.4, width: 0.45, walls: 2, topLayers: 4, bottomLayers: 4,
  infill: 20, infillAngle: 45, filament: 1.75, density: 1.24, flow: 100,
  tempNozzle: 210, tempBed: 60, fan: 100,
  speedPrint: 50, speedWall: 30, speedFirst: 20, speedTravel: 150,
  retract: 0.8, retractSpeed: 35, zHop: 0,
  skirt: 1, skirtDist: 5, brim: 0,
  supports: false, supportAngle: 50, supportGap: 0.8, supportSpacing: 2.5,
  bedX: 220, bedY: 220, bedZ: 250, center: true,
};
export const PRINT_KINDS = { skirt: 'Schürze', outer: 'Außenwand', inner: 'Innenwand', solid: 'Deckfläche', infill: 'Füllung', support: 'Stütze' };

const toC = pts => pts.map(p => ({ X: Math.round(p[0] * S), Y: Math.round(p[1] * S) }));
const fromC = path => path.map(p => [p.X / S, p.Y / S]);
function offset(paths, d) {
  if (!paths.length) return [];
  const L = CL(), co = new L.ClipperOffset(2, 0.02 * S), out = new L.Paths();
  co.AddPaths(paths, L.JoinType.jtRound, L.EndType.etClosedPolygon);
  co.Execute(out, d * S);
  return out;
}
function bool(a, b, type) {
  const L = CL(), c = new L.Clipper(), out = new L.Paths();
  c.AddPaths(a, L.PolyType.ptSubject, true);
  if (b.length) c.AddPaths(b, L.PolyType.ptClip, true);
  c.Execute(L.ClipType[type], out, L.PolyFillType.pftNonZero, L.PolyFillType.pftNonZero);
  return out;
}
const union = (a, b) => bool(a, b, 'ctUnion');
const diff = (a, b) => (a.length ? bool(a, b, 'ctDifference') : []);
const inter = (a, b) => (a.length && b.length ? bool(a, b, 'ctIntersection') : []);
const area = paths => paths.reduce((s, p) => s + CL().Clipper.Area(p), 0) / (S * S);
// open lines cut to a region
function clipLines(lines, region) {
  if (!lines.length || !region.length) return [];
  const L = CL(), c = new L.Clipper(), tree = new L.PolyTree();
  c.AddPaths(lines, L.PolyType.ptSubject, false);
  c.AddPaths(region, L.PolyType.ptClip, true);
  c.Execute(L.ClipType.ctIntersection, tree, L.PolyFillType.pftNonZero, L.PolyFillType.pftNonZero);
  return L.Clipper.OpenPathsFromPolyTree(tree);
}

// Cut of a triangle soup (Float32Array, 9 numbers per triangle) with the plane z: closed loops [[x, y], …].
export function sliceTriangles(pos, z) {
  const segs = [];
  for (let i = 0; i + 8 < pos.length; i += 9) {
    const za = pos[i + 2], zb = pos[i + 5], zc = pos[i + 8];
    if ((za < z && zb < z && zc < z) || (za >= z && zb >= z && zc >= z)) continue;
    const pts = [];
    for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) {
      const z0 = pos[i + a + 2], z1 = pos[i + b + 2];
      if ((z0 < z) === (z1 < z)) continue;
      const t = (z - z0) / (z1 - z0);
      pts.push([Math.round((pos[i + a] + t * (pos[i + b] - pos[i + a])) * S), Math.round((pos[i + a + 1] + t * (pos[i + b + 1] - pos[i + a + 1])) * S)]);
    }
    if (pts.length === 2 && (pts[0][0] !== pts[1][0] || pts[0][1] !== pts[1][1])) segs.push(pts);
  }
  // chain the segments at their shared end points
  const key = p => p[0] + ',' + p[1], at = new Map();
  segs.forEach((s, k) => { for (const e of [0, 1]) { const q = key(s[e]); if (!at.has(q)) at.set(q, []); at.get(q).push(k); } });
  const used = new Uint8Array(segs.length), loops = [];
  for (let k = 0; k < segs.length; k++) {
    if (used[k]) continue;
    used[k] = 1;
    const loop = [segs[k][0], segs[k][1]];
    for (;;) {
      const end = loop[loop.length - 1], next = (at.get(key(end)) || []).find(j => !used[j]);
      if (next == null) break;
      used[next] = 1;
      const s = segs[next];
      loop.push(s[0][0] === end[0] && s[0][1] === end[1] ? s[1] : s[0]);
    }
    if (loop.length > 3 && key(loop[0]) === key(loop[loop.length - 1])) loops.push(loop.slice(0, -1).map(p => ({ X: p[0], Y: p[1] })));
  }
  return loops;
}
// region of one body at z (outer loops counter-clockwise, holes clockwise)
const regionAt = (pos, z) => { const l = sliceTriangles(pos, z); return l.length ? CL().Clipper.SimplifyPolygons(l, CL().PolyFillType.pftEvenOdd) : []; };

// parallel lines over a region, on a fixed grid so that layers lie on top of each other
function hatch(region, spacing, angDeg) {
  if (!region.length || !(spacing > 0)) return [];
  const a = (angDeg * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
  let c0 = Infinity, c1 = -Infinity, t0 = Infinity, t1 = -Infinity;
  for (const p of region) for (const q of p) { const x = q.X / S, y = q.Y / S, c = x * nx + y * ny, t = x * dx + y * dy; c0 = Math.min(c0, c); c1 = Math.max(c1, c); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
  const lines = [];
  for (let k = Math.ceil(c0 / spacing); k * spacing <= c1; k++) {
    const c = k * spacing;
    lines.push(toC([[c * nx + (t0 - 1) * dx, c * ny + (t0 - 1) * dy], [c * nx + (t1 + 1) * dx, c * ny + (t1 + 1) * dy]]));
  }
  const cut = clipLines(lines, region).map(fromC).filter(l => l.length >= 2 && Math.hypot(l[l.length - 1][0] - l[0][0], l[l.length - 1][1] - l[0][1]) > 0.3);
  // row by row, each line turned so that it starts near the end of the one before
  cut.sort((p, q) => (p[0][0] * nx + p[0][1] * ny) - (q[0][0] * nx + q[0][1] * ny) || (p[0][0] * dx + p[0][1] * dy) - (q[0][0] * dx + q[0][1] * dy));
  let last = null;
  for (const l of cut) {
    if (last && Math.hypot(l[0][0] - last[0], l[0][1] - last[1]) > Math.hypot(l[l.length - 1][0] - last[0], l[l.length - 1][1] - last[1])) l.reverse();
    last = l[l.length - 1];
  }
  return cut;
}
const closedPts = path => { const p = fromC(path); p.push([p[0][0], p[0][1]]); return p; };

// Layers with all paths for a list of triangle soups (model frame, Z up). Returns { layers, stats, shift, error }.
export function planPrint(meshes, settings = {}) {
  const s = { ...PRINT_DEFAULTS, ...settings };
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const pos of meshes) for (let i = 0; i + 2 < pos.length; i += 3) {
    x0 = Math.min(x0, pos[i]); x1 = Math.max(x1, pos[i]); y0 = Math.min(y0, pos[i + 1]); y1 = Math.max(y1, pos[i + 1]); z0 = Math.min(z0, pos[i + 2]); z1 = Math.max(z1, pos[i + 2]);
  }
  if (!(z1 > z0)) return { layers: [], stats: null, error: 'Kein Körper zum Drucken.' };
  const w = Math.max(0.1, +s.width), h1 = Math.max(0.05, +s.firstLayer || +s.layer), h = Math.max(0.05, +s.layer);
  // layer tops; each layer is cut in the middle of its height
  const zs = [];
  for (let top = h1, k = 0; top - (k ? h : h1) < z1 - z0 - 1e-6 && k < 20000; k++, top += h) zs.push({ z: top, h: k ? h : h1 });
  const R = zs.map(l => { const zc = z0 + l.z - l.h / 2 + 1.37e-5; let r = []; for (const pos of meshes) { const q = regionAt(pos, zc); r = r.length ? union(r, q) : q; } return r; });
  // supports: what the layer above overhangs, carried down to the bed
  const sup = zs.map(() => []);
  if (s.supports) {
    const reach = h * Math.tan((Math.min(89, Math.max(0, +s.supportAngle)) * Math.PI) / 180);
    for (let i = zs.length - 2; i >= 0; i--) {
      let over = diff(R[i + 1], offset(R[i], reach));
      over = offset(offset(over, -w / 2), w / 2 + w); // slivers go, the rest gets a little wider
      const cand = sup[i + 1].length ? union(over, sup[i + 1]) : over;
      sup[i] = diff(cand, offset(R[i], +s.supportGap));
    }
  }
  const n = zs.length, layers = [];
  const top = Math.max(0, Math.round(+s.topLayers)), bot = Math.max(0, Math.round(+s.bottomLayers)), walls = Math.max(1, Math.round(+s.walls));
  const dens = Math.min(100, Math.max(0, +s.infill));
  for (let i = 0; i < n; i++) {
    const paths = [], reg = R[i];
    if (i === 0) {
      const base = sup[0].length ? union(reg, sup[0]) : reg;
      for (let k = Math.round(+s.brim) - 1; k >= 0; k--) for (const p of offset(base, w * (k + 1))) paths.push({ k: 'skirt', pts: closedPts(p) });
      if (!(+s.brim > 0)) for (let k = Math.round(+s.skirt) - 1; k >= 0; k--) for (const p of offset(base, +s.skirtDist + w * k)) paths.push({ k: 'skirt', pts: closedPts(p) });
    }
    for (let k = walls - 1; k >= 0; k--) for (const p of offset(reg, -w * (k + 0.5))) paths.push({ k: k ? 'inner' : 'outer', pts: closedPts(p) });
    const inner = offset(reg, -w * (walls + 0.15));
    if (inner.length) {
      // solid where a layer within reach above or below does not cover this one
      let cover = inner;
      for (let j = i - bot; j <= i + top && cover.length; j++) { if (j === i) continue; cover = j < 0 || j >= n ? [] : inter(cover, R[j]); }
      const full = dens >= 100, solid = full ? inner : diff(inner, cover), sparse = full ? [] : inter(inner, cover);
      const ang = +s.infillAngle + (i % 2 ? 90 : 0);
      for (const l of hatch(solid, w, ang)) paths.push({ k: 'solid', pts: l });
      if (dens > 0) for (const l of hatch(sparse, (w * 100) / dens, ang)) paths.push({ k: 'infill', pts: l });
    }
    if (sup[i].length) {
      for (const p of sup[i]) if (Math.abs(CL().Clipper.Area(p)) > 4 * S * S) paths.push({ k: 'support', pts: closedPts(p) });
      for (const l of hatch(sup[i], Math.max(w, +s.supportSpacing), i % 2 ? 90 : 0)) paths.push({ k: 'support', pts: l });
    }
    layers.push({ z: zs[i].z, h: zs[i].h, paths, area: area(reg) });
  }
  // onto the bed: lowest point at Z0, centred if wanted
  const shift = s.center ? [+s.bedX / 2 - (x0 + x1) / 2, +s.bedY / 2 - (y0 + y1) / 2] : [0, 0];
  if (shift[0] || shift[1]) for (const l of layers) for (const p of l.paths) for (const q of p.pts) { q[0] += shift[0]; q[1] += shift[1]; }
  // length, filament and time
  const fa = Math.PI * (+s.filament / 2) ** 2;
  let len = 0, fil = 0, time = 0, travel = 0, last = null;
  const by = {};
  layers.forEach((l, i) => {
    for (const p of l.paths) {
      let d = 0;
      for (let k = 1; k < p.pts.length; k++) d += Math.hypot(p.pts[k][0] - p.pts[k - 1][0], p.pts[k][1] - p.pts[k - 1][1]);
      const v = i === 0 ? +s.speedFirst : p.k === 'outer' ? +s.speedWall : +s.speedPrint;
      p.len = d;
      len += d; fil += (d * w * l.h * (+s.flow / 100)) / fa; time += d / Math.max(1, v);
      by[p.k] = (by[p.k] || 0) + d;
      if (last) { const t = Math.hypot(p.pts[0][0] - last[0], p.pts[0][1] - last[1]); travel += t; time += t / Math.max(1, +s.speedTravel); }
      last = p.pts[p.pts.length - 1];
    }
  });
  const size = [x1 - x0, y1 - y0, z1 - z0], warn = [];
  if (size[0] > +s.bedX || size[1] > +s.bedY) warn.push(`Das Teil (${size[0].toFixed(1)} × ${size[1].toFixed(1)} mm) ist größer als die Bauplatte (${s.bedX} × ${s.bedY} mm)`);
  if (size[2] > +s.bedZ) warn.push(`Das Teil ist höher (${size[2].toFixed(1)} mm) als der Bauraum (${s.bedZ} mm)`);
  if (!s.supports && layers.length > 1) {
    const reach = h * Math.tan((Math.min(89, Math.max(0, +s.supportAngle)) * Math.PI) / 180);
    let a = 0;
    for (let i = 0; i < n - 1; i++) a += area(offset(diff(R[i + 1], offset(R[i], reach)), -w / 2));
    if (a > 1) warn.push('Das Teil hat Überhänge, die ohne Stützen in der Luft gedruckt würden');
  }
  return { layers, shift, size, stats: { layers: n, height: zs[n - 1]?.z || 0, length: len, travel, filament: fil, weight: (fil * fa * +s.density) / 1000, time, by, supports: sup.some(x => x.length) }, warnings: warn, settings: s };
}

// G-code (Marlin flavour, absolute extrusion, reset per layer)
export function printGcode(plan, name = 'WerkFab') {
  const s = plan.settings, f = v => (+v).toFixed(3).replace(/\.?0+$/, ''), e = v => (+v).toFixed(5);
  const fa = Math.PI * (+s.filament / 2) ** 2, st = plan.stats;
  const out = [
    `; ${name}`, `; WerkFab – additive Fertigung`, `; Schichten: ${st.layers}  Höhe: ${f(st.height)} mm`,
    `; Filament: ${(st.filament / 1000).toFixed(2)} m  ${st.weight.toFixed(1)} g`, `; Druckzeit (geschätzt): ${Math.round(st.time / 60)} min`,
    `M140 S${s.tempBed}`, `M104 S${s.tempNozzle}`, 'G28', `M190 S${s.tempBed}`, `M109 S${s.tempNozzle}`, 'G90', 'M82', 'G92 E0', 'M107',
  ];
  const tr = +s.speedTravel * 60, hop = Math.max(0, +s.zHop), rl = Math.max(0, +s.retract), rs = +s.retractSpeed * 60;
  let x = null, y = null, E = 0, retracted = false;
  plan.layers.forEach((l, i) => {
    out.push(`;LAYER:${i}`, 'G92 E0');
    E = retracted ? -rl : 0;
    if (retracted) out.push(`G92 E${e(E)}`);
    out.push(`G0 Z${f(l.z)} F${tr}`);
    if (i === 1 && +s.fan > 0) out.push(`M106 S${Math.round((Math.min(100, +s.fan) / 100) * 255)}`);
    for (const p of l.paths) {
      const v = (i === 0 ? +s.speedFirst : p.k === 'outer' ? +s.speedWall : +s.speedPrint) * 60, a = p.pts[0];
      const far = x == null || Math.hypot(a[0] - x, a[1] - y) > 1.5;
      if (far && rl > 0 && !retracted && x != null) { E -= rl; out.push(`G1 E${e(E)} F${rs}`); retracted = true; if (hop) out.push(`G0 Z${f(l.z + hop)} F${tr}`); }
      out.push(`G0 X${f(a[0])} Y${f(a[1])} F${tr}`);
      if (retracted) { if (hop) out.push(`G0 Z${f(l.z)} F${tr}`); E += rl; out.push(`G1 E${e(E)} F${rs}`); retracted = false; }
      out.push(`;TYPE:${p.k}`);
      for (let k = 1; k < p.pts.length; k++) {
        const q = p.pts[k], d = Math.hypot(q[0] - p.pts[k - 1][0], q[1] - p.pts[k - 1][1]);
        if (d < 1e-4) continue;
        E += (d * +s.width * l.h * (+s.flow / 100)) / fa;
        out.push(`G1 X${f(q[0])} Y${f(q[1])} E${e(E)}${k === 1 ? ` F${v}` : ''}`);
      }
      x = p.pts[p.pts.length - 1][0]; y = p.pts[p.pts.length - 1][1];
    }
  });
  out.push(`G1 E${e(E - Math.max(rl, 1))} F${rs}`, 'M107', 'M104 S0', 'M140 S0', 'G91', 'G0 Z10', 'G90', 'G28 X Y', 'M84', '');
  return out.join('\n');
}

// Reading G-code back: layers with their extruding moves (for "Neues Setup aus G-Code" and for checking the output)
export function parseGcode(text) {
  const layers = [];
  let x = 0, y = 0, z = 0, e = 0, abs = true, eabs = true, cur = null, kind = 'outer', path = null, fil = 0;
  for (const raw of text.split(/\r?\n/)) {
    const tm = raw.match(/^;\s*TYPE:\s*(\S+)/i);
    if (tm) { const t = tm[1].toLowerCase(); kind = /skirt|brim/.test(t) ? 'skirt' : /support/.test(t) ? 'support' : /solid|top|bottom|skin/.test(t) ? 'solid' : /fill|sparse/.test(t) ? 'infill' : /inner|perimeter$/.test(t) && !/outer|external/.test(t) ? 'inner' : /outer|external|wall|perimeter/.test(t) ? 'outer' : PRINT_KINDS[t] ? t : kind; path = null; continue; }
    const line = raw.split(';')[0].trim();
    if (!line) continue;
    const m = line.match(/^([GM])(\d+)/i);
    if (!m) continue;
    const code = m[1].toUpperCase() + +m[2], arg = k => { const q = line.match(new RegExp(`\\s${k}(-?[\\d.]+)`, 'i')); return q ? +q[1] : null; };
    if (code === 'G90') abs = true; else if (code === 'G91') abs = false; else if (code === 'M82') eabs = true; else if (code === 'M83') eabs = false;
    else if (code === 'G92') { const v = arg('E'); if (v != null) e = v; }
    else if (code === 'G0' || code === 'G1') {
      const ax = arg('X'), ay = arg('Y'), az = arg('Z'), ae = arg('E');
      const nx = ax == null ? x : abs ? ax : x + ax, ny = ay == null ? y : abs ? ay : y + ay, nz = az == null ? z : abs ? az : z + az;
      const de = ae == null ? 0 : eabs ? ae - e : ae;
      if (ae != null) e = eabs ? ae : e + ae;
      if (de > 1e-9 && (nx !== x || ny !== y)) {
        if (!cur || Math.abs(cur.z - nz) > 1e-6) { cur = { z: nz, h: nz - (layers[layers.length - 1]?.z || 0), paths: [] }; layers.push(cur); path = null; }
        if (!path) { path = { k: kind, pts: [[x, y]] }; cur.paths.push(path); }
        path.pts.push([nx, ny]);
        fil += de;
      } else path = null;
      x = nx; y = ny; z = nz;
    }
  }
  return { layers, filament: fil };
}
