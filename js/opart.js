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
  tgrough: () => turned(rr(108, 46, 30, 11, 0, 'oa-hole') + rr(108, 73, 30, 11, 0, 'oa-hole')) + raw('M112 20V56M121 20V56M130 20V56', 'oa-rapid') + blade(130, 57),
  tgfinish: () => turned(rr(108, 46, 30, 11, 0, 'oa-hole') + rr(108, 73, 30, 11, 0, 'oa-hole')) + raw('M108 44V57H138V44', 'oa-path oa-thick') + blade(124, 57),
  tproject: () => turned() + raw('M70 40C96 28 120 50 150 38', 'oa-path oa-thick') + insert(150, 36),
  tchamfer: () => turned() + raw('M186 46L194 38', 'oa-path oa-thick') + insert(192, 40),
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

// ---- the tools of the sketch: what is drawn (thick), the points that are clicked, what was there before (dashed) ----
const TK = 'oa-path oa-thick';
const pt = (x, y) => circ(x, y, 3.5, 'oa-tool');
const arrow = (x0, y0, x1, y1, cls = 'oa-guide') => { const a = Math.atan2(y1 - y0, x1 - x0), w = (d, s) => f(x1 - 9 * Math.cos(a + s * 0.45)) + ' ' + f(y1 - 9 * Math.sin(a + s * 0.45)); return raw('M' + x0 + ' ' + y0 + 'L' + x1 + ' ' + y1 + 'M' + w(0, 1) + 'L' + x1 + ' ' + y1 + 'L' + w(0, -1), cls); };
const slotP = (x0, x1, y = 65, r = 20) => raw('M' + x0 + ' ' + (y - r) + 'H' + x1 + 'A' + r + ' ' + r + ' 0 0 1 ' + x1 + ' ' + (y + r) + 'H' + x0 + 'A' + r + ' ' + r + ' 0 0 1 ' + x0 + ' ' + (y - r) + 'Z', TK);
const ringP = (x, y, r, cls = TK) => raw('M' + (x - r) + ' ' + y + 'A' + r + ' ' + r + ' 0 1 0 ' + (x + r) + ' ' + y + 'A' + r + ' ' + r + ' 0 1 0 ' + (x - r) + ' ' + y + 'Z', cls);
const boxR = (x, y, w, h, cls = TK) => raw('M' + x + ' ' + y + 'H' + (x + w) + 'V' + (y + h) + 'H' + x + 'Z', cls);
const SKT = {
  sk_line: () => raw('M40 100L110 40L180 80', TK) + pt(40, 100) + pt(110, 40) + pt(180, 80),
  sk_rect: () => boxR(50, 30, 120, 70) + pt(50, 30) + pt(170, 100),
  sk_circle: () => ringP(110, 65, 42) + raw('M110 65H152', 'oa-guide') + pt(110, 65) + pt(152, 65),
  sk_arc: () => raw('M40 95A80 80 0 0 1 180 95', TK) + pt(40, 95) + pt(180, 95) + pt(110, 53.7),
  sk_ngon: () => pl(range(6, i => [110 + 44 * Math.cos(TAU * i / 6), 65 + 44 * Math.sin(TAU * i / 6)]), TK, true) + raw('M110 65H154', 'oa-guide') + pt(110, 65) + pt(154, 65),
  sk_spline: () => raw('M30 90C60 20 90 110 120 60S170 30 190 80', TK) + pt(30, 90) + pt(120, 60) + pt(190, 80),
  sk_ellipse: () => raw('M50 65A60 35 0 1 0 170 65A60 35 0 1 0 50 65Z', TK) + raw('M110 65H170M110 65V30', 'oa-guide') + pt(110, 65) + pt(170, 65) + pt(110, 30),
  sk_slot: () => slotP(70, 150) + raw('M70 65H150', 'oa-axis') + pt(70, 65) + pt(150, 65),
  sk_text: () => raw('M40 95L62 35L84 95M48 75H76M100 35V95H124A15 15 0 0 0 124 65H100M100 35H120A15 15 0 0 1 120 65M186 47A30 30 0 1 0 186 83', TK),
  sk_rectc: () => boxR(50, 30, 120, 70) + raw('M50 30L170 100M170 30L50 100', 'oa-axis') + pt(110, 65) + pt(170, 100),
  sk_rect3: () => pl([[50, 75], [140, 40], [156.3, 81.9], [66.3, 116.9]], TK, true) + pt(50, 75) + pt(140, 40) + pt(156.3, 81.9),
  sk_circle2: () => ringP(110, 65, 42) + raw('M68 65H152', 'oa-guide') + pt(68, 65) + pt(152, 65),
  sk_circle3: () => ringP(110, 65, 42) + pt(110, 23) + pt(73.6, 86) + pt(146.4, 86),
  sk_arcc: () => raw('M170 95A60 60 0 0 0 67.6 52.6', TK) + raw('M170 95H110L67.6 52.6', 'oa-axis') + pt(110, 95) + pt(170, 95) + pt(67.6, 52.6),
  sk_arct: () => raw('M30 100H100', 'oa-path') + raw('M100 100A50 50 0 0 0 150 50', TK) + pt(100, 100) + pt(150, 50),
  sk_conic: () => raw('M40 100Q110 10 180 100', TK) + raw('M40 100L110 10L180 100', 'oa-axis') + pt(40, 100) + pt(180, 100) + pt(110, 10),
  sk_splinecp: () => raw('M30 95C70 25 150 25 190 95', TK) + raw('M30 95L70 25H150L190 95', 'oa-axis') + pt(30, 95) + pt(70, 25) + pt(150, 25) + pt(190, 95),
  sk_slota: () => raw('M40.7 80A80 80 0 0 1 179.3 80A15 15 0 0 1 153.3 95A50 50 0 0 0 66.7 95A15 15 0 0 1 40.7 80Z', TK) + raw('M53.7 87.5A65 65 0 0 1 166.3 87.5', 'oa-axis') + pt(53.7, 87.5) + pt(166.3, 87.5) + pt(110, 120),
  sk_circlet2: () => raw('M30 110L110 20L190 110', 'oa-path') + ringP(110, 80, 39.8),
  sk_circlet3: () => pl([[30, 110], [190, 110], [110, 15]], 'oa-path', true) + ringP(110, 72.8, 37.2),
  sk_slotc: () => slotP(70, 150) + raw('M110 65H150', 'oa-guide') + pt(110, 65) + pt(150, 65),
  sk_slotl: () => slotP(70, 150) + raw('M50 65H170', 'oa-guide') + pt(50, 65) + pt(170, 65),
  sk_mirror: () => raw('M110 14V116', 'oa-axis') + raw('M40 95H90V40Z', 'oa-path') + raw('M180 95H130V40Z', TK),
  sk_pcirc: () => range(6, i => ringP(110 + 40 * Math.cos(TAU * i / 6), 65 + 40 * Math.sin(TAU * i / 6), 9, i ? 'oa-path' : TK)).join('') + pt(110, 65),
  sk_prect: () => range(6, i => boxR(42 + (i % 3) * 52, 30 + Math.floor(i / 3) * 44, 32, 26, i ? 'oa-path' : TK)).join(''),
  sk_project: () => quad3(-40, -40, 80, 80, -20, 'oa-stock') + quad3(-18, -18, 36, 36, -20, TK) + [[-18, 18], [18, 18], [18, -18]].map(([x, y]) => raw('M' + ip(x, y, 14).map(f).join(' ') + 'L' + ip(x, y, -20).map(f).join(' '), 'oa-axis')).join('') + box3(-18, -18, 14, 36, 36, 16, 0, 'oa-cut'),
  sk_projbody: () => quad3(-40, -40, 80, 80, -20, 'oa-stock') + quad3(-26, -18, 52, 36, -20, 'oa-cut') + quad3(-26, -18, 52, 36, -20, TK) + box3(-26, -18, 12, 52, 36, 22),
  sk_cutcurve: () => box3(-24, -24, -24, 48, 48, 56) + pl([ip(-24, 24, 4), ip(24, 24, 4), ip(24, -24, 4)], TK) + pl([ip(-40, 40, 4), ip(40, 40, 4), ip(40, -40, 4)], 'oa-axis'),
  sk_fillet: () => raw('M40 105V60A30 30 0 0 1 70 30H180', TK) + raw('M40 60V30H70', 'oa-axis'),
  sk_trim: () => raw('M30 65H190M110 20V65', TK) + raw('M110 65V110', 'oa-axis') + raw('M103 81L117 95M117 81L103 95', 'oa-guide'),
  sk_extend: () => raw('M30 40L100 70M170 25V115', TK) + arrow(100, 70, 170, 100),
  sk_break: () => raw('M30 65H98M122 65H190', TK) + pt(98, 65) + pt(122, 65),
  sk_blend: () => raw('M30 100L80 80M140 40L190 30', TK) + raw('M80 80C110 68 110 50 140 40', 'oa-guide'),
  sk_blendg2: () => raw('M30 95A45 45 0 0 1 75 50M150 50A40 40 0 0 1 190 90', TK) + raw('M75 50C95 50 125 28 150 50', 'oa-guide'),
  sk_offset: () => rr(50, 35, 120, 60, 10, TK) + rr(35, 20, 150, 90, 25, 'oa-guide'),
  sk_chamfer: () => raw('M40 105V60L70 30H180', TK) + raw('M40 60V30H70', 'oa-axis'),
  sk_move: () => boxR(36, 62, 54, 36, 'oa-axis') + boxR(130, 30, 54, 36) + arrow(63, 80, 150, 51),
  sk_rot: () => boxR(70, 78, 90, 24, 'oa-axis') + pl([[70, 102], [147.9, 57], [135.9, 36.2], [58, 81.2]], TK, true) + raw('M165 102A95 95 0 0 0 152.3 54.5', 'oa-guide') + pt(70, 102),
  sk_scale: () => boxR(40, 70, 50, 30, 'oa-axis') + boxR(40, 28, 120, 72) + arrow(96, 66, 150, 36) + pt(40, 100),
  // constraints (key sk_c_ + kind) and the dimension: before (dashed), after (thick)
  sk_c_horizontal: () => raw('M40 92L180 62', 'oa-axis') + raw('M40 65H180', TK) + pt(40, 65) + pt(180, 65),
  sk_c_vertical: () => raw('M88 20L132 110', 'oa-axis') + raw('M110 20V110', TK) + pt(110, 20) + pt(110, 110),
  sk_c_coincident: () => raw('M30 100L110 50', TK) + raw('M128 38L196 76', 'oa-axis') + raw('M110 50L186 90', TK) + pt(110, 50),
  sk_c_tangent: () => ringP(90, 72, 37) + raw('M30 35H190', TK) + pt(90, 35),
  sk_c_equal: () => raw('M40 45H140M75 92H175', TK) + raw('M87 38V52M93 38V52M122 85V99M128 85V99', 'oa-guide'),
  sk_c_parallel: () => raw('M40 55L175 30M40 105L175 80', TK) + raw('M100 52L112 38M100 102L112 88', 'oa-guide'),
  sk_c_perpendicular: () => raw('M40 100H180M110 100V25', TK) + raw('M110 86H124V100', 'oa-guide'),
  sk_c_fix: () => raw('M40 98L180 42', TK) + raw('M103 60V52A7 7 0 0 1 117 52V60', 'oa-guide') + rr(98, 60, 24, 18, 2, 'oa-tool'),
  sk_c_midpoint: () => raw('M40 92L180 42', TK) + raw('M110 67L150 112', 'oa-path') + pt(110, 67) + raw('M70 74L76 86M146 46L152 58', 'oa-guide'),
  sk_c_concentric: () => ringP(110, 65, 46) + ringP(110, 65, 22) + pt(110, 65),
  sk_c_collinear: () => raw('M30 82L90 66M134 54L194 38', TK) + raw('M90 66L134 54', 'oa-axis'),
  sk_c_symmetric: () => raw('M110 14V116', 'oa-axis') + raw('M60 45L82 100M160 45L138 100', TK) + pt(60, 45) + pt(160, 45) + raw('M60 45H160', 'oa-faint'),
  sk_dim: () => boxR(50, 58, 120, 48) + raw('M50 52V24M170 52V24M50 32H170M59 27L50 32L59 37M161 27L170 32L161 37', 'oa-guide'),
};
// the picture a tool of the sketch gets, by its label at the toolbar
export const SKETCH_ART = { 'Linie': 'sk_line', 'Rechteck': 'sk_rect', 'Kreis': 'sk_circle', '3-Punkt-Bogen': 'sk_arc', 'Polygon': 'sk_ngon', 'Spline': 'sk_spline', 'Ellipse': 'sk_ellipse', 'Langloch': 'sk_slot', 'Text': 'sk_text',
  'Mittelpunkt-Rechteck': 'sk_rectc', '3-Punkt-Rechteck': 'sk_rect3', '2-Punkt-Kreis': 'sk_circle2', '3-Punkt-Kreis': 'sk_circle3', 'Mittelpunkt-Bogen': 'sk_arcc', 'Tangentialbogen': 'sk_arct', 'Konische Kurve': 'sk_conic',
  'Kontrollpunkt-Spline': 'sk_splinecp', 'Langloch am Bogen': 'sk_slota', 'Kreis an zwei Linien': 'sk_circlet2', 'Kreis an drei Linien': 'sk_circlet3', 'Mittelpunkt-Langloch': 'sk_slotc', 'Gesamtlänge-Langloch': 'sk_slotl',
  'Spiegeln': 'sk_mirror', 'Kreis-Muster': 'sk_pcirc', 'Rechteck-Muster': 'sk_prect', 'Projizieren': 'sk_project', 'Körperumriss projizieren': 'sk_projbody', 'Schnittkurven': 'sk_cutcurve', 'Abrunden': 'sk_fillet', 'Stutzen': 'sk_trim',
  'Verlängern': 'sk_extend', 'Auftrennen': 'sk_break', 'Verschmelzungskurve': 'sk_blend', 'Krümmungsstetig verbinden': 'sk_blendg2', 'Versatz': 'sk_offset', 'Fase': 'sk_chamfer', 'Verschieben/Kopieren': 'sk_move', 'Drehen': 'sk_rot', 'Skalieren': 'sk_scale' };
Object.assign(ART, SKT);

// the picture of an operation: 'pocket', 'parallel3d', 'parallel3d+5' (five axes: the tool leans to the surface); '' when there is none
export function opArt(key) {
  const [type, five] = String(key || '').split('+');
  let body = '';
  if (SURF[type]) { const [x, y] = SURF_TOOL[type] || [-0.35, -0.3]; body = base3() + SURF[type]() + tool3(x, y, five ? 24 : 0); }
  else if (ART[type]) body = ART[type]();
  return body ? `<svg class="opart" viewBox="0 0 220 130" xmlns="http://www.w3.org/2000/svg">${body}</svg>` : '';
}
export const OP_ART_KEYS = [...Object.keys(ART), ...Object.keys(SURF)];

// ---- settings of an operation: an explanation and two pictures side by side (without / with) ----
const lines = (ys, x0 = 30, x1 = 190, cls = 'oa-path') => ys.map(y => raw(`M${x0} ${y}H${x1}`, cls)).join('');
const rapid = d => raw(d, 'oa-rapid');
const ROWS = [26, 42, 58, 74, 90, 106];
const pocketP = () => plate() + rr(44, 28, 132, 74, 4, 'oa-cut');
const blendP = (y0, before, after) => rr(24, y0 - 14, 172, 80, 4, 'oa-part') + lines([y0, y0 + 52], 40, 180, 'oa-guide') + lines([13, 26, 39].map(d => y0 + d), 40, 180)
  + lines(range(before, i => y0 - 13 * (i + 1)), 40, 180) + lines(range(after, i => y0 + 52 + 13 * (i + 1)), 40, 180) + top(40, before ? y0 - 13 * before : y0, 5);
const stepP = () => raw('M30 114V40H90V86H190V114Z', 'oa-part');
const diag = (c, x0 = 30, y0 = 22, x1 = 190, y1 = 108) => { const a = [Math.max(x0, c - y1), 0], b = [Math.min(x1, c - y0), 0]; a[1] = c - a[0]; b[1] = c - b[0]; return a[0] < b[0] ? pl([a, b]) : ''; };
const holeP = turns => block() + rr(88, 58, 44, 44, 0, 'oa-hole') + pl(range(turns * 16, (i, t) => [110 + 12 * Math.cos(TAU * turns * t), 62 + 36 * t])) + mill(122, 100, 16, 50);
const onOff = ['Ausgeschaltet', 'Eingeschaltet'];
// label of the setting (as written in the dialog) → [explanation, caption, picture, caption, picture]
const PARAM = {
  'Reihenfolge für kürzere Verbindungen': ['Die Reihen wechseln von beiden Seiten zur Mitte. Der Fräser schneidet weiter nur in einer Richtung, fährt aber im Eilgang nicht jedes Mal über das ganze Teil zurück.', onOff[0],
    () => plate() + lines(ROWS) + ROWS.slice(1).map((y, i) => rapid(`M190 ${ROWS[i]}L30 ${y}`)).join('') + top(30, 26, 6), onOff[1],
    () => plate() + lines(ROWS) + rapid('M190 26V106M30 106V42M190 42V90M30 90V58M190 58V74') + top(30, 26, 6)],
  'Offene Taschen optimieren': ['Flächen mit einer Wand auf der einen und offener Kante auf der anderen Seite: Die Bahnen folgen der Wand und laufen über die offenen Kanten hinaus, der Fräser kommt von außen herein.', onOff[0],
    () => plate() + rr(24, 16, 172, 34, 6, 'oa-side2') + [0, 11, 22].map(d => rr(32 + d, 57 + d, 156 - 2 * d, 50 - 2 * d, 3, 'oa-path')).join('') + top(54, 82, 5), onOff[1],
    () => plate() + rr(24, 16, 172, 34, 6, 'oa-side2') + lines([58, 72, 86, 100, 114], 10, 210) + top(10, 114, 5)],
  'Einfahrdurchgänge': ['Zusätzliche Bahnen vor der ersten Leitkurve. Der Fräser nähert sich dem Modell Bahn für Bahn, statt gleich mit voller Breite zu beginnen.', 'Keine Einfahrdurchgänge', () => blendP(42, 0, 0), 'Zwei Einfahrdurchgänge', () => blendP(42, 2, 0)],
  'Ausfahrdurchgänge': ['Zusätzliche Bahnen nach der zweiten Leitkurve. Der Fräser läuft Bahn für Bahn aus dem Modell heraus.', 'Keine Ausfahrdurchgänge', () => blendP(26, 0, 0), 'Zwei Ausfahrdurchgänge', () => blendP(26, 0, 2)],
  'Tiefenschnitte': ['Das Material wird in mehreren Schnitten übereinander abgetragen statt in einem. Jeder Schnitt geht höchstens um die Tiefenzustellung tiefer.', 'Ein Schnitt',
    () => rr(36, 30, 148, 28, 0, 'oa-stock') + block() + lines([58], 30, 190) + mill(36, 58, 12, 34), 'Drei Schnitte', () => rr(36, 30, 148, 28, 0, 'oa-stock') + block() + lines([38, 48, 58], 30, 190) + mill(36, 38, 12, 20)],
  'Tangentiale Verlängerung': ['Die Bahn wird an beiden Enden um dieses Maß geradeaus verlängert.', 'Ohne Verlängerung', () => plate() + rr(58, 54, 104, 22, 11, 'oa-cut') + raw('M69 65H151') + top(69, 65, 9),
    'Mit Verlängerung', () => plate() + rr(34, 54, 152, 22, 11, 'oa-cut') + raw('M45 65H175') + top(45, 65, 9)],
  'Minimaler Schneidradius': ['Innenecken der Bahn werden mit diesem Radius gerundet. Der Fräser muss in der Ecke nicht abbremsen und rattert weniger.', 'Scharfe Ecken',
    () => pocketP() + [0, 11, 22].map(d => rr(52 + d, 36 + d, 116 - 2 * d, 58 - 2 * d, 0, 'oa-path')).join('') + top(52, 65, 5), 'Gerundete Ecken', () => pocketP() + [0, 11, 22].map(d => rr(52 + d, 36 + d, 116 - 2 * d, 58 - 2 * d, 12 - d / 3, 'oa-path')).join('') + top(52, 65, 5)],
  'Schlichtdurchgang am Umriss': ['Nach den parallelen Bahnen fährt der Fräser einmal am Rand der Fläche entlang und nimmt die Zacken weg, die an den Wendepunkten stehen bleiben.', onOff[0],
    () => pocketP() + pl(zig(54, 38, 166, 92, 6)) + top(54, 38, 5), onOff[1], () => pocketP() + pl(zig(54, 38, 166, 92, 6)) + rr(52, 36, 116, 58, 2, 'oa-path oa-thick') + top(52, 65, 5)],
  'Bahnabstand': ['Abstand von Bahn zu Bahn. Ein kleiner Abstand gibt eine glattere Fläche, braucht aber länger.', 'Großer Abstand', () => plate() + pl(zig(34, 26, 186, 104, 5)) + top(34, 26, 6), 'Kleiner Abstand', () => plate() + pl(zig(34, 26, 186, 104, 12)) + top(34, 26, 6)],
  'Bahnwinkel': ['Richtung der parallelen Bahnen, gemessen von der X-Achse.', '0°', () => plate() + lines(ROWS) + top(30, 26, 6), '45°', () => plate() + range(12, i => diag(72 + i * 20)).join('') + top(30, 62, 6)],
  'Zusätzlich um 90° gedrehte Bahnen': ['Die Fläche wird ein zweites Mal quer zu den ersten Bahnen überfahren. Das nimmt die Rillen weg, die zwischen den Bahnen stehen bleiben.', onOff[0],
    () => plate() + lines(ROWS) + top(30, 26, 6), onOff[1], () => plate() + lines(ROWS) + range(9, i => raw(`M${38 + i * 18} 22V108`)).join('') + top(38, 22, 6)],
  'Rampenwinkel verwenden': ['Die Wendel taucht mit dem angegebenen Winkel ein statt mit einer festen Steigung je Umdrehung. So bleibt die Belastung des Fräsers bei jedem Durchmesser gleich.', 'Feste Steigung', () => holeP(2), 'Flacher Rampenwinkel', () => holeP(6)],
  'Radiales Aufmaß': ['Material, das an den Wänden stehen bleibt – für einen späteren Schlichtgang.', 'Ohne Aufmaß', () => stepP() + mill(96, 86, 12, 50), 'Mit Aufmaß', () => stepP() + rr(90, 40, 7, 46, 0, 'oa-cut') + mill(103, 86, 12, 50)],
  'Axiales Aufmaß': ['Material, das am Boden stehen bleibt – für einen späteren Schlichtgang.', 'Ohne Aufmaß', () => stepP() + mill(96, 86, 12, 50), 'Mit Aufmaß', () => stepP() + rr(90, 79, 100, 7, 0, 'oa-cut') + mill(96, 79, 12, 44)],
  'Aufmaß': ['Material, das an Wand und Boden stehen bleibt – für einen späteren Schlichtgang.', 'Ohne Aufmaß', () => stepP() + mill(96, 86, 12, 50), 'Mit Aufmaß', () => stepP() + raw('M90 40H97V79H190V86H90Z', 'oa-cut') + mill(103, 79, 12, 44)],
  'Haltestege': ['Schmale Stege bleiben stehen und halten das Teil im Rohteil, bis es ganz ausgefräst ist. Sie werden danach von Hand getrennt.', 'Ohne Haltestege', () => plate() + rr(15, 7, 190, 116, 14, 'oa-path') + top(15, 65, 8),
    'Mit Haltestegen', () => plate() + rr(15, 7, 190, 116, 14, 'oa-path') + [[104, 2, 12, 14], [104, 114, 12, 14], [10, 59, 14, 12], [196, 59, 14, 12]].map(q => rr(...q, 0, 'oa-side2')).join('') + top(15, 40, 8)],
  'Eckenfreistich (Dogbone)': ['In jeder Innenecke fährt der Fräser ein Stück in die Ecke hinein. So passt ein Gegenstück mit scharfen Ecken in die Tasche.', onOff[0],
    () => plate() + rr(50, 32, 120, 66, 9, 'oa-cut') + rr(59, 41, 102, 48, 0, 'oa-path') + top(59, 65, 9), onOff[1],
    () => plate() + rr(50, 32, 120, 66, 9, 'oa-cut') + [[53, 35], [167, 35], [53, 95], [167, 95]].map(([x, y]) => circ(x, y, 9, 'oa-cut')).join('') + raw('M59 41L53 35L59 41H161L167 35L161 41V89L167 95L161 89H59L53 95L59 89Z') + top(59, 65, 9)],
  'Durchgänge wiederholen': ['Die letzte Tiefe wird ein zweites Mal gefahren. Das nimmt weg, was stehen blieb, weil der Fräser beim ersten Mal abgedrängt wurde.'],
  'Schlichtdurchgang wiederholen': ['Der letzte Durchgang wird ein zweites Mal gefahren. Das nimmt weg, was stehen blieb, weil der Fräser beim ersten Mal abgedrängt wurde.'],
};
// ---- modelling: a body seen from above at an angle, and cuts through it ----
const ip = (x, y, z) => [110 + (x - y) * 0.866, 90 + (x + y) * 0.5 - z];
// a block from (x0, y0, z0); its top is smaller by "inset" all round (draft)
const box3 = (x0, y0, z0, dx, dy, dz, inset = 0, topCls = 'oa-part') => {
  const x1 = x0 + dx, y1 = y0 + dy, z1 = z0 + dz, a = x0 + inset, b = y0 + inset, c = x1 - inset, d = y1 - inset;
  return pl([ip(x0, y1, z0), ip(x1, y1, z0), ip(c, d, z1), ip(a, d, z1)], 'oa-side', true) + pl([ip(x1, y0, z0), ip(x1, y1, z0), ip(c, d, z1), ip(c, b, z1)], 'oa-side2', true)
    + pl([ip(a, b, z1), ip(c, b, z1), ip(c, d, z1), ip(a, d, z1)], topCls, true);
};
const quad3 = (x0, y0, dx, dy, z, cls) => pl([ip(x0, y0, z), ip(x0 + dx, y0, z), ip(x0 + dx, y0 + dy, z), ip(x0, y0 + dy, z)], cls, true);
// the sketch plane, as a line round the visible sides of a block
const waist = (x0, y0, dx, dy, z) => pl([ip(x0, y0 + dy, z), ip(x0 + dx, y0 + dy, z), ip(x0 + dx, y0, z)], 'oa-guide');
const cyl3 = (half = false) => half
  ? raw('M62 46V96A48 20 0 0 0 158 96V46Z', 'oa-side2') + raw('M62 46A48 20 0 0 1 158 46Z', 'oa-part')
  : raw('M62 46V96A48 20 0 0 0 158 96V46Z', 'oa-side') + '<ellipse class="oa-part" cx="110" cy="46" rx="48" ry="20"/>';
const corner2 = (r, round) => raw('M40 112V28H' + (180 - r) + (round ? 'A' + r + ' ' + r + ' 0 0 1 180 ' + (28 + r) : 'L180 ' + (28 + r)) + 'V112Z', 'oa-part')
  + raw('M' + (180 - r) + ' 28' + (round ? 'A' + r + ' ' + r + ' 0 0 1 180 ' + (28 + r) : 'L180 ' + (28 + r)), 'oa-path oa-thick');
const holes2 = pts => pts.map(([x, y]) => circ(x, y, 7, 'oa-hole')).join('');
const blockS = () => rr(36, 30, 148, 84, 0, 'oa-part');
const MODEL = {
  'extrude|Abstand': ['Höhe, um die das Profil ausgetragen wird. Ein negativer Wert zieht in die Gegenrichtung.', 'Kleiner Abstand', () => box3(-30, -30, 0, 60, 60, 12) + waist(-30, -30, 60, 60, 0),
    'Großer Abstand', () => box3(-30, -30, 0, 60, 60, 48) + waist(-30, -30, 60, 60, 0)],
  'extrude|Ausdehnung': ['Eine Seite: von der Skizzenebene aus in eine Richtung. Symmetrisch: nach beiden Seiten gleich weit. Zwei Seiten: nach jeder Seite mit eigenem Abstand.', 'Eine Seite',
    () => box3(-30, -30, 0, 60, 60, 44) + waist(-30, -30, 60, 60, 0), 'Symmetrisch', () => box3(-30, -30, -10, 60, 60, 44) + waist(-30, -30, 60, 60, 12)],
  'extrude|Schrägungswinkel': ['Die Seitenwände neigen sich um diesen Winkel. Positiv: der Körper wird nach oben schmaler.', 'Ohne Schräge', () => box3(-30, -30, 0, 60, 60, 44), 'Mit Schräge', () => box3(-30, -30, 0, 60, 60, 44, 11)],
  'extrude|Richtung': ['Dreht die Richtung um, in die das Profil ausgetragen wird.', 'Nach oben', () => box3(-30, -30, 0, 60, 60, 40) + waist(-30, -30, 60, 60, 0), 'Nach unten', () => box3(-30, -30, -30, 60, 60, 40, 0, 'oa-part') + quad3(-30, -30, 60, 60, 10, 'oa-guide')],
  'extrude|Operation': ['Neuer Körper legt einen eigenen Körper an. Verbinden fügt Material an einen vorhandenen Körper an, Ausschneiden nimmt Material weg, Schnittmenge behält nur das Gemeinsame.', 'Material anfügen',
    () => box3(-36, -36, -8, 72, 72, 14) + box3(-16, -16, 6, 32, 32, 30, 0, 'oa-cut'), 'Material wegnehmen', () => box3(-36, -36, -8, 72, 72, 30) + quad3(-16, -16, 32, 32, 22, 'oa-hole')],
  'revolve|Winkel': ['Winkel, um den das Profil um die Achse gedreht wird. 360° ergibt einen vollen Drehkörper.', '360°', () => cyl3(), '180°', () => cyl3(true)],
  'fillet|Radius': ['Radius, mit dem die gewählten Kanten abgerundet werden.', 'Kleiner Radius', () => corner2(12, true), 'Großer Radius', () => corner2(40, true)],
  'fillet|Alle Kanten': ['Rundet alle Kanten des Körpers ab statt nur die gewählten.', 'Gewählte Kante', () => corner2(22, true), 'Alle Kanten', () => rr(40, 28, 140, 84, 22, 'oa-part') + rr(40, 28, 140, 84, 22, 'oa-path oa-thick')],
  'chamfer|Abstand': ['Breite der Fase, gemessen von der Kante aus.', 'Kleiner Abstand', () => corner2(12, false), 'Großer Abstand', () => corner2(40, false)],
  'shell|Wandstärke': ['Dicke der Wand, die beim Aushöhlen stehen bleibt.', 'Dünne Wand', () => raw('M40 28H47V105H173V28H180V112H40Z', 'oa-part'), 'Dicke Wand', () => raw('M40 28H58V94H162V28H180V112H40Z', 'oa-part')],
  'hole|Typ': ['Einfache Bohrung, Bohrung mit zylindrischer Senkung für Schraubenköpfe oder mit Kegelsenkung für Senkschrauben.', 'Zylindersenkung', () => blockS() + raw('M92 30V54H102V114H118V54H128V30Z', 'oa-hole'),
    'Kegelsenkung', () => blockS() + raw('M90 30L102 46V114H118V46L130 30Z', 'oa-hole')],
  'hole|Durchgehend': ['Die Bohrung geht durch den ganzen Körper, die Tiefe wird nicht gebraucht.', 'Sackloch', () => blockS() + raw('M102 30V78L110 83L118 78V30Z', 'oa-hole'), 'Durchgehend', () => blockS() + raw('M102 30V114H118V30Z', 'oa-hole')],
  'hole|Bohrerspitze 118°': ['Der Grund der Bohrung bekommt den Kegel, den die Spitze des Bohrers hinterlässt.', 'Flacher Grund', () => blockS() + raw('M102 30V82H118V30Z', 'oa-hole'), 'Mit Bohrerspitze', () => blockS() + raw('M102 30V78L110 83L118 78V30Z', 'oa-hole')],
  'pattern|Art': ['Rechteckig: in Reihen und Spalten. Kreisförmig: rund um eine Achse. Entlang Pfad: an einer Skizzenlinie entlang.', 'Rechteckig', () => plate() + holes2(range(8, i => [56 + (i % 4) * 36, 46 + Math.floor(i / 4) * 38])),
    'Kreisförmig', () => plate() + holes2(range(6, i => [110 + 34 * Math.cos(TAU * i / 6), 65 + 34 * Math.sin(TAU * i / 6)]))],
  'pattern|Anzahl': ['Wie oft das Feature insgesamt vorkommt, das Original mitgezählt.', '3', () => plate() + holes2(range(3, i => [50 + i * 60, 65])), '5', () => plate() + holes2(range(5, i => [50 + i * 30, 65]))],
  'pattern|Abstand': ['Abstand von einem Exemplar zum nächsten.', 'Kleiner Abstand', () => plate() + holes2(range(4, i => [50 + i * 20, 65])), 'Großer Abstand', () => plate() + holes2(range(4, i => [50 + i * 40, 65]))],
  'mirror|Spiegelebene': ['Ebene, an der das Feature gespiegelt wird. Das Spiegelbild folgt jeder Änderung am Original.', 'Original', () => plate() + rr(40, 40, 36, 50, 4, 'oa-cut') + raw('M110 8V122', 'oa-axis'),
    'Mit Spiegelbild', () => plate() + rr(40, 40, 36, 50, 4, 'oa-cut') + rr(144, 40, 36, 50, 4, 'oa-cut') + raw('M110 8V122', 'oa-axis')],
  'draft|Winkel': ['Winkel, um den die gewählten Flächen geneigt werden – damit das Teil aus der Form kommt.', 'Ohne Formschräge', () => raw('M24 112V88H70V30H150V88H196V112Z', 'oa-part'), 'Mit Formschräge', () => raw('M24 112V88H62L78 30H142L158 88H196V112Z', 'oa-part')],
  'thread|Modelliert': ['Das Gewinde wird als echte Geometrie in das Modell geschnitten. Ausgeschaltet bleibt es eine Angabe für Zeichnung und Fertigung – das rechnet schneller.', onOff[0], () => rr(84, 16, 52, 98, 0, 'oa-part'),
    onOff[1], () => pl([...range(17, i => [84 + (i % 2 ? 6 : 0), 16 + i * 6.1]), ...range(17, i => [136 - (i % 2 ? 0 : 6), 113.6 - i * 6.1])], 'oa-part', true)],
  'coil|Windungen': ['Anzahl der Umläufe der Wendel auf ihrer ganzen Höhe.', '3', () => pl(range(120, (i, t) => [110 + 42 * Math.cos(TAU * 3 * t), 16 + 98 * t]), 'oa-path oa-thick'), '7', () => pl(range(240, (i, t) => [110 + 42 * Math.cos(TAU * 7 * t), 16 + 98 * t]), 'oa-path oa-thick')],
  'pipe|Wandstärke': ['Dicke der Rohrwand. Der Außendurchmesser bleibt, das Rohr wird innen enger.', 'Dünne Wand', () => circ(110, 65, 48, 'oa-part') + circ(110, 65, 41, 'oa-hole'), 'Dicke Wand', () => circ(110, 65, 48, 'oa-part') + circ(110, 65, 26, 'oa-hole')],
  'plane|Abstand': ['Abstand der neuen Ebene von der Bezugsebene.', 'Kleiner Abstand', () => quad3(-34, -34, 68, 68, -14, 'oa-part') + quad3(-34, -34, 68, 68, -2, 'oa-cut'), 'Großer Abstand', () => quad3(-34, -34, 68, 68, -14, 'oa-part') + quad3(-34, -34, 68, 68, 34, 'oa-cut')],
  'combine|Operation': ['Verbinden macht aus beiden Körpern einen. Ausschneiden zieht den Werkzeugkörper vom Zielkörper ab. Schnittmenge behält nur, was beide gemeinsam haben.', 'Verbinden',
    () => circ(88, 65, 40, 'oa-part') + circ(136, 65, 34, 'oa-part') + circ(88, 65, 39, 'oa-fill') + circ(136, 65, 33, 'oa-fill'), 'Ausschneiden', () => circ(88, 65, 40, 'oa-part') + circ(136, 65, 34, 'oa-hole')],
  'move|Als Kopie': ['Der Körper bleibt an seinem Platz, an der neuen Stelle entsteht ein zweiter.', 'Verschieben', () => rr(30, 60, 60, 44, 4, 'oa-stock') + rr(126, 24, 60, 44, 4, 'oa-part') + rapid('M60 82L156 46'),
    'Als Kopie', () => rr(30, 60, 60, 44, 4, 'oa-part') + rr(126, 24, 60, 44, 4, 'oa-part') + rapid('M60 82L156 46')],
  'loft|Geradlinig': ['Die Profile werden mit geraden Flächen verbunden statt mit einem weichen Übergang.', 'Weicher Übergang', () => raw('M40 112C40 70 88 70 88 24H132C132 70 180 70 180 112Z', 'oa-part'), 'Geradlinig', () => raw('M40 112L88 24H132L180 112Z', 'oa-part')],
};
// ---- more settings: holes, sheet metal, surfaces, the setup, depth of cut ----
const holeS = (w, depth, cbW = 0, cbD = 0) => blockS() + raw('M' + (110 - w / 2) + ' 30V' + (30 + depth) + 'H' + (110 + w / 2) + 'V30Z', 'oa-hole') + (cbW ? rr(110 - cbW / 2, 30, cbW, cbD, 0, 'oa-hole') : '');
const sinkS = e => blockS() + raw('M' + f(102 - e) + ' 30L102 46V114H118V46L' + f(118 + e) + ' 30Z', 'oa-hole');
const ringT = (R, r) => circ(110, 65, R + r, 'oa-part') + circ(110, 65, R - r, 'oa-hole');
const threadS = n => pl([[84, 16], ...range(n, i => [84 + (i % 2 ? 6 : 0), 16 + i * 6.1]), [84, 16 + n * 6.1], [84, 113.6], [136, 113.6], [136, 16 + n * 6.1], ...range(n, i => [136 - ((n - 1 - i) % 2 ? 6 : 0), 16 + (n - 1 - i) * 6.1]), [136, 16]], 'oa-part', true);
const bendS = (r, t) => raw('M40 112V' + (112 - t) + 'H' + (150 - r) + 'A' + r + ' ' + r + ' 0 0 0 150 ' + (112 - t - r) + 'V30H' + (150 + t) + 'V' + (112 - t - r) + 'A' + (r + t) + ' ' + (r + t) + ' 0 0 1 ' + (150 - r) + ' 112Z', 'oa-part');
const slabS = t => raw('M30 84C80 34 140 34 190 84V' + (84 + t) + 'C140 ' + (34 + t) + ' 80 ' + (34 + t) + ' 30 ' + (84 + t) + 'Z', 'oa-part');
const gridM = n => rr(40, 25, 140, 80, 0, 'oa-part') + range(n - 1, i => raw('M' + f(40 + (i + 1) * 140 / n) + ' 25V105', 'oa-faint')).join('') + range(Math.round(n * 4 / 7) - 1, (i, t, m = Math.round(n * 4 / 7)) => raw('M40 ' + f(25 + (i + 1) * 80 / m) + 'H180', 'oa-faint')).join('')
  + range(n, i => { const m = Math.round(n * 4 / 7), w = 140 / n, hh = 80 / m; return range(m, j => raw('M' + f(40 + i * w) + ' ' + f(25 + (j + 1) * hh) + 'L' + f(40 + (i + 1) * w) + ' ' + f(25 + j * hh), 'oa-faint')).join(''); }).join('');
const levelsS = ys => rr(36, 22, 148, 36, 0, 'oa-stock') + block() + lines(ys, 30, 190) + mill(36, ys[0], 12, 14);
const clearS = y => block() + rapid('M56 58V' + y + 'H164V58') + mill(56, y + 0.01, 10, 12);
const tabsP = w => plate() + rr(15, 7, 190, 116, 14, 'oa-path') + [[110 - w / 2, 2, w, 14], [110 - w / 2, 114, w, 14], [10, 65 - w / 2, 14, w], [196, 65 - w / 2, 14, w]].map(q => rr(...q, 0, 'oa-side2')).join('') + top(15, 34, 8);
const stepTip = 'Tiefe, die der Fräser je Schnitt höchstens abnimmt. Kleine Zustellung schont den Fräser, braucht aber mehr Schnitte.';
const stepPics = ['Große Zustellung', () => levelsS([40, 58]), 'Kleine Zustellung', () => levelsS([29, 36, 43, 50, 58])];
const MORE = {
  'hole|Durchmesser': ['Durchmesser der Bohrung.', 'Kleiner Durchmesser', () => holeS(10, 84), 'Großer Durchmesser', () => holeS(34, 84)],
  'hole|Tiefe': ['Tiefe der Bohrung, gemessen von der Fläche bis zum Grund.', 'Geringe Tiefe', () => holeS(16, 24), 'Große Tiefe', () => holeS(16, 66)],
  'hole|Senk-Ø': ['Durchmesser der Senkung – so groß, dass der Schraubenkopf hineinpasst.', 'Kleine Senkung', () => holeS(14, 84, 26, 20), 'Große Senkung', () => holeS(14, 84, 54, 20)],
  'hole|Senktiefe': ['Tiefe der Senkung – so tief, dass der Schraubenkopf nicht übersteht.', 'Flache Senkung', () => holeS(14, 84, 40, 10), 'Tiefe Senkung', () => holeS(14, 84, 40, 36)],
  'hole|Senkwinkel': ['Winkel des Senkkegels, passend zum Kopf der Senkschraube.', '90°', () => sinkS(16), '120°', () => sinkS(27.7)],
  'torus|Ringradius': ['Abstand von der Mitte des Rings bis zur Mitte des Rohrs.', 'Kleiner Ringradius', () => ringT(22, 10), 'Großer Ringradius', () => ringT(40, 10)],
  'torus|Rohrradius': ['Radius des runden Querschnitts.', 'Kleiner Rohrradius', () => ringT(34, 5), 'Großer Rohrradius', () => ringT(34, 16)],
  'fillet|Veränderlicher Radius': ['Der Radius wächst gleichmäßig vom Anfang zum Ende der Kante.', 'Gleicher Radius', () => plate() + rr(24, 16, 172, 9, 4, 'oa-cut'), 'Veränderlicher Radius', () => plate() + raw('M24 16H196V44L24 20Z', 'oa-cut')],
  'thread|Volle Länge': ['Das Gewinde läuft über die ganze Länge der Fläche. Ausgeschaltet gilt die angegebene Länge.', onOff[0], () => threadS(8), onOff[1], () => threadS(17)],
  'emboss|Art': ['Erhaben: Skizze oder Text stehen aus der Fläche heraus. Vertieft: sie werden in die Fläche gesenkt.', 'Erhaben', () => raw('M36 114V60H90V44H130V60H184V114Z', 'oa-part'), 'Vertieft', () => raw('M36 114V60H90V76H130V60H184V114Z', 'oa-part')],
  'emboss|Tiefe': ['Wie weit Skizze oder Text aus der Fläche heraustreten oder in sie hineingehen.', 'Geringe Tiefe', () => raw('M36 114V60H90V53H130V60H184V114Z', 'oa-part'), 'Große Tiefe', () => raw('M36 114V60H90V32H130V60H184V114Z', 'oa-part')],
  'rib|Dicke': ['Dicke der Rippe, quer zu ihrer Linie gemessen.', 'Dünne Rippe', () => plate() + rr(40, 63, 140, 4, 0, 'oa-cut'), 'Dicke Rippe', () => plate() + rr(40, 57, 140, 16, 0, 'oa-cut')],
  'sheet|Biegeradius innen': ['Radius an der Innenseite der Biegung. Zu kleine Radien lassen das Blech reißen.', 'Kleiner Biegeradius', () => bendS(4, 10), 'Großer Biegeradius', () => bendS(30, 10)],
  'sheet|Blechdicke': ['Dicke des Blechs. Sie gilt für das ganze Teil.', 'Dünnes Blech', () => bendS(12, 5), 'Dickes Blech', () => bendS(12, 16)],
  'thicken|Dicke': ['Wandstärke, die die Fläche bekommt.', 'Geringe Dicke', () => slabS(5), 'Große Dicke', () => slabS(22)],
  'offsetsurf|Abstand': ['Abstand der Kopie von der ursprünglichen Fläche.', 'Kleiner Abstand', () => raw('M30 96C80 46 140 46 190 96', 'oa-path oa-thick') + raw('M30 86C80 36 140 36 190 86', 'oa-guide'), 'Großer Abstand', () => raw('M30 96C80 46 140 46 190 96', 'oa-path oa-thick') + raw('M30 60C80 10 140 10 190 60', 'oa-guide')],
  'scale|Faktor': ['Faktor, um den der Körper größer oder kleiner wird. 1 lässt ihn, wie er ist.', '0,5', () => box3(-15, -15, 0, 30, 30, 22), '2', () => box3(-34, -34, -10, 68, 68, 50)],
  'meshop|Kantenlänge': ['Länge der Dreieckskanten nach dem Vernetzen. Kurze Kanten geben die Form genauer wieder, machen das Netz aber größer.', 'Lange Kanten', () => gridM(4), 'Kurze Kanten', () => gridM(10)],
  'setup|Rohteilversatz': ['Material, das rund um das Modell zum Rohteil hinzukommt.', 'Kleiner Versatz', () => rr(56, 36, 108, 58, 0, 'oa-stock') + rr(60, 40, 100, 50, 4, 'oa-part'), 'Großer Versatz', () => rr(36, 16, 148, 98, 0, 'oa-stock') + rr(60, 40, 100, 50, 4, 'oa-part')],
  'setup|Sicherheitshöhe': ['Höhe über dem Rohteil, auf der der Fräser im Eilgang zwischen den Operationen fährt.', 'Niedrig', () => clearS(46), 'Hoch', () => clearS(22)],
  'setup|Rückzugshöhe': ['Höhe, auf die der Fräser nach einem Schnitt zurückzieht, bevor er zur nächsten Stelle fährt.', 'Niedrig', () => clearS(46), 'Hoch', () => clearS(22)],
  'Max. Tiefenzustellung': [stepTip, ...stepPics],
  'Zustellung in Z': [stepTip, ...stepPics],
  'Zustellung Z': [stepTip, ...stepPics],
  'Fasenbreite': ['Breite der Fase, die an der Kante entsteht.', 'Schmale Fase', () => corner2(10, false), 'Breite Fase', () => corner2(34, false)],
  'Als Spirale verbinden': ['Die Ringe werden zu einer durchgehenden Spirale verbunden. Der Fräser setzt zwischen den Bahnen nicht ab.', 'Einzelne Ringe', () => plate() + [14, 28, 42].map(r => circ(110, 65, r, 'oa-path')).join('') + top(152, 65, 5),
    'Spirale', () => plate() + pl(spiral(110, 65, 4, 44, 4)) + top(154, 65, 5)],
  'Haltestegbreite': ['Breite jedes Haltestegs. Breite Stege halten sicherer, machen aber mehr Arbeit beim Abtrennen.', 'Schmale Stege', () => tabsP(6), 'Breite Stege', () => tabsP(22)],
};
// ---- the remaining settings ----
const cylG = (rx, h) => { const ry = rx * 0.42, y = 98 - h; return raw('M' + (110 - rx) + ' ' + y + 'V98A' + rx + ' ' + f(ry) + ' 0 0 0 ' + (110 + rx) + ' 98V' + y + 'Z', 'oa-side') + '<ellipse class="oa-part" cx="110" cy="' + y + '" rx="' + rx + '" ry="' + f(ry) + '"/>'; };
const thHole = n => blockS() + pl([[101, 30], ...range(n, i => [101 - (i % 2 ? 3 : 0), 30 + i * 6]), [101, 30 + n * 6], [101, 114], [119, 114], [119, 30 + n * 6], ...range(n, i => [119 + ((n - 1 - i) % 2 ? 3 : 0), 30 + (n - 1 - i) * 6]), [119, 30]], 'oa-hole', true);
const cornerA = (dx, dy) => raw('M40 112V28H' + (180 - dx) + 'L180 ' + (28 + dy) + 'V112Z', 'oa-part') + raw('M' + (180 - dx) + ' 28L180 ' + (28 + dy), 'oa-path oa-thick');
const gridH = (nx, ny, sx, sy) => plate() + circ(46, 40, 7, 'oa-cut') + holes2(range(nx * ny, i => [46 + (i % nx) * sx, 40 + Math.floor(i / nx) * sy]).slice(1));
const ribS = h => raw('M30 112V100H190V112Z', 'oa-part') + raw('M30 100V26H42V100Z', 'oa-part') + raw('M42 100V' + (100 - h) + 'L' + f(42 + h * 1.5) + ' 100Z', 'oa-cut');
const threadP = (n, step) => pl([[84, 16], ...range(n, i => [84 + (i % 2 ? 6 : 0), 16 + i * step]), [84, 16 + n * step], [84, 113.6], [136, 113.6], [136, 16 + n * step], ...range(n, i => [136 - ((n - 1 - i) % 2 ? 6 : 0), 16 + (n - 1 - i) * step]), [136, 16]], 'oa-part', true);
const coilP = (turns, amp, h) => pl(range(turns * 36, (i, t) => [110 + amp * Math.cos(TAU * turns * t), 114 - h + h * t]), 'oa-path oa-thick');
const tiltQ = dz => quad3(-34, -34, 68, 68, -14, 'oa-part') + pl([ip(-34, -34, -14 + dz), ip(34, -34, -14 + dz * 0.5), ip(34, 34, -14), ip(-34, 34, -14 + dz * 0.5)], 'oa-cut', true);
const rotR = a => { const c = Math.cos(a), s = Math.sin(a); return pl([[-50, -28], [50, -28], [50, 28], [-50, 28]].map(([x, y]) => [110 + x * c - y * s, 65 + x * s + y * c]), 'oa-part', true); };
const tabS = h => blockS() + rr(100, 30, 20, 84 - h, 0, 'oa-hole') + rr(100, 114 - h, 20, h, 0, 'oa-cut');
const tabsN = xs => plate() + rr(15, 7, 190, 116, 14, 'oa-path') + xs.flatMap(x => [[x - 6, 2, 12, 14], [x - 6, 114, 12, 14]]).map(q => rr(...q, 0, 'oa-side2')).join('') + top(15, 34, 8);
const peckS = ys => holeS(16, 70) + lines(ys, 102, 118) + drill(110, 60, 12, 40);
const arcsP = ds => ds.map(d => raw('M30 ' + (96 + d) + 'C80 ' + (36 + d) + ' 140 ' + (36 + d) + ' 190 ' + (96 + d), d ? 'oa-path' : 'oa-path oa-thick')).join('');
const orderS = up => rr(36, 22, 148, 36, 0, 'oa-stock') + block() + lines([29, 36, 43, 50, 58], 30, 150) + raw(up ? 'M170 60V26M164 33L170 26L176 33' : 'M170 26V60M164 53L170 60L176 53', 'oa-guide');
const peckTip = 'Der Bohrer geht in Stufen dieser Tiefe hinein und zieht dazwischen zurück, damit die Späne herauskommen.';
const REST = {
  'box|Länge (X)': ['Ausdehnung des Quaders in X.', 'Kurz', () => box3(-14, -30, 0, 28, 60, 30), 'Lang', () => box3(-36, -30, 0, 72, 60, 30)],
  'box|Breite (Y)': ['Ausdehnung des Quaders in Y.', 'Schmal', () => box3(-30, -14, 0, 60, 28, 30), 'Breit', () => box3(-30, -36, 0, 60, 72, 30)],
  'box|Höhe (Z)': ['Ausdehnung des Quaders in Z.', 'Niedrig', () => box3(-30, -30, 0, 60, 60, 10), 'Hoch', () => box3(-30, -30, 0, 60, 60, 50)],
  'cylinder|Radius': ['Radius des Zylinders.', 'Kleiner Radius', () => cylG(18, 50), 'Großer Radius', () => cylG(48, 50)],
  'cylinder|Höhe (Z)': ['Höhe des Zylinders.', 'Niedrig', () => cylG(36, 14), 'Hoch', () => cylG(36, 66)],
  'sphere|Radius': ['Radius der Kugel.', 'Kleiner Radius', () => circ(110, 65, 20, 'oa-part') + raw('M96 58A16 16 0 0 1 108 49', 'oa-faint'), 'Großer Radius', () => circ(110, 65, 50, 'oa-part') + raw('M74 50A40 40 0 0 1 104 27', 'oa-faint')],
  'extrude|Abstand 2': ['Abstand auf der zweiten Seite der Skizzenebene.', 'Kleiner Abstand 2', () => box3(-30, -30, -6, 60, 60, 36) + waist(-30, -30, 60, 60, 0), 'Großer Abstand 2', () => box3(-30, -30, -26, 60, 60, 56) + waist(-30, -30, 60, 60, 0)],
  'extrude|Gesamtabstand': ['Gesamte Höhe des Körpers. Sie verteilt sich je zur Hälfte auf beide Seiten der Skizzenebene.', 'Kleiner Gesamtabstand', () => box3(-30, -30, -6, 60, 60, 16) + waist(-30, -30, 60, 60, 2), 'Großer Gesamtabstand', () => box3(-30, -30, -20, 60, 60, 52) + waist(-30, -30, 60, 60, 6)],
  'hole|Gewindebohrung': ['Die Bohrung bekommt ein Innengewinde. Gebohrt wird mit dem Kernloch-Durchmesser.', onOff[0], () => holeS(18, 84), onOff[1], () => thHole(14)],
  'hole|Gewindetiefe': ['Wie tief das Gewinde in die Bohrung reicht.', 'Kurzes Gewinde', () => thHole(5), 'Langes Gewinde', () => thHole(11)],
  'chamfer|Art': ['Gleicher Abstand: an beiden Flächen gleich breit. Zwei Abstände: an jeder Fläche eine eigene Breite. Abstand und Winkel: Breite an einer Fläche und Neigung der Fase.', 'Gleicher Abstand', () => cornerA(30, 30), 'Zwei Abstände', () => cornerA(54, 22)],
  'chamfer|Winkel': ['Neigung der Fase gegen die erste Fläche.', '30°', () => cornerA(40, 23), '60°', () => cornerA(23, 40)],
  'pattern|Winkel': ['Winkel, über den die Exemplare verteilt werden. 360° verteilt sie rundum.', '360°', () => plate() + holes2(range(6, i => [110 + 34 * Math.cos(TAU * i / 6), 65 + 34 * Math.sin(TAU * i / 6)])), '180°', () => plate() + holes2(range(4, i => [110 + 34 * Math.cos(Math.PI + Math.PI * i / 3), 82 + 34 * Math.sin(Math.PI + Math.PI * i / 3)]))],
  'pattern|Anzahl 1': ['Anzahl der Exemplare in der ersten Richtung, das Original mitgezählt.', '2', () => gridH(2, 2, 40, 44), '4', () => gridH(4, 2, 40, 44)],
  'pattern|Anzahl 2': ['Anzahl der Exemplare in der zweiten Richtung, das Original mitgezählt.', '1', () => gridH(4, 1, 40, 44), '3', () => gridH(4, 3, 40, 24)],
  'pattern|Abstand 1': ['Abstand der Exemplare in der ersten Richtung.', 'Kleiner Abstand', () => gridH(4, 2, 18, 44), 'Großer Abstand', () => gridH(4, 2, 42, 44)],
  'pattern|Abstand 2': ['Abstand der Exemplare in der zweiten Richtung.', 'Kleiner Abstand', () => gridH(4, 2, 40, 18), 'Großer Abstand', () => gridH(4, 2, 40, 50)],
  'mirror|Ebenenversatz': ['Verschiebt die Spiegelebene um dieses Maß. Das Spiegelbild rückt um das Doppelte weiter.', 'Ohne Versatz', () => plate() + rr(56, 40, 30, 50, 4, 'oa-cut') + rr(110, 40, 30, 50, 4, 'oa-cut') + raw('M98 8V122', 'oa-axis'),
    'Mit Versatz', () => plate() + rr(56, 40, 30, 50, 4, 'oa-cut') + rr(150, 40, 30, 50, 4, 'oa-cut') + raw('M118 8V122', 'oa-axis')],
  'rib|Höhe': ['Höhe der Rippe von ihrer Linie bis zum Körper.', 'Niedrige Rippe', () => ribS(22), 'Hohe Rippe', () => ribS(62)],
  'thread|Länge': ['Länge des Gewindes, gemessen vom Anfang der Fläche.', 'Kurzes Gewinde', () => threadP(5, 6.1), 'Langes Gewinde', () => threadP(12, 6.1)],
  'thread|Steigung': ['Weg, den das Gewinde je Umdrehung zurücklegt. Feingewinde haben eine kleine Steigung.', 'Feine Steigung', () => threadP(24, 4), 'Grobe Steigung', () => threadP(10, 9.6)],
  'coil|Höhe': ['Höhe der ganzen Wendel.', 'Niedrig', () => coilP(5, 40, 44), 'Hoch', () => coilP(5, 40, 98)],
  'coil|Durchmesser': ['Durchmesser der Wendel, gemessen in der Mitte des Drahts.', 'Kleiner Durchmesser', () => coilP(5, 18, 98), 'Großer Durchmesser', () => coilP(5, 50, 98)],
  'pipe|Außen-Ø': ['Außendurchmesser des Rohrs.', 'Kleiner Durchmesser', () => circ(110, 65, 24, 'oa-part') + circ(110, 65, 17, 'oa-hole'), 'Großer Durchmesser', () => circ(110, 65, 50, 'oa-part') + circ(110, 65, 43, 'oa-hole')],
  'plane|Winkel': ['Winkel, um den die neue Ebene gegen die Bezugsebene geneigt ist.', 'Kleiner Winkel', () => tiltQ(14), 'Großer Winkel', () => tiltQ(52)],
  'sheet|Spalt': ['Abstand, der zwischen benachbarten Laschen frei bleibt.', 'Kleiner Spalt', () => rr(30, 30, 78, 70, 0, 'oa-part') + rr(112, 30, 78, 70, 0, 'oa-part'), 'Großer Spalt', () => rr(30, 30, 68, 70, 0, 'oa-part') + rr(122, 30, 68, 70, 0, 'oa-part')],
  'scale|Als Kopie': ['Der Körper bleibt, wie er ist; der skalierte entsteht zusätzlich.', 'Skalieren', () => rr(86, 44, 48, 42, 4, 'oa-stock') + rr(40, 14, 140, 102, 4, 'oa-part'), 'Als Kopie', () => rr(40, 14, 140, 102, 4, 'oa-part') + rr(86, 44, 48, 42, 4, 'oa-cut')],
  'move|Drehung um Z': ['Dreht den Körper um die Z-Achse durch den Drehpunkt.', '0°', () => rotR(0), '30°', () => rotR(Math.PI / 6)],
  'combine|Werkzeug behalten': ['Der Werkzeugkörper bleibt nach dem Kombinieren als eigener Körper erhalten.', onOff[0], () => circ(88, 65, 40, 'oa-part') + circ(136, 65, 34, 'oa-hole'), onOff[1], () => circ(88, 65, 40, 'oa-part') + circ(136, 65, 34, 'oa-hole') + circ(136, 65, 33, 'oa-cut')],
  'meshop|Wandstärke': ['Dicke der Wand, die beim Aushöhlen des Netzes stehen bleibt.', 'Dünne Wand', () => rr(40, 22, 140, 86, 10, 'oa-part') + rr(46, 28, 128, 74, 6, 'oa-hole'), 'Dicke Wand', () => rr(40, 22, 140, 86, 10, 'oa-part') + rr(62, 44, 96, 42, 4, 'oa-hole')],
  'meshop|Löcher schließen': ['Öffnungen im Netz werden mit Dreiecken geschlossen, damit ein dichter Körper entsteht.', onOff[0], () => gridM(5) + pl([[96, 51.7], [124, 51.7], [124, 78.3], [96, 78.3]], 'oa-hole', true), onOff[1], () => gridM(5)],
  'offsetface|Abstand': ['Maß, um das die gewählten Flächen nach außen (positiv) oder nach innen (negativ) rücken.', 'Kleiner Abstand', () => box3(-30, -30, 0, 60, 60, 16, 0, 'oa-cut'), 'Großer Abstand', () => box3(-30, -30, 0, 60, 60, 44, 0, 'oa-cut')],
  'Haltesteghöhe': ['Höhe des Stegs, der am Grund der Kontur stehen bleibt.', 'Niedriger Steg', () => tabS(6), 'Hoher Steg', () => tabS(28)],
  'Haltesteg-Abstand': ['Abstand von Haltesteg zu Haltesteg entlang der Kontur.', 'Großer Abstand', () => tabsN([110]), 'Kleiner Abstand', () => tabsN([50, 90, 130, 170])],
  'Anzahl der Tiefenschnitte': ['In so vielen Schnitten übereinander wird das Material abgetragen.', '2', () => levelsS([40, 58]), '4', () => levelsS([34, 42, 50, 58])],
  'Bahnabstand (flach)': ['Abstand von Bahn zu Bahn in den flachen Bereichen.', 'Großer Abstand', () => plate() + pl(zig(34, 26, 186, 104, 5)) + top(34, 26, 6), 'Kleiner Abstand', () => plate() + pl(zig(34, 26, 186, 104, 12)) + top(34, 26, 6)],
  'Zustelltiefe': [peckTip, 'Große Stufen', () => peckS([65, 100]), 'Kleine Stufen', () => peckS([44, 58, 72, 86, 100])],
  'Entspantiefe': [peckTip, 'Große Stufen', () => peckS([65, 100]), 'Kleine Stufen', () => peckS([44, 58, 72, 86, 100])],
  'Überlappung': ['Die Bahn läuft am Ende um dieses Maß über ihren Anfang hinaus. So bleibt an der Nahtstelle keine Marke stehen.', 'Ohne Überlappung', () => plate() + rr(44, 28, 132, 74, 10, 'oa-path') + top(110, 28, 6),
    'Mit Überlappung', () => plate() + rr(44, 28, 132, 74, 10, 'oa-path') + raw('M110 28H150', 'oa-path oa-thick') + top(110, 28, 6)],
  'Zusätzliche Bahnen je Seite': ['Neben der Bahn in der Ecke kommen auf jeder Seite so viele weitere Bahnen dazu.', '0', () => arcsP([0]), '2', () => arcsP([-22, -11, 0, 11, 22])],
  'Reihenfolge von unten nach oben': ['Die Schnitte werden von der tiefsten Ebene aufwärts gefahren statt von oben nach unten.', 'Von oben nach unten', () => orderS(false), 'Von unten nach oben', () => orderS(true)],
};
// ---- fields that many features share (key "any|label": used when the kind of feature has no explanation of its own) ----
const sideQ = (x, y0, dy, z0, dz, cls) => pl([ip(x, y0, z0), ip(x, y0 + dy, z0), ip(x, y0 + dy, z0 + dz), ip(x, y0, z0 + dz)], cls, true);
const axisG = (a, b) => raw('M' + a.map(f).join(' ') + 'L' + b.map(f).join(' '), 'oa-axis');
const contourD = cw => plate() + rr(50, 34, 120, 62, 8, 'oa-path') + top(50, 65, 7) + (cw ? raw('M40 78V96M35 88L40 97L45 88', 'oa-guide') : raw('M40 52V34M35 42L40 33L45 42', 'oa-guide'));
const GENERIC = {
  'any|X': ['Lage oder Weg entlang der X-Achse.', 'Kleiner Wert', () => axisG(ip(-55, 0, 0), ip(55, 0, 0)) + box3(-46, -12, 0, 24, 24, 20), 'Großer Wert', () => axisG(ip(-55, 0, 0), ip(55, 0, 0)) + box3(18, -12, 0, 24, 24, 20)],
  'any|Y': ['Lage oder Weg entlang der Y-Achse.', 'Kleiner Wert', () => axisG(ip(0, -55, 0), ip(0, 55, 0)) + box3(-12, -46, 0, 24, 24, 20), 'Großer Wert', () => axisG(ip(0, -55, 0), ip(0, 55, 0)) + box3(-12, 18, 0, 24, 24, 20)],
  'any|Z': ['Lage oder Weg entlang der Z-Achse (nach oben).', 'Kleiner Wert', () => quad3(-34, -34, 68, 68, -20, 'oa-stock') + box3(-12, -12, -20, 24, 24, 20), 'Großer Wert', () => quad3(-34, -34, 68, 68, -20, 'oa-stock') + axisG(ip(0, 0, -20), ip(0, 0, 16)) + box3(-12, -12, 16, 24, 24, 20)],
  'any|Symmetrisch': ['Trägt von der Ausgangsebene nach beiden Seiten gleich weit auf.', onOff[0], () => box3(-30, -30, 0, 60, 60, 36) + waist(-30, -30, 60, 60, 0), onOff[1], () => box3(-30, -30, -18, 60, 60, 36) + waist(-30, -30, 60, 60, 0)],
  'any|Drehung': ['Dreht das Element um seine Mitte.', '0°', () => rotR(0), '30°', () => rotR(Math.PI / 6)],
  'any|Versatz': ['Verschiebt das Element um diesen Abstand von seiner Ausgangslage weg.', 'Ohne Versatz', () => quad3(-34, -34, 68, 68, -10, 'oa-cut'), 'Mit Versatz', () => quad3(-34, -34, 68, 68, -10, 'oa-stock') + axisG(ip(0, 0, -10), ip(0, 0, 22)) + quad3(-34, -34, 68, 68, 22, 'oa-cut')],
  'any|Richtung': ['Kehrt die Richtung um, in die das Feature wirkt.', 'Nach oben', () => box3(-30, -30, 0, 60, 60, 40) + waist(-30, -30, 60, 60, 0), 'Nach unten', () => box3(-30, -30, -30, 60, 60, 40, 0, 'oa-part') + quad3(-30, -30, 60, 60, 10, 'oa-guide')],
  'any|Skizze': ['Die Skizze, deren Profile oder Kurven das Feature verwendet. Zum Ändern ins Feld klicken und die Skizze im Modell oder im Browser wählen.', 'Skizze', () => quad3(-40, -40, 80, 80, -10, 'oa-stock') + quad3(-24, -24, 48, 48, -10, 'oa-path oa-thick'), 'Ergebnis', () => quad3(-40, -40, 80, 80, -10, 'oa-stock') + box3(-24, -24, -10, 48, 48, 34)],
  'any|Fläche': ['Zum Wählen ins Feld klicken und die Fläche am Körper anklicken.', 'Deckfläche gewählt', () => box3(-30, -30, -20, 60, 60, 44, 0, 'oa-cut'), 'Seitenfläche gewählt', () => box3(-30, -30, -20, 60, 60, 44) + sideQ(30, -30, 60, -20, 44, 'oa-cut')],
  'any|Flächen': ['Zum Wählen ins Feld klicken und die Flächen am Körper anklicken; ein zweiter Klick nimmt eine Fläche wieder heraus.', 'Eine Fläche', () => box3(-30, -30, -20, 60, 60, 44, 0, 'oa-cut'), 'Mehrere Flächen', () => box3(-30, -30, -20, 60, 60, 44, 0, 'oa-cut') + sideQ(30, -30, 60, -20, 44, 'oa-cut')],
  'any|Körper': ['Zum Wählen ins Feld klicken und den Körper im Modell oder im Browser anklicken.', 'Erster Körper', () => box3(-46, -16, -10, 32, 32, 30, 0, 'oa-cut') + box3(14, -16, -10, 32, 32, 30), 'Zweiter Körper', () => box3(-46, -16, -10, 32, 32, 30) + box3(14, -16, -10, 32, 32, 30, 0, 'oa-cut')],
  'any|Ebene': ['Die Ebene, auf die sich das Feature bezieht: eine Ursprungsebene, eine Arbeitsebene oder eine ebene Fläche.', 'Waagerechte Ebene', () => box3(-22, -22, -20, 44, 44, 20) + quad3(-40, -40, 80, 80, 0, 'oa-cut'), 'Senkrechte Ebene', () => box3(-22, -22, -20, 44, 44, 20) + sideQ(0, -40, 80, -30, 64, 'oa-cut')],
  'any|Pfad': ['Die Kurve, an der das Profil entlanggeführt wird.', 'Profil und Pfad', () => raw('M40 100C80 100 80 40 180 40', 'oa-guide') + circ(40, 100, 9, 'oa-cut'), 'Ergebnis', () => raw('M40 91C71 91 71 31 180 31M40 109C89 109 89 49 180 49', 'oa-path oa-thick') + circ(40, 100, 9, 'oa-cut') + circ(180, 40, 9, 'oa-part')],
  'any|Größe': ['Größe des Elements.', 'Klein', () => box3(-14, -14, -10, 28, 28, 20), 'Groß', () => box3(-34, -34, -22, 68, 68, 44)],
  'any|Breite': ['Breite des Elements.', 'Schmal', () => rr(90, 30, 40, 70, 0, 'oa-part'), 'Breit', () => rr(40, 30, 140, 70, 0, 'oa-part')],
  'any|Drehrichtung': ['Legt fest, ob rechts oder links herum gedreht wird.', 'Rechts herum', () => circ(110, 65, 34, 'oa-part') + raw('M110 20A45 45 0 0 1 155 65M149 55L155 66L162 56', 'oa-guide'), 'Links herum', () => circ(110, 65, 34, 'oa-part') + raw('M110 20A45 45 0 0 0 65 65M58 56L65 66L71 55', 'oa-guide')],
  'any|Sichtbar': ['Blendet das Element in der Ansicht ein oder aus. Ausgeblendet bleibt es Teil des Modells.', onOff[0], () => quad3(-30, -30, 60, 60, -20, 'oa-stock') + quad3(-30, -30, 60, 60, 20, 'oa-stock'), onOff[1], () => box3(-30, -30, -20, 60, 60, 40)],
  'any|Geschlossen': ['Verbindet den letzten Punkt wieder mit dem ersten.', onOff[0], () => raw('M40 100L70 35L150 30L180 95', 'oa-path oa-thick'), onOff[1], () => raw('M40 100L70 35L150 30L180 95Z', 'oa-path oa-thick')],
  'any|Mitte X': ['Lage der Mitte entlang der X-Achse.'],
  'any|Mitte Y': ['Lage der Mitte entlang der Y-Achse.'],
  'any|Mitte Z': ['Lage der Mitte entlang der Z-Achse.'],
  'Fräsrichtung': ['Gleichlauf: Die Schneide läuft in Vorschubrichtung aus dem Material heraus – sauberere Fläche, weniger Verschleiß, die übliche Wahl. Gegenlauf: Die Schneide läuft gegen den Vorschub ins Material.', 'Gleichlauf', () => contourD(false), 'Gegenlauf', () => contourD(true)],
};
// ---- joints and the sketch ----
const armJ = a => { const c = Math.cos(a), s = Math.sin(a); return rr(30, 84, 160, 16, 2, 'oa-part') + pl([[-7, 7], [70, 7], [70, -7], [-7, -7]].map(([x, y]) => [70 + x * c + y * s, 84 - x * s + y * c]), 'oa-cut', true) + circ(70, 84, 4, 'oa-tool'); };
const slideJ = x => rr(30, 84, 160, 16, 2, 'oa-part') + rr(x, 62, 44, 22, 2, 'oa-cut');
const arrowJ = (x0, x1, y) => raw('M' + x0 + ' ' + y + 'H' + x1 + 'M' + (x1 - 7 * Math.sign(x1 - x0)) + ' ' + (y - 5) + 'L' + x1 + ' ' + y + 'L' + (x1 - 7 * Math.sign(x1 - x0)) + ' ' + (y + 5), 'oa-guide');
const stopJ = on => armJ(on ? 0.9 : 2.3) + (on ? raw('M70 84L128 26', 'oa-axis') : '');
const gridS = n => rr(24, 16, 172, 98, 0, 'oa-stock') + range(n + 1, i => raw('M' + f(24 + (172 * i) / n) + ' 16V114', 'oa-faint')).join('') + range(Math.round(n * 0.57) + 1, i => raw('M24 ' + f(16 + (98 * i) / Math.round(n * 0.57)) + 'H196', 'oa-faint')).join('');
const JOINT = {
  'Spirale': ['Die Ringe eines flachen Bereichs werden zu einer durchgehenden Bahn verbunden: einmal um den Umriss, dann wandert jede Umdrehung zum nächsten Ring nach innen. Es gibt keine Übergänge von Ring zu Ring.', onOff[0], () => plate() + [0, 14, 28, 42].map(d => rr(34 + d, 24 + d, 152 - 2 * d, 82 - 2 * d, 6, 'oa-path')).join('') + top(34, 40, 6),
    onOff[1], () => plate() + pl(range(4 * 48 + 1, i => { const tt = i / 48, d = 3.5 * tt, a = TAU * tt; return [110 + (76 - d * 4) * Math.cos(a), 65 + (41 - d * 2.6) * Math.sin(a)]; })) + top(186, 65, 6)],
  'joint|Art': ['Legt fest, wie sich die Komponente gegen ihren Bezug bewegen darf: gar nicht (starr), drehen, schieben, drehen und schieben, in einer Ebene oder um einen Punkt.', 'Drehgelenk', () => armJ(0.6) + raw('M118 84A48 48 0 0 0 110 57', 'oa-guide'), 'Schiebegelenk', () => slideJ(60) + arrowJ(112, 160, 73)],
  'joint|Achse': ['Richtung, um die gedreht oder entlang der geschoben wird.', 'Achse Z', () => armJ(0.6), 'Achse X', () => slideJ(60) + raw('M20 73H200', 'oa-axis')],
  'joint|Umkehren': ['Dreht die Komponente an der Verbindungsstelle um, sodass sie von der anderen Seite anliegt.', onOff[0], () => rr(30, 70, 160, 16, 2, 'oa-part') + rr(84, 44, 52, 26, 2, 'oa-cut'), onOff[1], () => rr(30, 44, 160, 16, 2, 'oa-part') + rr(84, 60, 52, 26, 2, 'oa-cut')],
  'joint|Abstand': ['Abstand der beiden Verbindungsstellen entlang der Achse.', 'Ohne Abstand', () => rr(30, 84, 160, 16, 2, 'oa-part') + rr(84, 58, 52, 26, 2, 'oa-cut'), 'Mit Abstand', () => rr(30, 84, 160, 16, 2, 'oa-part') + rr(84, 36, 52, 26, 2, 'oa-cut') + raw('M110 62V84', 'oa-axis')],
  'joint|Winkel': ['Verdreht die Komponente an der Verbindungsstelle um die Achse.', '0°', () => armJ(0), '45°', () => armJ(Math.PI / 4)],
  'joint|Grenzen': ['Die Bewegung endet an Minimum und Maximum. Ohne Grenzen dreht oder schiebt das Gelenk frei.', onOff[0], () => armJ(2.3) + raw('M118 84A48 48 0 1 0 22 84', 'oa-guide'), onOff[1], () => stopJ(true) + raw('M118 84A48 48 0 0 0 104 50', 'oa-guide')],
  'joint|Minimum': ['Kleinster Wert der Bewegung (Grad beim Drehen, Millimeter beim Schieben).'],
  'joint|Maximum': ['Größter Wert der Bewegung (Grad beim Drehen, Millimeter beim Schieben).'],
  'joint|Kontakt (Anschlag)': ['Die Bewegung hält an, sobald die Komponente einen anderen Körper berührt.', onOff[0], () => armJ(0.2) + rr(120, 60, 30, 24, 2, 'oa-side2'), onOff[1], () => armJ(0.42) + rr(120, 60, 30, 24, 2, 'oa-side2')],
  'joint|Folgt Gelenk': ['Dieses Gelenk bewegt sich mit einem anderen mit – über eine Übersetzung, ein Zahnradpaar, Zahnstange und Ritzel, eine Schraube oder einen Nocken.', 'Frei', () => circ(76, 65, 34, 'oa-part') + circ(154, 65, 22, 'oa-part') + circ(76, 65, 4, 'oa-tool') + circ(154, 65, 4, 'oa-tool'),
    'Folgt', () => circ(82, 65, 34, 'oa-part') + circ(138, 65, 22, 'oa-cut') + circ(82, 65, 4, 'oa-tool') + circ(138, 65, 4, 'oa-tool') + raw('M82 22A43 43 0 0 1 112 34M138 96A31 31 0 0 1 116 87', 'oa-guide')],
  'sketch|Skizzenraster': ['Abstand der Rasterlinien in der Skizze.', 'Grobes Raster', () => gridS(7), 'Feines Raster', () => gridS(21)],
  'sketch|Fangen': ['Der Mauszeiger rastet beim Zeichnen auf Rasterpunkte, Endpunkte und Mittelpunkte ein.', onOff[0], () => gridS(7) + raw('M40 96L131 47', 'oa-path oa-thick') + circ(131, 47, 4, 'oa-tool'), onOff[1], () => gridS(7) + raw('M48.6 100L122.3 44', 'oa-path oa-thick') + circ(122.3, 44, 4, 'oa-tool')],
  'sketch|Schnitt': ['Blendet beim Skizzieren alles vor der Skizzenebene aus, damit die Ebene im Körper frei liegt.', onOff[0], () => box3(-30, -30, 0, 60, 60, 40), onOff[1], () => box3(-30, -30, 0, 60, 60, 16, 0, 'oa-cut')],
  'sketch|Ansehen': ['Dreht die Ansicht senkrecht auf die Skizzenebene.', 'Schräg', () => quad3(-34, -34, 68, 68, 0, 'oa-cut'), 'Senkrecht', () => rr(66, 21, 88, 88, 0, 'oa-cut')],
};
// ---- sheet metal: every field of the sheet, its flanges and the dialogs of the BLECH tab ----
const neutS = (r, t, k) => bendS(r, t) + raw('M40 ' + f(112 - t + k * t) + 'H' + (150 - r) + 'A' + f(r + k * t) + ' ' + f(r + k * t) + ' 0 0 0 ' + f(150 + k * t) + ' ' + (112 - t - r) + 'V30', 'oa-guide');
const dimV = (x, y0, y1) => raw('M' + x + ' ' + y0 + 'V' + y1 + 'M' + (x - 5) + ' ' + y0 + 'H' + (x + 5) + 'M' + (x - 5) + ' ' + y1 + 'H' + (x + 5), 'oa-path');
const dimHh = (y, x0, x1) => raw('M' + x0 + ' ' + y + 'H' + x1 + 'M' + x0 + ' ' + (y - 5) + 'V' + (y + 5) + 'M' + x1 + ' ' + (y - 5) + 'V' + (y + 5), 'oa-path');
const cornerF = closed => rr(40, 14, 108, 74, 0, 'oa-part') + raw('M148 14V88M40 88H148', 'oa-guide')
  + (closed ? pl([[150, 14], [182, 14], [182, 120], [150, 90]], 'oa-cut', true) + pl([[40, 90], [147, 90], [179, 122], [40, 122]], 'oa-cut', true) : rr(150, 14, 32, 74, 0, 'oa-cut') + rr(40, 90, 108, 32, 0, 'oa-cut'));
const baseFl = (x, w, extra = '') => rr(40, 62, 140, 52, 0, 'oa-part') + raw('M40 62H180', 'oa-guide') + rr(x, 30, w, 31, 0, 'oa-cut') + extra;
const tabsS = n => rr(40, 26, 140, 54, 0, 'oa-part') + range(n, i => rr(40 + (140 / n) * (i + 0.5) - 9, 80, 18, 16, 0, 'oa-part')).join('');
const sideL = pts => pl(pts, TK);
const coneS = (d0, d1, hh) => pl([[110 - d0 / 2, 110], [110 + d0 / 2, 110], [110 + d1 / 2, 110 - hh], [110 - d1 / 2, 110 - hh]], 'oa-part', true);
const ringGap = (R, t, gap) => circ(110, 65, R, 'oa-part') + circ(110, 65, R - t, 'oa-hole') + rr(110 - gap / 2, 63 + R - t, gap, t + 4, 0, 'oa-hole');
const transT = (w, hh, d, dx = 0, n = 3) => { const x0 = 110 - w / 2, y0 = 65 - hh / 2, cs = [[x0, y0], [x0 + w, y0], [x0 + w, y0 + hh], [x0, y0 + hh]]; return rr(x0, y0, w, hh, 0, 'oa-part') + cs.map((c, q) => range(n, (i, t) => { const a = Math.PI * (1 + q * 0.5) + (Math.PI / 2) * t; return raw('M' + f(c[0]) + ' ' + f(c[1]) + 'L' + f(110 + dx + d / 2 * Math.cos(a)) + ' ' + f(65 + d / 2 * Math.sin(a)), 'oa-guide'); }).join('')).join('') + circ(110 + dx, 65, d / 2, 'oa-cut'); };
const transS = (w, d, hh) => pl([[110 - w / 2, 112], [110 + w / 2, 112], [110 + d / 2, 112 - hh], [110 - d / 2, 112 - hh]], 'oa-part', true);
const nestS = (gap, rot = false, inner = false) => rr(16, 14, 188, 102, 0, 'oa-stock') + (inner
  ? pl([[24, 22], [100, 22], [100, 40], [44, 40], [44, 108], [24, 108]], 'oa-part', true) + rr(52, 48, 44, 56, 0, 'oa-part') + rr(112, 22, 60, 40, 0, 'oa-part')
  : rr(20 + gap, 18 + gap, 60, 40, 0, 'oa-part') + rr(80 + 2 * gap, 18 + gap, 60, 40, 0, 'oa-part') + (rot ? rr(140 + 3 * gap, 18 + gap, 40, 60, 0, 'oa-part') : '') + rr(20 + gap, 58 + 2 * gap, 60, 40, 0, 'oa-part'));
const perfS = (r, p, m = 10, stag = false) => { const x0 = 40 + m + r, y0 = 24 + m + r, x1 = 180 - m - r, y1 = 106 - m - r, dy = stag ? p * 0.866 : p, out = []; for (let j = 0, y = y0; y <= y1 + 0.01; j++, y += dy) for (let x = x0 + (stag && j % 2 ? p / 2 : 0); x <= x1 + 0.01; x += p) out.push(circ(x, y, r, 'oa-hole')); return rr(40, 24, 140, 82, 0, 'oa-part') + out.join(''); };
const pathS = t => `<path class="oa-part" style="fill:none;stroke-width:${t}" d="M50 100H110V50H170"/>`;
const SHEET = {
  'sheet|Blechregel': ['Ein gespeicherter Satz aus Blechdicke, Biegeradius und K-Faktor, wie er zu Werkstoff und Abkantwerkzeug passt. „Eigene Werte“ lässt die drei Felder frei.', 'Dünnes Blech, kleiner Radius', () => bendS(6, 5), 'Dickes Blech, großer Radius', () => bendS(22, 14)],
  'sheet|Biegeberechnung': ['Wie die gestreckte Länge einer Biegung berechnet wird: mit dem eingetragenen K-Faktor oder nach DIN 6935 aus Radius und Dicke.', 'K-Faktor', () => neutS(14, 16, 0.45), 'DIN 6935', () => neutS(14, 16, 0.33)],
  'sheet|K-Faktor': ['Lage der neutralen Faser in der Blechdicke: 0 liegt an der Innenseite der Biegung, 0,5 in der Mitte. Daraus ergibt sich die Länge des Zuschnitts.', 'Kleiner K-Faktor', () => neutS(14, 16, 0.2), 'Großer K-Faktor', () => neutS(14, 16, 0.5)],
  'sheet|Laschenmaß': ['Worauf sich die Laschenlänge bezieht: auf den geraden Teil nach der Biegung, oder auf das Maß ab der Außen- oder Innenfläche der Platte.', 'Gerader Teil', () => bendS(16, 12) + dimV(176, 30, 84), 'Außenmaß', () => bendS(16, 12) + dimV(176, 30, 112)],
  'sheet|Ecke': ['Offen: Die Laschen enden vor der Ecke. Geschlossen: Sie laufen bis zur Winkelhalbierenden und schließen die Ecke auf Gehrung.', 'Offen', () => cornerF(false), 'Geschlossen', () => cornerF(true)],
  'sheet|Eckfreistellung': ['Ausschnitt in der Ecke, wo sich zwei Biegezonen kreuzen – dort würde das Blech sonst reißen oder sich stauchen.', 'Rund', () => cornerF(true) + circ(149, 89, 8, 'oa-hole'), 'Quadratisch', () => cornerF(true) + rr(141, 81, 16, 16, 0, 'oa-hole')],
  'sheet|Spiel der Schlitze': ['Um dieses Maß ist jeder Schlitz ringsum größer als die Zunge, damit sie sich einstecken lässt.', 'Wenig Spiel', () => plate() + rr(78, 53, 64, 24, 0, 'oa-hole') + rr(80, 55, 60, 20, 0, 'oa-cut'), 'Viel Spiel', () => plate() + rr(70, 45, 80, 40, 0, 'oa-hole') + rr(80, 55, 60, 20, 0, 'oa-cut')],
  'sheet|Schlitze schneiden in': ['Das Blech, in das die Schlitze für die Zungen dieses Blechs geschnitten werden.', 'Zungen an diesem Blech', () => tabsS(2), 'Schlitze im anderen Blech', () => plate() + rr(66, 60, 18, 8, 0, 'oa-hole') + rr(136, 60, 18, 8, 0, 'oa-hole')],
  'sheet|Kante': ['Haken setzen: An dieser Kante der Skizze entsteht eine Lasche. Daneben stehen die Laschenlänge und der Biegewinkel.', 'Ohne Lasche', () => rr(40, 100, 122, 12, 0, 'oa-part'), 'Mit Lasche', () => bendS(10, 12)],
  'sheet|Abstand Anfang / Ende': ['Die Lasche beginnt und endet um diese Maße vor den Enden der Kante. 0 = bis zur Ecke.', 'Über die ganze Kante', () => baseFl(40, 140), 'Mit Abstand', () => baseFl(72, 76)],
  'sheet|Seitenlasche am Anfang': ['Eine weitere Lasche an der Seitenkante dieser Lasche, am Anfang der Kante. An einer geschlossenen Ecke liegt sie innen an der Nachbarlasche an.', 'Ohne Seitenlasche', () => baseFl(60, 100), 'Seitenlasche am Anfang', () => baseFl(60, 100, rr(36, 30, 23, 31, 0, 'oa-cut') + raw('M60 30V61', 'oa-guide'))],
  'sheet|Seitenlasche am Ende': ['Eine weitere Lasche an der Seitenkante dieser Lasche, am Ende der Kante. An einer geschlossenen Ecke liegt sie innen an der Nachbarlasche an.', 'Ohne Seitenlasche', () => baseFl(60, 100), 'Seitenlasche am Ende', () => baseFl(60, 100, rr(161, 30, 23, 31, 0, 'oa-cut') + raw('M160 30V61', 'oa-guide'))],
  'sheet|Biegeradius': ['Innenradius dieser einen Biegung. Leer gilt der Biegeradius des Blechs.', 'Kleiner Biegeradius', () => bendS(4, 10), 'Großer Biegeradius', () => bendS(30, 10)],
  'sheet|Lasche an Lasche': ['Eine weitere Biegung am freien Ende der Lasche: Länge, Biegewinkel und Radius. Ein positiver Winkel biegt in dieselbe Richtung wie die erste Biegung, ein negativer dagegen.', 'Gleiche Richtung', () => sideL([[40, 106], [150, 106], [150, 46], [96, 46]]), 'Gegenrichtung', () => sideL([[40, 106], [124, 106], [124, 46], [184, 46]])],
  'sheet|Saum': ['Der Rand ist um 180° zurückgelegt: offen mit einem Spalt oder geschlossen und flach gedrückt. Er versteift die Kante und entschärft sie.', 'Offener Saum', () => raw('M40 100H160A11 11 0 0 0 160 78H104', TK), 'Geschlossener Saum', () => raw('M40 100H160A3.5 3.5 0 0 0 160 93H104', TK)],
  'sheet|Zungen': ['Zungen am freien Ende der Lasche für eine Steckverbindung: Anzahl, Breite und Länge. Üblich ist die Dicke des Gegenstücks als Länge.', 'Zwei Zungen', () => tabsS(2), 'Vier Zungen', () => tabsS(4)],
  'sheetrip|Spaltbreite': ['Breite des Schlitzes, der das Blech auftrennt, damit es sich abwickeln lässt.', 'Schmaler Spalt', () => plate() + rr(108, 16, 4, 98, 0, 'oa-hole'), 'Breiter Spalt', () => plate() + rr(101, 16, 18, 98, 0, 'oa-hole')],
  'sheetrip|Tiefe (Blechdicke)': ['Wie tief der Schlitz geht. Mindestens die Blechdicke – erst dann ist das Blech ganz durchtrennt.', 'Nicht durchtrennt', () => rr(40, 52, 140, 26, 0, 'oa-part') + rr(105, 52, 10, 12, 0, 'oa-hole'), 'Durchtrennt', () => rr(40, 52, 140, 26, 0, 'oa-part') + rr(105, 52, 10, 26, 0, 'oa-hole')],
  'sheetbody|Körper': ['Der Körper mit überall gleicher Wanddicke, der zum Blech wird. Dicke und Biegungen werden an ihm erkannt.', 'Körper', () => bendS(14, 12), 'Blech mit Abwicklung', () => rr(30, 52, 160, 26, 0, 'oa-part') + raw('M118 52V78', 'oa-guide')],
  'sheetbody|K-Faktor': ['Lage der neutralen Faser in der Blechdicke: 0 liegt an der Innenseite der Biegung, 0,5 in der Mitte. Daraus ergibt sich die Länge des Zuschnitts.', 'Kleiner K-Faktor', () => neutS(14, 16, 0.2), 'Großer K-Faktor', () => neutS(14, 16, 0.5)],
  'sheetbody|Ergebnis': ['Was angelegt wird: ein Blech mit Biegelinien, das sich weiter ändern lässt, nur die Abwicklung als Skizze oder die Abwicklung als DXF-Datei.', 'Blech mit Biegelinien', () => bendS(14, 12), 'Abwicklung', () => rr(30, 40, 160, 50, 0, 'oa-part') + raw('M118 40V90', 'oa-guide')],
  'sheetshell|Durchmesser unten': ['Durchmesser des Mantels an der Unterseite. Gleich dem oberen Durchmesser entsteht ein Rohr, sonst ein Kegel.', 'Kleiner Durchmesser unten', () => coneS(60, 90, 80), 'Großer Durchmesser unten', () => coneS(140, 90, 80)],
  'sheetshell|Durchmesser oben': ['Durchmesser des Mantels an der Oberseite.', 'Kleiner Durchmesser oben', () => coneS(130, 40, 80), 'Großer Durchmesser oben', () => coneS(130, 130, 80)],
  'sheetshell|Höhe': ['Höhe des Mantels, senkrecht gemessen.', 'Niedrig', () => coneS(130, 80, 34), 'Hoch', () => coneS(130, 80, 90)],
  'sheetshell|Durchmesser gemessen': ['Ob die Durchmesser außen, innen oder in der Blechmitte gelten. Die Abwicklung rechnet immer mit der Blechmitte.', 'Außen', () => ringT(40, 9) + dimHh(65, 61, 159), 'Innen', () => ringT(40, 9) + dimHh(65, 79, 141)],
  'sheetshell|Blechregel': ['Ein gespeicherter Satz aus Blechdicke und K-Faktor. „Eigene Werte“ lässt die Felder frei.', 'Dünnes Blech', () => ringT(42, 3), 'Dickes Blech', () => ringT(42, 9)],
  'sheetshell|Blechdicke': ['Dicke des Blechs, aus dem der Mantel gerollt wird.', 'Dünnes Blech', () => ringT(42, 3), 'Dickes Blech', () => ringT(42, 9)],
  'sheetshell|K-Faktor': ['Lage der neutralen Faser in der Blechdicke. Beim Rollen liegt sie nahe der Mitte (0,5); sie bestimmt die Länge des Zuschnitts.', 'Kleiner K-Faktor', () => neutS(30, 16, 0.2), 'Großer K-Faktor', () => neutS(30, 16, 0.5)],
  'sheetshell|Nahtspalt': ['Spalt, der an der Naht zwischen den beiden Enden des gerollten Blechs offen bleibt – zum Schweißen.', 'Kleiner Nahtspalt', () => ringGap(46, 7, 3), 'Großer Nahtspalt', () => ringGap(46, 7, 16)],
  'sheetshell|Ergebnis': ['Was angelegt wird: der gerollte Körper, seine Abwicklung als Skizze, beides oder die Abwicklung als DXF-Datei.', 'Körper', () => coneS(130, 80, 80), 'Abwicklung', () => raw('M40 40A120 120 0 0 0 180 40L156 96A70 70 0 0 1 64 96Z', 'oa-part')],
  'sheettrans|Rechteck Länge (X)': ['Länge der eckigen Öffnung unten, in X.', 'Kurz', () => transT(80, 70, 40), 'Lang', () => transT(160, 70, 40)],
  'sheettrans|Rechteck Breite (Y)': ['Breite der eckigen Öffnung unten, in Y.', 'Schmal', () => transT(120, 50, 36), 'Breit', () => transT(120, 104, 36)],
  'sheettrans|Durchmesser oben': ['Durchmesser der runden Öffnung oben.', 'Kleiner Durchmesser', () => transT(140, 96, 28), 'Großer Durchmesser', () => transT(140, 96, 76)],
  'sheettrans|Höhe': ['Höhe des Übergangsstücks zwischen der eckigen und der runden Öffnung.', 'Niedrig', () => transS(150, 60, 34), 'Hoch', () => transS(150, 60, 90)],
  'sheettrans|Maße gemessen': ['Ob die Maße außen, innen oder in der Blechmitte gelten.', 'Außen', () => rr(50, 25, 120, 80, 0, 'oa-part') + rr(58, 33, 104, 64, 0, 'oa-hole') + dimHh(65, 50, 170), 'Innen', () => rr(50, 25, 120, 80, 0, 'oa-part') + rr(58, 33, 104, 64, 0, 'oa-hole') + dimHh(65, 58, 162)],
  'sheettrans|Blechregel': ['Ein gespeicherter Satz aus Blechdicke und K-Faktor. „Eigene Werte“ lässt das Feld Blechdicke frei.', 'Dünnes Blech', () => rr(50, 25, 120, 80, 0, 'oa-part') + rr(53, 28, 114, 74, 0, 'oa-hole'), 'Dickes Blech', () => rr(50, 25, 120, 80, 0, 'oa-part') + rr(60, 35, 100, 60, 0, 'oa-hole')],
  'sheettrans|Blechdicke': ['Dicke des Blechs, aus dem das Übergangsstück gekantet wird.', 'Dünnes Blech', () => rr(50, 25, 120, 80, 0, 'oa-part') + rr(53, 28, 114, 74, 0, 'oa-hole'), 'Dickes Blech', () => rr(50, 25, 120, 80, 0, 'oa-part') + rr(60, 35, 100, 60, 0, 'oa-hole')],
  'sheettrans|Kantungen je Ecke': ['In so viele Kantungen wird jede Ecke aufgeteilt, um vom Eck auf den Kreis zu kommen. Mehr Kantungen ergeben einen runderen Übergang.', 'Wenige Kantungen', () => transT(150, 100, 56, 0, 3), 'Viele Kantungen', () => transT(150, 100, 56, 0, 8)],
  'sheettrans|Kreis versetzt in X': ['Verschiebt die runde Öffnung gegen die Mitte des Rechtecks in X.', 'Mittig', () => transT(150, 100, 50, 0), 'Versetzt', () => transT(150, 100, 50, 34)],
  'sheettrans|Kreis versetzt in Y': ['Verschiebt die runde Öffnung gegen die Mitte des Rechtecks in Y.', 'Mittig', () => transT(150, 100, 50, 0), 'Versetzt', () => `<g transform="rotate(90 110 65)">${transT(100, 150, 50, 22)}</g>`],
  'sheettrans|Nahtspalt': ['Spalt, der an der Naht offen bleibt – zum Schweißen.', 'Kleiner Nahtspalt', () => transT(150, 100, 56) + rr(108.5, 15, 3, 22, 0, 'oa-hole'), 'Großer Nahtspalt', () => transT(150, 100, 56) + rr(103, 15, 14, 22, 0, 'oa-hole')],
  'sheettrans|Ergebnis': ['Was angelegt wird: der Körper, seine Abwicklung als Skizze, beides oder die Abwicklung als DXF-Datei.', 'Körper', () => transS(150, 60, 80), 'Abwicklung', () => raw('M30 96L70 40L110 96L150 40L190 96Z', 'oa-part') + raw('M70 40V96M150 40V96', 'oa-guide')],
  'nest|Tafel Länge': ['Länge der Blechtafel, auf die die Zuschnitte verteilt werden.', 'Kurze Tafel', () => rr(50, 30, 120, 70, 0, 'oa-stock'), 'Lange Tafel', () => rr(12, 30, 196, 70, 0, 'oa-stock')],
  'nest|Tafel Breite': ['Breite der Blechtafel.', 'Schmale Tafel', () => rr(20, 44, 180, 42, 0, 'oa-stock'), 'Breite Tafel', () => rr(20, 12, 180, 106, 0, 'oa-stock')],
  'nest|Abstand (Teile und Rand)': ['Abstand zwischen den Zuschnitten und zum Rand der Tafel – Platz für die Schnittfuge und den Steg dazwischen.', 'Kleiner Abstand', () => nestS(2), 'Großer Abstand', () => nestS(7)],
  'nest|Teile um 90° drehen erlaubt': ['Die Zuschnitte dürfen quer gelegt werden, wenn sie so besser passen. Ausschalten, wenn die Walzrichtung des Blechs zählt.', onOff[0], () => nestS(3), onOff[1], () => nestS(3, true)],
  'nest|Ineinander schachteln (Lücken und Ausschnitte nutzen)': ['Kleine Teile werden in die Lücken und Ausschnitte größerer Teile gelegt statt nur daneben.', onOff[0], () => nestS(3), onOff[1], () => nestS(3, false, true)],
  'nest|Ergebnis': ['Was aus der Belegung wird: eine Skizze mit Körper für die Fertigung, nur die Skizze, eine DXF-Datei oder gleich ein Schneidprogramm.', 'Skizze und Körper', () => nestS(3), 'Schneidprogramm', () => nestS(3) + rr(20 + 1, 18 + 1, 64, 44, 0, 'oa-path') + top(21, 19, 4)],
  'perforate|Lochdurchmesser': ['Durchmesser der einzelnen Löcher des Lochfelds.', 'Kleine Löcher', () => perfS(3, 20), 'Große Löcher', () => perfS(7, 20)],
  'perforate|Teilung': ['Abstand von Lochmitte zu Lochmitte.', 'Enge Teilung', () => perfS(3.5, 12), 'Weite Teilung', () => perfS(3.5, 26)],
  'perforate|Randabstand': ['So weit bleiben die Löcher vom Rand des Profils weg.', 'Kleiner Randabstand', () => perfS(3.5, 16, 3), 'Großer Randabstand', () => perfS(3.5, 16, 22)],
  'perforate|Versetzt (60°)': ['Jede zweite Reihe ist um eine halbe Teilung versetzt. Die Löcher sitzen dichter, und das Blech bleibt gleichmäßiger steif.', 'Gerade Reihen', () => perfS(4, 18), 'Versetzt', () => perfS(4, 18, 10, true)],
  'perforate|Tiefe (0 = durch)': ['Tiefe der Löcher. 0 bohrt durch das ganze Blech.', 'Nicht durch', () => rr(40, 50, 140, 30, 0, 'oa-part') + [70, 110, 150].map(x => rr(x - 6, 50, 12, 12, 0, 'oa-hole')).join(''), 'Durch', () => rr(40, 50, 140, 30, 0, 'oa-part') + [70, 110, 150].map(x => rr(x - 6, 50, 12, 30, 0, 'oa-hole')).join('')],
  'pathflange|Linienzug': ['Der offene Linienzug einer Skizze: Er ist der Querschnitt des Flansches.', 'Linienzug', () => raw('M50 100H110V50H170', TK), 'Flansch daraus', () => pathS(9)],
  'pathflange|Blechdicke': ['Auf diese Dicke wird der Linienzug verbreitert.', 'Dünnes Blech', () => pathS(5), 'Dickes Blech', () => pathS(16)],
  'pathflange|Länge': ['So weit wird der Querschnitt gezogen – die Länge des Flansches quer zur Skizze.', 'Kurz', () => rr(40, 46, 60, 38, 0, 'oa-part') + raw('M40 62H100', 'oa-guide'), 'Lang', () => rr(40, 46, 150, 38, 0, 'oa-part') + raw('M40 62H190', 'oa-guide')],
};
// ---- the dialog of an operation: tool, geometry, heights, passes (first part) ----
const x1Probe = (x, y) => raw('M' + x + ' ' + (y - 46) + 'V' + (y - 6), 'oa-stylus') + circ(x, y, 6, 'oa-tool');
const x1Spin = deg => { const a = ((deg - 90) * Math.PI) / 180, R = 44, ex = f(110 + R * Math.cos(a)), ey = f(65 + R * Math.sin(a)); return circ(110, 65, 30, 'oa-tool') + raw('M110 21A44 44 0 ' + (deg > 180 ? 1 : 0) + ' 1 ' + ex + ' ' + ey, 'oa-guide') + arrow(f(110 + R * Math.cos(a - 0.2)), f(65 + R * Math.sin(a - 0.2)), ex, ey); };
const x1Marks = step => plate() + rr(30, 50, 150, 30, 0, 'oa-cut') + range(Math.floor(128 / step), i => raw('M' + f(42 + i * step) + ' 50A15 15 0 0 1 ' + f(42 + i * step) + ' 80')).join('') + top(180, 65, 15);
const x1Thin = step => plate() + rr(30, 70, 150, 10, 0, 'oa-cut') + range(Math.floor(128 / step), i => raw('M' + f(42 + i * step) + ' 70Q' + f(48 + i * step) + ' 73 ' + f(51 + i * step) + ' 80')).join('') + top(180, 65, 15);
const x1Plunge = n => blockS() + rr(98, 30, 24, 62, 0, 'oa-hole') + lines(range(n, (i, t) => f(46 + 42 * t)), 98, 122) + mill(110, 40, 20, 24);
const x1Rows = (len, cls, extra = '') => range(3, i => rr(40, 22 + i * 30, 140, 22, 3, i === 1 ? 'oa-cut' : 'oa-part') + rr(46, 27 + i * 30, 12, 12, 2, 'oa-tool') + (i === 1 ? raw('M66 63H' + (66 + len), cls) : raw('M66 ' + (33 + i * 30) + 'H' + (126 + i * 12), 'oa-faint'))).join('') + extra;
const x1List = before => range(3, i => rr(40, 22 + i * 30, 140, 22, 3, i < before ? 'oa-cut' : 'oa-part') + rr(46, 27 + i * 30, 12, 12, 2, 'oa-tool') + raw('M66 ' + (33 + i * 30) + 'H' + (126 + i * 12), i === before ? 'oa-path oa-thick' : 'oa-faint')).join('');
const x1Table = (x, hi) => range(4, i => rr(x, 20 + i * 24, 76, 20, 0, i === hi ? 'oa-cut' : 'oa-part') + raw('M' + (x + 20) + ' ' + (20 + i * 24) + 'V' + (40 + i * 24), 'oa-faint')).join('');
const x1Bound = () => rr(14, 8, 192, 114, 0, 'oa-stock') + circ(110, 65, 36, 'oa-part');
const x1Chords = (R, ys) => ys.map(y => { const d = Math.sqrt(Math.max(0, R * R - (y - 65) * (y - 65))); return raw('M' + f(110 - d) + ' ' + y + 'H' + f(110 + d)); }).join('');
const x1Rest = R => plate() + rr(44, 28, 132, 74, 2, 'oa-cut') + rr(44, 28, 132, 74, R, 'oa-hole');
const x1Rays = r0 => plate() + range(16, i => { const a = (TAU * i) / 16; return raw('M' + f(110 + r0 * Math.cos(a)) + ' ' + f(65 + r0 * Math.sin(a)) + 'L' + f(110 + 46 * Math.cos(a)) + ' ' + f(65 + 46 * Math.sin(a))); }).join('') + top(110 + r0, 65, 4);
const x1Chord = n => pl(range(60, (i, t) => [30 + 160 * t, 104 - 76 * Math.sin(Math.PI * t)]), 'oa-guide') + pl(range(n, (i, t) => [30 + 160 * t, 104 - 76 * Math.sin(Math.PI * t)]));
const X1_HOLES = [[56, 42], [110, 42], [164, 42], [56, 88], [110, 88], [164, 88]];
const x1Holes = order => { const p = order.map(i => X1_HOLES[i]); return plate() + holes2(X1_HOLES) + pl(p, 'oa-rapid') + arrow(p[0][0], p[0][1], (p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2) + top(p[0][0], p[0][1], 4); };
const x1Cycle = boss => plate() + rr(54, 36, 112, 58, boss ? 0 : 4, boss ? 'oa-side2' : 'oa-cut') + raw('M110 26V104M44 65H176', 'oa-axis') + dimHh(108, 54, 166) + dimV(184, 36, 94) + pt(110, 65);
const x1Face = ext => rr(40, 20, 140, 90, 0, 'oa-part') + pl(zig(40 - ext, 30, 180 + ext, 100, 5)) + top(40 - ext, 30, 6);
const x1Smooth = () => { const ys = [30, 47.5, 65, 82.5, 100]; return 'M40 30' + ys.map((y, i) => 'H' + (i % 2 ? 40 : 180) + (i < 4 ? 'A8.75 8.75 0 0 ' + (i % 2 ? 0 : 1) + ' ' + (i % 2 ? 40 : 180) + ' ' + ys[i + 1] : '')).join(''); };
const x1Bore = d => block() + rr(80, 58, 60, 50, 0, 'oa-hole') + x1Probe(86, 58 + d) + lines([58 + d], 96, 150, 'oa-guide');
const x1Safe = d => block() + lines([58 - d], 36, 184, 'oa-guide') + rapid('M140 8V' + (58 - d)) + raw('M140 ' + (58 - d) + 'V58', 'oa-path oa-thick') + mill(80, 58 - d, 12, 20);
const x1Tol = (up, low) => rr(40, 65 - up, 140, up + low, 0, 'oa-cut') + raw('M26 65H194', 'oa-axis');
const x1Side = y => plate() + arrow(34, 65, 186, 65) + top(110, y, 12);
const x1Boss = (r = 0) => plate() + rr(64, 40, 92, 50, r, 'oa-side2');
const x1Fin = (n, step) => x1Boss() + range(n, i => { const o = 7 + i * step; return rr(64 - o, 40 - o, 92 + 2 * o, 50 + 2 * o, o, i ? 'oa-path' : 'oa-path oa-thick'); }).join('') + top(57, 65, 7);
const x1Tab = tri => rr(30, 40, 160, 60, 0, 'oa-part') + raw(tri ? 'M86 100L110 74L134 100Z' : 'M92 100V74H128V100Z', 'oa-side2') + raw(tri ? 'M30 100H86L110 74L134 100H190' : 'M30 100H92V74H128V100H190', 'oa-path oa-thick') + mill(40, 100, 10, 30);
const OPX1 = {
  'Schnittgeschwindigkeit': ['Geschwindigkeit, mit der die Schneide am Umfang des Werkzeugs durch das Material läuft. Sie hängt an der Drehzahl: Ein neuer Wert rechnet die Spindeldrehzahl für den Durchmesser dieses Werkzeugs um.', 'Langsam', () => x1Spin(70), 'Schnell', () => x1Spin(250)],
  'Vorschub pro Zahn': ['Weg, den das Werkzeug je Schneide vorrückt – das ist die Dicke des Spans. Ein neuer Wert rechnet den Schnittvorschub aus Drehzahl und Zähnezahl um.', 'Dünner Span', () => x1Marks(5), 'Dicker Span', () => x1Marks(12)],
  'Eintauchvorschub pro Umdrehung': ['Weg, den das Werkzeug beim Eintauchen je Umdrehung nach unten geht. Ein neuer Wert rechnet den Eintauchvorschub aus der Drehzahl um.', 'Kleiner Weg je Umdrehung', () => x1Plunge(9), 'Großer Weg je Umdrehung', () => x1Plunge(4)],
  'Voreinstellung': ['Schnittdaten, die am Werkzeug für einen bestimmten Fall hinterlegt sind, zum Beispiel für ein Material oder für Schruppen und Schlichten. „Standard (Werkzeug)“ nimmt die Grunddaten des Werkzeugs. Beim Wechsel gehen eigene Werte der Operation verloren.',
    'Zum Beispiel Schruppen', () => block() + rr(36, 34, 148, 24, 0, 'oa-cut') + mill(60, 58, 14, 30), 'Zum Beispiel Schlichten', () => block() + rr(36, 53, 148, 5, 0, 'oa-cut') + mill(60, 58, 14, 30)],
  'Kühlmittel': ['Kühlung während dieser Operation. „Vom Werkzeug“ übernimmt, was beim Werkzeug eingetragen ist; jede andere Wahl gilt nur für diese Operation.', 'Aus', () => block() + mill(110, 58, 12, 34),
    'Flutkühlung', () => block() + mill(110, 58, 12, 34) + rr(160, 6, 18, 12, 0, 'oa-holder') + raw('M162 18L120 52M168 20L124 56M174 20L130 57')],
  'Name': ['Name der Operation, wie er im Browser steht und im NC-Programm erscheint. Ein eigener Name sagt, was die Operation am Teil macht.', 'Vorgegebener Name', () => x1Rows(48, 'oa-path'), 'Eigener Name', () => x1Rows(100, 'oa-path oa-thick')],
  'Aktiv': ['Ausgeschaltete Operationen werden nicht berechnet und nicht in das NC-Programm ausgegeben. Ihre Einstellungen bleiben erhalten.', onOff[0], () => pocketP(), onOff[1], () => pocketP() + pl(zig(54, 38, 166, 92, 6)) + top(54, 38, 5)],
  'Setup': ['Aufspannung, zu der die Operation gehört. Von ihr kommen Nullpunkt, Werkzeugrichtung und Rohteil. Ein anderes Setup verschiebt die Operation dorthin.', 'Erste Aufspannung', () => stepP() + mill(140, 86, 12, 40),
    'Zweite Aufspannung', () => raw('M30 40V114H90V68H190V40Z', 'oa-part') + mill(140, 40, 12, 22)],
  'Notiz': ['Freier Text zur Operation, zum Beispiel ein Hinweis für das Einrichten. Er kann als Kommentar in das NC-Programm ausgegeben werden.', 'Ohne Notiz', () => x1Rows(84, 'oa-path'),
    'Mit Notiz', () => x1Rows(84, 'oa-path', rr(124, 70, 52, 36, 2, 'oa-side2') + lines([80, 88, 96], 131, 169, 'oa-faint'))],
  'Bearbeitungsart': ['Wie die Achsen der Maschine bei dieser Operation arbeiten. Zurzeit gibt es 3-Achsen: Das Werkzeug steht in der Richtung des Setups und bewegt sich in X, Y und Z. Rundachse und Mehrachsen sind noch nicht wählbar.',
    '3-Achsen', () => raw('M30 112V84C80 34 140 34 190 84V112Z', 'oa-part') + mill(69, 56, 10, 30, 0, true), 'Mehrachsen', () => raw('M30 112V84C80 34 140 34 190 84V112Z', 'oa-part') + mill(69, 56, 10, 30, -32, true)],
  'Antasten': ['Was der Messtaster antastet: eine Fläche in Z für die Höhe – oder eine Bohrung, einen Zapfen, ein Rechteck außen oder eine Rechtecktasche innen für die Mitte in X und Y.', 'Z-Fläche', () => block() + x1Probe(110, 52),
    'Bohrung', () => block() + rr(80, 58, 60, 40, 0, 'oa-hole') + arrowJ(100, 132, 76) + x1Probe(86, 76)],
  'Auswahl aus': ['Woher die Geometrie der Operation kommt: Flächen oder Bohrungen direkt am Modell anklicken oder Profile einer Skizze wählen.', 'Im Modell', () => box3(-36, -36, -8, 72, 72, 30) + quad3(-16, -16, 32, 32, 22, 'oa-cut'),
    'Skizze', () => quad3(-40, -40, 80, 80, 0, 'oa-stock') + quad3(-16, -16, 32, 32, 0, 'oa-path oa-thick')],
  'Rohteilkonturen': ['Eigene Konturen geben an, wo Rohmaterial steht. Sie ersetzen für diese Operation den Umriss des Rohteils: Der Fräser kommt von außerhalb dieser Kontur herein und räumt nur bis dorthin.', onOff[0],
    () => rr(20, 12, 180, 106, 0, 'oa-cut') + rr(20, 12, 180, 106, 0, 'oa-stock') + rr(82, 46, 56, 38, 4, 'oa-part') + top(12, 65, 6),
    onOff[1], () => rr(20, 12, 180, 106, 0, 'oa-stock') + rr(56, 28, 108, 74, 8, 'oa-cut') + rr(56, 28, 108, 74, 8, 'oa-guide') + rr(82, 46, 56, 38, 4, 'oa-part') + top(48, 65, 6)],
  'Gleichen Durchmesser wählen': ['Zu jedem gewählten Kreis kommen alle anderen Kreise der Skizze mit demselben Durchmesser dazu. So genügt ein Klick für ein ganzes Lochbild.', onOff[0],
    () => plate() + circ(56, 42, 9, 'oa-cut') + [[110, 42], [164, 42], [56, 88]].map(([x, y]) => circ(x, y, 9, 'oa-hole')).join('') + [[110, 88], [164, 88]].map(([x, y]) => circ(x, y, 5, 'oa-hole')).join(''),
    onOff[1], () => plate() + [[56, 42], [110, 42], [164, 42], [56, 88]].map(([x, y]) => circ(x, y, 9, 'oa-cut')).join('') + [[110, 88], [164, 88]].map(([x, y]) => circ(x, y, 5, 'oa-hole')).join('')],
  'Bearbeitungsbegrenzung': ['Begrenzt die Bahnen auf einen Bereich: das Rechteck um das Modell, seine Silhouette oder eine eigene Auswahl. Ohne Begrenzung gilt das ganze Rohteil.', 'Virtueller Rahmen',
    () => x1Bound() + rr(74, 29, 72, 72, 0, 'oa-guide') + lines([37, 51, 65, 79, 93], 74, 146), 'Silhouette', () => x1Bound() + circ(110, 65, 36, 'oa-guide') + x1Chords(36, [37, 51, 65, 79, 93])],
  'Oder Skizze': ['Statt Flächen und Kanten am Modell kann ein geschlossenes Profil einer Skizze den Bereich begrenzen.', 'Auswahl am Modell', () => plate() + rr(60, 36, 100, 58, 6, 'oa-cut') + rr(60, 36, 100, 58, 6, 'oa-guide'),
    'Profil der Skizze', () => plate() + ringP(110, 65, 34, 'oa-guide') + pt(76, 65) + pt(144, 65)],
  'Werkzeugeinschluss': ['Wie weit das Werkzeug an die Begrenzung heranfährt: Es bleibt ganz innerhalb, läuft mit der Mitte auf der Begrenzung oder fährt mit seinem ganzen Durchmesser darüber hinaus.', 'Innerhalb der Begrenzung',
    () => rr(14, 8, 192, 114, 0, 'oa-stock') + rr(50, 30, 120, 70, 0, 'oa-guide') + rr(60, 40, 100, 50, 0, 'oa-path') + top(60, 65, 10),
    'Außerhalb der Begrenzung', () => rr(14, 8, 192, 114, 0, 'oa-stock') + rr(50, 30, 120, 70, 0, 'oa-guide') + rr(40, 20, 140, 90, 10, 'oa-path') + top(40, 65, 10)],
  'Zusätzlicher Versatz': ['Verschiebt die Begrenzung um dieses Maß nach außen, mit einem negativen Wert nach innen.', 'Ohne Versatz', () => rr(14, 8, 192, 114, 0, 'oa-stock') + rr(56, 34, 108, 62, 0, 'oa-cut') + rr(56, 34, 108, 62, 0, 'oa-guide'),
    'Mit Versatz', () => rr(14, 8, 192, 114, 0, 'oa-stock') + rr(36, 14, 148, 102, 20, 'oa-cut') + rr(56, 34, 108, 62, 0, 'oa-guide')],
  'Rohteil definieren nach': ['Wovon die Operation als Rohmaterial ausgeht: vom Rohteil des Setups, von dem, was die vorherigen Operationen stehen gelassen haben, oder von dem, was ein größeres Werkzeug nicht erreicht hat.', 'Setup-Rohteil',
    () => section(lines(LEVELS, 24, 196)), 'Vorherige Operationen', () => raw('M24 78H56C78 78 80 36 110 36S142 78 164 78H196V112H24Z', 'oa-stock') + raw(SEC_PART, 'oa-part') + raw('M24 90H60C80 90 84 48 110 48S140 90 160 90H196')],
  'Quelle': ['Zeigt, wie viele Operationen als Vorarbeit zählen: alle eingeschalteten Operationen dieses Setups, die in der Liste vor dieser stehen.', 'Eine Operation davor', () => x1List(1), 'Zwei Operationen davor', () => x1List(2)],
  'Vorheriger Werkzeug-Ø': ['Durchmesser des Werkzeugs, das vorher gearbeitet hat. Bearbeitet wird nur, was dieses größere Werkzeug in Ecken und engen Stellen nicht erreicht hat.', 'Kleiner Durchmesser', () => x1Rest(14), 'Großer Durchmesser', () => x1Rest(34)],
  'Rohteilmaterial ignorieren, das kleiner ist als': ['Reste, die dünner sind als dieses Maß, gelten als schon abgetragen. So fährt der Fräser nicht wegen eines hauchdünnen Films noch einmal über die Fläche.', 'Rest wird bearbeitet',
    () => stepP() + rr(90, 82, 100, 4, 0, 'oa-cut') + lines([86], 96, 190) + mill(102, 86, 12, 44), 'Rest wird ignoriert', () => stepP() + rr(90, 82, 100, 4, 0, 'oa-stock')],
  'Luftschnitte reduzieren': ['Die Bahnen bleiben in der Nähe des Materials, das noch steht. Bereiche, in denen nichts mehr abzutragen ist, werden ausgelassen.', onOff[0],
    () => rr(24, 16, 172, 98, 0, 'oa-stock') + rr(120, 40, 58, 50, 4, 'oa-cut') + pl(zig(32, 26, 188, 104, 7)) + top(32, 26, 5), onOff[1], () => rr(24, 16, 172, 98, 0, 'oa-stock') + rr(120, 40, 58, 50, 4, 'oa-cut') + pl(zig(112, 32, 186, 98, 6)) + top(112, 32, 5)],
  'Mittelpunkt X': ['Lage des Mittelpunkts in X, um den die Bahnen laufen. Leer: die Mitte des Rohteils.', 'Rohteilmitte', () => plate() + pl(spiral(110, 65, 2, 42, 5)) + raw('M104 65H116M110 59V71', 'oa-guide'),
    'In X verschoben', () => plate() + pl(spiral(150, 65, 2, 42, 5)) + raw('M144 65H156M150 59V71', 'oa-guide')],
  'Mittelpunkt Y': ['Lage des Mittelpunkts in Y, um den die Bahnen laufen. Leer: die Mitte des Rohteils.', 'Rohteilmitte', () => plate() + pl(spiral(110, 65, 2, 28, 4)) + raw('M104 65H116M110 59V71', 'oa-guide'),
    'In Y verschoben', () => plate() + pl(spiral(110, 48, 2, 28, 4)) + raw('M104 48H116M110 42V54', 'oa-guide')],
  'Innenradius': ['Die Strahlen beginnen erst in diesem Abstand vom Mittelpunkt. So drängen sich in der Mitte nicht alle Bahnen auf engstem Raum. Leer: der Bahnabstand.', 'Kleiner Innenradius', () => x1Rays(4), 'Großer Innenradius', () => x1Rays(20)],
  'Haltesteg-Form': ['Rechteckig: Der Fräser hebt senkrecht auf die Steghöhe und geht senkrecht wieder hinunter. Dreieckig: Er steigt schräg bis zur Mitte des Stegs und fällt wieder ab – ohne Halt und ohne senkrechten Sprung.', 'Rechteckig', () => x1Tab(false), 'Dreieckig', () => x1Tab(true)],
  'Haltesteg-Positionierung': ['Anzahl: so viele Stege, gleichmäßig über die Kontur verteilt. Nach Abstand: ein Steg nach jeweils diesem Weg. Nur von Hand: Stege allein an den Punkten, die im Modell angeklickt wurden.', 'Gleichmäßig verteilt', () => tabsP(12),
    'Von Hand gesetzt', () => plate() + rr(15, 7, 190, 116, 14, 'oa-path') + rr(52, 2, 12, 14, 0, 'oa-side2') + rr(196, 80, 14, 12, 0, 'oa-side2') + pt(58, 7) + pt(205, 86) + top(15, 34, 8)],
  'Von': ['Bezug, von dem aus diese Höhe gemessen wird, zum Beispiel die Rohteiloberkante, die Modelloberkante oder eine angeklickte Stelle. Der Versatz darunter zählt von dort.', 'Rohteiloberkante',
    () => rr(36, 22, 148, 36, 0, 'oa-stock') + block() + lines([22], 20, 200, 'oa-guide'), 'Modelloberkante', () => rr(36, 22, 148, 36, 0, 'oa-stock') + block() + lines([58], 20, 200, 'oa-guide')],
  'Kleine Bereiche ausschließen': ['Stellen, die samt Werkzeug schmaler sind als dieses Maß, werden ausgelassen. Das spart das Eintauchen in winzige Restflächen. Leer: Es wird nichts ausgelassen.', 'Alles bearbeiten',
    () => plate() + rr(36, 28, 104, 74, 6, 'oa-cut') + pl(zig(46, 38, 130, 92, 5)) + circ(170, 65, 12, 'oa-cut') + circ(170, 65, 5, 'oa-path'),
    'Kleine Bereiche ausgelassen', () => plate() + rr(36, 28, 104, 74, 6, 'oa-cut') + pl(zig(46, 38, 130, 92, 5)) + circ(170, 65, 12, 'oa-stock')],
  'Toleranz': ['Wie genau die Bahn der wahren Form folgt. Ein kleiner Wert gibt glattere Flächen, aber mehr Punkte im Programm und eine längere Rechenzeit.', 'Grobe Toleranz', () => x1Chord(4), 'Feine Toleranz', () => x1Chord(13)],
  'Reihenfolge': ['Reihenfolge, in der die Bohrungen, Bahnen oder Bereiche der Operation nacheinander bearbeitet werden.', 'Wie ausgewählt', () => x1Holes([0, 5, 1, 4, 2, 3]), 'Kürzester Weg', () => x1Holes([0, 1, 2, 5, 4, 3])],
  'Reihenfolge umkehren': ['Die Bohrungen werden in umgekehrter Reihenfolge angefahren – die letzte zuerst.', onOff[0], () => x1Holes([0, 1, 2, 5, 4, 3]), onOff[1], () => x1Holes([3, 4, 5, 2, 1, 0])],
  'Gleichmäßige Tiefenzustellung': ['Alle Schnitte werden gleich tief, statt am Ende einen kurzen Restschnitt zu fahren. Die Zustellung fällt dafür etwas kleiner aus als der eingetragene Höchstwert.', onOff[0], () => levelsS([36, 50, 58]), onOff[1], () => levelsS([34, 46, 58])],
  'Als Steuerungszyklus ausgeben': ['Statt der einzelnen Bahnpunkte schreibt der Postprozessor einen Zyklus der Steuerung mit Lage, Größe und Tiefe. Das Programm wird kurz und lässt sich an der Maschine ändern. Passt die Form oder die Steuerung nicht dazu, wird die Bahn ausgegeben.',
    onOff[0], () => pocketP() + pl(zig(54, 38, 166, 92, 6)) + top(54, 38, 5), onOff[1], () => x1Cycle(false)],
  'Bearbeitungsrichtung': ['Winkel der parallelen Bahnen, gemessen von der X-Achse. 0° läuft entlang X.', '0°', () => plate() + lines(ROWS) + top(30, 26, 6), '90°', () => plate() + range(9, i => raw('M' + (38 + i * 18) + ' 22V108')).join('') + top(38, 22, 6)],
  'Durchgangserweiterung': ['Um dieses Maß laufen die Bahnen an beiden Enden über das Rohteil hinaus. Der Fräser schneidet dann nicht mit voller Breite an der Kante an und wendet außerhalb des Materials.', 'Ohne Erweiterung', () => x1Face(0), 'Mit Erweiterung', () => x1Face(22)],
  'Von der anderen Seite': ['Die erste Bahn beginnt an der gegenüberliegenden Seite des Rohteils, die Bahnen folgen in umgekehrter Reihe.', onOff[0], () => plate() + pl(zig(34, 26, 186, 104, 6)) + top(34, 26, 6) + arrow(12, 40, 12, 90),
    onOff[1], () => plate() + pl(zig(34, 104, 186, 26, 6)) + top(34, 104, 6) + arrow(12, 90, 12, 40)],
  'Spanausdünnung': ['Bei einem Bahnabstand unter dem halben Durchmesser wird der Span dünner als der Vorschub pro Zahn. Eingeschaltet wird der Vorschub der Bahnen so weit angehoben, dass die Spandicke wieder stimmt – höchstens auf das Dreifache.', onOff[0], () => x1Thin(6), onOff[1], () => x1Thin(13)],
  'Übergangstyp': ['Wie der Fräser von einer Bahn zur nächsten wechselt: mit einem geraden Stück oder mit einem Halbkreis, den er ohne Abbremsen durchfährt.', 'Gerade', () => plate() + pl(zig(40, 30, 180, 100, 5)) + top(40, 30, 6), 'Glatt', () => plate() + raw(x1Smooth()) + top(40, 30, 6)],
  'Verwendung': ['Nullpunkt setzen: Das Messergebnis wird als Bezugspunkt übernommen. Maß prüfen: Der Nullpunkt bleibt, wie er ist, und die Steuerung vergleicht das gemessene Maß mit der Toleranz.', 'Nullpunkt setzen',
    () => block() + x1Probe(110, 52) + arrow(36, 58, 76, 58) + arrow(36, 58, 36, 22), 'Maß prüfen', () => block() + rr(80, 58, 60, 40, 0, 'oa-hole') + x1Probe(86, 76) + dimHh(46, 80, 140)],
  'Messtiefe': ['So tief unter der Oberkante tastet der Messtaster seitlich an. Beim Antasten einer Z-Fläche wird sie nicht gebraucht.', 'Geringe Messtiefe', () => x1Bore(10), 'Große Messtiefe', () => x1Bore(36)],
  'Sicherheitsabstand': ['Abstand zum Material, bis zu dem schnell gefahren wird. Erst von dort geht es langsam weiter: das Werkzeug im Vorschub, der Messtaster mit dem Messvorschub.', 'Kleiner Abstand', () => x1Safe(8), 'Großer Abstand', () => x1Safe(30)],
  'Obere Toleranz': ['Um so viel darf das gemessene Maß über dem Sollmaß liegen.', 'Enge Toleranz', () => x1Tol(8, 14), 'Weite Toleranz', () => x1Tol(34, 14)],
  'Untere Toleranz': ['Um so viel darf das gemessene Maß unter dem Sollmaß liegen. Der Wert wird negativ eingetragen.', 'Enge Toleranz', () => x1Tol(14, 8), 'Weite Toleranz', () => x1Tol(14, 34)],
  'Bei Toleranzfehler anhalten': ['Liegt das gemessene Maß außerhalb der Toleranz, hält das Programm an. Ausgeschaltet wird nur gemessen, und das Programm läuft weiter.', onOff[0], () => x1Tol(14, 14) + pt(90, 30) + arrow(100, 30, 186, 30),
    onOff[1], () => x1Tol(14, 14) + pt(90, 30) + raw('M100 30H140', 'oa-guide') + rr(142, 16, 8, 28, 0, 'oa-tool')],
  'Bezugspunkt-Nr. (Q305)': ['Nummer der Zeile in der Tabelle der Steuerung, in die der gemessene Nullpunkt geschrieben wird. Vorgabe ist die Nullpunkt-Nummer des Setups.', 'Zeile 1', () => x1Table(72, 0), 'Zeile 3', () => x1Table(72, 2)],
  'Übernahme (Q303)': ['Wohin die Steuerung den gemessenen Punkt schreibt: in die Preset-Tabelle (bezogen auf die Maschine) oder in die Nullpunkt-Tabelle (bezogen auf das Werkstück).', 'Preset-Tabelle', () => x1Table(26, 1) + x1Table(118, -1),
    'Nullpunkt-Tabelle', () => x1Table(26, -1) + x1Table(118, 1)],
  'Seitliche Kompensation': ['Auf welcher Seite der Kontur das Werkzeug läuft, in Fahrtrichtung gesehen. Beim Nachfahren einer Kurve gibt es außerdem die Mitte.', 'Links', () => x1Side(52), 'Rechts', () => x1Side(78)],
  'Kompensationstyp': ['Im Computer: Die Bahn ist schon um den Werkzeugradius versetzt. An Steuerung: Die Bahn liegt auf der Kontur, und die Steuerung versetzt sie mit dem Radius aus ihrer Werkzeugtabelle. Verschleiß: versetzte Bahn, an der Steuerung wird nur der Verschleiß nachgestellt.',
    'Im Computer', () => x1Boss() + rr(54, 30, 112, 70, 10, 'oa-path oa-thick') + top(54, 65, 10), 'An Steuerung', () => x1Boss() + rr(54, 30, 112, 70, 10, 'oa-rapid') + rr(64, 40, 92, 50, 0, 'oa-path oa-thick') + top(54, 65, 10)],
  'Als Steuerungszyklus ausgeben (Zapfen)': ['Außenkonturen um Rechtecke und Kreise gehen als Zapfenzyklus der Steuerung heraus, andere Konturen als Konturzug mit Unterprogramm. Passt die Form oder die Steuerung nicht dazu, wird die Bahn ausgegeben.',
    onOff[0], () => x1Boss() + rr(54, 30, 112, 70, 10, 'oa-path') + top(54, 65, 10), onOff[1], () => x1Cycle(true)],
  'Scharfe Ecken erzeugen': ['An Außenecken fährt die Bahn geradeaus bis in die Spitze, statt im Bogen um die Ecke zu rollen.', onOff[0], () => x1Boss() + rr(52, 28, 116, 74, 12, 'oa-path oa-thick') + top(52, 65, 12),
    onOff[1], () => x1Boss() + rr(52, 28, 116, 74, 0, 'oa-path oa-thick') + top(52, 65, 12)],
  'Anzahl der Schlichtdurchgänge': ['So viele Durchgänge fährt der Fräser zum Schluss an der Wand entlang. Jeder nimmt nur die Schlichtzustellung ab.', '1', () => x1Fin(1, 8), '3', () => x1Fin(3, 8)],
  'Schlichtzustellung': ['Material, das jeder Schlichtdurchgang seitlich abnimmt.', 'Kleine Zustellung', () => x1Fin(2, 5), 'Große Zustellung', () => x1Fin(2, 14)],
  'Schlichtvorschub': ['Vorschub der Schlichtdurchgänge. Ein kleinerer Wert gibt meist die bessere Oberfläche. Leer: der Schnittvorschub.', 'Schneller Vorschub', () => x1Marks(14), 'Langsamer Vorschub', () => x1Marks(7)],
  'Überlappung bei Schlichtbearbeitung': ['Der Schlichtdurchgang läuft am Ende um dieses Maß über seinen Anfang hinaus. So bleibt an der Nahtstelle keine Marke stehen.', 'Ohne Überlappung', () => x1Boss(6) + rr(54, 30, 112, 70, 14, 'oa-path') + top(110, 30, 6),
    'Mit Überlappung', () => x1Boss(6) + rr(54, 30, 112, 70, 14, 'oa-path') + raw('M110 30H150', 'oa-path oa-thick') + top(110, 30, 6)],
};

// ---- settings of an operation: contour passes, drilling cycles, thread milling, trace, 3D finishing ----
const x2Rough = (n, s) => plate() + rr(70, 40, 80, 50, 4, 'oa-side2') + range(n, i => { const d = 6 + (n - i) * s; return rr(70 - d, 40 - d, 80 + 2 * d, 50 + 2 * d, 4 + d, 'oa-path'); }).join('') + rr(64, 34, 92, 62, 10, TK) + top(64 - n * s, 65, 5);
const x2Order = d => plate() + [[50, 40], [160, 90], [60, 90], [150, 40]].map(([x, y]) => rr(x - 16, y - 12, 32, 24, 4, 'oa-path')).join('') + rapid(d) + top(50, 40, 5);
const x2Fin = (ys, fin) => levelsS(ys) + lines(fin, 30, 190, TK);
const x2Ord = byDepth => rr(36, 22, 148, 36, 0, 'oa-stock') + block() + lines([30, 42, 54], 44, 92) + lines([30, 42, 54], 128, 176)
  + (byDepth ? rapid('M92 30H128M92 42H128M92 54H128') + arrow(196, 26, 196, 58) : rapid('M92 54V12H128V30') + arrow(60, 8, 160, 8));
const x2Jag = amp => plate() + pl(range(41, (i, t) => [40 + 140 * t, 65 + 24 * Math.sin(TAU * t) + (i % 2 ? amp : -amp)]), TK) + top(40, 65, 5);
const x2Wall = ys => stepP() + lines(ys, 92, 156) + mill(164, ys[0], 12, 30);
const x2Cham = e => raw('M30 114V56H104L118 70V114Z', 'oa-part') + raw('M104 56L118 70', TK)
  + pl([[118 + e, 70 + e], [82 + e, 34 + e], [82 + e, 20 + e], [154 + e, 20 + e], [154 + e, 34 + e]], 'oa-tool', true) + rr(110 + e, 6 + e, 16, 14, 0, 'oa-holder');
const x2Tk = (y0, y1, s) => range(Math.max(1, Math.floor((y1 - y0) / s) + 1), i => raw('M104 ' + f(y0 + i * s) + 'H116')).join('');
const x2Back = d => blockS() + rr(102, 30, 16, 84, 0, 'oa-hole') + rr(94, 114 - d, 32, d, 0, 'oa-hole') + rr(107, 6, 6, 114 - d, 0, 'oa-holder') + rr(113, 114 - d, 12, 6, 0, 'oa-tool');
const x2Shift = s => holeS(30, 84) + rr(106 - s, 6, 8, 82, 0, 'oa-holder') + pl([[114 - s, 78], [125 - s, 84], [114 - s, 90]], 'oa-tool', true);
const x2Pilot = (p, s = 0) => blockS() + rr(102, 30, 16, p, 0, 'oa-hole') + rr(102, 30 + p, 16, 76 - p, 0, 'oa-cut') + lines([30 + p], 94, 126, 'oa-guide') + (s ? x2Tk(33, 28 + p, s) + x2Tk(38 + p, 104, 10) : '');
const x2Break = (d, s) => blockS() + rr(102, 30, 16, 84, 0, 'oa-hole') + lines([114 - d], 94, 126, 'oa-guide') + x2Tk(34, 110 - d, 10) + x2Tk(117 - d, 113, s);
const x2Th = w => blockS() + pl([[110 - w / 2, 30], ...range(14, i => [110 - w / 2 - (i % 2 ? 3 : 0), 30 + i * 6]), [110 - w / 2, 114], [110 + w / 2, 114], ...range(14, i => [110 + w / 2 + ((13 - i) % 2 ? 3 : 0), 30 + (13 - i) * 6]), [110 + w / 2, 30]], 'oa-hole', true);
const x2Start = a => plate() + circ(110, 65, 40, 'oa-hole') + circ(110, 65, 30, 'oa-path') + raw('M110 65H162', 'oa-axis') + raw('M110 65L' + f(110 + 30 * Math.cos(a)) + ' ' + f(65 - 30 * Math.sin(a)), 'oa-guide') + top(110 + 30 * Math.cos(a), 65 - 30 * Math.sin(a), 7);
const x2Starts = n => rr(70, 14, 80, 102, 0, 'oa-part') + range(n > 1 ? 7 : 8, i => raw('M70 ' + (112 - i * 12) + 'L150 ' + (112 - i * 12 - 12 * n), n > 1 && i % 2 ? 'oa-guide' : 'oa-path')).join('');
const x2Radial = (rs, again = false) => plate() + circ(110, 65, 42, 'oa-hole') + rs.map(r => circ(110, 65, r, 'oa-path')).join('') + (again ? circ(110, 65, rs[rs.length - 1], TK) : '') + top(110 + rs[0], 65, 5);
const x2Curve = ext => plate() + raw((ext ? 'M51 108L' : 'M') + '60 90C90 30 130 100 160 40' + (ext ? 'L169 22' : ''), TK) + pt(60, 90) + pt(160, 40);
const x2Axial = d => block() + rr(98, 58, 24, 14 - d, 0, 'oa-cut') + lines([58], 36, 184, 'oa-guide') + mill(110, 72 - d, 24, 34);
const x2Side = ys => plate() + rr(24, 84, 172, 30, 6, 'oa-side2') + lines(ys.slice(0, -1), 34, 186) + lines(ys.slice(-1), 34, 186, TK) + top(34, ys[0], 6);
const x2RampS = n => rr(36, 22, 148, 36, 0, 'oa-stock') + block() + pl(range(n + 1, (i, t) => [i % 2 ? 170 : 50, 22 + 36 * t])) + mill(50, 22, 10, 14);
const x2Fine = s => raw('M30 114V40H80L140 100H190V114Z', 'oa-part') + range(Math.round(60 / s), i => pl([[80 + i * s, 40 + i * s], [80 + (i + 1) * s, 40 + (i + 1) * s], [80 + (i + 1) * s, 40 + i * s]], 'oa-cut', true)).join('')
  + [60, 80, 100].map(y => raw('M' + (40 + y) + ' ' + y + 'H190')).join('') + mill(170, 100, 12, 60);
const x2Rings = (ds, r = 4, cls = 'oa-path') => ds.map(d => rr(52 + d, 36 + d, 116 - 2 * d, 58 - 2 * d, r, cls)).join('');
const x2Lev = (a, b, n) => range(n, (i, t) => { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; return raw('M' + f(x - 14) + ' ' + f(y) + 'H' + f(x)); }).join('');
const x2Flat = big => raw('M24 114V90H80L130 80L150 44H196V114Z', 'oa-part') + raw('M24 86H80' + (big ? 'L130 76' : '') + 'M150 40H196', TK) + mill(big ? 130 : 80, big ? 76 : 86, 10, 26);
const x2Slope = big => raw('M24 114V96H70L120 66L140 30H196V114Z', 'oa-part') + raw('M24 92H70' + (big ? 'L120 62' : '') + 'M140 26H196', TK) + x2Lev([120, 66], [140, 30], 5) + (big ? '' : x2Lev([78, 91.2], [120, 66], 4));
const x2Kink = both => raw('M24 114V40H70V90H130L190 70V114Z', 'oa-part') + circ(76, 84, 6, 'oa-tool') + (both ? circ(131, 84, 6, 'oa-tool') : '');
const x2Over = on => raw('M24 114V30H70V76A14 14 0 0 0 84 90H196V114Z', 'oa-part') + circ(79.8, 80.2, 8, 'oa-tool') + (on ? raw('M70 58V76M84 90H102', 'oa-guide') + circ(79.8, 80.2, 2.5, TK) : '');
const x2Geo = (xs, extra = '') => plate() + raw('M38 22V108', 'oa-guide') + xs.map(x => raw('M' + x + ' 26V104')).join('') + extra;
const x2GeoX = range(9, i => 52 + i * 16);
const x2Area = edge => pocketP() + range(8, i => raw('M' + (61 + i * 14) + ' 34V96')).join('') + (edge ? rr(48, 32, 124, 66, 3, TK) : '') + top(61, 34, 4);
const x2Lift = hh => block() + range(3, i => circ(50 + i * 16, 53 - (hh * (3 - i)) / 3, 3.5, 'oa-guide')).join('') + range(6, i => circ(98 + i * 16, 53, 3.5, 'oa-path')).join('') + mill(50, 49 - hh, 8, 14, 0, true);
const x2Rest = R => rr(24, 16, 172, 98, 0, 'oa-part') + rr(50, 30, 140, 78, 0, 'oa-hole')
  + raw('M50 30H' + (50 + R) + 'A' + R + ' ' + R + ' 0 0 0 50 ' + (30 + R) + 'ZM190 30V' + (30 + R) + 'A' + R + ' ' + R + ' 0 0 0 ' + (190 - R) + ' 30ZM190 108H' + (190 - R) + 'A' + R + ' ' + R + ' 0 0 0 190 ' + (108 - R) + 'ZM50 108V' + (108 - R) + 'A' + R + ' ' + R + ' 0 0 0 ' + (50 + R) + ' 108Z', 'oa-cut');
const x2SteepZ = n => raw('M24 114V100H76L116 28H196V114Z', 'oa-part') + x2Lev([76, 100], [116, 28], n) + mill(70, 100, 12, 30, 0, true);
const x2Face = across => rr(30, 36, 160, 58, 4, 'oa-part') + (across ? range(12, i => raw('M' + f(41 + i * 12.5) + ' 42V88')).join('') + top(41, 42, 4) : lines([44, 54, 65, 76, 86], 38, 182) + top(38, 44, 4));
const x2Seg = { a: [0, 0, 1, 0], b: [1, 0, 1, 1], c: [1, 1, 1, 2], d: [0, 2, 1, 2], e: [0, 1, 0, 2], f: [0, 0, 0, 1], g: [0, 1, 1, 1] };
const x2Dig = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
const x2Num = (s, x, y, w = 12) => raw([...String(s)].map((ch, i) => {
  const x0 = x + i * (w + 8);
  if (ch === '#') return 'M' + f(x0 + w * 0.3) + ' ' + y + 'V' + (y + 2 * w) + 'M' + f(x0 + w * 0.7) + ' ' + y + 'V' + (y + 2 * w) + 'M' + (x0 - 1) + ' ' + f(y + w * 0.65) + 'H' + (x0 + w + 1) + 'M' + (x0 - 1) + ' ' + f(y + w * 1.35) + 'H' + (x0 + w + 1);
  return [...x2Dig[+ch]].map(k => 'M' + (x0 + x2Seg[k][0] * w) + ' ' + (y + x2Seg[k][1] * w) + 'L' + (x0 + x2Seg[k][2] * w) + ' ' + (y + x2Seg[k][3] * w)).join('');
}).join(''), TK);
const x2Two = (a, b) => rr(20, 30, 84, 70, 4, 'oa-part') + rr(116, 30, 84, 70, 4, 'oa-part') + x2Num(a, 46, 53) + x2Num(b, 142, 53);
const x2Clock = () => circ(166, 16, 10, 'oa-path') + raw('M166 9V16L171 19');
const OPX2 = {
  'Reihenfolge beibehalten': ['Die Konturen werden in der Reihenfolge gefräst, in der sie gewählt wurden. Ausgeschaltet sucht das Programm selbst die kürzesten Wege von Kontur zu Kontur.', onOff[0], () => x2Order('M50 40L60 90H160L150 40'),
    onOff[1], () => x2Order('M50 40L160 90H60L150 40')],
  'Anzahl der Schruppdurchgänge': ['So viele Bahnen fährt der Fräser vor dem Schlichten neben der Kontur, von außen an sie heran. Jede nimmt höchstens die Schrupp-Zustellung ab.', '1', () => x2Rough(1, 6), '3', () => x2Rough(3, 6)],
  'Max. Schrupp-Zustellung': ['Seitlicher Abstand von einem Schruppdurchgang zum nächsten. Leer gilt 40 % des Fräserdurchmessers.', 'Kleine Zustellung', () => x2Rough(2, 4), 'Große Zustellung', () => x2Rough(2, 9)],
  'Schlichttiefenschnitte': ['Die letzten Tiefenschnitte bis zum Grund werden mit einer eigenen, kleinen Zustellung gefahren. Der Fräser wird am Boden kaum noch abgedrängt, der Grund wird sauberer.', onOff[0], () => levelsS([34, 46, 58]),
    onOff[1], () => x2Fin([32, 42, 52], [55, 58])],
  'Anzahl der Schlichttiefenschnitte': ['So viele dünne Schnitte liegen am Grund unter den normalen Tiefenschnitten.', '1', () => x2Fin([31, 43, 55], [58]), '3', () => x2Fin([29, 39, 49], [52, 55, 58])],
  'Schlichttiefen-Zustellung': ['Tiefe, die jeder Schlichttiefenschnitt abnimmt.', 'Kleine Zustellung', () => x2Fin([32, 43, 54], [56, 58]), 'Große Zustellung', () => x2Fin([30, 39, 48], [53, 58])],
  'Ordnen nach': ['Bereich: Jede Kontur wird erst auf ihre ganze Tiefe gefräst, dann folgt die nächste. Tiefe: Alle Konturen werden gemeinsam Ebene für Ebene abgearbeitet.', 'Bereich', () => x2Ord(false), 'Tiefe', () => x2Ord(true)],
  'Glättungstoleranz': ['Die Bahn darf um dieses Maß von der genauen Form abweichen. Dafür fallen winzige Zacken und kurze Stücke weg, die Maschine läuft ruhiger.', 'Kleine Toleranz', () => x2Jag(3), 'Große Toleranz', () => x2Jag(0)],
  'Nur auf der Endtiefe': ['Die Schlichtdurchgänge an den Wänden werden nur auf der tiefsten Ebene gefahren – die ganze Wandhöhe in einem Zug – statt auf jeder Tiefenebene.', onOff[0], () => x2Wall([52, 63, 74, 86]), onOff[1], () => x2Wall([86])],
  'Zusatztiefe Spitze': ['Um dieses Maß taucht die Spitze des Fasenfräsers tiefer, als die Fase reicht. So schneidet nicht die Spitze, an der kaum Schnittgeschwindigkeit herrscht, sondern ein Stück der Flanke.', 'Kleine Zusatztiefe', () => x2Cham(1),
    'Große Zusatztiefe', () => x2Cham(12)],
  'Zyklustyp': ['Legt fest, wie die Bohrung gefahren wird: in einem Zug, mit Spanbruch oder Rückzug zum Entspanen, als Reiben, Ausdrehen, Gewindebohren und weitere. Je nach Zyklus kommen eigene Felder dazu.', 'Bohren', () => peckS([100]),
    'Tieflochbohren', () => peckS([44, 58, 72, 86, 100])],
  'Senktiefe von unten': ['Tiefe der Senkung auf der Unterseite des Teils, gemessen von der Unterkante der Bohrung nach oben.', 'Flache Senkung', () => x2Back(10), 'Tiefe Senkung', () => x2Back(30)],
  'Abheben von der Wand': ['Um dieses Maß rückt die Schneide bei stehender Spindel von der Bohrungswand weg. So zieht sie beim Herausfahren keine Riefe; beim Rückwärtssenken fährt das Werkzeug so versetzt durch die Bohrung.', 'Wenig abgehoben', () => x2Shift(3),
    'Weit abgehoben', () => x2Shift(10)],
  'Verweilzeit': ['So lange bleibt das Werkzeug stehen, bevor es weiterfährt – in den Bohrzyklen am Grund der Bohrung, damit der Grund sauber und maßhaltig wird.', 'Ohne Verweilzeit', () => holeS(16, 70) + drill(110, 100, 12, 62),
    'Mit Verweilzeit', () => holeS(16, 70) + drill(110, 100, 12, 62) + x2Clock()],
  'Tiefe der Pilotbohrung': ['Tiefe der vorgebohrten Führung für den Einlippenbohrer. Bis dorthin fährt er langsam, danach bohrt er mit vollem Vorschub. Leer gilt das 1,5-Fache des Durchmessers.', 'Kurze Pilotbohrung', () => x2Pilot(16), 'Lange Pilotbohrung', () => x2Pilot(42)],
  'Vorschub in der Pilotbohrung': ['Vorschub beim Ein- und Ausfahren in der Pilotbohrung, in Prozent des Bohrvorschubs. Die Striche zeigen den Weg je gleicher Zeit.', 'Langsam', () => x2Pilot(32, 3), 'Schneller', () => x2Pilot(32, 7)],
  'Strecke vor dem Austritt': ['Auf diesem letzten Stück vor dem Durchbruch auf der Unterseite bohrt der Bohrer mit verringertem Vorschub. So reißt er nicht aus und hakt nicht ein.', 'Kurze Strecke', () => x2Break(12, 3), 'Lange Strecke', () => x2Break(34, 3)],
  'Vorschub beim Austritt': ['Vorschub auf dem letzten Stück vor dem Durchbruch, in Prozent des Bohrvorschubs. Die Striche zeigen den Weg je gleicher Zeit.', 'Langsam', () => x2Break(26, 2.5), 'Schneller', () => x2Break(26, 6)],
  'Gewinde': ['Art des Gewindes: beim Gewindefräsen Innengewinde in einer Bohrung oder Außengewinde auf einem Zapfen, beim Gewindebohren Rechts- oder Linksgewinde.', 'Innengewinde', () => x2Th(22), 'Außengewinde', () => threadS(17)],
  'Rampenwinkel': ['Winkel, mit dem der Fräser auf einer Rampe oder Schraubenlinie ins Material eintaucht. Ein flacher Winkel schont den Fräser, der Weg wird aber länger.', 'Steiler Winkel', () => x2RampS(2), 'Flacher Winkel', () => x2RampS(7)],
  'Steigung je Umdrehung': ['Um dieses Maß geht der Fräser auf der Schraubenlinie mit jedem Umlauf tiefer.', 'Große Steigung', () => holeP(2), 'Kleine Steigung', () => holeP(6)],
  'Mehrere Durchgänge': ['Das Werkzeug arbeitet sich in mehreren Durchgängen seitlich an das Endmaß heran, statt alles in einem Durchgang zu nehmen. Der letzte Durchgang liegt auf Maß.', onOff[0], () => x2Side([78]), onOff[1], () => x2Side([58, 68, 78])],
  'Anzahl der Durchgänge': ['So viele Durchgänge fährt das Werkzeug. Es nähert sich dabei Schritt für Schritt dem Endmaß; der letzte Durchgang liegt auf Maß.', '2', () => x2Side([68, 78]), '4', () => x2Side([48, 58, 68, 78])],
  'Zustellung je Durchgang': ['Maß, um das jeder Durchgang näher an das Endmaß rückt.', 'Kleine Zustellung', () => x2Side([66, 72, 78]), 'Große Zustellung', () => x2Side([42, 60, 78])],
  'Nenn-Ø (Außen-Ø)': ['Nenndurchmesser des Gewindes, zum Beispiel 8 für M8. Leer wird er aus dem gewählten Kreis genommen.', 'Kleiner Durchmesser', () => x2Th(12), 'Großer Durchmesser', () => x2Th(40)],
  'Flankendurchmesser-Versatz': ['Macht das Gewinde im Durchmesser um dieses Maß größer (positiv) oder kleiner (negativ). Damit wird eingestellt, wie leicht das Gegenstück läuft.', 'Ohne Versatz', () => x2Th(24) + raw('M98 24V120M122 24V120', 'oa-guide'),
    'Positiver Versatz', () => x2Th(32) + raw('M98 24V120M122 24V120', 'oa-guide')],
  'Startwinkel': ['Winkel, bei dem die Bearbeitung beginnt, gemessen von der X-Achse: beim Gewindefräsen die Stelle am Kreis, an der der Fräser einfährt, bei radialen Bahnen die erste Bahn.', '0°', () => x2Start(0), '90°', () => x2Start(Math.PI / 2)],
  'Anzahl der Gänge': ['Mehrgängige Gewinde haben mehrere Gewindegänge nebeneinander. Je Umdrehung steigen sie um Steigung × Anzahl; jeder Gang wird einzeln gefräst.', 'Eingängig', () => x2Starts(1), 'Zweigängig', () => x2Starts(2)],
  'Zustellungen (radial)': ['Die Gewindetiefe wird in so vielen Schritten gefräst, die jeweils etwa gleich viel abnehmen. Das schont kleine Gewindefräser und hilft bei harten Werkstoffen.', '1', () => x2Radial([36]), '3', () => x2Radial([22, 31, 36])],
  'Leerdurchgang am Ende': ['Die letzte Bahn wird noch einmal ohne Zustellung gefahren. Das nimmt weg, was stehen blieb, weil der Fräser abgedrängt wurde.', onOff[0], () => x2Radial([22, 31, 36]), onOff[1], () => x2Radial([22, 31, 36], true)],
  'Verlängerung offener Kurven': ['Offene Kurven werden an beiden Enden um dieses Maß geradeaus verlängert.', 'Ohne Verlängerung', () => x2Curve(false), 'Mit Verlängerung', () => x2Curve(true)],
  'Axialer Versatz': ['Verschiebt die ganze Bahn entlang der Werkzeugachse: mit einem positiven Wert liegt sie höher. Beim Fräsen mit der Flanke bleibt so die Spitze vom Boden weg.', 'Ohne Versatz', () => x2Axial(0), 'Nach oben versetzt', () => x2Axial(8)],
  'Nummer gravieren (# im Text)': ['Jedes # im Skizzentext wird beim Gravieren durch eine fortlaufende Nummer ersetzt, mit Nullen aufgefüllt. So bekommt jedes Teil seine eigene Seriennummer.', onOff[0], () => plate() + x2Num('####', 72, 53),
    onOff[1], () => plate() + x2Num('0001', 72, 53)],
  'Startnummer': ['Die Nummer, die das erste Teil bekommt.', '1', () => plate() + x2Num('0001', 72, 53), '100', () => plate() + x2Num('0100', 72, 53)],
  'Schrittweite': ['Um so viel wächst die Nummer von Teil zu Teil.', '1', () => x2Two('01', '02'), '5', () => x2Two('01', '06')],
  'Strategie': ['Art, wie das Material abgetragen wird: in gleichmäßigen Bahnen oder – adaptiv beziehungsweise als Wirbelfräsen – in Schleifen, bei denen der Fräser immer gleich stark belastet wird.', 'Gleichmäßige Bahnen',
    () => pocketP() + x2Rings([8, 18, 28]) + top(60, 65, 5), 'Schleifen', () => pocketP() + pl(curl([[62, 46], [158, 46], [158, 65], [62, 65], [62, 84], [158, 84]], 7, 11)) + top(158, 84, 5)],
  'Feinzustellung': ['Nach jeder Schruppebene werden die Stufen an schrägen Wänden abgenommen: je ein Durchgang entlang der Wand auf Zwischenebenen mit diesem Abstand. Leer bleibt das aus.', 'Ohne Feinzustellung', () => x2Fine(20),
    'Mit Feinzustellung', () => x2Fine(5)],
  'Rohteilkontur: Umriss des Rohteils': ['Die gewählten Profile sind das Teil, das stehen bleibt. Geräumt wird alles zwischen ihnen und dem Umriss des Rohteils; der Fräser kommt von außen.', onOff[0],
    () => rr(24, 16, 172, 98, 0, 'oa-part') + rr(66, 38, 88, 54, 6, 'oa-cut') + rr(66, 38, 88, 54, 6, 'oa-guide'), onOff[1], () => rr(24, 16, 172, 98, 0, 'oa-cut') + rr(66, 38, 88, 54, 6, 'oa-part') + rr(66, 38, 88, 54, 6, 'oa-guide')],
  'Art der Bahnen': ['Parallel: gerade Bahnen nebeneinander. Die andere Art folgt dem Umriss der Fläche und läuft Ring für Ring nach innen.', 'Parallel', () => pocketP() + pl(zig(54, 38, 166, 92, 6)) + top(54, 38, 5),
    'Dem Umriss folgend', () => pocketP() + x2Rings([0, 11, 22]) + top(52, 65, 5)],
  'Grenzwinkel (max. Neigung)': ['Bis zu dieser Neigung gilt eine Fläche als flach und wird bearbeitet. Mit einem größeren Wert kommen auch leicht geneigte Flächen dazu.', 'Kleiner Grenzwinkel', () => x2Flat(false), 'Großer Grenzwinkel', () => x2Flat(true)],
  'Schlichtdurchgang': ['Die Bahnen lassen am Umriss eine kleine Zugabe stehen. Sie wird am Ende mit einem Durchgang rund um den Umriss weggenommen – das gibt saubere Wände.', onOff[0], () => pocketP() + x2Rings([0, 11, 22]) + top(52, 65, 5),
    onOff[1], () => pocketP() + x2Rings([6, 16, 26]) + x2Rings([0], 4, TK) + top(52, 65, 5)],
  'Schlichtzugabe': ['Material, das die Bahnen am Umriss für den Schlichtdurchgang stehen lassen. Leer gilt der halbe Bahnabstand, höchstens 0,5 mm.', 'Kleine Zugabe', () => pocketP() + x2Rings([3, 14, 25]) + x2Rings([0], 4, TK) + top(52, 65, 5),
    'Große Zugabe', () => pocketP() + x2Rings([9, 18, 27]) + x2Rings([0], 4, TK) + top(52, 65, 5)],
  'Min. Knickwinkel': ['Eine Innenecke bekommt nur dann eine Bahn, wenn die Flächen dort mindestens um diesen Winkel gegeneinander geknickt sind. Ein kleiner Wert findet auch flache Kehlen, ein großer nur scharfe Ecken.', 'Kleiner Winkel', () => x2Kink(true),
    'Großer Winkel', () => x2Kink(false)],
  'Übermaß für die Erkennung': ['Der Knick wird über eine um dieses Maß breitere Spanne gemessen. So werden auch Hohlkehlen gefunden, die etwas größer sind als das Werkzeug.', 'Ohne Übermaß', () => x2Over(false), 'Mit Übermaß', () => x2Over(true)],
  'Querzustellungsrichtung umkehren': ['Die Bahnen werden von der fernen Seite her zur Leitkurve hin gefahren statt von der Leitkurve weg.', onOff[0], () => x2Geo(x2GeoX, arrow(70, 118, 150, 118) + top(52, 26, 5)), onOff[1], () => x2Geo(x2GeoX, arrow(150, 118, 70, 118) + top(180, 26, 5))],
  'Schnitte an Begrenzungen': ['Zusätzlich fährt der Fräser einmal am Rand des Bearbeitungsbereichs entlang, dort wo die Bahnen enden. Das nimmt die Zacken an den Bahnenden weg.', onOff[0], () => x2Area(false), onOff[1], () => x2Area(true)],
  'Spitzen an Schnittpunkten entfernen': ['Wo Bahnen von zwei Seiten aufeinandertreffen, bleibt zwischen den letzten beiden ein Grat stehen. Eine zusätzliche Bahn fährt an dieser Linie entlang und nimmt ihn weg.', onOff[0], () => pocketP() + x2Rings([0, 11, 22]) + top(52, 65, 5),
    onOff[1], () => pocketP() + x2Rings([0, 11, 22]) + raw('M82 65H138', TK) + top(82, 65, 5)],
  'Anzahl der Bahnen begrenzen': ['Es werden nur so viele Bahnen gefahren, wie angegeben – gezählt von der Leitkurve oder vom Umriss aus. Der Rest der Fläche bleibt unbearbeitet.', onOff[0], () => x2Geo(x2GeoX, top(52, 26, 5)), onOff[1], () => x2Geo(x2GeoX.slice(0, 3), top(52, 26, 5))],
  'Anzahl der Bahnen': ['So viele Bahnen werden höchstens gefahren, gezählt von der Leitkurve oder vom Umriss aus.', '2', () => x2Geo(x2GeoX.slice(0, 2), top(52, 26, 5)), '5', () => x2Geo(x2GeoX.slice(0, 5), top(52, 26, 5))],
  'Erste Höhe': ['Der äußerste der zusätzlichen Durchgänge liegt um diese Höhe über dem Modell, die folgenden kommen gleichmäßig tiefer. Der Fräser senkt sich so sanft auf die Fläche ab oder hebt sanft ab.', 'Ohne Höhe', () => x2Lift(0),
    'Mit Höhe', () => x2Lift(27)],
  'Referenzwerkzeug': ['Das größere Werkzeug, das vorher gearbeitet hat. Gefräst wird nur dort, wo es nicht hinkam. Mit einem Werkzeug aus der Liste zählt auch dessen Form.', 'Referenzwerkzeug', () => x2Rest(24) + top(74, 54, 24),
    'Dieses Werkzeug', () => x2Rest(24) + raw('M58 62V38H82', TK) + top(58, 38, 8)],
  'Referenzwerkzeug-Ø': ['Durchmesser des Werkzeugs, das vorher gearbeitet hat – wenn keines aus der Liste gewählt ist. Je größer er ist, desto mehr Restmaterial bleibt in den Ecken zu bearbeiten.', 'Kleiner Durchmesser', () => x2Rest(12), 'Großer Durchmesser', () => x2Rest(32)],
  'Zustellung Z (steil)': ['Höhenabstand von Bahn zu Bahn in den steilen Bereichen. Ein kleiner Wert gibt glattere Wände, braucht aber länger.', 'Große Zustellung', () => x2SteepZ(4), 'Kleine Zustellung', () => x2SteepZ(9)],
  'Grenzwinkel': ['Grenze zwischen steil und flach, von der Waagerechten gemessen: Flächen, die steiler sind, werden in Höhenlinien gefräst, die übrigen in flachen Bahnen.', 'Kleiner Grenzwinkel', () => x2Slope(false), 'Großer Grenzwinkel', () => x2Slope(true)],
  'Quer zur Hauptrichtung': ['Die Bahnen laufen quer zur Hauptrichtung der gewählten Flächen statt an ihr entlang.', onOff[0], () => x2Face(false), onOff[1], () => x2Face(true)],
  'Von innen nach außen': ['Die Bahnen werden von der Mitte zum Rand hin gefahren statt vom Rand zur Mitte.', onOff[0], () => pocketP() + x2Rings([0, 11, 22]) + arrow(8, 65, 44, 65) + top(52, 65, 5),
    onOff[1], () => pocketP() + x2Rings([0, 11, 22]) + arrow(44, 65, 8, 65) + top(74, 65, 5)],
};

// ---- settings of the operations, part 3: deburring, turning, driven tools, steep walls, 4-axis, spiral and radial ----
const x3Chuck = () => rr(10, 26, 22, 78, 2, 'oa-holder');
const x3Ax = () => raw('M4 65H216', 'oa-axis');
const x3Bar = (r, x0 = 32, x1 = 190, cls = 'oa-part') => rr(x0, 65 - r, x1 - x0, 2 * r, 0, cls);
const x3G = (x, y0 = 12, y1 = 118) => raw('M' + x + ' ' + y0 + 'V' + y1, 'oa-guide');
const x3Lathe = (r, inner = '') => x3Chuck() + x3Bar(r) + inner + x3Ax();
const x3Stock = () => x3Chuck() + rr(32, 29, 158, 72, 0, 'oa-stock');
// a cut through a part with one square edge (left) and one blunt edge (right); a and b = how far each is broken
const x3Edge = (a, b) => raw('M30 112V30H120L190 80V112Z', 'oa-part') + pl([[30, 30], [30, 30 + a], [30 + a, 30]], 'oa-cut', true)
  + (b ? pl([[120, 30], [120 - b, 30], [120 + 0.814 * b, 30 + 0.581 * b]], 'oa-cut', true) : '');
const x3Arcs = r => x3Stock() + x3Bar(20) + raw('M190 ' + (38 - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (190 - r) + ' 38H' + (70 + r) + 'A' + r + ' ' + r + ' 0 0 1 70 ' + (38 - r), 'oa-path oa-thick') + x3Ax();
const x3Cuts = ys => x3Stock() + x3Bar(20) + lines(ys, 36, 196) + x3Ax() + insert(150, ys[0]);
const x3Rough = xe => x3Stock() + pl([[32, 29], [xe, 29], [xe, 43], [190, 43], [190, 87], [xe, 87], [xe, 101], [32, 101]], 'oa-part', true) + x3Ax() + x3G(xe);
const x3End = xe => x3Lathe(26, raw('M190 36H' + xe, 'oa-path oa-thick')) + x3G(xe);
const x3Groove = (x, w, d) => x3Chuck() + x3Bar(28) + rr(x - w / 2, 37, w, d, 0, 'oa-hole') + rr(x - w / 2, 93 - d, w, d, 0, 'oa-hole') + x3Ax() + blade(x, 37 + d);
const x3Thread = (r, xs, xe) => { const n = Math.round((xs - xe) / 2.5) + 1; return x3Chuck() + x3Bar(r) + pl(range(n, i => [xe + i * 2.5, 65 - r + (i % 2 ? 4 : 0)])) + pl(range(n, i => [xe + i * 2.5, 65 + r - (i % 2 ? 4 : 0)])) + x3Ax(); };
const x3Vee = n => raw('M30 114V50H86L110 92L134 50H190V114Z', 'oa-part') + range(n, i => { const u = (i + 1) / n; return pl([[110 - 24 * u, 50], [110, 50 + 42 * u], [110 + 24 * u, 50]], i === n - 1 ? 'oa-path oa-thick' : 'oa-path'); }).join('');
const x3Cut = x => x3Chuck() + x3Bar(26, 32, x - 4) + x3Bar(26, x + 4, 190) + x3Ax() + blade(x, 65);
const x3Drill = xe => x3Lathe(26, rr(xe, 59, 190 - xe, 12, 0, 'oa-hole')) + raw('M' + xe + ' 65L' + (xe + 7) + ' 59H214V71H' + (xe + 7) + 'Z', 'oa-tool');
const x3Live = d => x3Lathe(28, rr(190 - d, 43, d, 8, 0, 'oa-hole')) + raw('M' + (190 - d) + ' 47L' + (195 - d) + ' 43H216V51H' + (195 - d) + 'Z', 'oa-tool');
const x3P = (R, deg) => [110 + R * Math.cos((deg * Math.PI) / 180), 65 - R * Math.sin((deg * Math.PI) / 180)];
const x3Holes = (R, angs, mark = false) => front() + ringP(110, 65, R, 'oa-faint') + (mark ? pl([[110, 65], x3P(R, angs[0])], 'oa-guide') + raw('M110 65H166', 'oa-axis') : '') + angs.map((a, i) => circ(...x3P(R, a), 6, i || !mark ? 'oa-hole' : 'oa-cut')).join('');
// the part seen from the front, a slot milled in from above
const x3Slot = (d, ys = [], deep = false, w = 16) => circ(110, 70, 40, 'oa-part') + raw('M104 70H116M110 64V76', 'oa-axis') + rr(110 - w / 2, 30, w, d, 0, 'oa-cut') + lines(ys, 108 - w / 2, 112 + w / 2) + mill(110, deep ? 30 + d : 30, w, deep ? 14 + d : 14);
const x3Wrap = (R, L) => { const a = (L / R) * 90 / Math.PI, p0 = x3P(R, 90 + a), p1 = x3P(R, 90 - a); return circ(110, 65, R, 'oa-part') + raw('M104 65H116M110 59V71', 'oa-axis') + raw('M' + f(p0[0]) + ' ' + f(p0[1]) + 'A' + R + ' ' + R + ' 0 0 1 ' + f(p1[0]) + ' ' + f(p1[1]), 'oa-path oa-thick'); };
const x3Plunge = ramp => block() + rr(60, 58, 100, 30, 0, 'oa-hole') + raw(ramp ? 'M66 58L154 73L66 88H154' : 'M66 50V88H154') + mill(66, ramp ? 58 : 50, 12, 30);
// a round part with flats milled on it, seen from the front (angles of the flats, distance of a flat from the axis)
const x3Flats = (angs, d, R = 44) => circ(110, 65, R, 'oa-cut') + pl(range(180, i => {
  const th = (TAU * i) / 180;
  let r = R;
  for (const a of angs) { const c = Math.cos(th - (a * Math.PI) / 180); if (c > 1e-6) r = Math.min(r, d / c); }
  return [110 + r * Math.cos(th), 65 - r * Math.sin(th)];
}), 'oa-part', true) + raw('M104 65H116M110 59V71', 'oa-axis');
const x3FlatCuts = xs => x3Flats([0], 20) + xs.map(x => raw('M' + x + ' 14V116')).join('') + top(xs[0], 16, 8);
const x3FlatLen = len => x3Lathe(28, rr(190 - len, 37, len, 9, 0, 'oa-cut') + rr(190 - len, 84, len, 9, 0, 'oa-cut'));
const x3Bore = pre => x3Lathe(30, rr(110, 47, 80, 36, 0, 'oa-cut') + rr(110, 65 - pre, 80, 2 * pre, 0, 'oa-hole'));
const x3Boss2 = guide => plate() + rr(46, 40, 48, 50, 4, 'oa-side2') + rr(126, 40, 48, 50, 4, 'oa-side2') + rr(38, 32, 64, 66, 10, 'oa-path') + (guide ? rr(46, 40, 48, 50, 4, 'oa-guide') : rr(118, 32, 64, 66, 10, 'oa-path')) + top(38, 65, 6);
const x3Near = big => plate() + rr(70, 40, 80, 50, 4, 'oa-side2') + rr(62, 32, 96, 66, 10, 'oa-faint') + raw('M150 26V104', 'oa-guide') + raw(big ? 'M116 32H148A10 10 0 0 1 158 42V88A10 10 0 0 1 148 98H116' : 'M158 48V82', 'oa-path oa-thick');
const x3Ext = (x0, x1) => plate() + rr(60, 36, 100, 34, 0, 'oa-side2') + raw('M60 22V108M160 22V108', 'oa-axis') + arrow(x0, 80, x1, 80, 'oa-path oa-thick') + top(x0, 80, 6);
// two bosses in a cut, the passes at three levels beside their walls; thick = what is cut first
const x3Isl = first => raw('M24 112V96H56V40H96V96H136V40H176V96H196V112Z', 'oa-part')
  + [56, 136].map((x, b) => [50, 66, 82].map((y, l) => raw('M' + (x - 14) + ' ' + y + 'H' + (x - 3) + 'M' + (x + 43) + ' ' + y + 'H' + (x + 54), first(b, l) ? 'oa-path oa-thick' : 'oa-path')).join('')).join('');
const x3Thin = on => raw('M24 112V100H100V26H120V100H196V112Z', 'oa-part') + lines([40, 56, 72, 88], 66, 98) + lines(on ? [32, 48, 64, 80, 88] : [40, 56, 72, 88], 122, 154) + mill(93, 40, 10, 16);
const x3Min = all => plate() + rr(50, 34, 70, 62, 6, 'oa-side2') + rr(42, 26, 86, 78, 12, 'oa-path') + circ(162, 65, 12, 'oa-hole') + (all ? ringP(162, 65, 5, 'oa-path') : '') + top(42, 65, 6);
const x3Rays = angs => angs.map(a => pl([x3P(8, a), x3P(44, a)])).join('');
const x3Hel = (xa, xb, gx) => { const n = Math.round((xb - xa) / 12); return cyl() + range(n, i => raw('M' + f(xa + (i * (xb - xa)) / n) + ' 95L' + f(xa + ((i + 1) * (xb - xa)) / n) + ' 35')).join('') + x3G(gx, 20, 110); };
const x3Cusp = (n, r = 18) => { const w = 160 / n, sag = r - Math.sqrt(r * r - (w * w) / 4); return raw('M30 112V70' + range(n, i => 'A' + r + ' ' + r + ' 0 0 0 ' + f(30 + (i + 1) * w) + ' 70').join('') + 'V112Z', 'oa-part') + mill(30 + w / 2, 70 + sag, 2 * r, 34, 0, true); };
const x3Spi = (r0, r1, cw = true) => pl(spiral(110, 65, r0, r1, (r1 - r0) / 9, 200).map(([x, y]) => [x, cw ? y : 130 - y]));
const x3Proj = d => raw('M30 84C80 34 140 34 190 84V114H30Z', 'oa-part') + raw('M30 84C80 34 140 34 190 84V' + (84 + d) + 'C140 ' + (34 + d) + ' 80 ' + (34 + d) + ' 30 ' + (84 + d) + 'Z', 'oa-cut') + mill(110, 46.5 + d, 8, 26, 0, true);
const OPX3 = {
  'Kantenform': ['Konstante Tiefe: Jede Kante wird gleich tief gebrochen; an stumpfen Kanten wird die Fase dadurch breiter. Konstante Breite: Die Fase wird überall gleich breit, die Tiefe richtet sich nach dem Winkel der Kante.',
    'Konstante Tiefe', () => x3Edge(14, 30), 'Konstante Breite', () => x3Edge(16, 12)],
  'Kantenbreite': ['Breite der Fase, die an jeder Kante entsteht. An einer rechtwinkligen Kante taucht das Werkzeug dafür um die halbe Breite ein.', 'Schmale Fase', () => cornerA(12, 12), 'Breite Fase', () => cornerA(34, 34)],
  'Entgrattiefe': ['So tief wird jede Kante gebrochen. Für das reine Entgraten genügen wenige Zehntel Millimeter; ein größerer Wert ergibt eine sichtbare Fase.', 'Geringe Tiefe', () => cornerA(8, 8), 'Große Tiefe', () => cornerA(26, 26)],
  'Min. Kantenwinkel': ['Kanten, an denen die Flächen flacher als mit diesem Winkel aufeinandertreffen, bleiben unbearbeitet. Ein größerer Wert lässt sanfte Übergänge aus und entgratet nur die scharfen Kanten.',
    'Kleiner Winkel', () => x3Edge(14, 14), 'Großer Winkel', () => x3Edge(14, 0)],
  'Radius der Ein- und Ausfahrbögen': ['Radius der Bögen, auf denen die Schneide in jeden Schnitt hinein- und wieder herausrollt. Ein großer Radius lässt die Belastung sanfter steigen und fallen. Leer: so groß wie die Schnitttiefe.',
    'Kleiner Radius', () => x3Arcs(5), 'Großer Radius', () => x3Arcs(16)],
  'Schnitttiefe (radial)': ['Material, das die Schneide je Längsschnitt im Radius abnimmt. Eine kleine Schnitttiefe schont Schneide und Maschine, braucht aber mehr Schnitte.', 'Große Schnitttiefe', () => x3Cuts([37, 45]), 'Kleine Schnitttiefe', () => x3Cuts([33, 37, 41, 45])],
  'Ende Z (Futterseite)': ['Z-Wert, bis zu dem zum Futter hin geschruppt wird. Leer: bis zur Unterkante des Teils.', 'Kurz', () => x3Rough(120), 'Weit zum Futter', () => x3Rough(60)],
  'Ende Z': ['Z-Wert, an dem die Bearbeitung zum Futter hin endet – das Ende der Kontur, des Gewindes, der Nut oder der Bohrung. Wo ein Vorschlag im Feld steht, gilt er, solange das Feld leer bleibt.',
    'Endet früh', () => x3End(120), 'Endet nah am Futter', () => x3End(50)],
  'Federschnitte': ['So oft wird die fertige Kontur noch einmal ohne Zustellung abgefahren. Das nimmt ab, was ein dünnes oder langes Teil beim ersten Schnitt weggedrückt hat.', '0',
    () => turned() + pl(T_TOP.map(([x, y]) => [x + 2, y - 3]).slice(1), 'oa-path oa-thick'), '2',
    () => turned() + [11, 7].map(d => pl(T_TOP.map(([x, y]) => [x + 2, y - d]).slice(1))).join('') + pl(T_TOP.map(([x, y]) => [x + 2, y - 3]).slice(1), 'oa-path oa-thick')],
  'Position Z (Mitte)': ['Z-Wert der Mitte des Einstichs. Die Breite verteilt sich je zur Hälfte nach beiden Seiten.', 'Nah am Futter', () => x3Groove(80, 12, 10), 'Nah an der Planfläche', () => x3Groove(150, 12, 10)],
  'Grund-Ø': ['Durchmesser am Grund des Einstichs. Leer: der Durchmesser, den das Modell an dieser Stelle hat.', 'Großer Grund-Ø', () => x3Groove(115, 12, 6), 'Kleiner Grund-Ø', () => x3Groove(115, 12, 18)],
  'Start Z': ['Z-Wert, an dem die Bearbeitung beginnt – das der Planfläche zugewandte Ende des Gewindes oder der Nut.', 'Ab der Planfläche', () => x3Thread(24, 187.5, 100) + x3G(187.5), 'Weiter hinten', () => x3Thread(24, 150, 100) + x3G(150)],
  'Nenn-Ø': ['Nenndurchmesser des Gewindes, zum Beispiel 20 für M20. Leer: der Durchmesser, den das Modell am Gewindeanfang hat.', 'Kleiner Nenn-Ø', () => x3Thread(14, 187.5, 110), 'Großer Nenn-Ø', () => x3Thread(30, 187.5, 110)],
  'Durchgänge': ['Anzahl der Schnitte, in denen das Gewinde auf seine volle Tiefe gebracht wird. Mehr Durchgänge belasten die Schneide weniger und geben sauberere Flanken.', '2', () => x3Vee(2), '6', () => x3Vee(6)],
  'Position Z': ['Z-Wert, an dem das Werkzeug ansetzt: beim Abstechen die Trennstelle, beim radialen Bohren die Lage der Querbohrung.', 'Nah am Futter', () => x3Cut(70), 'Nah an der Planfläche', () => x3Cut(140)],
  'Ende Z (Spitze)': ['Z-Wert, bis zu dem die Bohrerspitze fährt. Leer: so tief, wie die Bohrung im Modell reicht.', 'Kurze Bohrung', () => x3Drill(150), 'Tiefe Bohrung', () => x3Drill(90)],
  'Lochkreis-Ø': ['Durchmesser des Kreises um die Drehachse, auf dem die Bohrungen in der Planfläche sitzen.', 'Kleiner Lochkreis', () => x3Holes(18, [0, 90, 180, 270]), 'Großer Lochkreis', () => x3Holes(36, [0, 90, 180, 270])],
  'Startwinkel C': ['Winkel der Spindel für die erste Position. Die übrigen folgen gleichmäßig verteilt rund um das Teil.', '0°', () => x3Holes(32, [0, 90, 180, 270], true), '30°', () => x3Holes(32, [30, 120, 210, 300], true)],
  'Winkel einzeln': ['Einzelne Winkel, durch Semikolon getrennt, zum Beispiel 0; 90; 200. Sie ersetzen Anzahl und Startwinkel, wenn die Positionen nicht gleichmäßig verteilt sind.',
    'Leer: gleichmäßig', () => x3Holes(32, [0, 120, 240]), '0; 90; 200', () => x3Holes(32, [0, 90, 200])],
  'Bohrtiefe (Spitze)': ['Tiefe der Bohrung bis zur Bohrerspitze – axial von der Planfläche aus gemessen, radial vom Außendurchmesser.', 'Kurze Bohrung', () => x3Live(22), 'Tiefe Bohrung', () => x3Live(70)],
  'Zustellung (radial)': ['Tiefe, um die der Fräser je Schnitt weiter zur Drehachse hin zustellt. Kleine Zustellung schont den Fräser, braucht aber mehr Schnitte.', 'Große Zustellung', () => x3Slot(30, [45, 60]), 'Kleine Zustellung', () => x3Slot(30, [36, 42, 48, 54, 60])],
  'Abwickel-Ø': ['Durchmesser, auf den die Skizze gewickelt wird. Auf einem kleineren Durchmesser reicht dieselbe Skizze um einen größeren Winkel um das Teil. Leer: der Außendurchmesser.',
    'Großer Durchmesser', () => x3Wrap(46, 52), 'Kleiner Durchmesser', () => x3Wrap(24, 52)],
  'Eintauchen': ['So kommt der Fräser auf Tiefe: auf einer Rampe entlang der innersten Bahn oder gerade zur Drehachse hin. Gerades Eintauchen braucht einen Fräser, der über die Mitte schneidet.',
    'Rampe', () => x3Plunge(true), 'Gerade', () => x3Plunge(false)],
  'Fräser läuft': ['Lage des Fräsers zur Kurve: mittig auf der Kurve (die Nut wird so breit wie der Fräser) oder um den Fräserradius versetzt innen oder außen an der Kontur, sodass die Kontur selbst maßhaltig wird.',
    'Auf der Kurve', () => front() + rr(80, 43, 60, 44, 4, 'oa-band') + rr(80, 43, 60, 44, 4, 'oa-guide') + top(80, 65, 5),
    'Außen an der Kontur', () => front() + rr(74.5, 37.5, 71, 55, 9, 'oa-band') + rr(80, 43, 60, 44, 4, 'oa-guide') + top(74.5, 65, 5)],
  'Nuttiefe': ['Tiefe der Nut, gemessen vom Außendurchmesser zur Drehachse hin.', 'Flache Nut', () => x3Slot(10, [], true), 'Tiefe Nut', () => x3Slot(28, [], true)],
  'Schlüsselweite': ['Abstand zweier gegenüberliegender Flächen – das Maß, das der Schraubenschlüssel braucht. Jede Fläche liegt um die halbe Schlüsselweite von der Drehachse entfernt.',
    'Große Schlüsselweite', () => x3Flats([0, 180], 36), 'Kleine Schlüsselweite', () => x3Flats([0, 180], 22)],
  'Länge ab Planfläche': ['So weit reichen die Flächen von der Planfläche aus in das Teil hinein.', 'Kurze Flächen', () => x3FlatLen(30), 'Lange Flächen', () => x3FlatLen(90)],
  'Anzahl Flächen': ['Anzahl der Flächen, gleichmäßig um das Teil verteilt: 2 ergibt einen Zweiflach, 4 einen Vierkant, 6 einen Sechskant.', '2', () => x3Flats([0, 180], 34), '6', () => x3Flats([0, 60, 120, 180, 240, 300], 34)],
  'Zustellung radial': ['Breite, die der Fräser je Durchgang von der Rundung abnimmt, bis die Fläche auf Maß ist. Leer: 0,4 × Fräserdurchmesser.', 'Große Zustellung', () => x3FlatCuts([138]), 'Kleine Zustellung', () => x3FlatCuts([156, 150, 144, 138])],
  'Vorbohr-Ø': ['Durchmesser der vorhandenen Bohrung, von der aus nach außen geschruppt wird. Die Bohrstange muss hineinpassen. Leer: der Durchmesser aus dem Bohren davor.', 'Kleine Vorbohrung', () => x3Bore(4), 'Große Vorbohrung', () => x3Bore(12)],
  'Flachbereiche bearbeiten': ['Zusätzlich zu den Höhenlinien an den Wänden werden die waagerechten Flächen dazwischen mit flachen Bahnen überfahren.', onOff[0], () => base3() + waterlines() + tool3(0.3, 0.35), onOff[1], () => base3() + waterlines() + flatLines() + tool3(0.3, 0.35)],
  'Führungskurven': ['Skizze, deren Kurven die Bearbeitung eingrenzen: Gefräst werden nur die Wände, die – von oben gesehen – an diesen Kurven liegen. Ohne Führungskurven werden alle Wände gefräst.',
    'Keine Führungskurven', () => x3Boss2(false), 'Mit Führungskurve', () => x3Boss2(true)],
  'Größter Abstand zur Kurve': ['So weit darf eine Wand von der Führungskurve entfernt liegen, damit sie noch mitgefräst wird. Ein größerer Wert nimmt mehr von den angrenzenden Wänden mit.', 'Kleiner Abstand', () => x3Near(false), 'Großer Abstand', () => x3Near(true)],
  'Starterweiterung': ['Durchgänge, die an der Begrenzung oder am Ende einer Führungskurve beginnen, setzen um dieses Maß früher gerade an – so weit das Werkzeug dort frei ist.', 'Ohne Erweiterung', () => x3Ext(60, 160), 'Mit Erweiterung', () => x3Ext(32, 160)],
  'Enderweiterung': ['Durchgänge, die an der Begrenzung oder am Ende einer Führungskurve enden, laufen um dieses Maß gerade weiter – so weit das Werkzeug dort frei ist.', 'Ohne Erweiterung', () => x3Ext(60, 160), 'Mit Erweiterung', () => x3Ext(60, 188)],
  'Nach Inseln sortieren': ['Jede Wand wird erst über alle Ebenen fertig gefräst, bevor die nächste beginnt – statt Ebene für Ebene über das ganze Teil. Das spart Wege zwischen weit auseinanderliegenden Stellen.',
    'Ebene für Ebene', () => x3Isl((b, l) => l === 0), 'Wand für Wand', () => x3Isl(b => b === 0)],
  'Scharfe Außenecken': ['An einer Außenecke des Teils fährt die Bahn gerade bis zu einer Spitze weiter, statt auf einem Bogen um die Ecke zu rollen. Die Kante bleibt scharf und wird nicht rundgedrückt.',
    onOff[0], () => plate() + rr(64, 40, 92, 50, 0, 'oa-side2') + rr(54, 30, 112, 70, 10, 'oa-path') + top(54, 65, 6), onOff[1], () => plate() + rr(64, 40, 92, 50, 0, 'oa-side2') + rr(54, 30, 112, 70, 0, 'oa-path') + top(54, 65, 6)],
  'Dünnwand-Modus': ['Die beiden Seiten einer dünnen Wand werden abwechselnd gefräst, um eine halbe Zustellung versetzt. So steht der Wand immer auf einer Seite Material gegenüber, und sie federt weniger weg.',
    onOff[0], () => x3Thin(false), onOff[1], () => x3Thin(true)],
  'Durchgangsüberlappung': ['Jeder Umlauf fährt um dieses Maß über seinen Anfang hinaus. So bleibt an der Stelle, an der sich der Umlauf schließt, keine Marke stehen.',
    'Ohne Überlappung', () => plate() + circ(110, 65, 26, 'oa-side2') + ringP(110, 65, 36, 'oa-path') + top(110, 29, 6),
    'Mit Überlappung', () => plate() + circ(110, 65, 26, 'oa-side2') + ringP(110, 65, 36, 'oa-path') + raw('M110 29A36 36 0 0 1 141.2 47', 'oa-path oa-thick') + top(110, 29, 6)],
  'Kleinster Umlauf': ['Umläufe, die kleiner sind als dieses Maß, werden weggelassen – zum Beispiel in kleinen Bohrungen, in denen der Fräser nur reiben würde.', 'Alle Umläufe', () => x3Min(true), 'Kleine ausgelassen', () => x3Min(false)],
  'Glättungsabweichung': ['Die inneren Ringe werden an den Ecken mit diesem Radius gerundet. Der Fräser läuft dort ruhiger; nur die äußerste Bahn folgt der Form genau.', 'Ohne Glättung',
    () => pocketP() + rr(52, 36, 116, 58, 0, 'oa-path') + rr(63, 47, 94, 36, 0, 'oa-path') + rr(74, 58, 72, 14, 0, 'oa-path') + top(52, 65, 5), 'Mit Glättung',
    () => pocketP() + rr(52, 36, 116, 58, 0, 'oa-path') + rr(63, 47, 94, 36, 11, 'oa-path') + rr(74, 58, 72, 14, 7, 'oa-path') + top(52, 65, 5)],
  'Bahnabstand (je Umdrehung)': ['Weg, um den der Fräser je Umdrehung des Teils entlang der Achse weiterrückt. Daraus ergibt sich die Steigung der Spirale.', 'Großer Abstand', () => cyl(true) + helix(5, 26, 104) + mill(110, 26, 10, 18), 'Kleiner Abstand', () => cyl(true) + helix(12, 26, 104) + mill(110, 26, 10, 18)],
  'Winkelschritt': ['Winkel, um den von Schritt zu Schritt weitergedreht wird: bei radialen Bahnen der Winkel von Bahn zu Bahn, bei der 4-Achs-Bearbeitung der Drehschritt von Bahnpunkt zu Bahnpunkt. Ein kleiner Schritt arbeitet feiner, braucht aber länger.',
    'Großer Schritt', () => front() + x3Rays(range(8, i => i * 45)), 'Kleiner Schritt', () => front() + x3Rays(range(24, i => i * 15))],
  'Start X': ['X-Wert, an dem die Bearbeitung entlang der Drehachse beginnt. Leer: am Anfang des Rohteils.', 'Leer: ab Rohteil', () => x3Hel(42, 174, 42), 'Späterer Start', () => x3Hel(90, 174, 90)],
  'Ende X': ['X-Wert, an dem die Bearbeitung entlang der Drehachse endet. Leer: am Ende des Rohteils.', 'Leer: bis Rohteil', () => x3Hel(42, 174, 174), 'Früheres Ende', () => x3Hel(42, 126, 126)],
  'Tiefe unter der Oberfläche': ['So tief unter der Oberfläche des Teils läuft die Fräserspitze entlang der aufgewickelten Kurven – die Tiefe der Gravur oder Nut.', 'Geringe Tiefe', () => x3Slot(4, [], true, 8), 'Große Tiefe', () => x3Slot(14, [], true, 8)],
  'Abwicklungs-Ø': ['Durchmesser, auf den die Skizze gewickelt wird: Der Abstand quer zur Achse wird zum Bogen auf diesem Durchmesser. Leer: der Durchmesser des Teils unter den Kurven.',
    'Großer Durchmesser', () => x3Wrap(42, 46), 'Kleiner Durchmesser', () => x3Wrap(21, 46)],
  'Muster': ['Verlauf der Bahnen um das Teil: als Spirale mit einer Umdrehung je Bahnabstand, als Linien längs der Achse oder als geschlossene Ringe um die Achse.', 'Spirale', () => cyl() + helix(12) + mill(110, 35, 8, 22, 0, true),
    'Linien längs der Achse', () => cyl() + lines([41, 50, 59, 68, 77, 86], 42, 172) + mill(110, 35, 8, 22, 0, true)],
  'Beide Richtungen': ['Geschnitten wird abwechselnd hin und zurück, statt nach jedem Schnitt leer zum Anfang zurückzufahren. Das spart Leerwege; die Schnittrichtung wechselt dabei von Bahn zu Bahn.', onOff[0],
    () => plate() + lines(ROWS) + ROWS.slice(1).map((y, i) => rapid(`M190 ${ROWS[i]}L30 ${y}`)).join('') + top(30, 26, 6), onOff[1], () => plate() + pl(zig(30, 26, 190, 106, 6)) + top(30, 26, 6)],
  'Bereiche bearbeiten': ['Legt fest, welche Bereiche gefräst werden: die steilen in Höhenlinien, die flachen in flachen Bahnen oder beide zusammen. Die Grenze zieht der Grenzwinkel.', 'Nur steile Bereiche', () => base3() + waterlines() + tool3(0.3, 0.35),
    'Nur flache Bereiche', () => base3() + flatLines() + tool3(-0.9, -0.9)],
  'Spitzenhöhe (flach)': ['Höhe der Rillen, die in den flachen Bereichen zwischen zwei Bahnen höchstens stehen bleiben darf. Daraus wird der Bahnabstand berechnet und ersetzt den eingetragenen – nur bei Kugelfräsern und Fräsern mit Eckenradius.',
    'Große Spitzenhöhe', () => x3Cusp(5), 'Kleine Spitzenhöhe', () => x3Cusp(10)],
  'Im Uhrzeigersinn': ['Die Spirale dreht – von oben gesehen – im Uhrzeigersinn statt gegen ihn. Damit wechselt der Fräser zwischen Gleichlauf und Gegenlauf.', onOff[0], () => plate() + x3Spi(4, 44, false) + arrow(150, 50, 148, 40) + top(110, 65, 4),
    onOff[1], () => plate() + x3Spi(4, 44, true) + arrow(150, 80, 148, 90) + top(110, 65, 4)],
  'Endwinkel': ['Winkel, bei dem die radialen Bahnen aufhören, gemessen von der X-Achse. Zusammen mit dem Startwinkel entsteht ein Sektor statt des vollen Kreises. Leer: 360°.', '360°', () => plate() + x3Rays(range(16, i => i * 22.5)), '180°', () => plate() + x3Rays(range(9, i => i * 22.5))],
  'Innere Begrenzung (Radius)': ['Die Bahnen beginnen erst ab diesem Radius um den Mittelpunkt; die Mitte bleibt frei.', 'Ohne innere Begrenzung', () => plate() + x3Spi(2, 44), 'Mit innerer Begrenzung', () => plate() + ringP(110, 65, 20, 'oa-guide') + x3Spi(20, 44)],
  'Äußere Begrenzung (Radius)': ['Die Bahnen reichen nur bis zu diesem Radius um den Mittelpunkt. Leer: bis zum Rand des Rohteils.', 'Leer: bis zum Rohteil', () => plate() + x3Spi(2, 47), 'Mit äußerer Begrenzung', () => plate() + ringP(110, 65, 29, 'oa-guide') + x3Spi(2, 29)],
  'Tiefe unter Fläche': ['So tief unter der Oberfläche läuft die Fräserspitze entlang der projizierten Kurven – die Tiefe der Gravur.', 'Geringe Tiefe', () => x3Proj(4), 'Große Tiefe', () => x3Proj(14)],
};

// ---- settings of an operation, part 4: slot, plunge roughing, V-carving, five axes, corners, pattern, links, leads, ramps, trimming ----
const x4Y = (x, y0 = 60) => y0 + 0.004 * (x - 110) ** 2;
const x4Surf = (y0 = 60, yb = 112) => pl([...range(23, (i, t) => [24 + 172 * t, x4Y(24 + 172 * t, y0)]), [196, yb], [24, yb]], 'oa-part', true);
const x4Norm = x => (Math.atan(0.008 * (x - 110)) * 180) / Math.PI;
const x4Tools = (xs, tilt, y0 = 60, hh = 24) => xs.map(x => mill(x, x4Y(x, y0), 8, hh, f(tilt(x)), true)).join('');
// the tool axis through a point (px, py) under the part
const x4Fan = (px, py, y0 = 38, yb = 84, hh = 18) => x4Surf(y0, yb) + [70, 110, 150].map(x => raw(`M${px} ${py}L${x} ${f(x4Y(x, y0))}`, 'oa-axis')).join('')
  + x4Tools([70, 110, 150], x => (Math.atan2(x - px, py - x4Y(x, y0)) * 180) / Math.PI, y0, hh) + circ(px, py, 3.5, 'oa-tool');
const x4TopFan = py => plate() + [[40, 30], [180, 30], [40, 100], [180, 100], [110, 30], [110, 100]].map(([x, y]) => raw(`M110 ${py}L${x} ${y}`, 'oa-axis')).join('') + circ(110, py, 4, 'oa-tool');
// plunge roughing seen from above: rows of plunges
const x4Plunge = (dx, dy, deg) => {
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
  let out = '';
  for (let j = -9; j <= 9; j++) {
    const row = [];
    for (let i = -20; i <= 20; i++) { const x = 110 + i * dx * c - j * dy * s, y = 65 + i * dx * s + j * dy * c; if (x >= 34 && x <= 186 && y >= 26 && y <= 104) row.push([x, y]); }
    if (row.length > 1) out += pl([row[0], row[row.length - 1]]);
    out += row.map(([x, y]) => circ(x, y, 3.5, 'oa-hole')).join('');
  }
  return plate() + out;
};
const x4Troch = (w, per) => plate() + rr(40, 65 - w / 2, 140, w, w / 2, 'oa-cut') + pl(curl([[40 + w / 2, 65], [180 - w / 2, 65]], w / 2 - 6, per, 400));
const x4V = (x, y, s) => pl([[x, y], [x + s, y - s], [x + s, y - s - 18], [x - s, y - s - 18], [x - s, y - s]], 'oa-tool', true);
const x4Rings = ds => plate() + rr(50, 30, 120, 70, 10, 'oa-cut') + ds.map(d => rr(50 + d, 30 + d, 120 - 2 * d, 70 - 2 * d, f(Math.max(1, 10 - d / 2)), 'oa-path')).join('');
const x4Bump = () => raw(SEC_PART, 'oa-part') + raw('M24 88H60C80 88 84 46 110 46S140 88 160 88H196');
const x4Fil = r => stepP() + raw(r ? `M30 37H93V${83 - r}A${r} ${r} 0 0 0 ${93 + r} 83H190` : 'M30 37H93V83H190', TK);
// a path with a corner; dots = where the tool is at equal intervals of time
const x4Dots = pct => {
  const out = [];
  for (let s = 0; s <= 196; s += Math.abs(s - 120) < 30 ? 14 * pct : 14) out.push(s <= 120 ? [40 + s, 100] : [160, 100 - (s - 120)]);
  return plate() + raw('M40 100H160V24') + out.map(([x, y]) => circ(x, y, 2.5, 'oa-tool')).join('');
};
const x4Zone = d => plate() + raw('M40 100H160V24') + raw(`M${160 - d} 100H160V${100 - d}`, 'oa-guide oa-thick');
const x4Copies = xs => plate() + xs.map(x => rr(x, 50, 24, 30, 3, 'oa-cut')).join('') + dimHh(36, 52, 110);
// two cuts in a block, seen from the side, and the way from one to the other
const x4Two = () => block() + rr(60, 58, 16, 26, 0, 'oa-hole') + rr(144, 58, 16, 26, 0, 'oa-hole');
const x4LinkDots = step => { const out = []; for (let s = 0; s <= 220; s += step) out.push(s <= 58 ? [68, 84 - s] : s <= 142 ? [68 + s - 58, 26] : [152, 26 + s - 142]); return x4Two() + raw('M68 84V26H152V84') + out.map(([x, y]) => circ(x, y, 2.5, 'oa-tool')).join(''); };
const x4Pk = () => block() + rr(56, 58, 108, 38, 0, 'oa-hole');
// a contour seen from above with its lead-in and lead-out: [radius, sweep angle, straight length, perpendicular]
const x4LeadD = ([R, a, L, perp], out) => {
  if (perp) return out ? `M110 94V${94 + R + L}` : `M110 ${94 + R + L}V94`;
  const A = (a * Math.PI) / 180, dx = R * Math.sin(A), y = 94 + R - R * Math.cos(A), lx = L * Math.cos(A), ly = L * Math.sin(A);
  return out ? `M110 94A${R} ${R} 0 0 1 ${f(110 + dx)} ${f(y)}` + (L ? `L${f(110 + dx + lx)} ${f(y + ly)}` : '')
    : (L ? `M${f(110 - dx - lx)} ${f(y + ly)}L` : 'M') + `${f(110 - dx)} ${f(y)}A${R} ${R} 0 0 1 110 94`;
};
const x4Lead = (inn, out, hi) => {
  const [R, a, L, perp] = inn, A = (a * Math.PI) / 180;
  const s = perp ? [110, 94 + R + L] : [110 - R * Math.sin(A) - L * Math.cos(A), 94 + R - R * Math.cos(A) + L * Math.sin(A)];
  return rr(60, 16, 136, 70, 4, 'oa-part') + rr(52, 8, 152, 86, 12, 'oa-path') + raw(x4LeadD(inn, false), hi === 'in' ? TK : 'oa-path') + raw(x4LeadD(out, true), hi === 'out' ? TK : 'oa-path') + top(s[0], s[1], 5);
};
const x4Ad = r => pocketP() + raw('M80 44V84M105 44V84M130 44V84', TK)
  + (r ? [80, 105].map(x => raw(`M${x} 84A${r} ${r} 0 0 1 ${x - r} ${84 + r}L${x + 25 - r} ${44 - r}A${r} ${r} 0 0 1 ${x + 25} 44`)).join('') : raw('M80 84L105 44M105 84L130 44')) + top(130, 84, 5);
const x4Ramp = ys => { const pts = [[60, ys]]; for (let y = ys, i = 0; y < 96; i++) { y = Math.min(96, y + 10); pts.push([i % 2 ? 60 : 160, y]); } return x4Pk() + rapid(`M60 10V${ys}`) + pl(pts); };
const x4Helix = a => block() + rr(60, 58, 100, 40, 0, 'oa-hole') + pl(range(96, (i, t) => [110 + a * Math.cos(TAU * 4 * t), 60 + 36 * t]));
const x4Cusp = n => { const w = 160 / n, sag = 30 - Math.sqrt(900 - (w * w) / 4); return raw('M30 114V70' + range(n, i => `A30 30 0 0 0 ${f(30 + (i + 1) * w)} 70`).join('') + 'V114Z', 'oa-part') + mill(30 + w / 2, 70 + sag, 60, 40, 0, true); };
// levels round a part, seen from the side; zy = the height that limits the path
const x4Lev = (ys, zy) => rr(24, 18, 172, 94, 0, 'oa-stock') + raw('M24 112V92H70L90 50H130L150 92H196V112Z', 'oa-part')
  + ys.map(y => { const xl = f(67 + ((92 - y) * 20) / 42); return y < 50 ? raw(`M24 ${y}H196`) : raw(`M24 ${y}H${xl}M${220 - xl} ${y}H196`); }).join('') + (zy ? raw(`M12 ${zy}H208`, 'oa-guide') : '');
const OPX4 = {
  'Vorschub je Kreis': ['Um dieses Maß wandert die Kreismitte beim Wirbelfräsen von Kreis zu Kreis entlang der Nut. Ein kleiner Wert schont den Fräser, braucht aber mehr Kreise. Leer: 10 % des Werkzeugdurchmessers.',
    'Kleiner Vorschub', () => x4Troch(40, 6), 'Großer Vorschub', () => x4Troch(40, 18)],
  'Nutbreite bei Linien': ['Breite der Nut, wenn eine einfache Linie gewählt ist – die Linie ist die Mitte der Nut. Bei einem Langloch gilt die Breite aus der Skizze.',
    'Schmale Nut', () => x4Troch(24, 12) + raw('M52 65H168', 'oa-guide'), 'Breite Nut', () => x4Troch(48, 12) + raw('M64 65H156', 'oa-guide')],
  'Rückzugsabstand': ['Vor dem Abheben fährt der Fräser am Grund der Nut um dieses Maß auf der Mittellinie zurück. So hebt er nicht dort ab, wo er am Ende der Nut an der Wand anlag, und hinterlässt dort keine Marke.',
    'Ohne Rückzugsabstand', () => block() + rr(56, 58, 108, 26, 0, 'oa-hole') + raw('M62 84H158') + rapid('M158 84V14') + mill(158, 84, 12, 26),
    'Mit Rückzugsabstand', () => block() + rr(56, 58, 108, 26, 0, 'oa-hole') + raw('M62 84H158') + raw('M158 84H122', TK) + rapid('M122 84V14') + mill(122, 84, 12, 26)],
  'Abstand in der Reihe': ['Abstand von Tauchgang zu Tauchgang innerhalb einer Reihe. Ein kleiner Abstand lässt weniger Material zwischen den Tauchgängen stehen, braucht aber mehr davon.',
    'Kleiner Abstand', () => x4Plunge(10, 22, 0), 'Großer Abstand', () => x4Plunge(24, 22, 0)],
  'Reihenabstand': ['Abstand von einer Reihe der Tauchgänge zur nächsten. Leer: 70 % des Werkzeugdurchmessers.', 'Kleiner Reihenabstand', () => x4Plunge(16, 12, 0), 'Großer Reihenabstand', () => x4Plunge(16, 28, 0)],
  'Richtung der Reihen': ['Winkel, in dem die Reihen der Tauchgänge liegen, gemessen von der X-Achse.', '0°', () => x4Plunge(16, 22, 0), '45°', () => x4Plunge(16, 22, 45)],
  'Abheben vor dem Rückzug': ['Nach dem Eintauchen fährt der Fräser um dieses Maß schräg von der Wand weg – zum vorigen Tauchgang hin –, bevor er zurückzieht. So schleift er beim Rückzug nicht an der Wand.',
    'Gerade nach oben', () => raw('M36 114V96H136V40H184V114Z', 'oa-part') + rapid('M130 96V14') + mill(130, 96, 12, 36),
    'Erst von der Wand weg', () => raw('M36 114V96H136V40H184V114Z', 'oa-part') + raw('M130 96L120 86', TK) + rapid('M120 86V14') + mill(120, 86, 12, 36)],
  'Kleinste Tauchtiefe': ['Wo weniger Material als dieses Maß über dem Modell steht, wird nicht eingetaucht. Das spart Tauchgänge, die kaum etwas abnehmen.',
    'Kleiner Wert', () => rr(36, 40, 148, 74, 0, 'oa-stock') + raw('M36 114V80H110V50H184V114Z', 'oa-part') + raw('M48 28V80M66 28V80M84 28V80M102 28V80M122 28V50M140 28V50M158 28V50M176 28V50'),
    'Großer Wert', () => rr(36, 40, 148, 74, 0, 'oa-stock') + raw('M36 114V80H110V50H184V114Z', 'oa-part') + raw('M48 28V80M66 28V80M84 28V80M102 28V80')],
  'Max. Tiefe': ['Größte Tiefe, auf die der V-Fräser geht. Wo die Fläche breiter ist, als der Fräser in dieser Tiefe schneidet, wird der Boden flach ausgeräumt.',
    'Geringe Tiefe', () => block() + raw('M66 58L80 72H140L154 58Z', 'oa-cut') + x4V(80, 72, 14), 'Große Tiefe', () => block() + raw('M66 58L110 102L154 58Z', 'oa-cut') + x4V(110, 102, 44)],
  'Auflösung': ['Abstand der Bahnen, mit denen der V-Fräser die Fläche von der Kante zur Mitte abfährt. Ein kleiner Wert gibt glattere Flanken, braucht aber länger.',
    'Grob', () => x4Rings([8, 20, 32]), 'Fein', () => x4Rings([3, 8, 13, 18, 23, 28, 33])],
  'Aufwärts-/Abwärtsfräsen': ['Beides: Die Bahn läuft durch, bergauf wie bergab. Nur aufwärts oder nur abwärts: Jede Bahn wird an ihren Hoch- und Tiefpunkten geteilt, und die Stücke werden einzeln in der gewählten Richtung gefräst.',
    'Beides', () => x4Bump() + arrow(60, 26, 160, 26), 'Nur aufwärts', () => x4Bump() + arrow(52, 70, 88, 34) + arrow(168, 70, 132, 34)],
  'Rundungen': ['Innenecken entlang der Bahn werden ausgerundet. Das Werkzeug fährt nicht mehr in die scharfe Ecke; dort bleibt Material für einen späteren Schnitt stehen.', onOff[0], () => x4Fil(0), onOff[1], () => x4Fil(22)],
  'Rundungsradius': ['Radius, mit dem die Innenecken entlang der Bahn ausgerundet werden.', 'Kleiner Radius', () => x4Fil(8), 'Großer Radius', () => x4Fil(32)],
  'Werkzeugachse': ['Wonach sich das Werkzeug neigt: zur Flächennormalen, durch einen festen Punkt, durch eine Linie, fest zur Vorschubrichtung oder mit der Flanke an die Wand.',
    'Flächennormale', () => x4Surf() + x4Tools([55, 110, 165], x4Norm), 'Durch einen Punkt', () => x4Fan(110, 124, 60, 112, 24)],
  'Größte Neigung': ['Weiter als um diesen Winkel neigt sich das Werkzeug nicht aus der Senkrechten. Der Wert richtet sich nach dem Schwenkbereich der Maschine.',
    'Kleine Neigung', () => x4Surf() + x4Tools([45, 110, 175], x => Math.max(-8, Math.min(8, x4Norm(x)))), 'Große Neigung', () => x4Surf() + x4Tools([45, 110, 175], x4Norm)],
  'Voreilwinkel': ['Neigt das Werkzeug in Vorschubrichtung: positiv nach vorn, negativ nach hinten. Ein Kugelfräser schneidet dann nicht mehr mit seiner Spitze, an der die Schnittgeschwindigkeit null ist.',
    '0°', () => block() + raw('M40 58H180') + arrow(140, 30, 184, 30) + mill(100, 58, 10, 30, 0, true), '15°', () => block() + raw('M40 58H180') + arrow(140, 30, 184, 30) + mill(100, 58, 10, 30, 15, true)],
  'Seitenwinkel': ['Neigt das Werkzeug quer zur Vorschubrichtung: positiv nach links, negativ nach rechts. In den Bildern läuft der Vorschub vom Betrachter weg.',
    '0°', () => block() + [60, 80, 100, 120, 140, 160].map(x => circ(x, 58, 2, 'oa-path')).join('') + mill(120, 58, 10, 30, 0, true),
    '15°', () => block() + [60, 80, 100, 120, 140, 160].map(x => circ(x, 58, 2, 'oa-path')).join('') + mill(120, 58, 10, 30, -15, true)],
  'Punkt X': ['Lage des Punkts in X, durch den die Werkzeugachse immer zeigt.', 'Punkt links', () => x4Fan(70, 118), 'Punkt rechts', () => x4Fan(150, 118)],
  'Punkt Y': ['Lage des Punkts in Y, durch den die Werkzeugachse immer zeigt.', 'Punkt hinten', () => x4TopFan(42), 'Punkt vorn', () => x4TopFan(90)],
  'Punkt Z': ['Höhe des Punkts, durch den die Werkzeugachse immer zeigt. Liegt er dicht unter dem Teil, fächert das Werkzeug stark auf; liegt er weit darunter, bleibt es fast senkrecht. Leer: 50 mm unter dem Teil.',
    'Dicht unter dem Teil', () => x4Fan(110, 98), 'Weit unter dem Teil', () => x4Fan(110, 126)],
  'Linie': ['Richtung der Linie, durch die die Werkzeugachse immer zeigt. Das Werkzeug neigt sich nur quer zu dieser Linie.',
    'Parallel zu X', () => plate() + raw('M12 65H208', 'oa-guide') + arrow(60, 65, 60, 28, 'oa-path') + arrow(60, 65, 60, 102, 'oa-path') + arrow(160, 65, 160, 28, 'oa-path') + arrow(160, 65, 160, 102, 'oa-path'),
    'Parallel zu Y', () => plate() + raw('M110 6V124', 'oa-guide') + arrow(110, 40, 60, 40, 'oa-path') + arrow(110, 40, 160, 40, 'oa-path') + arrow(110, 90, 60, 90, 'oa-path') + arrow(110, 90, 160, 90, 'oa-path')],
  'Linie bei Z': ['Höhe der Linie, durch die die Werkzeugachse immer zeigt. Je dichter sie unter dem Teil liegt, desto stärker neigt sich das Werkzeug. Leer: 50 mm unter dem Teil. In den Bildern ist die Linie von vorn zu sehen, als Punkt.',
    'Dicht unter dem Teil', () => x4Fan(110, 102, 40, 86), 'Weit unter dem Teil', () => x4Fan(110, 127, 40, 86)],
  'Passung': ['ISO-Toleranzklasse des Maßes, zum Beispiel H7. Gefräst wird auf die Mitte des Toleranzfelds. Großbuchstaben gelten für Bohrungen und Taschen, Kleinbuchstaben für Wellen und Zapfen.',
    'Bohrung H7', () => plate() + circ(110, 65, 32, 'oa-hole') + circ(110, 65, 24, 'oa-path') + top(134, 65, 8), 'Zapfen g6', () => circ(110, 65, 32, 'oa-part') + circ(110, 65, 40, 'oa-path') + top(150, 65, 8)],
  'Form': ['Form des Eckenfreistichs: diagonal in die Ecke hinein oder entlang einer Wand über die Ecke hinaus.',
    'Diagonal in die Ecke', () => plate() + rr(50, 32, 120, 66, 9, 'oa-cut') + [[53, 35], [167, 35], [53, 95], [167, 95]].map(([x, y]) => circ(x, y, 9, 'oa-cut')).join('') + raw('M59 41L53 35L59 41H161L167 35L161 41V89L167 95L161 89H59L53 95L59 89Z'),
    'Entlang der Wand', () => plate() + rr(50, 32, 120, 66, 9, 'oa-cut') + [[59, 32], [161, 32], [59, 98], [161, 98]].map(([x, y]) => circ(x, y, 9, 'oa-cut')).join('') + raw('M59 41V32V41H161V32V89V98V89H59V98Z')],
  'Ab Richtungsänderung': ['Ab diesem Knickwinkel der Bahn gilt eine Stelle als Ecke, an der langsamer gefahren wird. Ein kleiner Winkel bremst schon an sanften Richtungswechseln.',
    'Kleiner Winkel', () => plate() + raw('M30 100H90L150 78V30') + raw('M76 100H90L103.1 95.2M136.9 82.8L150 78V64', 'oa-guide oa-thick'),
    'Großer Winkel', () => plate() + raw('M30 100H90L150 78V30') + raw('M136.9 82.8L150 78V64', 'oa-guide oa-thick')],
  'Reduzierter Vorschub': ['Vorschub an den Ecken, in Prozent des Schnittvorschubs. Die Punkte in den Bildern zeigen das Werkzeug in gleichen Zeitabständen.', '80 %', () => x4Dots(0.8), '30 %', () => x4Dots(0.3)],
  'Strecke vor und nach der Ecke': ['Auf dieser Länge vor und nach jeder Ecke gilt der reduzierte Vorschub. Leer: der Werkzeugradius.', 'Kurze Strecke', () => x4Zone(12), 'Lange Strecke', () => x4Zone(42)],
  'Abstand gilt als': ['Ob die eingetragenen Abstände von Kopie zu Kopie gelten oder die ganze Strecke von der ersten bis zur letzten Kopie meinen.', 'Von Kopie zu Kopie', () => x4Copies([40, 98, 156]), 'Gesamtstrecke', () => x4Copies([40, 69, 98])],
  'Spiegelachse': ['Linie, an der die Bahn gespiegelt wird: parallel zu Y an einer Stelle in X, oder parallel zu X an einer Stelle in Y.',
    'Parallel zu Y', () => plate() + raw('M110 8V122', 'oa-axis') + raw('M50 40H90V90', TK) + raw('M170 40H130V90'),
    'Parallel zu X', () => plate() + raw('M14 65H206', 'oa-axis') + raw('M70 26H130V52', TK) + raw('M70 104H130V78')],
  'Schnellvorschub-Modus': ['Wie die Wege zwischen den Schnitten ausgegeben werden: als Eilgang, als Eilgang nur auf Rückzugs- und Sicherheitshöhe, oder durchweg mit dem hohen Vorschub – für Maschinen, die im Eilgang nicht auf einer geraden Linie fahren.',
    'Eilgang', () => x4Two() + rapid('M68 84V26H152V84'), 'Hoher Vorschub', () => x4Two() + raw('M68 84V26H152V84', TK)],
  'Hoher Vorschub': ['Vorschub für die Wege, die nicht im Eilgang gefahren werden – je nach Schnellvorschub-Modus und beim Rückzug, wenn der Eilgangrückzug ausgeschaltet ist. Die Punkte in den Bildern zeigen das Werkzeug in gleichen Zeitabständen.',
    'Hoher Wert', () => x4LinkDots(36), 'Niedriger Wert', () => x4LinkDots(11)],
  'Rückzugsrichtlinie': ['Wie hoch das Werkzeug zwischen zwei Schnitten abhebt: vollständig bis auf die Rückzugshöhe, minimal bis knapp über die Oberkante (Sicherheitsabstand) oder nur so weit, wie das Restmaterial auf dem Weg es verlangt.',
    'Vollständiger Rückzug', () => x4Two() + rapid('M68 84V16H152V84') + raw('M24 16H196', 'oa-faint'), 'Minimaler Rückzug', () => x4Two() + rapid('M68 84V50H152V84') + raw('M24 16H196', 'oa-faint')],
  'Werkzeug unten halten': ['Kurze Wege zwischen zwei Schnitten fährt das Werkzeug unten im Übergangsvorschub, statt bis auf die Rückzugshöhe abzuheben. Das spart Zeit; geprüft wird der Weg nicht auf Kollision.',
    onOff[0], () => x4Pk() + rapid('M70 96V26H150V96') + mill(150, 96, 10, 22), onOff[1], () => x4Pk() + raw('M70 96H150', 'oa-guide') + mill(150, 96, 10, 22)],
  'Maximaler Halteabstand': ['Nur Wege bis zu dieser Länge bleibt das Werkzeug unten; bei längeren zieht es zurück. Klein halten, denn der Weg wird nicht auf Kollision geprüft. Leer: der Werkzeugdurchmesser.',
    'Kleiner Abstand', () => plate() + raw('M34 65H80M96 65H130M176 65H190', TK) + raw('M80 65H96', 'oa-guide') + rapid('M130 65H176'),
    'Großer Abstand', () => plate() + raw('M34 65H80M96 65H130M176 65H190', TK) + raw('M80 65H96M130 65H176', 'oa-guide')],
  'Abhebhöhe': ['Um dieses Maß hebt das Werkzeug auf den kurzen Wegen ab, auf denen es unten bleibt. So schleift es nicht über den fertigen Boden.',
    'Ohne Abheben', () => x4Pk() + raw('M70 96H150', 'oa-guide') + mill(110, 96, 10, 22), 'Mit Abheben', () => x4Pk() + raw('M70 96V84H150', 'oa-guide') + mill(110, 84, 10, 22)],
  'Horizontaler Einfahrradius': ['Radius des Bogens, auf dem das Werkzeug an die Kontur heranfährt. Es trifft tangential auf die Wand und hinterlässt keine Marke.',
    'Kleiner Radius', () => x4Lead([8, 90, 0], [8, 90, 0], 'in'), 'Großer Radius', () => x4Lead([26, 90, 0], [26, 90, 0], 'in')],
  'Sweeping-Einfahrwinkel': ['Winkel, den der Einfahrbogen überstreicht. 90° ist ein Viertelkreis; ein kleinerer Winkel braucht neben der Kontur weniger Platz.',
    '90°', () => x4Lead([24, 90, 0], [24, 90, 0], 'in'), '45°', () => x4Lead([24, 45, 0], [24, 90, 0], 'in')],
  'Linearer Einfahrabstand': ['Gerades Stück vor dem Einfahrbogen. Auf ihm kann die Steuerung die Radiuskorrektur einschalten.',
    'Ohne gerades Stück', () => x4Lead([12, 90, 0], [12, 90, 0], 'in'), 'Mit geradem Stück', () => x4Lead([12, 90, 20], [12, 90, 0], 'in')],
  'Lotrecht': ['Das Werkzeug fährt gerade und senkrecht zur Kontur ein oder aus statt auf einem Bogen. Die Länge ist der Radius plus der lineare Abstand.',
    onOff[0], () => x4Lead([18, 90, 0], [18, 90, 0], 'in'), onOff[1], () => x4Lead([18, 90, 0, true], [18, 90, 0], 'in')],
  'Vertikaler Einfahrradius': ['Die Einfahrt beginnt um dieses Maß über der Schnitttiefe und senkt sich auf dem Einfahrweg gleichmäßig ab. Das Werkzeug setzt weich auf, statt an einer Stelle einzutauchen.',
    'Ohne', () => rr(126, 40, 64, 56, 0, 'oa-part') + raw('M24 96H196', 'oa-faint') + raw('M50 20V96H120') + mill(120, 96, 12, 40), 'Mit', () => rr(126, 40, 64, 56, 0, 'oa-part') + raw('M24 96H196', 'oa-faint') + raw('M50 20V70L120 96') + mill(120, 96, 12, 40)],
  'Horizontaler Ausfahrradius': ['Radius des Bogens, auf dem das Werkzeug die Kontur oder die Wand verlässt. Es löst sich tangential und hinterlässt keine Marke.',
    'Kleiner Radius', () => x4Lead([14, 90, 0], [8, 90, 0], 'out'), 'Großer Radius', () => x4Lead([14, 90, 0], [26, 90, 0], 'out')],
  'Sweeping-Ausfahrwinkel': ['Winkel, den der Ausfahrbogen überstreicht. 90° ist ein Viertelkreis; ein kleinerer Winkel braucht neben der Kontur weniger Platz.',
    '90°', () => x4Lead([14, 90, 0], [24, 90, 0], 'out'), '45°', () => x4Lead([14, 90, 0], [24, 45, 0], 'out')],
  'Linearer Ausfahrabstand': ['Gerades Stück nach dem Ausfahrbogen. Auf ihm kann die Steuerung die Radiuskorrektur ausschalten.',
    'Ohne gerades Stück', () => x4Lead([14, 90, 0], [12, 90, 0], 'out'), 'Mit geradem Stück', () => x4Lead([14, 90, 0], [12, 90, 20], 'out')],
  'Horizontaler Ein-/Ausfahrradius': ['Jeder Schnitt beginnt und endet auf einem Viertelkreis mit diesem Radius durch den schon freigeräumten Bereich, statt mit einem Knick. Wo für den Bogen kein Platz ist, bleibt es beim geraden Übergang.',
    'Ohne Radius', () => x4Ad(0), 'Mit Radius', () => x4Ad(10)],
  'Vertikaler Ein-/Ausfahrradius': ['Auf den Ein- und Ausfahrbögen hebt das Werkzeug zusätzlich ab und fährt den Weg zum nächsten Schnitt um dieses Maß über dem Boden.',
    'Am Boden', () => x4Pk() + raw('M70 96H150'), 'Über dem Boden', () => x4Pk() + raw('M70 96L86 80H134L150 96')],
  'Rampentyp': ['Wie der Fräser auf die Schnitttiefe kommt: Profil – schräg entlang der Bahn; Helix – auf einer Wendel (bei Taschen); Eintauchen – senkrecht nach unten, nur mit einem Fräser, der über die Mitte schneidet.',
    'Profil', () => x4Pk() + rapid('M60 10V54') + pl([[60, 54], [160, 68], [60, 82], [160, 96], [60, 96]]), 'Eintauchen', () => x4Pk() + rapid('M60 10V54') + raw('M60 54V96H160')],
  'Helix-Rampendurchmesser': ['Durchmesser der Wendel, auf der die Werkzeugmitte in die Tasche eintaucht. Leer: 90 % des Werkzeugdurchmessers.', 'Kleiner Durchmesser', () => x4Helix(9), 'Großer Durchmesser', () => x4Helix(32)],
  'Rampensicherheitshöhe': ['So weit über dem Material beginnt die Rampe oder das Eintauchen im Vorschub. Bis dorthin fährt das Werkzeug schnell heran.', 'Niedrig', () => x4Ramp(55), 'Hoch', () => x4Ramp(34)],
  'Spitzenhöhe': ['Höhe der Rillen, die zwischen zwei Bahnen stehen bleiben dürfen. Daraus wird der Bahnabstand berechnet; er ersetzt den eingetragenen. Gilt nur für Kugelfräser und Fräser mit Eckenradius.',
    'Große Spitzenhöhe', () => x4Cusp(4), 'Kleine Spitzenhöhe', () => x4Cusp(10)],
  'Von außen nach innen': ['Die Bahn beginnt außen und läuft zur Mitte, statt von der Mitte nach außen.', onOff[0], () => plate() + pl(spiral(110, 65, 4, 44, 4)) + arrow(124, 54, 160, 26) + top(114, 65, 5),
    onOff[1], () => plate() + pl(spiral(110, 65, 4, 44, 4)) + arrow(160, 26, 124, 54) + top(154, 65, 5)],
  'Reihenfolge der Bahnen umkehren': ['Die Bahnen werden in umgekehrter Reihenfolge gefahren: Die letzte kommt zuerst.', onOff[0], () => plate() + lines(ROWS) + arrow(206, 30, 206, 102) + top(30, 26, 6),
    onOff[1], () => plate() + lines(ROWS) + arrow(206, 102, 206, 30) + top(30, 106, 6)],
  'Kürzeste Bahn': ['Bahnstücke, die kürzer sind als dieses Maß, werden weggelassen. Das erspart das Anfahren von Resten, die kaum etwas abnehmen.',
    'Alle Bahnen', () => plate() + rr(126, 50, 44, 32, 3, 'oa-side2') + lines([26, 42, 90, 106]) + lines([58, 74], 30, 120) + lines([58, 74], 176, 190),
    'Kurze weggelassen', () => plate() + rr(126, 50, 44, 32, 3, 'oa-side2') + lines([26, 42, 90, 106]) + lines([58, 74], 30, 120)],
  'Nur Bahnen ab Z': ['Von der berechneten Bahn bleiben nur die Schnitte oberhalb dieser Höhe (im Setup gemessen). Leer: nach unten offen.', 'Unten offen', () => x4Lev(LEVELS), 'Ab Z', () => x4Lev([32, 46, 60], 67)],
  'Nur Bahnen bis Z': ['Von der berechneten Bahn bleiben nur die Schnitte unterhalb dieser Höhe (im Setup gemessen). Leer: nach oben offen.', 'Oben offen', () => x4Lev(LEVELS), 'Bis Z', () => x4Lev([74, 88], 67)],
  'Durchgänge löschen': ['Nummern der Durchgänge, die aus der Bahn entfallen, zum Beispiel „1-3, 7“. Gezählt wird von 1 an; ein Durchgang beginnt nach einem Eilgang oder mit dem Eintauchen auf eine neue Tiefe.',
    'Alle Durchgänge', () => plate() + lines(ROWS) + top(30, 26, 6), 'Ohne 2 und 3', () => plate() + lines([26, 74, 90, 106]) + top(30, 26, 6)],
};

// ---- the setup dialog and further fields of the feature dialogs ----
const y1Org = (x, y) => raw('M' + x + ' ' + y + 'H' + (x + 24) + 'M' + x + ' ' + y + 'V' + (y - 24), 'oa-guide') + circ(x, y, 4.5, 'oa-tool');
const y1Step = flip => raw(flip ? 'M30 40V114H90V68H190V40Z' : 'M30 114V40H90V86H190V114Z', 'oa-part') + arrow(150, flip ? 36 : 82, 150, flip ? 8 : 54);
const y1Under = () => raw('M30 114V40H120V58H90V86H190V114Z', 'oa-part');
const y1Vise = on => rr(64, 44, 92, 60, 0, 'oa-part') + (on ? rr(30, 58, 34, 56, 0, 'oa-side2') + rr(156, 58, 34, 56, 0, 'oa-side2') + rr(24, 104, 172, 12, 0, 'oa-holder') : '');
const y1FixR = d => rr(30, 56, 50 + d, 58, 0, 'oa-stock') + rr(30, 56, 50, 58, 0, 'oa-side2') + rr(80, 78, 116, 36, 0, 'oa-part') + mill(80 + d + 7, 78, 14, 36);
const y1FixA = d => rr(30, 76 - d, 64, d, 0, 'oa-stock') + rr(30, 76, 64, 38, 0, 'oa-side2') + rr(94, 62, 102, 52, 0, 'oa-part') + mill(62, 76 - d, 14, 26);
const y1Stock = round => (round ? circ(110, 65, 62, 'oa-stock') : rr(36, 16, 148, 98, 0, 'oa-stock')) + rr(60, 40, 100, 50, 4, 'oa-part');
const y1Sheet = (extra = '') => rr(56, 12, 108, 106, 2, 'oa-hole') + lines([50, 62, 74, 86, 98], 68, 152, 'oa-faint') + extra;
const y1Table = (x) => rr(14, 22, 192, 86, 0, 'oa-stock') + rr(32, 44, 62, 42, 2, 'oa-part') + rr(126, 44, 62, 42, 2, 'oa-part') + y1Org(x, 86);
const y1Th = (w, p) => { const n = Math.floor(84 / p), a = 110 - w / 2, b = 110 + w / 2, d = p / 2; return blockS() + pl([...range(n + 1, i => [a - (i % 2 ? d : 0), 30 + i * p]), [a, 114], [b, 114], ...range(n + 1, i => [b + ((n - i) % 2 ? d : 0), 30 + (n - i) * p])], 'oa-hole', true); };
const y1Ring = (n, total, r = 34) => plate() + circ(110, 65, 3, 'oa-tool') + range(n, i => { const a = (Math.abs(total - 360) < 1e-9 ? total / n : total / Math.max(1, n - 1)) * i * Math.PI / 180; return circ(110 + r * Math.cos(a), 65 - r * Math.sin(a), 7, i ? 'oa-hole' : 'oa-cut'); }).join('');
const y1Planes = (hi, axis) => quad3(-40, -40, 80, 80, 0, hi === 1 ? 'oa-cut' : 'oa-part') + sideQ(0, -40, 80, 0, 36, hi === 2 ? 'oa-cut' : 'oa-stock') + (axis ? pl([ip(0, -52, 0), ip(0, 52, 0)], 'oa-guide') : '');
const y1Mid = (z1, z2) => quad3(-34, -34, 68, 68, z1, 'oa-part') + quad3(-34, -34, 68, 68, (z1 + z2) / 2, 'oa-cut') + quad3(-34, -34, 68, 68, z2, 'oa-part');
const y1OnPath = (t, plane) => { const x = 30 + 160 * t, y = 100 - 180 * t * (1 - t), tx = 160, ty = -180 * (1 - 2 * t), l = Math.hypot(tx, ty), nx = -ty / l * 24, ny = tx / l * 24; return raw('M30 100Q110 10 190 100', 'oa-guide') + (plane ? pl([[x - nx, y - ny], [x + nx, y + ny]], TK) : '') + pt(x, y); };
const y1Tilt = aroundX => quad3(-34, -34, 68, 68, -14, 'oa-part') + (aroundX
  ? pl([ip(-34, -34, 18), ip(34, -34, 18), ip(34, 34, -14), ip(-34, 34, -14)], 'oa-cut', true) + pl([ip(-44, 34, -14), ip(44, 34, -14)], 'oa-guide')
  : pl([ip(-34, -34, 18), ip(34, -34, -14), ip(34, 34, -14), ip(-34, 34, 18)], 'oa-cut', true) + pl([ip(34, -44, -14), ip(34, 44, -14)], 'oa-guide'));
const y1Tooth = (root, tip, base) => pl([[30, base], [110 - root, base], [110 - tip, base - 44], [110 + tip, base - 44], [110 + root, base], [190, base], [190, 116], [30, 116]], 'oa-part', true) + raw('M22 72H198', 'oa-axis');
const y1Mesh = s => pl([[30, 18], [190, 18], [190, 98], [144, 98], [124, 50], [96, 50], [76, 98], [30, 98]], 'oa-side2', true) + pl([[76 + s, 98], [94.3 + s, 54], [125.7 - s, 54], [144 - s, 98], [144 - s, 112], [76 + s, 112]], 'oa-cut', true);
const y1Star = (r0, r1, n, cls) => pl(range(n * 4, i => { const r = i % 4 < 2 ? r1 : r0, a = TAU * (i + 0.5) / (n * 4); return [110 + r * Math.cos(a), 65 + r * Math.sin(a)]; }), cls, true);
const y1Rack = b => pl([[30, 54 + b], [30, 54], ...range(8, i => [[34 + 20 * i, 54], [38 + 20 * i, 40], [42 + 20 * i, 40], [46 + 20 * i, 54]]).flat(), [190, 54], [190, 54 + b]], 'oa-part', true);
const y1Boss = (D, d, depth, draft = 0, flip = false) => { const s = rr(30, 96, 160, 16, 0, 'oa-part') + pl([[110 - D / 2, 96], [110 - D / 2 + draft, 40], [110 + D / 2 - draft, 40], [110 + D / 2, 96]], 'oa-part', true) + (d ? rr(110 - d / 2, 40, d, depth, 0, 'oa-hole') : ''); return flip ? '<g transform="translate(0 136) scale(1 -1)">' + s + '</g>' : s; };
const y1Snap = (hk, hl) => rr(40, 110, 140, 10, 0, 'oa-part') + pl([[96, 110], [110, 110], [110, 20 + hl], [110 + hk, 20 + hl], [110, 20], [96, 20]], 'oa-cut', true);
const y1Frame = sep => pl([[40, 24], [180, 24], [180, 50], [66, 50], [66, 110], [40, 110]], 'oa-part', true) + (sep ? raw('M40 24L66 50', TK) : '');
const y1Cap = e => rr(60, 25, 100, 80, 0, 'oa-part') + rr(70, 35, 80, 60, 0, 'oa-hole') + rr(60 + e, 25 + e, 100 - 2 * e, 80 - 2 * e, 0, 'oa-cut');
const y1Cloud = r => range(26, i => circ(44 + (i * 37) % 132, 26 + (i * 53) % 78, r, 'oa-tool')).join('');
const y1Scale = (px, py, x, y) => rr(x, y, 100, 75, 0, 'oa-part') + rr(px === x ? x : px - 20, py === y + 75 ? py - 30 : py - 15, 40, 30, 0, 'oa-stock') + pt(px, py);
const y1Turn = s => '<g transform="translate(0 129.6) scale(1 -1)">' + s + '</g>';
const y1Image = (x, y, op = 1, flip = false) => rr(30, 16, 160, 98, 0, 'oa-stock') + '<g opacity="' + op + '">' + rr(x, y, 70, 50, 0, 'oa-cut')
  + pl(flip ? [[x + 58, y + 40], [x + 58, y + 10], [x + 30, y + 10], [x + 58, y + 10], [x + 58, y + 24], [x + 38, y + 24]] : [[x + 12, y + 40], [x + 12, y + 10], [x + 40, y + 10], [x + 12, y + 10], [x + 12, y + 24], [x + 32, y + 24]], TK) + '</g>';
const y1Var = (a, e) => plate() + raw('M24 16H196V' + (16 + e) + 'L24 ' + (16 + a) + 'Z', 'oa-cut');
const y1Chain = on => rr(24, 16, 172, 98, 0, 'oa-part') + raw(on ? 'M24 16H196V27L24 20Z' : 'M24 16H196V34L24 20Z', 'oa-cut') + pl(on ? [[196, 16], [196, 114], [178, 114], [185, 16]] : [[196, 16], [196, 114], [178, 114], [192, 16]], 'oa-cut', true);
const y1Rep = (yl, yr, off = 0) => pl([[40, 112], [40, yl + off], [180, yr + off], [180, 112]], 'oa-part', true) + pl([[20, yl - (yr - yl) / 7], [200, yr + (yr - yl) / 7]], 'oa-guide');
const y1Move = copy => plate() + (copy ? circ(66, 65, 12, 'oa-hole') : circ(66, 65, 12, 'oa-stock')) + circ(154, 65, 12, 'oa-hole') + rapid('M66 65H154');
const y1Edges = n => box3(-30, -30, -20, 60, 60, 44) + pl([ip(-30, 30, 24), ip(30, 30, 24)], TK) + (n > 1 ? pl([ip(30, -30, 24), ip(30, 30, 24)], TK) + pl([ip(30, 30, -20), ip(30, 30, 24)], TK) : '');
const y1Lie = () => raw('M50 40V90A12 25 0 0 0 50 40ZM50 40H170V90H50', 'oa-side') + '<ellipse class="oa-part" cx="170" cy="65" rx="12" ry="25"/>';
const FEATX1 = {
  // ---- setup ----
  'setup|Maschine': ['Die Maschine, auf der dieses Setup läuft. Ihre Verfahrwege und Drehzahlen werden gegen Rohteil und Werkzeuge geprüft, und ihr Postprozessor wird übernommen.', 'Verfahrweg zu klein',
    () => rr(70, 30, 80, 70, 0, 'oa-stock') + rr(40, 44, 140, 42, 4, 'oa-part'), 'Verfahrweg reicht', () => rr(20, 14, 180, 102, 0, 'oa-stock') + rr(40, 44, 140, 42, 4, 'oa-part')],
  'setup|Operationstyp': ['Fräsen: Das Teil steht fest, das Werkzeug dreht sich. Drehen: Das Teil dreht sich um die Z-Achse, das Werkzeug steht.', 'Fräsen', () => block() + mill(110, 58, 14, 30), 'Drehen', () => turned() + insert(122, 46)],
  'setup|Ausrichtung': ['Legt fest, welche Seite des Teils nach oben zum Werkzeug zeigt: wie im Modell, eine der sechs Seiten oder Achsen, die am Modell gewählt werden.', 'Modellausrichtung', () => y1Step(false) + mill(60, 40, 12, 24),
    'Unten (gewendet)', () => y1Step(true) + mill(60, 40, 12, 24)],
  'setup|Z-Achse umkehren': ['Kehrt die Z-Richtung um: Das Teil wird gewendet, die bisherige Unterseite zeigt nach oben zum Werkzeug.', onOff[0], () => y1Step(false), onOff[1], () => y1Step(true)],
  'setup|X-Achse umkehren': ['Dreht das Teil um 180° um die Z-Achse: X und Y zeigen am Teil in die Gegenrichtung.', onOff[0], () => plate() + circ(58, 40, 10, 'oa-hole') + arrow(34, 104, 84, 104),
    onOff[1], () => plate() + circ(162, 90, 10, 'oa-hole') + arrow(34, 104, 84, 104)],
  'setup|Ursprung': ['Wo der Werkstück-Nullpunkt liegt: auf einem Punkt der Rohteilbox oder des Modellrahmens, an gewählten Bezügen oder im Modellursprung. Auf diesen Punkt beziehen sich alle Koordinaten im NC-Programm.', 'Ecke des Rohteils',
    () => y1Stock(false) + y1Org(36, 114), 'Mitte des Modells', () => y1Stock(false) + y1Org(110, 65)],
  'setup|Bohrungsmitte (X+Y)': ['Eine Bohrung oder Ecke anklicken: Ihre Mitte wird der Nullpunkt in X und Y zugleich.', 'Ecke des Rohteils', () => plate() + circ(110, 65, 16, 'oa-hole') + y1Org(24, 114),
    'Bohrungsmitte', () => plate() + circ(110, 65, 16, 'oa-hole') + y1Org(110, 65)],
  'setup|Zugänglichkeitsanalyse': ['Färbt das Modell danach ein, was das Werkzeug in dieser Aufspannung erreicht: grün erreichbar, gelb senkrechte Wand, rot Hinterschnitt.', onOff[0], () => y1Under() + mill(150, 86, 12, 40),
    onOff[1], () => y1Under() + rr(90, 58, 30, 28, 0, 'oa-cut') + raw('M30 40H120M120 86H190', 'oa-path oa-thick') + raw('M120 40V58M90 58V86', 'oa-guide') + mill(150, 86, 12, 40)],
  'setup|Modell': ['Die Körper, die in diesem Setup bearbeitet werden. Ohne Auswahl gelten alle Körper außer den Spannmitteln.', 'Alle Körper', () => box3(-46, -16, -10, 32, 32, 30, 0, 'oa-cut') + box3(14, -16, -10, 32, 32, 30, 0, 'oa-cut'),
    'Ein Körper gewählt', () => box3(-46, -16, -10, 32, 32, 30, 0, 'oa-cut') + box3(14, -16, -10, 32, 32, 30)],
  'setup|Ohne Features': ['Features der Konstruktion, die für die Fertigung weggelassen werden – etwa Bohrungen, die erst später gebohrt werden. Die Konstruktion selbst bleibt unverändert.', 'Konstruktionsmodell',
    () => plate() + rr(70, 40, 80, 50, 4, 'oa-cut') + holes2([[44, 34], [176, 34], [44, 96], [176, 96]]), 'Fertigungsmodell', () => plate() + rr(70, 40, 80, 50, 4, 'oa-cut')],
  'setup|Spannmittel': ['Körper, die das Teil halten – Schraubstock, Spannpratzen, Unterlage. Sie werden nicht bearbeitet; kommt ihnen ein Werkzeugweg zu nahe, erscheint eine Warnung.', 'Ohne Spannmittel', () => y1Vise(false), 'Mit Spannmitteln', () => y1Vise(true)],
  'setup|Radialer Sicherheitsabstand': ['So viel Platz muss seitlich zwischen Werkzeug und Spannmittel bleiben. Kommt das Werkzeug näher, erscheint an der Operation eine Warnung.', 'Kleiner Abstand', () => y1FixR(6), 'Großer Abstand', () => y1FixR(30)],
  'setup|Axialer Sicherheitsabstand': ['So viel Platz muss in der Höhe zwischen Werkzeugspitze und Oberkante des Spannmittels bleiben. Fährt das Werkzeug tiefer darüber, erscheint an der Operation eine Warnung.', 'Kleiner Abstand', () => y1FixA(6), 'Großer Abstand', () => y1FixA(26)],
  'setup|Modus': ['Form und Größe des Rohteils: Quader, Zylinder oder Rohr – mit fester Größe oder als Zugabe rund um das Modell –, ein eigener Körper oder das Rohteil, das das vorherige Setup übrig lässt.', 'Quader', () => y1Stock(false), 'Zylinder', () => y1Stock(true)],
  'setup|Achse auswählen': ['Legt die Achse des runden Rohteils auf eine andere Achse des Setups als Z – etwa für Rundmaterial, das liegend gespannt ist.', onOff[0], () => cylG(34, 62), onOff[1], () => y1Lie()],
  'setup|Volumenkörper': ['Der Körper, der das Rohteil ist – etwa ein Guss- oder Schmiederohling – oder um den der Quader des Rohteils gelegt wird. Er wird selbst nicht bearbeitet.', 'Körper als Rohteil', () => raw('M22 122V30H100V76H198V122Z', 'oa-stock') + stepP(),
    'Quader um den Körper', () => rr(22, 30, 176, 92, 0, 'oa-stock') + stepP()],
  'setup|Rohteilmaterial': ['Werkstoff des Rohteils. Er bestimmt die Farbe des Rohteils und, über die Dichte, das angezeigte Rohteilgewicht.', 'Aluminium', () => box3(-34, -34, -12, 68, 68, 36), 'Stahl', () => box3(-34, -34, -12, 68, 68, 36, 0, 'oa-side2')],
  'setup|Programmname/-nummer': ['Name und Nummer, unter denen das NC-Programm dieses Setups ausgegeben wird (die Nummer als O-Nummer). Bleibt der Name leer, wird er aus Projekt- und Setup-Name gebildet.', 'Nummer 1',
    () => y1Sheet(ringP(76, 30, 7) + raw('M92 26L98 21V39', TK)), 'Nummer 2', () => y1Sheet(ringP(76, 30, 7) + raw('M90 27A6 6 0 0 1 102 27C102 33 90 34 90 39H102', TK))],
  'setup|Programmkommentar': ['Freier Text, der als Kommentar am Anfang des NC-Programms steht – etwa Teilenummer oder Hinweise für den Bediener.', 'Ohne Kommentar', () => y1Sheet(raw('M68 26H104', TK)),
    'Mit Kommentar', () => y1Sheet(raw('M68 26H104', TK) + raw('M68 38H146', 'oa-guide'))],
  'setup|WKS-Versatz': ['Nummer der Nullpunktverschiebung in der Steuerung, auf die sich das Programm bezieht: 1 = G54 bis 6 = G59. So bekommt jede Aufspannung auf dem Tisch ihren eigenen Nullpunkt.', '1 (G54)', () => y1Table(32), '2 (G55)', () => y1Table(126)],
  // ---- sketch palette ----
  'sketch|Linientyp': ['Schaltet die gewählte Geometrie zwischen normaler Linie und Konstruktionslinie um. Konstruktionslinien helfen beim Ausrichten und Bemaßen, bilden aber kein Profil.', 'Normal',
    () => boxR(50, 30, 120, 70) + raw('M50 100L170 30', TK), 'Konstruktion', () => boxR(50, 30, 120, 70) + raw('M50 100L170 30', 'oa-rapid')],
  // ---- features ----
  'extrude|Auswahl': ['Was ausgetragen wird: das Profil einer Skizze oder ebene Flächen des Körpers, die entlang ihrer Normalen herausgezogen werden.', 'Skizzenprofil', () => quad3(-40, -40, 80, 80, -10, 'oa-stock') + box3(-24, -24, -10, 48, 48, 34) + waist(-24, -24, 48, 48, -10),
    'Flächen am Körper', () => box3(-30, -30, -20, 60, 60, 22) + box3(-30, -30, 2, 60, 60, 22, 0, 'oa-cut')],
  'hole|Mittelpunkte': ['Welche Kreise und Punkte der Skizze eine Bohrung bekommen: alle oder nur die angehakten.', 'Alle', () => plate() + holes2([[56, 44], [164, 44], [56, 86], [164, 86]]),
    'Auswahl', () => plate() + holes2([[56, 44], [164, 86]]) + circ(164, 44, 7, 'oa-path') + circ(56, 86, 7, 'oa-path')],
  'hole|Gewinde': ['Größe des Gewindes, zum Beispiel M8. Aus ihr ergeben sich Steigung und Durchmesser des Kernlochs.', 'Kleines Gewinde', () => y1Th(10, 4), 'Großes Gewinde', () => y1Th(28, 8)],
  'hole|Muster': ['Wiederholt jede Bohrung der Skizze: als Raster in Reihen und Spalten oder als Lochkreis um eine Mitte.', 'Raster', () => gridH(4, 2, 40, 44), 'Lochkreis', () => y1Ring(6, 360)],
  'hole|Anzahl in X': ['Anzahl der Bohrungen in X-Richtung der Skizze, die erste mitgezählt.', '2', () => gridH(2, 1, 40, 44), '4', () => gridH(4, 1, 40, 44)],
  'hole|Abstand in X': ['Abstand von Bohrung zu Bohrung in X-Richtung der Skizze. Ein negativer Wert baut das Raster zur anderen Seite auf.', 'Kleiner Abstand', () => gridH(4, 1, 18, 44), 'Großer Abstand', () => gridH(4, 1, 42, 44)],
  'hole|Anzahl in Y': ['Anzahl der Bohrungen in Y-Richtung der Skizze, die erste mitgezählt.', '1', () => gridH(3, 1, 40, 24), '3', () => gridH(3, 3, 40, 24)],
  'hole|Abstand in Y': ['Abstand von Bohrung zu Bohrung in Y-Richtung der Skizze. Ein negativer Wert baut das Raster zur anderen Seite auf.', 'Kleiner Abstand', () => gridH(3, 2, 40, 18), 'Großer Abstand', () => gridH(3, 2, 40, 50)],
  'hole|Gesamtwinkel': ['Winkel, über den die Bohrungen des Lochkreises verteilt werden. Bei 360° sitzen sie gleichmäßig rundum, sonst liegt die letzte Bohrung genau auf dem Gesamtwinkel.', '360°', () => y1Ring(6, 360), '180°', () => y1Ring(6, 180)],
  'axis|Ebene 1': ['Die erste der beiden Ebenen. Die Achse liegt dort, wo sich die beiden Ebenen schneiden.', 'Ebene 1', () => y1Planes(1, false), 'Achse im Schnitt', () => y1Planes(1, true)],
  'axis|Ebene 2': ['Die zweite der beiden Ebenen. Die Achse liegt dort, wo sich die beiden Ebenen schneiden.', 'Ebene 2', () => y1Planes(2, false), 'Achse im Schnitt', () => y1Planes(2, true)],
  'axis|Zylinder': ['Die Zylinderfläche oder Bohrung, durch deren Mitte die Achse läuft.', 'Zylinder', () => cylG(36, 56), 'Achse durch die Mitte', () => cylG(36, 56) + raw('M110 12V122', 'oa-guide')],
  'point|Lage auf dem Pfad': ['Wo der Punkt auf der Kante liegt: 0 % ist ihr Anfang, 100 % ihr Ende.', '20 %', () => y1OnPath(0.2, false), '80 %', () => y1OnPath(0.8, false)],
  'plane|Lage auf dem Pfad': ['Wo die Ebene auf der Kante steht. Sie steht immer quer zur Kante; 0 % ist der Anfang, 100 % das Ende.', '20 %', () => y1OnPath(0.2, true), '80 %', () => y1OnPath(0.8, true)],
  'plane|Zylinder': ['Die Zylinderfläche, die die neue Ebene berührt.', 'Zylinder', () => circ(110, 72, 36, 'oa-part') + raw('M104 72H116M110 66V78', 'oa-axis'), 'Tangentialebene', () => circ(110, 72, 36, 'oa-part') + raw('M104 72H116M110 66V78', 'oa-axis') + raw('M40 36H180', TK)],
  'plane|Bezugsebene': ['Die Ebene, von der aus die neue Ebene gemessen wird: eine Ursprungsebene, eine andere Arbeitsebene oder die Ebene einer Skizze.', 'Waagerechte Bezugsebene', () => quad3(-34, -34, 68, 68, -14, 'oa-part') + quad3(-34, -34, 68, 68, 20, 'oa-cut'),
    'Senkrechte Bezugsebene', () => sideQ(-24, -34, 68, -24, 56, 'oa-part') + sideQ(24, -34, 68, -24, 56, 'oa-cut')],
  'plane|Drehachse': ['Die Achse, um die die neue Ebene gegen die Bezugsebene geneigt wird: eine der beiden Achsen der Bezugsebene oder eine Konstruktionsachse.', 'Um die X-Achse', () => y1Tilt(true), 'Um die Y-Achse', () => y1Tilt(false)],
  'plane|Ebene 1': ['Die erste der beiden Ebenen. Die Mittelebene liegt genau in der Mitte zwischen Ebene 1 und Ebene 2.', 'Ebene 1 nah', () => y1Mid(-8, 30), 'Ebene 1 weit', () => y1Mid(-30, 30)],
  'plane|Ebene 2': ['Die zweite der beiden Ebenen. Die Mittelebene liegt genau in der Mitte zwischen Ebene 1 und Ebene 2.', 'Ebene 2 nah', () => y1Mid(-24, 6), 'Ebene 2 weit', () => y1Mid(-24, 36)],
  'emboss|Zylinder': ['Die Zylinderfläche, um die das Profil gewickelt wird.', 'Eben', () => blockS() + rr(70, 30, 80, 10, 0, 'oa-cut'),
    'Um den Zylinder', () => raw('M62 30V100A48 20 0 0 0 158 100V30Z', 'oa-side') + '<ellipse class="oa-part" cx="110" cy="30" rx="48" ry="14"/>' + raw('M70 64A48 20 0 0 0 150 64V84A48 20 0 0 1 70 84Z', 'oa-cut')],
  'rib|Linie': ['Die offene Linie einer Skizze, aus der die Rippe entsteht.', 'Linie', () => ribS(0) + raw('M42 44L126 100', 'oa-guide'), 'Rippe daraus', () => ribS(56)],
  'gear|Profilverschiebung x': ['Verschiebt das Zahnprofil nach außen (positiv) oder nach innen (negativ), angegeben in Teilen des Moduls. Positiv wird der Zahn am Fuß kräftiger und am Kopf spitzer.', 'x = 0', () => y1Tooth(32, 13, 96),
    'x = +0,5', () => y1Tooth(38, 7, 86)],
  'gear|Flankenspiel (Zahn dünner)': ['Jeder Zahn wird am Teilkreis um dieses Maß dünner. So bleibt zwischen den Flanken zweier Räder Luft, und sie klemmen nicht.', 'Ohne Spiel', () => y1Mesh(0), 'Mit Spiel', () => y1Mesh(7)],
  'gear|Kranzdicke (0 = 2,5 × Modul)': ['Dicke des Rings außerhalb der Zähne des Hohlrads. Mit 0 wird das 2,5-fache des Moduls genommen.', 'Dünner Kranz', () => circ(110, 65, 44, 'oa-part') + y1Star(30, 37, 12, 'oa-hole'), 'Dicker Kranz', () => circ(110, 65, 60, 'oa-part') + y1Star(30, 37, 12, 'oa-hole')],
  'gear|Höhe unter dem Zahnfuß (0 = 2 × Modul)': ['Höhe des vollen Materials unter den Zähnen der Zahnstange. Mit 0 wird das Doppelte des Moduls genommen.', 'Niedrig', () => y1Rack(12), 'Hoch', () => y1Rack(52)],
  'gear|Bohrung Ø (0 = keine)': ['Durchmesser der Bohrung in der Mitte des Rads für die Welle. Mit 0 bleibt das Rad voll.', 'Ohne Bohrung', () => y1Star(40, 50, 12, 'oa-part'), 'Mit Bohrung', () => y1Star(40, 50, 12, 'oa-part') + circ(110, 65, 16, 'oa-hole')],
  'cone|Radius unten': ['Radius der Grundfläche des Kegels.', 'Kleiner Radius unten', () => coneS(60, 40, 80), 'Großer Radius unten', () => coneS(150, 40, 80)],
  'cone|Radius oben': ['Radius der oberen Fläche. 0 ergibt eine Spitze.', 'Spitze', () => coneS(130, 0, 80), 'Kegelstumpf', () => coneS(130, 76, 80)],
  'bbox|Zugabe': ['Um dieses Maß wird der Quader oder Zylinder rundum größer als der Körper – etwa für ein Rohteil oder einen Bauraum.', 'Ohne Zugabe', () => rr(60, 40, 100, 50, 0, 'oa-stock') + rr(60, 40, 100, 50, 18, 'oa-part'),
    'Mit Zugabe', () => rr(38, 18, 144, 94, 0, 'oa-stock') + rr(60, 40, 100, 50, 18, 'oa-part')],
  'boss|Außendurchmesser': ['Außendurchmesser des Doms.', 'Kleiner Durchmesser', () => y1Boss(30, 10, 56), 'Großer Durchmesser', () => y1Boss(76, 10, 56)],
  'boss|Bohrung': ['Durchmesser der Bohrung im Dom für die Schraube. Mit 0 bleibt der Dom voll.', 'Ohne Bohrung', () => y1Boss(54, 0, 56), 'Mit Bohrung', () => y1Boss(54, 22, 56)],
  'boss|Bohrungstiefe': ['Tiefe der Bohrung, von der Oberseite des Doms aus gemessen. Mit 0 geht sie über die ganze Höhe des Doms.', 'Geringe Tiefe', () => y1Boss(54, 18, 18), 'Große Tiefe', () => y1Boss(54, 18, 50)],
  'boss|Formschräge': ['Winkel, um den der Mantel des Doms geneigt ist – damit das Teil aus der Form kommt.', 'Ohne Formschräge', () => y1Boss(60, 14, 40), 'Mit Formschräge', () => y1Boss(60, 14, 40, 11)],
  'boss|Andere Richtung': ['Der Dom steht auf der anderen Seite der Skizzenebene.', onOff[0], () => y1Boss(54, 16, 40), onOff[1], () => y1Boss(54, 16, 40, 0, true)],
  'snapfit|Haken': ['So weit steht der Rasthaken seitlich über die Zunge hinaus. Mit 0 entsteht eine Zunge ohne Haken.', 'Kleiner Haken', () => y1Snap(8, 30), 'Großer Haken', () => y1Snap(26, 30)],
  'snapfit|Hakenlänge': ['Länge der Schräge des Hakens, von der Spitze der Zunge aus gemessen. Mit 0 wird das Doppelte des Hakens genommen.', 'Kurzer Haken', () => y1Snap(16, 14), 'Langer Haken', () => y1Snap(16, 54)],
  'frame|Profil': ['Das Profil aus dem Bauteilkatalog, das an den Linien der Skizze entlangläuft – zum Beispiel Rundrohr, Quadratrohr oder Winkelstahl.', 'Rundrohr', () => circ(110, 65, 44, 'oa-part') + circ(110, 65, 36, 'oa-hole'),
    'Quadratrohr', () => rr(66, 21, 88, 88, 6, 'oa-part') + rr(74, 29, 72, 72, 3, 'oa-hole')],
  'frame|Einzelne Körper': ['Die Stäbe bleiben einzelne Stücke mit ihren Gehrungsschnitten. Ausgeschaltet werden alle Stäbe zu einem Körper verschmolzen.', onOff[0], () => y1Frame(false), onOff[1], () => y1Frame(true)],
  'endcap|Einzug': ['Um dieses Maß ist die Platte ringsum kleiner als die Außenkontur des Rohrs oder Profils.', 'Ohne Einzug', () => y1Cap(0), 'Mit Einzug', () => y1Cap(6)],
  'pointcloud|Punktgröße': ['Größe, in der die Punkte am Bildschirm gezeichnet werden. Die Punkte selbst ändern sich nicht.', 'Kleine Punkte', () => y1Cloud(1.5), 'Große Punkte', () => y1Cloud(4)],
  'coil|Form': ['Form des Querschnitts, der an der Wendel entlangläuft: Kreis, Quadrat oder ein Dreieck mit der Spitze nach außen.', 'Kreis', () => circ(110, 65, 34, 'oa-cut'), 'Quadrat', () => rr(78, 33, 64, 64, 0, 'oa-cut')],
  'scale|Bezugspunkt': ['Der Punkt, der beim Skalieren an seinem Platz bleibt: ein eingegebener Punkt oder die Mitte des Körpers.', 'Punkt', () => y1Scale(50, 105, 50, 30), 'Körpermitte', () => y1Scale(110, 65, 60, 27.5)],
  'scale|Punkt X': ['Lage des Bezugspunkts in X. Von ihm aus wächst oder schrumpft der Körper.', 'Punkt links', () => y1Scale(50, 105, 50, 30) + raw('M30 105H200', 'oa-axis'), 'Punkt rechts', () => rr(50, 30, 100, 75, 0, 'oa-part') + rr(110, 75, 40, 30, 0, 'oa-stock') + pt(150, 105) + raw('M30 105H200', 'oa-axis')],
  'scale|Punkt Y': ['Lage des Bezugspunkts in Y. Von ihm aus wächst oder schrumpft der Körper.', 'Punkt vorn', () => y1Scale(50, 105, 50, 30) + raw('M50 12V122', 'oa-axis'), 'Punkt hinten', () => rr(50, 30, 100, 75, 0, 'oa-part') + rr(50, 30, 40, 30, 0, 'oa-stock') + pt(50, 30) + raw('M50 12V122', 'oa-axis')],
  'scale|Punkt Z': ['Lage des Bezugspunkts in Z. Von ihm aus wächst oder schrumpft der Körper.', 'Punkt unten', () => box3(-30, -30, -20, 60, 60, 44) + axisG(ip(0, 0, -30), ip(0, 0, 50)) + circ(...ip(0, 0, -20), 3.5, 'oa-tool'),
    'Punkt oben', () => box3(-30, -30, -20, 60, 60, 44) + axisG(ip(0, 0, 24), ip(0, 0, 50)) + circ(...ip(0, 0, 24), 3.5, 'oa-tool')],
  'thread|Vom anderen Ende': ['Das Gewinde beginnt am anderen Ende der Fläche. Das zählt, wenn es nicht über die volle Länge läuft.', onOff[0], () => threadP(6, 6.1), onOff[1], () => y1Turn(threadP(6, 6.1))],
  'import|Y-Achse oben': ['Für Modelle aus Programmen, in denen Y nach oben zeigt: Das Modell wird um 90° gekippt, damit es richtig herum steht.', onOff[0], () => box3(-14, -36, -10, 28, 72, 20), onOff[1], () => box3(-14, -10, -24, 28, 20, 72)],
  'import|Maßstab': ['Faktor, um den das importierte Modell vergrößert oder verkleinert wird. 25,4 rechnet Zoll in Millimeter um.', '1', () => box3(-15, -15, 0, 30, 30, 22), '2', () => box3(-30, -30, -10, 60, 60, 44)],
  'fillet|Radius am Ende': ['Radius am Ende der Kante. Vom Radius am Anfang läuft die Rundung gleichmäßig auf diesen Wert zu.', 'Kleiner Radius am Ende', () => y1Var(6, 22), 'Großer Radius am Ende', () => y1Var(6, 50)],
  'fillet|Anfang und Ende tauschen': ['Vertauscht die beiden Enden der Kante: Der Radius am Anfang und der Radius am Ende wechseln die Seite.', onOff[0], () => y1Var(6, 40), onOff[1], () => y1Var(40, 6)],
  'fillet|Über die Kantenkette durchlaufend': ['Aneinanderhängende Kanten zählen als eine Strecke: Der Radius läuft vom Anfang der Kette bis zu ihrem Ende, statt auf jeder Kante neu zu beginnen.', onOff[0], () => y1Chain(false), onOff[1], () => y1Chain(true)],
  'chamfer|Seiten tauschen': ['Vertauscht, auf welcher der beiden Flächen der erste Abstand gemessen wird.', onOff[0], () => cornerA(54, 22), onOff[1], () => cornerA(22, 54)],
  'shell|Offene Flächen': ['Diese Flächen werden beim Aushöhlen entfernt – dort ist der Körper danach offen.', 'Eine Fläche offen', () => raw('M40 28H52V100H168V28H180V112H40Z', 'oa-part'), 'Zwei Flächen offen', () => raw('M40 28H52V100H180V112H40Z', 'oa-part')],
  'movefaces|Kopieren (Original bleibt)': ['Das Merkmal entsteht an der neuen Stelle noch einmal und bleibt an der alten bestehen. Ausgeschaltet wird die alte Stelle geschlossen.', onOff[0], () => y1Move(false), onOff[1], () => y1Move(true)],
  'align|Ausrichten nach': ['Flächen: Die beiden gewählten Flächen werden aufeinander gelegt. Kanten: Gerade Kanten kommen deckungsgleich aufeinander, Kreiskanten Mitte auf Mitte.', 'Flächen',
    () => rr(40, 72, 140, 40, 0, 'oa-part') + rr(78, 40, 64, 32, 0, 'oa-cut') + raw('M78 72H142', 'oa-guide'), 'Kanten', () => rr(40, 22, 140, 86, 0, 'oa-part') + circ(110, 65, 22, 'oa-cut') + ringP(110, 65, 22, 'oa-guide') + raw('M102 65H118M110 57V73', 'oa-axis')],
  'replaceface|Zielebene': ['Die Ebene, bis zu der der Körper wächst oder gekürzt wird. Die gewählte Fläche liegt danach in dieser Ebene; mit einer geneigten Ebene wird sie schräg.', 'Gerade Zielebene', () => y1Rep(44, 44), 'Geneigte Zielebene', () => y1Rep(64, 30)],
  'replaceface|Versatz zur Ebene': ['Die Fläche liegt um dieses Maß neben der Zielebene statt genau in ihr.', 'Ohne Versatz', () => y1Rep(40, 40), 'Mit Versatz', () => y1Rep(40, 40, 20)],
  'fill|Tangential anschließen': ['Die neue Fläche schließt glatt, ohne Knick, an die Nachbarflächen an. Ausgeschaltet spannt sie sich nur zwischen den Kanten.', onOff[0], () => raw('M50 112V56M170 112V56', TK) + raw('M50 56H170', 'oa-guide'),
    onOff[1], () => raw('M50 112V56M170 112V56', TK) + raw('M50 56C50 4 170 4 170 56', 'oa-guide')],
  // ---- shared by several kinds of feature ----
  'any|Versatz X': ['Verschiebt das Element um dieses Maß in X-Richtung.', 'Ohne Versatz', () => y1Image(40, 40), 'Mit Versatz', () => y1Image(108, 40)],
  'any|Versatz Y': ['Verschiebt das Element um dieses Maß in Y-Richtung.', 'Ohne Versatz', () => y1Image(74, 58), 'Mit Versatz', () => y1Image(74, 22)],
  'any|Deckkraft': ['Wie deckend das Bild gezeichnet wird: 100 % deckt voll, kleinere Werte lassen durchscheinen, was dahinter liegt.', '100 %', () => rr(60, 30, 120, 80, 0, 'oa-part') + y1Image(50, 30), '30 %', () => rr(60, 30, 120, 80, 0, 'oa-part') + y1Image(50, 30, 0.3)],
  'any|Spiegeln': ['Zeigt das Bild seitenverkehrt.', onOff[0], () => y1Image(74, 40), onOff[1], () => y1Image(74, 40, 1, true)],
  'any|Flächen (alle Kanten ringsum)': ['Statt einzelner Kanten eine Fläche wählen: Alle Kanten an ihrem Rand werden bearbeitet.', 'Einzelne Kante', () => rr(40, 28, 140, 74, 0, 'oa-part') + raw('M40 28H180', TK), 'Fläche gewählt', () => rr(40, 28, 140, 74, 0, 'oa-cut') + boxR(40, 28, 140, 74)],
  'any|Kurven': ['Welche Kurven der Skizze verwendet werden: alle oder nur die angehakten.', 'Alle', () => raw('M30 50C80 10 140 90 190 50M30 96C80 56 140 136 190 96', TK), 'Auswahl', () => raw('M30 50C80 10 140 90 190 50', TK) + raw('M30 96C80 56 140 136 190 96', 'oa-faint')],
  'any|Kanten': ['Die Kanten, auf die das Feature wirkt. Zum Wählen die Kanten am Körper anklicken; ein zweiter Klick nimmt eine Kante wieder heraus.', 'Eine Kante', () => y1Edges(1), 'Mehrere Kanten', () => y1Edges(3)],
};

// ---- features: trim, stitch, sweep, draft, split, freeform, pattern, move, combine and the mesh steps ----
const y2Sweep = (d, r, sq = false) => raw(d, 'oa-guide') + `<path class="oa-part" style="fill:none;stroke-width:${2 * r}" d="${d}"/>` + raw(d, 'oa-guide') + (sq ? rr(40 - r, 100 - r, 2 * r, 2 * r, 0, 'oa-cut') : circ(40, 100, r, 'oa-cut'));
const y2Draft = up => rr(70, 30, 80, 70, 0, 'oa-stock') + raw('M24 112V100H' + (up ? 58 : 70) + 'L' + (up ? 70 : 82) + ' 30H' + (up ? 150 : 138) + 'L' + (up ? 162 : 150) + ' 100H196V112Z', 'oa-part') + raw('M50 ' + (up ? 30 : 100) + 'H170', 'oa-guide');
const y2CutZ = () => box3(-30, -30, -20, 60, 60, 20) + quad3(-44, -44, 88, 88, 0, 'oa-cut') + box3(-30, -30, 0, 60, 60, 20);
const y2CutX = x => box3(-30, -30, -20, 60, 60, 40) + sideQ(x, -42, 84, -30, 60, 'oa-cut');
const y2Tool = (keep, piece = true) => (keep ? rr(120, 20, 60, 90, 0, 'oa-side2') : '') + rr(40, 35, 110, 60, 0, 'oa-part') + (piece ? rr(120, 35, 30, 60, 0, 'oa-cut') : rr(120, 20, 60, 90, 0, 'oa-stock'));
const y2Rect = (x, y, w, hh) => raw('M20 112H204M30 122V8', 'oa-axis') + rr(x, y, w, hh, 0, 'oa-part') + pt(x, y + hh);
const y2Free = (base, smooth = true) => raw('M40 ' + base + 'V60' + (smooth ? 'C60 40 75 36 90 36S125 56 140 56S170 40 180 40' : 'L90 36L140 56L180 40') + 'V' + base + 'Z', 'oa-part') + [[40, 60], [90, 36], [140, 56], [180, 40]].map(p => pt(...p)).join('') + raw('M20 114H200', 'oa-axis');
const y2Fill = (layout, s, m = 6, turn = 0, s2 = 0) => {
  const out = [], c = Math.cos(turn), sn = Math.sin(turn);
  if (layout === 'rings') { for (let k = 1; k < 9; k++) { const n = Math.max(6, Math.round(TAU * k)); for (let i = 0; i < n; i++) out.push([s * k * Math.cos(TAU * i / n), s * k * Math.sin(TAU * i / n)]); } }
  else { const dy = layout === 'hex' ? s * 0.866 : s2 || s; for (let j = -12; j <= 12; j++) for (let i = -12; i <= 12; i++) if (i || j) out.push([(i + (layout === 'hex' && j % 2 ? 0.5 : 0)) * s, j * dy]); }
  return rr(30, 16, 160, 98, 0, 'oa-part') + out.map(([u, v]) => [110 + u * c - v * sn, 65 + u * sn + v * c]).filter(([x, y]) => x >= 30 + m && x <= 190 - m && y >= 16 + m && y <= 114 - m).map(([x, y]) => circ(x, y, 4, 'oa-hole')).join('') + circ(110, 65, 4, 'oa-cut');
};
const y2Bez = t => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [40 * a + 80 * b + 80 * c + 180 * d, 100 * a + 100 * b + 40 * c + 40 * d, Math.atan2(-360 * u * t, 120 * u * u + 300 * t * t)]; };
const y2Along = (n, t1 = 1, orient = false, flip = false) => raw('M40 100C80 100 80 40 180 40', 'oa-guide') + range(n, i => {
  const [x, y, a] = y2Bez(flip ? 1 - t1 * i / Math.max(1, n - 1) : t1 * i / Math.max(1, n - 1)), an = orient ? a : 0, c = Math.cos(an), s = Math.sin(an);
  return pl([[-11, -6], [11, -6], [11, 6], [-11, 6]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]), i ? 'oa-part' : 'oa-cut', true);
}).join('');
const y2Circ = (cx, cy) => plate() + raw('M' + (cx - 9) + ' ' + cy + 'H' + (cx + 9) + 'M' + cx + ' ' + (cy - 9) + 'V' + (cy + 9), 'oa-axis') + circ(cx + 26, cy, 7, 'oa-cut') + holes2(range(5, i => [cx + 26 * Math.cos(TAU * (i + 1) / 6), cy + 26 * Math.sin(TAU * (i + 1) / 6)]));
const y2CircS = cy => raw('M20 120H200', 'oa-axis') + range(6, i => rr(f(110 + 28 * Math.cos(TAU * i / 6) - 6), f(cy + 28 * Math.sin(TAU * i / 6) - 6), 12, 12, 0, i ? 'oa-part' : 'oa-cut')).join('') + pt(110, cy);
const y2Mv = (dx, dy) => rr(30, 78, 50, 34, 3, 'oa-stock') + rr(30 + dx, 78 - dy, 50, 34, 3, 'oa-part') + arrow(55, 95, 55 + dx, 95 - dy);
const y2MvZ = z => quad3(-34, -34, 68, 68, -20, 'oa-stock') + axisG(ip(0, 0, -20), ip(0, 0, z)) + box3(-14, -14, z, 28, 28, 20);
const y2Rot = (px, py, a = -0.5) => { const c = Math.cos(a), s = Math.sin(a); return rr(70, 50, 80, 30, 0, 'oa-stock') + pl([[70, 50], [150, 50], [150, 80], [70, 80]].map(([x, y]) => [px + (x - px) * c - (y - py) * s, py + (x - px) * s + (y - py) * c]), 'oa-part', true) + pt(px, py); };
const y2Tri = (x, y, w, hh, cls = 'oa-part') => rr(x, y, w, hh, 0, cls) + raw('M' + x + ' ' + (y + hh / 2) + 'H' + (x + w) + 'M' + (x + w / 2) + ' ' + y + 'V' + (y + hh) + 'M' + x + ' ' + (y + hh) + 'L' + (x + w) + ' ' + y + 'M' + x + ' ' + (y + hh / 2) + 'L' + (x + w / 2) + ' ' + y + 'M' + (x + w / 2) + ' ' + (y + hh) + 'L' + (x + w) + ' ' + (y + hh / 2), 'oa-faint');
const y2Side = (top, cut = 65) => rr(50, 25, 120, cut - 25, 0, top ? 'oa-part' : 'oa-stock') + rr(50, cut, 120, 105 - cut, 0, top ? 'oa-stock' : 'oa-part') + raw('M30 ' + cut + 'H190', 'oa-guide');
const y2Jag = (amp, cls = 'oa-path oa-thick') => pl(range(13, i => [38 + i * 12, 65 - 18 * Math.sin(Math.PI * i / 12) + (i % 2 ? amp : -amp) * (i && i < 12 ? 1 : 0)]), cls);
const y2Weld = gap => pl([[40, 104], [110 - gap, 30], [110 - gap, 104]], 'oa-part', true) + pl([[180, 104], [110 + gap, 30], [110 + gap, 104]], 'oa-part', true) + [30, 104].map(y => gap ? pt(110 - gap, y) + pt(110 + gap, y) : pt(110, y)).join('');
const y2Half = (s, cls) => pl([[110, 30], [110 + s * 46, 30], [110 + s * 70, 65], [110 + s * 30, 100], [110, 100]], cls, true);
const y2Bump = (d, dx = 0) => raw('M40 112V62H70L' + (80 + dx) + ' ' + (62 - d) + 'H' + (140 + dx) + 'L150 62H180V112Z', 'oa-part') + raw('M' + (80 + dx) + ' ' + (62 - d) + 'H' + (140 + dx), 'oa-path oa-thick');
const y2Patch = dy => plate() + [[24, 16, 84, 49 - dy], [196, 16, 136, 49 - dy], [24, 114, 84, 81 - dy], [196, 114, 136, 81 - dy]].map(q => raw('M' + q[0] + ' ' + q[1] + 'L' + q[2] + ' ' + q[3], 'oa-faint')).join('') + rr(84, 49 - dy, 52, 32, 0, 'oa-cut');
const y2Lay = up => raw('M20 110H200', 'oa-axis') + (up ? rr(94, 14, 32, 96, 0, 'oa-part') + raw('M94 110H126', 'oa-guide') : rr(62, 78, 96, 32, 0, 'oa-part') + raw('M62 110H158', 'oa-guide'));
const y2Turn = (w, hh, vert) => rr(110 - w / 2, 65 - hh / 2, w, hh, 0, 'oa-part') + raw(vert ? 'M110 8V122' : 'M20 65H200', 'oa-axis');
const y2Two = (a, b) => circ(88, 65, 40, a) + circ(136, 65, 34, b);
const FEATX2 = {
  'surftrim|Trimmwerkzeug': ['Womit die Fläche geteilt wird: mit einem anderen Körper oder einer anderen Fläche, mit einer Ebene oder mit den Kurven einer Skizze, die auf die Fläche projiziert werden.', 'Ebene', () => plate() + raw('M118 6V124', 'oa-guide'),
    'Skizzenkurven', () => plate() + circ(110, 65, 30, 'oa-guide')],
  'surftrim|Werkzeug': ['Der Körper oder die Fläche, die die zu trimmende Fläche schneidet. An der Schnittlinie wird die Fläche geteilt.', 'Fläche und Werkzeug', () => plate() + rr(84, 38, 64, 54, 0, 'oa-side2'),
    'Schnittlinie', () => plate() + rr(84, 38, 64, 54, 0, 'oa-guide')],
  'surftrim|Kurven': ['Die Kurven der Skizze, an denen die Fläche geteilt wird. Ohne Haken bleibt eine Kurve außer Acht.', 'Eine Kurve', () => plate() + raw('M24 50C80 30 140 70 196 50', 'oa-guide'),
    'Zwei Kurven', () => plate() + raw('M24 50C80 30 140 70 196 50M24 88C80 68 140 108 196 88', 'oa-guide')],
  'surftrim|Entfernen': ['Die Bereiche der geteilten Fläche, die wegfallen. Mit „Bereiche anklicken“ im Modell wählen; ein zweiter Klick nimmt einen Bereich wieder heraus.', 'Geteilte Fläche', () => plate() + raw('M130 16V114', 'oa-guide'),
    'Bereich entfernt', () => rr(130, 16, 66, 98, 0, 'oa-stock') + rr(24, 16, 106, 98, 0, 'oa-part') + raw('M130 16V114', 'oa-guide')],
  'stitch|Toleranz': ['Kanten, die höchstens so weit auseinanderliegen, werden zu einer gemeinsamen Kante verbunden. Größere Lücken bleiben offen.', 'Kleine Toleranz: Lücke bleibt', () => rr(30, 40, 76, 50, 0, 'oa-part') + rr(114, 40, 76, 50, 0, 'oa-part'),
    'Große Toleranz: verbunden', () => rr(30, 40, 160, 50, 0, 'oa-part') + raw('M110 40V90', 'oa-guide')],
  'sweep|Profil-Skizze': ['Die Skizze mit dem Querschnitt, der am Pfad entlanggeführt wird. Am besten steht sie senkrecht auf dem Anfang des Pfads.', 'Runder Querschnitt', () => y2Sweep('M40 100C80 100 80 40 180 40', 9),
    'Eckiger Querschnitt', () => y2Sweep('M40 100C80 100 80 40 180 40', 13, true)],
  'sweep|Pfad-Skizze': ['Die Skizze mit der Linie oder dem Linienzug, an dem das Profil entlanggeführt wird. Den Pfad selbst wählt das Feld darunter.', 'Gebogener Pfad', () => y2Sweep('M40 100C80 100 80 40 180 40', 9),
    'Gerader Pfad', () => y2Sweep('M40 100L180 40', 9)],
  'draft|Neutrale Ebene Z': ['Höhe, auf der der Querschnitt sein Maß behält. Darüber und darunter neigen sich die Flächen um den Winkel von ihr weg.', 'Neutrale Ebene unten', () => y2Draft(false), 'Neutrale Ebene oben', () => y2Draft(true)],
  'split|Zu teilender Körper': ['Der Körper, der in zwei Körper zerlegt wird. Er lässt sich auch im Modell anklicken.', 'Ein Körper', () => box3(-30, -30, -20, 60, 60, 40), 'Zwei Körper', () => box3(-30, -30, -26, 60, 60, 18) + box3(-30, -30, 6, 60, 60, 18)],
  'split|Teilen mit': ['Ebene: Der Körper wird an einer Ebene durchgeschnitten. Schneidkörper: Was im zweiten Körper liegt, wird ein eigener Körper.', 'Ebene', () => y2CutZ(), 'Schneidkörper', () => y2Tool(false, false)],
  'split|Schneidkörper': ['Der Körper, mit dem geteilt wird. Was vom zu teilenden Körper in ihm liegt, wird abgetrennt und ein eigener Körper.', 'Körper und Schneidkörper', () => y2Tool(false, false), 'Abgetrenntes Stück', () => y2Tool(false)],
  'split|Schneidkörper behalten': ['Der Schneidkörper bleibt nach dem Teilen im Modell. Ausgeschaltet verschwindet er.', onOff[0], () => y2Tool(false), onOff[1], () => y2Tool(true)],
  'split|Trennebene': ['Die Ursprungsebene, an der der Körper geteilt wird. Der Versatz verschiebt sie.', 'XY (waagerecht)', () => y2CutZ(), 'YZ (senkrecht)', () => y2CutX(0)],
  'freeform|Ecke X': ['Lage der Ecke der Fläche in X, an der die erste Spalte der Kontrollhöhen liegt.', 'Kleiner Wert', () => y2Rect(44, 52, 80, 46), 'Großer Wert', () => y2Rect(104, 52, 80, 46)],
  'freeform|Ecke Y': ['Lage der Ecke der Fläche in Y, an der die erste Zeile der Kontrollhöhen liegt.', 'Kleiner Wert', () => y2Rect(64, 58, 80, 46), 'Großer Wert', () => y2Rect(64, 18, 80, 46)],
  'freeform|Länge X': ['Ausdehnung der Fläche in X. Die Spalten der Kontrollhöhen verteilen sich gleichmäßig darüber.', 'Kurz', () => y2Rect(44, 40, 60, 60), 'Lang', () => y2Rect(44, 40, 150, 60)],
  'freeform|Breite Y': ['Ausdehnung der Fläche in Y. Die Zeilen der Kontrollhöhen verteilen sich gleichmäßig darüber.', 'Schmal', () => y2Rect(54, 66, 110, 34), 'Breit', () => y2Rect(54, 16, 110, 84)],
  'freeform|Grundfläche Z': ['Höhe der ebenen Unterseite des Körpers. Die geformte Oberfläche liegt darüber.', 'Hohe Grundfläche', () => y2Free(84), 'Tiefe Grundfläche', () => y2Free(110)],
  'freeform|Glatt (Spline)': ['Die Oberfläche läuft weich durch die Kontrollpunkte. Ausgeschaltet verbinden ebene Stücke die Punkte.', onOff[0], () => y2Free(104, false), onOff[1], () => y2Free(104)],
  'pattern|Umriss-Skizze': ['Die Skizze, deren geschlossene Umrisse mit Kopien gefüllt werden. Ein Umriss im Umriss bleibt frei.', 'Umriss und Original', () => rr(30, 16, 160, 98, 0, 'oa-part') + rr(30, 16, 160, 98, 0, 'oa-guide') + circ(110, 65, 4, 'oa-cut'),
    'Gefüllt', () => y2Fill('hex', 20) + rr(30, 16, 160, 98, 0, 'oa-guide')],
  'pattern|Verteilung': ['Versetzt: Jede zweite Reihe rückt um den halben Abstand, alle Nachbarn sind gleich weit entfernt. Raster: Reihen und Spalten. Ringe: Kreise um das Original.', 'Versetzt (Waben)', () => y2Fill('hex', 20),
    'Ringe um das Original', () => y2Fill('rings', 20)],
  'pattern|Abstand quer (0 = gleich)': ['Abstand von Reihe zu Reihe im Raster. Mit 0 gilt derselbe Abstand wie in der Reihe.', 'Gleich', () => y2Fill('grid', 20), 'Größer als in der Reihe', () => y2Fill('grid', 20, 6, 0, 34)],
  'pattern|Rand zum Umriss': ['So weit bleibt die Mitte jeder Kopie mindestens vom Umriss weg.', 'Kleiner Rand', () => y2Fill('grid', 18, 5), 'Großer Rand', () => y2Fill('grid', 18, 26)],
  'pattern|Drehung der Reihen': ['Dreht die Reihen der Anordnung um das Original. Die Kopien selbst werden nicht gedreht.', '0°', () => y2Fill('grid', 22), '30°', () => y2Fill('grid', 22, 6, Math.PI / 6)],
  'pattern|Pfad-Skizze': ['Die Skizze mit der Linie, an der die Kopien aufgereiht werden. Den Pfad selbst wählt das Feld darunter.', 'Pfad und Original', () => y2Along(1), 'Kopien am Pfad', () => y2Along(5)],
  'pattern|Abstandsart': ['Ausdehnung: Die Kopien teilen sich die angegebene Strecke gleichmäßig. Abstand: Von Kopie zu Kopie liegt genau das angegebene Maß.', 'Ausdehnung', () => y2Along(4), 'Abstand', () => y2Along(4, 0.5)],
  'pattern|Ausrichtung': ['Identisch: Die Kopien werden nur verschoben. Am Pfad ausrichten: Jede Kopie dreht sich mit der Richtung des Pfads mit.', 'Identisch', () => y2Along(5), 'Am Pfad ausgerichtet', () => y2Along(5, 1, true)],
  'pattern|Richtung umkehren': ['Die Kopien laufen vom anderen Ende des Pfads aus.', onOff[0], () => y2Along(3, 0.5) + arrow(60, 116, 100, 104), onOff[1], () => y2Along(3, 0.5, false, true) + arrow(190, 56, 150, 58)],
  'pattern|Zentrum X': ['Lage der Drehachse in X, um die die Kopien verteilt werden.', 'Kleiner Wert', () => y2Circ(74, 65), 'Großer Wert', () => y2Circ(142, 65)],
  'pattern|Zentrum Y': ['Lage der Drehachse in Y, um die die Kopien verteilt werden.', 'Kleiner Wert', () => y2Circ(110, 74), 'Großer Wert', () => y2Circ(110, 54)],
  'pattern|Zentrum Z': ['Höhe der Drehachse in Z. Sie zählt, wenn die Achse in X oder Y liegt.', 'Kleiner Wert', () => y2CircS(78), 'Großer Wert', () => y2CircS(48)],
  'pattern|Richtung 1': ['Richtung, in der die erste Reihe der Kopien läuft: eine Hauptachse oder eine Konstruktionsachse.', 'X', () => plate() + circ(50, 65, 7, 'oa-cut') + holes2(range(3, i => [90 + i * 40, 65])) + arrow(50, 90, 170, 90),
    'Y', () => plate() + circ(110, 98, 7, 'oa-cut') + holes2(range(3, i => [110, 76 - i * 22])) + arrow(134, 98, 134, 32)],
  'pattern|Richtung 2': ['Richtung, in der die Reihen nebeneinandergesetzt werden: eine Hauptachse oder eine Konstruktionsachse.', 'Y', () => plate() + circ(50, 92, 7, 'oa-cut') + holes2(range(7, i => [50 + ((i + 1) % 4) * 36, 92 - Math.floor((i + 1) / 4) * 46])) + arrow(184, 92, 184, 46),
    'Schräge Achse', () => plate() + circ(42, 92, 7, 'oa-cut') + holes2(range(7, i => [42 + ((i + 1) % 4) * 36 + Math.floor((i + 1) / 4) * 26, 92 - Math.floor((i + 1) / 4) * 46])) + arrow(170, 92, 196, 46)],
  'move|ΔX': ['Weg, um den der Körper in X verschoben wird.', 'Kleiner Weg', () => y2Mv(36, 0), 'Großer Weg', () => y2Mv(110, 0)],
  'move|ΔY': ['Weg, um den der Körper in Y verschoben wird.', 'Kleiner Weg', () => y2Mv(0, 20) , 'Großer Weg', () => y2Mv(0, 62)],
  'move|ΔZ': ['Weg, um den der Körper in Z verschoben wird – positiv nach oben.', 'Kleiner Weg', () => y2MvZ(-10), 'Großer Weg', () => y2MvZ(22)],
  'move|Drehpunkt X': ['Lage des Punkts in X, um den die Drehung um Z ausgeführt wird.', 'Drehpunkt links', () => y2Rot(70, 65), 'Drehpunkt rechts', () => y2Rot(150, 65)],
  'move|Drehpunkt Y': ['Lage des Punkts in Y, um den die Drehung um Z ausgeführt wird.', 'Drehpunkt unten', () => y2Rot(110, 96), 'Drehpunkt oben', () => y2Rot(110, 34)],
  'combine|Zielkörper': ['Der Körper, der verändert wird: An ihn wird angefügt, von ihm wird abgezogen.', 'Zielkörper', () => y2Two('oa-cut', 'oa-part'), 'Nach dem Ausschneiden', () => y2Two('oa-cut', 'oa-hole')],
  'combine|Werkzeugkörper': ['Der Körper, der angefügt oder abgezogen wird. Er verschwindet danach, wenn „Werkzeug behalten“ ausgeschaltet ist.', 'Werkzeugkörper', () => y2Two('oa-part', 'oa-cut'), 'Nach dem Ausschneiden', () => y2Two('oa-part', 'oa-hole')],
  'meshimport|Datei': ['Name der Netzdatei, aus der dieser Schritt das Dreiecksnetz liest.', 'Datei', () => raw('M80 18H124L146 40V112H80Z', 'oa-part') + raw('M124 18V40H146', 'oa-faint') + lines([58, 72, 86], 92, 134, 'oa-faint'), 'Netz im Modell', () => y2Tri(50, 25, 120, 80)],
  'meshimport|Einheit der Datei': ['Netzdateien nennen ihre Einheit oft nicht. Hier steht, wofür die Zahlen der Datei stehen; das Netz wird auf Millimeter umgerechnet.', 'Millimeter', () => quad3(-40, -40, 80, 80, -10, 'oa-stock') + box3(-6, -6, -10, 12, 12, 9),
    'Zoll', () => quad3(-40, -40, 80, 80, -10, 'oa-stock') + box3(-32, -32, -10, 64, 64, 48)],
  'meshimport|Y-oben → Z-oben': ['Für Dateien aus Programmen, in denen Y nach oben zeigt: Das Netz wird aufgerichtet, sodass seine Oberseite in Z nach oben liegt.', onOff[0], () => quad3(-40, -40, 80, 80, -10, 'oa-stock') + box3(-12, -36, -10, 24, 72, 20),
    onOff[1], () => quad3(-40, -40, 80, 80, -10, 'oa-stock') + box3(-12, -10, -10, 24, 20, 72)],
  'meshimport|In XY zentrieren': ['Schiebt das Netz so, dass seine Mitte in X und Y auf dem Ursprung liegt.', onOff[0], () => raw('M20 65H200M110 8V122', 'oa-axis') + y2Tri(124, 20, 60, 40), onOff[1], () => raw('M20 65H200M110 8V122', 'oa-axis') + y2Tri(80, 45, 60, 40)],
  'meshimport|Auf Boden (Z = 0)': ['Hebt oder senkt das Netz, bis sein tiefster Punkt auf Z = 0 liegt.', onOff[0], () => raw('M20 100H200', 'oa-axis') + y2Tri(70, 28, 80, 50), onOff[1], () => raw('M20 100H200', 'oa-axis') + y2Tri(70, 50, 80, 50)],
  'meshop|Netzkörper': ['Der Netzkörper, den dieser Schritt bearbeitet.', 'Erster Netzkörper', () => y2Tri(26, 35, 76, 60, 'oa-cut') + y2Tri(118, 35, 76, 60), 'Zweiter Netzkörper', () => y2Tri(26, 35, 76, 60) + y2Tri(118, 35, 76, 60, 'oa-cut')],
  'meshop|Um X': ['Dreht das Netz um eine Achse in X-Richtung durch seine Mitte.', '0°', () => y2Turn(110, 70, false), '60°', () => y2Turn(110, 35, false) + raw('M196 50A16 16 0 0 1 196 80', 'oa-guide')],
  'meshop|Um Y': ['Dreht das Netz um eine Achse in Y-Richtung durch seine Mitte.', '0°', () => y2Turn(110, 70, true), '60°', () => y2Turn(55, 70, true) + raw('M95 16A16 16 0 0 1 125 16', 'oa-guide')],
  'meshop|Um Z': ['Dreht das Netz um die senkrechte Achse durch seine Mitte.', '0°', () => rotR(0) + pt(110, 65), '30°', () => rotR(Math.PI / 6) + pt(110, 65)],
  'meshop|Ebene senkrecht zu': ['Die Achse, auf der die Schnitt- oder Spiegelebene senkrecht steht. Z ergibt eine waagerechte Ebene.', 'X', () => y2CutX(0), 'Z', () => y2CutZ()],
  'meshop|Lage': ['Stelle auf der Achse, an der die Schnitt- oder Spiegelebene liegt.', 'Kleiner Wert', () => y2CutX(-16), 'Großer Wert', () => y2CutX(18)],
  'meshop|Behalten': ['Beim Ebenenschnitt: welche Seite der Ebene stehen bleibt – oder beide als zwei Netzkörper. Beim Reduzieren: der Anteil der Dreiecke, der übrig bleibt.', 'Unterhalb', () => y2Side(false), 'Oberhalb', () => y2Side(true)],
  'meshop|Schnitt schließen (Deckel)': ['Die Schnittfläche wird mit Dreiecken geschlossen, das Netz bleibt dicht. Ausgeschaltet bleibt es am Schnitt offen.', onOff[0], () => raw('M50 40V100H170V40', 'oa-path oa-thick'),
    onOff[1], () => rr(50, 40, 120, 60, 0, 'oa-part') + raw('M50 40H170', 'oa-guide')],
  'meshop|Durchgänge': ['Wie oft der Schritt hintereinander ausgeführt wird. Beim Glätten wird das Netz mit jedem Durchgang glatter; beim Verfeinern wird jede zu lange Kante je Durchgang einmal geteilt.', 'Ein Durchgang', () => y2Jag(11),
    'Viele Durchgänge', () => y2Jag(2)],
  'meshop|Stärke': ['Wie weit jeder Durchgang die Punkte zur glatten Form hin verschiebt. Kleine Werte glätten behutsam, große kräftig.', 'Geringe Stärke', () => y2Jag(14, 'oa-faint') + y2Jag(10), 'Große Stärke', () => y2Jag(14, 'oa-faint') + y2Jag(4)],
  'meshop|Verschweißtoleranz': ['Punkte, die höchstens so weit auseinanderliegen, werden zu einem Punkt verbunden. So schließen sich feine Spalte zwischen den Dreiecken.', 'Kleine Toleranz: Spalt bleibt', () => y2Weld(5),
    'Große Toleranz: verbunden', () => y2Weld(0)],
  'meshop|Ausrichtung korrigieren': ['Dreiecke, die falsch herum liegen, werden umgedreht, bis alle mit ihrer Außenseite nach außen zeigen.', onOff[0], () => y2Tri(50, 25, 120, 80) + pl([[50, 25], [110, 25], [50, 65]], 'oa-hole', true),
    onOff[1], () => y2Tri(50, 25, 120, 80)],
  'meshop|Original behalten': ['Original und Spiegelbild werden zusammen ein Netz; Punkte auf der Spiegelebene werden verbunden. Ausgeschaltet bleibt nur das Spiegelbild.', onOff[0], () => y2Half(-1, 'oa-stock') + y2Half(1, 'oa-part') + raw('M110 8V122', 'oa-axis'),
    onOff[1], () => y2Half(-1, 'oa-part') + y2Half(1, 'oa-part') + raw('M110 8V122', 'oa-axis')],
  'meshop|Größte Kantenlänge': ['Kanten, die länger sind, werden in der Mitte geteilt; die Form bleibt gleich. Mit 0 wird jede Kante geteilt.', 'Große Kantenlänge', () => gridM(3), 'Kleine Kantenlänge', () => gridM(7)],
  'meshop|Mit Netzkörper': ['Der zweite Netzkörper, der mit dem ersten zusammengefasst oder verrechnet wird.', 'Zweiter Netzkörper', () => y2Two('oa-part', 'oa-cut'), 'Ergebnis', () => y2Two('oa-part', 'oa-part') + circ(88, 65, 39, 'oa-fill') + circ(136, 65, 33, 'oa-fill')],
  'meshop|Zweites Netz behalten': ['Der zweite Netzkörper bleibt nach dem Verrechnen als eigener Netzkörper erhalten.', onOff[0], () => rr(40, 30, 110, 70, 0, 'oa-part') + circ(150, 65, 26, 'oa-hole'), onOff[1], () => rr(40, 30, 110, 70, 0, 'oa-part') + circ(150, 65, 26, 'oa-hole') + circ(150, 65, 25, 'oa-cut')],
  'meshop|Entlang der Flächennormale': ['Die gewählten Flächen wandern um dieses Maß senkrecht zu sich selbst nach außen, mit negativem Wert nach innen. Die Dreiecke ringsum gehen mit.', 'Kleines Maß', () => y2Bump(8), 'Großes Maß', () => y2Bump(30)],
  'meshop|ΔX': ['Zusätzlicher Weg der gewählten Flächen in X.', 'Ohne ΔX', () => y2Bump(18), 'Mit ΔX', () => y2Bump(18, 22) + arrow(96, 30, 132, 30)],
  'meshop|ΔY': ['Zusätzlicher Weg der gewählten Flächen in Y.', 'Ohne ΔY', () => y2Patch(0), 'Mit ΔY', () => y2Patch(20) + arrow(160, 80, 160, 46)],
  'meshop|ΔZ': ['Zusätzlicher Weg der gewählten Flächen in Z – positiv nach oben.', 'Ohne ΔZ', () => y2Bump(0), 'Mit ΔZ', () => y2Bump(22) + arrow(110, 34, 110, 12)],
  'meshop|Auflage': ['Welche ebene Seite auf der Druckplatte liegt: 1 ist die größte Auflagefläche, 2 die zweitgrößte und so weiter.', '1 – größte Seite', () => y2Lay(false), '2 – zweitgrößte Seite', () => y2Lay(true)],
};

const fbList = own => [0, 1, 2].map(i => rr(60, 28 + i * 26, 100, 20, 3, i === 1 ? 'oa-cut' : 'oa-part') + raw(`M72 ${38 + i * 26}H${i === 1 ? (own ? 148 : 112) : 120}`, i === 1 ? 'oa-path' + (own ? ' oa-thick' : '') : 'oa-faint')).join('');
const fbPlane = (up, off) => raw('M60 100L110 118L170 100L120 84Z', 'oa-part') + (up ? raw('M80 40V96L150 108V52Z', 'oa-cut') + raw('M95 60L135 67V92L95 85Z', 'oa-guide') : raw(off ? 'M60 62L110 80L170 62L120 46Z' : 'M60 100L110 118L170 100L120 84Z', 'oa-cut') + raw(off ? 'M92 62L112 69L138 61L118 54Z' : 'M92 100L112 107L138 99L118 92Z', 'oa-guide') + (off ? raw('M110 82V116', 'oa-faint') : ''));
const fbCurve = up => raw(`M40 100L90 ${up ? 40 : 80}L140 70L185 45`, 'oa-path oa-thick') + [[40, 100], [140, 70], [185, 45]].map(p => circ(p[0], p[1], 3, 'oa-hole')).join('') + circ(90, up ? 40 : 80, 4.5, 'oa-tool');
const fbExt = d => rr(40, 40, 90, 55, 0, 'oa-part') + rr(130, 40, d, 55, 0, 'oa-cut') + raw('M130 36V99', 'oa-guide');
const fbArc = on => on ? raw('M50 100A60 60 0 0 1 170 100', 'oa-path oa-thick') : raw('M50 100L58 70L80 48L110 40L140 48L162 70L170 100', 'oa-path oa-thick') + [[50, 100], [58, 70], [80, 48], [110, 40], [140, 48], [162, 70], [170, 100]].map(p => circ(p[0], p[1], 2.5, 'oa-hole')).join('');
const fbSup = on => rr(50, 70, 120, 34, 2, 'oa-part') + (on ? rr(90, 46, 40, 24, 2, 'oa-stock') : rr(90, 46, 40, 24, 2, 'oa-part'));
// ---- name and suppression of a feature ----
const FEATBASE = {
  'any|Name': ['Name des Features, wie er im Browser und in der Zeitleiste steht. Ein eigener Name hilft, den Schritt später wiederzufinden.', 'Vorgegebener Name', () => fbList(0), 'Eigener Name', () => fbList(1)],
  'sketch|Name': ['Name der Skizze, wie er im Browser und in der Zeitleiste steht.', 'Vorgegebener Name', () => fbList(0), 'Eigener Name', () => fbList(1)],
  'sketch|Ebene': ['Ebene, auf der die Skizze liegt: eine der drei Grundebenen oder eine Fläche des Modells.', 'Liegend (XY)', () => fbPlane(0, 0), 'Stehend (XZ)', () => fbPlane(1, 0)],
  'sketch|Versatz': ['Verschiebt die Skizzenebene parallel zu sich selbst, zum Beispiel um über einer Fläche zu zeichnen.', 'Ohne Versatz', () => fbPlane(0, 0), 'Mit Versatz', () => fbPlane(0, 1)],
  'curve3d|Punkt': ['Ein Punkt der Kurve mit seinen Koordinaten X, Y und Z. Die Kurve läuft in der Reihenfolge der Punkte von einem zum nächsten.', 'Punkt tief', () => fbCurve(0), 'Punkt angehoben', () => fbCurve(1)],
  'surfextend|Abstand': ['Um wie viel die Fläche an den gewählten Kanten verlängert wird.', 'Kurz', () => fbExt(14), 'Lang', () => fbExt(44)],
  'ruled|Abstand': ['Breite der Regelfläche, von der gewählten Kante aus gemessen.', 'Schmal', () => fbExt(14), 'Breit', () => fbExt(44)],
  'ui|Kreisbögen ausgeben': ['Ob dieser Postprozessor Bögen als Kreisbefehle schreibt. Ausgeschaltet werden alle Bögen in kurze Geraden zerlegt – für Steuerungen, die keine Kreisbefehle verstehen.', onOff[0], () => fbArc(0), onOff[1], () => fbArc(1)],
  'any|Unterdrückt': ['Schaltet das Feature vorübergehend aus, ohne es zu löschen. Das Modell wird ohne diesen Schritt neu berechnet; alle Einstellungen bleiben erhalten.', onOff[0], () => fbSup(0), onOff[1], () => fbSup(1)],
};

// ---- Maschine, Darstellung, Export, Nachzeichnen, Normteile, Schneidprogramm (Rest 1) ----
const z1Pc = () => rr(18, 42, 52, 36, 3, 'oa-part') + rr(34, 82, 20, 5, 0, 'oa-holder');
const z1Mach = () => rr(150, 30, 54, 70, 3, 'oa-side2') + rr(160, 40, 34, 22, 2, 'oa-hole');
const z1Wire = (cls = 'oa-path', extra = '') => z1Pc() + z1Mach() + raw('M70 60H150', cls) + extra;
const z1Conv = () => z1Pc() + z1Mach() + raw('M70 60H98') + raw('M122 60H150', 'oa-guide') + rr(98, 50, 24, 20, 2, 'oa-tool');
const z1Ports = y => z1Pc() + z1Mach() + [44, 60, 76].map(q => rr(144, q - 4, 6, 8, 0, q === y ? 'oa-cut' : 'oa-hole')).join('') + raw('M70 60H110V' + y + 'H144');
const z1Folder = (x, y, cls = 'oa-part') => raw('M' + x + ' ' + y + 'h16l5 6h27v32h-48Z', cls);
const z1Doc = (x, y, cls = 'oa-part', n = 3) => rr(x, y, 34, 44, 2, cls) + lines(range(n, i => y + 10 + i * 9), x + 6, x + 28, 'oa-faint');
const z1Bits = p => rr(20, 30, 180, 70, 4, 'oa-stock') + pl(range(Math.floor(160 / p) + 1, i => [[30 + i * p, i % 2 ? 50 : 80], [30 + (i + 1) * p, i % 2 ? 50 : 80]]).flat().filter(q => q[0] <= 190));
const z1Tile = (s, ox = 0, oy = 0) => rr(40, 20, 140, 90, 0, 'oa-part') + rr(40 + ox, 20 + oy, s, s, 0, 'oa-cut')
  + range(Math.ceil(140 / s) + 1, i => 40 + ox % s + i * s).filter(x => x > 40 && x < 180).map(x => raw('M' + x + ' 20V110', 'oa-faint')).join('')
  + range(Math.ceil(90 / s) + 1, i => 20 + oy % s + i * s).filter(y => y > 20 && y < 110).map(y => raw('M40 ' + y + 'H180', 'oa-faint')).join('');
const z1Sun = (x, y, r, len) => range(8, i => { const a = (TAU * i) / 8, c = Math.cos(a), s = Math.sin(a); return raw('M' + f(x + (r + 3) * c) + ' ' + f(y + (r + 3) * s) + 'L' + f(x + (r + 3 + len) * c) + ' ' + f(y + (r + 3 + len) * s), 'oa-guide'); }).join('') + circ(x, y, r, 'oa-tool');
const z1Ground = () => quad3(-62, -62, 124, 124, 0, 'oa-stock');
const z1Box = (cls = 'oa-part') => box3(-20, -20, 0, 40, 40, 38, 0, cls);
const z1Shade = (dx, dy) => pl([ip(-20, 20, 0), ip(20, 20, 0), ip(20, -20, 0), ip(20 + dx, -20 + dy, 0), ip(20 + dx, 20 + dy, 0), ip(-20 + dx, 20 + dy, 0)], 'oa-side2', true);
const z1Mirror = () => pl([ip(-20, 20, 0), ip(20, 20, 0), ip(20, 20, -30), ip(-20, 20, -30)], 'oa-faint', true) + pl([ip(20, -20, 0), ip(20, 20, 0), ip(20, 20, -30), ip(20, -20, -30)], 'oa-faint', true);
const z1Sil = (x0, y0, d, hh) => pl([ip(x0, y0 + d, 0), ip(x0 + d, y0 + d, 0), ip(x0 + d, y0, 0), ip(x0 + d, y0, hh), ip(x0, y0, hh), ip(x0, y0 + d, hh)], 'oa-faint', true);
const z1Edges = hidden => { const P = (x, y, z) => ip(x, y, z).map(f).join(' '), L = (a, b, cls) => raw('M' + P(...a) + 'L' + P(...b), cls), a = -26, b = 26, hgt = 44;
  return [[[a, b, 0], [b, b, 0]], [[b, b, 0], [b, a, 0]], [[a, b, hgt], [b, b, hgt]], [[b, b, hgt], [b, a, hgt]], [[b, a, hgt], [a, a, hgt]], [[a, a, hgt], [a, b, hgt]], [[a, b, 0], [a, b, hgt]], [[b, b, 0], [b, b, hgt]], [[b, a, 0], [b, a, hgt]]].map(q => L(q[0], q[1], 'oa-path')).join('')
    + (hidden ? [[[a, a, 0], [a, b, 0]], [[a, a, 0], [b, a, 0]], [[a, a, 0], [a, a, hgt]]].map(q => L(q[0], q[1], 'oa-rapid')).join('') : ''); };
const z1A = x => raw('M' + x + ' 92L' + (x + 15) + ' 38L' + (x + 30) + ' 92M' + (x + 6) + ' 72H' + (x + 24), 'oa-path oa-thick');
const z1H = x => raw('M' + x + ' 38V92M' + (x + 26) + ' 38V92M' + x + ' 65H' + (x + 26), 'oa-path oa-thick');
const z1I = x => raw('M' + x + ' 38V92', 'oa-path oa-thick');
const z1M = (x, w) => raw('M' + x + ' 92V38L' + (x + w / 2) + ' 70L' + (x + w) + ' 38V92', 'oa-path oa-thick');
const z1Face = () => rr(40, 25, 140, 80, 0, 'oa-part') + [68, 96, 124, 152].map(x => raw('M' + x + ' 25V105', 'oa-faint')).join('') + [45, 65, 85].map(y => raw('M40 ' + y + 'H180', 'oa-faint')).join('');
const z1Grid = (nx, ny) => rr(40, 25, 140, 80, 0, 'oa-part') + range(nx, (i, t) => range(ny, (j, u) => circ(40 + 140 * t, 25 + 80 * u, 2.5, 'oa-tool')).join('')).join('');
const z1Base = d => raw('M40 ' + (86 + d) + 'V60C70 30 90 80 120 62S160 40 180 56V' + (86 + d) + 'Z', 'oa-part') + raw('M30 86H190', 'oa-axis') + dimV(196, 86, 86 + d);
const z1Dots = n => range(n, i => circ(44 + (i * 37) % 132, 26 + (i * 53) % 78, 2, 'oa-tool')).join('');
const z1Blob = 'M60 84C50 50 80 30 110 36S170 44 160 80S70 110 60 84Z';
const z1Stair = () => pl(range(9, i => [[46 + i * 14, 100 - i * 9], [60 + i * 14, 100 - i * 9]]).flat());
const z1Poly = n => raw('M30 104C70 104 80 28 110 28S150 104 190 104', 'oa-guide') + pl(range(n, (i, t) => { const x = 30 + 160 * t, u = Math.abs(t - 0.5) * 2; return [x, 28 + 76 * u * u * (3 - 2 * u)]; }));
const z1Bolt = (o = {}) => { const hw = o.washer ? 3 : 0, nw = o.nutWasher ? 3 : 0, end = o.end ?? (o.nut ? 114 : 98);
  return rr(40, 50, 140, 24, 0, 'oa-part') + rr(40, 74, 140, 24, 0, 'oa-side') + (o.sink ? rr(94, 50, 32, 10, 0, 'oa-hole') : '') + rr(104, 50, 12, end - 50, 0, 'oa-tool')
    + (o.tap ? lines([78, 82, 86, 90], 100, 120, 'oa-faint') : '') + (o.washer ? rr(90, 47, 40, 3, 0, 'oa-holder') : '') + rr(96, o.sink ? 50 : 40 - hw, 28, 10, o.round ? 5 : 0, 'oa-tool')
    + (o.nutWasher ? rr(90, 98, 40, 3, 0, 'oa-holder') : '') + (o.nut ? rr(96, 98 + nw, 28, 10, 0, 'oa-holder') : ''); };
const z1Row = (n, dz = 0) => raw('M20 110H200', 'oa-axis') + range(n + 1, i => rr(30 + i * 42, 82 - i * dz, 30, 28, 0, i ? 'oa-part' : 'oa-cut')).join('');
const z1Sheet = () => rr(16, 14, 188, 102, 0, 'oa-stock');
const z1Blank = (k = 3, cls = 'oa-path') => z1Sheet() + rr(60, 34, 100, 62, 6, 'oa-part') + rr(60 - k, 34 - k, 100 + 2 * k, 62 + 2 * k, 6 + k, cls);
const z1Nozzle = (beam = '', x = 110) => rr(30, 78, 160, 10, 0, 'oa-part') + beam + pl([[x - 12, 30], [x + 12, 30], [x + 4, 64], [x - 4, 64]], 'oa-holder', true);
const z1Clock = part => z1Nozzle(raw('M110 64V88', 'oa-guide')) + circ(168, 42, 16, 'oa-hole') + raw(part > 0.5 ? 'M168 42V26A16 16 0 1 1 152 42Z' : 'M168 42V26A16 16 0 0 1 184 42Z', 'oa-cut');
const z1EdgeQ = amp => pl([[30, 110], [30, 60], ...range(21, (i, t) => [30 + 160 * t, 60 + (i % 2 ? amp : -amp)]), [190, 60], [190, 110]], 'oa-part', true);
const z1Holed = cls => z1Blank() + circ(92, 65, 10, 'oa-hole') + ringP(92, 65, 7, cls);
const z1Tabs = (n, w) => z1Blank() + range(n, i => { const x = 60 + (100 * (i + 0.5)) / n; return rr(x - w / 2, 26, w, 10, 0, 'oa-side2') + rr(x - w / 2, 94, w, 10, 0, 'oa-side2'); }).join('');
const z1Window = tabs => z1Blank() + rr(84, 48, 52, 34, 3, 'oa-hole') + rr(87, 51, 46, 28, 2, 'oa-path') + (tabs ? rr(106, 44, 8, 10, 0, 'oa-side2') + rr(106, 76, 8, 10, 0, 'oa-side2') : '');
const z1Pair = cls => z1Sheet() + rr(38, 34, 70, 62, 0, 'oa-part') + rr(112, 34, 70, 62, 0, 'oa-part') + raw('M110 32H36V98H110M110 32H184V98H110') + raw('M110 32V98', cls);
const z1Mark = cls => z1Blank() + (cls ? raw('M110 36V94', cls) : '');
const z1Notch = d => rr(30, 56, 160, 24, 0, 'oa-part') + raw('M' + (110 - d) + ' 56L110 ' + (56 + d * 1.6) + 'L' + (110 + d) + ' 56Z', 'oa-hole');
const z1Prog = hi => rr(60, 14, 100, 102, 3, 'oa-part') + range(6, i => raw('M70 ' + (28 + i * 15) + 'H' + (120 + ((i * 17) % 30)), i === hi ? 'oa-guide' : 'oa-faint')).join('');
const z1Turn = deg => { const a = ((deg - 90) * Math.PI) / 180, R = 40, ex = f(110 + R * Math.cos(a)), ey = f(65 + R * Math.sin(a)); return circ(110, 65, 26, 'oa-tool') + raw('M110 25A40 40 0 ' + (deg > 180 ? 1 : 0) + ' 1 ' + ex + ' ' + ey, 'oa-guide') + arrow(f(110 + R * Math.cos(a - 0.2)), f(65 + R * Math.sin(a - 0.2)), ex, ey); };
const z1Pass = n => rr(30, 46, 160, 36, 0, 'oa-part') + rr(98, 46, 24, 36, 0, 'oa-hole') + lines(range(n, i => f(46 + (36 * (i + 1)) / n)), 98, 122) + mill(110, 46, 20, 22);
const z1Two = hi => rr(18, 36, 86, 58, 0, hi === 0 ? 'oa-cut' : 'oa-stock') + rr(116, 36, 86, 58, 0, hi === 1 ? 'oa-cut' : 'oa-stock') + rr(28, 46, 30, 22, 3, 'oa-part') + rr(64, 60, 30, 24, 3, 'oa-part') + rr(126, 46, 40, 36, 3, 'oa-part');
const RESTX1 = {
  // connection to the machine
  'ui|Steuerung / Weg': ['Auf welchem Weg das Programm zur Maschine kommt: direkt zur Steuerung über das Netzwerk, per FTP, in einen freigegebenen Ordner oder über einen Wandler an die serielle Schnittstelle (DNC).', 'Direkt über das Netzwerk', () => z1Wire(),
    'Über einen Wandler', () => z1Conv()],
  'ui|IP-Adresse (Steuerung oder Wandler)': ['Netzwerkadresse der Gegenstelle. Bei DNC ist das der Wandler vor der seriellen Schnittstelle, sonst die Steuerung selbst. Für einen Netzwerkordner bleibt das Feld leer.', 'Adresse der Steuerung', () => z1Wire() + circ(150, 60, 6, 'oa-tool'),
    'Adresse des Wandlers', () => z1Conv() + circ(98, 60, 6, 'oa-cut')],
  'ui|Port (leer = Standard)': ['Nummer des Anschlusses, auf dem die Gegenstelle lauscht. Leer gilt der übliche Port des gewählten Wegs; eine Zahl nur eintragen, wenn an der Maschine ein anderer eingestellt ist.', 'Üblicher Port', () => z1Ports(60), 'Eigener Port', () => z1Ports(76)],
  'ui|Benutzer (FTP)': ['Name, mit dem sich das Programm bei der Übertragung per FTP an der Steuerung anmeldet. Die anderen Wege brauchen ihn nicht.', 'Ohne Anmeldung', () => z1Wire(),
    'Mit Benutzer', () => z1Wire('oa-path', circ(44, 20, 7, 'oa-cut') + raw('M31 38A13 13 0 0 1 57 38', 'oa-path'))],
  'ui|Passwort (nur falls gesetzt)': ['Passwort zum Benutzer. Leer lassen, wenn an der Steuerung keines eingerichtet ist.', 'Ohne Passwort', () => z1Wire('oa-path', rr(100, 52, 20, 16, 2, 'oa-hole') + raw('M104 52V46A6 6 0 0 1 116 46', 'oa-faint')),
    'Mit Passwort', () => z1Wire('oa-path', rr(100, 52, 20, 16, 2, 'oa-cut') + raw('M104 52V46A6 6 0 0 1 116 46V52', 'oa-path'))],
  'ui|Zielordner (leer = Standard)': ['Ordner auf der Steuerung oder im Netzwerk, in dem das Programm abgelegt wird. Leer gilt der übliche Programmordner der Steuerung; für einen Netzwerkordner steht hier sein Pfad.', 'Üblicher Ordner', () => z1Folder(86, 44, 'oa-cut') + z1Doc(94, 22, 'oa-part', 1) + z1Folder(86, 50, 'oa-cut'),
    'Eigener Ordner', () => z1Folder(40, 50) + z1Doc(134, 22, 'oa-part', 1) + z1Folder(126, 50, 'oa-cut') + raw('M88 70H126', 'oa-faint')],
  'ui|Vorhandenes Programm überschreiben': ['Liegt auf der Steuerung schon ein Programm mit demselben Namen, wird es ersetzt. Ausgeschaltet bleibt das alte stehen und die Übertragung bricht mit einer Meldung ab.', onOff[0], () => z1Doc(40, 42, 'oa-stock') + z1Doc(146, 42, 'oa-part') + raw('M84 64H112', 'oa-rapid') + raw('M118 56L130 72M130 56L118 72', 'oa-guide'),
    onOff[1], () => z1Doc(40, 42, 'oa-cut') + z1Doc(146, 42, 'oa-cut') + arrow(82, 64, 138, 64)],
  'ui|DNC: Baudrate der seriellen Leitung': ['Geschwindigkeit der seriellen Leitung zwischen Wandler und Steuerung in Zeichen-Schritten je Sekunde. Sie muss mit der Einstellung an der Steuerung übereinstimmen; daraus wird auch das Tempo der Übertragung berechnet.', 'Niedrige Baudrate', () => z1Bits(32),
    'Hohe Baudrate', () => z1Bits(10)],
  'ui|DNC: XON/XOFF der Steuerung beachten': ['Die Steuerung meldet, wenn ihr Zwischenspeicher voll ist; die Übertragung wartet dann, bis sie wieder Daten annimmt. Einschalten, wenn an der Steuerung dieses Verfahren eingestellt ist.', onOff[0], () => z1Conv() + arrow(76, 48, 144, 48, 'oa-path'),
    onOff[1], () => z1Conv() + arrow(76, 48, 144, 48, 'oa-path') + arrow(144, 76, 76, 76)],
  'ui|Verbindung jetzt testen': ['Nach dem Speichern wird die Maschine einmal angesprochen. Die Statuszeile meldet, ob sie antwortet. Das geht nur in der Desktop-App.', onOff[0], () => z1Wire('oa-rapid'), onOff[1], () => z1Wire('oa-path oa-thick', raw('M98 44L107 53L124 32', 'oa-guide'))],
  'ui|Programm auf der Steuerung': ['Pfad und Name des Programms, das von der Steuerung geholt und mit dem Programm im Projekt verglichen wird. Vorgeschlagen wird der Ort, an den dieses Programm gesendet würde.', 'Programm im Projekt', () => z1Doc(40, 42, 'oa-cut') + z1Doc(146, 42, 'oa-part'),
    'Programm der Maschine', () => z1Doc(40, 42, 'oa-part') + z1Doc(146, 42, 'oa-cut') + arrow(138, 64, 82, 64)],
  // texture
  'ui|Kachelgröße': ['Kantenlänge einer Wiederholung des Musters. Kleine Werte zeigen das Muster fein und oft, große grob und selten.', 'Kleine Kachel', () => z1Tile(18), 'Große Kachel', () => z1Tile(44)],
  'ui|Versatz quer': ['Verschiebt das Muster auf dem Körper quer, ohne es zu drehen oder seine Größe zu ändern.', 'Ohne Versatz', () => z1Tile(30), 'Mit Versatz', () => z1Tile(30, 15) + arrow(40, 118, 70, 118)],
  'ui|Versatz längs': ['Verschiebt das Muster auf dem Körper in Längsrichtung, ohne es zu drehen oder seine Größe zu ändern.', 'Ohne Versatz', () => z1Tile(30), 'Mit Versatz', () => z1Tile(30, 0, 15) + arrow(30, 20, 30, 50)],
  // scene settings
  'ui|Helligkeit': ['Wie hell die Umgebung das Modell beleuchtet. 1 ist der Normalwert, kleinere Werte dunkeln ab, größere hellen auf.', 'Dunkel', () => z1Ground() + z1Box('oa-side2') + z1Sun(38, 26, 6, 3), 'Hell', () => z1Ground() + z1Box('oa-hole') + z1Sun(38, 30, 10, 12)],
  'ui|Hintergrund': ['Was hinter dem Modell zu sehen ist: ein Farbverlauf, eine einzelne Farbe oder – wo angeboten – die Umgebung oder ein Bild.', 'Verlauf', () => lines([12, 18, 26, 36, 48, 62, 78, 96, 116], 10, 210, 'oa-faint') + z1Box(),
    'Einfarbig', () => rr(10, 8, 200, 114, 0, 'oa-fill') + z1Box('oa-hole')],
  'ui|Farbe': ['Die Farbe zum Aussuchen. Am Körper ist es die Farbe, in der er gezeichnet wird – ein neues Material setzt sie zurück. In den Szeneneinstellungen ist es die Farbe des einfarbigen Hintergrunds.', 'Eine Farbe', () => z1Box('oa-part'), 'Eine andere Farbe', () => z1Box('oa-cut')],
  'ui|Lichtrichtung': ['Dreht das Hauptlicht um die senkrechte Achse. Glanzlichter und Schatten wandern damit um das Modell.', 'Licht von links', () => z1Ground() + z1Shade(34, 0) + z1Box() + z1Sun(30, 30, 7, 6), 'Licht von rechts', () => z1Ground() + z1Shade(0, 34) + z1Box() + z1Sun(190, 30, 7, 6)],
  'ui|Lichthöhe': ['Wie hoch das Hauptlicht über dem Boden steht. Tiefes Licht wirft lange Schatten, hohes Licht kurze.', 'Hohes Licht', () => z1Ground() + z1Shade(12, 0) + z1Box() + z1Sun(64, 16, 7, 6), 'Tiefes Licht', () => z1Ground() + z1Shade(40, 0) + z1Box() + z1Sun(22, 62, 7, 6)],
  'ui|Bodenebene': ['Legt einen Boden unter das Modell. Auf ihm liegen Schatten und Spiegelung; ohne Boden schwebt das Modell frei vor dem Hintergrund.', onOff[0], () => z1Box(), onOff[1], () => z1Ground() + z1Box()],
  'ui|Schatten': ['Das Modell wirft einen Schatten auf den Boden und auf sich selbst.', onOff[0], () => z1Ground() + z1Box() + z1Sun(30, 30, 7, 6), onOff[1], () => z1Ground() + z1Shade(30, 0) + z1Box() + z1Sun(30, 30, 7, 6)],
  'ui|Spiegelung': ['Wie stark sich das Modell im Boden spiegelt, von 0 (matter Boden) bis 0,9 (fast ein Spiegel). Wirkt nur mit eingeschalteter Bodenebene.', 'Matter Boden', () => z1Ground() + z1Box(), 'Spiegelnder Boden', () => z1Ground() + z1Mirror() + z1Box()],
  'ui|Tiefenschärfe': ['0 lässt alles scharf. Von 1 bis 10 wird immer mehr vor und hinter dem Drehpunkt der Ansicht unscharf, wie bei einer Kamera mit offener Blende. Sichtbar beim Rendern.', 'Alles scharf', () => box3(-56, -56, 0, 24, 24, 24) + box3(-12, -12, 0, 24, 24, 24) + box3(34, 34, 0, 24, 24, 24),
    'Nur die Mitte scharf', () => z1Sil(-56, -56, 24, 24) + box3(-12, -12, 0, 24, 24, 24) + z1Sil(34, 34, 24, 24)],
  'ui|Material': ['Der Werkstoff des Körpers. Aus seiner Dichte wird die Masse berechnet, und er gibt dem Körper seine Farbe, solange keine eigene gewählt ist.', 'Leichter Werkstoff', () => z1Box('oa-hole') + arrow(170, 60, 170, 78), 'Schwerer Werkstoff', () => z1Box('oa-side2') + arrow(170, 40, 170, 100)],
  // robot description, DXF
  'ui|Kollisionsform': ['Die Form, mit der die Simulation Berührungen rechnet. Alle Dreiecke sind genau, aber langsam; die konvexe Hülle rechnet schnell, füllt jedoch Taschen und Bohrungen; der Quader ist am gröbsten.', 'Wie die Ansicht', () => raw('M50 102V28H92V70H170V102Z', 'oa-part') + raw('M50 102V28H92V70H170V102Z', 'oa-guide'),
    'Konvexe Hülle', () => raw('M50 102V28H92V70H170V102Z', 'oa-part') + raw('M50 102V28H92L170 70V102Z', 'oa-guide')],
  'ui|ROS-Paket (für URDF)': ['Name des Pakets, in dem die Beschreibung später liegt. Mit einem Namen verweist die Datei über das Paket auf ihre Netze, ohne Namen über einen Pfad neben der Datei.', 'Ohne Paketname', () => z1Doc(50, 42, 'oa-cut') + z1Doc(136, 42, 'oa-part', 2) + raw('M84 64H136'),
    'Mit Paketname', () => raw('M36 22h40l8 10h100v84h-148Z', 'oa-cut') + z1Doc(58, 52, 'oa-hole') + z1Doc(128, 52, 'oa-part', 2) + raw('M92 74H128')],
  'ui|Inhalt': ['Modell: die Kanten der Körper kommen räumlich in die Datei. Aktuelle Ansicht: die Kanten werden so, wie sie gerade zu sehen sind, flach auf eine Ebene gelegt.', 'Modell im Raum', () => z1Box() + axisG(ip(-50, 50, 0), ip(50, 50, 0)) + axisG(ip(50, -50, 0), ip(50, 50, 0)),
    'Ansicht, flach', () => rr(30, 14, 160, 102, 0, 'oa-stock') + z1Edges(false)],
  'ui|Verdeckte Kanten': ['Kanten, die aus der Blickrichtung hinter dem Teil liegen. Eingeschaltet werden sie gestrichelt mitgezeichnet, ausgeschaltet fehlen sie. Unter „Linien“ der Zeichnung steht hier ihre Strichstärke.', 'Ohne verdeckte Kanten', () => z1Edges(false),
    'Mit verdeckten Kanten', () => z1Edges(true)],
  // sketch text
  'ui|Text': ['Die Zeichen, die geschrieben werden. Der Text bleibt änderbar; Größe, Schrift und Drehung stehen in den Feldern daneben.', 'Ein Zeichen', () => z1A(95), 'Mehrere Zeichen', () => z1A(50) + z1H(98) + z1I(146) + z1A(160)],
  'ui|Schrift': ['Die Schriftart des Texts. In der Schrift mit festem Schritt ist jedes Zeichen gleich breit – passend für Nummern und Tabellen.', 'Zeichen verschieden breit', () => z1I(70) + z1M(84, 44) + z1I(142), 'Jedes Zeichen gleich breit', () => [42, 88, 134].map(x => rr(x, 30, 44, 70, 0, 'oa-stock')).join('') + z1I(64) + z1M(96, 28) + z1I(156)],
  // features
  'any|Profile': ['Die geschlossenen Formen der Skizze, die dieser Schritt verwendet. „Alle“ nimmt jede geschlossene Form; sonst zählen nur die angehakten.', 'Alle', () => rr(34, 30, 70, 70, 4, 'oa-cut') + circ(152, 65, 30, 'oa-cut'), 'Nur eine angehakt', () => rr(34, 30, 70, 70, 4, 'oa-cut') + circ(152, 65, 30, 'oa-stock')],
  'blendsurf|Gerade Verbindung': ['Die Fläche wird aus geraden Linien von der einen Kante zur anderen gebildet. Ausgeschaltet darf sie als glatte, geschwungene Fläche entstehen.', onOff[0], () => raw('M40 30C80 20 140 20 180 30C170 60 170 80 180 104C140 114 80 114 40 104C50 80 50 60 40 30Z', 'oa-cut') + raw('M40 30C80 20 140 20 180 30M40 104C80 114 140 114 180 104', 'oa-guide'),
    onOff[1], () => raw('M40 30C80 20 140 20 180 30V104C140 114 80 114 40 104Z', 'oa-cut') + raw('M75 24V110M110 22V112M145 24V110', 'oa-faint') + raw('M40 30C80 20 140 20 180 30M40 104C80 114 140 114 180 104', 'oa-guide')],
  'pointcloud|Punkte': ['Anzahl der Messpunkte, die aus der Datei gelesen wurden. Der Wert dient nur zur Anzeige.', 'Wenige Punkte', () => z1Dots(9), 'Viele Punkte', () => z1Dots(40)],
  'ui|Stützstellen in X': ['Anzahl der Höhenpunkte der Fläche in X-Richtung, von 2 bis 40. Viele Stützstellen folgen den Punkten genauer, wenige ergeben eine ruhigere Fläche.', 'Wenige in X', () => z1Grid(3, 5), 'Viele in X', () => z1Grid(10, 5)],
  'ui|Stützstellen in Y': ['Anzahl der Höhenpunkte der Fläche in Y-Richtung, von 2 bis 40. Jede Stützstelle bekommt die mittlere Höhe der Punkte in ihrer Nähe.', 'Wenige in Y', () => z1Grid(6, 2), 'Viele in Y', () => z1Grid(6, 7)],
  'ui|Dicke unter dem tiefsten Punkt': ['So weit liegt die ebene Unterseite des Körpers unter dem tiefsten Punkt der Punktwolke. Damit bleibt überall Material unter der Fläche.', 'Dünner Boden', () => z1Base(6), 'Dicker Boden', () => z1Base(26)],
  'ui|Durch die angeklickte Stelle': ['Die Kurve läuft genau durch die Stelle, an der die Fläche angeklickt wurde. Ausgeschaltet bestimmt das Feld darunter ihre Lage.', onOff[0], () => z1Face() + raw('M110 25V105', 'oa-path oa-thick') + pt(138, 52),
    onOff[1], () => z1Face() + raw('M138 25V105', 'oa-path oa-thick') + pt(138, 52)],
  'ui|sonst Lage quer dazu': ['Lage der Kurve quer zu ihrer Laufrichtung, in Prozent von einem Rand der Fläche zum anderen. Gilt nur, wenn die Kurve nicht durch die angeklickte Stelle laufen soll.', '20 %', () => z1Face() + raw('M68 25V105', 'oa-path oa-thick'),
    '80 %', () => z1Face() + raw('M152 25V105', 'oa-path oa-thick')],
  // trace an image
  'ui|Invertieren (helle Linien auf dunklem Grund)': ['Nachgezeichnet werden sonst die dunklen Stellen des Bildes. Eingeschaltet gelten die hellen Stellen als Zeichnung – für helle Linien auf dunklem Grund.', onOff[0], () => rr(40, 20, 140, 90, 0, 'oa-hole') + circ(110, 65, 30, 'oa-side2') + ringP(110, 65, 30),
    onOff[1], () => rr(40, 20, 140, 90, 0, 'oa-side2') + circ(110, 65, 30, 'oa-hole') + ringP(110, 65, 30)],
  'ui|Anzahl Farben': ['In so viele Farben wird das Bild zusammengefasst, von 2 bis 8. Darunter lässt sich anhaken, welche davon nachgezeichnet werden.', 'Zwei Farben', () => rr(40, 25, 70, 80, 0, 'oa-hole') + rr(110, 25, 70, 80, 0, 'oa-side2'),
    'Vier Farben', () => rr(40, 25, 35, 80, 0, 'oa-hole') + rr(75, 25, 35, 80, 0, 'oa-cut') + rr(110, 25, 35, 80, 0, 'oa-part') + rr(145, 25, 35, 80, 0, 'oa-side2')],
  'ui|Nachzeichnen': ['Konturen folgen dem Rand der dunklen Flächen, außen, innen oder beides. Die Mittellinie läuft in der Mitte der Striche – passend für Gravuren und Strichzeichnungen.', 'Konturen', () => circ(110, 65, 44, 'oa-side2') + circ(110, 65, 28, 'oa-hole') + ringP(110, 65, 44) + ringP(110, 65, 28),
    'Mittellinie', () => circ(110, 65, 44, 'oa-side2') + circ(110, 65, 28, 'oa-hole') + ringP(110, 65, 36)],
  'ui|Trennen nach': ['Helligkeit: Ein Schwellwert teilt das Bild in hell und dunkel. Farben: Das Bild wird in wenige Farben zerlegt, und jede gewählte Farbe wird für sich nachgezeichnet.', 'Helligkeit', () => rr(40, 25, 140, 80, 0, 'oa-hole') + raw(z1Blob, 'oa-side2') + raw(z1Blob),
    'Farben', () => rr(40, 25, 140, 80, 0, 'oa-hole') + raw(z1Blob, 'oa-side2') + raw(z1Blob) + circ(108, 66, 16, 'oa-cut') + ringP(108, 66, 16)],
  'ui|Kleine Flächen ignorieren': ['Flecken mit weniger Fläche als dieser Wert in Bildpunkten werden nicht nachgezeichnet; bei der Mittellinie entfallen kürzere Striche. So verschwinden Staub und Bildrauschen.', 'Kleiner Wert', () => raw(z1Blob, 'oa-side2') + raw(z1Blob) + [[40, 30], [186, 40], [178, 104], [34, 96]].map(p => circ(p[0], p[1], 4, 'oa-side2') + ringP(p[0], p[1], 4, 'oa-path')).join(''),
    'Großer Wert', () => raw(z1Blob, 'oa-side2') + raw(z1Blob) + [[40, 30], [186, 40], [178, 104], [34, 96]].map(p => circ(p[0], p[1], 4, 'oa-side2')).join('')],
  'ui|Genauigkeit': ['So weit darf die Kurve höchstens vom Rand im Bild abweichen, in Bildpunkten. Kleine Werte folgen dem Bild genau und geben viele Punkte, große vereinfachen stärker.', 'Kleiner Wert', () => z1Poly(17), 'Großer Wert', () => z1Poly(5)],
  'ui|Glätten': ['Rundet das Treppenmuster der Bildpunkte ab. „Aus“ lässt die Linien eckig, „Stark“ glättet am meisten und nimmt dabei auch feine Einzelheiten weg.', 'Aus (eckig)', () => z1Stair(), 'Stark', () => raw('M46 100C90 86 130 56 172 28')],
  'ui|Breite des Bildes': ['So breit wird das ganze Bild im Modell. Daraus ergibt sich der Maßstab der nachgezeichneten Linien.', 'Schmal', () => rr(80, 42, 60, 40, 0, 'oa-stock') + circ(110, 62, 12, 'oa-path') + dimHh(98, 80, 140), 'Breit', () => rr(30, 14, 160, 78, 0, 'oa-stock') + circ(110, 53, 26, 'oa-path') + dimHh(108, 30, 190)],
  'ui|Bild als Vorlage dahinterlegen': ['Das Bild selbst kommt als Vorlage hinter die nachgezeichneten Linien – zum Vergleichen und Nacharbeiten.', onOff[0], () => raw(z1Blob), onOff[1], () => rr(36, 16, 148, 98, 0, 'oa-stock') + raw(z1Blob, 'oa-fill') + raw(z1Blob)],
  'ui|Bild': ['Welches Vorlagebild kalibriert wird, wenn mehrere im Modell liegen.', 'Erstes Bild', () => rr(22, 36, 80, 58, 0, 'oa-cut') + rr(118, 36, 80, 58, 0, 'oa-stock') + circ(62, 65, 16, 'oa-faint') + raw('M132 84L158 50L184 84Z', 'oa-faint'),
    'Zweites Bild', () => rr(22, 36, 80, 58, 0, 'oa-stock') + rr(118, 36, 80, 58, 0, 'oa-cut') + circ(62, 65, 16, 'oa-faint') + raw('M132 84L158 50L184 84Z', 'oa-faint')],
  'ui|Maßstab (mm je SVG-Einheit)': ['So viele Millimeter entspricht eine Einheit der Datei. Vorgeschlagen wird der Wert, der aus Breite und Einheit der Datei erkannt wurde.', 'Kleiner Maßstab', () => raw('M20 65H200M110 8V122', 'oa-axis') + raw('M110 65h24v-16h-12v-10h-12Z', 'oa-path oa-thick'),
    'Großer Maßstab', () => raw('M20 65H200M110 8V122', 'oa-axis') + raw('M110 65h54v-36h-27v-22h-27Z', 'oa-path oa-thick')],
  // standard parts
  'ui|Normteil': ['Das genormte Teil aus der gewählten Art, zum Beispiel eine bestimmte Schraube, Mutter oder Scheibe. Größen und Maße darunter richten sich nach ihm.', 'Ein Normteil', () => z1Bolt(), 'Ein anderes Normteil', () => z1Bolt({ round: true })],
  'ui|Kopf versenken (Senkbohrung)': ['Die Bohrung bekommt oben eine Senkung, in der der Schraubenkopf verschwindet. Ausgeschaltet liegt der Kopf auf der Fläche auf.', onOff[0], () => z1Bolt(), onOff[1], () => z1Bolt({ sink: true })],
  'ui|Scheibe unter dem Kopf': ['Legt eine Scheibe der gewählten Norm unter den Schraubenkopf. Angeboten werden die Scheiben, die es in dieser Größe gibt.', 'Keine', () => z1Bolt(), 'Mit Scheibe', () => z1Bolt({ washer: true })],
  'ui|Mutter auf der Gegenseite': ['Setzt eine Mutter der gewählten Norm auf das Ende der Schraube, auf der anderen Seite der verschraubten Teile.', 'Keine', () => z1Bolt({ end: 114 }), 'Mit Mutter', () => z1Bolt({ nut: true })],
  'ui|Scheibe unter der Mutter': ['Legt eine Scheibe der gewählten Norm zwischen Mutter und Bauteil.', 'Keine', () => z1Bolt({ nut: true }), 'Mit Scheibe', () => z1Bolt({ nut: true, nutWasher: true, end: 117 })],
  'ui|Ohne Mutter': ['Was die Schraube hält, wenn keine Mutter gewählt ist: eine glatte Durchgangsbohrung durch alle Teile oder ein Gewinde im untersten Teil, in das sie eingeschraubt wird.', 'Durchgangsbohrung', () => z1Bolt({ end: 106 }),
    'Gewinde im untersten Teil', () => z1Bolt({ end: 92, tap: true })],
  'ui|Größe und Länge': ['„Wie oben gewählt“ nimmt Größe und Länge aus den Feldern. Sonst wird die Länge passend zur Dicke der verschraubten Teile oder zur Einschraubtiefe gesucht – und, wo angeboten, die Größe passend zur Bohrung.', 'Wie oben gewählt', () => z1Bolt({ nut: true, end: 126 }),
    'Länge passend', () => z1Bolt({ nut: true, end: 112 })],
  'ui|Anzahl Kopien': ['So viele Kopien des Körpers entstehen, höchstens 50. Jede bekommt die Gelenke und die Positionierung des Originals.', 'Eine Kopie', () => z1Row(1), 'Drei Kopien', () => z1Row(3)],
  'ui|Versatz Z': ['Abstand von Kopie zu Kopie in Z. Die zweite Kopie liegt um das Doppelte entfernt, die dritte um das Dreifache.', 'Ohne Versatz in Z', () => z1Row(2), 'Mit Versatz in Z', () => z1Row(2, 22)],
  // cutting program
  'ui|Verfahren': ['Womit geschnitten wird. Laser, Plasma und Wasserstrahl schalten den Strahl ein und aus; beim Fräsen taucht der Fräser ein und schneidet in mehreren Durchgängen.', 'Strahl', () => z1Nozzle(raw('M110 64V96', 'oa-guide')), 'Fräsen', () => rr(30, 78, 160, 10, 0, 'oa-part') + mill(110, 88, 12, 40)],
  'ui|Schnittfuge / Fräser-Ø': ['Breite des Schnitts: beim Strahl die Fuge, beim Fräsen der Durchmesser des Fräsers. Die Bahn läuft um die Hälfte davon neben dem Umriss im Abfall, damit das Teil maßhaltig bleibt.', 'Schmale Fuge', () => z1Blank(1.5), 'Breite Fuge', () => z1Blank(4, 'oa-band')],
  'ui|Vorschub': ['Geschwindigkeit, mit der Strahl oder Werkzeug an der Kontur entlangfährt.', 'Langsam', () => z1Blank() + arrow(64, 22, 92, 22), 'Schnell', () => z1Blank() + arrow(64, 22, 156, 22)],
  'ui|Anschnitt': ['Länge des Wegs, auf dem der Strahl oder Fräser aus dem Abfall an die Kontur heranfährt. So liegt die Einstichstelle nicht auf dem Rand des Teils.', 'Kurzer Anschnitt', () => z1Blank() + raw('M110 25V31', 'oa-guide') + circ(110, 25, 3, 'oa-tool'), 'Langer Anschnitt', () => z1Blank() + raw('M110 17V31', 'oa-guide') + circ(110, 17, 3, 'oa-tool')],
  'ui|Einstechzeit': ['So lange bleibt der Strahl nach dem Einschalten stehen, bis er durch das Blech ist; erst dann fährt er los. Sticht die Steuerung selbst ein, entfällt die Pause im Programm.', 'Kurz', () => z1Clock(0.25), 'Lang', () => z1Clock(0.75)],
  'ui|Schnittmodus (Laser, Plasma, Wasserstrahl)': ['Tauscht Tempo gegen Kantengüte: „Schnell“ fährt den vollen Vorschub, „Mittlere Qualität“ 80 % und „Hohe Qualität“ 60 % davon. Beim Fräsen ohne Wirkung.', 'Schnell', () => z1EdgeQ(3) + arrow(40, 40, 180, 40),
    'Hohe Qualität', () => z1EdgeQ(0.6) + arrow(40, 40, 110, 40)],
  'ui|Kleine Konturen langsamer: bis Umfang (0 = aus)': ['Konturen, deren Umfang kleiner ist als dieser Wert, werden langsamer geschnitten – kleine Löcher werden so genauer. Mit 0 laufen alle Konturen gleich schnell. Beim Fräsen ohne Wirkung.', '0: alle gleich schnell', () => z1Holed('oa-path'),
    'Kleines Loch langsamer', () => z1Holed('oa-guide')],
  'ui|Vorschub in kleinen Konturen': ['Anteil des Vorschubs, mit dem die kleinen Konturen geschnitten werden. 50 % heißt halb so schnell wie der Rest.', 'Hoher Anteil', () => z1Holed('oa-guide') + arrow(112, 65, 152, 65), 'Kleiner Anteil', () => z1Holed('oa-guide') + arrow(112, 65, 128, 65)],
  'ui|Haltestege je Umriss': ['An so vielen Stellen je Umriss bleibt Material stehen, damit das Teil nicht aus der Tafel fällt oder kippt. Mit 0 wird ganz durchgetrennt; sehr kurze Umrisse bekommen keine Stege.', 'Zwei Stellen', () => z1Tabs(1, 10), 'Sechs Stellen', () => z1Tabs(3, 10)],
  'ui|Breite der Haltestege': ['So breit bleibt das Material an jedem Haltesteg stehen. Schmale Stege lassen sich leicht brechen, breite halten schwere Teile sicher.', 'Schmale Stege', () => z1Tabs(2, 5), 'Breite Stege', () => z1Tabs(2, 18)],
  'ui|Haltestege auch in Ausschnitten ab Umfang (0 = keine)': ['Ausschnitte mit mindestens diesem Umfang bekommen ebenfalls Haltestege, damit das Abfallstück nicht kippt. Mit 0 fallen alle Ausschnitte frei heraus.', '0: Ausschnitt ohne Stege', () => z1Window(false), 'Ausschnitt mit Stegen', () => z1Window(true)],
  'ui|Gemeinsame Schnittkanten nur einmal schneiden': ['Liegen zwei Zuschnitte genau eine Schnittfuge auseinander, fällt ihre Bahn an der gemeinsamen Kante zusammen. Eingeschaltet wird diese Strecke nur einmal geschnitten.', onOff[0], () => z1Pair('oa-band'), onOff[1], () => z1Pair('oa-path')],
  'ui|Biegelinien anzeichnen (Laser, Fräsen)': ['Vor dem Ausschneiden werden die Biegelinien auf das Blech gezeichnet: mit dem Laser bei kleiner Leistung, mit dem Fräser als feiner Riss. So liegt das Teil an der Kantbank richtig an.', onOff[0], () => z1Mark(''), onOff[1], () => z1Mark('oa-guide')],
  'ui|Leistung zum Anzeichnen (S-Wert, Laser)': ['Leistung des Lasers beim Anzeichnen der Biegelinien. Sie soll die Oberfläche nur markieren und nicht durchtrennen.', 'Schwache Markierung', () => z1Mark('oa-faint'), 'Kräftige Markierung', () => z1Mark('oa-path oa-thick')],
  'ui|Tiefe zum Anzeichnen (Fräsen)': ['So tief ritzt der Fräser die Biegelinien in das Blech.', 'Flacher Riss', () => z1Notch(3), 'Tiefer Riss', () => z1Notch(8)],
  'ui|Steuerung': ['Legt fest, mit welchen Befehlen das Programm den Strahl ein- und ausschaltet und ob die Einstechzeit als Pause im Programm steht. „Eigene Befehle“ nimmt die beiden Felder darunter.', 'Befehl zum Einschalten', () => z1Prog(1), 'Befehl zum Ausschalten', () => z1Prog(4)],
  'ui|Eigener Befehl „Ein“': ['Der Befehl, der den Strahl oder die Spindel einschaltet. Er gilt nur, wenn als Steuerung „Eigene Befehle“ gewählt ist.', 'Vor dem Befehl', () => z1Nozzle(), 'Nach dem Befehl', () => z1Nozzle(raw('M110 64V96', 'oa-guide'))],
  'ui|Eigener Befehl „Aus“': ['Der Befehl, der den Strahl oder die Spindel ausschaltet. Er gilt nur, wenn als Steuerung „Eigene Befehle“ gewählt ist.', 'Vor dem Befehl', () => z1Nozzle(raw('M150 64V96', 'oa-guide'), 150), 'Nach dem Befehl', () => z1Nozzle('', 150)],
  'ui|Leistung (S-Wert, Laser)': ['Der Wert, der beim Einschalten des Lasers als Leistung mitgegeben wird. Was er bedeutet, hängt von der Maschine ab.', 'Kleine Leistung', () => z1Nozzle(raw('M110 64V96', 'oa-path')), 'Große Leistung', () => z1Nozzle(raw('M110 64V96', 'oa-band'))],
  'ui|Drehzahl (Fräsen)': ['Drehzahl der Spindel beim Ausschneiden mit dem Fräser.', 'Langsam', () => z1Turn(80), 'Schnell', () => z1Turn(260)],
  'ui|Zustellung je Durchgang (Fräsen)': ['So tief geht der Fräser je Umlauf höchstens. Dickes Blech wird in mehreren Durchgängen getrennt.', 'Große Zustellung', () => z1Pass(2), 'Kleine Zustellung', () => z1Pass(6)],
  'ui|Tafel': ['Welche Tafel des Schachtelplans die Vorschau zeigt. Jede Tafel bekommt ihr eigenes Programm.', 'Erste Tafel', () => z1Two(0), 'Zweite Tafel', () => z1Two(1)],
  // pattern and mirror
  'any|Feature': ['Der Konstruktionsschritt, der wiederholt oder gespiegelt wird – zum Beispiel eine Bohrung oder eine Tasche.', 'Gewähltes Feature', () => plate() + circ(60, 65, 10, 'oa-cut'), 'Mit Kopien', () => plate() + circ(60, 65, 10, 'oa-cut') + holes2([[110, 65], [160, 65]])],
  'any|Mit Körper verbinden': ['Die Kopien verschmelzen mit dem Ausgangskörper zu einem einzigen Körper. Ausgeschaltet entsteht jede Kopie als eigener Körper.', onOff[0], () => rr(40, 40, 70, 50, 0, 'oa-part') + rr(110, 40, 70, 50, 0, 'oa-cut'), onOff[1], () => rr(40, 40, 140, 50, 0, 'oa-part') + raw('M110 8V122', 'oa-axis')],
};

// ---- rest 2: several parts, workholding, face manager, contour selection, hole recognition, libraries, post, simplify, strength check, joint links ----
// a few strokes per character, for pictures of NC words (6 wide, 10 high)
const Z2G = {
  0: [[[0, 0], [6, 0], [6, 10], [0, 10], [0, 0]]], 1: [[[2, 2], [4, 0], [4, 10]]], 2: [[[0, 0], [6, 0], [6, 5], [0, 5], [0, 10], [6, 10]]], 3: [[[0, 0], [6, 0], [6, 10], [0, 10]], [[1, 5], [6, 5]]],
  4: [[[0, 0], [0, 5], [6, 5]], [[6, 0], [6, 10]]], 5: [[[6, 0], [0, 0], [0, 5], [6, 5], [6, 10], [0, 10]]], 6: [[[6, 0], [0, 0], [0, 10], [6, 10], [6, 5], [0, 5]]], 7: [[[0, 0], [6, 0], [6, 10]]],
  8: [[[0, 0], [6, 0], [6, 10], [0, 10], [0, 0]], [[0, 5], [6, 5]]], 9: [[[6, 5], [0, 5], [0, 0], [6, 0], [6, 10], [0, 10]]],
  '.': [[[2.6, 9.6], [3.4, 9.6]]], '+': [[[0.5, 5], [5.5, 5]], [[3, 2.5], [3, 7.5]]], '-': [[[0.5, 5], [5.5, 5]]],
  X: [[[0, 0], [6, 10]], [[6, 0], [0, 10]]], Y: [[[0, 0], [3, 5], [6, 0]], [[3, 5], [3, 10]]], Z: [[[0, 0], [6, 0], [0, 10], [6, 10]]], G: [[[6, 0], [0, 0], [0, 10], [6, 10], [6, 5], [3, 5]]],
  F: [[[6, 0], [0, 0], [0, 10]], [[0, 5], [4, 5]]], N: [[[0, 10], [0, 0], [6, 10], [6, 0]]], L: [[[0, 0], [0, 10], [6, 10]]], D: [[[0, 0], [4, 0], [6, 2], [6, 8], [4, 10], [0, 10], [0, 0]]],
  'Ø': [[[0, 0], [6, 0], [6, 10], [0, 10], [0, 0]], [[-1, 11], [7, -1]]],
};
const z2Txt = (s, x, y, k = 1.5, cls = 'oa-path') => [...s].map((c, i) => (Z2G[c] || []).map(g => pl(g.map(([a, b]) => [x + i * 8.6 * k + a * k, y + b * k]), cls)).join('')).join('');
const z2Two = (a, b, k = 1.5) => rr(12, 22, 196, 86, 4, 'oa-stock') + z2Txt(a, 24, 36, k, 'oa-faint') + z2Txt(b, 24, 76, k, TK);
const z2One = (s, k = 1.9) => rr(12, 30, 196, 70, 4, 'oa-stock') + z2Txt(s, 28, 55, k, TK);
const z2Org = (x, y) => raw('M' + x + ' ' + (y - 14) + 'V' + y + 'H' + (x + 14), 'oa-guide') + circ(x, y, 3, 'oa-tool');
const z2Parts = (n, own = false, link = false) => rr(14, 20, 192, 90, 0, 'oa-stock') + range(n, i => rr(26 + i * 60, 44, 44, 42, 2, 'oa-part') + (own || !i ? z2Org(26 + i * 60, 86) : '')).join('')
  + (link ? range(n - 1, i => arrow(30, 100, 82 + i * 60, 100, 'oa-rapid')).join('') : '');
const z2ViseTop = w => rr(50, 45, 120, 40, 0, 'oa-part') + rr(110 - w / 2, 29, w, 16, 0, 'oa-side2') + rr(110 - w / 2, 85, w, 16, 0, 'oa-side2') + dimHh(112, 110 - w / 2, 110 + w / 2);
const z2ViseEnd = (grip, par = 0) => rr(44, 120 - grip, 132, 12, 0, 'oa-holder') + rr(50, 80 - grip, 30, 40, 0, 'oa-side2') + rr(140, 80 - grip, 30, 40, 0, 'oa-side2') + rr(80, 30, 60, 50, 0, 'oa-part')
  + (par ? rr(80, 80, 10, par, 0, 'oa-tool') + rr(130, 80, 10, par, 0, 'oa-tool') : '');
const z2Clamps = ov => rr(60, 35, 100, 60, 0, 'oa-part') + rr(24 + ov, 58, 36, 14, 0, 'oa-side2') + rr(160 - ov, 58, 36, 14, 0, 'oa-side2') + rr(103, 7 + ov, 14, 28, 0, 'oa-side2') + rr(103, 95 - ov, 14, 28, 0, 'oa-side2');
const z2Stock = (x0, x1) => rr(30, 30, 70, 70, 0, 'oa-part') + rr(100, 30, 16, 70, 0, 'oa-side2') + rr(116, 30, 12, 70, 0, 'oa-cut') + dimHh(114, x0, x1) + mill(136, 100, 12, 50);
const z2Open = (e0, e1) => plate() + raw('M70 72H150', 'oa-guide') + raw('M70 50V80M150 50V80', 'oa-faint') + raw('M' + (70 - e0) + ' 58H' + (150 + e1)) + top(70 - e0, 58, 6);
const z2Side = inside => plate() + rr(60, 36, 100, 58, 6, 'oa-guide') + (inside ? rr(69, 45, 82, 40, 2, 'oa-path') + top(69, 65, 8) : rr(51, 27, 118, 76, 15, 'oa-path') + top(51, 65, 8));
const z2Marks = step => plate() + rr(30, 50, 150, 30, 0, 'oa-cut') + range(Math.floor(128 / step), i => raw('M' + f(42 + i * step) + ' 50A15 15 0 0 1 ' + f(42 + i * step) + ' 80')).join('') + top(180, 65, 15);
const z2Ops = (cls, n = 3) => range(3, i => rr(40, 22 + i * 30, 140, 22, 3, 'oa-part') + rr(46, 27 + i * 30, 12, 12, 2, i < n ? cls : 'oa-tool') + raw('M66 ' + (33 + i * 30) + 'H' + (130 + i * 12), 'oa-faint')).join('');
const z2Setups = both => [0, 1].map(k => rr(18 + k * 96, 18, 88, 94, 4, 'oa-stock') + range(3, i => rr(26 + k * 96, 28 + i * 26, 72, 18, 3, 'oa-part') + rr(31 + k * 96, 32 + i * 26, 10, 10, 2, k === 0 || both ? 'oa-cut' : 'oa-tool')).join('')).join('');
const z2Gauge = (t0, t1) => { const p = t => [f(110 - 70 * Math.cos(Math.PI * t)), f(104 - 70 * Math.sin(Math.PI * t))]; return raw('M40 104A70 70 0 0 1 180 104', 'oa-faint') + raw('M' + p(t0).join(' ') + 'A70 70 0 0 1 ' + p(t1).join(' '), 'oa-band') + circ(110, 104, 5, 'oa-tool'); };
const z2Table = a => { const c = Math.cos(a), s = Math.sin(a), q = (x, y) => [110 + x * c - y * s, 92 + x * s + y * c]; return pl([q(-70, 0), q(70, 0), q(70, 12), q(-70, 12)], 'oa-holder', true) + pl([q(-34, -40), q(34, -40), q(34, 0), q(-34, 0)], 'oa-part', true) + mill(q(a ? 34 : 0, -40)[0], q(a ? 34 : 0, -40)[1], 10, 22); };
const z2Mag = n => circ(110, 65, 50, 'oa-part') + circ(110, 65, 22, 'oa-hole') + range(n, i => circ(110 + 36 * Math.cos((TAU * i) / n), 65 + 36 * Math.sin((TAU * i) / n), n > 10 ? 5 : 8, 'oa-tool')).join('');
const z2HoleSet = lim => plate() + [[58, 44, 5], [98, 84, 9], [152, 52, 15], [70, 92, 5], [118, 40, 7]].map(([x, y, r]) => circ(x, y, r, r <= lim ? 'oa-stock' : 'oa-hole')).join('');
const z2Sil = y => raw('M70 20L50 50V80L70 110H150L170 80V50L150 20Z', 'oa-part') + raw('M50 50H170M50 80H170', 'oa-faint') + raw('M28 ' + y + 'H192', 'oa-guide');
const z2Beam = (d, len) => rr(24, 20, 14, 90, 0, 'oa-holder') + raw('M38 44Q110 44 180 ' + (44 + d) + 'V' + (56 + d) + 'Q110 56 38 56Z', 'oa-part') + arrow(172, 40 + d - len, 172, 40 + d);
const z2Push = pull => rr(24, 30, 14, 70, 0, 'oa-holder') + rr(38, 45, 100, 40, 0, 'oa-part') + raw('M138 45V85', TK) + (pull ? arrow(144, 65, 192, 65) : arrow(192, 65, 144, 65));
const z2Cells = (nx, keep = () => true) => { const ny = Math.round(nx / 2), s = 160 / nx, y0 = 65 - (ny * s) / 2; return rr(16, 24, 14, 82, 0, 'oa-holder') + range(nx * ny, i => { const a = i % nx, b = Math.floor(i / nx); return keep(a, b, nx, ny) ? rr(f(30 + a * s), f(y0 + b * s), f(s), f(s), 0, 'oa-part') : ''; }).join(''); };
const z2Gear = (x, y, z, cls) => { const r = z * 1.1; return circ(x, y, r, cls) + range(z, i => { const a = (TAU * i) / z; return raw('M' + f(x + (r - 4) * Math.cos(a)) + ' ' + f(y + (r - 4) * Math.sin(a)) + 'L' + f(x + (r + 2) * Math.cos(a)) + ' ' + f(y + (r + 2) * Math.sin(a)), 'oa-faint'); }).join('') + circ(x, y, 3.5, 'oa-tool'); };
const z2Gears = (z1, z2, hi = 0) => { const r1 = z1 * 1.1, r2 = z2 * 1.1, x0 = 110 - r1 - r2; return z2Gear(x0 + r1, 65, z1, hi === 0 ? 'oa-cut' : 'oa-part') + z2Gear(x0 + 2 * r1 + r2, 65, z2, hi === 1 ? 'oa-cut' : 'oa-part'); };
const z2Dial = (x, a, cls) => circ(x, 65, 34, cls) + raw('M' + x + ' 65V31', 'oa-faint') + raw('M' + x + ' 65L' + f(x + 34 * Math.sin(a)) + ' ' + f(65 - 34 * Math.cos(a)), 'oa-guide') + circ(x, 65, 3.5, 'oa-tool');
const z2Rack = (r, left = false) => { const w = r * 1.9; return rr(20, 96, 180, 14, 0, 'oa-part') + range(18, i => raw('M' + (25 + i * 10) + ' 96v-4', 'oa-faint')).join('') + circ(110, 94 - r, r, 'oa-cut') + circ(110, 94 - r, 3.5, 'oa-tool') + arrowJ(left ? 110 + w / 2 : 110 - w / 2, left ? 110 - w / 2 : 110 + w / 2, 120); };
const z2Cam = (e, deg = 180) => { const a = (deg * Math.PI) / 180, cx = 110 + e * Math.sin(a), cy = 88 + e * Math.cos(a), R = 26, yt = cy - Math.sqrt(R * R - (110 - cx) * (110 - cx)); return circ(cx, cy, R, 'oa-part') + circ(110, 88, 3.5, 'oa-tool') + rr(102, f(yt - 36), 16, 36, 0, 'oa-cut') + raw('M70 ' + f(yt) + 'H150', 'oa-faint'); };
const z2Lift = dwell => raw('M30 104H190M30 104V24', 'oa-faint') + pl(range(80, (i, t) => [30 + 160 * t, 104 - (t < dwell ? 0 : 34 * (1 - Math.cos(TAU * (t - dwell) / (1 - dwell))))]), TK);
const z2Arm = (dx, a) => { const c = Math.cos(a), s = Math.sin(a); return rr(24, 104, 172, 8, 0, 'oa-holder') + rr(30 + dx, 84, 110, 20, 2, 'oa-part') + pl([[-7, 7], [60, 7], [60, -7], [-7, -7]].map(([x, y]) => [70 + dx + x * c + y * s, 84 - x * s + y * c]), 'oa-cut', true) + circ(70 + dx, 84, 4, 'oa-tool'); };
const z2Jet = on => block() + mill(110, 58, 12, 30) + (on ? raw('M70 14L104 52M150 14L116 52', TK) + raw('M66 8l6 9M154 8l-6 9', 'oa-stylus') : '');
const z2Arc = n => { const p = range(n, (i, t) => [110 - 70 * Math.cos(Math.PI * t), 104 - 70 * Math.sin(Math.PI * t)]); return pl(range(60, (i, t) => [110 - 70 * Math.cos(Math.PI * t), 104 - 70 * Math.sin(Math.PI * t)]), 'oa-faint') + (n > 2 ? pl(p, TK) : raw('M40 104A70 70 0 0 1 180 104', TK)) + p.map(q => circ(q[0], q[1], 3, 'oa-tool')).join(''); };
const z2Form = tool => { const h2 = [[0, 104], [12, 104], [12, 90], [26, 74], [26, 44], [0, 44]]; return tool ? rr(98, 14, 24, 30, 0, 'oa-holder') + pl([...h2.map(([x, y]) => [110 + x, y]), ...h2.slice().reverse().map(([x, y]) => [110 - x, y])], 'oa-tool', true) : raw('M110 12V118', 'oa-axis') + pl(h2.map(([x, y]) => [110 + x, y]), TK); };
const z2Nose = d => rr(30, 104, 160, 16, 0, 'oa-part') + rr(110 - d / 2, 12, d, 44, 0, 'oa-holder') + mill(110, 104, 10, 36);
const RESTX2 = {
  // setup: several parts in one clamping
  'setup|Mehrere Teile in einer Aufspannung': ['Dasselbe Programm bearbeitet mehrere gleiche Teile nacheinander, zum Beispiel in mehreren Schraubstöcken oder auf einer Spannplatte.', onOff[0], () => z2Parts(1), onOff[1], () => z2Parts(3, true)],
  'setup|Lage der Teile': ['Verschiebung: Jedes Teil liegt um X, Y und Z versetzt zum Nullpunkt des ersten. Eigener Nullpunkt: Jedes Teil hat seinen eigenen Nullpunkt an der Maschine, der dort eingemessen wird.', 'Verschiebung vom Nullpunkt', () => z2Parts(3, false, true),
    'Eigener Nullpunkt', () => z2Parts(3, true)],
  // workholding
  'ui|Backenbreite (Schraubstock)': ['Breite der Backen des Schraubstocks. Mit 0 wird die nächste übliche Größe gewählt, die den größten Teil des Rohteils fasst.', 'Schmale Backen', () => z2ViseTop(60), 'Breite Backen', () => z2ViseTop(116)],
  'ui|Spanntiefe (Schraubstock)': ['So hoch greifen die Backen am Rohteil, von seiner Unterseite aus gemessen. Mit 0 wird eine kleine, passende Spanntiefe gewählt.', 'Kleine Spanntiefe', () => z2ViseEnd(8), 'Große Spanntiefe', () => z2ViseEnd(30)],
  'ui|Parallelunterlagen, Höhe (0 = keine)': ['Zwei Leisten unter dem Rohteil, die es im Schraubstock anheben, damit es weiter über die Backen herausschaut.', 'Ohne Unterlagen', () => z2ViseEnd(12), 'Mit Unterlagen', () => z2ViseEnd(12, 28)],
  'ui|Auflage der Pratzen auf dem Rohteil': ['So weit liegen die vier Spannpratzen auf der Oberseite des Rohteils auf. Dieser Bereich kann nicht bearbeitet werden.', 'Kleine Auflage', () => z2Clamps(6), 'Große Auflage', () => z2Clamps(22)],
  // face manager of the 3D operations
  'Absolute Werte anzeigen': ['Die Werte der Flächengruppen sind sonst Zuschläge zum Aufmaß der Operation. Eingeschaltet zeigt die Tabelle das gesamte Aufmaß, das an den Flächen stehen bleibt.', 'Zuschlag der Gruppe', () => z2Stock(116, 128), 'Gesamtes Aufmaß', () => z2Stock(100, 128)],
  'Aktion': ['Was das Werkzeug mit den Flächen der Gruppe tut: bearbeiten, mit Sicherheitsabstand vermeiden, ignorieren, als Boden oder Decke der Bearbeitung nehmen oder als Spannmittel umfahren.', 'Bearbeiten', () => stepP() + raw('M90 40V86', TK) + mill(96, 86, 12, 50),
    'Vermeiden', () => stepP() + rr(90, 40, 16, 46, 0, 'oa-stock') + raw('M90 40V86', 'oa-guide') + mill(112, 86, 12, 50)],
  // contour selection of the 2D operations
  'Auswahlart': ['Womit die Geometrie gewählt wird: Profile einer Skizze oder Kanten und Flächen am Modell – als Kette von Kanten, als Umriss von Flächen, als Tasche oder als Silhouette der Körper.', 'Kette von Kanten', () => plate() + rr(24, 16, 172, 98, 6, TK),
    'Umriss einer Fläche', () => plate() + rr(60, 36, 100, 58, 4, 'oa-cut') + rr(60, 36, 100, 58, 4, TK)],
  'Gleiche Ebene': ['Nimmt zu der angeklickten Fläche alle ebenen Flächen des Körpers dazu, die auf derselben Höhe liegen.', onOff[0], () => plate() + rr(40, 34, 60, 62, 4, 'oa-cut') + rr(120, 34, 60, 62, 4, 'oa-hole'), onOff[1], () => plate() + rr(40, 34, 60, 62, 4, 'oa-cut') + rr(120, 34, 60, 62, 4, 'oa-cut')],
  'Schleifen': ['Welche Umrisse der Auswahl gelten: alle, nur der äußere Rand oder nur die inneren Öffnungen.', 'Alle Schleifen', () => plate() + circ(110, 65, 22, 'oa-hole') + rr(24, 16, 172, 98, 6, TK) + circ(110, 65, 22, TK),
    'Nur äußere Schleifen', () => plate() + circ(110, 65, 22, 'oa-hole') + rr(24, 16, 172, 98, 6, TK)],
  'Seite': ['Auf welcher Seite der Kontur der Fräser läuft. Bei Flächen und Silhouetten heißt „Außen beginnen“: außen um den Umriss und innen in den Öffnungen; „Innen beginnen“ umgekehrt.', 'Außen', () => z2Side(false), 'Innen', () => z2Side(true)],
  'Verlängerung am Ende getrennt': ['Das Ende einer offenen Kontur bekommt eine eigene Verlängerung. Ausgeschaltet gilt die tangentiale Verlängerung für Anfang und Ende.', onOff[0], () => z2Open(24, 24), onOff[1], () => z2Open(24, 6)],
  'Verlängerung am Ende': ['Um dieses Maß läuft die Bahn am Ende der offenen Kontur geradeaus weiter. Am Anfang gilt die tangentiale Verlängerung.', 'Kurz', () => z2Open(24, 4), 'Lang', () => z2Open(24, 40)],
  'Werkstoff': ['Werkstoff, für den der Rechner Drehzahl, Vorschub und Zustellung vorschlägt. Vorgabe ist der Werkstoff des Rohteils im Setup.', 'Aluminium', () => z2Marks(16), 'Stahl', () => z2Marks(7)],
  // hole recognition
  'ui|Vorher anbohren (NC-Anbohrer)': ['Vor dem Bohren setzt ein NC-Anbohrer an jeder Bohrung eine kleine Zentrierung. Der Bohrer verläuft dann nicht, und die Bohrung bekommt eine kleine Fase.', onOff[0], () => blockS() + drill(110, 30, 14, 16),
    onOff[1], () => blockS() + raw('M100 30L110 40L120 30Z', 'oa-hole') + drill(110, 26, 20, 12)],
  'ui|Senkungen fräsen': ['Zylindrische Senkungen über den Bohrungen bekommen eine eigene Operation, die sie als Kreistasche ausfräst.', onOff[0], () => holeS(16, 84), onOff[1], () => holeS(16, 84, 40, 24) + mill(120, 54, 14, 34)],
  'ui|Bohrungen anfasen (Fasenfräser)': ['Nach dem Bohren bricht ein Fasenfräser die Kante am Rand jeder Bohrung.', onOff[0], () => holeS(16, 84), onOff[1], () => blockS() + raw('M96 30L102 36V114H118V36L124 30Z', 'oa-hole')],
  // form tool, template library, replace tool
  'ui|Profilskizze': ['Die Skizze mit der Schneidkante des Fräsers: die rechte Hälfte, die Y-Achse der Skizze ist die Werkzeugachse, die Spitze liegt unten.', 'Skizze', () => z2Form(false), 'Formfräser', () => z2Form(true)],
  'ui|Werkstoff': ['Der Werkstoff, aus dem das Teil besteht. Nach ihm richten sich die Werte, die an dieser Stelle berechnet oder eingetragen werden – Schnittdaten, Steifigkeit oder die Angabe auf der Zeichnung.', 'Aluminium', () => box3(-30, -30, -20, 60, 60, 40),
    'Stahl', () => box3(-30, -30, -20, 60, 60, 40, 0, 'oa-side2')],
  'ui|Ersetzen': ['Das Werkzeug, das aus den Operationen herausgenommen wird. Zur Wahl stehen die Werkzeuge, die mindestens eine Operation verwendet.', 'Vorher', () => z2Ops('oa-holder', 2), 'Nachher', () => z2Ops('oa-cut', 2)],
  'ui|Durch': ['Das Werkzeug, das an die Stelle des bisherigen tritt. Die Bahnen werden mit ihm neu berechnet.', 'Kleineres Werkzeug', () => plate() + rr(44, 28, 132, 74, 7, 'oa-cut') + top(51, 65, 7), 'Größeres Werkzeug', () => plate() + rr(44, 28, 132, 74, 18, 'oa-cut') + top(62, 65, 18)],
  'ui|In': ['Die Setups, in denen das Werkzeug ersetzt wird: alle oder nur eines.', 'Ein Setup', () => z2Setups(false), 'Alle Setups', () => z2Setups(true)],
  'ui|Schnittdaten des neuen Werkzeugs': ['Die Operationen übernehmen Drehzahl und Vorschub des neuen Werkzeugs. Ausgeschaltet behalten sie ihre eigenen Werte.', onOff[0], () => z2Marks(8), onOff[1], () => z2Marks(15)],
  // machine library
  'ui|Postprozessor': ['Der Postprozessor schreibt die Bahnen als NC-Programm in der Schreibweise einer bestimmten Steuerung.', 'ISO-Code', () => z2One('G1 X10 Y5'), 'Klartext', () => z2One('L X+10 Y+5')],
  'ui|Min. Drehzahl': ['Kleinste Drehzahl der Spindel. Der Schnittdaten-Rechner geht nicht darunter, und die Prüfung meldet Werkzeuge mit kleinerer Drehzahl.', 'Niedriges Minimum', () => z2Gauge(0.05, 0.8), 'Hohes Minimum', () => z2Gauge(0.4, 0.8)],
  'ui|Max. Drehzahl': ['Größte Drehzahl der Spindel. Der Schnittdaten-Rechner und das NC-Programm bleiben darunter; höhere Drehzahlen werden gemeldet und begrenzt.', 'Niedriges Maximum', () => z2Gauge(0.05, 0.5), 'Hohes Maximum', () => z2Gauge(0.05, 0.95)],
  'ui|Max. Vorschub': ['Größter Vorschub, den die Maschine im Schnitt fährt. Die Prüfung meldet Werkzeuge, deren Vorschub darüber liegt.', 'Kleiner Vorschub', () => plate() + raw('M40 65H180') + top(40, 65, 8) + arrow(56, 46, 96, 46), 'Großer Vorschub', () => plate() + raw('M40 65H180') + top(40, 65, 8) + arrow(56, 46, 170, 46)],
  'ui|Eilgang': ['Geschwindigkeit der Bewegungen ohne Schnitt. Aus ihr wird die Laufzeit des Programms berechnet.', 'Langsamer Eilgang', () => block() + rapid('M40 34H180') + mill(40, 34, 10, 14) + arrow(60, 22, 96, 22), 'Schneller Eilgang', () => block() + rapid('M40 34H180') + mill(40, 34, 10, 14) + arrow(60, 22, 176, 22)],
  'ui|Kinematik': ['Welche Dreh- und Schwenkachsen die Maschine hat: keine, eine vierte Achse um X oder zwei Achsen für fünf Seiten. Die NC-Prüfung rechnet damit die Achswinkel geschwenkter Setups nach.', '3 Achsen', () => z2Table(0), 'Schwenktisch', () => z2Table(-0.5)],
  'ui|Tisch-Radius': ['Radius des Drehtischs. Die NC-Prüfung meldet, wenn Werkzeug, Halter oder Spindelnase bei geschwenktem Setup in den Tisch fahren.', 'Kleiner Tisch', () => circ(110, 65, 34, 'oa-side') + rr(90, 50, 40, 30, 0, 'oa-part'), 'Großer Tisch', () => circ(110, 65, 58, 'oa-side') + rr(90, 50, 40, 30, 0, 'oa-part')],
  'ui|Spindelnasen-Ø': ['Durchmesser der Spindelnase über dem Werkzeughalter. Die NC-Prüfung rechnet sie bei geschwenkten Setups als Störkörper gegen den Tisch mit.', 'Schlanke Spindelnase', () => z2Nose(40), 'Breite Spindelnase', () => z2Nose(120)],
  'ui|Werkzeugwechsel': ['Manuell: Das Werkzeug wird von Hand gewechselt. Automatisch: Die Maschine holt es aus dem Magazin. Danach richten sich die Wechselzeit in der Laufzeit und die Prüfung der Werkzeugnummern.', 'Manuell', () => block() + mill(110, 58, 12, 30),
    'Automatisch', () => z2Mag(8)],
  'ui|Magazinplätze': ['Anzahl der Plätze im Werkzeugmagazin. Die Prüfung meldet Werkzeugnummern, die größer sind.', 'Wenige Plätze', () => z2Mag(6), 'Viele Plätze', () => z2Mag(16)],
  // post processor: editor and NC program
  'ui|Nullen am Ende kürzen': ['Nullen am Ende der Nachkommastellen werden weggelassen. Das Programm wird kürzer, die Werte bleiben gleich.', onOff[0], () => z2One('X10.500'), onOff[1], () => z2One('X10.5')],
  'ui|Dezimalpunkt immer (X10.)': ['Auch ganze Zahlen bekommen einen Dezimalpunkt. Manche Steuerungen lesen eine Zahl ohne Punkt als Tausendstel.', onOff[0], () => z2One('X10'), onOff[1], () => z2One('X10.')],
  'ui|Vorzeichen immer (+)': ['Auch positive Werte bekommen ein Vorzeichen, wie es Klartext-Steuerungen schreiben.', onOff[0], () => z2One('X10'), onOff[1], () => z2One('X+10')],
  'ui|Modale G-Codes (G1 nicht wiederholen)': ['Ein Wegbefehl wie G1 gilt weiter, bis ein anderer kommt, und wird deshalb in den folgenden Sätzen weggelassen. Ausgeschaltet steht er in jedem Satz.', onOff[0], () => z2Two('G1 X10', 'G1 X20'), onOff[1], () => z2Two('G1 X10', 'X20')],
  'ui|F nach Eilgang erneut ausgeben': ['Nach jedem Eilgang steht der Vorschub im nächsten Schnittsatz noch einmal, auch wenn er sich nicht geändert hat.', onOff[0], () => z2Two('G0 X5', 'G1 X9'), onOff[1], () => z2Two('G0 X5', 'G1 X9 F80')],
  'ui|Achsen je Operation neu ausgeben': ['Am Anfang jeder Operation stehen Wegbefehl, alle Achsen und der Vorschub erneut im Programm, auch wenn sie sich nicht geändert haben. So lässt sich an jeder Operation neu einsteigen.', onOff[0], () => z2One('Y5'), onOff[1], () => z2One('G1 X20 Y5 F80', 1.5)],
  'ui|Nur ASCII-Zeichen': ['In Kommentaren werden Umlaute und Sonderzeichen ersetzt (ä wird ae, Ø wird D), weil viele Steuerungen sie nicht lesen können.', onOff[0], () => z2One('Ø8'), onOff[1], () => z2One('D8')],
  'ui|Satznummern': ['Jeder Satz des Programms beginnt mit einer laufenden Nummer. Manche Steuerungen verlangen sie; sie hilft auch, eine Stelle im Programm wiederzufinden.', onOff[0], () => z2One('G1 X10'), onOff[1], () => z2One('N10 G1 X10', 1.7)],
  'ui|Kühlmittel (M8)': ['Operationen und Werkzeuge ohne eigene Angabe zum Kühlmittel laufen mit Kühlmittel. Ausgeschaltet bleibt es bei ihnen aus.', onOff[0], () => z2Jet(false), onOff[1], () => z2Jet(true)],
  'ui|Kreisbögen (G2/G3, CC/C)': ['Bahnstücke, die auf einem Kreis liegen, werden als Kreisbogen ausgegeben statt als viele kurze Geraden. Das Programm wird kürzer und die Maschine läuft ruhiger.', onOff[0], () => z2Arc(9), onOff[1], () => z2Arc(2)],
  'ui|Bohrzyklen': ['Bohrungen werden als Zyklus der Steuerung ausgegeben: ein Satz für den Zyklus, dann nur noch die Positionen. Ausgeschaltet steht jede Bewegung einzeln im Programm.', onOff[0], () => z2Two('G1 Z-9', 'G0 Z5'), onOff[1], () => z2Two('G81 Z-9', 'X20 Y5')],
  // sketch corner, simplify, silhouette
  'ui|Fasenabstand': ['Breite der Fase, von der Ecke aus gemessen.', 'Kleiner Abstand', () => corner2(12, false), 'Großer Abstand', () => corner2(40, false)],
  'ui|Bohrungen bis Durchmesser': ['Alle runden Bohrungen bis zu diesem Durchmesser werden geschlossen. Größere bleiben, wie sie sind.', 'Kleiner Durchmesser', () => z2HoleSet(6), 'Großer Durchmesser', () => z2HoleSet(10)],
  'ui|Blickrichtung': ['Die Richtung, aus der die Silhouette gesehen wird. Der Körper wird quer dazu in zwei Körper geteilt, wie die Hälften einer zweiteiligen Form.', 'Z', () => box3(-30, -30, -26, 60, 60, 22) + box3(-30, -30, 4, 60, 60, 22),
    'X', () => box3(-36, -30, -20, 30, 60, 40) + box3(6, -30, -20, 30, 60, 40)],
  'ui|Trennebene im ebenen Bereich': ['Hat der Körper rundum ein Stück senkrechter Wand, kann die Trennebene an dessen oberem Rand, in der Mitte oder am unteren Rand liegen.', 'Oben', () => z2Sil(50), 'Unten', () => z2Sil(80)],
  // strength check and shape optimisation
  'ui|Kraft': ['Größe der Kraft, die auf die angeklickte Fläche wirkt. Sie verteilt sich gleichmäßig über die Fläche.', 'Kleine Kraft', () => z2Beam(6, 16), 'Große Kraft', () => z2Beam(30, 34)],
  'ui|Richtung der Kraft': ['Wohin die Kraft zeigt: senkrecht auf die Fläche (drücken), von ihr weg (ziehen) oder entlang einer Achse.', 'Drücken', () => z2Push(false), 'Ziehen', () => z2Push(true)],
  'ui|Material, das bleiben darf': ['Anteil des Körpers, aus dem die Formoptimierung die steifste Form sucht. Der Rest wird weggenommen.', 'Kleiner Anteil', () => z2Cells(12, (a, b, nx, ny) => b === 0 || b === ny - 1 || (a + b) % 5 === 0), 'Großer Anteil', () => z2Cells(12, (a, b) => !(b > 1 && b < 4 && a % 3 === 1))],
  'ui|Würfel entlang der längsten Seite': ['Feinheit der Rechnung: In so viele Würfel wird die längste Seite des Körpers geteilt. Mehr Würfel erfassen dünne Wände und Rundungen besser, rechnen aber deutlich länger.', 'Wenige Würfel', () => z2Cells(6), 'Viele Würfel', () => z2Cells(16)],
  // joints and their links
  'joint|Komponente': ['Der Körper, den das Gelenk bewegt.', 'Ausgangslage', () => armJ(0), 'Bewegt', () => armJ(0.8) + raw('M118 84A48 48 0 0 0 104 50', 'oa-guide')],
  'joint|Bezug (Eltern)': ['Der Körper, gegen den sich die Komponente bewegt. Bewegt sich der Bezug selbst, geht die Komponente mit. „Ursprung“ heißt: gegen den festen Raum.', 'Bezug steht', () => z2Arm(0, 0.6), 'Bezug bewegt sich', () => z2Arm(44, 0.6) + arrowJ(40, 68, 68)],
  'joint|Gegenläufig': ['Kehrt die Richtung um, in die das folgende Gelenk läuft.', onOff[0], () => z2Rack(22), onOff[1], () => z2Rack(22, true)],
  'joint|Zähne treibendes Rad': ['Zähnezahl des Rads am treibenden Gelenk. Aus beiden Zähnezahlen ergibt sich die Übersetzung.', 'Wenige Zähne', () => z2Gears(14, 36), 'Viele Zähne', () => z2Gears(28, 28)],
  'joint|Zähne getriebenes Rad': ['Zähnezahl des Rads an diesem Gelenk. Je mehr Zähne es gegenüber dem treibenden Rad hat, desto langsamer dreht es.', 'Wenige Zähne', () => z2Gears(30, 16, 1), 'Viele Zähne', () => z2Gears(16, 38, 1)],
  'joint|Übersetzung': ['Um wie viel sich dieses Gelenk bewegt, wenn sich das treibende um eine Einheit bewegt. Negative Werte laufen gegenläufig.', 'Übersetzung 1', () => z2Dial(62, 0.7, 'oa-cut') + z2Dial(158, 0.7, 'oa-part'), 'Übersetzung 2', () => z2Dial(62, 0.7, 'oa-cut') + z2Dial(158, 1.4, 'oa-part')],
  'joint|Teilkreisdurchmesser Ritzel': ['Durchmesser, auf dem das Ritzel auf der Zahnstange abrollt. Eine Umdrehung schiebt die Zahnstange um π mal diesen Durchmesser.', 'Kleines Ritzel', () => z2Rack(16), 'Großes Ritzel', () => z2Rack(38)],
  'joint|Exzentrizität': ['Abstand der Nockenmitte von der Drehachse. Der Stößel hebt sich um das Doppelte dieses Maßes.', 'Kleine Exzentrizität', () => z2Cam(4), 'Große Exzentrizität', () => z2Cam(16)],
  'joint|Phase': ['Verdreht den Nocken auf seiner Welle: Der Hub beginnt um diesen Winkel früher.', '0°', () => z2Cam(14, 0), '90°', () => z2Cam(14, 90)],
  'joint|Rast (Anteil)': ['Anteil der Umdrehung, in dem der Stößel unten stehen bleibt (0 bis 0,95). Der Hub drängt sich in den Rest der Umdrehung.', 'Ohne Rast', () => z2Lift(0), 'Mit Rast', () => z2Lift(0.45)],
  'ui|Treibendes Gelenk': ['Das Gelenk, das die Bewegung vorgibt.', 'Treibendes Gelenk', () => z2Gears(20, 34, 0), 'Folgendes Gelenk', () => z2Gears(20, 34, 1)],
  'ui|Folgendes Gelenk': ['Das Gelenk, das sich mit dem treibenden mitbewegt. Es lässt sich danach nicht mehr für sich verstellen.', 'Folgendes Gelenk', () => z2Gears(20, 34, 1), 'Treibendes Gelenk', () => z2Gears(20, 34, 0)],
  'ui|Zähne treibendes Rad': ['Zähnezahl des Rads am treibenden Gelenk. Aus beiden Zähnezahlen ergibt sich die Übersetzung.', 'Wenige Zähne', () => z2Gears(14, 36), 'Viele Zähne', () => z2Gears(28, 28)],
  'ui|Zähne folgendes Rad': ['Zähnezahl des Rads am folgenden Gelenk. Je mehr Zähne es gegenüber dem treibenden Rad hat, desto langsamer dreht es.', 'Wenige Zähne', () => z2Gears(30, 16, 1), 'Viele Zähne', () => z2Gears(16, 38, 1)],
  'ui|Teilkreisdurchmesser Ritzel': ['Durchmesser, auf dem das Ritzel auf der Zahnstange abrollt. Eine Umdrehung schiebt die Zahnstange um π mal diesen Durchmesser.', 'Kleines Ritzel', () => z2Rack(16), 'Großes Ritzel', () => z2Rack(38)],
  'ui|Exzentrizität': ['Abstand der Nockenmitte von der Drehachse. Der Stößel hebt sich um das Doppelte dieses Maßes.', 'Kleine Exzentrizität', () => z2Cam(4), 'Große Exzentrizität', () => z2Cam(16)],
  'ui|Übersetzung': ['Um wie viel sich das folgende Gelenk bewegt, wenn sich das treibende um eine Einheit bewegt. Negative Werte laufen gegenläufig.', 'Übersetzung 1', () => z2Dial(62, 0.7, 'oa-cut') + z2Dial(158, 0.7, 'oa-part'), 'Übersetzung 2', () => z2Dial(62, 0.7, 'oa-cut') + z2Dial(158, 1.4, 'oa-part')],
};

// ---- outside the big dialogs: motion, compare, look of the view, drawing sheet, sketch commands, filing, arranging for print ----
const z3Ln = (d, w, cls = 'oa-part') => `<path class="${cls}" style="fill:none;stroke-width:${w}" d="${d}"/>`;
const z3Num = (cx, cy, w = 20, cls = 'oa-side2') => rr(f(cx - w / 2), cy - 4, w, 8, 1, cls); // a dimension number, as a bar
const z3Dim = (x0, x1, y) => dimHh(y, x0, x1) + z3Num((x0 + x1) / 2, y - 10);
const z3DimN = extra => rr(50, 78, 120, 36, 0, 'oa-part') + dimHh(56, 50, 170) + extra; // a part with one dimension, the number at (110, 44)
const z3Dig = (x, y, n) => range(n, i => rr(x + i * 8, y - 5, 6, 10, 1, 'oa-side2')).join('');
const z3Hat = (x0, x1, y0 = 34, y1 = 96) => range(Math.ceil((x1 - x0 + y1 - y0) / 9), i => diag(x0 + y0 + 6 + i * 9, x0, y0, x1, y1)).join('');
const z3Sheet = inner => rr(20, 10, 180, 110, 0, 'oa-hole') + rr(140, 100, 60, 20, 0, 'oa-part') + inner;
const z3Arm = a => armJ(a) + raw('M118 84A48 48 0 0 0 ' + f(70 + 48 * Math.cos(a)) + ' ' + f(84 - 48 * Math.sin(a)), 'oa-guide');
const z3Box = (c1 = 'oa-side', c2 = 'oa-side2', c3 = 'oa-part') => pl([ip(-30, 30, -10), ip(30, 30, -10), ip(30, 30, 30), ip(-30, 30, 30)], c1, true)
  + pl([ip(30, -30, -10), ip(30, 30, -10), ip(30, 30, 30), ip(30, -30, 30)], c2, true) + pl([ip(-30, -30, 30), ip(30, -30, 30), ip(30, 30, 30), ip(-30, 30, 30)], c3, true);
const z3Edg = all => pl([ip(-30, -30, 30), ip(30, -30, 30), ip(30, 30, 30), ip(-30, 30, 30)], 'oa-path', true) + pl([ip(-30, 30, 30), ip(-30, 30, -10), ip(30, 30, -10), ip(30, -30, -10), ip(30, -30, 30)])
  + pl([ip(30, 30, 30), ip(30, 30, -10)]) + (all ? pl([ip(-30, 30, -10), ip(-30, -30, -10), ip(30, -30, -10)]) + pl([ip(-30, -30, -10), ip(-30, -30, 30)]) : '');
const z3Cam = k => rr(50, 70, 120, 40, 0, 'oa-side') + pl([[50, 70], [170, 70], [170 - k, 34], [50 + k, 34]], 'oa-part', true);
const z3Mv = (dx, dy) => rr(40, 70, 50, 34, 3, 'oa-stock') + rr(40 + dx, 70 - dy, 50, 34, 3, 'oa-part') + arrow(65, 87, 65 + dx, 87 - dy);
const z3Sc = (px, py) => rr(px + (80 - px) * 1.5, py + (45 - py) * 1.5, 90, 60, 0, 'oa-part') + rr(80, 45, 60, 40, 0, 'oa-stock') + pt(px, py);
const z3Grid = (nx, ny, sx, sy) => range(nx * ny, i => rr(36 + (i % nx) * sx, 92 - Math.floor(i / nx) * sy, 14, 14, 2, i ? 'oa-part' : 'oa-cut')).join('');
const z3Word = (n, s) => raw('M30 86H190', 'oa-axis') + range(n, i => rr(f(40 + i * s * 0.85), 86 - s, f(s * 0.6), s, 1, 'oa-cut')).join('');
const z3Tree = rows => rows.map(([ind, folder], i) => rr(40 + ind * 20, 18 + i * 25, folder ? 70 : 110, 17, 2, folder ? 'oa-side2' : 'oa-cut') + (ind ? raw('M' + (30 + ind * 20) + ' ' + (10 + i * 25) + 'V' + (26.5 + i * 25) + 'H' + (40 + ind * 20), 'oa-faint') : '')).join('');
const z3AB = (ca, cb, aTop) => { const a = circ(86, 65, 40, ca), b = rr(100, 36, 86, 58, 0, cb); return aTop ? b + a : a + b; };
const z3Kink = groups => { const P = [[30, 104], [90, 104], ...range(4, i => [90 + 40 * Math.sin((i + 1) * Math.PI / 8), 64 + 40 * Math.cos((i + 1) * Math.PI / 8)]), [130, 30], [190, 30]]; let at = 0;
  return groups.map((n, g) => { const seg = P.slice(at, at + n + 1); at += n; return pl(seg, ['oa-path oa-thick', 'oa-guide', 'oa-stylus'][g % 3]); }).join(''); };
const z3Bed = (x, y, w, hh, parts, cls = 'oa-stock') => rr(x, y, w, hh, 3, cls) + parts.map(q => rr(q[0], q[1], q[2], q[3], 2, q[4] || 'oa-part')).join('');
const z3Poly = n => { const P = range(n, (i, t) => [30 + 160 * t, 104 - 76 * Math.sin(Math.PI * t)]); return pl(P) + P.map(p => circ(p[0], p[1], 2.2, 'oa-tool')).join(''); };
const z3Det = (R, d) => raw('M20 104V54H76V76H104V104Z', 'oa-part') + circ(76, 76, 9, 'oa-path') + circ(158, 65, R, 'oa-hole') + z3Ln(d, 1.4);
const RESTX3 = {
  // movement of the joints
  'ui|Gelenk': ['Das Gelenk, das bewegt wird. Zur Wahl stehen alle beweglichen Gelenke, die nicht einem anderen Gelenk folgen.', 'Drehgelenk', () => z3Arm(0.7), 'Schiebegelenk', () => slideJ(60) + arrowJ(112, 160, 73)],
  'ui|Zielwert': ['Der Wert, an dem das Gelenk ankommt: Grad bei einem Drehgelenk, Millimeter bei einem Schiebegelenk. Das Gelenk bleibt danach auf diesem Wert stehen.', 'Kleiner Zielwert', () => z3Arm(0.35), 'Großer Zielwert', () => z3Arm(1.3)],
  'ui|Dauer': ['Zeit in Sekunden, die das Gelenk für den Weg zum Zielwert braucht. Es läuft weich an und bremst am Ende weich ab.', 'Kurze Dauer: schnell',
    () => z3Arm(1.2) + range(4, (i, t) => circ(70 + 80 * Math.cos(1.2 * t), 84 - 80 * Math.sin(1.2 * t), 2.6, 'oa-tool')).join(''), 'Lange Dauer: langsam', () => z3Arm(1.2) + range(13, (i, t) => circ(70 + 80 * Math.cos(1.2 * t), 84 - 80 * Math.sin(1.2 * t), 2.6, 'oa-tool')).join('')],
  // compare, rules, material, checkpoints, views
  'ui|Körper A': ['Der erste der beiden Körper, die verglichen werden. Das Ergebnis nennt das gemeinsame Volumen und das Volumen, das nur A oder nur B hat.', 'Körper A', () => z3AB('oa-cut', 'oa-part', true), 'Nur in A', () => z3AB('oa-cut', 'oa-hole', false)],
  'ui|Körper B': ['Der zweite der beiden Körper, die verglichen werden. Liegt nichts nur in A und nichts nur in B, sind die Körper deckungsgleich.', 'Körper B', () => z3AB('oa-part', 'oa-cut', false), 'Nur in B', () => z3AB('oa-hole', 'oa-cut', true)],
  'ui|Regel': ['Die Kunststoffregel, die die angehakten Körper bekommen. Sie gibt Wandstärke, Formschräge, Mindestradius und die Verhältnisse für Rippen und Dome vor; „– keine –“ nimmt die Regel wieder weg.', 'Regel mit dünner Wand',
    () => raw('M40 28H47V105H173V28H180V112H40Z', 'oa-part'), 'Regel mit dicker Wand', () => raw('M40 28H58V94H162V28H180V112H40Z', 'oa-part')],
  'ui|Prüfpunkt': ['Ein gespeicherter Stand des Designs mit Name und Zeitpunkt. Wiederherstellen setzt das Design auf diesen Stand zurück; mit Rückgängig kommt der jetzige Stand wieder.', 'Jetziger Stand',
    () => z3Box() + quad3(-12, -12, 24, 24, 30, 'oa-hole'), 'Stand des Prüfpunkts', () => z3Box()],
  'ui|Ansicht': ['Eine gespeicherte Blickrichtung mit eigenem Namen. Sie lässt sich jederzeit wieder anzeigen, umbenennen, auf den jetzigen Blick aktualisieren oder löschen.', 'Schräg von oben', () => z3Box(), 'Von vorn', () => rr(66, 36, 88, 58, 0, 'oa-side')],
  // how the workpiece is shown
  'ui|Darstellung': ['Wie die Körper gezeichnet werden: schattiert mit oder ohne Kanten, mit gestrichelten verdeckten Kanten, durchscheinend oder nur als Drahtmodell aus Kanten.', 'Schattiert mit Kanten', () => z3Box(), 'Drahtmodell', () => z3Edg(true)],
  'ui|Körperfarbe': ['Farbe aller Körper, die kein eigenes Aussehen und kein Material haben. „Standard“ nimmt wieder die Farbe des Farbschemas.', 'Standard', () => z3Box(), 'Eigene Farbe', () => z3Box('oa-cut', 'oa-cut', 'oa-cut')],
  'ui|Oberfläche': ['Wie stark die Körper glänzen und die Umgebung spiegeln. Matt zeigt die Form ruhig, glänzend wirkt wie poliertes Metall.', 'Matt', () => circ(110, 65, 44, 'oa-side'), 'Glänzend',
    () => circ(110, 65, 44, 'oa-side') + '<ellipse class="oa-hole" cx="94" cy="46" rx="14" ry="8" transform="rotate(-30 94 46)"/>'],
  'ui|Kantenfarbe': ['Farbe, in der die Kanten der Körper in der Ansicht gezeichnet werden. Automatisch passt sie an das Farbschema an.', 'Unauffällige Kanten', () => z3Box(), 'Kräftige Kanten', () => z3Box() + z3Edg(false)],
  'ui|Kamera': ['Perspektive: Entferntes erscheint kleiner, wie mit dem Auge gesehen. Orthogonal: ohne Perspektive, gleiche Maße wirken überall gleich groß.', 'Perspektive', () => z3Cam(24), 'Orthogonal', () => z3Cam(0)],
  'ui|Blickwinkel': ['Öffnungswinkel der Kamera bei Perspektive. Ein kleiner Winkel wirkt fast ohne Perspektive, ein großer verzerrt stärker.', 'Kleiner Winkel', () => z3Cam(9), 'Großer Winkel', () => z3Cam(40)],
  'ui|Schnittverlauf': ['Vollschnitt: Das Teil ist über die ganze Breite aufgeschnitten. Halbschnitt: nur die rechte Hälfte, links bleibt die Ansicht von außen. Abgesetzt: Die Schnittebene springt an einer Stelle auf eine zweite Lage.', 'Vollschnitt',
    () => rr(40, 34, 140, 62, 0, 'oa-part') + rr(96, 34, 28, 62, 0, 'oa-hole') + z3Hat(40, 96) + z3Hat(124, 180), 'Halbschnitt',
    () => rr(40, 34, 140, 62, 0, 'oa-part') + rr(110, 34, 14, 62, 0, 'oa-hole') + raw('M96 34V96', 'oa-stock') + z3Hat(124, 180) + raw('M110 24V106', 'oa-axis')],
  'ui|Schnittlage Y rechts': ['Beim abgesetzten Schnitt die Lage der Schnittebene rechts vom Sprung, in Y gemessen. Leer gelassen wählt das Programm sie selbst.', 'Rechts durch die Bohrung',
    () => plate() + holes2([[64, 44], [156, 88]]) + raw('M14 44H110V88H206', 'oa-guide'), 'Rechts neben der Bohrung', () => plate() + holes2([[64, 44], [156, 88]]) + raw('M14 44H110V66H206', 'oa-guide')],
  'ui|Schnittlage X': ['Lage der Schnittebene für die Seitenansicht, in X gemessen. Leer gelassen wählt das Programm sie selbst; liegt sie außerhalb des Teils, entfällt der Schnitt.', 'Kleiner Wert',
    () => plate() + holes2([[64, 44], [156, 88]]) + raw('M64 6V124', 'oa-guide'), 'Großer Wert', () => plate() + holes2([[64, 44], [156, 88]]) + raw('M156 6V124', 'oa-guide')],
  'ui|Abwicklung (Blech)': ['Setzt zusätzlich die Abwicklung des Blechteils auf das Blatt: den flachen Zuschnitt mit den Biegelinien.', onOff[0], () => z3Sheet(raw('M44 84V36H52V76H92V84Z', 'oa-part')),
    onOff[1], () => z3Sheet(raw('M44 84V36H52V76H92V84Z', 'oa-part') + rr(108, 22, 76, 34, 0, 'oa-part') + raw('M146 22V56', 'oa-axis'))],
  'ui|Bemaßung': ['Trägt die Hauptmaße des Teils von selbst in die Ansichten ein. Ausgeschaltet stehen nur die eigenen Maße auf dem Blatt.', onOff[0], () => rr(50, 46, 120, 56, 0, 'oa-part') + circ(110, 74, 12, 'oa-hole'),
    onOff[1], () => rr(50, 46, 120, 56, 0, 'oa-part') + circ(110, 74, 12, 'oa-hole') + z3Dim(50, 170, 30) + dimV(186, 46, 102)],
  'ui|Mittellinien': ['Zeichnet die Mittellinien von Bohrungen und runden Formen als Strichpunktlinien ein.', onOff[0], () => rr(50, 30, 120, 70, 0, 'oa-part') + circ(110, 65, 18, 'oa-hole'),
    onOff[1], () => rr(50, 30, 120, 70, 0, 'oa-part') + circ(110, 65, 18, 'oa-hole') + raw('M110 38V92M83 65H137', 'oa-axis')],
  'ui|Sichtbare Kanten': ['Strichbreite der sichtbaren Kanten auf dem Blatt, in Millimetern. Üblich ist die breiteste Linie der Zeichnung.', 'Schmale Linie', () => z3Ln('M50 36H170V96H50Z', 1.1) + raw('M92 36V96M128 36V96', 'oa-stock'),
    'Breite Linie', () => z3Ln('M50 36H170V96H50Z', 3.4) + raw('M92 36V96M128 36V96', 'oa-stock')],
  'ui|Maßpfeile': ['Form der Enden der Maßlinien: gefüllter Pfeil, offener Pfeil, Schrägstrich oder Punkt.', 'Gefüllter Pfeil',
    () => z3DimN(pl([[50, 56], [63, 51.5], [63, 60.5]], 'oa-holder', true) + pl([[170, 56], [157, 51.5], [157, 60.5]], 'oa-holder', true)), 'Schrägstrich', () => z3DimN(raw('M44 62L56 50M164 62L176 50', 'oa-path oa-thick'))],
  'ui|Maße und Mittellinien': ['Strichbreite der dünnen Linien auf dem Blatt: Maßlinien, Maßhilfslinien und Mittellinien.', 'Schmale Linie',
    () => rr(50, 60, 120, 50, 0, 'oa-part') + z3Ln('M50 24V54M170 24V54M50 34H170M110 52V118', 0.8, 'oa-path'), 'Breite Linie', () => rr(50, 60, 120, 50, 0, 'oa-part') + z3Ln('M50 24V54M170 24V54M50 34H170M110 52V118', 2.6, 'oa-path')],
  'ui|Allgemeintoleranz': ['Toleranzklasse nach ISO 2768 für alle Maße ohne eigene Toleranz: fein, mittel, grob oder sehr grob. Der Prüfplan rechnet Höchst- und Mindestmaß damit aus.', 'Fein: enges Feld',
    () => rr(40, 61, 140, 8, 0, 'oa-cut') + raw('M26 65H194', 'oa-axis'), 'Grob: weites Feld', () => rr(40, 45, 140, 40, 0, 'oa-cut') + raw('M26 65H194', 'oa-axis')],
  'ui|Prüfnummern': ['Gibt den eigenen Maßen und Toleranzrahmen eine Nummer im Kreis – allen oder nur denen mit eigener Toleranz. Der Prüfplan listet sie unter diesen Nummern auf.', 'Ohne Nummern',
    () => rr(50, 60, 120, 50, 0, 'oa-part') + z3Dim(50, 170, 44) + dimV(186, 60, 110), 'Mit Nummern', () => rr(50, 60, 120, 50, 0, 'oa-part') + z3Dim(50, 170, 44) + dimV(186, 60, 110) + circ(134, 31, 7, 'oa-path') + circ(200, 85, 7, 'oa-path')],
  // drawing: properties of one dimension
  'ui|Text vor der Zahl': ['Ein Zusatz vor der Maßzahl, zum Beispiel das Durchmesserzeichen, „4×“ für vier gleiche Stellen oder „S“ für eine Schlüsselweite.', 'Nur die Zahl', () => z3DimN(z3Num(110, 44)),
    'Mit Zeichen davor', () => z3DimN(z3Num(118, 44) + circ(96, 44, 5, 'oa-path') + raw('M91 51L101 37'))],
  'ui|Nachkommastellen': ['Auf wie viele Stellen hinter dem Komma die Zahl geschrieben wird.', 'Eine Stelle', () => z3DimN(z3Dig(94, 44, 2) + circ(111.5, 48, 1.2, 'oa-side2') + z3Dig(115, 44, 1)),
    'Drei Stellen', () => z3DimN(z3Dig(86, 44, 2) + circ(103.5, 48, 1.2, 'oa-side2') + z3Dig(107, 44, 3))],
  'ui|Eigener Text': ['Ein eigener Text an Stelle der Maßzahl. „{value}“ darin steht für die gemessene Zahl, so lässt sich ein Wort an die Zahl anhängen.', 'Maßzahl', () => z3DimN(z3Num(110, 44)),
    'Zahl mit Text', () => z3DimN(z3Num(94, 44) + z3Num(126, 44, 34, 'oa-cut'))],
  'ui|Grenzmaße statt Abmaße': ['Statt Nennmaß mit oberem und unterem Abmaß stehen das größte und das kleinste zulässige Maß übereinander.', 'Nennmaß mit Abmaßen',
    () => z3DimN(z3Num(102, 44) + rr(116, 36, 12, 5, 1, 'oa-side2') + rr(116, 44, 12, 5, 1, 'oa-side2')), 'Grenzmaße', () => z3DimN(rr(97, 32, 26, 8, 1, 'oa-side2') + rr(97, 43, 26, 8, 1, 'oa-side2'))],
  'ui|Hilfsmaß (in Klammern)': ['Setzt die Maßzahl in Klammern: Das Maß dient nur zur Information und wird nicht geprüft.', onOff[0], () => z3DimN(z3Num(110, 44)), onOff[1], () => z3DimN(z3Num(110, 44) + raw('M96 35Q90 44 96 53M124 35Q130 44 124 53'))],
  'ui|Theoretisch genaues Maß (Rahmen)': ['Setzt die Maßzahl in einen rechteckigen Rahmen: ein genaues Sollmaß ohne eigene Toleranz, auf das sich eine Form- oder Lagetoleranz bezieht.', onOff[0], () => z3DimN(z3Num(110, 44)),
    onOff[1], () => z3DimN(z3Num(110, 44) + rr(95, 36, 30, 16, 0, 'oa-path'))],
  'ui|Prüfmaß (Oval)': ['Setzt die Maßzahl in einen Rahmen mit runden Enden: Dieses Maß wird bei der Abnahme besonders geprüft.', onOff[0], () => z3DimN(z3Num(110, 44)), onOff[1], () => z3DimN(z3Num(110, 44) + rr(93, 36, 34, 16, 8, 'oa-path'))],
  'ui|Nicht maßstäblich (unterstrichen)': ['Unterstreicht die Maßzahl: Die gezeichnete Länge entspricht nicht dem Maßstab, es gilt die Zahl.', onOff[0], () => z3DimN(z3Num(110, 43)), onOff[1], () => z3DimN(z3Num(110, 43) + raw('M98 51.5H122', 'oa-path oa-thick'))],
  'ui|Maßzahl verschieben': ['Schiebt die Maßzahl entlang der Maßlinie aus der Mitte, zum Beispiel wenn sie dort eine andere Linie verdeckt. Über das Ende hinaus wird die Maßlinie verlängert.', 'In der Mitte', () => z3DimN(z3Num(110, 44)),
    'Nach außen verschoben', () => z3DimN(z3Num(192, 44) + raw('M170 56H204'))],
  'ui|Überstumpfer Winkel (außen herum)': ['Misst den Winkel außen herum statt innen: Aus 60° werden 300°.', 'Innen', () => raw('M176 84H90L134 18', 'oa-part') + raw('M124 84A34 34 0 0 0 108.9 55.7'),
    'Außen herum', () => raw('M176 84H90L134 18', 'oa-part') + raw('M124 84A34 34 0 1 1 108.9 55.7')],
  'ui|Verkürzt (mit Knick)': ['Zeichnet die Maßlinie eines Radius nicht bis zum Mittelpunkt, sondern kurz und mit einem Knick. Für große Radien, deren Mittelpunkt weit weg oder außerhalb des Blatts liegt.', 'Bis zum Mittelpunkt',
    () => z3Ln('M40 108A70 70 0 0 1 180 108', 1.6) + pl([[110, 108], [159.5, 58.5]]) + pt(110, 108), 'Verkürzt', () => z3Ln('M40 108A70 70 0 0 1 180 108', 1.6) + pl([[136.9, 95.2], [149.6, 82.5], [146.8, 71.2], [159.5, 58.5]])],
  'ui|Vergrößerung': ['Faktor, um den die Detailansicht gegenüber ihrer Ausgangsansicht vergrößert ist.', '2×', () => z3Det(20, 'M146 55H158V67H172'),
    '5×', () => z3Det(44, 'M128 40H158V70H192')],
  'ui|Stückliste auf dem Blatt': ['Setzt eine Stückliste über das Schriftfeld: je Bauteil eine Zeile mit Position, Menge, Benennung und Material. Gleich benannte Körper zählen als ein Teil.', onOff[0],
    () => z3Sheet(rr(40, 34, 50, 40, 0, 'oa-part') + rr(90, 44, 30, 30, 0, 'oa-side2')), onOff[1], () => z3Sheet(rr(40, 34, 50, 40, 0, 'oa-part') + rr(90, 44, 30, 30, 0, 'oa-side2') + rr(140, 64, 60, 36, 0, 'oa-part') + lines([73, 82, 91], 140, 200, 'oa-faint') + raw('M154 64V100', 'oa-faint'))],
  'ui|Positionsnummern': ['Zeigt in der räumlichen Ansicht an jedem Bauteil seine Nummer aus der Stückliste, in einem Kreis mit Hinweislinie.', onOff[0], () => rr(50, 56, 70, 50, 0, 'oa-part') + rr(120, 70, 40, 36, 0, 'oa-side2'),
    onOff[1], () => rr(50, 56, 70, 50, 0, 'oa-part') + rr(120, 70, 40, 36, 0, 'oa-side2') + raw('M66 32L80 70M172 40L144 84') + circ(64, 26, 9, 'oa-hole') + circ(176, 34, 9, 'oa-hole')],
  // sketch commands
  'ui|Versatzabstand': ['Abstand der neuen Kontur von der gewählten, überall gleich. Ein negativer Wert legt sie auf die andere Seite.', 'Kleiner Abstand', () => rr(70, 40, 80, 50, 6, 'oa-path oa-thick') + rr(62, 32, 96, 66, 14, 'oa-guide'),
    'Großer Abstand', () => rr(70, 40, 80, 50, 6, 'oa-path oa-thick') + rr(46, 16, 128, 98, 30, 'oa-guide')],
  'ui|Nach beiden Seiten': ['Legt die versetzte Kontur auf beiden Seiten der gewählten an, im selben Abstand – praktisch für Stege und Nuten um eine Mittellinie.', onOff[0], () => rr(60, 36, 100, 58, 12, 'oa-path oa-thick') + rr(46, 22, 128, 86, 26, 'oa-guide'),
    onOff[1], () => rr(60, 36, 100, 58, 12, 'oa-path oa-thick') + rr(46, 22, 128, 86, 26, 'oa-guide') + rr(74, 50, 72, 30, 2, 'oa-guide')],
  'ui|Schriftgröße': ['Höhe der Großbuchstaben des Textes.', 'Kleine Schrift', () => z3Word(4, 13), 'Große Schrift', () => z3Word(4, 40)],
  'ui|Weg X': ['Strecke, um die die gewählten Objekte in X-Richtung verschoben oder kopiert werden. Ein negativer Wert geht nach links.', 'Kurzer Weg', () => z3Mv(34, 0), 'Langer Weg', () => z3Mv(110, 0)],
  'ui|Weg Y': ['Strecke, um die die gewählten Objekte in Y-Richtung verschoben oder kopiert werden. Ein negativer Wert geht nach unten.', 'Kurzer Weg', () => z3Mv(0, 18), 'Langer Weg', () => z3Mv(0, 54)],
  'ui|Kopien': ['Bei 0 werden die Objekte selbst verschoben oder gedreht. Ab 1 bleiben sie liegen und es entstehen so viele Kopien, jede um denselben Schritt weiter.', '0 Kopien',
    () => rr(30, 48, 40, 34, 3, 'oa-stock') + rr(86, 48, 40, 34, 3, 'oa-part') + arrow(50, 65, 104, 65), '2 Kopien', () => rr(30, 48, 40, 34, 3, 'oa-part') + rr(86, 48, 40, 34, 3, 'oa-cut') + rr(142, 48, 40, 34, 3, 'oa-cut')],
  'ui|Fixpunkt X': ['X-Lage des Punkts, der beim Skalieren an seinem Platz bleibt. Alles andere rückt von ihm weg oder auf ihn zu.', 'Kleiner Wert', () => z3Sc(80, 65), 'Großer Wert', () => z3Sc(140, 65)],
  'ui|Fixpunkt Y': ['Y-Lage des Punkts, der beim Skalieren an seinem Platz bleibt. Alles andere rückt von ihm weg oder auf ihn zu.', 'Kleiner Wert', () => z3Sc(110, 85), 'Großer Wert', () => z3Sc(110, 45)],
  'ui|Anzahl X': ['Wie oft die Objekte in der ersten Richtung nebeneinander stehen, das Original mitgezählt.', '2', () => z3Grid(2, 2, 30, 30), '5', () => z3Grid(5, 2, 30, 30)],
  'ui|Abstand X': ['Schritt von einem Exemplar zum nächsten in der ersten Richtung.', 'Kleiner Abstand', () => z3Grid(3, 2, 24, 30), 'Großer Abstand', () => z3Grid(3, 2, 64, 30)],
  'ui|Anzahl Y': ['Wie viele Reihen in der zweiten Richtung entstehen, die Reihe des Originals mitgezählt. Bei 1 gibt es nur eine Reihe.', '1', () => z3Grid(3, 1, 40, 30), '3', () => z3Grid(3, 3, 40, 30)],
  'ui|Abstand Y': ['Schritt von einer Reihe zur nächsten in der zweiten Richtung.', 'Kleiner Abstand', () => z3Grid(3, 2, 40, 22), 'Großer Abstand', () => z3Grid(3, 2, 40, 62)],
  // filing of the designs
  'ui|Kunde': ['Der Kunde, für den das Design ist. Im Datenpanel lässt sich danach suchen und filtern; liegt der Speicherort in einem Ordner, bekommt jeder Kunde einen eigenen Unterordner.', 'Ohne Kunde',
    () => z3Tree([[0, 0], [0, 0], [0, 0]]), 'Mit Kunde', () => z3Tree([[0, 1], [1, 0], [1, 0]])],
  'ui|Projekt': ['Auftrag oder Baugruppe, zu der das Design gehört. Im Datenpanel lässt sich danach suchen und filtern; im Speicherordner liegt die Datei im Unterordner des Projekts unter dem Kunden.', 'Nur Kunde',
    () => z3Tree([[0, 1], [1, 0], [1, 0]]), 'Kunde und Projekt', () => z3Tree([[0, 1], [1, 1], [2, 0], [2, 0]])],
  'ui|Teilenummer': ['Die Nummer des Teils, zum Beispiel die Zeichnungsnummer. Sie ist im Datenpanel suchbar und steht im Speicherordner vorn im Dateinamen.', 'Ohne Teilenummer',
    () => rr(40, 50, 140, 30, 3, 'oa-part') + raw('M52 65H120', 'oa-path oa-thick'), 'Mit Teilenummer', () => rr(40, 50, 140, 30, 3, 'oa-part') + rr(50, 57, 34, 16, 2, 'oa-tool') + raw('M94 65H162', 'oa-path oa-thick')],
  // meshes and 3D printing
  'ui|Knickwinkel, ab dem eine neue Gruppe beginnt': ['Dreiecke, die flacher als mit diesem Winkel aneinanderstoßen, kommen in dieselbe Flächengruppe. Ein kleiner Winkel trennt schon sanfte Rundungen in viele Gruppen, ein großer fasst sie zusammen.',
    'Kleiner Winkel: viele Gruppen', () => z3Kink([1, 1, 1, 1, 1, 1, 1]), 'Großer Winkel: wenige Gruppen', () => z3Kink([6, 1])],
  'ui|Bauplatte (mm)': ['Breite und Tiefe der Druckfläche. Was nicht mehr auf eine Platte passt, kommt auf die nächste.', 'Kleine Platte', () => z3Bed(60, 28, 100, 74, [[68, 36, 40, 58], [114, 36, 38, 30, 'oa-cut']]),
    'Große Platte', () => z3Bed(16, 8, 188, 114, [[24, 16, 40, 58], [70, 16, 38, 30, 'oa-cut'], [114, 16, 40, 58], [160, 16, 38, 30, 'oa-cut']])],
  'ui|Abstand (mm)': ['Freier Raum zwischen den Teilen und zum Rand der Platte.', 'Kleiner Abstand', () => z3Bed(16, 8, 188, 114, range(3, i => [22 + i * 40, 14, 34, 48])), 'Großer Abstand', () => z3Bed(16, 8, 188, 114, range(3, i => [36 + i * 54, 28, 34, 48]))],
  'ui|Anzahl je Teil': ['Wie oft jedes sichtbare Teil auf die Platte gelegt wird.', '1', () => z3Bed(16, 8, 188, 114, [[26, 18, 46, 44], [26, 72, 30, 30, 'oa-cut']]),
    '3', () => z3Bed(16, 8, 188, 114, range(3, i => [[26 + i * 56, 18, 46, 44], [26 + i * 56, 72, 30, 30, 'oa-cut']]).flat())],
  'ui|Auf größte Fläche legen': ['Legt jedes Teil auf seine größte ebene Seite: Das hält am besten auf der Platte und braucht die wenigste Stütze. Ausgeschaltet bleibt jedes Teil so stehen, wie es im Modell steht.', onOff[0],
    () => raw('M20 110H200', 'oa-axis') + rr(94, 14, 32, 96, 0, 'oa-part'), onOff[1], () => raw('M20 110H200', 'oa-axis') + rr(62, 78, 96, 32, 0, 'oa-part') + raw('M62 110H158', 'oa-guide')],
  'ui|Drehen erlaubt': ['Die Teile dürfen um 90° gedreht werden, wenn so mehr auf eine Platte passt. Ausgeschaltet behalten alle ihre Ausrichtung.', onOff[0], () => z3Bed(16, 8, 188, 114, [[24, 16, 112, 44], [24, 68, 112, 44]]),
    onOff[1], () => z3Bed(16, 8, 188, 114, [[24, 16, 112, 44], [24, 68, 112, 44], [146, 14, 44, 102, 'oa-cut']])],
  'ui|Platte': ['Brauchen die Teile mehrere Platten, wählt dieses Feld, welche davon die Vorschau zeigt. Nur diese Platte wird an den Slicer gesendet oder gespeichert.', 'Platte 1',
    () => z3Bed(14, 22, 92, 86, [[22, 30, 36, 70], [64, 30, 34, 40]], 'oa-cut') + z3Bed(114, 22, 92, 86, [[122, 30, 50, 34]]), 'Platte 2', () => z3Bed(14, 22, 92, 86, [[22, 30, 36, 70], [64, 30, 34, 40]]) + z3Bed(114, 22, 92, 86, [[122, 30, 50, 34]], 'oa-cut')],
  'ui|Vereinfachen (Toleranz)': ['Punkte der Schnittkontur, die weniger als dieses Maß von einer Geraden abweichen, fallen weg. Ein größerer Wert gibt eine Skizze mit weniger Punkten, die aber gröber dem Netz folgt.', 'Kleine Toleranz: viele Punkte',
    () => z3Poly(25), 'Große Toleranz: wenige Punkte', () => z3Poly(6)],
};

// ---- labels that were still without an explanation: features, the dialog of an operation, setup, joints ----
const w1Pts = (ps, hi = -1) => ps.map((p, i) => circ(p[0], p[1], i === hi ? 6 : 3.5, i === hi ? 'oa-cut' : 'oa-tool')).join('');
const w1Thru = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1]; return pl([[a[0] - dx * 0.35, a[1] - dy * 0.35], [b[0] + dx * 0.35, b[1] + dy * 0.35]], 'oa-guide'); };
const w1Axis2 = (a, b, hi) => w1Thru(a, b) + w1Pts([a, b], hi);
const w1Tri = (a, b, c, hi) => rr(24, 16, 172, 98, 0, 'oa-stock') + pl([a, b, c], 'oa-cut', true) + arrow(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) + w1Pts([a, b, c], hi);
const w1El = (cx, cy, rx, ry, cls) => `<ellipse class="${cls}" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
const w1Shell = (extra = '') => raw('M40 40H64V96H156V40H180V114H40Z', 'oa-part') + extra;
const w1Lip = (groove, outer, w = 9, hh = 12) => w1Shell([outer ? 40 : 64 - w, outer ? 180 - w : 156].map(x => rr(x, groove ? 40 : 40 - hh, w, hh, 0, groove ? 'oa-hole' : 'oa-cut')).join(''));
const w1Rev = d => raw('M110 10V120', 'oa-axis') + rr(110 - d - 34, 38, 34, 54, 0, 'oa-part') + rr(110 + d, 38, 34, 54, 0, 'oa-cut');
const w1Gear = (n, r, cls = 'oa-part') => y1Star(r - 5, r + 5, n, cls) + circ(110, 65, 5, 'oa-hole');
const w1Loft = (hi, body) => (body ? raw('M40 100L78 32H142L180 100Z', 'oa-part') : '') + w1El(110, 100, 70, 14, hi === 1 ? 'oa-cut' : 'oa-stock') + w1El(110, 32, 32, 8, hi === 2 ? 'oa-cut' : 'oa-stock');
const w1Skin = (hi, fill) => (fill ? raw('M40 104C80 84 140 84 180 104L150 34C125 22 95 22 70 34Z', 'oa-part') : '') + raw('M40 104C80 84 140 84 180 104', hi === 1 ? TK : 'oa-guide') + raw('M70 34C95 22 125 22 150 34', hi === 2 ? TK : 'oa-guide');
const w1Wall = (z0, z1) => { const c = range(14, (i, t) => [-36 + 72 * t, 12 * Math.sin(t * Math.PI * 1.5)]); return pl([...c.map(p => ip(p[0], p[1], z0)), ...c.slice().reverse().map(p => ip(p[0], p[1], z1))], 'oa-part', true) + pl(c.map(p => ip(p[0], p[1], 0)), TK); };
const w1Web = t => plate() + rr(40, 65 - t / 2, 140, t, 0, 'oa-cut') + rr(110 - t / 2, 28, t, 74, 0, 'oa-cut');
const w1WebS = hh => rr(30, 100, 160, 14, 0, 'oa-part') + [58, 106, 154].map(x => rr(x, 100 - hh, 8, hh, 0, 'oa-cut')).join('');
const w1Snap = (len, th) => rr(40, 110, 140, 10, 0, 'oa-part') + pl([[110 - th, 110], [110, 110], [110, 124 - len], [119, 124 - len], [110, 110 - len], [110 - th, 110 - len]], 'oa-cut', true);
const w1Stack = (gap, inside = false) => rr(40, 70, 140, 40, 0, 'oa-part') + rr(80, inside ? 70 : 40 - gap, 60, 30, 0, 'oa-cut') + (gap ? dimV(160, 70 - gap, 70) : '');
const w1Tube = cap => rr(50, 40, 120, 10, 0, 'oa-part') + rr(50, 80, 120, 10, 0, 'oa-part') + raw('M30 65H190', 'oa-axis') + cap;
const w1Spd = (x, y, dx, dy, k) => arrow(x, y, x + dx * k, y + dy * k);
const w1Arc = (x, y, deg, R = 11) => { const a = ((deg - 90) * Math.PI) / 180, ex = x + R * Math.cos(a), ey = y + R * Math.sin(a); return raw('M' + x + ' ' + (y - R) + 'A' + R + ' ' + R + ' 0 ' + (deg > 180 ? 1 : 0) + ' 1 ' + f(ex) + ' ' + f(ey), 'oa-guide') + circ(ex, ey, 2.5, 'oa-tool'); };
const w1Edge = (lin, lout, rin = 20, rout = rin) => rr(24, 84, 172, 30, 0, 'oa-part') + raw('M60 74H160', 'oa-path oa-thick')
  + (lin ? raw('M' + (60 - rin) + ' ' + (74 - rin) + 'A' + rin + ' ' + rin + ' 0 0 0 60 74') : raw('M60 30V74', 'oa-rapid'))
  + (lout ? raw('M160 74A' + rout + ' ' + rout + ' 0 0 0 ' + (160 + rout) + ' ' + (74 - rout)) : raw('M160 74V30', 'oa-rapid')) + top(60, 66, 8);
const w1Cut = k => plate() + raw('M40 65H180', 'oa-path oa-thick') + top(40, 65, 9) + w1Spd(60, 46, 1, 0, k);
const w1Hole = arcs => plate() + circ(110, 65, 44, 'oa-hole') + circ(110, 65, 34, 'oa-path') + arcs + top(110, 65, 8);
const w1Checks = (items, all) => plate() + items.map((s, i) => s(all || !i ? 'oa-cut' : 'oa-stock')).join('');
const w1Mm = d => plate() + lines([44, 44 + d], 40, 180) + dimV(190, 44, 44 + d) + top(40, 44 + d, 7);
const w1Load = w => plate() + rr(24, 16, 76, 98, 0, 'oa-cut') + raw('M100 16V114', 'oa-guide') + top(78 + w, 65, 22);
const w1FaceOff = o => rr(50 - o, 30 - o, 120 + 2 * o, 70 + 2 * o, 0, 'oa-cut') + rr(50, 30, 120, 70, 0, 'oa-stock') + pl(zig(50 - o, 36 - o, 170 + o, 94 + o, 5));
const w1Hand = left => rr(70, 20, 80, 90, 0, 'oa-part') + range(6, i => raw('M70 ' + (28 + i * 14 + (left ? 0 : 10)) + 'L150 ' + (28 + i * 14 + (left ? 10 : 0)))).join('') + raw('M110 10V120', 'oa-axis');
const w1Deep = d => blockS() + rr(98, 30, 24, d, 0, 'oa-hole') + dimV(140, 30, 30 + d);
const w1Areas = sorted => plate() + [34, 122].map(x => [0, 8, 16].map(o => rr(x + o, 34 + o, 64 - 2 * o, 62 - 2 * o, 4, 'oa-path')).join('')).join('')
  + (sorted ? rapid('M82 65H138') : rapid('M98 65H122M90 57L130 73M90 73L130 57'));
const w1Groove = w => rr(10, 26, 22, 78, 2, 'oa-holder') + rr(32, 40, 160, 50, 0, 'oa-part') + rr(110 - w / 2, 40, w, 14, 0, 'oa-hole') + rr(110 - w / 2, 76, w, 14, 0, 'oa-hole') + raw('M4 65H216', 'oa-axis');
const w1Troch = fin => plate() + rr(40, 45, 140, 40, 20, 'oa-cut') + range(9, i => circ(62 + i * 12, 65, 14, 'oa-path')).join('') + (fin ? rr(46, 51, 128, 28, 14, 'oa-path oa-thick') : '');
const w1Dots = skip => plate() + (skip ? rr(100, 16, 96, 98, 0, 'oa-cut') : '') + range(18, i => [42 + (i % 6) * 27, 38 + Math.floor(i / 6) * 27]).filter(p => !skip || p[0] < 100).map(p => circ(p[0], p[1], 5, 'oa-tool')).join('');
const w1Fan = px => raw('M30 62Q110 26 190 62V78H30Z', 'oa-part') + [[60, 50], [110, 44], [160, 50]].map(q => pl([[px, 118], [q[0] + (q[0] - px) * 0.35, q[1] + (q[1] - 118) * 0.35]], 'oa-axis')).join('') + circ(px, 118, 4.5, 'oa-tool');
const w1Dia = r => plate() + circ(110, 65, r, 'oa-hole') + dimHh(65, 110 - r, 110 + r);
const w1Pk = pts => rr(14, 8, 192, 114, 0, 'oa-stock') + pts.map((p, i) => rr(p[0] - 13, p[1] - 9, 26, 18, 3, p[2] || 'oa-part')).join('');
const w1Grid = (n1, n2, dx1, dy1, dx2 = 0, dy2 = -30, x0 = 36, y0 = 100) => w1Pk(range(n1 * n2, i => { const a = i % n1, b = Math.floor(i / n1); return [x0 + a * dx1 + b * dx2, y0 - a * dy1 + b * dy2, i ? 'oa-part' : 'oa-cut']; }));
const w1Both = (two, dir2) => w1Pk(range(two ? 5 : 3, i => { const k = two ? i - 2 : i; return dir2 ? [110, 65 - k * 24, k ? 'oa-part' : 'oa-cut'] : [110 + k * 38, 65, k ? 'oa-part' : 'oa-cut']; }));
const w1Mir = (pos, horiz) => rr(14, 8, 192, 114, 0, 'oa-stock') + (horiz
  ? raw('M20 ' + pos + 'H200', 'oa-axis') + rr(95, 16, 30, 22, 3, 'oa-cut') + rr(95, 2 * pos - 38, 30, 22, 3, 'oa-part')
  : raw('M' + pos + ' 12V118', 'oa-axis') + rr(36, 50, 30, 30, 3, 'oa-cut') + rr(2 * pos - 66, 50, 30, 30, 3, 'oa-part'));
const w1Up = fast => block() + mill(70, 58, 10, 20) + (fast ? rapid('M150 58V14') : raw('M150 58V14', 'oa-path oa-thick')) + raw('M144 24L150 14L156 24', 'oa-guide');
const w1Dir3 = (x, y, z) => { const a = ip(-30, 30, 16), b = ip(-30 + x, 30 + y, 16 + z); return box3(-30, -30, -20, 60, 60, 36) + arrow(f(a[0]), f(a[1]), f(b[0]), f(b[1])); };
const w1Org = (x, y) => y1Stock(false) + y1Org(x, y);
const w1OrgZ = y => rr(36, 30, 148, 84, 0, 'oa-stock') + rr(60, 54, 100, 60, 0, 'oa-part') + y1Org(110, y);
const w1Box = (w, d) => rr(110 - w / 2, 65 - d / 2, w, d, 0, 'oa-stock') + rr(70, 45, 80, 40, 4, 'oa-part');
const w1BoxZ = hh => rr(40, 36, 140, hh, 0, 'oa-stock') + rr(60, 46, 100, 30, 0, 'oa-part');
const w1Off = (side, up, down) => rr(60 - side, 50 - up, 100 + 2 * side, 40 + up + down, 0, 'oa-stock') + rr(60, 50, 100, 40, 0, 'oa-part');
const w1Round = w => rr(40, 30, w, 56, 0, 'oa-stock') + rr(46, 36, 100, 44, 0, 'oa-part') + raw('M40 104H180' + range(8, i => 'M' + (40 + i * 20) + ' 98V110').join(''), 'oa-axis');
const w1Bar = (front, back, rad) => rr(60 - back, 45 - rad, 90 + front + back, 40 + 2 * rad, 0, 'oa-stock') + rr(60, 45, 90, 40, 0, 'oa-part') + raw('M14 65H206', 'oa-axis');
const w1Ring = (R, r) => circ(110, 65, R, 'oa-stock') + circ(110, 65, 40, 'oa-part') + circ(110, 65, 24, 'oa-hole') + (r ? circ(110, 65, r, 'oa-stock') : '') + raw('M104 65H116M110 59V71', 'oa-axis');
const w1Ord = byTool => rr(14, 20, 192, 90, 0, 'oa-stock') + [30, 122].map((x, i) => rr(x, 36, 68, 58, 3, 'oa-part') + circ(x + 20, 65, 9, byTool || !i ? 'oa-cut' : 'oa-hole') + rr(x + 38, 48, 16, 34, 3, !byTool && !i ? 'oa-cut' : 'oa-hole')).join('')
  + (byTool ? rapid('M50 65H142') : rapid('M50 65H76'));
const w1Piv = (px, py) => { const c = Math.cos(0.7), s = Math.sin(0.7); return rr(30, 98, 160, 14, 2, 'oa-part') + pl([[-7, 7], [62, 7], [62, -7], [-7, -7]].map(([x, y]) => [px + x * c + y * s, py - x * s + y * c]), 'oa-cut', true) + circ(px, py, 4, 'oa-tool'); };
const w1Screw = p => rr(30, 57, 160, 16, 0, 'oa-part') + range(Math.floor(150 / p), i => raw('M' + (36 + i * p) + ' 57l6 16')).join('') + rr(96, 47, 28, 36, 2, 'oa-cut');
const w1Plan = (x, y) => rr(24, 16, 172, 98, 0, 'oa-stock') + rr(x, y, 44, 30, 2, 'oa-cut');
const w1Ball = (tilt, twist, len = 1) => { const L = 66 * len, c = Math.sin(tilt), s = Math.cos(tilt), ex = 110 + L * c, ey = 96 - L * s, hw = 20 * Math.abs(Math.cos(twist)) + 3;
  return rr(70, 100, 80, 14, 2, 'oa-part') + raw('M110 96L' + f(ex) + ' ' + f(ey), 'oa-path oa-thick') + raw('M' + f(ex - hw * s) + ' ' + f(ey - hw * c) + 'L' + f(ex + hw * s) + ' ' + f(ey + hw * c), 'oa-guide') + circ(110, 96, 12, 'oa-cut'); };
const MISSX = {
  // ---- features ----
  'plane|Typ': ['Wie die Ebene festgelegt wird: im Abstand zu einer Ebene, um eine Achse geneigt, mittig zwischen zwei Ebenen, durch drei Punkte, an einem Zylinder anliegend oder quer zu einer Kante.', 'Versatzebene',
    () => quad3(-34, -34, 68, 68, -14, 'oa-part') + quad3(-34, -34, 68, 68, 18, 'oa-cut'), 'Ebene unter Winkel', () => tiltQ(40)],
  'axis|Typ': ['Wie die Achse festgelegt wird: durch zwei Punkte, durch die Mitte eines Zylinders oder einer Bohrung, als Schnittlinie zweier Ebenen, entlang einer Kante oder lotrecht auf einer Fläche.', 'Durch zwei Punkte',
    () => w1Axis2([60, 96], [160, 40]), 'Lotrecht zur Fläche', () => box3(-30, -30, -20, 60, 60, 30, 0, 'oa-cut') + pl([ip(0, 0, 10), ip(0, 0, 64)], 'oa-guide')],
  'axis|Punkt 1': ['Der erste Punkt, durch den die Achse läuft, mit seinen Koordinaten X, Y und Z. „Punkte am Modell wählen“ setzt beide Punkte per Klick; Ecken und Kantenenden rasten ein.', 'Punkt 1 unten',
    () => w1Axis2([60, 96], [160, 40], 0), 'Punkt 1 oben', () => w1Axis2([60, 36], [160, 40], 0)],
  'axis|Punkt 2': ['Der zweite Punkt, durch den die Achse läuft. Die Achse zeigt von Punkt 1 zu Punkt 2.', 'Punkt 2 oben', () => w1Axis2([60, 96], [160, 40], 1), 'Punkt 2 unten', () => w1Axis2([60, 96], [160, 100], 1)],
  'plane|Punkt 1 (Ursprung)': ['Der erste der drei Punkte, durch die die Ebene geht. Er wird der Ursprung der Ebene: Skizzen darauf messen von hier aus.', 'Ursprung links', () => w1Tri([50, 96], [170, 84], [110, 30], 0),
    'Ursprung rechts', () => w1Tri([170, 84], [50, 96], [110, 30], 0)],
  'plane|Punkt 2 (X-Richtung)': ['Der zweite Punkt der Ebene. Die Richtung von Punkt 1 zu Punkt 2 wird die X-Richtung der Ebene.', 'X nach rechts', () => w1Tri([50, 96], [170, 84], [110, 30], 1), 'X nach oben',
    () => w1Tri([50, 96], [110, 30], [170, 84], 1)],
  'plane|Punkt 3': ['Der dritte Punkt legt fest, wie die Ebene um die Linie von Punkt 1 zu Punkt 2 gekippt ist. Er darf nicht auf dieser Linie liegen.', 'Punkt 3 nah', () => w1Tri([50, 96], [170, 84], [110, 64], 2), 'Punkt 3 weit',
    () => w1Tri([50, 96], [170, 84], [110, 26], 2)],
  'curve3d|Art': ['Zeigt, was dieser Schritt ist: eine Linie von Punkt zu Punkt, ein Bogen durch drei Punkte, ein Spline oder einzelne Punkte. Die Art steht mit dem Anlegen fest.', 'Linie',
    () => pl([[40, 96], [100, 40], [180, 80]], TK) + w1Pts([[40, 96], [100, 40], [180, 80]]), 'Spline', () => raw('M40 96C60 60 80 34 100 40S150 90 180 80', TK) + w1Pts([[40, 96], [100, 40], [180, 80]])],
  'lip|Art': ['Lippe setzt einen erhabenen Rand auf die Fläche, Nut schneidet eine Rille in sie hinein. Zusammen ergeben beide den Falz, an dem zwei Gehäusehälften ineinandergreifen.', 'Lippe', () => w1Lip(false, false), 'Nut', () => w1Lip(true, false)],
  'lip|Seite': ['An welcher Kante der Randfläche Lippe oder Nut sitzt: innen zum Hohlraum hin oder außen.', 'Innenkante', () => w1Lip(false, false), 'Außenkante', () => w1Lip(false, true)],
  'lip|Randfläche': ['Die ebene Stirnfläche der Gehäusewand, auf der Lippe oder Nut entsteht. Mit „Randfläche wählen“ am Körper anklicken.', 'Randfläche', () => w1Shell(raw('M40 40H64M156 40H180', 'oa-guide')), 'Mit Lippe', () => w1Lip(false, false)],
  'gear|Art': ['Bauform der Verzahnung: Stirnrad gerade oder schräg, Pfeilrad, Hohlrad, Zahnstange, Kegelrad, Schnecke, Schneckenrad oder Kettenrad. Je nach Art zeigt der Dialog andere Felder.', 'Stirnrad', () => w1Gear(14, 40), 'Zahnstange', () => y1Rack(24)],
  'gear|Modul': ['Größe der Zähne: Teilkreisdurchmesser = Modul × Zähnezahl. Zwei Räder laufen nur miteinander, wenn sie denselben Modul haben.', 'Kleiner Modul', () => w1Gear(12, 24), 'Großer Modul', () => w1Gear(12, 46)],
  'gear|Zähnezahl': ['Anzahl der Zähne am Umfang. Bei gleichem Modul wird das Rad mit mehr Zähnen größer; das Verhältnis der Zähnezahlen zweier Räder ist ihre Übersetzung.', 'Wenige Zähne', () => w1Gear(9, 22), 'Viele Zähne', () => w1Gear(19, 46)],
  'gear|Eingriffswinkel': ['Neigung der Zahnflanke am Teilkreis. Üblich sind 20°; ein größerer Winkel macht den Zahnfuß breiter und stärker, den Zahnkopf spitzer. Beide Räder eines Paars brauchen denselben Winkel.', '14,5°', () => y1Tooth(24, 16, 100),
    '25°', () => y1Tooth(34, 9, 100)],
  'any|Quelle': ['Was wiederholt oder gespiegelt wird: ein einzelnes Feature – etwa eine Bohrung – oder ein ganzer Körper.', 'Feature', () => rr(30, 30, 160, 70, 4, 'oa-part') + circ(70, 65, 11, 'oa-cut') + circ(150, 65, 11, 'oa-hole'), 'Körper',
    () => rr(30, 40, 70, 50, 4, 'oa-cut') + rr(120, 40, 70, 50, 4, 'oa-part')],
  'revolve|Achse': ['Die Linie, um die das Profil gedreht wird: eine Achse der Skizze, eine offene Linie in der Skizze oder eine Konstruktionsachse. Das Profil darf die Achse nicht schneiden.', 'Profil an der Achse', () => w1Rev(0),
    'Profil mit Abstand', () => w1Rev(26)],
  'surfrevolve|Achse': ['Die Linie, um die die Kurven gedreht werden: eine Achse der Skizze, eine offene gerade Linie in der Skizze oder eine Konstruktionsachse.', 'Kurve an der Achse',
    () => raw('M110 10V120', 'oa-axis') + raw('M110 36C140 40 140 90 110 96', TK) + raw('M110 36C80 40 80 90 110 96', 'oa-faint'), 'Kurve mit Abstand',
    () => raw('M110 10V120', 'oa-axis') + raw('M150 36C180 40 180 90 150 96', TK) + raw('M70 36C40 40 40 90 70 96', 'oa-faint')],
  'pattern|Achse': ['Die Achse, um die die Kopien im Kreis angeordnet werden: X, Y, Z oder eine Konstruktionsachse.', 'Achse Z', () => y1Ring(6, 360), 'Achse X', () => y2CircS(70)],
  'any|Achse': ['Richtung, in der der Körper steht: seine Mittelachse liegt entlang Z, X oder Y.', 'Achse Z', () => cylG(34, 60), 'Achse X', () => y1Lie()],
  'any|Operation': ['Was mit dem neuen Volumen geschieht: Neuer Körper legt es als eigenen Körper an, Verbinden fügt es an einen vorhandenen an, Ausschneiden zieht es von ihm ab, Schnittmenge behält nur das Gemeinsame.', 'Verbinden',
    () => rr(40, 62, 140, 48, 0, 'oa-part') + rr(88, 30, 44, 32, 0, 'oa-part'), 'Ausschneiden', () => rr(40, 62, 140, 48, 0, 'oa-part') + rr(88, 62, 44, 26, 0, 'oa-hole')],
  'meshop|Operation': ['Vereinigen verschmilzt beide Netze zu einem, Abziehen nimmt das zweite Netz vom ersten weg, Schnittmenge behält nur, was in beiden liegt.', 'Vereinigen', () => y2Two('oa-part', 'oa-part'), 'Abziehen',
    () => y2Two('oa-part', 'oa-hole')],
  'loft|Profil 1': ['Die Skizze mit dem ersten Querschnitt. Der Körper läuft in der Reihenfolge der Liste von Profil zu Profil; je Skizze zählt das größte geschlossene Profil.', 'Profil 1', () => w1Loft(1, false), 'Körper ab Profil 1',
    () => w1Loft(1, true)],
  'loft|Profil 2': ['Die Skizze mit dem nächsten Querschnitt, zu dem der Körper vom vorigen Profil aus läuft. Sie liegt auf einer anderen Ebene als Profil 1.', 'Profil 2', () => w1Loft(2, false), 'Körper bis Profil 2', () => w1Loft(2, true)],
  'any|Höhe': ['Höhe des Elements, von seiner Grundfläche aus gemessen.', 'Niedrig', () => cylG(34, 22), 'Hoch', () => cylG(34, 66)],
  'web|Höhe': ['Höhe der Rippen, senkrecht zur Skizze gemessen. Ein negativer Wert legt sie auf die andere Seite der Skizzenebene.', 'Niedrige Rippen', () => w1WebS(18), 'Hohe Rippen', () => w1WebS(60)],
  'any|Dicke': ['Materialstärke des Elements.', 'Dünn', () => rr(40, 61, 140, 8, 0, 'oa-cut'), 'Dick', () => rr(40, 50, 140, 30, 0, 'oa-cut')],
  'web|Dicke': ['Breite jeder Rippe, quer zu ihrer Linie in der Skizze gemessen.', 'Dünne Rippen', () => w1Web(4), 'Dicke Rippen', () => w1Web(14)],
  'snapfit|Dicke': ['Stärke der federnden Zunge. Eine dünne Zunge federt leicht, eine dicke hält fester und braucht mehr Kraft zum Einrasten.', 'Dünne Zunge', () => w1Snap(80, 6), 'Dicke Zunge', () => w1Snap(80, 16)],
  'snapfit|Länge': ['Länge der Zunge vom Fußpunkt bis zur Spitze des Hakens. Eine lange Zunge federt weicher.', 'Kurze Zunge', () => w1Snap(46, 9), 'Lange Zunge', () => w1Snap(88, 9)],
  'chamfer|Alle Kanten': ['Fast alle Kanten des Körpers an statt nur die gewählten.', 'Gewählte Kante', () => corner2(22, false), 'Alle Kanten',
    () => pl([[62, 28], [158, 28], [180, 50], [180, 90], [158, 112], [62, 112], [40, 90], [40, 50]], 'oa-part', true)],
  'align|Gleich gerichtet (statt gegenüber)': ['Ausgeschaltet liegen die beiden Flächen aufeinander, der bewegte Körper sitzt auf dem anderen. Eingeschaltet zeigen beide Flächen in dieselbe Richtung: Der Körper liegt bündig auf der anderen Seite.', onOff[0],
    () => w1Stack(0), onOff[1], () => w1Stack(0, true)],
  'align|Abstand': ['Lücke, die nach dem Ausrichten zwischen den beiden Flächen bleibt. Bei 0 liegen sie aufeinander.', '0 mm', () => w1Stack(0), 'Mit Abstand', () => w1Stack(18)],
  'surfextrude|Abstand': ['Strecke, um die die Kurven senkrecht zur Skizze gezogen werden – die Höhe der Wand. Ein negativer Wert zieht in die Gegenrichtung.', 'Kleiner Abstand', () => w1Wall(0, 14), 'Großer Abstand', () => w1Wall(0, 44)],
  'surfextrude|Ausdehnung': ['Eine Seite: von der Skizzenebene aus in eine Richtung. Symmetrisch: nach beiden Seiten gleich weit. Zwei Seiten: nach jeder Seite mit eigenem Abstand.', 'Eine Seite', () => w1Wall(0, 36), 'Symmetrisch', () => w1Wall(-18, 18)],
  'surfrevolve|Winkel': ['Winkel, um den die Kurven um die Achse gedreht werden. Bei 360° schließt sich die Fläche rundum.', '360°', () => raw('M68 65A42 42 0 1 1 152 65A42 42 0 1 1 68 65', TK) + pt(110, 65), '180°',
    () => raw('M68 65A42 42 0 0 1 152 65', TK) + raw('M60 65H160', 'oa-axis') + pt(110, 65)],
  'surfloft|Kurve 1': ['Die Skizze mit der ersten Kurve der Fläche. Je Skizze zählt ihre erste Kurve, offen oder geschlossen; die Haut läuft in der Reihenfolge der Liste von Kurve zu Kurve.', 'Kurve 1', () => w1Skin(1, false), 'Fläche ab Kurve 1',
    () => w1Skin(1, true)],
  'surfloft|Kurve 2': ['Die Skizze mit der nächsten Kurve, zu der sich die Haut von der vorigen aus spannt.', 'Kurve 2', () => w1Skin(2, false), 'Fläche bis Kurve 2', () => w1Skin(2, true)],
  'surfloft|Geradlinig': ['Verbindet die Kurven mit geraden Linien statt mit einer weich durchlaufenden Fläche. Der Unterschied zeigt sich ab drei Kurven.', 'Weicher Übergang',
    () => raw('M50 110C50 86 80 84 80 65S70 36 70 20H150C150 36 140 46 140 65S170 86 170 110Z', 'oa-part'), 'Geradlinig', () => raw('M50 110L80 65L70 20H150L140 65L170 110Z', 'oa-part')],
  'bbox|Form': ['Form der Hülle um den Körper: der kleinste achsparallele Quader oder der kleinste Zylinder entlang der gewählten Achse.', 'Quader', () => y1Stock(false), 'Zylinder', () => y1Stock(true)],
  'frame|Lage': ['Wie das Profil zur Skizzenlinie liegt: mit seiner Mitte auf der Linie oder mit der Oberkante – dann schließt der Rahmen oben mit der Skizze ab.', 'Mitte auf der Linie',
    () => rr(85, 40, 50, 50, 0, 'oa-part') + rr(93, 48, 34, 34, 0, 'oa-hole') + raw('M30 65H190', 'oa-guide') + pt(110, 65), 'Oberkante auf der Linie',
    () => rr(85, 40, 50, 50, 0, 'oa-part') + rr(93, 48, 34, 34, 0, 'oa-hole') + raw('M30 40H190', 'oa-guide') + pt(110, 40)],
  'frame|Ecken': ['Gehrung: Wo zwei Linien sich treffen, werden beide Stäbe schräg geschnitten und stoßen sauber aneinander. Stumpf: Die Stäbe laufen ungeschnitten bis zum Eckpunkt und überlappen sich.', 'Gehrung', () => y1Frame(true), 'Stumpf',
    () => rr(40, 24, 140, 26, 0, 'oa-part') + rr(40, 24, 26, 86, 0, 'oa-part')],
  'endcap|Lage': ['Außen aufgesetzt: Die Platte liegt vor dem Ende und deckt die Wand ab. Innen eingesetzt: Sie sitzt im Profil, bündig mit dem Ende.', 'Außen aufgesetzt', () => w1Tube(rr(170, 40, 10, 50, 0, 'oa-cut')), 'Innen eingesetzt',
    () => w1Tube(rr(160, 50, 10, 30, 0, 'oa-cut'))],
  'endcap|Stirnflächen': ['Die offenen Enden der Rohre oder Profile, die eine Platte bekommen. Mit „Stirnflächen wählen“ am Körper anklicken.', 'Offenes Ende', () => w1Tube(raw('M170 40V50M170 80V90', 'oa-guide')), 'Mit Platte',
    () => w1Tube(rr(170, 40, 10, 50, 0, 'oa-cut'))],
  'flipnormal|Flächenkörper': ['Der Flächenkörper, dessen Vorder- und Rückseite vertauscht werden – zum Beispiel, damit das Aufdicken zur richtigen Seite geht.', 'Vorher', () => raw('M30 84C80 44 140 44 190 84', TK) + arrow(110, 54, 110, 20), 'Nachher',
    () => raw('M30 84C80 44 140 44 190 84', TK) + arrow(110, 54, 110, 92)],
  'splitface|Teilen mit': ['Womit die Trennkante auf den Flächen gezogen wird: mit einer Ebene, die sich versetzen lässt, oder mit den Kurven einer Skizze.', 'Ebene', () => rr(40, 25, 140, 80, 0, 'oa-part') + raw('M110 25V105', TK), 'Skizze',
    () => rr(40, 25, 140, 80, 0, 'oa-part') + raw('M40 84C90 84 110 40 180 46', TK)],
  'pointcloud|Datei': ['Name der Datei, aus der die Messpunkte gelesen wurden. Der Wert dient nur zur Anzeige.', 'Datei', () => z1Doc(93, 43), 'Punkte im Modell', () => z1Dots(30)],
  'import|Drehung um Z': ['Dreht die importierten Körper um die Z-Achse – zum Beispiel, um ein schräg oder quer liegendes Teil an den Achsen auszurichten.', '0°', () => rotR(0), '90°', () => rotR(Math.PI / 2)],
  // ---- the dialog of an operation ----
  'Bohrungen': ['Ein Klick auf eine Bohrung nimmt alle Bohrungen desselben Durchmessers in die Flächengruppe auf.', onOff[0], () => plate() + holes2([[110, 40], [160, 90]]) + circ(60, 40, 7, 'oa-cut') + circ(60, 90, 12, 'oa-hole'), onOff[1],
    () => plate() + [[60, 40], [110, 40], [160, 90]].map(p => circ(p[0], p[1], 7, 'oa-cut')).join('') + circ(60, 90, 12, 'oa-hole')],
  'Radialer Sicherheitsabstand': ['Seitlicher Abstand, den das Werkzeug von den Flächen dieser Gruppe hält.', 'Kleiner Abstand', () => y1FixR(6), 'Großer Abstand', () => y1FixR(24)],
  'Axialer Sicherheitsabstand': ['Abstand nach oben, den das Werkzeug über den Flächen dieser Gruppe hält. Bei einer Bodenfläche bleibt es um dieses Maß über dem Boden.', 'Kleiner Abstand', () => y1FixA(6), 'Großer Abstand', () => y1FixA(24)],
  'Modus': ['Geschlossene Kette: ein umlaufender Kantenzug, der Fräser läuft außen oder innen herum. Offene Kette: eine Folge von Kanten mit Anfang und Ende, der Fräser läuft an einer Seite entlang.', 'Geschlossene Kette',
    () => plate() + rr(60, 36, 100, 58, 6, 'oa-guide'), 'Offene Kette', () => plate() + raw('M60 94V36H160', 'oa-guide') + pt(60, 94)],
  'Umkehren': ['Dreht die Richtung der offenen Kette um. Der Fräser läuft links von der Kette, in ihrer Richtung gesehen – mit „Umkehren“ wechselt er also auch die Seite.', onOff[0], () => plate() + arrow(34, 65, 186, 65) + top(110, 50, 10),
    onOff[1], () => plate() + arrow(186, 65, 34, 65) + top(110, 80, 10)],
  'Spindeldrehzahl': ['Umdrehungen der Spindel je Minute beim Schneiden. Leer gilt der Wert des Werkzeugs; ein eigener Wert gilt nur für diese Operation.', 'Niedrige Drehzahl', () => x1Spin(110), 'Hohe Drehzahl', () => x1Spin(300)],
  'Rampen-Drehzahl': ['Drehzahl, solange das Werkzeug auf einer Rampe oder Schraubenlinie ins Material eintaucht. Leer gilt die Spindeldrehzahl.', 'Niedrige Drehzahl',
    () => rr(36, 70, 148, 44, 0, 'oa-part') + rr(60, 70, 100, 26, 0, 'oa-hole') + pl([[66, 66], [154, 76], [66, 86], [154, 96]]) + mill(66, 66, 10, 24) + w1Arc(66, 17, 110), 'Hohe Drehzahl',
    () => rr(36, 70, 148, 44, 0, 'oa-part') + rr(60, 70, 100, 26, 0, 'oa-hole') + pl([[66, 66], [154, 76], [66, 86], [154, 96]]) + mill(66, 66, 10, 24) + w1Arc(66, 17, 300)],
  'Schnittvorschub': ['Geschwindigkeit, mit der das Werkzeug beim Schneiden durch das Material fährt. Leer gilt der Wert des Werkzeugs.', 'Langsam', () => w1Cut(30), 'Schnell', () => w1Cut(100)],
  'Einfahrvorschub': ['Vorschub auf dem Weg an die Kontur heran, also auf Einfahrbogen und Einfahrgerade. Leer gilt der Schnittvorschub.', 'Langsam', () => w1Edge(true, false) + w1Spd(26, 40, 1, 0, 14), 'Schnell',
    () => w1Edge(true, false) + w1Spd(26, 40, 1, 0, 40)],
  'Ausfahrvorschub': ['Vorschub auf dem Weg von der Kontur weg, also auf Ausfahrbogen und Ausfahrgerade. Leer gilt der Schnittvorschub.', 'Langsam', () => w1Edge(false, true) + w1Spd(150, 40, 1, 0, 14), 'Schnell',
    () => w1Edge(false, true) + w1Spd(150, 40, 1, 0, 40)],
  'Übergangsvorschub': ['Vorschub auf den kurzen Verbindungswegen von einer Bahn zur nächsten, wenn das Werkzeug dabei unten bleibt. Leer gilt der Schnittvorschub.', 'Langsam',
    () => plate() + lines([45, 85], 40, 170) + raw('M170 45V85', 'oa-path oa-thick') + w1Spd(184, 50, 0, 1, 12), 'Schnell', () => plate() + lines([45, 85], 40, 170) + raw('M170 45V85', 'oa-path oa-thick') + w1Spd(184, 50, 0, 1, 32)],
  'Helixvorschub': ['Vorschub, mit dem das Werkzeug auf einer Schraubenlinie ins Material eintaucht. Leer gilt der Schnittvorschub.', 'Langsam', () => holeP(3) + w1Spd(64, 18, 0, 1, 12), 'Schnell', () => holeP(3) + w1Spd(64, 18, 0, 1, 34)],
  'Eintauchvorschub': ['Vorschub, mit dem das Werkzeug senkrecht nach unten ins Material fährt. Meist deutlich kleiner als der Schnittvorschub, weil die Stirnschneiden wenig abnehmen.', 'Langsam',
    () => blockS() + rr(98, 30, 24, 50, 0, 'oa-hole') + mill(110, 46, 20, 24) + w1Spd(150, 34, 0, 1, 14), 'Schnell', () => blockS() + rr(98, 30, 24, 50, 0, 'oa-hole') + mill(110, 46, 20, 24) + w1Spd(150, 34, 0, 1, 42)],
  'Skizze': ['Die Skizze, aus der die Operation ihre Geometrie nimmt. Im Feld darunter lässt sich wählen, welche ihrer Konturen zählen.', 'Skizze', () => plate() + rr(60, 36, 100, 58, 6, TK), 'Bahn daraus',
    () => plate() + rr(60, 36, 100, 58, 6, 'oa-guide') + rr(51, 27, 118, 76, 15, 'oa-path') + top(51, 65, 8)],
  'Profile': ['Welche geschlossenen Konturen der Skizze bearbeitet werden: alle oder nur die angehakten.', 'Alle', () => w1Checks([c => rr(40, 34, 60, 62, 4, c), c => circ(150, 65, 28, c)], true), 'Nur eine angehakt',
    () => w1Checks([c => rr(40, 34, 60, 62, 4, c), c => circ(150, 65, 28, c)], false)],
  'Kreise': ['Welche Kreise der Skizze bearbeitet werden: alle oder nur die angehakten. Jeder Kreis gibt die Lage und den Durchmesser einer Bohrung vor.', 'Alle',
    () => w1Checks([c => circ(60, 65, 12, c), c => circ(110, 65, 12, c), c => circ(160, 65, 12, c)], true), 'Nur einer angehakt', () => w1Checks([c => circ(60, 65, 12, c), c => circ(110, 65, 12, c), c => circ(160, 65, 12, c)], false)],
  'Nuten': ['Welche Langlöcher und offenen Linien der Skizze als Nut gefräst werden: alle oder nur die angehakten.', 'Alle', () => w1Checks([c => rr(40, 30, 140, 24, 12, c), c => rr(40, 76, 140, 24, 12, c)], true), 'Nur eine angehakt',
    () => w1Checks([c => rr(40, 30, 140, 24, 12, c), c => rr(40, 76, 140, 24, 12, c)], false)],
  'Kurven': ['Welche Kurven der Skizze verwendet werden: alle oder nur die angehakten.', 'Alle', () => plate() + raw('M40 50C80 20 140 80 180 50M40 90C80 60 140 120 180 90', TK), 'Nur eine angehakt',
    () => plate() + raw('M40 50C80 20 140 80 180 50', TK) + raw('M40 90C80 60 140 120 180 90', 'oa-faint')],
  'Leitkurven (Skizze)': ['Die Skizze mit den Leitkurven. Die ersten zwei gewählten Kurven führen die Bahnen: Sie gehen gleitend von der einen in die andere über oder laufen quer von der einen zur anderen.', 'Leitkurven',
    () => plate() + raw('M40 34C90 24 130 24 180 34M40 100C90 86 130 86 180 100', 'oa-guide'), 'Bahnen dazwischen',
    () => plate() + raw('M40 34C90 24 130 24 180 34M40 100C90 86 130 86 180 100', 'oa-guide') + raw('M40 50C90 39 130 39 180 50M40 67C90 55 130 55 180 67M40 84C90 71 130 71 180 84')],
  'Leitkurve (Skizze)': ['Die Skizze mit der Leitkurve, von der aus der Bahnabstand auf der Oberfläche gemessen wird. Ohne Skizze beginnen die Bahnen am Rand des Bearbeitungsbereichs.', 'Rand des Bereichs',
    () => plate() + [0, 14, 28].map(o => rr(36 + o, 26 + o, 148 - 2 * o, 78 - 2 * o, 6, o ? 'oa-path' : 'oa-guide')).join(''), 'Leitkurve',
    () => plate() + raw('M36 80C90 30 130 100 184 50', 'oa-guide') + raw('M36 64C90 14 130 84 184 34M36 96C90 46 130 116 184 66')],
  'Anzahl': ['Wie viele es insgesamt sind, je nach Stelle im Dialog: Haltestege gleichmäßig um die Kontur, Bohrungen oder Nuten gleichmäßig um die Drehachse oder Wiederholungen im kreisförmigen Bahnmuster – das Original mitgezählt.', '3',
    () => y1Ring(3, 360), '6', () => y1Ring(6, 360)],
  'Versatz': ['Verschiebt die Höhe gegenüber dem Bezug, der unter „Von“ gewählt ist: positiv nach oben, negativ nach unten.', '0 mm', () => block() + lines([58], 30, 190, 'oa-guide'), '+ 10 mm',
    () => block() + lines([36], 30, 190, 'oa-guide') + dimV(196, 36, 58)],
  'Max. seitliche Zustellung': ['Größte Breite, die der Fräser je Bahn seitlich abnimmt, in Prozent des Werkzeugdurchmessers. Leer gilt der Wert des Werkzeugs.', 'Große Zustellung', () => pocketP() + lines([40, 65, 90], 54, 166),
    'Kleine Zustellung', () => pocketP() + lines([36, 46, 56, 66, 76, 86, 94], 54, 166)],
  'Seitliche Zustellung in mm': ['Dieselbe seitliche Zustellung als Maß in Millimetern. Beide Felder gehören zusammen: Wer eines ändert, ändert das andere mit.', 'Kleines Maß', () => w1Mm(14), 'Großes Maß', () => w1Mm(40)],
  'Bahnabstand in mm': ['Der Bahnabstand als Maß in Millimetern statt in Prozent des Werkzeugdurchmessers. Beide Felder gehören zusammen: Wer eines ändert, ändert das andere mit.', 'Kleines Maß', () => w1Mm(12), 'Großes Maß', () => w1Mm(36)],
  'Optimale Belastung': ['Breite, mit der der Fräser beim adaptiven Räumen seitlich im Material steht, in Prozent des Werkzeugdurchmessers. Die Bahn hält diesen Eingriff überall ein, auch in Ecken; typisch sind 8 bis 15 %.', 'Geringe Belastung',
    () => w1Load(6), 'Hohe Belastung', () => w1Load(20)],
  'Richtung': ['Wie die Bahnen laufen, je nach Operation: entlang X oder Y, hin und her oder immer in dieselbe Richtung – dann hebt das Werkzeug dazwischen ab. Bei angetriebenen Werkzeugen auf der Drehmaschine: axial in die Planfläche oder radial in den Durchmesser.',
    'Beide Richtungen', () => plate() + pl(zig(40, 30, 180, 100, 5)), 'Eine Richtung', () => plate() + lines([30, 47.5, 65, 82.5, 100], 40, 180) + rapid('M180 30L40 47.5M180 47.5L40 65M180 65L40 82.5M180 82.5L40 100')],
  'Rohteilversatz': ['Vergrößert die plangefräste Fläche ringsum um dieses Maß über das Rohteil hinaus – für Rohteile, die größer ausfallen als angegeben.', '0 mm', () => w1FaceOff(0), 'Mit Versatz', () => w1FaceOff(14)],
  'Max. Zustellung': [stepTip, ...stepPics],
  'Mehrere Schlichtdurchgänge': ['Schlichtet die Wand in mehreren dünnen Durchgängen statt in einem. Anzahl und Zustellung je Durchgang stehen in den Feldern darunter.', onOff[0], () => x1Fin(1, 6), onOff[1], () => x1Fin(3, 6)],
  'Steigung': ['Abstand von Gewindegang zu Gewindegang – der Weg je Umdrehung entlang der Gewindeachse. Beim Gewindebohren leer lassen, dann gilt die Steigung des Werkzeugs.', 'Kleine Steigung', () => threadP(12, 6.1), 'Große Steigung',
    () => threadP(6, 12.2)],
  'Bohrbild als Musterzyklus (Lochkreis / Raster)': ['Bohrungen auf einem Lochkreis oder in einem Raster gehen als ein Musterzyklus der Steuerung ins NC-Programm statt als einzelne Positionen. Steuerungen ohne solche Zyklen bekommen immer die einzelnen Koordinaten.',
    onOff[0], () => rr(60, 14, 100, 102, 3, 'oa-part') + range(6, i => raw('M70 ' + (28 + i * 15) + 'H' + (130 + ((i * 17) % 20)), 'oa-faint')).join(''), onOff[1],
    () => rr(60, 14, 100, 102, 3, 'oa-part') + raw('M70 28H146', 'oa-guide') + range(6, i => circ(110 + 24 * Math.cos(TAU * i / 6), 76 + 24 * Math.sin(TAU * i / 6), 4, 'oa-hole')).join('')],
  'Drehrichtung': ['Rechtsgewinde – der übliche Fall – oder Linksgewinde. Danach richtet sich, in welcher Richtung der Gewindefräser um die Bohrung läuft.', 'Rechtsgewinde', () => w1Hand(false), 'Linksgewinde', () => w1Hand(true)],
  'Tiefe': ['Wie tief gefräst wird, von der Oberfläche aus gemessen: beim Gravieren von der Fläche unter der Kurve, auf der Drehmaschine von der Planfläche oder vom Außendurchmesser.', 'Geringe Tiefe', () => w1Deep(14), 'Große Tiefe',
    () => w1Deep(56)],
  'Nach dem Ausgeben weiterzählen': ['Nach jedem Ausgeben des NC-Programms rückt die Startnummer weiter: Das nächste Programm beginnt mit der nächsten freien Seriennummer. Ausgeschaltet bleibt die Startnummer stehen.', onOff[0], () => z2Two('0004', '0004'),
    onOff[1], () => z2Two('0004', '0008')],
  'Nach Bereich sortieren': ['Fräst erst alle Bahnen eines zusammenhängenden Bereichs und geht dann zum nächsten – das spart Leerwege. Ausgeschaltet werden die Bahnen Stufe für Stufe über alle Bereiche hinweg gefräst.', onOff[0], () => w1Areas(false),
    onOff[1], () => w1Areas(true)],
  'Breite': ['Breite der Nut, entlang der Drehachse gemessen.', 'Schmale Nut', () => w1Groove(10), 'Breite Nut', () => w1Groove(34)],
  'Wand am Grund schlichten': ['Fährt nach dem Wirbelfräsen auf voller Tiefe einmal am Umriss des Langlochs entlang und glättet die Wand, an der die Kreisbahnen kleine Wellen lassen.', onOff[0], () => w1Troch(false), onOff[1], () => w1Troch(true)],
  'Vorige Operationen berücksichtigen': ['Lässt Tauchgänge weg, wo frühere Operationen des Setups das Material schon abgetragen haben.', onOff[0], () => w1Dots(false), onOff[1], () => w1Dots(true)],
  'Linie bei X': ['X-Lage der Linie, durch die die Werkzeugachse immer zeigt. Die Linie läuft parallel zu Y; das Werkzeug neigt sich nur quer zu ihr.', 'Kleiner Wert', () => w1Fan(70), 'Großer Wert', () => w1Fan(150)],
  'Linie bei Y': ['Y-Lage der Linie, durch die die Werkzeugachse immer zeigt. Die Linie läuft parallel zu X; das Werkzeug neigt sich nur quer zu ihr.', 'Kleiner Wert', () => w1Fan(84), 'Großer Wert', () => w1Fan(136)],
  'Nennmaß (leer = Kreis)': ['Das Nennmaß, auf das sich die Passung bezieht. Leer gilt der Durchmesser des gewählten Kreises.', 'Kleines Nennmaß', () => w1Dia(18), 'Großes Nennmaß', () => w1Dia(40)],
  'Nennmaß (Ø oder Breite)': ['Das Nennmaß, auf das sich die Passung bezieht: der Durchmesser oder die Breite der Form, die auf Maß gefräst wird.', 'Kleines Nennmaß', () => plate() + rr(80, 30, 60, 70, 4, 'oa-hole') + dimHh(65, 80, 140),
    'Großes Nennmaß', () => plate() + rr(50, 30, 120, 70, 4, 'oa-hole') + dimHh(65, 50, 170)],
  'Art': ['Wie die Bahnen dieser Operation wiederholt werden: in Reihen und Spalten, im Kreis um einen Mittelpunkt, gespiegelt an einer Linie oder an frei eingegebenen Punkten.', 'Linear', () => w1Grid(3, 2, 56, 0, 0, -44), 'Kreisförmig',
    () => w1Pk(range(6, i => [110 + 44 * Math.cos(TAU * i / 6), 65 - 40 * Math.sin(TAU * i / 6), i ? 'oa-part' : 'oa-cut']))],
  'Anzahl Richtung 1': ['Wie oft die Bahnen in der ersten Richtung vorkommen, das Original mitgezählt.', '2', () => w1Grid(2, 1, 44, 0), '4', () => w1Grid(4, 1, 44, 0)],
  'Abstand X': ['X-Anteil des Schritts von einer Kopie zur nächsten in der ersten Richtung – oder der ganzen Strecke, je nach „Abstand gilt als“.', 'Kleiner Abstand', () => w1Grid(3, 1, 34, 0), 'Großer Abstand', () => w1Grid(3, 1, 68, 0)],
  'Abstand Y': ['Y-Anteil des Schritts in der ersten Richtung. Zusammen mit dem Abstand X kann die Reihe auch schräg laufen.', '0 mm', () => w1Grid(3, 1, 60, 0), 'Mit Abstand Y', () => w1Grid(3, 1, 60, 30)],
  'Anzahl Richtung 2': ['Wie viele Reihen es in der zweiten Richtung gibt, die Reihe des Originals mitgezählt. Bei 1 bleibt es bei einer Reihe.', '1', () => w1Grid(3, 1, 60, 0), '3', () => w1Grid(3, 3, 60, 0, 0, -34)],
  'Abstand X (Richtung 2)': ['X-Anteil des Schritts von einer Reihe zur nächsten. Mit einem Wert ungleich 0 stehen die Reihen gegeneinander versetzt.', '0 mm', () => w1Grid(3, 2, 50, 0, 0, -44), 'Mit Abstand X', () => w1Grid(3, 2, 50, 0, 26, -44)],
  'Abstand Y (Richtung 2)': ['Y-Anteil des Schritts von einer Reihe zur nächsten.', 'Kleiner Abstand', () => w1Grid(3, 2, 56, 0, 0, -28), 'Großer Abstand', () => w1Grid(3, 2, 56, 0, 0, -66)],
  'Beidseitig (Richtung 1)': ['Legt die Kopien der ersten Richtung nach beiden Seiten des Originals an statt nur nach einer.', onOff[0], () => w1Both(false, false), onOff[1], () => w1Both(true, false)],
  'Beidseitig (Richtung 2)': ['Legt die Reihen der zweiten Richtung nach beiden Seiten des Originals an statt nur nach einer.', onOff[0], () => w1Both(false, true), onOff[1], () => w1Both(true, true)],
  'Original mitfräsen': ['Fräst auch an der ursprünglichen Stelle. Ausgeschaltet entstehen nur die Kopien – das Original dient dann nur als Vorlage.', onOff[0], () => w1Pk([[60, 65, 'oa-stock'], [110, 65], [160, 65]]), onOff[1],
    () => w1Pk([[60, 65, 'oa-cut'], [110, 65], [160, 65]])],
  'Gesamtwinkel': ['Winkel, über den die Kopien verteilt werden. Bei 360° stehen sie gleichmäßig rundum; bei einem kleineren Winkel liegt die letzte Kopie genau an seinem Ende.', '360°', () => y1Ring(6, 360), '180°', () => y1Ring(6, 180)],
  'Mitte X': ['X-Lage des Mittelpunkts, um den die Kopien im Kreis angeordnet werden, vom Nullpunkt aus gemessen.', 'Kleiner Wert', () => y2Circ(84, 65), 'Großer Wert', () => y2Circ(124, 65)],
  'Mitte Y': ['Y-Lage des Mittelpunkts, um den die Kopien im Kreis angeordnet werden, vom Nullpunkt aus gemessen.', 'Kleiner Wert', () => y2Circ(100, 74), 'Großer Wert', () => y2Circ(100, 54)],
  'Lage der Achse X': ['X-Wert der Spiegellinie; sie läuft parallel zu Y. Die Kopie liegt genauso weit hinter der Linie wie das Original davor.', 'Kleiner Wert', () => w1Mir(86, false), 'Großer Wert', () => w1Mir(118, false)],
  'Lage der Achse Y': ['Y-Wert der Spiegellinie; sie läuft parallel zu X. Die Kopie liegt genauso weit hinter der Linie wie das Original davor.', 'Kleiner Wert', () => w1Mir(70, true), 'Großer Wert', () => w1Mir(52, true)],
  'Eilgangrückzug zulassen': ['Das Werkzeug zieht sich im Eilgang zurück. Ausgeschaltet fährt es auch nach oben mit dem hohen Vorschub – für Maschinen, deren Eilgang nicht auf einer geraden Linie fährt.', onOff[0], () => w1Up(false), onOff[1], () => w1Up(true)],
  'Einfahrt': ['Das Werkzeug fährt auf einem Bogen oder einer Geraden an die Kontur heran, statt direkt an ihr einzutauchen – so bleibt keine Marke an der Wand. Radius, Winkel und Länge stehen in den Feldern darunter.', onOff[0],
    () => w1Edge(false, false), onOff[1], () => w1Edge(true, false)],
  'Ausfahrt': ['Das Werkzeug verlässt die Kontur auf einem Bogen oder einer Geraden, statt an ihr abzuheben – so bleibt keine Marke an der Wand.', onOff[0], () => w1Edge(true, false), onOff[1], () => w1Edge(true, true)],
  'Wie Einfahrt': ['Die Ausfahrt übernimmt Radius, Winkel und Länge der Einfahrt. Ausgeschaltet bekommt sie eigene Werte.', onOff[0], () => w1Edge(true, true, 20, 9), onOff[1], () => w1Edge(true, true, 20, 20)],
  'Ausfahrt im Bogen': ['Nach dem letzten Umlauf verlässt das Werkzeug die Wand auf einem Bogen statt gerade zur Mitte – so bleibt keine Marke an der Wand.', onOff[0], () => w1Hole(raw('M144 65H110')), onOff[1],
    () => w1Hole(raw('M144 65A17 17 0 0 0 110 65'))],
  'Ein- und Ausfahrt im Bogen': ['Der Gewindefräser fährt auf einem Halbkreis aus der Mitte in das Gewinde und ebenso wieder heraus – so bleibt keine Marke an der Einfahrstelle.', onOff[0], () => w1Hole(raw('M110 65H144')), onOff[1],
    () => w1Hole(raw('M110 65A17 17 0 0 1 144 65A17 17 0 0 1 110 65'))],
  'Helix-Rampenwinkel': ['Steigungswinkel der Schraubenlinie, auf der der Fräser ins Material eintaucht. Ein kleiner Winkel schont die Stirnschneiden, braucht aber mehr Umläufe.', 'Großer Winkel', () => holeP(2), 'Kleiner Winkel', () => holeP(5)],
  // ---- setup ----
  'setup|X-Achse': ['Legt die X-Richtung des Nullpunkts fest: eine ebene Fläche (ihre Senkrechte), eine Bohrung (ihre Achse) oder eine gerade Kante anklicken. Ohne Auswahl gilt die Richtung des Modells.', 'Entlang einer Kante',
    () => w1Dir3(60, 0, 0), 'Entlang einer anderen Kante', () => w1Dir3(0, -60, 0)],
  'setup|Y-Achse': ['Legt die Y-Richtung des Nullpunkts fest: eine ebene Fläche (ihre Senkrechte), eine Bohrung (ihre Achse) oder eine gerade Kante anklicken. Ohne Auswahl gilt die Richtung des Modells.', 'Entlang einer Kante',
    () => w1Dir3(0, -60, 0), 'Entlang einer anderen Kante', () => w1Dir3(60, 0, 0)],
  'setup|Z-Achse': ['Legt die Z-Richtung fest, also die Richtung der Spindel: eine ebene Fläche (ihre Senkrechte), eine Bohrung (ihre Achse) oder eine gerade Kante anklicken. Ohne Auswahl gilt die Richtung des Modells.', 'Senkrecht zur Deckfläche',
    () => w1Dir3(0, 0, 44), 'Senkrecht zur Seitenfläche', () => w1Dir3(-50, 0, 0)],
  'setup|Y-Achse umkehren': ['Dreht die gewählte Y-Richtung um.', onOff[0], () => w1Dir3(0, -60, 0), onOff[1], () => { const a = ip(-30, -30, 16), b = ip(-30, 30, 16); return box3(-30, -30, -20, 60, 60, 36) + arrow(f(a[0]), f(a[1]), f(b[0]), f(b[1])); }],
  'setup|X-Bezug': ['Die Stelle am Modell, die den X-Wert des Nullpunkts liefert: Kante, Ecke, Fläche oder Bohrung anklicken. Ohne Auswahl kommt X vom Rohteilpunkt.', 'Vom Rohteilpunkt', () => w1Org(36, 114), 'Kante am Teil', () => w1Org(60, 114)],
  'setup|Y-Bezug': ['Die Stelle am Modell, die den Y-Wert des Nullpunkts liefert: Kante, Ecke, Fläche oder Bohrung anklicken. Ohne Auswahl kommt Y vom Rohteilpunkt.', 'Vom Rohteilpunkt', () => w1Org(36, 114), 'Kante am Teil', () => w1Org(36, 90)],
  'setup|Z-Bezug': ['Die Stelle am Modell, die den Z-Wert des Nullpunkts liefert: Kante, Ecke, Fläche oder Bohrung anklicken. Ohne Auswahl kommt Z vom Rohteilpunkt.', 'Vom Rohteilpunkt', () => w1OrgZ(30), 'Fläche am Teil', () => w1OrgZ(54)],
  'setup|Modellpunkt': ['Der Punkt auf dem Rahmen um das Modell, der zum Nullpunkt wird: eine Ecke, eine Kantenmitte oder die Mitte, oben oder unten.', 'Ecke', () => w1Org(60, 90), 'Mitte', () => w1Org(110, 65)],
  'setup|Rohteilpunkt': ['Der Punkt auf der Rohteilbox, der zum Nullpunkt wird: eine Ecke, eine Kantenmitte oder die Mitte, oben oder unten.', 'Ecke', () => w1Org(36, 114), 'Mitte', () => w1Org(110, 65)],
  'setup|Übrige Achsen (Rohteil)': ['Der Punkt auf der Rohteilbox für alle Achsen, die keinen eigenen Bezug bekommen haben.', 'Ecke des Rohteils', () => w1Org(60, 114), 'Mitte des Rohteils', () => w1Org(60, 65)],
  'setup|Durchmesser': ['Durchmesser des runden Rohteils. Beim Drehen leer lassen, dann wird er aus dem Teil bestimmt.', 'Kleiner Durchmesser', () => w1Bar(8, 8, 6), 'Großer Durchmesser', () => w1Bar(8, 8, 22)],
  'setup|Achse': ['Die Achse des Setups, entlang der das runde Rohteil liegt.', 'Z-Achse', () => y1Stock(true), 'X-Achse', () => rr(30, 30, 160, 70, 0, 'oa-stock') + rr(60, 40, 100, 50, 4, 'oa-part') + raw('M14 65H206', 'oa-axis')],
  'setup|Breite (X)': ['Breite des Rohteils in X. Das Rohteil liegt mittig um das Teil.', 'Schmal', () => w1Box(96, 70), 'Breit', () => w1Box(170, 70)],
  'setup|Tiefe (Y)': ['Tiefe des Rohteils in Y. Das Rohteil liegt mittig um das Teil.', 'Geringe Tiefe', () => w1Box(120, 52), 'Große Tiefe', () => w1Box(120, 104)],
  'setup|Höhe (Z)': ['Höhe des Rohteils in Z. Die Oberkante liegt um den Rohteilversatz oben über dem Teil, der Rest geht nach unten.', 'Niedrig', () => w1BoxZ(46), 'Hoch', () => w1BoxZ(80)],
  'setup|Rohteilversatz oben': ['Wie viel Material das Rohteil über der Oberkante des Teils hat – das, was beim Planfräsen abgenommen wird.', 'Kleiner Versatz', () => w1Off(10, 4, 0), 'Großer Versatz', () => w1Off(10, 22, 0)],
  'setup|Rohteilversatz unten': ['Wie viel Material das Rohteil unter der Unterkante des Teils hat – zum Beispiel zum Spannen im Schraubstock.', '0 mm', () => w1Off(10, 6, 0), 'Mit Versatz', () => w1Off(10, 6, 24)],
  'setup|Seitlicher Rohteilversatz': ['Wie viel Material das Rohteil ringsum an den Seiten mehr hat als das Teil.', 'Kleiner Versatz', () => w1Off(4, 6, 0), 'Großer Versatz', () => w1Off(26, 6, 0)],
  'setup|Aufrunden auf nächste(n/s)': ['Rundet die Maße des Rohteils auf das nächste Vielfache dieses Werts auf – passend zu Material, das es in festen Abmessungen gibt. Bei 0 wird nicht gerundet.', 'Ohne Runden', () => w1Round(112), 'Aufgerundet',
    () => w1Round(120)],
  'setup|Länge': ['Länge des runden Rohteils entlang seiner Achse.', 'Kurz', () => w1Bar(6, 6, 10), 'Lang', () => w1Bar(34, 34, 10)],
  'setup|Rohteilversatz Vorderseite': ['Wie weit das Rohteil vorn über das Teil hinausragt. Bei fester Länge leer lassen, dann liegt das Teil mittig im Rohteil.', 'Kleiner Versatz', () => w1Bar(4, 10, 10), 'Großer Versatz', () => w1Bar(30, 10, 10)],
  'setup|Rohteilversatz Rückseite': ['Wie weit das Rohteil hinten über das Teil hinausragt – zum Beispiel für das Spannen.', 'Kleiner Versatz', () => w1Bar(10, 4, 10), 'Großer Versatz', () => w1Bar(10, 30, 10)],
  'setup|Radialer Rohteilversatz': ['Wie viel Material das runde Rohteil am Umfang mehr hat als das Teil, je Seite.', 'Kleiner Versatz', () => w1Bar(10, 10, 4), 'Großer Versatz', () => w1Bar(10, 10, 22)],
  'setup|Außendurchmesser': ['Außendurchmesser des Rohrs, aus dem das Teil entsteht.', 'Kleiner Durchmesser', () => w1Ring(44, 18), 'Großer Durchmesser', () => w1Ring(60, 18)],
  'setup|Innendurchmesser': ['Durchmesser der Bohrung im Rohr. Bei 0 ist das Rohteil ein voller Stab.', '0 mm', () => w1Ring(48, 0), 'Mit Bohrung', () => w1Ring(48, 18)],
  'setup|Innerer Rohteilversatz': ['Wie viel Material das Rohr innen mehr hat als das Teil: Die Bohrung des Rohteils ist je Seite um dieses Maß kleiner als die Bohrung des Teils.', 'Kleiner Versatz', () => w1Ring(48, 21), 'Großer Versatz', () => w1Ring(48, 10)],
  'setup|Reihenfolge': ['Je Werkzeug alle Teile: Ein Werkzeug bearbeitet erst alle Teile, bevor gewechselt wird – das spart Werkzeugwechsel. Teil für Teil: Ein Teil wird ganz fertig, dann folgt das nächste.', 'Je Werkzeug alle Teile', () => w1Ord(true),
    'Teil für Teil', () => w1Ord(false)],
  // ---- joints ----
  'joint|Name': ['Name des Gelenks, wie er im Browser und in der Bewegungsstudie steht.', 'Vorgegebener Name', () => fbList(0), 'Eigener Name', () => fbList(1)],
  'joint|X': ['X-Lage des Drehpunkts, um den sich die Komponente dreht.', 'Kleiner Wert', () => w1Piv(60, 98), 'Großer Wert', () => w1Piv(120, 98)],
  'joint|Y': ['Y-Lage des Drehpunkts, um den sich die Komponente dreht.', 'Kleiner Wert', () => w1Piv(80, 98), 'Großer Wert', () => w1Piv(80, 70)],
  'joint|Z': ['Z-Lage des Drehpunkts, um den sich die Komponente dreht.', 'Kleiner Wert', () => w1Piv(100, 98), 'Großer Wert', () => w1Piv(100, 62)],
  'joint|Versatz': ['Verschiebt dieses Gelenk gegenüber dem, was die Kopplung allein ergibt, um einen festen Wert – zum Einstellen der Ausgangslage.', 'Ohne Versatz', () => slideJ(40), 'Mit Versatz', () => slideJ(84) + arrowJ(44, 80, 52)],
  'joint|Steigung': ['Weg, um den sich die Mutter bei einer Umdrehung der Spindel verschiebt.', 'Kleine Steigung', () => w1Screw(9), 'Große Steigung', () => w1Screw(22)],
  'joint|Weg': ['Stellung des Schiebegelenks: die Strecke, um die die Komponente entlang der Achse verschoben ist. Der Regler darunter fährt dieselbe Bewegung.', 'Kleiner Weg', () => slideJ(40), 'Großer Weg', () => slideJ(120)],
  'joint|Weg entlang der Achse': ['Die zweite Bewegung des Drehschubgelenks: die Strecke, um die die Komponente entlang ihrer Drehachse verschoben ist.', 'Kleiner Weg', () => slideJ(50) + raw('M20 73H200', 'oa-axis'), 'Großer Weg',
    () => slideJ(116) + raw('M20 73H200', 'oa-axis')],
  'joint|Drehung': ['Drehung der Komponente in der Ebene, auf der sie gleitet.', 'Kleiner Winkel', () => armJ(0.3), 'Großer Winkel', () => armJ(1.2)],
  'joint|Weg 1': ['Verschiebung der Komponente in der ersten Richtung der Ebene, auf der sie gleitet.', 'Kleiner Weg', () => w1Plan(40, 50), 'Großer Weg', () => w1Plan(130, 50)],
  'joint|Weg 2': ['Verschiebung der Komponente in der zweiten Richtung der Ebene, auf der sie gleitet.', 'Kleiner Weg', () => w1Plan(88, 74), 'Großer Weg', () => w1Plan(88, 24)],
  'joint|Drehung um die Achse': ['Drehung der Komponente um ihre eigene Achse im Kugelgelenk.', '0°', () => w1Ball(0.4, 0), '60°', () => w1Ball(0.4, 1.05)],
  'joint|Neigung 1': ['Neigung der Komponente im Kugelgelenk um die erste Querachse.', 'Nach links', () => w1Ball(-0.6, 0), 'Nach rechts', () => w1Ball(0.6, 0)],
  'joint|Neigung 2': ['Neigung der Komponente im Kugelgelenk um die zweite Querachse.', 'Aufrecht', () => w1Ball(0, 0), 'Geneigt', () => w1Ball(0, 0, 0.55)],
};

Object.assign(PARAM, MODEL, MORE, REST, JOINT, SHEET, OPX1, OPX2, OPX3, OPX4, FEATX1, FEATX2, FEATBASE, RESTX3, RESTX2, RESTX1, MISSX, GENERIC);
const svg = body => `<svg class="opart" viewBox="0 0 220 130" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
export const PARAM_TIP_KEYS = Object.keys(PARAM);
// the key of a setting: its label in the dialog of an operation (ctx 'op'), else "kind of feature|label"; '' when there is no explanation
// (a feature without an explanation of its own for a field takes the shared one, "any|label")
const NO_SHARED = ['op', 'setup', 'joint', 'sketch', 'ui'];
export const paramKey = (label, ctx = 'op') => (ctx === 'op' ? (PARAM[label] && !label.includes('|') ? label : '') : PARAM[ctx + '|' + label] ? ctx + '|' + label : !NO_SHARED.includes(ctx) && PARAM['any|' + label] ? 'any|' + label : '');
// the explanation of a setting (German, to be translated), by its key; '' when there is none
export const paramTip = key => PARAM[key]?.[0] || '';
// its two pictures with their captions as HTML; tr translates the captions; '' when the setting has no pictures
export function paramArt(key, tr = s => s) {
  const p = PARAM[key];
  if (!p || p.length < 5) return '';
  const fig = (cap, fn) => `<figure>${svg(fn())}<figcaption>${tr(cap).replace(/[&<>]/g, '')}</figcaption></figure>`;
  return `<div class="pa-pair">${fig(p[1], p[2])}${fig(p[3], p[4])}</div>`;
}
