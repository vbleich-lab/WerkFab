// Small pictures of what an operation does, shown in the hints at the toolbar (js/tips.js).
// They are drawn here as SVG: the part, the path of the tool and the tool. Colours come from css (classes oa-…).
const f = v => +v.toFixed(1);
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, n > 1 ? i / (n - 1) : 0));
const pl = (pts, cls = 'oa-path', close = false) => `<path class="${cls}" d="M${pts.map(p => f(p[0]) + ' ' + f(p[1])).join('L')}${close ? 'Z' : ''}"/>`;
const raw = (d, cls = 'oa-path') => `<path class="${cls}" d="${d}"/>`;
const rr = (x, y, w, h, r, cls) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const circ = (x, y, r, cls) => `<circle class="${cls}" cx="${f(x)}" cy="${f(y)}" r="${r}"/>`;
const TAU = Math.PI * 2;

// ---- seen from above: a plate ----
const plate = () => rr(24, 16, 172, 98, 6, 'oa-part');
const zig = (x0, y0, x1, y1, n) => range(n, (i, t) => { const y = y0 + (y1 - y0) * t; return i % 2 ? [[x1, y], [x0, y]] : [[x0, y], [x1, y]]; }).flat();
const spiral = (cx, cy, r0, r1, turns, n = 140) => range(n, (i, t) => { const a = TAU * turns * t, r = r0 + (r1 - r0) * t; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
// loops of the cutter along a line (the cutter rolls into the material)
const curl = (pts, R, per, n = 220) => {
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = len[len.length - 1];
  return range(n, (i, t) => {
    const s = t * L;
    let k = 1;
    while (k < pts.length - 1 && len[k] < s) k++;
    const u = (s - len[k - 1]) / (len[k] - len[k - 1] || 1), a = (s / per) * TAU;
    return [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * u + R * Math.cos(a), pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * u + R * Math.sin(a)];
  });
};
const top = (x, y, r = 8) => circ(x, y, r, 'oa-tool');

// ---- seen from the side: a cutter, a drill ----
const mill = (x, y, w = 10, h = 30, tilt = 0, ball = false) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${tilt})"><rect class="oa-holder" x="${-w / 2 - 3}" y="${-h - 12}" width="${w + 6}" height="13"/>`
  + (ball ? `<path class="oa-tool" d="M${-w / 2} ${-h}V${-w / 2}A${w / 2} ${w / 2} 0 0 0 ${w / 2} ${-w / 2}V${-h}Z"/>` : `<rect class="oa-tool" x="${-w / 2}" y="${-h}" width="${w}" height="${h}"/>`) + '</g>';
const drill = (x, y, w = 10, h = 30) => `<rect class="oa-holder" x="${x - w / 2 - 3}" y="${y - h - 12}" width="${w + 6}" height="13"/><path class="oa-tool" d="M${x - w / 2} ${y - h}V${y - w / 2}L${x} ${y}L${x + w / 2} ${y - w / 2}V${y - h}Z"/>`;
const block = () => rr(36, 58, 148, 56, 0, 'oa-part');

// ---- a freeform part, seen from above at an angle: a bump on a plate ----
const ZT = 0.62, ZK = 2.6;
const zf = (x, y) => ZT * Math.exp(-ZK * (x * x + y * y));
const pr = (x, y, z = zf(x, y)) => [110 + 56 * x - 32 * y, 76 + 16 * x + 22 * y - 50 * z];
const curve = (fn, n = 40) => range(n, (i, t) => { const [x, y] = fn(t); return pr(x, y); });
const sq = a => 1 / Math.pow(Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4, 0.25); // a square with round corners, as a radius
const ring = (r, n = 60) => pl(curve(t => [r * Math.cos(TAU * t), r * Math.sin(TAU * t)], n), 'oa-path', true);
const loopSq = (a, n = 80) => pl(curve(t => [a * sq(TAU * t) * Math.cos(TAU * t), a * sq(TAU * t) * Math.sin(TAU * t)], n), 'oa-path', true);
const base3 = () => {
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => pr(x, y, 0)), d = p => [p[0], p[1] + 11];
  return pl([c[3], c[2], d(c[2]), d(c[3])], 'oa-side', true) + pl([c[2], c[1], d(c[1]), d(c[2])], 'oa-side2', true) + pl(c, 'oa-part', true)
    + pl(curve(t => [0.86 * Math.cos(TAU * t), 0.86 * Math.sin(TAU * t)], 60), 'oa-faint', true);
};
const tool3 = (x, y, tilt = 0) => { const p = pr(x, y); return mill(p[0], p[1], 8, 26, tilt, true); };
const zRadius = z => Math.sqrt(-Math.log(z / ZT) / ZK);
// lines y = c over the flat part only (outside the foot of the bump)
const flatLines = (n = 9, R = 0.84) => range(n, (i, t) => {
  const y = -0.9 + 1.8 * t, w = Math.abs(y) < R ? Math.sqrt(R * R - y * y) : 0;
  return w ? pl(curve(s => [-0.9 + (0.9 - w) * s, y], 8)) + pl(curve(s => [w + (0.9 - w) * s, y], 8)) : pl(curve(s => [-0.9 + 1.8 * s, y], 12));
}).join('');
const waterlines = () => [0.1, 0.19, 0.28, 0.37, 0.46, 0.55].map(z => ring(zRadius(z))).join('');
const SURF = {
  parallel3d: () => range(9, (i, t) => pl(curve(s => [-0.9 + 1.8 * s, -0.9 + 1.8 * t]))).join(''),
  flow3d: () => range(9, (i, t) => pl(curve(s => [-0.9 + 1.8 * t, -0.9 + 1.8 * s]))).join(''),
  scallop3d: () => [0.9, 0.68, 0.46, 0.24].map(a => loopSq(a)).join(''),
  spiral3d: () => pl(curve(s => [0.9 * s * Math.cos(TAU * 5 * s), 0.9 * s * Math.sin(TAU * 5 * s)], 200)),
  radial3d: () => range(12, i => pl(curve(s => [(0.08 + 0.82 * s) * Math.cos(TAU * i / 12), (0.08 + 0.82 * s) * Math.sin(TAU * i / 12)], 20))).join(''),
  contour3d: waterlines,
  steep3d: () => waterlines() + flatLines(),
  flat3d: () => flatLines(),
  horizontal3d: () => [0, 0.5, 1].map(u => pl(curve(t => { const a = TAU * t, r = 0.84 * (1 - u) + 0.92 * sq(a) * u; return [r * Math.cos(a), r * Math.sin(a)]; }, 80), 'oa-path', true)).join(''),
  ramp3d: () => pl(curve(s => { const r = 0.2 + 0.62 * s; return [r * Math.cos(TAU * 8 * s), r * Math.sin(TAU * 8 * s)]; }, 260)),
  pencil3d: () => pl(curve(t => [0.8 * Math.cos(TAU * t), 0.8 * Math.sin(TAU * t)], 60), 'oa-path oa-thick', true),
  corner3d: () => [0.7, 0.78, 0.86].map(r => ring(r)).join(''),
  morphspiral3d: () => pl(curve(s => { const a = TAU * 5 * s, r = 0.78 * s * (1 - s + s * sq(a)); return [r * Math.cos(a), r * Math.sin(a)]; }, 220)),
  project3d: () => pl(curve(t => { const a = TAU * t, r = 0.5 + 0.2 * Math.cos(5 * a); return [r * Math.cos(a), r * Math.sin(a)]; }, 120), 'oa-path oa-thick', true),
  blend3d: () => range(7, (i, u) => pl(curve(s => [-0.9 + 1.8 * s, (-0.8 + 0.4 * Math.sin(Math.PI * s)) * (1 - u) + 0.85 * u]), i === 0 || i === 6 ? 'oa-guide' : 'oa-path')).join(''),
  guidemorph3d: () => range(5, (i, u) => pl(curve(t => { const a = TAU * t, r = 0.25 * (1 - u) + 0.9 * sq(a) * u; return [r * Math.cos(a), r * Math.sin(a)]; }, 80), i === 0 || i === 4 ? 'oa-guide' : 'oa-path', true)).join(''),
  morph3d: () => range(7, (i, u) => pl(curve(s => [-0.9 * (1 - u) + (0.9 - 0.45 * Math.sin(Math.PI * s)) * u, -0.9 + 1.8 * s]), i === 0 || i === 6 ? 'oa-guide' : 'oa-path')).join(''),
  geodesic3d: () => {
    // rings at the same distance from each other, measured on the surface
    const rs = [];
    let d = 0, next = 0.1;
    for (let r = 0.02; r < 0.9; r += 0.004) { const dz = -2 * ZK * r * zf(r, 0); d += 0.004 * Math.hypot(1, dz); if (d >= next) { rs.push(r); next += 0.17; } }
    return rs.map(r => ring(r)).join('');
  },
  deburr3d: () => pl([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => pr(x, y, 0)), 'oa-path oa-thick', true),
};
const SURF_TOOL = { deburr3d: [1, 0.2], flat3d: [-0.9, -0.9], horizontal3d: [-0.6, 0.6], pencil3d: [0.8, 0], corner3d: [0.78, 0], steep3d: [0.3, 0.35], contour3d: [0.3, 0.35] };

// ---- a cut through stock and part: roughing in levels ----
const SEC_PART = 'M24 112V92H60C80 92 84 50 110 50S140 92 160 92H196V112Z';
const section = inner => rr(24, 18, 172, 94, 0, 'oa-stock') + raw(SEC_PART, 'oa-part')
  + `<clipPath id="oa-clip"><path d="M24 18H196V90H160C140 90 136 48 110 48C84 48 80 90 60 90H24Z"/></clipPath><g clip-path="url(#oa-clip)">${inner}</g>`;
const LEVELS = [32, 46, 60, 74, 88];

// ---- turning: the part in the chuck, seen from the side; and seen from the front ----
const T_TOP = [[32, 38], [95, 38], [95, 46], [150, 46], [160, 54], [190, 54]];
const turned = (hole = '') => rr(10, 26, 22, 78, 2, 'oa-holder') + pl([...T_TOP, ...T_TOP.slice().reverse().map(([x, y]) => [x, 130 - y])], 'oa-part', true) + hole + raw('M4 65H216', 'oa-axis');
const insert = (x, y) => rr(x - 5, y - 44, 10, 22, 0, 'oa-holder') + pl([[x, y], [x + 7, y - 12], [x, y - 24], [x - 7, y - 12]], 'oa-tool', true);
const blade = (x, y) => rr(x - 7, y - 50, 14, 16, 0, 'oa-holder') + rr(x - 3, y - 36, 6, 36, 0, 'oa-tool');
const front = () => circ(110, 65, 48, 'oa-part') + raw('M104 65H116M110 59V71', 'oa-axis');
const cyl = (stock = false) => rr(14, 26, 24, 78, 2, 'oa-holder') + (stock ? rr(38, 26, 146, 78, 0, 'oa-stock') : '') + rr(38, 35, 140, 60, 0, 'oa-part') + `<ellipse class="oa-side2" cx="178" cy="65" rx="8" ry="30"/>`;
const helix = (n, y0 = 35, y1 = 95) => range(n, i => raw(`M${f(42 + i * 132 / n)} ${y1}L${f(42 + (i + 1) * 132 / n)} ${y0}`)).join('');

const ART = {
  face: () => plate() + pl(zig(10, 26, 210, 104, 6)) + top(10, 26, 11),
  contour: () => plate() + rr(15, 7, 190, 116, 14, 'oa-path') + top(15, 65, 8),
  pocket: () => plate() + rr(58, 34, 104, 62, 8, 'oa-cut') + [0, 9, 18].map(d => rr(66 + d, 42 + d, 88 - 2 * d, 46 - 2 * d, 4, 'oa-path')).join('') + top(66, 65, 6),
  adaptive: () => plate() + rr(58, 34, 104, 62, 8, 'oa-cut') + pl(curl([[72, 49], [148, 49], [148, 65], [72, 65], [72, 81], [148, 81]], 7, 11)) + top(148, 81, 6),
  chamfer: () => plate() + rr(24, 16, 172, 98, 6, 'oa-band') + top(24, 65, 7),
  slot: () => plate() + rr(58, 54, 104, 22, 11, 'oa-cut') + raw('M69 65H151') + top(69, 65, 9),
  circular: () => plate() + circ(110, 65, 36, 'oa-cut') + pl(spiral(110, 65, 4, 27, 4)) + top(137, 65, 7),
  trace: () => plate() + raw('M48 88C80 14 108 116 138 52S176 38 178 74', 'oa-path oa-thick') + top(48, 88, 4),
  vcarve: () => plate() + pl([[70, 34], [89, 34], [110, 80], [131, 34], [150, 34], [119, 98], [101, 98]], 'oa-cut', true) + pl([[79, 36], [110, 95], [141, 36]]) + top(79, 36, 5),
  drill: () => block() + [70, 110, 150].map(x => raw(`M${x - 6} 58V96L${x} 101L${x + 6} 96V58Z`, 'oa-hole')).join('') + raw('M70 58V44H110V58M110 44H150V58', 'oa-rapid') + drill(110, 82, 10, 34),
  bore: () => block() + rr(88, 58, 44, 44, 0, 'oa-hole') + pl(range(40, (i, t) => [110 + 12 * Math.cos(TAU * 4 * t), 62 + 36 * t])) + mill(98 + 12, 100, 16, 50),
  thread: () => block() + rr(92, 58, 36, 46, 0, 'oa-hole') + pl(range(21, i => [92 + (i % 2 ? 4 : 0), 58 + i * 2.3])) + pl(range(21, i => [128 - (i % 2 ? 4 : 0), 58 + i * 2.3])) + mill(116, 98, 12, 48),
  probe: () => block() + raw('M110 20V50', 'oa-rapid') + raw('M110 8V46', 'oa-stylus') + circ(110, 52, 6, 'oa-tool') + raw('M12 86H22', 'oa-rapid') + raw('M4 86H22', 'oa-stylus') + circ(29, 86, 6, 'oa-tool'),
  adaptive3d: () => section(LEVELS.map((y, i) => pl(curl(i % 2 ? [[196, y], [24, y]] : [[24, y], [196, y]], 5, 9, 260))).join('')) + mill(40, 32, 10, 22),
  pocket3d: () => section(LEVELS.map(y => raw(`M24 ${y}H196`)).join('')) + mill(40, 32, 10, 22),
  rough3d: () => section(LEVELS.map(y => raw(`M24 ${y}H196`)).join('')) + mill(40, 32, 10, 22),
  plunge3d: () => section(range(12, i => raw(`M${32 + i * 14} 12V112`)).join('')) + drill(32, 60, 10, 30),
  rotaryRough: () => cyl(true) + helix(9, 26, 104) + mill(110, 26, 10, 18),
  rotary: () => cyl() + helix(12) + mill(110, 35, 8, 22, 0, true),
  rotaryWrap: () => cyl() + raw('M56 80C76 30 96 100 116 58S150 44 158 70', 'oa-path oa-thick') + mill(116, 35, 6, 22),
  tface: () => turned() + raw('M192 22V65') + insert(192, 46),
  trough: () => rr(32, 30, 164, 70, 0, 'oa-stock') + turned() + raw('M196 34H36M196 42H98M196 50H156') + insert(150, 34),
  tfinish: () => turned() + pl(T_TOP.map(([x, y]) => [x + 2, y - 3]).slice(1), 'oa-path oa-thick') + insert(125, 43),
  tgroove: () => turned(rr(118, 46, 12, 11, 0, 'oa-hole') + rr(118, 73, 12, 11, 0, 'oa-hole')) + raw('M124 20V56', 'oa-rapid') + blade(124, 57),
  tthread: () => turned() + pl(range(23, i => [98 + i * 2.3, i % 2 ? 46 : 42])) + pl(range(23, i => [98 + i * 2.3, i % 2 ? 84 : 88])) + insert(124, 42),
  tpart: () => turned() + raw('M44 14V65', 'oa-rapid') + blade(44, 64),
  tdrill: () => turned(rr(150, 60, 40, 10, 0, 'oa-hole')) + raw('M150 65L156 60H214V70H156Z', 'oa-tool'),
  tbore: () => turned(rr(128, 55, 62, 20, 0, 'oa-hole')) + raw('M190 56H130') + rr(140, 61, 76, 7, 0, 'oa-holder') + raw('M134 56L146 61H134Z', 'oa-tool'),
  tlive: () => front() + range(4, i => circ(110 + 29 * Math.cos(TAU * i / 4 + 0.6), 65 + 29 * Math.sin(TAU * i / 4 + 0.6), 6, 'oa-hole')).join('') + circ(110 + 29 * Math.cos(0.6), 65 + 29 * Math.sin(0.6), 6, 'oa-tool'),
  tslot: () => front() + rr(84, 57, 52, 16, 8, 'oa-cut') + raw('M92 65H128') + top(92, 65, 6),
  tflat: () => circ(110, 65, 48, 'oa-cut') + raw('M144 31.1V98.9A48 48 0 0 1 76 98.9V31.1A48 48 0 0 1 144 31.1Z', 'oa-part') + raw('M148 22V108M72 22V108') + top(148, 22, 5),
  tcontour: () => front() + pl(range(6, i => [110 + 34 * Math.cos(TAU * i / 6), 65 + 34 * Math.sin(TAU * i / 6)]), 'oa-path', true) + top(144, 65, 6),
  tpocket: () => front() + rr(86, 45, 48, 40, 6, 'oa-cut') + rr(93, 52, 34, 26, 3, 'oa-path') + rr(101, 60, 18, 10, 2, 'oa-path') + top(93, 65, 5),
  twrap: () => cyl() + raw('M56 80C76 30 96 100 116 58S150 44 158 70', 'oa-path oa-thick') + mill(116, 35, 6, 22),
  twpocket: () => cyl() + rr(74, 48, 68, 34, 6, 'oa-cut') + rr(81, 55, 54, 20, 3, 'oa-path') + mill(81, 35, 6, 22),
};

// the picture of an operation: 'pocket', 'parallel3d', 'parallel3d+5' (five axes: the tool leans to the surface); '' when there is none
export function opArt(key) {
  const [type, five] = String(key || '').split('+');
  let body = '';
  if (SURF[type]) { const [x, y] = SURF_TOOL[type] || [-0.35, -0.3]; body = base3() + SURF[type]() + tool3(x, y, five ? 24 : 0); }
  else if (ART[type]) body = ART[type]();
  return body ? `<svg class="opart" viewBox="0 0 220 130" xmlns="http://www.w3.org/2000/svg">${body}</svg>` : '';
}
export const OP_ART_KEYS = [...Object.keys(ART), ...Object.keys(SURF)];
