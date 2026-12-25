// Toolpath generation: 2D (face, contour, pocket, chamfer, drill, helical bore)
// and 3D (Z-level roughing, parallel finishing) strategies.
import * as THREE from 'three';
import { parseFit, fitMid } from './fits.js';
import { entityPolys, entityOutlines, buildRegions, signedArea, ensureCCW, pointInPoly, chainLoops } from './profiles.js';
import { basis, toWorld } from './plane.js';
import { buildHeightmap, dropCutter as dropCutterRaw, cornerOf } from './heightmap.js';

// Surface of the current 3D operation ("Flächen-Manager"): ignored faces are left out of the
// base heightmap, avoided / fixture / machined groups add their own clearance (radial = bigger tool, axial = higher).
let SURF = null, CUR = null;
const grownTools = new WeakMap();
// Stock to leave on 3D surfaces is measured normal to the surface: the height queries use the tool grown by it
// (radius + stl) and add it on top, so steep walls keep it sideways too. Exact for ball cutters; flat and bull
// cutters get it sideways and on top. Form, chamfer and drill tools keep the plain vertical allowance.
const grownStl = new WeakMap();
function growStl(tool, stl) {
  if (!stl || tool.profile || !['ball', 'flat'].includes(toolBase(tool))) return tool;
  let m = grownStl.get(tool);
  if (!m) grownStl.set(tool, (m = new Map()));
  let g = m.get(stl);
  // (a torus cutter grows in its corner radius too: the same middle circle, a thicker tube)
  if (!g) m.set(stl, (g = { ...tool, dia: Math.max(0.01, tool.dia + 2 * stl), ...(cornerOf(tool) > 0 ? { cornerR: cornerOf(tool) + stl } : {}) }));
  return g;
}
function dropCutter(hm, x, y, tool, floor) {
  if (!SURF) return dropCutterRaw(hm, x, y, tool, floor);
  let z = dropCutterRaw(SURF.base || hm, x, y, tool, floor);
  for (const g of SURF.groups) {
    let m = grownTools.get(tool);
    if (!m) grownTools.set(tool, (m = new Map()));
    let tg = m.get(g.radial);
    if (!tg) m.set(g.radial, (tg = { ...tool, dia: tool.dia + 2 * g.radial }));
    const zz = dropCutterRaw(g.hm, x, y, tg, -Infinity) + g.axial;
    if (zz > z) z = zz;
  }
  return z;
}
import { adaptiveLevel } from './adaptive.js';
import { findMachine } from './machines.js';
import { defaultStickout, defaultHolderDia } from './sim.js';
import { generateTurnSetup, TURN_OPS } from './turning.js';
import { MeshBVH } from 'three-mesh-bvh';

export const RAPID_FEED = 3000; // mm/min, assumed for time estimates
export const OP_TYPES = {
  face: 'Planfräsen',
  contour: '2D-Kontur',
  pocket: '2D-Tasche',
  adaptive: '2D-Adaptiv',
  chamfer: '2D-Fase',
  drill: 'Bohren',
  bore: 'Helix-Bohren',
  thread: 'Gewindefräsen',
  trace: 'Gravieren / Kurve',
  rough3d: '3D-Räumen',
  parallel3d: '3D-Parallel',
  contour3d: '3D-Kontur (Wasserlinie)',
  horizontal3d: '3D-Horizontal (Planflächen)',
  steep3d: '3D-Steil & Flach',
  scallop3d: 'HSC-Kontur',
  adaptive3d: 'Adaptives 3D-Schruppen',
  pocket3d: '3D-Versatz-Schruppen',
  flat3d: 'Flach',
  ramp3d: 'Materialeinfahrt',
  pencil3d: 'Hohlkehle',
  morphspiral3d: 'Morph-Spirale',
  blend3d: 'Leitkurven-Blend',
  guidemorph3d: 'Leitkurven-Morph',
  corner3d: 'Ecke',
  flow3d: 'Fluss',
  morph3d: 'Flächen-Morph',
  deburr3d: 'Entgraten',
  geodesic3d: 'Geodätische Linie',
  spiral3d: '3D-Spirale',
  radial3d: '3D-Radial',
  project3d: '3D-Projizieren',
  slot: '2D-Nut',
  circular: 'Kreistasche',
  vcarve: 'V-Gravur',
  probe: 'Antasten (WKS)',
  plunge3d: 'Tauchschruppen',
  manual: 'Manuelle NC',
  rotary: '4-Achs-Rotation',
  rotaryRough: '4-Achs-Schruppen',
  rotaryWrap: '4-Achs-Abwickeln',
  ...TURN_OPS,
};
export const AXIAL_CUT_OPS = ['parallel3d', 'scallop3d', 'spiral3d', 'radial3d', 'morphspiral3d', 'project3d', 'pencil3d', 'blend3d', 'guidemorph3d', 'corner3d', 'flow3d', 'morph3d', 'geodesic3d', 'flat3d'];
export const OPS_3D = ['rough3d', 'parallel3d', 'contour3d', 'horizontal3d', 'steep3d', 'scallop3d', 'spiral3d', 'radial3d', 'adaptive3d', 'pocket3d', 'flat3d', 'ramp3d', 'pencil3d', 'morphspiral3d', 'blend3d', 'guidemorph3d', 'corner3d', 'flow3d', 'morph3d', 'deburr3d', 'geodesic3d', 'plunge3d'];
// Manual NC: lines in the program without a toolpath ("Manuelle NC")
export const MANUAL_KINDS = { comment: 'Kommentar', stop: 'Programmhalt (M0)', optstop: 'Wahlweiser Halt (M1)', dwell: 'Verweilzeit', code: 'NC-Code durchreichen', message: 'Meldung für den Bediener',
  alarm: 'Alarm', callProg: 'Programm aufrufen', forceTool: 'Werkzeugwechsel erzwingen',
  toolBreak: 'Werkzeugbruchkontrolle', toolMeasure: 'Werkzeug vermessen', chipOn: 'Späneförderer ein', chipOff: 'Späneförderer aus',
  doorOpen: 'Tür öffnen', doorClose: 'Tür schließen', clean: 'Bauteil reinigen', calibrate: 'Kalibrieren', action: 'Aktion der Maschine',
  barFeed: 'Stangenvorschub', barPull: 'Stangenrückzug', catcherOn: 'Teilefänger vor', catcherOff: 'Teilefänger zurück', subGrab: 'Gegenspindel: Teil übernehmen', subReturn: 'Gegenspindel zurückfahren' };
// functions of the machine whose code differs from machine to machine: the user enters it, the kind names it in the program
export const MANUAL_MACHINE = ['toolBreak', 'toolMeasure', 'chipOn', 'chipOff', 'doorOpen', 'doorClose', 'clean', 'calibrate', 'action', 'barFeed', 'barPull', 'catcherOn', 'catcherOff', 'subGrab', 'subReturn'];
// part handling on a lathe: these kinds carry values (position, feed, speed, dwell) that the entered code can use as {z} {f} {s} {dwell}
export const MANUAL_HANDLING = ['subGrab', 'subReturn', 'barPull', 'barFeed'];
export const PATTERN_KINDS = { none: 'Kein Muster', linear: 'Linear (Reihen und Spalten)', circular: 'Kreisförmig', mirror: 'Gespiegelt', points: 'An Punkten (Versatz X Y)' };
export const TOOL_TYPES = {
  ball: 'Kugelkopffräser', torus: 'Torusfräser', flat: 'Schaftfräser', facemill: 'Planfräser', tapered: 'Konusfräser', radius: 'Radienfräser', chamfer: 'Gravur-/Fasenfräser',
  dovetail: 'Schwalbenschwanzfräser', lollipop: 'Lollipop-Fräser', slot: 'Nutenfräser', thread: 'Gewindefräser', barrel: 'Kreissegment Tonne', lens: 'Kreissegment Linse', oval: 'Kreissegment Oval', segtaper: 'Kreissegment Verjüngung',
  boringbar: 'Bohrstange', counterbore: 'Zylindrische Senkung', drill: 'Bohrer', center: 'Zentrierbohrer', spot: 'NC-Anbohrer', ream: 'Reibahle', countersink: 'Konische Senkung', tap: 'Gewindebohrer',
  turn: 'Drehen - allgemein', turnbore: 'Drehen - Bohren', groove: 'Drehen - Einstechen', tthread: 'Drehen - Gewinde',
  form: 'Formfräser', waterjet: 'Wasserstrahl', laser: 'Laserschneidwerkzeug', plasma: 'Plasmaschneider', probe: 'Antasten (3D-Taster)', holder: 'Halter',
  arcwire: 'Lichtbogendraht', laserpowder: 'Laser-Pulver', laserwire: 'Laserdraht',
};
// How the toolpath strategies treat each tool type (null = cannot cut: holders, additive heads)
export const TOOL_BASE = {
  tapered: 'flat', radius: 'flat', dovetail: 'flat', slot: 'flat', boringbar: 'flat', counterbore: 'flat', facemill: 'flat', torus: 'flat',
  lollipop: 'ball', barrel: 'ball', lens: 'ball', oval: 'ball', segtaper: 'ball',
  center: 'drill', spot: 'drill', countersink: 'chamfer', turnbore: 'turn',
  waterjet: 'flat', laser: 'flat', plasma: 'flat', holder: null, arcwire: null, laserpowder: null, laserwire: null,
};
export const toolBase = t => (t.type === 'tapered' && t.taperTip === 'ball' ? 'ball' : t.type in TOOL_BASE ? TOOL_BASE[t.type] : t.type);
export const ORIENTATIONS = {
  top: 'Oben (Z+ nach oben)',
  bottom: 'Unten (gewendet)',
  front: 'Vorderseite (−Y nach oben)',
  back: 'Rückseite (+Y nach oben)',
  left: 'Links (−X nach oben)',
  right: 'Rechts (+X nach oben)',
};

// Rotation from model space into the setup's machine frame (tool along −Z).
// Accepts an orientation name or a whole setup (picked Z/X axes, flips).
export function setupMatrix(setup) {
  if (!setup || typeof setup === 'string') return presetMatrix(setup);
  if (setup.wcsMode === 'axes') {
    // picked axes ("Z-Achse/-Ebene und X-Achse", "… und Y-Achse", "X- und Y-Achse")
    const V = (a, flip) => (Array.isArray(a) ? new THREE.Vector3(...a).normalize().multiplyScalar(flip ? -1 : 1) : null);
    const pair = setup.axesPair || 'zx';
    let x, y, z;
    const perp = v => new THREE.Vector3(Math.abs(v.x) < 0.9 ? 1 : 0, Math.abs(v.x) < 0.9 ? 0 : 1, 0).addScaledVector(v, -(Math.abs(v.x) < 0.9 ? v.x : v.y)).normalize();
    const ortho = (v, n) => { const w = v.clone().addScaledVector(n, -v.dot(n)); return w.lengthSq() < 1e-8 ? perp(n) : w.normalize(); };
    if (pair === 'xy') {
      x = V(setup.xAxis, setup.flipX) || new THREE.Vector3(1, 0, 0);
      y = ortho(V(setup.yAxis, setup.flipY) || new THREE.Vector3(0, 1, 0), x);
      z = new THREE.Vector3().crossVectors(x, y);
    } else if (pair === 'zy') {
      z = V(setup.zAxis, setup.flipZ) || new THREE.Vector3(0, 0, 1);
      y = ortho(V(setup.yAxis, setup.flipY) || perp(z), z);
      x = new THREE.Vector3().crossVectors(y, z);
    } else {
      z = V(setup.zAxis, setup.flipZ) || new THREE.Vector3(0, 0, 1);
      x = ortho(V(setup.xAxis, setup.flipX) || perp(z), z);
      y = new THREE.Vector3().crossVectors(z, x);
    }
    // columns = setup axes in model space; the inverse of a rotation is its transpose
    return new THREE.Matrix4().makeBasis(x, y, z).transpose();
  }
  let m = presetMatrix(setup.orientation);
  if (setup.flipZ) m = new THREE.Matrix4().makeRotationX(Math.PI).multiply(m);
  if (setup.flipX) m = new THREE.Matrix4().makeRotationZ(Math.PI).multiply(m);
  return m;
}

export function originLabel(s) {
  if (s?.originMode === 'modelOrigin') return 'Modellursprung';
  if (s?.originMode === 'pick') {
    const r = s.originRef || {};
    return 'Bezüge ' + ['x', 'y', 'z'].map(k => `${k.toUpperCase()}: ${r[k]?.label || 'Rohteil'}`).join(', ');
  }
  if (s?.originMode === 'stock' || s?.originMode === 'model') {
    const [px, py, pz] = Array.isArray(s.originPt) ? s.originPt : [0, 0, 1];
    const X = ['links', 'Mitte', 'rechts'][Math.round(px * 2)], Y = ['vorne', 'Mitte', 'hinten'][Math.round(py * 2)], Z = ['unten', 'Mitte', 'oben'][Math.round(pz * 2)];
    return `${s.originMode === 'stock' ? 'Rohteil' : 'Modellrahmen'} ${Z}, ${Y} ${X}`;
  }
  return ORIGINS[s?.origin] || ORIGINS['top-corner'];
}

export function orientationLabel(setup) {
  if (setup?.wcsMode === 'axes') return 'Z-/X-Achse gewählt' + (setup.flipZ ? ', Z umgekehrt' : '') + (setup.flipX ? ', X umgekehrt' : '');
  return (ORIENTATIONS[setup?.orientation] || ORIENTATIONS.top) + (setup?.flipZ ? ', Z umgekehrt' : '') + (setup?.flipX ? ', X umgekehrt' : '');
}

function presetMatrix(orientation) {
  const m = new THREE.Matrix4();
  switch (orientation) {
    case 'bottom': return m.makeRotationX(Math.PI);
    case 'front': return m.makeRotationX(-Math.PI / 2);
    case 'back': return m.makeRotationX(Math.PI / 2);
    case 'left': return m.makeRotationY(Math.PI / 2);
    case 'right': return m.makeRotationY(-Math.PI / 2);
    default: return m;
  }
}
export const ORIGINS = {
  'top-corner': 'Rohteil oben, vorne links',
  'top-center': 'Rohteil oben, Mitte',
  'bottom-corner': 'Rohteil unten, vorne links',
  model: 'Modell-Ursprung',
};

const S = 1000; // Clipper integer scale
const CL = () => window.ClipperLib;
const toC = poly => poly.map(([x, y]) => ({ X: Math.round(x * S), Y: Math.round(y * S) }));
const fromC = path => path.map(p => [p.X / S, p.Y / S]);

function offsetPaths(paths, delta, sharp = false) {
  const L = CL();
  const co = new L.ClipperOffset(sharp ? 4 : 2, 0.01 * S);
  co.AddPaths(paths, sharp ? L.JoinType.jtMiter : L.JoinType.jtRound, L.EndType.etClosedPolygon);
  const out = new L.Paths();
  co.Execute(out, delta * S);
  return out;
}

function clip(subj, clipPaths, type, fill = 'pftNonZero') {
  const L = CL();
  const c = new L.Clipper();
  // strictly simple output: regions that only touch (one raster cell apart, holes meeting in a corner) come out
  // as separate polygons instead of one loop with a zero-width bridge, which a pass along the outline would cut
  c.StrictlySimple = true;
  c.AddPaths(subj, L.PolyType.ptSubject, true);
  if (clipPaths) c.AddPaths(clipPaths, L.PolyType.ptClip, true);
  const out = new L.Paths();
  c.Execute(L.ClipType[type], out, L.PolyFillType[fill], L.PolyFillType[fill]);
  return out;
}
const unionEvenOdd = paths => clip(paths, null, 'ctUnion', 'pftEvenOdd');

// common CAD/CAM "Rohteil → Modus"
export const STOCK_MODES = {
  fixed: 'Quader mit fester Größe', margin: 'Relative Quadergröße', cylFixed: 'Zylinder mit fester Größe', cyl: 'Relative Zylindergröße',
  tubeFixed: 'Rohr mit fester Größe', tube: 'Rohr mit relativer Größe', solid: 'Von Volumenkörper', boundingSolid: 'Von begrenzendem Volumenkörper', prevSetup: 'Von vorherigem Setup',
};
export const STOCK_MATERIALS = {
  alu: ['Aluminium (EN AW-6082)', 0xc9ced4], alu7075: ['Aluminium hochfest (EN AW-7075)', 0xbec4cb], steel: ['Baustahl (S235 / C45)', 0x8f969c],
  steelTool: ['Werkzeugstahl (1.2379)', 0x7d848a], stainless: ['Edelstahl (1.4301)', 0xa9afb4], cast: ['Grauguss (EN-GJL-250)', 0x6f7479],
  brass: ['Messing (CuZn39Pb3)', 0xc9a24a], copper: ['Kupfer (Cu-ETP)', 0xc07a4f], titanium: ['Titan (Grade 5)', 0x9a9a92],
  pom: ['Kunststoff POM', 0xeeeeea], pa: ['Kunststoff PA6', 0xe9e2cf], pe: ['Kunststoff PE-HD', 0xf2f2f2], wood: ['Holz (Buche)', 0xc9a86a], mdf: ['MDF', 0xa88a62], foam: ['Modellbauschaum', 0xe8d46a],
};

// geo: { bodies (setup frame), all (all bodies, world), T, project } for cylinders, solids and the previous setup
export function computeStock(box, s, geo = null) {
  const st = computeStockBox(box, s, geo);
  // model box (for origins "point on model box")
  return { ...st, material: s.stockMaterial || null, materialColor: s.stockMaterialColor || null, mMinX: box.min.x, mMaxX: box.max.x, mMinY: box.min.y, mMaxY: box.max.y };
}

// top of the stock material above (x, y); -Infinity where there is none (cylinder, tube, solid stock)
export function stockTopAt(st, x, y) {
  const sh = st.shape;
  if (!sh) return st.top;
  if (sh.type === 'map') {
    const hm = sh.hm, i = Math.round((x - hm.minX) / hm.res), j = Math.round((y - hm.minY) / hm.res);
    return i >= 0 && j >= 0 && i < hm.nx && j < hm.ny ? hm.h[j * hm.nx + i] : -Infinity;
  }
  if (sh.axis === 'z') { const d = Math.hypot(x - sh.cu, y - sh.cv); return d <= sh.r + 1e-9 && d >= sh.ri - 1e-9 ? sh.hi : -Infinity; }
  const along = sh.axis === 'x' ? x : y, u = sh.axis === 'x' ? y : x;
  if (along < sh.lo - 1e-9 || along > sh.hi + 1e-9) return -Infinity;
  const du = u - sh.cu;
  return Math.abs(du) <= sh.r ? sh.cv + Math.sqrt(sh.r * sh.r - du * du) : -Infinity;
}
// lower end of the stock material at (x, y): the stock bottom, or – for stock from a previous setup – where
// its top piece of material ends (air under a skin)
export function stockBotAt(st, x, y) {
  const hm = st.shape?.type === 'map' ? st.shape.hm : null;
  if (!hm?.hb) return st.bottom;
  const i = Math.round((x - hm.minX) / hm.res), j = Math.round((y - hm.minY) / hm.res);
  return i >= 0 && j >= 0 && i < hm.nx && j < hm.ny ? Math.max(st.bottom, hm.hb[j * hm.nx + i]) : st.bottom;
}
// outline of the stock seen from above (Clipper paths) – a circle for an upright cylinder/tube
function stockOutline(stock) {
  const sh = stock.shape;
  if (sh?.type === 'cyl' && sh.axis === 'z') {
    const circ = (r, rev) => { const pts = []; for (let k = 0; k < 96; k++) { const a = (2 * Math.PI * k) / 96 * (rev ? -1 : 1); pts.push([sh.cu + r * Math.cos(a), sh.cv + r * Math.sin(a)]); } return toC(pts); };
    return sh.ri > 0 ? [circ(sh.r), circ(sh.ri, true)] : [circ(sh.r)];
  }
  return [toC([[stock.minX, stock.minY], [stock.maxX, stock.minY], [stock.maxX, stock.maxY], [stock.minX, stock.maxY]])];
}

const AX = ['x', 'y', 'z'];
// stock box from the axis ranges; for a cylinder the radial axes are centred on its axis
function boxFromRanges(R, box) {
  return { minX: R.x[0], maxX: R.x[1], minY: R.y[0], maxY: R.y[1], top: R.z[1], bottom: R.z[0], modelTop: box.max.z, modelBottom: box.min.z };
}
// radial extent of the part around an axis through (cu, cv)
function radialExtent(geo, ax, cu, cv) {
  const [ua, va] = AX.filter(a => a !== ax);
  let rMax = 0, rMin = Infinity;
  // distance from the axis to a triangle seen along the axis (0 when the axis passes through it)
  const triDist = (a, b, c) => {
    const cr = (p, q) => (q[0] - p[0]) * (-p[1]) - (q[1] - p[1]) * (-p[0]);
    const s1 = cr(a, b), s2 = cr(b, c), s3 = cr(c, a);
    if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) return 0;
    const seg = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(p[0] * dx + p[1] * dy) / L)) : 0; return Math.hypot(p[0] + t * dx, p[1] + t * dy); };
    return Math.min(seg(a, b), seg(b, c), seg(c, a));
  };
  for (const b of geo?.bodies || []) {
    const pos = b.geometry.attributes.position, idx = b.geometry.index;
    const P = i => { const v = { x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) }; return [v[ua] - cu, v[va] - cv]; };
    for (let i = 0; i < pos.count; i++) { const q = P(i), r = Math.hypot(q[0], q[1]); if (r > rMax) rMax = r; }
    const nt = idx ? idx.count / 3 : pos.count / 3;
    for (let f = 0; f < nt && rMin > 0; f++) {
      const [i0, i1, i2] = [0, 1, 2].map(k => (idx ? idx.getX(f * 3 + k) : f * 3 + k));
      rMin = Math.min(rMin, triDist(P(i0), P(i1), P(i2)));
    }
  }
  return { rMax, rMin: Number.isFinite(rMin) ? rMin : 0 };
}
function cylinderStock(box, s, geo, fixed, tube) {
  const ax = s.stockAxisPick ? s.stockAxis || 'z' : 'z';
  const [ua, va] = AX.filter(a => a !== ax);
  const cu = (box.min[ua] + box.max[ua]) / 2, cv = (box.min[va] + box.max[va]) / 2;
  const ext = radialExtent(geo, ax, cu, cv);
  const rModel = ext.rMax || Math.hypot(box.max[ua] - box.min[ua], box.max[va] - box.min[va]) / 2;
  const mLen = box.max[ax] - box.min[ax];
  const round = +s.stockRound || 0, up = v => (round > 0 ? Math.ceil(v / round - 1e-9) * round : v);
  let r, ri = 0, front, back;
  if (fixed) {
    r = Math.max(+s.stockDia / 2 || 0, rModel);
    const len = Math.max(+s.stockLen || 0, mLen);
    front = Math.min(Math.max(0, +(s.stockFront ?? (len - mLen) / 2) || 0), len - mLen);
    back = len - mLen - front;
    if (tube) ri = Math.max(0, Math.min(+s.stockInner / 2 || 0, ext.rMin));
  } else {
    r = up(2 * (rModel + (+(s.stockRadial ?? 1) || 0))) / 2;
    front = +(s.stockFront ?? 1) || 0;
    back = +(s.stockBack ?? 1) || 0;
    if (tube) ri = Math.max(0, ext.rMin - (+s.stockInnerOff || 0));
  }
  const lo = box.min[ax] - back, hi = box.max[ax] + front;
  const R = { [ax]: [lo, hi], [ua]: [cu - r, cu + r], [va]: [cv - r, cv + r] };
  return { ...boxFromRanges(R, box), shape: { type: 'cyl', axis: ax, cu, cv, r, ri, lo, hi } };
}
// box of one body (world) in the setup frame
function bodyBoxIn(geo, id) {
  const b = (geo?.all || []).find(x => x.id === id);
  if (!b) return null;
  const g = b.geometry.clone().applyMatrix4(geo.T);
  g.computeBoundingBox();
  return { box: g.boundingBox.clone(), g };
}

function computeStockBox(box, s, geo) {
  const mode = s.stockMode || 'margin';
  // "Rohteilversatz": none, the same on all sides, or sides / top / bottom each
  if ((mode === 'margin' || mode === 'boundingSolid') && (s.stockOffMode === 'none' || s.stockOffMode === 'all')) {
    const a = s.stockOffMode === 'all' ? Math.max(0, +s.marginAll || 0) : 0;
    s = { ...s, marginSide: a, marginTop: a, marginBottom: a };
  }
  if (mode === 'cyl' || mode === 'cylFixed' || mode === 'tube' || mode === 'tubeFixed') return cylinderStock(box, s, geo, mode.endsWith('Fixed'), mode.startsWith('tube'));
  if (mode === 'solid' || mode === 'boundingSolid') {
    const bb = s.stockBody && bodyBoxIn(geo, s.stockBody);
    if (bb) {
      const B = bb.box;
      if (mode === 'boundingSolid') {
        const m = +s.marginSide || 0;
        return { minX: B.min.x - m, maxX: B.max.x + m, minY: B.min.y - m, maxY: B.max.y + m, top: B.max.z + (+s.marginTop || 0), bottom: B.min.z - (+s.marginBottom || 0), modelTop: box.max.z, modelBottom: box.min.z };
      }
      const st = { minX: B.min.x, maxX: B.max.x, minY: B.min.y, maxY: B.max.y, top: B.max.z, bottom: B.min.z, modelTop: box.max.z, modelBottom: box.min.z };
      // the shape of the stock body seen from above
      if (geo.heightmap) st.shape = { type: 'map', hm: geo.heightmap([{ geometry: bb.g }], st) };
      return st;
    }
  }
  if (mode === 'prevSetup' && geo?.project) {
    const setups = geo.project.cam.setups, i = setups.findIndex(x => x.id === s.id);
    const prev = i > 0 ? setups[i - 1] : null;
    if (prev && prev.kind !== 'turn' && (geo.depth || 0) < 8) {
      const Tp = setupMatrix(prev);
      const pb = setupBodies(geo.all, prev).map(b => ({ geometry: b.geometry.clone().applyMatrix4(Tp) }));
      const pbox = new THREE.Box3();
      for (const b of pb) { b.geometry.computeBoundingBox(); if (b.geometry.attributes.position.count) pbox.union(b.geometry.boundingBox); }
      if (!pbox.isEmpty()) {
        const ps = computeStockBox(pbox, prev, { ...geo, bodies: pb, T: Tp, depth: (geo.depth || 0) + 1 });
        // previous stock (corners or cylinder rims) → world → this setup
        const M = new THREE.Matrix4().copy(geo.T).multiply(new THREE.Matrix4().copy(Tp).invert());
        const pts = [];
        const sh = ps.shape;
        if (sh?.type === 'cyl') {
          const [ua, va] = AX.filter(a => a !== sh.axis);
          for (const t of [sh.lo, sh.hi]) for (let k = 0; k < 32; k++) { const a = (2 * Math.PI * k) / 32, v = { [sh.axis]: t, [ua]: sh.cu + sh.r * Math.cos(a), [va]: sh.cv + sh.r * Math.sin(a) }; pts.push(new THREE.Vector3(v.x, v.y, v.z)); }
        } else for (const x of [ps.minX, ps.maxX]) for (const y of [ps.minY, ps.maxY]) for (const z of [ps.bottom, ps.top]) pts.push(new THREE.Vector3(x, y, z));
        const B = new THREE.Box3().setFromPoints(pts.map(q => q.applyMatrix4(M)));
        const st = { minX: B.min.x, maxX: B.max.x, minY: B.min.y, maxY: B.max.y, top: B.max.z, bottom: B.min.z, modelTop: box.max.z, modelBottom: box.min.z };
        if (sh?.type === 'cyl') {
          // the cylinder axis in this setup (kept as a cylinder when it lines up with X, Y or Z)
          const dir = new THREE.Vector3(...AX.map(a => (a === sh.axis ? 1 : 0))).transformDirection(M);
          const ax = AX.find(a => Math.abs(dir[a]) > 0.999);
          if (ax) {
            const [ua, va] = AX.filter(a => a !== ax);
            st.shape = { type: 'cyl', axis: ax, cu: (B.min[ua] + B.max[ua]) / 2, cv: (B.min[va] + B.max[va]) / 2, r: sh.r, ri: sh.ri, lo: B.min[ax], hi: B.max[ax] };
          }
        }
        // what the previous setup has cut away: its remaining material, seen from above in this setup
        const pg = geo.prevGen;
        if (!geo.depth && pg?.stock && pg.setup?.id === prev.id) {
          const rem = remainingStock(pg);
          if (rem) { st.shape = { type: 'map', hm: projectRemaining(rem, new THREE.Matrix4().copy(M).invert(), st) }; st.fromPrev = true; }
        }
        return st;
      }
    }
  }
  const round = +s.stockRound || 0, up = v => (round > 0 ? Math.ceil(v / round - 1e-9) * round : v);
  if (s.stockMode === 'fixed') {
    // fixed block centred on the part in XY; the part sits marginTop below the stock top
    const W = Math.max(+s.stockW || 0, box.max.x - box.min.x), D = Math.max(+s.stockD || 0, box.max.y - box.min.y);
    const top = box.max.z + (+s.marginTop || 0);
    const H = Math.max(+s.stockH || 0, top - box.min.z);
    const cx = (box.min.x + box.max.x) / 2, cy = (box.min.y + box.max.y) / 2;
    return { minX: cx - W / 2, maxX: cx + W / 2, minY: cy - D / 2, maxY: cy + D / 2, top, bottom: top - H, modelTop: box.max.z, modelBottom: box.min.z };
  }
  const st = {
    minX: box.min.x - s.marginSide, maxX: box.max.x + s.marginSide,
    minY: box.min.y - s.marginSide, maxY: box.max.y + s.marginSide,
    top: box.max.z + s.marginTop, bottom: box.min.z - s.marginBottom,
    modelTop: box.max.z, modelBottom: box.min.z,
  };
  // "Aufrunden auf nächste(n/s)": sizes rounded up, the part stays centred, the top stays put
  if (round > 0) {
    const grow = (lo, hi) => { const d = up(hi - lo) - (hi - lo); return [lo - d / 2, hi + d / 2]; };
    [st.minX, st.maxX] = grow(st.minX, st.maxX);
    [st.minY, st.maxY] = grow(st.minY, st.maxY);
    st.bottom = st.top - up(st.top - st.bottom);
  }
  return st;
}

// Origin of the work coordinate system. `s` is a setup (point on the stock or model
// box, or the model origin) or one of the older preset names.
export function originOf(s, stock) {
  if (s && typeof s === 'object') {
    const mode = s.originMode || null;
    if (mode === 'modelOrigin') return { x: 0, y: 0, z: 0 };
    if (mode === 'pick') {
      // each axis from its own reference (edge, corner, face, hole); the rest from the stock box point
      const out = originOf({ ...s, originMode: 'stock' }, stock);
      const T = setupMatrix(s);
      for (const k of ['x', 'y', 'z']) {
        const r = s.originRef?.[k];
        if (Array.isArray(r?.p)) out[k] = new THREE.Vector3(...r.p).applyMatrix4(T)[k];
      }
      return out;
    }
    if (mode === 'stock' || mode === 'model') {
      const [px, py, pz] = Array.isArray(s.originPt) ? s.originPt : [0, 0, 1];
      const b = mode === 'model' && stock.mMinX != null
        ? { minX: stock.mMinX, maxX: stock.mMaxX, minY: stock.mMinY, maxY: stock.mMaxY, bottom: stock.modelBottom, top: stock.modelTop } : stock;
      return { x: b.minX + px * (b.maxX - b.minX), y: b.minY + py * (b.maxY - b.minY), z: b.bottom + pz * (b.top - b.bottom) };
    }
    return originOf(s.origin, stock);
  }
  const kind = s;
  switch (kind) {
    case 'top-center': return { x: (stock.minX + stock.maxX) / 2, y: (stock.minY + stock.maxY) / 2, z: stock.top };
    case 'bottom-corner': return { x: stock.minX, y: stock.minY, z: stock.bottom };
    case 'model': return { x: 0, y: 0, z: 0 };
    default: return { x: stock.minX, y: stock.minY, z: stock.top };
  }
}

// ---------- sketch geometry in the setup frame ----------
let T = new THREE.Matrix4(); // model -> setup frame, set per generateSetup()

export function sketchHorizontalIn(sk, M) {
  const n = basis(sk).n.clone().transformDirection(M);
  return Math.abs(Math.abs(n.z) - 1) < 1e-6;
}

function sketchXY(sk) {
  if (!sketchHorizontalIn(sk, T)) throw new Error('Die Skizze liegt in diesem Setup nicht waagerecht');
  const b = basis(sk);
  const o = b.o.clone().applyMatrix4(T), n = b.n.clone().transformDirection(T);
  return { b, z: o.z, nz: n.z, tr: ([u, v]) => { const p = toWorld(b, u, v).applyMatrix4(T); return [p.x, p.y]; } };
}

function opGeometry(op, project, allowEmpty = false) {
  const sk = project.features.find(f => f.id === op.sketch && f.type === 'sketch');
  if (!sk) throw new Error('Keine Skizze als Geometrie gewählt');
  const X = sketchXY(sk);
  const items = sk.entities
    .filter(e => !e.cons && (!Array.isArray(op.entities) || op.entities.includes(e.id)))
    .flatMap(e => entityPolys(e).map((poly, k) => ({ id: `${e.id}#${k}`, e, poly: ensureCCW(poly.map(X.tr)) })));
  // closed loops of separate lines / arcs count as profiles too
  for (const L of chainLoops(sk.entities.filter(e => !e.cons))) {
    if (Array.isArray(op.entities) && !L.ids.some(id => op.entities.includes(id))) continue;
    items.push({ id: L.id, e: { id: L.id, type: 'chain' }, poly: ensureCCW(L.poly.map(X.tr)) });
  }
  // contour selection in the model (see main.js camSelSketch): open chains, the side of each closed profile
  const open = (sk.camOpen || []).map(o => o.map(X.tr)).filter(o => o.length >= 2);
  if (!items.length && !allowEmpty && !(open.length && op.type === 'adaptive')) throw new Error('Keine geschlossenen Profile ausgewählt');
  return { sk, X, items, open, ...buildRegions(items) };
}

// Sketch curves for milling with a driven tool on the lathe (turning axis = model Z), as tool centre paths:
//  - sketch plane across the axis (on the face): kind 'face', points [x, y] on the part, z of the plane
//  - sketch plane along the axis: kind 'wrap', points [s, z] with s = way around the cylinder from the angle phi
//    the plane faces (it is wrapped onto the diameter)
// op.side: 'on' (cutter centre on the curve), 'inside' / 'outside' (closed curves, cutter beside it).
function liveCurves(op, project, toolR) {
  const sk = project.features.find(f => f.id === op.sketch && f.type === 'sketch');
  if (!sk) throw new Error('Keine Skizze als Geometrie gewählt');
  const b = basis(sk), n = b.n.clone().normalize();
  const face = Math.abs(Math.abs(n.z) - 1) < 1e-6, along = Math.abs(n.z) < 1e-6;
  if (!face && !along) throw new Error('Die Skizze muss quer zur Drehachse (Planfläche) oder längs zu ihr (zum Abwickeln) liegen');
  // horizontal direction in a plane along the axis: the way the angle grows at phi
  const hx = -n.y, hy = n.x, foot = b.o.clone();
  if (along) { const d = b.o.x * n.x + b.o.y * n.y; foot.set(d * n.x, d * n.y, 0); }
  const map = ([u, v]) => { const p = toWorld(b, u, v); return face ? [p.x, p.y] : [(p.x - foot.x) * hx + (p.y - foot.y) * hy, p.z]; };
  let curves = sk.entities
    .filter(e => !e.cons && (!Array.isArray(op.entities) || op.entities.includes(e.id)))
    .flatMap(e => entityOutlines(e))
    .filter(o => o.pts.length >= 2)
    .map(o => ({ pts: o.pts.map(map), closed: !!o.closed }));
  if (!curves.length) throw new Error('Keine Kurven in der Skizze');
  const side = op.side || 'on', off = toolR + (+op.stockToLeave || 0);
  if (op.type === 'tpocket' || op.type === 'twpocket') {
    // pocket: offset rings of the closed curves (islands by even-odd), from the inside out
    const closed = curves.filter(c => c.closed && c.pts.length >= 3);
    if (!closed.length) throw new Error('Die Tasche braucht geschlossene Konturen');
    const so = Math.max(0.05, 2 * toolR * (+op.stepover > 0 ? +op.stepover : 0.45));
    const rings = pocketRings(unionEvenOdd(closed.map(c => toC(c.pts))), off, so);
    if (!rings.length) throw new Error('Werkzeug zu groß für die Tasche');
    curves = rings.slice().reverse().flat().filter(l => l.length >= 3).map(pts => ({ pts, closed: true }));
    return { kind: face ? 'face' : 'wrap', curves, so, z: face ? b.o.z : null, phi: along ? (Math.atan2(n.y, n.x) * 180) / Math.PI : null, dist: along ? Math.hypot(foot.x, foot.y) : null };
  }
  if (side !== 'on') {
    const closed = curves.filter(c => c.closed && c.pts.length >= 3);
    if (!closed.length) throw new Error('„Innen/Außen“ braucht geschlossene Konturen – offene Kurven mit „Auf der Kurve“ fräsen');
    const loops = offsetPaths(unionEvenOdd(closed.map(c => toC(c.pts))), side === 'inside' ? -off : off).map(fromC).filter(l => l.length >= 3);
    if (!loops.length) throw new Error('Werkzeug zu groß für die Kontur');
    curves = loops.map(pts => ({ pts, closed: true }));
  }
  return { kind: face ? 'face' : 'wrap', curves, z: face ? b.o.z : null, phi: along ? (Math.atan2(n.y, n.x) * 180) / Math.PI : null, dist: along ? Math.hypot(foot.x, foot.y) : null };
}

// Z levels of everything the sketch's features touch (extrude ends, hole bottoms).
function featureZs(op, project, stock) {
  const sk = project.features.find(f => f.id === op.sketch);
  if (!sk || !sketchHorizontalIn(sk, T)) return null;
  const { z, nz } = sketchXY(sk);
  const zs = [z];
  // geometry from picked model faces (see main.js camFaceSketch)
  if (sk.camOffsets) for (const o of sk.camOffsets) zs.push(z + o * nz);
  if (sk.camToModelBottom) zs.push(stock.modelBottom);
  for (const f of project.features) {
    if (f.suppressed || f.sketch !== op.sketch) continue;
    if (f.type === 'extrude') {
      const d = +f.distance * nz;
      if (f.extent === 'sym') zs.push(z - Math.abs(d) / 2, z + Math.abs(d) / 2);
      else { zs.push(z + d); if (f.extent === 'two' && +f.distance2) zs.push(z - f.distance2 * nz); }
    } else if (f.type === 'hole') {
      zs.push(f.through ? stock.bottom : z - +f.depth * nz);
    }
  }
  return zs;
}

// How much of an operation runs where no operation before it has made room: share (0…1) of its feed positions
// whose centre still stands in the stock. Thread mills and other tools that cannot cut with their full width
// need the material gone before they come.
export function fullStockShare(res, prior, stock) {
  const feeds = (res.moves || []).filter(m => m.t === 'f' && Number.isFinite(m.x));
  if (!feeds.length) return 0;
  const step = Math.max(1, Math.floor(feeds.length / 60));
  const cuts = [];
  for (const r of prior || []) {
    if (!r?.tool || r.error || r.disabled || !r.moves?.length) continue;
    const R = (+r.tool.dia || 0) / 2 * 0.95;
    for (let k = 1; k < r.moves.length; k++) { const a = r.moves[k - 1], b = r.moves[k]; if (b.t !== 'r' && Number.isFinite(a.x)) cuts.push([a, b, R]); }
  }
  const free = m => {
    if (m.x < stock.minX || m.x > stock.maxX || m.y < stock.minY || m.y > stock.maxY) return true;
    if (!(stockTopAt(stock, m.x, m.y) > m.z + 0.05)) return true;
    for (const [a, b, R] of cuts) {
      if (Math.min(a.z, b.z) > m.z + 0.3) continue;
      const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy, u = L2 > 1e-12 ? Math.max(0, Math.min(1, ((m.x - a.x) * dx + (m.y - a.y) * dy) / L2)) : 0;
      if (Math.hypot(m.x - a.x - u * dx, m.y - a.y - u * dy) <= R) return true;
    }
    return false;
  };
  let n = 0, bad = 0;
  for (let k = 0; k < feeds.length; k += step) { n++; if (!free(feeds[k])) bad++; }
  return bad / n;
}

// Tool positions closer to a fixture than the safety distances get a warning.
function checkFixtures(allBodies, setup, results) {
  const ids = new Set(setup.fixtures || []);
  if (!ids.size) return;
  const rad = setup.fixRadial == null ? 5 : +setup.fixRadial, ax = setup.fixAxial == null ? 5 : +setup.fixAxial;
  const boxes = allBodies.filter(b => ids.has(b.id)).map(b => {
    const g = b.geometry.clone().applyMatrix4(T);
    g.computeBoundingBox();
    const bb = g.boundingBox.clone();
    g.dispose();
    return bb;
  });
  for (const r of results.values()) {
    if (!r?.moves?.length || r.error) continue;
    const tr = (+r.tool?.dia || 0) / 2;
    const bad = r.moves.find(m => boxes.some(bb => m.x > bb.min.x - rad - tr && m.x < bb.max.x + rad + tr && m.y > bb.min.y - rad - tr && m.y < bb.max.y + rad + tr && m.z < bb.max.z + ax));
    if (bad) r.warning = `Sicherheitsabstand zum Spannmittel unterschritten (bei X${bad.x.toFixed(1)} Y${bad.y.toFixed(1)} Z${bad.z.toFixed(1)})`;
  }
}

export const HEIGHT_KEYS = ['safe', 'retract', 'feed', 'top', 'bottom'];
export const HEIGHT_FROM = {
  safe: ['retract', 'stockTop', 'modelTop', 'origin'],
  retract: ['stockTop', 'top', 'modelTop', 'origin', 'pick'],
  feed: ['top', 'retract', 'stockTop', 'bottom', 'origin', 'pick'],
  top: ['stockTop', 'modelTop', 'stockBottom', 'modelBottom', 'origin', 'pick'],
  bottom: ['auto', 'sketch', 'stockBottom', 'modelBottom', 'modelTop', 'stockTop', 'top', 'origin', 'pick'],
};
// The five heights of an operation; old projects (bottom / bottomOffset, setup safeZ / retract) map onto them.
export function heightSpec(op, setup) {
  const H = op.heights || {};
  const legacy = op.bottom != null && op.bottom !== '';
  const def = {
    safe: { from: 'stockTop', offset: +(setup?.safeZ ?? 15) },
    retract: { from: 'stockTop', offset: +(setup?.retract ?? 5) },
    feed: { from: 'top', offset: 5 },
    top: { from: 'stockTop', offset: 0 },
    bottom: legacy ? { from: 'origin', offset: +op.bottom + (+op.bottomOffset || 0) } : { from: 'auto', offset: +op.bottomOffset || 0 },
  };
  return Object.fromEntries(HEIGHT_KEYS.map(k => [k, { ...def[k], ...(H[k] || {}) }]));
}

export function opHeights(op, project, stock, setup) {
  const spec = heightSpec(op, setup);
  let autoBottom, edge = stock.modelTop, sketchZ = null;
  if (op.type === 'face') autoBottom = stock.modelTop;
  else if (OPS_3D.includes(op.type)) autoBottom = stock.modelBottom;
  else {
    const zs = featureZs(op, project, stock);
    autoBottom = zs ? Math.min(...zs) : stock.bottom;
    if (zs) { edge = Math.max(...zs); sketchZ = zs[0]; }
  }
  const out = {};
  const get = (k, depth = 0) => {
    if (out[k] != null) return out[k];
    const sp = spec[k];
    if (depth > 6) return stock.top;
    const base = {
      stockTop: stock.top, stockBottom: stock.bottom, modelTop: stock.modelTop, modelBottom: stock.modelBottom, origin: 0,
      auto: autoBottom, sketch: sketchZ ?? autoBottom, pick: Number.isFinite(+sp.z) ? +sp.z : stock.top,
    }[sp.from] ?? (HEIGHT_KEYS.includes(sp.from) && sp.from !== k ? get(sp.from, depth + 1) : stock.top);
    return (out[k] = base + (+sp.offset || 0));
  };
  for (const k of HEIGHT_KEYS) get(k);
  // axial stock to leave lifts the bottom ("Axiales Aufmaß")
  const axial = op.stockOn === false ? 0 : +op.axialStock || 0;
  return { top: out.top, bottom: out.bottom + axial, edge, auto: spec.bottom.from === 'auto', retract: Math.max(out.retract, out.top), safe: Math.max(out.safe, out.retract, out.top), feed: out.feed };
}

// Surface a control cycle starts from: the top of the feature (hole, pocket edge) when it lies above the bottom,
// otherwise the top height of the operation (a sketch without depth: the cut runs from the top height down to it).
const cycleTop = h => (h.edge != null && h.edge - h.bottom > 1e-6 && h.edge <= h.top + 1e-6 ? h.edge : h.top);

// "Gleichmäßige Tiefenzustellung": set per operation while its path is generated
let EVEN_STEPS = false;
function levels(top, bottom, step) {
  if (top - bottom < 1e-6) return [];
  step = step > 0 ? step : top - bottom;
  // all cuts equally deep instead of a short last one
  if (EVEN_STEPS) step = (top - bottom) / Math.max(1, Math.ceil((top - bottom) / step - 1e-9));
  const out = [];
  let z = top;
  while (z - step > bottom + 1e-6) { z -= step; out.push(+z.toFixed(4)); }
  out.push(bottom);
  return out;
}

// The loop started at its point closest to p – anywhere on its outline, not only at a vertex (the point is
// inserted). Offset rings of a pocket are then exactly one stepover apart at the link.
function rotateNearestOn(loop, p) {
  let bi = 0, bt = 0, bd = Infinity;
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    const u = L2 > 1e-18 ? Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / L2)) : 0;
    const d = (a[0] + u * dx - p.x) ** 2 + (a[1] + u * dy - p.y) ** 2;
    if (d < bd - 1e-12) { bd = d; bi = i; bt = u; }
  }
  const a = loop[bi], b = loop[(bi + 1) % loop.length];
  if (bt < 1e-6) return [...loop.slice(bi), ...loop.slice(0, bi)];
  if (bt > 1 - 1e-6) { const j = (bi + 1) % loop.length; return [...loop.slice(j), ...loop.slice(0, j)]; }
  const q = [a[0] + bt * (b[0] - a[0]), a[1] + bt * (b[1] - a[1])];
  return [q, ...loop.slice(bi + 1), ...loop.slice(0, bi + 1)];
}

function rotateNearest(loop, p) {
  let bi = 0, bd = Infinity;
  for (let i = 0; i < loop.length; i++) {
    const d = (loop[i][0] - p.x) ** 2 + (loop[i][1] - p.y) ** 2;
    if (d < bd) { bd = d; bi = i; }
  }
  return bi ? loop.slice(bi).concat(loop.slice(0, bi)) : loop;
}

function nearestOrder(items, getPt, start = { x: 0, y: 0 }) {
  const rest = items.slice(), out = [];
  let p = start;
  while (rest.length) {
    let bi = 0, bd = Infinity;
    rest.forEach((it, i) => {
      const [x, y] = getPt(it);
      const d = (x - p.x) ** 2 + (y - p.y) ** 2;
      if (d < bd) { bd = d; bi = i; }
    });
    const it = rest.splice(bi, 1)[0];
    const [x, y] = getPt(it);
    p = { x, y };
    out.push(it);
  }
  return out;
}

// Order of the holes of a drilling-type operation ("Reihenfolge"):
//  'shortest' – nearest neighbour, then 2-opt (reverse a stretch where that shortens the rapids), fixed start
//  'keep'     – as selected;  'x' / 'y' – row by row along X (rows in Y) or column by column, zig-zag
// Returns the ordered holes and the rapid lengths (xy) for the panel hint.
const HOLE_D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function pathLen(pts, start) { let L = 0, q = start; for (const p of pts) { L += HOLE_D(q, p); q = p; } return L; }
export function orderHoles(items, getPt, mode = 'shortest', start = [0, 0]) {
  const pts0 = items.map(getPt);
  const before = pathLen(pts0, start);
  if (items.length < 3 || mode === 'keep') {
    const out = mode === 'keep' ? items.slice() : nearestOrder(items, it => getPt(it), { x: start[0], y: start[1] });
    return { items: out, len: pathLen(out.map(getPt), start), before };
  }
  if (mode === 'inout') {
    // "Von innen nach außen": the hole nearest to the middle of all holes first, then outwards
    const c = pts0.reduce((s, p) => [s[0] + p[0] / pts0.length, s[1] + p[1] / pts0.length], [0, 0]);
    const out = items.map(it => ({ it, d: Math.hypot(getPt(it)[0] - c[0], getPt(it)[1] - c[1]), a: Math.atan2(getPt(it)[1] - c[1], getPt(it)[0] - c[0]) })).sort((u, v) => (Math.abs(u.d - v.d) > 0.01 ? u.d - v.d : u.a - v.a)).map(u => u.it);
    return { items: out, len: pathLen(out.map(getPt), start), before };
  }
  if (mode === 'x' || mode === 'y') {
    const a = mode === 'x' ? 0 : 1, b = 1 - a;
    // rows: holes whose cross coordinate differs by less than a third of the smallest row spacing (min 0.5 mm)
    const byB = items.map(it => ({ it, p: getPt(it) })).sort((u, v) => u.p[b] - v.p[b]);
    const gaps = byB.slice(1).map((u, i) => u.p[b] - byB[i].p[b]).filter(g => g > 1e-6);
    const tol = Math.max(0.5, gaps.length ? Math.min(...gaps.filter(g => g > 0.5).concat([Infinity])) / 3 : 0.5);
    const rows = [];
    for (const u of byB) { const r = rows[rows.length - 1]; if (r && u.p[b] - r[0].p[b] <= (Number.isFinite(tol) ? tol : 0.5)) r.push(u); else rows.push([u]); }
    const out = [];
    rows.forEach((r, k) => { r.sort((u, v) => (k % 2 ? v.p[a] - u.p[a] : u.p[a] - v.p[a])); out.push(...r.map(u => u.it)); });
    return { items: out, len: pathLen(out.map(getPt), start), before };
  }
  const nn = nearestOrder(items, it => getPt(it), { x: start[0], y: start[1] });
  const q = [start, ...nn.map(getPt)], idx = [null, ...nn];
  const n = q.length - 1, t0 = Date.now();
  // 2-opt on the open path q0 (fixed) … qn: reversing q[i..j] changes the two edges at its ends
  for (let improved = true, sweep = 0; improved && sweep < 50 && Date.now() - t0 < 250; sweep++) {
    improved = false;
    for (let i = 1; i < n; i++) {
      for (let j = i + 1; j <= n; j++) {
        const dOld = HOLE_D(q[i - 1], q[i]) + (j < n ? HOLE_D(q[j], q[j + 1]) : 0);
        const dNew = HOLE_D(q[i - 1], q[j]) + (j < n ? HOLE_D(q[i], q[j + 1]) : 0);
        if (dNew < dOld - 1e-9) {
          for (let l = i, r = j; l < r; l++, r--) { [q[l], q[r]] = [q[r], q[l]]; [idx[l], idx[r]] = [idx[r], idx[l]]; }
          improved = true;
        }
      }
      if (Date.now() - t0 > 250) break;
    }
  }
  let best = { items: idx.slice(1), len: pathLen(q.slice(1), start) };
  // regular grids: the zig-zag rows are often shorter than what 2-opt finds
  for (const m of ['x', 'y']) { const z = orderHoles(items, getPt, m, start); if (z.len < best.len - 1e-6) best = z; }
  return { items: best.items, len: best.len, before, nearest: pathLen(nn.map(getPt), start) };
}

const loopLength = loop => loop.reduce((a, p, i) => a + Math.hypot(loop[(i + 1) % loop.length][0] - p[0], loop[(i + 1) % loop.length][1] - p[1]), 0);

class Path {
  constructor(safe, clear) { this.m = []; this.safe = safe; this.clear = clear; this.link = clear; this.p = null; this.comp = null; }
  rapid(x, y, z) { this.m.push({ t: 'r', x, y, z }); this.p = { x, y, z }; }
  dwell(sec) { if (this.p) this.m.push({ t: 'f', ...this.p, f: 1, dwell: sec }); }
  feed(x, y, z, f) { const m = { t: 'f', x, y, z, f }; if (this.comp) m.comp = this.comp; if (this.lead) m.lead = this.lead; this.m.push(m); this.p = { x, y, z }; }
  // upward move: rapid, or feed when "Eilgangrückzug zulassen" is off
  up(x, y, z) { if (this.noRapidUp && this.p && z > this.p.z + 1e-9) this.feed(x, y, z, this.upFeed); else this.rapid(x, y, z); }
  moveAbove(x, y) {
    if (!this.p) { this.rapid(x, y, this.safe); this.rapid(x, y, this.clear); return; }
    // "Werkzeug unten halten": short links lift only by the lift height and stay in feed
    if (this.keepDown && this.p.z < this.link - 1e-6 && Math.hypot(x - this.p.x, y - this.p.y) <= this.keepDist) {
      const zl = Math.min(this.link, this.p.z + this.lift);
      if (zl > this.p.z + 1e-9) this.feed(this.p.x, this.p.y, zl, this.linkFeed);
      this.feed(x, y, zl, this.linkFeed);
      return;
    }
    const zl = Math.max(this.p.z, this.link);
    this.up(this.p.x, this.p.y, zl);
    this.rapid(x, y, zl);
  }
  // rapid down to the feed height, then feed ("Vorschubhöhe")
  downTo(x, y, z, f) {
    if (this.feedZ != null && this.p.z > this.feedZ + 1e-6 && this.feedZ > z + 1e-6) this.rapid(x, y, this.feedZ);
    this.feed(x, y, z, f);
  }
  plungeAt(x, y, z, f) { this.moveAbove(x, y); this.downTo(x, y, z, f); }
  retract() { if (this.p) this.up(this.p.x, this.p.y, this.link); }
  end() { if (this.p) this.up(this.p.x, this.p.y, this.safe); }

  // Enter a closed loop: straight plunge, or ramp down along the loop itself.
  enterLoop(loop, zFrom, z, t, rampDeg) {
    const [sx, sy] = loop[0];
    const atStart = this.p && Math.hypot(this.p.x - sx, this.p.y - sy) < 1e-6 && this.p.z <= this.clear;
    if (atStart) zFrom = this.p.z;
    else {
      this.moveAbove(sx, sy);
      // first level: rapid to the feed height, feed on to the ramp start;
      // deeper levels start just above the area already cleared (rapid as before)
      const zr = this.top != null && zFrom >= this.top - 1e-6 ? Math.max(zFrom, this.feedZ ?? zFrom) : zFrom;
      if (this.p.z > zr + 1e-6) this.rapid(sx, sy, zr);
      if (this.p.z > zFrom + 1e-6) this.feed(sx, sy, zFrom, t.plunge);
      zFrom = Math.min(zFrom, this.p.z);
    }
    if (!(rampDeg > 0) || zFrom - z < 1e-6) {
      this.feed(sx, sy, z, t.plunge);
      return;
    }
    const L = loopLength(loop);
    const need = (zFrom - z) / Math.tan((rampDeg * Math.PI) / 180);
    const turns = Math.min(30, Math.max(1, Math.ceil(need / Math.max(L, 1e-6))));
    const total = turns * L;
    let walked = 0;
    for (let k = 0; k < turns; k++) {
      for (let i = 1; i <= loop.length; i++) {
        const a = loop[i - 1], b = loop[i % loop.length];
        walked += Math.hypot(b[0] - a[0], b[1] - a[1]);
        this.feed(b[0], b[1], zFrom - (zFrom - z) * (walked / total), t.helixFeed ?? t.feed);
      }
    }
  }

  // One closed pass at z; inside tab intervals (arc length) the tool lifts to tabTop.
  loopPass(loop, z, f, tabs = null) {
    const n = loop.length;
    if (!tabs || z >= tabs.top) {
      for (let k = 1; k <= n; k++) this.feed(loop[k % n][0], loop[k % n][1], z, f);
      return;
    }
    if (tabs.shape === 'tri') {
      // triangular tabs: up to the tab height in the middle and down again, without a vertical step
      const zAt = c => { for (const [a, b] of tabs.intervals) if (c > a && c < b) return z + (tabs.top - z) * (1 - Math.abs(c - (a + b) / 2) / ((b - a) / 2)); return z; };
      let s = 0;
      for (let k = 1; k <= n; k++) {
        const a = loop[k - 1], b = loop[k % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const cuts = tabs.intervals.flatMap(([p, q]) => [p, (p + q) / 2, q]).filter(c => c > s && c < s + len).sort((p, q) => p - q);
        for (const c of [...cuts, s + len]) { const u = len > 1e-12 ? (c - s) / len : 1; this.feed(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, zAt(c), f); }
        s += len;
      }
      return;
    }
    const inTab = s => tabs.intervals.some(([a, b]) => s > a && s < b);
    let s = 0;
    for (let k = 1; k <= n; k++) {
      const a = loop[k - 1], b = loop[k % n];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const cuts = tabs.intervals.flatMap(iv => iv).filter(c => c > s && c < s + len).sort((p, q) => p - q);
      for (const c of [...cuts, s + len]) {
        const t = (c - s) / len;
        const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
        const zEnd = inTab(c - 1e-6) ? tabs.top : z;
        this.feed(x, y, zEnd, f);
        const zNext = inTab(c + 1e-6) ? tabs.top : z;
        if (zNext !== zEnd) this.feed(x, y, zNext, f);
      }
      s += len;
    }
  }
}

function tabIntervals(loop, op, t) {
  const L = loopLength(loop);
  // by number, or one every "Haltesteg-Abstand" along the contour; plus the points clicked by hand
  const n = op.tabPos === 'distance' && +op.tabDistance > 0 ? Math.max(1, Math.floor(L / +op.tabDistance)) : Math.max(1, Math.round(+op.tabCount || 4));
  const w = (+op.tabWidth || 5) + t.dia;
  const centers = op.tabPos === 'manual' ? [] : Array.from({ length: n }, (_, k) => (L * (k + 0.5)) / n);
  for (const q of op.tabPts || []) {
    if (!Array.isArray(q)) continue;
    let s = 0, best = null, bd = Infinity;
    for (let k = 0; k < loop.length; k++) {
      const a = loop[k], b = loop[(k + 1) % loop.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, len = Math.sqrt(L2);
      const u = L2 > 1e-18 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)) : 0, d = Math.hypot(q[0] - a[0] - u * dx, q[1] - a[1] - u * dy);
      if (d < bd) { bd = d; best = s + u * len; }
      s += len;
    }
    // (a point belongs to the contour it was clicked on: within reach of the cutter beside it)
    if (best != null && bd <= t.dia + 2) centers.push(Math.min(L - w / 2 - 1e-3, Math.max(w / 2 + 1e-3, best)));
  }
  return centers.map(c => [c - w / 2, c + w / 2]);
}

// ---------- 2D strategies ----------
// where the stock still has material above z (only for stock with a height field: previous setup, solid
// blank); null = a full block. Slightly grown so no material is missed.
function stockMatAt(stock, z, zAbove = Infinity) {
  const hm = stock?.shape?.type === 'map' ? stock.shape.hm : null;
  if (!hm) return null;
  const polys = rasterPolys(hm, k => hm.h[k] > z + 0.05 && !(hm.hb && hm.hb[k] >= zAbove - 0.05));
  return polys.length ? offsetPaths(polys, hm.res) : [];
}

function genFace(op, t, P, h, stock) {
  // "Rohteilversatz": the area is worked larger than the stock by this amount on every side
  const sOff = +op.faceStockOffset || 0;
  if (sOff > 0) stock = { ...stock, minX: stock.minX - sOff, maxX: stock.maxX + sOff, minY: stock.minY - sOff, maxY: stock.maxY + sOff };
  const so = t.dia * (+op.stepover || t.stepover);
  const r = t.dia / 2;
  // "Spanausdünnung": below half the diameter in width the chip gets thinner than the feed per tooth; the feed of
  // the rows is raised so that the chip keeps its thickness (at most three times)
  const fRow = op.chipThin && so < r - 1e-9 ? t.feed * Math.min(3, 1 / Math.sqrt(1 - (1 - so / r) ** 2)) : t.feed;
  const lv = levels(h.top, h.bottom, +op.stepdown || t.stepdown);
  if (!lv.length) throw new Error('Kein Material zum Planfräsen (Aufmaß oben ist 0)');
  const ext = Number.isFinite(+op.passExt) && op.passExt != null && op.passExt !== '' ? Math.max(0, +op.passExt) : 2;
  // rows at an angle ("Bearbeitungsrichtung"): worked out in a frame turned by the angle, turned back when written
  const ang = ((+op.faceAngle || 0) * Math.PI) / 180, ca = Math.cos(ang), sa = Math.sin(ang), turned = Math.abs(sa) > 1e-9;
  const box = turned ? (() => {
    const c = [[stock.minX, stock.minY], [stock.maxX, stock.minY], [stock.maxX, stock.maxY], [stock.minX, stock.maxY]].map(([x, y]) => [x * ca + y * sa, -x * sa + y * ca]);
    return { minX: Math.min(...c.map(q => q[0])), maxX: Math.max(...c.map(q => q[0])), minY: Math.min(...c.map(q => q[1])), maxY: Math.max(...c.map(q => q[1])) };
  })() : stock;
  const W = turned ? (x, y) => [x * ca - y * sa, x * sa + y * ca] : (x, y) => [x, y];
  const x0 = box.minX - r - ext, x1 = box.maxX + r + ext;
  const ys = [];
  for (let y = box.minY; y < box.maxY - 1e-6; y += so) ys.push(y);
  ys.push(box.maxY);
  if (op.fromOther) ys.reverse();
  const oneWay = op.faceDir === 'climb' || op.faceDir === 'conventional';
  const hm = !turned && stock.shape?.type === 'map' ? stock.shape.hm : null;
  // x range of the material in a row band (stock with a height field); null = nothing to cut there
  const rowSpan = (y, z, zA) => {
    if (turned) {
      // the part of the row that lies over the stock (widened by the cutter radius), plus the pass extension
      let lo = -Infinity, hi = Infinity;
      for (const [o, d, mn, mx] of [[-y * sa, ca, stock.minX - r, stock.maxX + r], [y * ca, sa, stock.minY - r, stock.maxY + r]]) {
        if (Math.abs(d) < 1e-12) { if (o < mn || o > mx) return null; continue; }
        const u0 = (mn - o) / d, u1 = (mx - o) / d;
        lo = Math.max(lo, Math.min(u0, u1)); hi = Math.min(hi, Math.max(u0, u1));
      }
      return hi - lo > 1e-6 ? [lo - ext, hi + ext] : null;
    }
    if (!hm) return [x0, x1];
    const j0 = Math.max(0, Math.floor((y - r - hm.minY) / hm.res)), j1 = Math.min(hm.ny - 1, Math.ceil((y + r - hm.minY) / hm.res));
    let a = Infinity, b = -Infinity;
    for (let j = j0; j <= j1; j++) for (let i = 0; i < hm.nx; i++) if (hm.h[j * hm.nx + i] > z + 0.05 && !(hm.hb && hm.hb[j * hm.nx + i] >= zA - 0.05)) { const x = hm.minX + i * hm.res; if (x < a) a = x; if (x > b) b = x; }
    return a <= b ? [Math.max(x0, a - r - ext), Math.min(x1, b + r + ext)] : null;
  };
  let n = 0;
  let zA = h.top;
  const rv = op.faceLeadIn ? Math.max(0, +op.faceLeadV || 0) : 0, rvOut = op.faceLeadOut ? Math.max(0, +(op.faceLeadSame === false ? op.faceLeadVOut : op.faceLeadV) || 0) : 0;
  for (const z of lv) {
    const rows = ys.map(y => [y, rowSpan(y, z, zA)]).filter(([, sp]) => sp);
    zA = z;
    if (!rows.length) continue;
    let k = 0, last = null, lastX = null, lastU = 1, lastY = 0;
    const leadUp = () => { if (!(rvOut > 0) || lastX == null) return; for (let q = 1; q <= 8; q++) { const ph = (Math.PI / 2) * (q / 8), W2 = W(lastX + lastU * rvOut * Math.sin(ph), lastY); P.feed(W2[0], W2[1], z + rvOut * (1 - Math.cos(ph)), t.leadOutFeed ?? t.feed); } };
    // "Reihenfolge für kürzere Verbindungen" (one way only): a row from this side, then one from the far side
    // running back, and so on towards the middle – the uncut material stays on the same side of the cutter, and
    // the way back to the next row is the distance between the two rows instead of the whole row length
    const reorder = oneWay && !!op.faceReorder && rows.length > 2;
    const seqRows = reorder ? rows.map((_, i) => (i % 2 ? rows[rows.length - 1 - (i >> 1)] : rows[i >> 1])) : rows;
    for (const [y, [xa0, xb0]] of seqRows) {
      // one way: every row in the same direction, the uncut material on the climb or conventional side
      const fwd = oneWay ? ((op.faceDir === 'climb') === !!op.fromOther) !== (reorder && k % 2 === 1) : k % 2 === 0, xa = fwd ? xa0 : xb0, xb = fwd ? xb0 : xa0;
      const A = W(xa, y), B = W(xb, y);
      // rows next to each other are linked at the side; after a gap (or when cutting one way) the tool lifts
      if (oneWay || last == null || Math.abs(y - last) > so + 1e-6) {
        if (last != null) { leadUp(); P.retract(); }
        // "Vertikaler Einfahrradius": the tool comes down onto the row on a quarter circle and leaves it on one
        if (rv > 0) { const ux = Math.sign(xb - xa) || 1, S0 = W(xa - ux * rv, y); P.plungeAt(S0[0], S0[1], z + rv, t.plunge); for (let q = 1; q <= 8; q++) { const ph = (Math.PI / 2) * (q / 8), W2 = W(xa - ux * rv * Math.cos(ph), y); P.feed(W2[0], W2[1], z + rv * (1 - Math.sin(ph)), t.leadInFeed ?? t.feed); } }
        else P.plungeAt(A[0], A[1], z, t.plunge);
      }
      else if (op.faceLink === 'smooth' && lastX != null && Math.abs(lastX - xa) < 1e-6) {
        // "Übergangstyp glatt": a half circle from row to row instead of a straight step
        const yc = (last + y) / 2, rr = Math.abs(y - last) / 2, sx = fwd ? -1 : 1, sy = Math.sign(y - last);
        for (let q = 1; q <= 12; q++) { const ph = (Math.PI * q) / 12, W2 = W(xa + sx * rr * Math.sin(ph), yc - sy * rr * Math.cos(ph)); P.feed(W2[0], W2[1], z, t.transitionFeed ?? t.feed); }
      } else P.feed(A[0], A[1], z, t.feed);
      P.feed(B[0], B[1], z, fRow);
      lastU = Math.sign(xb - xa) || 1; lastY = y;
      last = y; lastX = xb; k++; n++;
    }
    leadUp();
    P.retract();
  }
  if (!n) throw new Error('Kein Material zum Planfräsen – das Rohteil ist hier schon abgetragen');
  if (!op.ctrlCycle) return {};
  // "Steuerungszyklus": the control mills the rectangle of the stock itself (Heidenhain 232, meander)
  if (hm) return { millCycle: null, millCycleWhy: 'Rohteil mit Höhenfeld (schon bearbeitet) – der Zyklus kennt nur einen Quader' };
  return {
    millCycle: {
      kind: 'face', x: stock.minX, y: stock.minY, len: stock.maxX - stock.minX, wid: stock.maxY - stock.minY, top: h.top, bottom: h.bottom,
      stepdown: Math.min(+op.stepdown || t.stepdown, Math.max(0.01, h.top - h.bottom)), overlap: Math.min(1.9999, Math.max(0.1, so / r)), feed: t.feed, plunge: t.plunge, clear: P.clear,
    },
  };
}

// "Endabstand Ein-/Ausfahrt": the last stretch of the cut before the lead-out already runs at the lead-out feed
function tailFeed(P, dist, feed) {
  const m = P.m;
  let left = dist;
  for (let i = m.length - 1; i > 0 && left > 1e-9; i--) {
    const a = m[i - 1], b = m[i];
    if (b.t !== 'f' || Math.abs(a.z - b.z) > 1e-9) break;
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (L <= left + 1e-9) { b.f = feed; left -= L; continue; }
    const u = 1 - left / L;
    m.splice(i, 0, { ...b, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
    m[i + 1].f = feed;
    break;
  }
}
function contourLoops(op, g, offset, insideOp) {
  let polys;
  // (each profile of a contour selection in the model has its own side)
  const sides = g.sk?.camSides;
  if (sides) polys = g.items.map(i => Object.assign(i.poly.slice(), { inside: sides[i.e.id] === 'in', eid: i.e.id }));
  else if (!Array.isArray(op.entities)) polys = insideOp ? g.regions.flatMap(r => (r.holes.length ? r.holes : [r.outer])) : g.regions.map(r => r.outer);
  else polys = g.items.map(i => i.poly);
  const loops = [];
  // "Kompensationsradius-Zugabe": with compensation at the control the path also has to suit a cutter that is
  // larger by this amount – inside corners are rounded by it
  const compOn = ['control', 'wear', 'inverseWear'].includes(op.compType);
  const minR = Math.max(+op.minCutRadius || 0, compOn ? +op.compAllowance || 0 : 0);
  for (const poly of polys) {
    const inside = poly.inside ?? insideOp;
    const wantCW = !inside === (op.direction !== 'conventional');
    let paths = offset ? offsetPaths([toC(ensureCCW(poly))], inside ? -offset : offset, !!op.sharpCorners) : [toC(ensureCCW(poly))];
    // minimum cutting radius: round the corners the tool would otherwise go into
    if (minR > 0) paths = inside ? offsetPaths(offsetPaths(paths, -minR), minR) : offsetPaths(offsetPaths(paths, minR), -minR);
    if (op.smoothing && +op.smoothTol > 0) paths = CL().Clipper.CleanPolygons(paths, +op.smoothTol * S);
    for (let loop of paths.map(fromC)) {
      if ((signedArea(loop) < 0) !== wantCW) loop = loop.slice().reverse();
      loop.inside = inside;
      loop.eid = poly.eid;
      loops.push(loop);
    }
  }
  return loops;
}

// An open chain moved to its left by d (the side the tool runs on), trimmed where it would cut into itself:
// the outline of the band around the chain with square ends, from the left corner of the start to that of the end.
function offsetOpen(pts, d) {
  const L = CL(), co = new L.ClipperOffset(2, 0.01 * S);
  co.AddPath(toC(pts), L.JoinType.jtRound, L.EndType.etOpenButt);
  const out = new L.Paths();
  co.Execute(out, d * S);
  const poly = out.map(fromC).sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)))[0];
  if (!poly || poly.length < 4) return null;
  const nrm = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const near = q => { let bi = 0, bd = Infinity; poly.forEach((v, i) => { const dd = (v[0] - q[0]) ** 2 + (v[1] - q[1]) ** 2; if (dd < bd) { bd = dd; bi = i; } }); return bi; };
  const s = pts[0], e = pts[pts.length - 1], n0 = nrm(s, pts[1]), n1 = nrm(pts[pts.length - 2], e);
  const iA = near([s[0] + n0[0] * d, s[1] + n0[1] * d]), iB = near([e[0] + n1[0] * d, e[1] + n1[1] * d]), iX = near([s[0] - n0[0] * d, s[1] - n0[1] * d]);
  if (iA === iB) return null;
  const N = poly.length, run = step => { const r = []; let hasX = false; for (let i = iA; ; i = (i + step + N) % N) { r.push(poly[i]); if (i === iX) hasX = true; if (i === iB) break; } return hasX ? null : r; };
  return run(1) || run(-1);
}
// lead-in (sign -1) or lead-out (sign 1) at the point s of a path with direction t; n points into free space
function leadSide(s, t, n, sp, sign) {
  const pts = [];
  if (sp.perp) {
    const d = (+sp.R || 0) + (sp.linear || 0);
    if (d > 0) pts.push([s[0] + n[0] * d, s[1] + n[1] * d]);
  } else if (sp.R > 0) {
    const sw = (Math.min(180, Math.max(1, sp.sweep ?? 90)) * Math.PI) / 180, C = [s[0] + n[0] * sp.R, s[1] + n[1] * sp.R];
    const at = ph => [C[0] - n[0] * sp.R * Math.cos(ph) + sign * t[0] * sp.R * Math.sin(ph), C[1] - n[1] * sp.R * Math.cos(ph) + sign * t[1] * sp.R * Math.sin(ph)];
    const N = Math.max(4, Math.ceil(sw / (Math.PI / 24)));
    for (let i = N; i >= 0; i--) pts.push(at((sw * i) / N));
    if (sp.linear > 0) {
      const e = pts[0], dir = [sign * (t[0] * Math.cos(sw)) + n[0] * Math.sin(sw), sign * (t[1] * Math.cos(sw)) + n[1] * Math.sin(sw)];
      pts.unshift([e[0] + dir[0] * sp.linear, e[1] + dir[1] * sp.linear]);
    }
  } else if (sp.linear > 0) pts.push([s[0] + sign * t[0] * sp.linear, s[1] + sign * t[1] * sp.linear]);
  pts.push(s);
  return pts;
}

// Lead-in / lead-out on the side away from the material: arc (radius, sweep angle) plus an
// optional straight extension, or a straight perpendicular move.
function leadArcs(loop, R, materialInside, o = {}) {
  const [s, q] = [loop[0], loop[1]];
  const L = Math.hypot(q[0] - s[0], q[1] - s[1]) || 1;
  const t = [(q[0] - s[0]) / L, (q[1] - s[1]) / L];
  let n = [-t[1], t[0]];
  const probe = [s[0] + n[0] * 1e-3, s[1] + n[1] * 1e-3];
  const probeInside = pointInPoly(probe, loop);
  if (probeInside === materialInside) n = [-n[0], -n[1]]; // n must point into free space
  const side = (sp, sign) => {
    const pts = [];
    if (sp.perp) {
      const d = sp.R + (sp.linear || 0);
      pts.push([s[0] + n[0] * d, s[1] + n[1] * d]);
    } else if (sp.R > 0) {
      const sw = (Math.min(180, Math.max(1, sp.sweep ?? 90)) * Math.PI) / 180, C = [s[0] + n[0] * sp.R, s[1] + n[1] * sp.R];
      const at = ph => [C[0] - n[0] * sp.R * Math.cos(ph) + sign * t[0] * sp.R * Math.sin(ph), C[1] - n[1] * sp.R * Math.cos(ph) + sign * t[1] * sp.R * Math.sin(ph)];
      const N = Math.max(4, Math.ceil(sw / (Math.PI / 24)));
      for (let i = N; i >= 0; i--) pts.push(at((sw * i) / N));
      if (sp.linear > 0) {
        const e = pts[0], dir = [sign * (t[0] * Math.cos(sw)) + n[0] * Math.sin(sw), sign * (t[1] * Math.cos(sw)) + n[1] * Math.sin(sw)];
        pts.unshift([e[0] + dir[0] * sp.linear, e[1] + dir[1] * sp.linear]);
      }
    } else if (sp.linear > 0) pts.push([s[0] - sign * t[0] * sp.linear, s[1] - sign * t[1] * sp.linear]);
    pts.push(s);
    return pts;
  };
  const inn = { R, sweep: o.sweep, linear: o.linear, perp: o.perp };
  const outSp = o.out || inn;
  const lin = side(inn, -1);
  const lout = side(outSp, 1).reverse();
  return { lin, lout };
}
// lead settings of an operation (old projects: leadIn = arc radius)
function leadOpts(op) {
  const on = op.leadInOn ?? (+op.leadIn > 0);
  if (!on) return null;
  const inn = { R: +op.leadIn || 0, sweep: +op.leadSweep || 90, linear: +op.leadLinear || 0, perp: !!op.leadPerp };
  const outOn = op.leadOutOn ?? true;
  const out = !outOn ? { R: 0, linear: 0 } : op.leadOutSame === false ? { R: +op.leadOutR || 0, sweep: +op.leadOutSweep || 90, linear: +op.leadOutLinear || 0, perp: !!op.leadOutPerp } : inn;
  if (!(inn.R > 0 || inn.linear > 0) && !(out.R > 0 || out.linear > 0)) return null;
  return { ...inn, out, vert: +op.leadVert || 0 };
}
// tool position on the loop closest to the preferred entry points ("Bevorzugte Einfahrpositionen")
function entryRotate(loop, op, P) {
  const pts = (op.entryPts || []).filter(q => Array.isArray(q));
  if (pts.length) {
    let best = null, bd = Infinity;
    for (const q of pts) for (const v of loop) { const d = (v[0] - q[0]) ** 2 + (v[1] - q[1]) ** 2; if (d < bd) { bd = d; best = q; } }
    return rotateNearest(loop, { x: best[0], y: best[1] });
  }
  return P.p ? rotateNearest(loop, P.p) : loop;
}
// one closed pass that runs past its start by "overlap" mm ("Überlappung")
function overlapRun(P, loop, z, f, d) {
  let left = d;
  for (let k = 1; k <= loop.length && left > 1e-6; k++) {
    const a = loop[k - 1], b = loop[k % loop.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L >= left) { P.feed(a[0] + ((b[0] - a[0]) * left) / L, a[1] + ((b[1] - a[1]) * left) / L, z, f); return a; }
    P.feed(b[0], b[1], z, f);
    left -= L;
  }
  return null;
}

// depth levels with optional finishing depth cuts ("Tiefenschnitte")
function depthLevels(op, t, h) {
  if (op.multiDepth === false) return h.bottom < h.top - 1e-6 ? [h.bottom] : [];
  const nfd = op.finishDepth ? Math.max(0, Math.round(+op.finishDepthCount || 1)) : 0, fds = +op.finishDepthStep || 0.2;
  const roughBottom = h.bottom + nfd * fds;
  const lv = roughBottom < h.top - 1e-6 ? levels(h.top, roughBottom, +op.stepdown || t.stepdown) : [];
  for (let k = nfd - 1; k >= 0; k--) lv.push(+(h.bottom + k * fds).toFixed(4));
  return lv.filter((z, i, a) => z < h.top - 1e-6 && (i === 0 || Math.abs(z - a[i - 1]) > 1e-6));
}

function genContour(op, t, P, h, project, stock) {
  const g = opGeometry(op, project, true);
  if (!g.items.length && !g.open.length) throw new Error('Keine geschlossenen Profile ausgewählt');
  const inside = op.side === 'inside';
  // compensation: in computer (default), at the control (path on the contour + G41/G42), wear (both), off (tool centre on contour)
  const ct = op.compType || 'computer';
  const stl = op.stockOn === false ? 0 : +op.stockToLeave || 0;
  const base = (ct === 'control' || ct === 'off' ? 0 : t.dia / 2) + stl;
  const climb = op.direction !== 'conventional';
  const compSide = ct === 'control' || ct === 'wear' || ct === 'inverseWear' ? ((climb !== (ct === 'inverseWear')) ? 'L' : 'R') : null;
  // finishing passes: the outermost offset first, the final pass on size
  const multiF = op.multiFinish ?? (+op.finishPasses > 0);
  const nf = multiF ? Math.max(0, Math.round(+op.finishPasses || 0)) : 0, fs = +op.finishStepover || 0.3;
  const nr = op.roughPasses ? Math.max(0, Math.round(+op.roughCount || 1)) : 0, rs = +op.roughStepover || t.dia * 0.4;
  const offsets = [
    ...Array.from({ length: nr }, (_, k) => base + nf * fs + (nr - k) * rs),
    ...Array.from({ length: nf + 1 }, (_, k) => base + (nf - k) * fs),
  ];
  if (op.repeatFinish) offsets.push(base);
  const lv = depthLevels(op, t, h);
  // contour selection in the model with the bottom height "selected contours": every contour goes down to its own
  // height (a pocket to its floor, an outline to the model bottom); rise = how far above the lowest one it ends
  const riseOf = r => (!h.auto || r == null || !stock ? 0 : r === 'deep' ? 0 : r + (g.sk.camDeep ? Math.max(0, g.X.z - stock.modelBottom) : 0));
  const lvOf = rise => (rise > 1e-6 ? depthLevels(op, t, { ...h, bottom: h.bottom + rise }) : lv);
  if (!lv.length) throw new Error('Unterkante liegt über der Oberkante');
  if (+op.restDia > t.dia) {
    // rest machining: only the stretches of the contour a cutter of the previous diameter could not follow
    // (inside corners, narrow places). Where that cutter has been, this tool's path coincides with the path
    // along the wall it left – those parts are skipped.
    if (ct !== 'computer') throw new Error('Restmaterial an der Kontur braucht die Korrektur „Im Rechner“');
    const R1 = +op.restDia / 2, r = t.dia / 2, plain = { ...op, minCutRadius: 0, smoothing: false };
    const fin = contourLoops(op, g, base, inside);
    if (!fin.length) throw new Error(g.open.length ? 'Restmaterial an der Kontur braucht geschlossene Konturen' : 'Werkzeug zu groß für die Kontur');
    const big = contourLoops(plain, g, R1 + stl, inside);
    const done = [false, true].flatMap(sd => { const b = big.filter(l => l.inside === sd); return b.length ? offsetPaths(b.map(l => toC(ensureCCW(l))), sd ? R1 - r : -(R1 - r)).map(fromC) : []; });
    const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, u = L2 > 1e-18 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0; return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy); };
    const isDone = p => done.some(l => l.some((a, i) => segD(p, a, l[(i + 1) % l.length]) <= 0.02));
    const ext = Math.max(0.5, r / 2), step = 0.25, runs = [];
    for (const loop of fin) {
      const pts = densify(loop, step, true).slice(0, -1), n = pts.length, todo = pts.map(p => !isDone(p));
      if (todo.every(Boolean)) { runs.push({ pts: [...pts, pts[0]], closed: true }); continue; }
      if (!todo.some(Boolean)) continue;
      // a little further along the finished wall at both ends, so the cut blends in
      const k = Math.ceil(ext / step), grow = todo.slice();
      for (let i = 0; i < n; i++) if (todo[i]) for (let j = -k; j <= k; j++) grow[(((i + j) % n) + n) % n] = true;
      if (grow.every(Boolean)) { runs.push({ pts: [...pts, pts[0]], closed: true }); continue; }
      const s0 = grow.findIndex((v, i) => v && !grow[(i - 1 + n) % n]);
      for (let c = 0, i = s0; c < n; ) {
        if (!grow[i % n]) { i++; c++; continue; }
        const run = [];
        while (c < n && grow[i % n]) { run.push(pts[i % n]); i++; c++; }
        if (run.length > 1) runs.push({ pts: run, closed: false });
      }
    }
    if (!runs.length) throw new Error('Kein Restmaterial – der vorige Fräser erreicht schon alles');
    const fF = +op.finishFeed || t.feed;
    for (const run of nearestOrder(runs, q => q.pts[0])) {
      for (const z of lv) {
        P.plungeAt(run.pts[0][0], run.pts[0][1], z, t.plunge);
        for (const [x, y] of run.pts.slice(1)) P.feed(x, y, z, fF);
        P.retract();
      }
    }
    return { rest: true, restRuns: runs.length };
  }
  let lead = leadOpts(op);
  // the control can switch compensation on/off only on a straight move: make sure the leads have one
  if (compSide) {
    const need = +(t.dia / 2 + 0.5).toFixed(3);
    // (perpendicular: the whole lead is the straight move, it must be longer than the tool radius)
    const fix = sp => (!sp ? sp : sp.perp ? { ...sp, linear: Math.max(sp.linear || 0, need - (+sp.R || 0)) } : sp.R > 0 || sp.linear > 0 ? { ...sp, linear: Math.max(sp.linear || 0, need) } : sp);
    if (!lead) lead = { R: need, perp: true, linear: 0, out: { R: need, perp: true, linear: 0 }, vert: 0 };
    else {
      const same = lead.out && lead.out.R === lead.R && lead.out.linear === lead.linear && lead.out.perp === lead.perp && lead.out.sweep === lead.sweep;
      const inn = fix(lead);
      lead = { ...inn, out: same ? { R: inn.R, sweep: inn.sweep, linear: inn.linear, perp: inn.perp } : fix(lead.out), vert: lead.vert };
    }
  }
  const fFinal = +op.finishFeed || t.feed, ov = +op.overlap || 0;
  // all loops of all offsets; each pass knows whether it is the final one
  const passes = [];
  let bonesC = 0;
  offsets.forEach((off, oi) => {
    let loops = contourLoops(op, g, off, inside);
    if (!op.keepOrder) loops = nearestOrder(loops, l => l[0]);
    const final = oi >= offsets.length - (op.repeatFinish ? 2 : 1);
    for (const loop of loops) {
      // relief in the inside corners on the finishing pass (not with compensation at the control: its path is the contour itself)
      const q = final && !compSide && op.dogbone && op.dogbone !== 'none' ? withDogbones(loop, off, t.dia / 2, op.dogbone) : loop;
      bonesC += q.dogbones || 0;
      const rise = riseOf(g.sk.camRise?.[loop.eid]);
      passes.push({ loop: q, final, inside: loop.inside, rise, lv: lvOf(rise) });
    }
  });
  // open chains: the tool runs on the left of the chain (its direction is turned in the selection), climb milling
  // along it, conventional against it; "Tangentiale Verlängerung" lets the cut start and end in the air
  const openRuns = [];
  g.open.forEach((raw, ok) => {
    const rise = riseOf(g.sk.camOpenRise?.[ok]), olv = lvOf(rise);
    const e0 = +op.openExt || 0, e1 = op.openExtSep ? +op.openExtEnd || 0 : e0;
    const pts = raw.slice(), dirOf = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    if (e0 > 0) { const d = dirOf(pts[1], pts[0]); pts.unshift([pts[0][0] + d[0] * e0, pts[0][1] + d[1] * e0]); }
    if (e1 > 0) { const n = pts.length, d = dirOf(pts[n - 2], pts[n - 1]); pts.push([pts[n - 1][0] + d[0] * e1, pts[n - 1][1] + d[1] * e1]); }
    offsets.forEach((off, oi) => {
      const path = off > 1e-9 ? offsetOpen(pts, off) : pts;
      if (path && path.length >= 2) openRuns.push({ path, lv: olv, final: oi >= offsets.length - (op.repeatFinish ? 2 : 1) });
    });
  });
  if (!passes.length && !openRuns.length) throw new Error('Werkzeug zu groß für die Kontur');
  const cut = (pass, z, first) => {
    let loop = entryRotate(pass.loop, op, P);
    const f = pass.final ? fFinal : t.feed;
    const tabs = op.tabs ? { top: h.bottom + pass.rise + (+op.tabHeight || 1.5), intervals: tabIntervals(loop, op, t), shape: op.tabShape === 'tri' ? 'tri' : 'rect' } : null;
    if (lead && loop.length > 2) {
      const { lin, lout } = leadArcs(loop, lead.R, !pass.inside, lead);
      const zs = z + lead.vert;
      // next depth of the same contour: stay down and move over to the lead-in start
      if (first || !P.p || P.p.z >= P.clear - 1e-6) P.plungeAt(lin[0][0], lin[0][1], zs, t.plunge);
      else { P.feed(lin[0][0], lin[0][1], P.p.z, t.transitionFeed ?? t.feed); P.feed(lin[0][0], lin[0][1], zs, t.plunge); }
      P.comp = compSide;
      // with compensation at the control the leads are marked: a post can write them as the control's own
      // approach/departure (Heidenhain APPR/DEP); shape: perpendicular line, tangential line or arc (+ line)
      const tag = (k, sp) => (compSide ? { k, perp: !!sp.perp, R: +sp.R || 0, sweep: sp.sweep ?? 90, linear: +sp.linear || 0 } : null);
      P.lead = tag('in', lead);
      lin.slice(1).forEach(([x, y], i, a) => P.feed(x, y, zs - (lead.vert * (i + 1)) / a.length, t.leadInFeed ?? t.feed));
      P.lead = null;
      P.loopPass(loop, z, f, tabs);
      if (ov > 0) overlapRun(P, loop, z, f, ov);
      if (+op.leadEndDist > 0) tailFeed(P, +op.leadEndDist, t.leadOutFeed ?? t.feed);
      P.lead = tag('out', lead.out || lead);
      for (const [x, y] of lout.slice(1)) P.feed(x, y, z, t.leadOutFeed ?? t.feed);
      P.lead = null;
      P.comp = null;
      return;
    }
    P.enterLoop(loop, h.top + rampClearOf(op), z, t, op.rampType === 'plunge' ? 0 : +op.ramp);
    P.comp = compSide;
    P.loopPass(loop, z, f, tabs);
    if (ov > 0) overlapRun(P, loop, z, f, ov);
    P.comp = null;
  };
  if (op.orderByDepth && passes.every(ps => ps.lv === lv)) {
    lv.forEach(z => { passes.forEach((ps, i) => cut(ps, z, i === 0)); if (passes.length) P.retract(); });
  } else {
    for (const ps of passes) { if (!ps.lv.length) continue; ps.lv.forEach((z, i) => cut(ps, z, i === 0)); P.retract(); }
  }
  for (const run of openRuns) {
    const f = run.final ? fFinal : t.feed;
    const lv = run.lv;
    lv.forEach((z, li) => {
      // "Beide Richtungen": every second depth runs back, the tool stays down
      const back = !!op.bothWays && li % 2 === 1;
      const path = climb !== back ? run.path : run.path.slice().reverse(), n = path.length;
      const tan = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      const t0 = tan(path[0], path[1]), t1 = tan(path[n - 2], path[n - 1]);
      // free space: away from the chain – on the left of its own direction
      const free = tt => (climb !== back ? [-tt[1], tt[0]] : [tt[1], -tt[0]]);
      const lin = lead ? leadSide(path[0], t0, free(t0), lead, -1) : [path[0]];
      const lout = lead ? leadSide(path[n - 1], t1, free(t1), lead.out || lead, 1).reverse() : [path[n - 1]];
      const down = op.bothWays && li > 0 && P.p && P.p.z < P.clear - 1e-6;
      if (down) { P.feed(lin[0][0], lin[0][1], P.p.z, t.transitionFeed ?? t.feed); P.feed(lin[0][0], lin[0][1], z, t.plunge); }
      else P.plungeAt(lin[0][0], lin[0][1], z, t.plunge);
      P.comp = compSide && (back ? (compSide === 'L' ? 'R' : 'L') : compSide);
      for (const [x, y] of lin.slice(1)) P.feed(x, y, z, t.leadInFeed ?? t.feed);
      for (const [x, y] of path.slice(1)) P.feed(x, y, z, f);
      for (const [x, y] of lout.slice(1)) P.feed(x, y, z, t.leadOutFeed ?? t.feed);
      P.comp = null;
      if (!op.bothWays || li === lv.length - 1) P.retract();
    });
  }
  if (g.open.length) return { openChains: g.open.length };
  if (bonesC) return { dogbones: bonesC, ...(op.ctrlCycle ? { studCycle: null, studCycleWhy: 'Eckenfreistiche gibt es nur als Bahn' } : {}) };
  if (!op.ctrlCycle) return {};
  // any contour: the control's contour train (Heidenhain 25) along the finished contour, compensation RL/RR at
  // the control – used when no stud cycle fits
  const train = () => {
    const why2 = op.tabs ? 'Haltestege gehen nicht mit dem Steuerungszyklus' : nr || nf ? 'Mehrere Schrupp- oder Schlichtdurchgänge gibt es nur als Bahn' : null;
    if (why2) return { contourCycle: null, contourCycleWhy: why2 };
    const loops = contourLoops({ ...op, minCutRadius: 0, smoothing: false }, g, 0, inside).filter(l => l.length >= 3);
    if (!loops.length) return { contourCycle: null, contourCycleWhy: 'Keine geschlossene Kontur' };
    return {
      contourCycle: {
        loops, comp: climb ? 'L' : 'R', top: cycleTop(h), bottom: h.bottom, stepdown: lv.length > 1 ? Math.abs(lv[0] - lv[1]) || (h.top - h.bottom) : h.top - h.bottom,
        stl, climb, feed: fFinal, plunge: t.plunge, clear: P.clear,
      },
    };
  };
  // "Steuerungszyklus": an outside contour around a rectangle or circle is the control's stud cycle
  // (blank size = finished size + what this operation removes)
  const why = inside ? 'Nur Außenkonturen (Zapfen) gehen als Zapfenzyklus' : op.tabs ? 'Haltestege gehen nicht mit dem Steuerungszyklus' : null;
  if (why) return { studCycle: null, studCycleWhy: why, ...train() };
  const outers = Array.isArray(op.entities) ? g.items.map(i => i.poly) : g.regions.map(r => r.outer);
  const fit = pocketShapes(outers, { dia: 0 });
  if (fit.why) return { studCycle: null, studCycleWhy: fit.why.replace('Tasche', 'Kontur'), ...train() };
  const removal = Math.max(0.5, offsets[0] - base);
  const resC = {
    studCycle: {
      pockets: fit.shapes.map(s => ({ ...s, kind: s.kind === 'circ' ? 'circ' : 'rect', blank: removal })), top: cycleTop(h), bottom: h.bottom,
      stepdown: lv.length > 1 ? Math.abs(lv[0] - lv[1]) || (h.top - h.bottom) : h.top - h.bottom, stl, overlap: Math.min(1.9999, Math.max(0.1, (nr ? rs : t.dia * 0.4) / (t.dia / 2))),
      climb, feed: fFinal, plunge: t.plunge, clear: P.clear, toolR: t.dia / 2,
    },
  };
  return resC;
}

function genChamfer(op, t, P, h, project) {
  if (t.type !== 'chamfer') throw new Error('Für 2D-Fase einen Fasenfräser (V) wählen');
  const g = opGeometry(op, project);
  const inside = op.side === 'inside';
  const half = ((t.angle || 90) / 2) * (Math.PI / 180);
  const tipR = (t.tip || 0) / 2;
  const extra = +op.extraDepth || 0.2;
  const w = +op.width || 0.5;
  const depth = w / Math.tan(half) + extra;
  const off = tipR + extra * Math.tan(half);
  if (tipR + depth * Math.tan(half) > t.dia / 2 + 1e-6) throw new Error('Fase zu breit für dieses Werkzeug');
  const z = h.edge - depth;
  const loops = contourLoops(op, g, off, inside);
  if (!loops.length) throw new Error('Keine Kontur für die Fase');
  const lead = leadOpts(op);
  // ("Kompensationstyp" wear: the path stays, the control adds the wear value of the tool)
  const compF = op.compType === 'wear' || op.compType === 'inverseWear' ? ((op.direction !== 'conventional') !== (op.compType === 'inverseWear') ? 'L' : 'R') : null;
  for (let loop of op.keepOrder ? loops : nearestOrder(loops, l => l[0])) {
    loop = entryRotate(loop, op, P);
    if (lead && loop.length > 2) {
      const { lin, lout } = leadArcs(loop, lead.R, !inside, lead);
      P.plungeAt(lin[0][0], lin[0][1], z, t.plunge);
      P.comp = compF;
      for (const [x, y] of lin.slice(1)) P.feed(x, y, z, t.leadInFeed ?? t.feed);
      P.loopPass(loop, z, t.feed);
      for (const [x, y] of lout.slice(1)) P.feed(x, y, z, t.leadOutFeed ?? t.feed);
      P.comp = null;
    } else {
      P.plungeAt(loop[0][0], loop[0][1], z, t.plunge);
      P.loopPass(loop, z, t.feed);
    }
    P.retract();
  }
}

// "Glättungsfilter": points that lie within the tolerance of a straight line are dropped
function smoothLoops(loops, op) {
  if (!op.smoothing || !(+op.smoothTol > 0)) return loops;
  return CL().Clipper.CleanPolygons(loops.map(toC), +op.smoothTol * S).map(fromC).filter(l => l.length > 2);
}
// A chosen face with open edges (camFaceOpen of the selection sketch: no wall beside them): the cutter may run out
// over these edges, as far as it takes to stand clear of the stock there (at most one and a half diameters); the
// walls, and whatever of the part stands higher than the face, keep their distance R. allowed: where the cutter
// centre may be without that. Returns the wider area (wide) and the stock beside the open edges that is cut with it.
function faceOpenZone(g, t, R, allowed, sb) {
  const fo = g.sk?.camFaceOpen, lines = [], walls = [], keeps = [], faces = [];
  if (fo) for (const i of g.items) {
    const f = fo[i.e.id];
    if (!f) continue;
    faces.push(toC(i.poly));
    lines.push(...f.lines.map(l => l.map(g.X.tr)));
    walls.push(...(f.walls || []).map(l => l.map(g.X.tr)));
    keeps.push(...(f.keep || []).filter(q => q.length > 2).map(q => q.map(g.X.tr)));
  }
  if (!lines.length) return null;
  const band = (pts, d, round) => { const L = CL(), co = new L.ClipperOffset(2, 0.01 * S), out = new L.Paths(); co.AddPath(toC(pts), L.JoinType.jtRound, round ? L.EndType.etOpenRound : L.EndType.etOpenButt); co.Execute(out, d * S); return out; };
  const over = t.dia * 1.5 + 1, un = a => clip(a, null, 'ctUnion');
  const keepC = unionEvenOdd(keeps.map(toC));
  // only the side of an open edge that faces away from the face counts: a band round the edge would reach across a
  // narrow face and its wall into whatever lies behind (a bore, a lower floor) and clear that as well
  const faceC = unionEvenOdd(faces), thin = un(walls.flatMap(l => band(l, 0.01, true)));
  const probes = [];
  for (const l of lines) for (let k = 0; k + 1 < l.length; k++) {
    const a = l[k], b = l[k + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d < 1e-6) continue;
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], nx = -(b[1] - a[1]) / d * 0.05, ny = (b[0] - a[0]) / d * 0.05;
    for (const q of [[m[0] + nx, m[1] + ny], [m[0] - nx, m[1] - ny]]) if (!faceC.some(p => pointInPoly(q, fromC(p)))) probes.push(q);
  }
  const outside = d => {
    let z = clip(un(lines.flatMap(l => band(l, d))), faceC, 'ctDifference');
    if (thin.length) z = clip(z, thin, 'ctDifference');
    // (pieces of one outline with their openings: a piece counts when a point just outside an open edge lies in it)
    const outer = z.filter(p => CL().Clipper.Orientation(p)), holes = z.filter(p => !CL().Clipper.Orientation(p));
    const good = outer.filter(p => { const pl = fromC(p); return probes.some(q => pointInPoly(q, pl)); });
    return good.length ? clip(good, holes.map(h => h.slice().reverse()), 'ctDifference') : [];
  };
  const inner = clip(un(lines.flatMap(l => band(l, R + 0.01))), faceC, 'ctIntersection');
  let wide = un([...allowed, ...inner, ...clip(outside(over), offsetPaths(sb, t.dia / 2 + 1), 'ctIntersection')]);
  const wallC = un(walls.flatMap(l => band(l, R - 0.002, true)));
  if (wallC.length) wide = clip(wide, wallC, 'ctDifference');
  if (keepC.length) wide = clip(wide, offsetPaths(keepC, R - 0.002), 'ctDifference');
  if (!wide.length) return null;
  let more = clip(outside(t.dia * 2 + 1), sb, 'ctIntersection');
  if (keepC.length) more = clip(more, keepC, 'ctDifference');
  return { wide, more };
}

function pocketRings(region, firstOffset, so, dev = 0) {
  const rings = [];
  let cur = offsetPaths(region, -firstOffset);
  // "Glättungsabweichung": the corners of the clearing rings (not of the ring along the wall) are rounded so far
  // that the ring leaves its exact course by at most this amount; the next ring outwards takes what stays
  const R = dev > 0 ? dev / (Math.SQRT2 - 1) : 0;
  for (let guard = 0; cur.length && guard < 3000; guard++) {
    const sm = R > 0 && guard > 0 ? offsetPaths(offsetPaths(cur, -R), R) : cur;
    rings.push((sm.length ? sm : cur).map(fromC));
    cur = offsetPaths(cur, -so);
  }
  return rings;
}
// "Morph-Spirale": the rings of a pocket as one continuous spiral from the innermost ring to the ring along the
// wall – between two rings the path changes over evenly from one to the other. Null when a ring has more than
// one loop (islands, a pocket that splits): then the rings stay.
function ringSpiral(rings, rev = false) {
  if (rings.length < 2 || rings.some(r => r.length !== 1)) return null;
  const N = 180, res = loop => {
    const n = loop.length, cum = [0];
    for (let i = 0; i < n; i++) { const a = loop[i], b = loop[(i + 1) % n]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const tot = cum[n], out = [];
    for (let k = 0, i = 0; k < N; k++) { const d = (tot * k) / N; while (i < n - 1 && cum[i + 1] < d) i++; const a = loop[i], b = loop[(i + 1) % n], u = (d - cum[i]) / (cum[i + 1] - cum[i] || 1); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
    return out;
  };
  // inside-out, all rings in the same turning sense, each starting next to the start of the ring before
  const seq = rings.slice().reverse().map(r => ((signedArea(r[0]) < 0) !== rev ? r[0].slice().reverse() : r[0]));
  const rs = [res(seq[0])];
  for (let k = 1; k < seq.length; k++) rs.push(res(rotateNearestOn(seq[k], { x: rs[k - 1][0][0], y: rs[k - 1][0][1] })));
  const pts = [];
  for (let k = 0; k < rs.length - 1; k++) for (let i = 0; i < N; i++) { const u = i / N, a = rs[k][i], b = rs[k + 1][i]; pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
  return { inner: rs[0], pts, outer: rs[rs.length - 1], last: seq[seq.length - 1] };
}

// Eckenfreistich ("Dogbone"): a round cutter leaves its radius in every inside corner, so a square part does not
// fit into a milled pocket. At each sharp corner of the wall pass the cutter makes a short move into the corner
// and back. loop = tool centre path, off = its distance from the wall, R = cutter radius.
// kind 'dogbone': along the bisector, just far enough to reach the corner; 'tbone': straight on along the wall.
export function withDogbones(loop, off, R, kind = 'dogbone') {
  const n = loop.length;
  if (n < 3 || !(off > 0) || !(R > 0)) return loop;
  const out = [];
  let count = 0;
  for (let i = 0; i < n; i++) {
    const a = loop[(i - 1 + n) % n], b = loop[i], c = loop[(i + 1) % n];
    out.push(b);
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (l1 < 1e-6 || l2 < 1e-6) continue;
    const u = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], v = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2];
    const turn = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
    // rounded corners of an offset are many small turns; a real inside corner is one sharp turn
    if (turn < 0.7 || turn > Math.PI - 0.35) continue;
    let d, dir;
    if (kind === 'tbone') {
      if (off > R + 1e-6) continue; // with stock to leave the cutter cannot reach the corner this way
      d = off * Math.tan(turn / 2); dir = u;
    } else {
      const w = [u[0] - v[0], u[1] - v[1]], wl = Math.hypot(w[0], w[1]);
      d = off / Math.cos(turn / 2) - R; dir = [w[0] / wl, w[1] / wl];
    }
    if (!(d > 0.01)) continue;
    out.push([b[0] + dir[0] * d, b[1] + dir[1] * d], [b[0], b[1]]);
    count++;
  }
  out.dogbones = count;
  return out;
}

// height above the material at which a ramp or helix starts ("Rampensicherheitshöhe")
const rampClearOf = op => (Number.isFinite(+op.rampClear) && op.rampClear != null && op.rampClear !== '' ? Math.max(0, +op.rampClear) : 0.5);
// Clear rings level by level, inside-out, staying down between neighbouring rings.
// "Helix": down a helix beside the start of the loop, where the whole circle lies in the area the cutter may
// enter, then over to the loop. False when no such place is near.
function helixEntry(P, loop, zFrom, z, t, op, hx) {
  const s = loop[0];
  let best = null, bd = Infinity;
  for (const l of hx.inner) for (let i = 0; i < l.length; i++) {
    const a = l[i], b = l[(i + 1) % l.length], vx = b[0] - a[0], vy = b[1] - a[1], u = Math.max(0, Math.min(1, ((s[0] - a[0]) * vx + (s[1] - a[1]) * vy) / (vx * vx + vy * vy || 1)));
    const q = [a[0] + vx * u, a[1] + vy * u], d = Math.hypot(q[0] - s[0], q[1] - s[1]);
    if (d < bd) { bd = d; best = q; }
  }
  if (!best) return false;
  // the start of the loop itself lies where the whole helix has room: the helix goes down around it, instead of
  // at the edge of that area with a cut through the full material over to the loop
  if (hx.inner.reduce((n, l) => n + (pointInPoly(s, l) ? 1 : 0), 0) % 2 === 1) best = [s[0] - 1e-6, s[1]];
  // the centre a little inside the place found, towards the middle of that area
  const inAllowed = q => hx.allowed.reduce((n, l) => n + (pointInPoly(q, l) ? 1 : 0), 0) % 2 === 1;
  const rh = hx.r, a0 = Math.atan2(s[1] - best[1], s[0] - best[0]);
  const maxStep = +op.rampMaxStep > 0 ? +op.rampMaxStep : Infinity;
  const end = [best[0] + rh * Math.cos(a0), best[1] + rh * Math.sin(a0)];
  for (let q = 0; q <= 8; q++) if (!inAllowed([end[0] + ((s[0] - end[0]) * q) / 8, end[1] + ((s[1] - end[1]) * q) / 8]) && q > 0 && q < 8) return false;
  const drop = zFrom - z, dir = op.direction === 'conventional' ? -1 : 1;
  const turns = Math.min(400, Math.max(1, Math.ceil(drop / Math.min(maxStep, 2 * Math.PI * rh * Math.tan(((+op.ramp > 0 ? +op.ramp : 2) * Math.PI) / 180))))), steps = turns * 72;
  P.plungeAt(end[0], end[1], zFrom, t.plunge);
  for (let k = 1; k <= steps + 72; k++) { const a = a0 + (dir * 2 * Math.PI * k) / 72; P.feed(best[0] + rh * Math.cos(a), best[1] + rh * Math.sin(a), Math.max(z, zFrom - (drop * k) / steps), t.helixFeed ?? t.feed); }
  P.feed(s[0], s[1], z, t.feed);
  return true;
}
// "Vorbohrpositionen": straight down in a hole drilled before, then over to the loop. False when no such
// position can be reached from here on a straight way inside the pocket.
function predrillEntry(P, loop, z, t, pre) {
  const s = loop[0], inA = q => pre.allowed.reduce((n, l) => n + (pointInPoly(q, l) ? 1 : 0), 0) % 2 === 1;
  const ok = pre.pts.filter(q => inA(q) && [1, 2, 3, 4, 5, 6, 7].every(k => inA([q[0] + ((s[0] - q[0]) * k) / 8, q[1] + ((s[1] - q[1]) * k) / 8])))
    .sort((a, b) => Math.hypot(a[0] - s[0], a[1] - s[1]) - Math.hypot(b[0] - s[0], b[1] - s[1]))[0];
  if (!ok) return false;
  P.plungeAt(ok[0], ok[1], z, t.plunge);
  P.feed(s[0], s[1], z, t.feed);
  return true;
}
// the helix in its full diameter, or – "Minimaler Rampendurchmesser" – the largest smaller one that fits
function helixAny(P, loop, zFrom, z, t, op, hx) {
  if (!hx?.r) return false;
  for (const h1 of hx.tries || [hx]) if (helixEntry(P, loop, zFrom, z, t, op, { ...hx, ...h1 })) return true;
  return false;
}
function clearRings(P, rings, lv, t, op, so, zTop, hx = null) {
  const ordered = rings.slice().reverse();
  let zPrev = zTop;
  const spiral = op.morphSpiral ? ringSpiral(rings, op.direction === 'conventional') : null;
  for (const z of lv) {
    if (spiral) {
      const inner = spiral.inner, pts = spiral.pts, outer = spiral.outer;
      if (pts) {
        if (!(hx?.pre && predrillEntry(P, inner, z, t, hx.pre)) && !helixAny(P, inner, zPrev + rampClearOf(op), z, t, op, hx)) P.enterLoop(inner, zPrev + rampClearOf(op), z, t, op.rampType === 'plunge' ? 0 : +op.ramp);
        for (const [x, y] of pts.slice(1)) P.feed(x, y, z, t.feed);
        P.feed(outer[0][0], outer[0][1], z, t.feed);
        P.loopPass(rotateNearestOn(spiral.last, P.p), z, t.feed);
        P.retract();
        zPrev = z;
        continue;
      }
    }
    let ri = 0;
    for (const ring of ordered) {
      const flip = !!op.bothWays && ri++ % 2 === 1;
      for (let loop of ring) {
        // "Beide Richtungen": every second ring runs the other way round
        if ((op.direction === 'conventional') !== flip) loop = loop.slice().reverse();
        // the next ring starts where it is closest: one stepover away, so the cutter stays down and crosses
        // only material this ring removes anyway (a longer link could clip a wall, so it retracts instead)
        const fresh = !(P.p && Math.abs(P.p.z - z) < 1e-6);
        if (fresh && (op.entryPts || []).length) loop = entryRotate(loop, op, P);
        else if (P.p) loop = rotateNearestOn(loop, P.p);
        const [sx, sy] = loop[0];
        const near = P.p && Math.abs(P.p.z - z) < 1e-6 && Math.hypot(P.p.x - sx, P.p.y - sy) <= so + 0.01;
        if (near) P.feed(sx, sy, z, t.feed);
        else if (hx?.pre && predrillEntry(P, loop, z, t, hx.pre)) { /* entered through the drilled hole */ }
        else if (!helixAny(P, loop, zPrev + rampClearOf(op), z, t, op, hx)) P.enterLoop(loop, zPrev + rampClearOf(op), z, t, op.rampType === 'plunge' ? 0 : +op.ramp);
        P.loopPass(loop, z, t.feed);
      }
    }
    P.retract();
    zPrev = z;
  }
}

function genPocket(op, t, P, h, project, stock) {
  const g = opGeometry(op, project);
  const paths = Array.isArray(op.entities) ? g.items.map(i => i.poly) : g.regions.flatMap(r => [r.outer, ...r.holes]);
  // without "Querzustellungsspitzen zulassen" the stepover stays so small that no ridge is left between two
  // rings in a square corner (the flat of the cutter must reach over the diagonal of the step)
  const flatD = Math.max(0.1 * t.dia, t.dia - 2 * cuspRadius(t));
  const so = Math.min(t.dia * (+op.stepover || t.stepover), op.allowCusps === false ? flatD * Math.SQRT1_2 : Infinity);
  const stl = +op.stockToLeave || 0, rest = +op.restDia > t.dia;
  let region = unionEvenOdd(paths.map(toC));
  // a chosen face with open edges: the pocket reaches out over them (see faceOpenZone), so the rings run out there too
  let openFace = false;
  if (!rest && stock) {
    const R = t.dia / 2 + stl, z = faceOpenZone(g, t, R, offsetPaths(region, -R), [toC([[stock.minX, stock.minY], [stock.maxX, stock.minY], [stock.maxX, stock.maxY], [stock.minX, stock.maxY]])]);
    if (z) { const wider = offsetPaths(z.wide, R); if (wider.length) { region = wider; openFace = true; } }
  }
  // "Minimaler Schneidradius": the corners of the pocket are rounded so far that the cutter centre runs an arc of
  // this radius in them instead of standing in the corner
  const minR = rest ? 0 : +op.minCutRadius || 0;
  if (minR > 0) { const d = t.dia / 2 + stl + minR, o = offsetPaths(offsetPaths(region, -d), d); if (o.length) region = o; }
  // "Schlichtdurchgänge": the clearing leaves a skin on the walls, which is taken off in passes along the wall
  const nF = !rest && op.wallFinish ? Math.max(1, Math.min(10, Math.round(+op.wallFinishCount || 1))) : 0, sF = +op.wallFinishStep > 0 ? +op.wallFinishStep : 0.3;
  let rings;
  if (rest) {
    // rest machining: only where a cutter of the previous diameter left material (corners, narrow places).
    // The cutter centre stays inside the pocket's own offset and within reach of that material; the rings
    // run from the wall towards the side the previous cutter has already cleared.
    const allowed = offsetPaths(region, -(t.dia / 2 + stl));
    if (!allowed.length) throw new Error('Werkzeug zu groß für die Tasche');
    const R1 = +op.restDia / 2 + stl;
    const reached = offsetPaths(offsetPaths(region, -R1), R1 + 0.02);
    const material = reached.length ? clip(region, reached, 'ctDifference') : region;
    if (!material.length) throw new Error('Kein Restmaterial – der vorige Fräser erreicht schon alles');
    const band = clip(allowed, offsetPaths(material, t.dia / 2), 'ctIntersection');
    rings = [];
    for (let cur = band, guard = 0; cur.length && guard < 3000; guard++) { rings.push(cur.map(fromC)); cur = offsetPaths(cur, -so); }
    if (!rings.length) throw new Error('Kein Restmaterial – der vorige Fräser erreicht schon alles');
  } else rings = pocketRings(region, t.dia / 2 + stl + nF * sF, so, +op.smoothDev || 0);
  const wall = nF ? Array.from({ length: nF }, (_, k) => smoothLoops(offsetPaths(region, -(t.dia / 2 + stl + (nF - 1 - k) * sF)).map(fromC), op)) : [];
  if (!rings.length && !wall.some(w => w.length)) throw new Error('Werkzeug zu groß für die Tasche');
  rings = rings.map(ring => smoothLoops(ring, op));
  // relief in the inside corners: on the pass along the wall
  let bones = 0;
  if (!rest && op.dogbone && op.dogbone !== 'none') rings[0] = rings[0].map(l => { const q = withDogbones(l, t.dia / 2 + stl, t.dia / 2, op.dogbone); bones += q.dogbones || 0; return q; });
  const lv = levels(h.top, h.bottom, +op.stepdown || t.stepdown);
  if (!lv.length) throw new Error('Unterkante liegt über der Oberkante');
  let hx = null;
  if (!rest && op.rampType === 'helix') {
    const rh = (+op.helixDia > 0 ? +op.helixDia : t.dia * 0.9) / 2, allowed = offsetPaths(region, -(t.dia / 2 + stl + nF * sF));
    // "Radialer Helix-Sicherheitsabstand": the helix keeps this far from the walls; "Minimaler Rampendurchmesser":
    // where the full helix has no room, smaller ones are tried down to this diameter
    const hc = Math.max(0, +op.helixClear || 0), rMin = +op.minRampDia > 0 ? Math.min(rh, +op.minRampDia / 2) : rh;
    const tries = [];
    for (let k = 0; k <= 4; k++) { const r1 = rh - ((rh - rMin) * k) / 4; tries.push({ r: r1, inner: offsetPaths(allowed, -(r1 + 0.01 + hc)).map(fromC) }); if (rMin >= rh - 1e-9) break; }
    hx = { r: rh, allowed: allowed.map(fromC), inner: tries[0].inner, tries };
  }
  const prePts = rest ? [] : (op.predrillPts || []).filter(q => Array.isArray(q));
  if (prePts.length) hx = { ...(hx || {}), pre: { pts: prePts, allowed: offsetPaths(region, -(t.dia / 2 + stl + nF * sF)).map(fromC) } };
  // "Reihenfolge beibehalten": one pocket after the other in the order of the selection, each finished before
  // the next begins (otherwise ring by ring over all pockets)
  const comps = !rest && op.keepOrder && !openFace && !Array.isArray(op.entities) && g.regions.length > 1
    ? g.regions.map(r => clip(region, unionEvenOdd([r.outer, ...r.holes].map(toC)), 'ctIntersection')).filter(c => c.length) : null;
  if (comps) for (const c of comps) { const rr = pocketRings(c, t.dia / 2 + stl + nF * sF, so, +op.smoothDev || 0).map(ring => smoothLoops(ring, op)); if (rr.length) clearRings(P, rr, lv, t, op, so, h.top, hx); }
  else if (rings.length) clearRings(P, rings, lv, t, op, so, h.top, hx);
  if (nF) {
    const lead = leadOpts(op), ff = +op.finishFeed > 0 ? +op.finishFeed : t.finishFeed ?? t.feed;
    for (const z of op.wallFinishFinal ? lv.slice(-1) : lv) for (const loops of wall) for (let loop of loops) {
      const island = signedArea(loop) < 0; // around an island the material lies inside the loop
      if (op.direction === 'conventional') loop = loop.slice().reverse();
      loop = entryRotate(loop, op, P);
      if (lead && loop.length > 2) {
        const { lin, lout } = leadArcs(loop, lead.R, island, lead);
        P.plungeAt(lin[0][0], lin[0][1], z, t.plunge);
        for (const [x, y] of lin.slice(1)) P.feed(x, y, z, t.leadInFeed ?? ff);
        P.loopPass(loop, z, ff);
        for (const [x, y] of lout.slice(1)) P.feed(x, y, z, t.leadOutFeed ?? ff);
      } else {
        P.plungeAt(loop[0][0], loop[0][1], z, t.plunge);
        P.loopPass(loop, z, ff);
      }
      P.retract();
    }
  }
  if (rest) return { rest: true };
  if (bones) return { dogbones: bones, ...(op.ctrlCycle ? { pocketCycle: null, pocketCycleWhy: 'Eckenfreistiche gibt es nur als Bahn' } : {}) };
  if (!op.ctrlCycle) return {};
  if (openFace) return { pocketCycle: null, pocketCycleWhy: 'Flächen mit offenen Kanten gibt es nur als Bahn' };
  // "Steuerungszyklus": rectangular / circular pockets go to the control's own pocket cycle (the moves here
  // stay for the simulation and for controls without one)
  const fit = pocketShapes(paths, t);
  if (fit.why) {
    // any outline, also with islands: the SL cycles of the control (Heidenhain 14 contour, 20 data, 22 clearing)
    const regs = Array.isArray(op.entities) ? g.items.map(i => ({ outer: i.poly, holes: [] })) : g.regions;
    const slCycle = regs.length ? {
      regions: regs.map(r => ({ outer: ensureCCW(r.outer.slice()), islands: (r.holes || []).map(q => ensureCCW(q.slice())) })),
      top: cycleTop(h), bottom: h.bottom, stepdown: +op.stepdown || t.stepdown, stl: +op.stockToLeave || 0,
      overlap: Math.min(1.9999, Math.max(0.0001, so / (t.dia / 2))), climb: op.direction !== 'conventional', feed: t.feed, plunge: t.plunge, clear: P.clear, toolR: t.dia / 2,
    } : null;
    return { pocketCycle: null, pocketCycleWhy: fit.why, slCycle };
  }
  return {
    pocketCycle: {
      pockets: fit.shapes, top: cycleTop(h), bottom: h.bottom, stepdown: +op.stepdown || t.stepdown, stl: +op.stockToLeave || 0,
      overlap: Math.min(1.9999, Math.max(0.1, so / (t.dia / 2))), climb: op.direction !== 'conventional', feed: t.feed, plunge: t.plunge, clear: P.clear,
      helix: !(op.rampType === 'plunge'), ramp: +op.ramp || 3, toolR: t.dia / 2,
    },
  };
}

// Pockets a control cycle can mill: a rectangle (any rotation, rounded corners) or a circle, without islands.
// Returns { shapes: [{ kind: 'rect', cx, cy, w, l, rc, ang } | { kind: 'circ', cx, cy, d }] } or { why }.
function pocketShapes(paths, t) {
  const loops = paths.filter(p => p.length >= 3);
  for (let i = 0; i < loops.length; i++) for (let j = 0; j < loops.length; j++)
    if (i !== j && pointInPoly(loops[j][0], loops[i])) return { why: 'Tasche mit Insel – der Steuerungszyklus kann keine Inseln' };
  const shapes = [];
  for (const pl of loops) {
    const A = Math.abs(signedArea(pl));
    // area centroid
    let cx = 0, cy = 0, s = 0;
    for (let k = 0; k < pl.length; k++) {
      const [x0, y0] = pl[k], [x1, y1] = pl[(k + 1) % pl.length], c = x0 * y1 - x1 * y0;
      cx += (x0 + x1) * c; cy += (y0 + y1) * c; s += c;
    }
    cx /= 3 * s; cy /= 3 * s;
    const rs = pl.map(([x, y]) => Math.hypot(x - cx, y - cy)), rm = rs.reduce((a, b) => a + b, 0) / rs.length;
    if (pl.length >= 8 && rs.every(r => Math.abs(r - rm) < 0.01 + 0.002 * rm)) {
      if (2 * rm <= t.dia + 0.01) return { why: 'Kreistasche nicht größer als das Werkzeug' };
      shapes.push({ kind: 'circ', cx, cy, d: 2 * rm });
      continue;
    }
    // smallest bounding rectangle over the edge directions, corner radius from the missing area
    let best = null;
    for (let k = 0; k < pl.length; k++) {
      const [x0, y0] = pl[k], [x1, y1] = pl[(k + 1) % pl.length];
      if (Math.hypot(x1 - x0, y1 - y0) < 0.05) continue;
      const a = Math.atan2(y1 - y0, x1 - x0), c = Math.cos(a), sn = Math.sin(a);
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (const [x, y] of pl) { const u = x * c + y * sn, v = -x * sn + y * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const ar = (u1 - u0) * (v1 - v0);
      if (!best || ar < best.ar - 1e-6) best = { ar, a, c, sn, u0, u1, v0, v1 };
    }
    if (!best) return { why: 'Taschenform nicht erkannt' };
    const w = best.u1 - best.u0, l = best.v1 - best.v0;
    const uc = (best.u0 + best.u1) / 2, vc = (best.v0 + best.v1) / 2;
    // deviation of the outline from a rounded rectangle with corner radius r (the vertices lie on the true shape)
    const dev = r => Math.max(...pl.map(([x, y]) => {
      const u = Math.abs(x * best.c + y * best.sn - uc) - (w / 2 - r), v = Math.abs(-x * best.sn + y * best.c - vc) - (l / 2 - r);
      return Math.abs(Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - r);
    }));
    // corner radius: first guess from the missing area, then refined on the vertices
    let lo = 0, hi = Math.min(w, l) / 2;
    const r0 = Math.min(hi, Math.sqrt(Math.max(0, (w * l - A) / (4 - Math.PI))));
    lo = Math.max(0, r0 * 0.8 - 0.05); hi = Math.min(hi, r0 * 1.2 + 0.05);
    for (let it = 0; it < 60; it++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (dev(m1) < dev(m2)) hi = m2; else lo = m1; }
    let rc = (lo + hi) / 2;
    if (Math.abs(rc - Math.round(rc * 100) / 100) < 0.003) rc = Math.round(rc * 100) / 100;
    const ok = dev(rc) < 0.02;
    if (!ok) return { why: 'Nur Rechteck- und Kreistaschen gehen als Steuerungszyklus' };
    if (Math.min(w, l) <= t.dia + 0.01) return { why: 'Tasche schmaler als das Werkzeug' };
    // rotation in (−45°, 45°]: a quarter turn swaps the side lengths
    let ang = (best.a * 180) / Math.PI, flip = false;
    while (ang > 45 + 1e-6) { ang -= 90; flip = !flip; }
    while (ang <= -45 + 1e-6) { ang += 90; flip = !flip; }
    if (Math.abs(ang) < 1e-6) ang = 0;
    const cxr = uc * best.c - vc * best.sn, cyr = uc * best.sn + vc * best.c;
    let W1 = flip ? l : w, W2 = flip ? w : l;
    if (Math.abs(rc - Math.min(w, l) / 2) < 0.02 && Math.abs(w - l) > 0.05) {
      // slot: length along the angle, width across, fully rounded ends
      if (W1 < W2) { [W1, W2] = [W2, W1]; ang += ang > 0 ? -90 : 90; }
      shapes.push({ kind: 'slot', cx: cxr, cy: cyr, w: W1, l: W2, rc: W2 / 2, ang: Math.abs(ang) < 1e-6 ? 0 : Math.round(ang * 1e4) / 1e4 });
      continue;
    }
    shapes.push({ kind: 'rect', cx: cxr, cy: cyr, w: W1, l: W2, rc: rc < 0.01 ? 0 : rc, ang: Math.round(ang * 1e4) / 1e4 });
  }
  return shapes.length ? { shapes } : { why: 'Keine Tasche' };
}

// Adaptive clearing of a sketch region, level by level.
function genAdaptive(op, t, P, h, project, stock) {
  const g = opGeometry(op, project);
  const paths = Array.isArray(op.entities) ? g.items.map(i => i.poly) : g.regions.flatMap(r => [r.outer, ...r.holes]);
  let region = unionEvenOdd(paths.map(toC));
  let allowed;
  // selection in the model: outlines with the material inside (a boss, the part) that lie in no other chosen outline
  // are cleared from the outside; "Rohteilkonturen" replace the outline of the stock for that
  const bossIds = project.features.find(f => f.id === op.sketch)?.camBoss;
  const top = !op.stockContour && bossIds ? g.items.filter(i => bossIds[i.e.id] && !g.items.some(o => o !== i && pointInPoly(i.poly[0], o.poly))) : [];
  // the outline of the stock: its box, or the "Rohteilkonturen" of the operation
  const stockOutline = () => {
    let sb = [toC([[stock.minX, stock.minY], [stock.maxX, stock.minY], [stock.maxX, stock.maxY], [stock.minX, stock.maxY]])];
    if (op.stockSketch && project.features.some(f => f.id === op.stockSketch)) {
      const own = unionEvenOdd(opGeometry({ ...op, sketch: op.stockSketch, entities: 'all' }, project, true).items.map(i => toC(i.poly)));
      if (own.length) sb = own;
    }
    return sb;
  };
  const band = (pts, d) => { const L = CL(), co = new L.ClipperOffset(2, 0.01 * S), out = new L.Paths(); co.AddPath(toC(pts), L.JoinType.jtRound, L.EndType.etOpenButt); co.Execute(out, d * S); return out; };
  if (g.open.length && !op.stockContour && !top.length) {
    // "open pocket": an open chain is a wall of the part. The stock on its free side is cleared (camOpenSide: left or
    // right of the chain), and the cutter comes in from outside the stock. Beyond its ends the chain counts as
    // running on straight, so nothing behind the wall is touched.
    const R = t.dia / 2 + (+op.stockToLeave || 0), sb = stockOutline(), big = offsetPaths(sb, t.dia / 2 + 1);
    const far = Math.hypot(stock.maxX - stock.minX, stock.maxY - stock.minY) + 2 * t.dia + 10;
    let mat = [], free = [], walls = [];
    g.open.forEach((o, k) => {
      const dirOf = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      const d0 = dirOf(o[1], o[0]), d1 = dirOf(o[o.length - 2], o[o.length - 1]);
      const ext = [[o[0][0] + d0[0] * far, o[0][1] + d0[1] * far], ...o, [o[o.length - 1][0] + d1[0] * far, o[o.length - 1][1] + d1[1] * far]];
      const slit = band(ext, 0.003), sgn = g.sk.camOpenSide?.[k] === 'R' ? -1 : 1;
      // the piece of the stock that lies on the free side: the one a point just beside the chain is in
      const pieces = paths => clip(paths, slit, 'ctDifference').map(fromC);
      const pm = pieces(sb), pf = pieces(big);
      let hit = null;
      for (const d of [0.05, 0.5, 2]) {
        for (let i = 0; i + 1 < o.length && !hit; i++) {
          const u = dirOf(o[i], o[i + 1]), q = [(o[i][0] + o[i + 1][0]) / 2 - u[1] * sgn * d, (o[i][1] + o[i + 1][1]) / 2 + u[0] * sgn * d];
          if (pm.some(pc => pointInPoly(q, pc))) hit = q;
        }
        if (hit) break;
      }
      if (!hit) return;
      mat.push(...pm.filter(pc => pointInPoly(hit, pc)).map(toC));
      free.push(...pf.filter(pc => pointInPoly(hit, pc)).map(toC));
      walls.push(...band(ext, R));
    });
    if (!mat.length) throw new Error('Offene Tasche: auf der freien Seite der Kontur liegt kein Rohteil');
    const closed = region;
    region = clip(mat, closed, 'ctUnion');
    allowed = clip(clip(free, null, 'ctUnion'), walls, 'ctDifference');
    // what of the part stands higher than the floor on the free side (camKeep: its outlines) is not touched
    const keepC = unionEvenOdd((g.sk.camKeep || []).filter(q => q.length > 2).map(q => toC(q.map(g.X.tr))));
    if (keepC.length) { region = clip(region, keepC, 'ctDifference'); allowed = clip(allowed, offsetPaths(keepC, R), 'ctDifference'); }
    if (!allowed.length) throw new Error('Offene Tasche: auf der freien Seite der Kontur ist kein Platz für das Werkzeug');
    // closed profiles chosen with it are pockets as usual; islands in the cleared part stay
    if (closed.length) { const inP = offsetPaths(closed, -R); if (inP.length) allowed = clip(allowed, inP, 'ctUnion'); }
  } else if (op.stockContour || top.length) {
    // "Rohteilkontur": the profiles are the part that stays; everything between them and the outline of the stock
    // is cleared, and the cutter may come in from outside the stock
    const sb = stockOutline();
    const part = top.length ? clip(top.map(i => toC(i.poly)), null, 'ctUnion') : region;
    // (what lies in such an outline belongs to the part: openings of the chosen face, pockets of another depth)
    const pockets = top.length ? unionEvenOdd(g.items.filter(i => !top.includes(i) && !top.some(o => pointInPoly(i.poly[0], o.poly))).map(i => toC(i.poly))) : [];
    region = clip(sb, part, 'ctDifference');
    if (!region.length && !pockets.length) throw new Error('Rohteilkontur: zwischen den Profilen und dem Umriss des Rohteils liegt kein Material');
    allowed = clip(offsetPaths(sb, t.dia / 2 + 1), offsetPaths(part, t.dia / 2 + (+op.stockToLeave || 0)), 'ctDifference');
    if (pockets.length) { region = clip(region, pockets, 'ctUnion'); const inP = offsetPaths(pockets, -(t.dia / 2 + (+op.stockToLeave || 0))); if (inP.length) allowed = clip(allowed, inP, 'ctUnion'); }
  } else {
    const R = t.dia / 2 + (+op.stockToLeave || 0);
    allowed = offsetPaths(region, -R);
    // a chosen face with open edges (no wall beside them): the cutter runs out over these edges and comes in from
    // there; the walls, and whatever of the part stands higher than the face, keep their distance
    const z = faceOpenZone(g, t, R, allowed, stockOutline());
    if (z) { allowed = z.wide; region = clip(region, z.more, 'ctUnion'); }
  }
  // "Glättungsfilter": small steps of the outline within the tolerance are straightened
  if (op.smoothing && +op.smoothTol > 0) allowed = CL().Clipper.CleanPolygons(allowed, +op.smoothTol * S).filter(l => l.length > 2);
  if (!allowed.length) throw new Error('Werkzeug zu groß für den Bereich');
  const lv = levels(h.top, h.bottom, +op.stepdown || t.stepdown);
  if (!lv.length) throw new Error('Unterkante liegt über der Oberkante');
  const ae = t.dia * (+op.stepover || 0.1);
  let material = region;
  if (+op.restDia > t.dia) {
    // rest machining: only what a tool of the previous diameter could not reach
    const R1 = +op.restDia / 2 + (+op.stockToLeave || 0);
    const opened = offsetPaths(offsetPaths(region, -R1), R1);
    material = opened.length ? clip(region, opened, 'ctDifference') : region;
    if (!material.length) throw new Error('Kein Restmaterial – der vorige Fräser erreicht schon alles');
  }
  let zPrev = h.top, n = 0;
  for (const z of lv) {
    // stock with a height field (previous setup, solid blank): only the material that is still there
    const sm = stockMatAt(stock, z, zPrev);
    const mat = sm ? (sm.length ? clip(material, sm, 'ctIntersection') : []) : material;
    if (!mat.length) continue;
    adaptiveLevel(P, { allowed, material: mat, z, zFrom: zPrev + rampClearOf(op), tool: t, ae, rampDeg: +op.ramp || 2, climb: op.direction !== 'conventional', finishPass: !(+op.restDia > t.dia), leadR: +op.adLeadR || 0, leadV: +op.adLeadV || 0, lift: +op.liftHeight || 0, both: !!op.bothWays, minCutRadius: +op.minCutRadius || 0, helixDia: +op.helixDia || 0, slotWidth: op.slotClear ? (+op.slotWidth > 0 ? +op.slotWidth : t.dia * 1.5) : 0, maxStay: +op.maxStayDown || 0, stayClear: +op.minStayClear || 0, stayLevel: op.stayLevel == null || op.stayLevel === '' ? 100 : +op.stayLevel, linkFeed: +op.linkFeedrate || 0, taperDeg: +op.rampTaper || 0, minRampDia: +op.minRampDia || 0, rampMaxStep: +op.rampMaxStep || 0, helixClear: +op.helixClear || 0, predrill: (op.predrillPts || []).length ? op.predrillPts : null });
    zPrev = z; n++;
  }
  if (!n) throw new Error('Kein Material im Bereich – das Rohteil ist hier schon abgetragen');
}

// the holes of an operation in machining order ("Reihenfolge", "Reihenfolge umkehren")
function holesOf(op, project) {
  const ord = orderHoles(circlesOf(op, project), c => c.p, op.holeOrder || 'shortest');
  if (op.holeReverse) ord.items.reverse();
  return ord;
}
function circlesOf(op, project) {
  const g = opGeometry(op, project);
  const c = g.items.filter(i => i.e.type === 'circle').map(i => ({ p: g.X.tr([i.e.cx, i.e.cy]), r: i.e.r }));
  if (!c.length) throw new Error('Keine Kreise in der Auswahl');
  // "Gleichen Durchmesser wählen": every other circle of the sketch with the diameter of a selected one comes along
  if (op.sameDia && op.geomSource !== 'model') {
    const sk = project.features.find(f => f.id === op.sketch && f.type === 'sketch'), has = new Set(g.items.map(i => i.e.id));
    for (const e of sk?.entities || []) if (e.type === 'circle' && !e.construction && !has.has(e.id) && c.some(q => Math.abs(q.r - e.r) < 0.005)) c.push({ p: g.X.tr([e.cx, e.cy]), r: e.r });
  }
  return c;
}

export const DRILL_CYCLES = {
  drill: 'Bohren', dwell: 'Bohren mit Verweilzeit', peck: 'Tieflochbohren (Rückzug)', chip: 'Spanbruch',
  tap: 'Gewindebohren', ream: 'Reiben', bore: 'Ausdrehen',
  tapbreak: 'Gewindebohren mit Spanbruch', backbore: 'Rückwärtssenken',
  gun: 'Tieflochbohren mit Einlippenbohrer',
  boredwell: 'Ausdrehen mit Verweilen (Vorschub zurück)', finebore: 'Feinbohren mit Abheben', breakthrough: 'Durchbruch (langsamer Austritt)',
};

// Drilling cycles. The moves written here are the expanded form (simulation and
// controls without canned cycles); r.cycle carries the data for cycle output.
function genDrill(op, t, P, h, project) {
  const ord = holesOf(op, project);
  const holes = ord.items;
  // without an explicit cycle the tool decides: a tap taps, a reamer reams (never a drilling cycle with them)
  const type = op.cycle || (t.type === 'tap' ? 'tap' : t.type === 'ream' ? 'ream' : +op.peck > 0 ? 'peck' : 'drill');
  const isTap = type === 'tap' || type === 'tapbreak';
  if (t.type === 'tap' && !isTap) throw new Error('Mit einem Gewindebohrer nur Zyklus „Gewindebohren“ – ein Bohrzyklus würde ihn abbrechen');
  const peck = +op.peck || 0;
  const dwell = +op.dwell || 0;
  const pitch = isTap ? +op.pitch || +t.pitch || 1 : 0;
  // tapping feed is tied to the spindle: F = n * pitch
  const feed = isTap ? t.rpm * pitch : t.plunge;
  const shiftB = +op.boreShift > 0 ? +op.boreShift : 0.2, backDepth = +op.backDepth > 0 ? +op.backDepth : 2;
  if (isTap && t.type !== 'tap') throw new Error('Für Gewindebohren einen Gewindebohrer wählen');
  const breakDist = +op.breakDist > 0 ? +op.breakDist : 1, breakPct = Math.min(1, Math.max(0.05, (+op.breakFeedPct || 50) / 100));
  for (const { p: [x, y] } of holes) {
    P.moveAbove(x, y);
    if ((type === 'peck' || type === 'chip') && peck > 0) {
      let z = h.top;
      while (z > h.bottom + 1e-6) {
        const nz = Math.max(h.bottom, z - peck);
        if (z < h.top) P.rapid(x, y, type === 'peck' ? z + 0.5 : z + 0.2);
        P.feed(x, y, nz, feed);
        // deep-hole: full retract to clear chips; chip break: short pull-back only
        if (type === 'peck' || nz <= h.bottom + 1e-6) P.rapid(x, y, type === 'peck' ? P.clear : nz);
        else P.rapid(x, y, nz + 0.2);
        z = nz;
      }
      P.rapid(x, y, P.clear);
    } else if (type === 'tapbreak' && peck > 0) {
      // in steps: after each one the tap turns back a little and breaks the chip
      for (let z = h.top; z > h.bottom + 1e-6; ) {
        const nz = Math.max(h.bottom, z - peck);
        P.feed(x, y, nz, feed);
        if (nz > h.bottom + 1e-6) P.feed(x, y, Math.min(h.top, nz + Math.min(peck, pitch)), feed);
        z = nz;
      }
      P.feed(x, y, P.clear, feed);
    } else if (type === 'gun') {
      // single-lip drill: slowly into the pilot hole that guides it, then the full feed to depth, out under feed
      const zP = Math.max(h.bottom, h.top - (+op.gunPilot > 0 ? +op.gunPilot : 1.5 * t.dia)), fP = Math.max(1, feed * Math.min(1, Math.max(0.05, (+op.gunFeedPct || 30) / 100)));
      P.feed(x, y, zP, fP);
      if (zP > h.bottom + 1e-6) P.feed(x, y, h.bottom, feed);
      if (dwell > 0) P.dwell(dwell);
      P.feed(x, y, zP, feed);
      P.feed(x, y, P.clear, fP);
    } else if (type === 'backbore') {
      // back counterbore: through the hole with the cutting edge turned away (spindle stopped and oriented),
      // back to the middle below the part, cut upwards, down, away from the wall again and out
      P.rapid(x + shiftB, y, P.clear);
      P.rapid(x + shiftB, y, h.bottom);
      P.feed(x, y, h.bottom, feed);
      P.feed(x, y, Math.min(h.top, h.bottom + backDepth), feed);
      if (dwell > 0) P.dwell(dwell);
      P.feed(x, y, h.bottom, feed);
      P.feed(x + shiftB, y, h.bottom, feed);
      P.rapid(x + shiftB, y, P.clear);
    } else {
      if (type === 'breakthrough') {
        // the last stretch, where the drill breaks through, at a reduced feed
        const zB = Math.min(h.top, h.bottom + breakDist);
        if (zB < h.top - 1e-6) P.feed(x, y, zB, feed);
        P.feed(x, y, h.bottom, Math.max(1, feed * breakPct));
      } else P.feed(x, y, h.bottom, feed);
      if (dwell > 0 && ['dwell', 'ream', 'bore', 'boredwell', 'finebore'].includes(type)) P.dwell(dwell);
      if (isTap || type === 'ream' || type === 'boredwell') P.feed(x, y, P.clear, feed); // out under feed (reverse spindle for tapping)
      else P.rapid(x, y, P.clear);
    }
  }
  return {
    cycle: {
      type, pts: holes.map(c => c.p), top: cycleTop(h), bottom: h.bottom, clear: P.clear,
      peck: peck > 0 ? peck : h.top - h.bottom, dwell, pitch, feed, rpm: t.rpm, left: op.hand === 'left',
      shift: shiftB, back: Math.min(h.top, h.bottom + backDepth),
    },
    holeOrder: { n: holes.length, len: ord.len, before: ord.before, nearest: ord.nearest },
  };
}

// Follow sketch curves (open or closed) at a fixed depth below the sketch plane.
function genTrace(op, t, P, h, project) {
  const sk = project.features.find(f => f.id === op.sketch && f.type === 'sketch');
  if (!sk) throw new Error('Keine Skizze als Geometrie gewählt');
  const X = sketchXY(sk);
  const curves = sk.entities
    .filter(e => !Array.isArray(op.entities) || op.entities.includes(e.id))
    .map(e => (op._sn != null && e.type === 'text' ? { ...e, text: serialText(e.text, op._sn) } : e))
    .flatMap(e => entityOutlines(e))
    .filter(o => o.pts.length >= 2)
    .map(o => ({ pts: o.pts.map(X.tr), closed: o.closed }));
  if (!curves.length) throw new Error('Keine Kurven ausgewählt');
  const depth = Math.max(0.001, (+op.depth || 0.5) - (+op.axialStock || 0));
  // "Axialer Versatz": the whole path higher (+) or lower (−) than the curve lies
  const zTop = X.z + (+op.traceAxial || 0);
  let lv = levels(zTop, zTop - depth, +op.stepdown || depth);
  // "Fase": a chamfer mill beside the curve breaks the edge the curve lies on – one pass, the depth follows from
  // the chamfer width, the tip runs "Fasenspitzenversatz" deeper than the chamfer ends
  let chamOff = null;
  if (op.traceChamfer) {
    if (t.type !== 'chamfer') throw new Error('Für die Fase einen Fasenfräser (V) wählen');
    if (op.traceSide !== 'left' && op.traceSide !== 'right') throw new Error('Fase: Seitliche Kompensation „Links“ oder „Rechts“ wählen');
    const half = ((t.angle || 90) / 2) * (Math.PI / 180), tipR = (t.tip || 0) / 2;
    const w = +op.traceChamferWidth > 0 ? +op.traceChamferWidth : 0.5, extra = +op.traceChamferTip > 0 ? +op.traceChamferTip : 0.2;
    const cd = w / Math.tan(half) + extra;
    if (tipR + cd * Math.tan(half) > t.dia / 2 + 1e-6) throw new Error('Fase zu breit für dieses Werkzeug');
    chamOff = tipR + extra * Math.tan(half);
    lv = [zTop - cd];
  }
  // "Seitliche Kompensation": the cutter beside the curve (left / right seen along it) instead of on it;
  // "Verlängerung": open curves are run longer by this length at both ends
  const side = op.traceSide === 'left' ? 1 : op.traceSide === 'right' ? -1 : 0, ext = +op.traceExt || 0;
  // "Mehrere Durchgänge": beside the curve first further away, each pass nearer by the stepover, the last one on size
  const nT = side && op.traceMulti && chamOff == null ? Math.max(1, Math.min(50, Math.round(+op.tracePasses || 2))) : 1, sT = +op.traceStepover > 0 ? +op.traceStepover : t.dia * 0.4;
  // "Reihenfolge beibehalten": the curves in the order of the sketch instead of the shortest way
  const made = (op.traceKeepOrder ? curves : nearestOrder(curves, x => x.pts[0])).flatMap(c => {
    let pts = c.pts;
    if (!c.closed && ext > 0 && pts.length >= 2) {
      const e = (a, b) => { const L = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + ((a[0] - b[0]) / L) * ext, a[1] + ((a[1] - b[1]) / L) * ext]; };
      pts = [e(pts[0], pts[1]), ...pts, e(pts[pts.length - 1], pts[pts.length - 2])];
    }
    if (!side) return [{ pts, closed: c.closed }];
    return Array.from({ length: nT }, (_, k) => sideCurves(pts, c.closed, side * ((chamOff ?? t.dia / 2) + (+op.stockToLeave || 0) + (nT - 1 - k) * sT))).flat();
  });
  if (!made.length) throw new Error('Keine Kurven ausgewählt');
  for (const c of made) {
    const ring = c.closed && (op.entryPts || []).length ? entryRotate(c.pts, op, P) : c.pts;
    const pts = c.closed ? [...ring, ring[0]] : c.pts;
    lv.forEach((z, i) => {
      // open curves are cut back and forth so the tool never leaves the groove ("Beide Richtungen"); without it
      // every depth runs in the direction of the curve, with a retract in between
      const oneWay = op.traceBoth === false && !c.closed;
      const seq = !c.closed && !oneWay && i % 2 ? pts.slice().reverse() : pts;
      if (oneWay && i > 0) P.retract();
      if (i === 0 || oneWay) P.plungeAt(seq[0][0], seq[0][1], z, t.plunge);
      else P.feed(seq[0][0], seq[0][1], z, t.plunge);
      for (const q of seq.slice(1)) P.feed(q[0], q[1], z, t.feed);
    });
    // "Durchgänge wiederholen": the last depth once more, without infeed (takes off what the cutter pushed away)
    if (op.traceRepeat && lv.length) {
      const oneWay = op.traceBoth === false && !c.closed;
      const z = lv[lv.length - 1], seq = !c.closed && !oneWay && lv.length % 2 ? pts.slice().reverse() : pts;
      if (oneWay) { P.retract(); P.plungeAt(seq[0][0], seq[0][1], z, t.plunge); }
      else P.feed(seq[0][0], seq[0][1], z, t.feed);
      for (const q of seq.slice(1)) P.feed(q[0], q[1], z, t.finishFeed ?? t.feed);
    }
    P.retract();
  }
}

// a curve moved to its left (d > 0) or right (d < 0) by |d|; pieces that would cut into the curve itself are left out
function sideCurves(pts, closed, d) {
  if (closed) {
    const ccw = signedArea(pts) > 0, grow = ccw ? -d : d; // left of a counter-clockwise loop is its inside
    return offsetPaths([toC(ensureCCW(pts.slice()))], grow).map(fromC).filter(l => l.length > 2)
      .map(l => ({ pts: (signedArea(l) > 0) === ccw ? l : l.slice().reverse(), closed: true }));
  }
  const n = pts.length, nor = [];
  for (let i = 0; i < n - 1; i++) { const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) || 1; nor.push([-(pts[i + 1][1] - pts[i][1]) / L, (pts[i + 1][0] - pts[i][0]) / L]); }
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = nor[Math.max(0, i - 1)], b = nor[Math.min(n - 2, i)];
    let m = [a[0] + b[0], a[1] + b[1]];
    const L = Math.hypot(m[0], m[1]);
    if (L < 1e-6) m = a; else { const k = Math.min(4, 2 / (L * L)); m = [m[0] * k, m[1] * k]; } // mitre, limited at sharp corners
    out.push([pts[i][0] + m[0] * d, pts[i][1] + m[1] * d]);
  }
  const dist = q => { let best = Infinity; for (let i = 0; i < n - 1; i++) { const a = pts[i], b = pts[i + 1], vx = b[0] - a[0], vy = b[1] - a[1], u = Math.max(0, Math.min(1, ((q[0] - a[0]) * vx + (q[1] - a[1]) * vy) / (vx * vx + vy * vy || 1))); best = Math.min(best, Math.hypot(q[0] - a[0] - vx * u, q[1] - a[1] - vy * u)); } return best; };
  const keep = out.filter(q => dist(q) >= Math.abs(d) - 1e-3);
  return keep.length >= 2 ? [{ pts: keep, closed: false }] : [];
}
// serial numbers: each run of "#" in a sketch text becomes the number, padded with zeros to the run's length
export function serialText(text, n) {
  return String(text ?? '').replace(/#+/g, m => String(Math.max(0, Math.round(n))).padStart(m.length, '0'));
}
// the numbers of one program run: one per part of the clamping
export function serialNumbers(op, setup) {
  const m = setup?.multi, parts = setup?.kind !== 'turn' && m?.on && Array.isArray(m.list) && m.list.length > 1 ? m.list.length : 1;
  const start = Math.round(+(op.serialStart ?? 1) || 0), step = Math.round(+op.serialStep || 1) || 1;
  return Array.from({ length: parts }, (_, k) => start + k * step);
}

// Helical thread milling (single-profile cutter), climbing from the bottom.
function genThread(op, t, P, h, project) {
  const holes = holesOf(op, project).items;
  const pitch = +op.pitch || 1.5;
  const external = op.side === 'outside';
  const rightHand = op.hand !== 'left';
  // radial passes ("Zustellungen"): the thread depth is taken in steps that remove about the same amount each
  // (depth grows with the square root), plus an optional pass without infeed against spring-back
  const passes = Math.max(1, Math.min(12, Math.round(+op.threadPasses || 1)));
  const depthT = (external ? 0.6134 : 0.5413) * pitch;
  const steps = Array.from({ length: passes }, (_, k) => depthT * (1 - Math.sqrt((k + 1) / passes)));
  if (op.threadSpring) steps.push(0);
  // "Anzahl der Gänge": a multi-start thread climbs by pitch × starts per turn and is milled once per start
  const starts = Math.max(1, Math.min(8, Math.round(+op.threadStarts || 1))), leadT = pitch * starts, stlT = +op.stockToLeave || 0;
  for (const { p: [cx, cy], r } of holes) {
    const D = +op.majorDia || 2 * r;
    // final path of the cutter axis: inside a hole the teeth reach the nominal diameter, on a pin they cut
    // down to the root (core) diameter
    // ("Flankendurchmesser-Versatz": the thread a little larger (+) or smaller (−) on the diameter, to set the fit)
    const Rf = (external ? D / 2 - depthT + t.dia / 2 + stlT : D / 2 - t.dia / 2 - stlT) + (+op.pitchDiaOffset || 0) / 2;
    if (Rf <= 0.05) throw new Error(`Gewinde Ø${D} ist zu klein für Werkzeug Ø${t.dia}`);
    const N = 72;
    // right-hand internal thread, climb milling: counter-clockwise while rising
    // "Richtung": conventional milling runs the other way round – from the top down
    const conv = op.threadDir === 'conventional';
    const dir = (rightHand ? 1 : -1) * (external ? -1 : 1) * (conv ? -1 : 1);
    const zTop = cycleTop(h), zS = conv ? zTop + pitch * 0.25 : h.bottom;
    // (a pin: start beside it with 1 mm of air to the nominal diameter – the room a contour around the pin leaves)
    // ("Startwinkel": where on the circle the cutter enters the thread)
    const aBase = ((+op.startAngle || 0) * Math.PI) / 180, outR = external ? Rf + depthT + Math.max(1, 0.2 * t.dia) : 0;
    // "Kompensationstyp": at the control the helix is programmed on the thread itself (the control adds the
    // cutter radius), with wear the path stays and the control only adds the wear value
    const ctT = op.compType || 'computer', compT = ['control', 'wear', 'inverseWear'].includes(ctT) ? (((dir > 0) !== external) !== (ctT === 'inverseWear') ? 'L' : 'R') : null;
    const offT = ctT === 'control' ? (external ? -t.dia / 2 : t.dia / 2) : 0;
    for (let st = 0; st < starts; st++) steps.forEach((back, k0) => {
      const a0 = aBase + (2 * Math.PI * st) / starts, k = st * steps.length + k0, pitch = leadT;
      const outX = cx + outR * Math.cos(a0), outY = cy + outR * Math.sin(a0);
      // (external: the cutter stands further out while less deep; internal: further in)
      const R = Math.max(0.05, (external ? Rf + back : Rf - back) + offT);
      if (k === 0) { P.moveAbove(outX, outY); P.feed(outX, outY, zS, t.plunge); }
      else P.rapid(outX, outY, zS); // through the space the first pass has left
      // "Ein-/Ausfahrt": into and out of the thread on a half circle from the middle, so the cutter meets the wall along it
      const arcs = !external && !!leadOpts(op) && ctT !== 'control';
      P.comp = compT;
      if (arcs) for (let q = 1; q <= 18; q++) { const b = a0 + Math.PI + (dir * Math.PI * q) / 18; P.feed(cx + (R / 2) * (Math.cos(a0) + Math.cos(b)), cy + (R / 2) * (Math.sin(a0) + Math.sin(b)), zS, t.leadInFeed ?? t.feed / 2); }
      else P.feed(cx + R * Math.cos(a0), cy + R * Math.sin(a0), zS, t.feed / 2);
      let a = a0, z = zS;
      while (conv ? z > h.bottom + 1e-6 : z < zTop - 1e-6) {
        for (let q = 1; q <= N && (conv ? z > h.bottom + 1e-6 : z < zTop + pitch); q++) {
          a += (dir * 2 * Math.PI) / N;
          z = conv ? Math.max(h.bottom, z - pitch / N) : Math.min(zTop + pitch * 0.25, z + pitch / N);
          P.feed(cx + R * Math.cos(a), cy + R * Math.sin(a), z, t.feed);
        }
      }
      if (arcs) for (let q = 1; q <= 18; q++) { const b = a + (dir * Math.PI * q) / 18; P.feed(cx + (R / 2) * (Math.cos(a) + Math.cos(b)), cy + (R / 2) * (Math.sin(a) + Math.sin(b)), z, t.leadOutFeed ?? t.feed); }
      P.comp = null;
      P.feed(outX, outY, z, t.feed);
    });
    P.retract();
  }
  if (!op.ctrlCycle) return { threadPasses: steps.length };
  const why = (op.compType || 'computer') !== 'computer' ? 'Mit Kompensation an der Steuerung oder Verschleiß gibt es das Gewinde nur als Bahn' : external ? 'Außengewinde gibt es nur als Bahn' : starts > 1 ? 'Mehrgängige Gewinde gibt es nur als Bahn' : steps.length > 1 ? 'Mehrere Zustellungen und Leerdurchgang gibt es nur als Bahn' : null;
  if (why) return { threadPasses: steps.length, millCycle: null, millCycleWhy: why };
  return {
    threadPasses: steps.length,
    millCycle: {
      kind: 'thread', holes: holes.map(({ p, r }) => ({ x: p[0], y: p[1], dia: +op.majorDia || 2 * r })), top: cycleTop(h), bottom: h.bottom,
      pitch, right: rightHand, climb: op.threadDir !== 'conventional', feed: t.feed, plunge: t.plunge, clear: P.clear,
    },
  };
}

function genBore(op, t, P, h, project) {
  const holes = holesOf(op, project).items;
  const pitch0 = +op.stepdown || t.stepdown;
  // "Rampenwinkel verwenden": the helix goes down at this angle – its pitch follows from the circle it runs on
  const rampB = op.boreRamp ? Math.max(0.1, Math.min(45, +op.boreAngle > 0 ? +op.boreAngle : 2)) : 0;
  const conv = op.direction === 'conventional';
  for (const { p: [cx, cy], r } of holes) {
    const R = r - t.dia / 2 - (+op.stockToLeave || 0);
    if (R <= 0.05) throw new Error(`Bohrung Ø${+(2 * r).toFixed(2)} ist zu klein für Werkzeug Ø${t.dia}`);
    const N = 72;
    const pt = (a, z) => [cx + R * Math.cos(a), cy + R * Math.sin(a), z];
    const dir = conv ? -1 : 1; // CCW inside a hole = climb
    // "Mehrere Durchgänge": the hole is opened in several helixes, each wider by the stepover; "wiederholen" runs
    // the last one once more
    const nP = op.boreMulti ? Math.max(1, Math.min(20, Math.round(+op.borePasses || 2))) : 1, sP = +op.boreStepover > 0 ? +op.boreStepover : t.dia * 0.1;
    const radii = Array.from({ length: nP }, (_, k) => R - (nP - 1 - k) * sP).filter(q => q > 0.05);
    if (op.boreMulti && op.repeatFinish) radii.push(R);
    // "Kompensationstyp": the last helix with the radius compensation of the control (programmed on the wall) or
    // with the wear value only
    const ctB = op.compType || 'computer', compB = ['control', 'wear', 'inverseWear'].includes(ctB) ? ((dir > 0) !== (ctB === 'inverseWear') ? 'L' : 'R') : null;
    radii.forEach((Rk, i) => {
      const lastB = i === radii.length - 1, Rp = lastB && ctB === 'control' ? Rk + t.dia / 2 : Rk;
      const ptk = (a, z) => [cx + Rp * Math.cos(a), cy + Rp * Math.sin(a), z];
      const pitch = rampB ? Math.max(0.01, 2 * Math.PI * Rp * Math.tan((rampB * Math.PI) / 180)) : pitch0;
      let z = h.top + 0.5;
      if (i === 0) P.moveAbove(cx + Rk, cy);
      else { P.rapid(cx, cy, z); P.rapid(cx + Rk, cy, z); } // inside what the pass before has cut
      P.rapid(cx + Rk, cy, z);
      let a = 0;
      if (lastB) P.comp = compB;
      while (z > h.bottom + 1e-6) {
        for (let k = 1; k <= N; k++) {
          a += (dir * 2 * Math.PI) / N;
          z = Math.max(h.bottom, z - pitch / N);
          const [x, y] = ptk(a, z);
          P.feed(x, y, z, t.feed);
        }
      }
      for (let k = 1; k <= N; k++) { a += (dir * 2 * Math.PI) / N; const [x, y] = ptk(a, h.bottom); P.feed(x, y, h.bottom, t.feed); }
      const leadB = leadOpts(op);
      if (leadB && lastB) arcOff(P, cx, cy, Rp, a, dir, Math.min((leadB.out?.R ?? leadB.R) || t.dia * 0.25, Rk * 0.9), h.bottom, t.leadOutFeed ?? t.feed);
      P.comp = null;
      P.feed(cx, cy, h.bottom, t.feed);
    });
    P.rapid(cx, cy, P.clear);
  }
  if (!op.ctrlCycle) return {};
  if ((op.compType || 'computer') !== 'computer') return { millCycle: null, millCycleWhy: 'Mit Kompensation an der Steuerung oder Verschleiß gibt es das Bohrfräsen nur als Bahn' };
  const stl = +op.stockToLeave || 0;
  return {
    millCycle: {
      kind: 'bore', holes: holes.map(({ p, r }) => ({ x: p[0], y: p[1], dia: 2 * r - 2 * stl })), top: cycleTop(h), bottom: h.bottom,
      pitch: rampB ? Math.max(0.01, 2 * Math.PI * Math.max(0.05, Math.min(...holes.map(q => q.r)) - t.dia / 2 - stl) * Math.tan((rampB * Math.PI) / 180)) : pitch0, climb: !conv, feed: t.feed, plunge: t.plunge, clear: P.clear,
    },
  };
}

// ---------- 3D strategies ----------
function heightGrid(ctx, stock, tool, stl, floor) {
  const hm = ctx.heightmap();
  const T = new Float32Array(hm.nx * hm.ny);
  const tl = { ...tool };
  for (let j = 0; j < hm.ny; j++) for (let i = 0; i < hm.nx; i++) T[j * hm.nx + i] = dropCutter(hm, hm.minX + i * hm.res, hm.minY + j * hm.res, growStl(tl, stl), -Infinity) + stl;
  const out = T.map(v => Math.max(v, floor));
  // exact value anywhere (blockedAt uses it to place level contours between the grid points)
  out.exact = (x, y) => Math.max(dropCutter(hm, x, y, growStl(tl, stl), -Infinity) + stl, floor);
  out.reach = tl.dia / 2 + Math.max(0, stl); // beyond this distance from the grid the tool is always free
  return { hm, T: out };
}

// Where the tool centre cannot go down to z (part + stock to leave), as Clipper paths.
// Union of the grid cells matching pred(k), as Clipper paths.
function rasterPolys(hm, pred) {
  const half = hm.res / 2;
  const rects = [];
  for (let j = 0; j < hm.ny; j++) {
    let i = 0;
    while (i < hm.nx) {
      if (pred(j * hm.nx + i)) {
        const i0 = i;
        while (i < hm.nx && pred(j * hm.nx + i)) i++;
        const x0 = hm.minX + i0 * hm.res - half, x1 = hm.minX + (i - 1) * hm.res + half;
        const y = hm.minY + j * hm.res;
        rects.push(toC([[x0, y - half], [x1, y - half], [x1, y + half], [x0, y + half]]));
      } else i++;
    }
  }
  return rects.length ? clip(rects, null, 'ctUnion') : [];
}

// Where the tool centre cannot go down to z, as Clipper paths. With T.exact (from heightGrid) the outline is
// traced between the grid points (marching squares) and every crossing is bisected on the exact tool height,
// keeping the found point on the free side: the outline is then exact to res/64 and never too small. Without it,
// the union of the blocked grid cells (staircase, up to half a cell off). The result carries .exact.
function blockedAt(hm, T, z) {
  if (!T.exact) return rasterPolys(hm, k => T[k] > z + 1e-6);
  const { nx, ny, res, minX, minY } = hm;
  // the tool reaches the part from up to `reach` outside the grid: pad by that (evaluated exactly) plus a ring of
  // free points that closes every loop. Padded index (i + K, j + K).
  const K = Math.ceil((T.reach || 0) / res) + 1, W = nx + 2 * K;
  const B = new Uint8Array(W * (ny + 2 * K));
  let any = false;
  for (let j = 1 - K; j < ny + K - 1; j++) for (let i = 1 - K; i < nx + K - 1; i++) {
    const inGrid = i >= 0 && j >= 0 && i < nx && j < ny;
    const v = inGrid ? T[j * nx + i] : T.exact(minX + i * res, minY + j * res);
    if (v > z + 1e-6) { B[(j + K) * W + i + K] = 1; any = true; }
  }
  if (!any) return [];
  const bl = (i, j) => B[(j + K) * W + i + K] === 1; // i in −K..nx+K−1
  const X = i => minX + i * res, Y = j => minY + j * res;
  const cache = new Map();
  // crossing on the grid edge from blocked point (ib, jb) to free point (if_, jf)
  const cross = (ib, jb, if_, jf) => {
    const key = (Math.min(jb, jf) + K) * W * 2 + (Math.min(ib, if_) + K) * 2 + (jb === jf ? 0 : 1);
    let p = cache.get(key);
    if (!p) {
      const xb = X(ib), yb = Y(jb), xf = X(if_), yf = Y(jf);
      let a = 0, b = 1; // a: blocked side, b: free side
      for (let it = 0; it < 6; it++) { const m = (a + b) / 2; if (T.exact(xb + (xf - xb) * m, yb + (yf - yb) * m) > z + 1e-6) a = m; else b = m; }
      p = { key, x: xb + (xf - xb) * b, y: yb + (yf - yb) * b };
      cache.set(key, p);
    }
    return p;
  };
  // directed segments with the blocked side on the left: in each cell, walk its edges counter-clockwise and join
  // every blocked→free crossing to the next free→blocked crossing
  const next = new Map();
  const C = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let j = -K; j < ny + K - 1; j++) for (let i = -K; i < nx + K - 1; i++) {
    const v = C.map(([di, dj]) => bl(i + di, j + dj));
    if (v[0] === v[1] && v[1] === v[2] && v[2] === v[3]) continue;
    const outs = [], ins = [];
    for (let e = 0; e < 4; e++) {
      const a = C[e], b = C[(e + 1) % 4];
      if (v[e] && !v[(e + 1) % 4]) outs.push([e, cross(i + a[0], j + a[1], i + b[0], j + b[1])]);
      else if (!v[e] && v[(e + 1) % 4]) ins.push([e, cross(i + b[0], j + b[1], i + a[0], j + a[1])]);
    }
    for (const [e, p] of outs) {
      // the next free→blocked crossing after edge e, counter-clockwise
      let best = null, bd = 9;
      for (const [f, q] of ins) { const d = (f - e + 4) % 4; if (d > 0 && d < bd) { bd = d; best = q; } }
      if (best) next.set(p.key, best);
    }
  }
  const loops = [], seen = new Set();
  for (const [k0] of next) {
    if (seen.has(k0)) continue;
    const loop = [];
    let k = k0, guard = 0;
    while (!seen.has(k) && guard++ < 1e7) {
      seen.add(k);
      const q = next.get(k);
      if (!q) break;
      loop.push([q.x, q.y]);
      k = q.key;
    }
    if (loop.length > 2) loops.push(toC(loop));
  }
  // loops around blocked areas run counter-clockwise, holes clockwise: NonZero union keeps exactly the blocked area
  const out = loops.length ? CL().Clipper.SimplifyPolygons(loops, CL().PolyFillType.pftNonZero) : [];
  out.exact = true;
  return out;
}

// Raster outlines: smooth the staircase. Exact outlines: only drop points closer than 0.005 mm.
function smoothBlocked(blocked, hm) {
  if (blocked.exact) return CL().Clipper.CleanPolygons(blocked, 0.005 * S);
  blocked = offsetPaths(offsetPaths(blocked, hm.res * 0.6), -hm.res * 0.6);
  return CL().Clipper.CleanPolygons(blocked, hm.res * 0.3 * S);
}

// ---------- 3D finishing helpers ----------
// common CAD/CAM "Bearbeitungsbegrenzung": none, virtual box around the part, silhouette or a selection,
// with the tool inside / centred on / outside the boundary plus an extra offset. Clipper paths or null.
export const BOUNDARY_MODES = { none: 'Kein(e/s)', box: 'Virtueller Rahmen', silhouette: 'Silhouette', selection: 'Auswahl' };
function boundaryPaths(op, t, stock, hm) {
  const mode = op.boundary === 'stock' || !op.boundary ? 'none' : op.boundary;
  let paths = null;
  if (mode === 'box' && stock.mMinX != null) paths = [toC([[stock.mMinX, stock.mMinY], [stock.mMaxX, stock.mMinY], [stock.mMaxX, stock.mMaxY], [stock.mMinX, stock.mMaxY]])];
  else if (mode === 'silhouette') {
    const sil = rasterPolys(hm, k => hm.h[k] > -Infinity);
    paths = sil.length ? CL().Clipper.CleanPolygons(offsetPaths(offsetPaths(sil, hm.res * 0.6), -hm.res * 0.6), hm.res * 0.3 * S) : null;
  } else if (mode === 'selection' && op.boundarySketch && CUR?.project) {
    try {
      const g = opGeometry({ ...op, sketch: op.boundarySketch, entities: op.boundaryEntities || 'all' }, CUR.project);
      paths = unionEvenOdd(g.regions.flatMap(r => [r.outer, ...r.holes]).map(toC));
    } catch { paths = null; }
  }
  if (!paths || !paths.length) return null;
  const inc = op.toolContain || (mode === 'silhouette' ? 'outside' : 'center');
  const off = (inc === 'inside' ? -t.dia / 2 : inc === 'outside' ? t.dia / 2 : 0) + (+op.boundaryOffset || 0);
  return off ? offsetPaths(paths, off) : paths;
}
const insidePaths = paths => (x, y) => {
  const L = CL(), pt = { X: Math.round(x * S), Y: Math.round(y * S) };
  let c = 0;
  for (const q of paths) if (L.Clipper.PointInPolygon(pt, q) !== 0) c++;
  return c % 2 === 1;
};
// Where the tool centre may go: the stock box, or the machining boundary.
function boundaryFn(op, t, stock, hm) {
  const bp = boundaryPaths(op, t, stock, hm);
  if (bp) return insidePaths(bp);
  if (op.boundary !== 'silhouette') return (x, y) => x >= stock.minX && x <= stock.maxX && y >= stock.minY && y <= stock.maxY;
  const mask = new Uint8Array(hm.nx * hm.ny);
  const rc = Math.ceil((t.dia / 2) / hm.res);
  for (let j = 0; j < hm.ny; j++) for (let i = 0; i < hm.nx; i++) {
    if (hm.h[j * hm.nx + i] === -Infinity) continue;
    for (let dj = -rc; dj <= rc; dj++) for (let di = -rc; di <= rc; di++) {
      if (di * di + dj * dj > rc * rc) continue;
      const ii = i + di, jj = j + dj;
      if (ii >= 0 && jj >= 0 && ii < hm.nx && jj < hm.ny) mask[jj * hm.nx + ii] = 1;
    }
  }
  return (x, y) => {
    const i = Math.round((x - hm.minX) / hm.res), j = Math.round((y - hm.minY) / hm.res);
    return i >= 0 && j >= 0 && i < hm.nx && j < hm.ny && mask[j * hm.nx + i] === 1;
  };
}

// Drops 2D sample points onto the surface and splits them into runs inside the boundary.
// Where the surface rises steeply between two samples (wall edge) the straight move would cut the edge:
// push the midpoints that lie above the line onto out (bisection, a few levels). drop(x, y) = tip height.
// A jump (the tool leaving a wall's reach drops by the wall height at once) can sit anywhere in the interval, so a
// midpoint below the line proves nothing there: steep intervals are always split until the jump is pinned down.
function refineStep(a, b, drop, out, depth = 0) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), dz = Math.abs(b[2] - a[2]);
  if (depth > 6 || dz <= 0.01 || len < 0.005) return;
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, mz = drop(mx, my);
  if (mz <= (a[2] + b[2]) / 2 + 0.002 && !(dz > 0.05 && dz > 3 * len)) return;
  const m = [mx, my, mz];
  refineStep(a, m, drop, out, depth + 1); out.push(m); refineStep(m, b, drop, out, depth + 1);
}

function dropRuns(pts2, hm, t, stl, floor, inside) {
  const runs = [];
  let cur = null;
  const drop = (x, y) => dropCutter(hm, x, y, growStl(t, stl), floor - stl) + stl;
  for (const [x, y] of pts2) {
    if (!inside(x, y)) { if (cur && cur.length > 1) runs.push(cur); cur = null; continue; }
    const p = [x, y, drop(x, y)];
    if (cur) refineStep(cur[cur.length - 1], p, drop, cur);
    (cur ||= []).push(p);
  }
  if (cur && cur.length > 1) runs.push(cur);
  return runs.map(r => simplify3d(r));
}

// Drops points that lie within tol of the straight move replacing them (Douglas-Peucker: every dropped
// point is checked against the final segment, so slow curves cannot drift into one long chord).
function simplify3d(pts, tol = 0.002) {
  const n = pts.length;
  if (n < 3) return pts;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, c] = stack.pop();
    if (c - a < 2) continue;
    const A = pts[a], C = pts[c];
    const ac0 = C[0] - A[0], ac1 = C[1] - A[1], ac2 = C[2] - A[2];
    const L2 = ac0 * ac0 + ac1 * ac1 + ac2 * ac2;
    let worst = -1, wi = -1;
    for (let k = a + 1; k < c; k++) {
      const p = pts[k], ap0 = p[0] - A[0], ap1 = p[1] - A[1], ap2 = p[2] - A[2];
      const u = L2 > 1e-18 ? Math.max(0, Math.min(1, (ap0 * ac0 + ap1 * ac1 + ap2 * ac2) / L2)) : 0;
      const d = Math.hypot(ap0 - u * ac0, ap1 - u * ac1, ap2 - u * ac2);
      if (d > worst) { worst = d; wi = k; }
    }
    if (worst > tol) { keep[wi] = 1; stack.push([a, wi], [wi, c]); }
  }
  return pts.filter((_, i) => keep[i]);
}

// "Rundungen": the profile of a pass (points [s, z], s along the pass) with its inside corners rounded by the
// radius R – the pass rolled over by a circle from above. Never below the pass itself.
export function filletProfile(pts, R) {
  const n = pts.length;
  if (!(R > 0) || n < 3) return pts;
  const up = new Float64Array(n), RR = R * R;
  for (let i = 0; i < n; i++) {
    let m = pts[i][1] + R;
    for (let j = i - 1; j >= 0; j--) { const d = Math.abs(pts[j][0] - pts[i][0]); if (d >= R) break; m = Math.max(m, pts[j][1] + Math.sqrt(RR - d * d)); }
    for (let j = i + 1; j < n; j++) { const d = Math.abs(pts[j][0] - pts[i][0]); if (d >= R) break; m = Math.max(m, pts[j][1] + Math.sqrt(RR - d * d)); }
    up[i] = m;
  }
  return pts.map((p, i) => {
    let m = up[i] - R;
    for (let j = i - 1; j >= 0; j--) { const d = Math.abs(pts[j][0] - p[0]); if (d >= R) break; m = Math.min(m, up[j] - Math.sqrt(RR - d * d)); }
    for (let j = i + 1; j < n; j++) { const d = Math.abs(pts[j][0] - p[0]); if (d >= R) break; m = Math.min(m, up[j] - Math.sqrt(RR - d * d)); }
    return [p[0], Math.max(p[1], m)];
  });
}
// "Aufwärts-/Abwärtsfräsen": a pass cut into pieces that only climb or only fall; the pieces that run the wrong
// way are turned round, so the cutter only ever cuts uphill (up = true) or downhill. Level stretches stay with the
// piece they follow.
// the pieces of a run that climb or fall more steeply than the angle (tan), for "Steile Bereiche bearbeiten"
export function steepRuns(run, tanA) {
  const out = [];
  let cur = null;
  for (let i = 1; i < run.length; i++) {
    const a = run[i - 1], b = run[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (Math.abs(b[2] - a[2]) >= tanA * d && Math.abs(b[2] - a[2]) > 1e-6) { if (!cur) out.push((cur = [a])); cur.push(b); } else cur = null;
  }
  return out.filter(r => Math.hypot(r[r.length - 1][0] - r[0][0], r[r.length - 1][1] - r[0][1], r[r.length - 1][2] - r[0][2]) > 0.3);
}
export function monoRuns(run, up) {
  const out = [];
  let cur = [run[0]], sg = 0;
  for (let i = 1; i < run.length; i++) {
    const dz = run[i][2] - run[i - 1][2], s = dz > 1e-4 ? 1 : dz < -1e-4 ? -1 : 0;
    if (s && sg && s !== sg) { out.push({ pts: cur, sg }); cur = [run[i - 1]]; sg = 0; }
    if (s) sg = s;
    cur.push(run[i]);
  }
  out.push({ pts: cur, sg });
  return out.filter(q => q.pts.length > 1).map(q => (q.sg && (q.sg > 0) !== up ? q.pts.slice().reverse() : q.pts));
}
// 3D finishing strategies whose passes can be rounded ("Rundungen") and cut only uphill or downhill
export const RUN_OPS = ['scallop3d', 'spiral3d', 'radial3d', 'morphspiral3d', 'project3d', 'pencil3d', 'guidemorph3d', 'blend3d', 'flow3d', 'morph3d', 'geodesic3d', 'corner3d', 'flat3d'];
let RUN_OPT = null; // { fil: radius, up: 'up' | 'down', rev } of the operation being generated
// "Spitzenhöhe": the stepover at which a ball or corner radius rc leaves ridges of the height hc on a level surface
export const cuspStepover = (rc, hc) => (rc > 0 && hc > 0 && hc < rc ? 2 * Math.sqrt(2 * rc * hc - hc * hc) : 0);
export const cuspRadius = t => (!t ? 0 : toolBase(t) === 'ball' ? (+t.dia || 0) / 2 : +t.cornerR || 0);
export const CUSP_OPS = ['parallel3d', 'scallop3d', 'spiral3d', 'radial3d', 'morphspiral3d', 'blend3d', 'guidemorph3d', 'geodesic3d', 'flow3d', 'morph3d'];
// a run with the inside corners along it rounded by R (see filletProfile; s = the way along the run seen from above)
function filletRun(run, R) {
  const d = [run[0]], sv = [0];
  for (let i = 1; i < run.length; i++) {
    const a = run[i - 1], b = run[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.5)), s0 = sv[sv.length - 1];
    for (let k = 1; k <= n; k++) { d.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n]); sv.push(s0 + (L * k) / n); }
  }
  if (sv[sv.length - 1] < 1e-6) return run;
  const pr = filletProfile(d.map((q, i) => [sv[i], q[2]]), R);
  return simplify3d(d.map((q, i) => [q[0], q[1], pr[i][1]]));
}
// Emits 3D runs; short hops between runs stay down at a height that clears the surface.
function emitRuns(P, runs, t, hm, stl, floor, hop) {
  // "Von außen nach innen": the passes in the opposite order, each run the other way round
  // "Kürzeste Bahn": passes shorter than this are left out (small leftovers at the border of an area)
  if (RUN_OPT?.minLen && runs.length) {
    runs = runs.filter(r => r.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1], p[2] - r[i - 1][2]) : 0), 0) >= RUN_OPT.minLen);
    if (!runs.length) throw new Error('Kürzeste Bahn: keine Bahn ist so lang');
  }
  // "Tangentiale Verlängerung": an open pass goes on in its own direction beyond both ends, following the surface
  if (RUN_OPT?.ext) {
    const L = RUN_OPT.ext, st = sampleStep(hm);
    const more = (p, q) => {
      const d = Math.hypot(p[0] - q[0], p[1] - q[1]), xy = [[p[0], p[1]]];
      if (d < 1e-6) return [];
      for (let s = st; s < L + st - 1e-9; s += st) { const u = Math.min(s, L) / d; xy.push([p[0] + (p[0] - q[0]) * u, p[1] + (p[1] - q[1]) * u]); }
      return (dropRuns(xy, hm, t, stl, floor, () => true)[0] || []).slice(1);
    };
    runs = runs.map(r => {
      const n = r.length;
      if (n < 2 || Math.hypot(r[0][0] - r[n - 1][0], r[0][1] - r[n - 1][1]) < 1e-6) return r;
      return simplify3d([...more(r[0], r[1]).reverse(), ...r, ...more(r[n - 1], r[n - 2])]);
    });
  }
  if (RUN_OPT?.rev) runs = runs.slice().reverse().map(r => r.slice().reverse());
  // "Reihenfolge der Bahnen umkehren": the last pass first, each pass in its own direction
  if (RUN_OPT?.revOrder) runs = runs.slice().reverse();
  if (RUN_OPT?.fil) runs = runs.map(r => filletRun(r, RUN_OPT.fil));
  if (RUN_OPT?.up) { runs = runs.flatMap(r => monoRuns(r, RUN_OPT.up === 'up')); hop = 0; }
  // "Eine Richtung": the open passes all run the same way (each like the one before it, which it lies beside), and
  // the cutter lifts off between them; otherwise they alternate, as the strategies lay them out
  if (RUN_OPT?.oneWay && !RUN_OPT.up) {
    let dx = 0, dy = 0;
    runs = runs.map(r => {
      const a = r[0], b = r[r.length - 1];
      let ux = b[0] - a[0], uy = b[1] - a[1];
      if (Math.hypot(ux, uy) < 1e-3) return r;
      const flip = ux * dx + uy * dy < 0;
      if (flip) { ux = -ux; uy = -uy; }
      const l = Math.hypot(ux, uy); dx = ux / l; dy = uy / l;
      return flip ? r.slice().reverse() : r;
    });
    hop = 0;
  }
  for (const run of runs) {
    const [x0, y0, z0] = run[0];
    if (P.p && P.p.z < P.clear - 1e-6 && Math.hypot(P.p.x - x0, P.p.y - y0) <= hop) {
      let zl = Math.max(P.p.z, z0);
      for (let k = 1; k < 8; k++) zl = Math.max(zl, dropCutter(hm, P.p.x + ((x0 - P.p.x) * k) / 8, P.p.y + ((y0 - P.p.y) * k) / 8, growStl(t, stl), floor) + stl);
      if (zl > P.p.z + 1e-6) P.feed(P.p.x, P.p.y, zl, t.feed);
      P.feed(x0, y0, zl, t.feed);
      if (z0 < zl - 1e-6) P.feed(x0, y0, z0, t.plunge);
    } else P.plungeAt(x0, y0, z0, t.plunge);
    for (const [x, y, z] of run.slice(1)) P.feed(x, y, z, t.feed);
  }
  P.retract();
}

const sampleStep = hm => Math.min(hm.res, 0.4);

function genSpiral3d(op, t, P, h, stock, ctx) {
  const hm = ctx.heightmap();
  const so = +op.stepoverMm || t.dia * 0.1, stl = +op.stockToLeave || 0, step = sampleStep(hm);
  const cx = op.cx != null && op.cx !== '' ? +op.cx : (stock.minX + stock.maxX) / 2;
  const cy = op.cy != null && op.cy !== '' ? +op.cy : (stock.minY + stock.maxY) / 2;
  const maxR = Math.max(...[[stock.minX, stock.minY], [stock.maxX, stock.minY], [stock.minX, stock.maxY], [stock.maxX, stock.maxY]].map(([x, y]) => Math.hypot(x - cx, y - cy)));
  const pts = [], cw = op.spiralCw ? -1 : 1, rIn = +op.innerR > 0 ? +op.innerR : 0, rOut = +op.outerR > 0 ? Math.min(maxR, +op.outerR) : maxR;
  if (rIn >= rOut) throw new Error('Innere Begrenzung liegt außerhalb der äußeren');
  const circle = (r, th0) => { const n = Math.max(12, Math.ceil((2 * Math.PI * r) / step)); for (let k = 0; k <= n; k++) { const a = th0 + (2 * Math.PI * k) / n; pts.push([cx + r * Math.cos(cw * a), cy + r * Math.sin(cw * a)]); } };
  const inF = boundaryFn(op, t, stock, hm);
  if (op.spiralMode === 'circles') {
    // "Konzentrische Kreise": closed circles the stepover apart instead of one spiral
    const runs = [];
    for (let r = Math.max(rIn, so); r <= rOut + 1e-6; r += so) { pts.length = 0; circle(r, 0); runs.push(...dropRuns(pts.slice(), hm, t, stl, h.bottom, inF)); }
    if (!runs.length) throw new Error('Keine Bahnen im Bereich');
    emitRuns(P, runs, t, hm, stl, h.bottom, so * 2);
    return;
  }
  // "Spirale mit Kreisen": a full circle on the inner and on the outer limit, so both edges are cut all round
  const ends = op.spiralMode === 'spiralCircles';
  let thEnd = 0, first = true;
  for (let th = 0, r = 0; r <= rOut; ) {
    if (r >= rIn) { if (first && ends && rIn > 0) circle(rIn, th - 2 * Math.PI); first = false; pts.push([cx + r * Math.cos(cw * th), cy + r * Math.sin(cw * th)]); thEnd = th; }
    th += step / Math.max(r, step);
    r = (so * th) / (2 * Math.PI);
  }
  if (ends) circle(rOut, thEnd);
  emitRuns(P, dropRuns(pts, hm, t, stl, h.bottom, inF), t, hm, stl, h.bottom, so * 2);
}

function genRadial3d(op, t, P, h, stock, ctx) {
  const hm = ctx.heightmap();
  const so = +op.stepoverMm || t.dia * 0.1, stl = +op.stockToLeave || 0, step = sampleStep(hm);
  const cx = op.cx != null && op.cx !== '' ? +op.cx : (stock.minX + stock.maxX) / 2;
  const cy = op.cy != null && op.cy !== '' ? +op.cy : (stock.minY + stock.maxY) / 2;
  const maxR = Math.max(...[[stock.minX, stock.minY], [stock.maxX, stock.minY], [stock.minX, stock.maxY], [stock.maxX, stock.maxY]].map(([x, y]) => Math.hypot(x - cx, y - cy)));
  const r0 = +op.innerR || so;
  const rOutR = +op.outerR > 0 ? Math.min(maxR, +op.outerR) : maxR;
  const hasA = v => v != null && v !== '' && Number.isFinite(+v), aLo = hasA(op.angleStart) ? +op.angleStart : 0, aHi = hasA(op.angleEnd) ? +op.angleEnd : 360;
  // "Winkelschritt": the angle between two rays instead of their distance at the outer end
  const n = +op.angleStep > 0 ? Math.max(3, Math.min(7200, Math.round(360 / +op.angleStep))) : Math.max(8, Math.ceil((2 * Math.PI * maxR) / so));
  const inside = boundaryFn(op, t, stock, hm);
  // towards the centre the rays crowd together: ray k only starts where it is needed to keep the gap between
  // neighbouring rays at most the stepover (ray k belongs to every 2^v-th ray, v = trailing zero bits of k;
  // those alone are dense enough inside so / (2^(v+1) · Δ)). Neighbours meeting at the inner end start at the
  // same radius, so the link between them stays short.
  const dA = (2 * Math.PI) / n;
  const val = k => { if (k === 0) return 60; let v = 0; while (!(k & 1)) { k >>= 1; v++; } return v; };
  const rs = Array.from({ length: n }, (_, k) => Math.max(r0, Math.min(maxR, so / (dA * 2 ** (val(k) + 1)))));
  const start = rs.slice();
  for (let k = 1; k < n; k += 2) { const m = Math.min(rs[k], k + 1 < n ? rs[k + 1] : rs[k]); start[k] = m; if (k + 1 < n) start[k + 1] = m; }
  const runs = [];
  for (let k = 0; k < n; k++) {
    const a = (2 * Math.PI * k) / n;
    // "Startwinkel" / "Endwinkel": only the rays of this sector
    if (aHi - aLo < 360 - 1e-9) { const deg = (((k * 360) / n - aLo) % 360 + 360) % 360; if (deg > aHi - aLo + 1e-9) continue; }
    const pts = [];
    for (let r = start[k]; r <= rOutR; r += step) pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    if (k % 2) pts.reverse(); // zig-zag: out, in, out ...
    runs.push(...dropRuns(pts, hm, t, stl, h.bottom, inside));
  }
  emitRuns(P, runs, t, hm, stl, h.bottom, (2 * Math.PI * r0) / n * 4 + so);
}

function genScallop3d(op, t, P, h, stock, ctx) {
  const hm = ctx.heightmap();
  const so = +op.stepoverMm || t.dia * 0.1, stl = +op.stockToLeave || 0, step = sampleStep(hm);
  const bnd = boundaryPaths(op, t, stock, hm);
  let region = bnd || op.boundary === 'silhouette'
    ? offsetPaths(rasterPolys(hm, k => hm.h[k] > -Infinity), t.dia / 2)
    : [toC([[stock.minX, stock.minY], [stock.maxX, stock.minY], [stock.maxX, stock.maxY], [stock.minX, stock.maxY]])];
  if (bnd) region = bnd;
  if (!region.length) throw new Error('Keine Fläche zum Schlichten');
  const runs = [];
  // "Anzahl der Bahnen begrenzen": only so many rings from the outline inwards
  const maxN = op.limitPasses && +op.maxPasses >= 1 ? Math.round(+op.maxPasses) : 2000;
  for (let guard = 0; region.length && guard < maxN; guard++) {
    for (const path of region.map(fromC)) {
      const pts = [];
      for (let i = 0; i <= path.length; i++) {
        const a = path[i % path.length], b = path[(i + 1) % path.length];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.ceil(L / step));
        for (let k = 0; k < n && i < path.length; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
      }
      pts.push(pts[0]);
      runs.push(...dropRuns(pts, hm, t, stl, h.bottom, () => true));
    }
    region = offsetPaths(region, -so);
  }
  emitRuns(P, runs, t, hm, stl, h.bottom, so * 1.5);
}

// Flat areas only: every distinct flat Z level is cleared at exactly that height.
function genHorizontal3d(op, t, P, h, stock, ctx) {
  const stl = +op.stockToLeave || 0;
  const { hm, T } = heightGrid(ctx, stock, t, stl, -Infinity);
  const so = t.dia * (+op.stepover || t.stepover);
  const counts = new Map();
  for (let j = 1; j < hm.ny - 1; j++) for (let i = 1; i < hm.nx - 1; i++) {
    const k = j * hm.nx + i, z = T[k];
    if (!(z > -Infinity) || z < h.bottom - 1e-6 || z > stock.top - 1e-6) continue;
    if ([k - 1, k + 1, k - hm.nx, k + hm.nx].every(q => Math.abs(T[q] - z) < 0.005)) {
      const key = Math.round(z * 100);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  const lv = [...counts].filter(([, c]) => c >= 12).map(([k]) => k / 100).sort((a, b) => b - a);
  if (!lv.length) throw new Error('Keine waagerechten Flächen gefunden');
  if (op.bottomUp) lv.reverse();
  const bndH = boundaryPaths(op, t, stock, hm);
  for (const z of lv) {
    let region = rasterPolys(hm, k => Math.abs(T[k] - z) < 0.011);
    region = CL().Clipper.CleanPolygons(offsetPaths(offsetPaths(region, hm.res * 0.6), -hm.res * 0.6), hm.res * 0.3 * S);
    // the raster outline (and its smoothing) can reach a little into rising surfaces: cut away exactly where
    // the tool cannot go down to this height
    const blk = blockedAt(hm, T, z + 0.005);
    if (blk.length) region = clip(region, blk, 'ctDifference');
    if (bndH) region = clip(region, bndH, 'ctIntersection');
    let cur = region;
    const stages = [], dev = +op.hSmooth > 0 ? +op.hSmooth : 0, conv = op.direction === 'conventional';
    // "Minimaler Schneidradius": no ring turns tighter than this radius in an inner corner – the cutter is never
    // wrapped by the corner; what it leaves there stays for a smaller tool
    const minR = +op.minCutRadius > 0 ? +op.minCutRadius : 0;
    if (minR && cur.length) { const sm = offsetPaths(offsetPaths(cur, -minR), minR); if (sm.length) cur = sm; }
    for (let guard = 0; cur.length && guard < 2000; guard++) {
      stages.push(cur.map(fromC).filter(l => l.length > 2));
      cur = offsetPaths(cur, -so);
      // "Glättungsabweichung": the rings further in get their corners rounded by this radius
      if (dev && cur.length) { const sm = offsetPaths(offsetPaths(cur, -dev), dev); if (sm.length) cur = sm; }
    }
    if (op.hSpiral && stages.length > 1) {
      // "Als Spirale verbinden": once round the outline, then from ring to ring without a step – every point of a
      // ring moves towards the nearest point of the next one, a little further with each step along the ring
      const nearOn = (loop, p) => {
        let best = loop[0], bd = Infinity;
        for (let i = 0; i < loop.length; i++) {
          const a = loop[i], b = loop[(i + 1) % loop.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
          const u = L2 > 1e-12 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0, q = [a[0] + dx * u, a[1] + dy * u], d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
          if (d < bd) { bd = d; best = q; }
        }
        return best;
      };
      // several areas at one height, or an area that splits further in: every ring belongs to the ring of the stage
      // before that encloses it; rings that follow each other one to one form a chain and are joined to a spiral
      const inLoop = (l, p) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > p[1]) !== (l[j][1] > p[1]) && p[0] < ((l[j][0] - l[i][0]) * (p[1] - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) c = !c; return c; };
      const nodes = stages.map(s => s.map(l => ({ l, kids: [], root: true })));
      for (let k = 1; k < nodes.length; k++) for (const nd of nodes[k]) { const par = nodes[k - 1].find(q => inLoop(q.l, nd.l[0])); if (par) { par.kids.push(nd); nd.root = false; } }
      const chains = [];
      const walk = nd => { const ch = [nd.l]; while (nd.kids.length === 1) { nd = nd.kids[0]; ch.push(nd.l); } chains.push(ch); for (const c of nd.kids) walk(c); };
      for (const nd of nodes.flat()) if (nd.root) walk(nd);
      for (const ch of chains) {
        const loops = ch.map(l => (conv ? l.slice().reverse() : l));
        if (P.p) loops[0] = rotateNearest(loops[0], P.p);
        const [sx, sy] = loops[0][0];
        const near = P.p && Math.abs(P.p.z - z) < 1e-6 && Math.hypot(P.p.x - sx, P.p.y - sy) <= so * 1.05;
        if (near) P.feed(sx, sy, z, t.feed); else P.plungeAt(sx, sy, z, t.plunge);
        P.loopPass(loops[0], z, t.feed);
        for (let k = 0; k + 1 < loops.length; k++) {
          const A = densify(rotateNearest(loops[k], P.p), sampleStep(hm), true);
          for (let i = 1; i < A.length; i++) { const u = i / (A.length - 1), b = nearOn(loops[k + 1], A[i]); P.feed(A[i][0] + (b[0] - A[i][0]) * u, A[i][1] + (b[1] - A[i][1]) * u, z, t.feed); }
        }
        if (loops.length > 1) P.loopPass(rotateNearest(loops[loops.length - 1], P.p), z, t.feed);
      }
    } else for (const st of stages) for (let loop of nearestOrder(st, l => l[0])) {
      if (conv) loop = loop.slice().reverse();
      if (P.p) loop = rotateNearest(loop, P.p);
      const [sx, sy] = loop[0];
      const near = P.p && Math.abs(P.p.z - z) < 1e-6 && Math.hypot(P.p.x - sx, P.p.y - sy) <= so * 1.05;
      if (near) P.feed(sx, sy, z, t.feed); else P.plungeAt(sx, sy, z, t.plunge);
      P.loopPass(loop, z, t.feed);
    }
    P.retract();
  }
}

// Steep walls with waterlines, shallow areas with parallel passes (split by slope angle).
function genSteep3d(op, t, P, h, stock, ctx) {
  const stl = +op.stockToLeave || 0, areas = op.areas === 'steep' || op.areas === 'flat' ? op.areas : 'both';
  const { hm, T } = heightGrid(ctx, stock, t, stl, h.bottom);
  const { nx, ny, res } = hm, step = sampleStep(hm);
  const lim = Math.tan((Math.min(89, Math.max(1, +op.slope || 45)) * Math.PI) / 180);
  // slope of the surface the tool runs on. A wall is a jump between two cells: both count as steep (larger of the
  // two one-sided slopes), and both count as flat when they are level on their other side (smaller one) – the
  // waterlines then lie on the wall and the flat passes still reach its foot and its upper edge.
  let SM = new Uint8Array(nx * ny), FM = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, z = T[k];
    const xl = i > 0 ? Math.abs(z - T[k - 1]) : 0, xr = i < nx - 1 ? Math.abs(T[k + 1] - z) : 0;
    const yl = j > 0 ? Math.abs(z - T[k - nx]) : 0, yr = j < ny - 1 ? Math.abs(T[k + nx] - z) : 0;
    if (Math.hypot(Math.max(xl, xr), Math.max(yl, yr)) / res > lim) SM[k] = 1;
    if (Math.hypot(Math.min(xl, xr), Math.min(yl, yr)) / res <= lim) FM[k] = 1;
  }
  // "Überlappung": both areas reach this far into the other one
  const grow = (M, d) => {
    const rc = Math.round(d / res);
    if (rc < 1) return M;
    const out = M.slice();
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (!M[k] || ((i === 0 || M[k - 1]) && (i === nx - 1 || M[k + 1]) && (j === 0 || M[k - nx]) && (j === ny - 1 || M[k + nx]))) continue;
      for (let dj = -rc; dj <= rc; dj++) for (let di = -rc; di <= rc; di++) {
        const ii = i + di, jj = j + dj;
        if (di * di + dj * dj <= rc * rc && ii >= 0 && jj >= 0 && ii < nx && jj < ny) out[jj * nx + ii] = 1;
      }
    }
    return out;
  };
  if (+op.overlap > 0 && areas === 'both') { SM = grow(SM, +op.overlap); FM = grow(FM, +op.overlap); }
  const at = M => (x, y) => { const i = Math.round((x - hm.minX) / res), j = Math.round((y - hm.minY) / res); return i >= 0 && j >= 0 && i < nx && j < ny && M[j * nx + i] === 1; };
  const bp = boundaryPaths(op, t, stock, hm);
  const steepRuns = [], flatRuns = [];
  if (areas !== 'flat') {
    // steep passes: waterlines, only where the surface is steeper than the limit
    // "Spitzenhöhe (steil)": the stepdown that leaves this cusp on a wall
    const sdC = cuspStepover(cuspRadius(t), +op.steepCusp);
    const lv = levels(h.top, h.bottom, sdC > 0 ? sdC : +op.stepdown || 0.5);
    if (op.bottomUp) lv.reverse();
    // "Spirale": a closed waterline comes down from the level above along its way instead of plunging to its height
    const spiral = !!op.steepSpiral && !op.bottomUp;
    const inB = bp ? insidePaths(bp) : () => true, inS = at(SM), ok = (x, y) => inB(x, y) && inS(x, y);
    const minLen = Math.max(2 * res, 0.3), len = q => q.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) : 0), 0);
    for (const [li, z] of lv.entries()) for (const loop of waterLoops(hm, T, z, op.direction !== 'conventional')) {
      const pts = densify(loop, step, true), parts = [];
      if (spiral && pts.length > 3 && pts.every(([x, y]) => ok(x, y))) {
        const ring = pts.concat([pts[0]]), n = ring.length - 1;
        if (li > 0) steepRuns.push(simplify3d(ring.map(([x, y], i) => [x, y, lv[li - 1] + ((z - lv[li - 1]) * i) / n])));
        if (li === 0 || li === lv.length - 1) steepRuns.push(simplify3d(ring.map(([x, y]) => [x, y, z])));
        continue;
      }
      let cur = null;
      for (const [x, y] of pts) { if (ok(x, y)) (cur ||= []).push([x, y, z]); else { if (cur) parts.push(cur); cur = null; } }
      // a loop cut open somewhere along its way: the piece at its end goes on with the piece at its start
      if (cur && parts.length && ok(pts[0][0], pts[0][1])) parts[0] = cur.concat(parts[0].slice(1));
      else if (cur) parts.push(cur);
      for (const q of parts) if (q.length > 1 && len(q) >= minLen) steepRuns.push(simplify3d(q));
    }
  }
  const soC = cuspStepover(cuspRadius(t), +op.flatCusp), so = soC > 0 ? soC : +op.stepoverMm || t.dia * 0.1;
  if (areas !== 'steep') {
    if (op.flatType === 'scallop') {
      // flat passes following the outline of the flat areas, each further in by the stepover
      let region = rasterPolys(hm, k => FM[k] === 1);
      region = CL().Clipper.CleanPolygons(offsetPaths(offsetPaths(region, res * 0.6), -res * 0.6), res * 0.3 * S);
      region = clip(region, bp || [toC([[stock.minX, stock.minY], [stock.maxX, stock.minY], [stock.maxX, stock.maxY], [stock.minX, stock.maxY]])], 'ctIntersection');
      for (let guard = 0; region.length && guard < 2000; guard++) {
        // "Versätze glätten": the rings with rounded corners (the region itself keeps its shape)
        const rings = op.flatSmooth ? offsetPaths(offsetPaths(offsetPaths(offsetPaths(region, -so * 0.45), so * 0.9), -so * 0.45), 0) : region;
        for (const path of (rings.length ? rings : region).map(fromC)) if (path.length > 2) flatRuns.push(...dropRuns(densify(path, step, true), hm, t, stl, h.bottom, () => true));
        region = offsetPaths(region, -so);
      }
    } else {
      // flat passes in straight lines at the chosen angle
      const base = boundaryFn(op, t, stock, hm), inF = at(FM), shallow = (x, y) => base(x, y) && inF(x, y);
      const ang = ((+op.flatAngle || 0) * Math.PI) / 180, d = [Math.cos(ang), Math.sin(ang)];
      for (const line of zigzag(stock, +op.flatAngle || 0, so, step)) {
        // "Beide Richtungen" off: every line the same way
        const a = line[0], b = line[line.length - 1];
        flatRuns.push(...dropRuns(op.flatBoth === false && (b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1] < 0 ? line.slice().reverse() : line, hm, t, stl, h.bottom, shallow));
      }
    }
  }
  if (!steepRuns.length && !flatRuns.length) throw new Error(areas === 'steep' ? 'Keine steilen Bereiche gefunden – Grenzwinkel prüfen' : areas === 'flat' ? 'Keine flachen Bereiche gefunden – Grenzwinkel prüfen' : 'Keine Flächen zum Schlichten');
  const emS = () => { if (steepRuns.length) emitRuns(P, steepRuns, t, hm, stl, h.bottom, t.dia); };
  const emF = () => { if (flatRuns.length) emitRuns(P, flatRuns, t, hm, stl, h.bottom, so * 1.5); };
  // "Reihenfolge": which of the two areas is cut first
  if (op.steepOrder === 'top' && steepRuns.length && flatRuns.length) {
    // "Oben zuerst": the passes of both areas together, the highest first
    const all = [...steepRuns, ...flatRuns].map(r => ({ r, z: r.reduce((m, p) => Math.max(m, p[2]), -Infinity) })).sort((a, b) => b.z - a.z).map(q => q.r);
    emitRuns(P, all, t, hm, stl, h.bottom, Math.min(t.dia, so * 1.5));
  } else if (op.steepOrder === 'flat') { emF(); emS(); } else { emS(); emF(); }
}

// Sketch curves projected onto the 3D surface (engraving on curved parts).
function genProject3d(op, t, P, h, stock, ctx, project) {
  const hm = ctx.heightmap();
  const sk = project.features.find(f => f.id === op.sketch && f.type === 'sketch');
  if (!sk) throw new Error('Keine Skizze als Geometrie gewählt');
  const X = sketchXY(sk);
  const depth = +op.depth || 0.3, step = sampleStep(hm);
  const curves = sk.entities.filter(e => !Array.isArray(op.entities) || op.entities.includes(e.id)).flatMap(e => entityOutlines(e)).filter(o => o.pts.length >= 2);
  if (!curves.length) throw new Error('Keine Kurven ausgewählt');
  const runs = [];
  for (const c of curves) {
    const pts = c.pts.map(X.tr);
    if (c.closed) pts.push(pts[0]);
    const dense = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let k = 0; k < n; k++) dense.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    dense.push(pts[pts.length - 1]);
    runs.push(...dropRuns(dense, hm, t, -depth, -Infinity, () => true));
  }
  emitRuns(P, runs, t, hm, -depth, -Infinity, 0);
}

// ---------- additional 2D strategies ----------
function genSlot(op, t, P, h, project) {
  const sk = project.features.find(f => f.id === op.sketch && f.type === 'sketch');
  if (!sk) throw new Error('Keine Skizze als Geometrie gewählt');
  const X = sketchXY(sk);
  const ents = sk.entities.filter(e => (!Array.isArray(op.entities) || op.entities.includes(e.id)) && (e.type === 'slot' || (e.type === 'poly' && !e.closed)));
  if (!ents.length) throw new Error('Keine Langlöcher oder offenen Linien in der Auswahl');
  const lv = levels(h.top, h.bottom, +op.stepdown || t.stepdown);
  if (!lv.length) throw new Error('Unterkante liegt über der Oberkante');
  const troch = op.slotStyle === 'trochoid';
  const stl = +op.stockToLeave || 0;
  let nTroch = 0;
  // "Steuerungszyklus": each slot as the control's slot cycle (Heidenhain 253); the moves below stay for the
  // simulation and for controls without one. Only straight slots: a sketch slot or a line of two points.
  let cyc = null;
  if (op.ctrlCycle) {
    const shapes = [];
    let why = null;
    for (const e of ents) {
      let a, b, w;
      if (e.type === 'slot') {
        const r = ((+e.rot || 0) * Math.PI) / 180, dx = (Math.cos(r) * e.len) / 2, dy = (Math.sin(r) * e.len) / 2;
        [a, b, w] = [X.tr([+e.cx - dx, +e.cy - dy]), X.tr([+e.cx + dx, +e.cy + dy]), +e.w];
      } else if (e.pts.length === 2 && +op.slotWidth > 0) [a, b, w] = [X.tr(e.pts[0]), X.tr(e.pts[1]), +op.slotWidth];
      else { why = e.pts.length !== 2 ? 'Nur gerade Nuten gehen als Steuerungszyklus (Linie aus zwei Punkten oder Langloch)' : 'Für den Steuerungszyklus entlang einer Linie die Nutbreite angeben'; break; }
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1e-6) { why = 'Nut ohne Länge'; break; }
      if (w < t.dia - 1e-6) { why = `Nut ${f2s(w)} mm schmaler als der Fräser Ø${t.dia}`; break; }
      let ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      while (ang > 90 + 1e-6) ang -= 180;
      while (ang <= -90 + 1e-6) ang += 180;
      shapes.push({ kind: 'slot', cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, w: L + w, l: w, rc: w / 2, ang: Math.abs(ang) < 1e-6 ? 0 : Math.round(ang * 1e4) / 1e4 });
    }
    cyc = why ? { pocketCycle: null, pocketCycleWhy: why } : {
      pocketCycle: {
        pockets: shapes, top: cycleTop(h), bottom: h.bottom, stepdown: Math.min(op.multiDepth === false ? Infinity : +op.stepdown || t.stepdown, cycleTop(h) - h.bottom), stl,
        overlap: 1, climb: op.direction !== 'conventional', feed: t.feed, plunge: t.plunge, clear: P.clear,
        helix: !(op.rampType === 'plunge'), ramp: +op.ramp || 3, toolR: t.dia / 2,
      },
    };
  }
  for (const e of ents) {
    let line;
    if (e.type === 'slot') {
      if (+e.w < t.dia - 1e-6) throw new Error(`Langloch ${+e.w} mm ist schmaler als der Fräser Ø${t.dia}`);
      const a = ((+e.rot || 0) * Math.PI) / 180, dx = (Math.cos(a) * e.len) / 2, dy = (Math.sin(a) * e.len) / 2;
      line = [X.tr([+e.cx - dx, +e.cy - dy]), X.tr([+e.cx + dx, +e.cy + dy])];
    } else {
      line = e.pts.map(X.tr);
      // "Tangentiale Verlängerung": a line runs on by this length at both ends, in its own direction
      const ext = +op.slotExt > 0 ? +op.slotExt : 0;
      if (ext && line.length >= 2) {
        const e2 = (a, b) => { const L = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + ((a[0] - b[0]) / L) * ext, a[1] + ((a[1] - b[1]) / L) * ext]; };
        line = [e2(line[0], line[1]), ...line, e2(line[line.length - 1], line[line.length - 2])];
      }
    }
    // trochoidal: circles whose centre walks along the centre line – the cutter is never engaged over its full width
    const width = e.type === 'slot' ? +e.w : +op.slotWidth || 0;
    const rr = width / 2 - t.dia / 2 - stl;
    if (troch) {
      if (!(width > 0)) throw new Error('Für wirbelndes Fräsen entlang einer Linie die Nutbreite angeben');
      if (rr < 0.05) throw new Error(`Wirbelfräsen: Nut ${f2s(width)} mm ist zu schmal für Fräser Ø${t.dia}${stl ? ' mit Aufmaß' : ''} – kleineren Fräser wählen (etwa 60 % der Nutbreite)`);
      trochoidPass(P, line, rr, Math.max(0.02, +op.trochoidStep || t.dia * 0.1), lv, t, op.direction !== 'conventional', +op.ramp > 0 ? +op.ramp : 2, h.top);
      nTroch++;
      if (e.type === 'slot' && stl <= 0 && op.slotFinish !== false) {
        const poly = ensureCCW(entityPolys(e)[0].map(X.tr));
        for (const loop of offsetPaths([toC(poly)], -(t.dia / 2)).map(fromC)) {
          const l = rotateNearest(op.direction !== 'conventional' ? loop : loop.slice().reverse(), P.p);
          P.feed(l[0][0], l[0][1], h.bottom, t.feed);
          P.loopPass(l, h.bottom, t.finishFeed ?? t.feed);
        }
      }
      P.retract();
      continue;
    }
    // back and forth along the centre line, one level per pass
    // ("Materialeinfahrt": down along the centre line, back and forth at the ramp angle, instead of plunging)
    const rampDeg = op.rampType !== 'plunge' && +op.ramp > 0 ? +op.ramp : 0;
    lv.forEach((z, i) => {
      const seq = i % 2 ? line.slice().reverse() : line;
      if (rampDeg) {
        const z0 = i === 0 ? h.top + rampClearOf(op) : lv[i - 1];
        if (i === 0) P.plungeAt(seq[0][0], seq[0][1], z0, t.plunge);
        lineRamp(P, seq, z0, z, rampDeg, t.rampFeed ?? t.plunge);
      } else if (i === 0) P.plungeAt(seq[0][0], seq[0][1], z, t.plunge); else P.feed(seq[0][0], seq[0][1], z, t.plunge);
      for (const q of seq.slice(1)) P.feed(q[0], q[1], z, t.feed);
    });
    // "Schlichtdurchgang wiederholen": the bottom once more, back along the centre line
    if (op.repeatFinish && lv.length) {
      const seq = lv.length % 2 ? line.slice().reverse() : line;
      for (const q of seq.slice(1)) P.feed(q[0], q[1], h.bottom, t.finishFeed ?? t.feed);
    }
    // "Rückzugsabstand": before lifting off, the tool goes back along the centre line by this length, so it
    // does not lift off where it stood against the end of the slot
    const wide = e.type === 'slot' && +e.w > t.dia + 0.01;
    if (+op.slotBackoff > 0 && !wide && lv.length) {
      const passes = lv.length + (op.repeatFinish ? 1 : 0);
      const back = (passes % 2 ? line : line.slice().reverse()).slice().reverse();
      let left = +op.slotBackoff;
      for (let i = 1; i < back.length && left > 1e-9; i++) {
        const a = back[i - 1], b = back[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = Math.min(1, left / (L || 1));
        P.feed(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, h.bottom, t.feed);
        left -= L;
      }
    }
    // wider slot: finish the walls with one loop on size at the bottom
    if (wide) {
      const poly = ensureCCW(entityPolys(e)[0].map(X.tr));
      for (const loop of offsetPaths([toC(poly)], -(t.dia / 2 + (+op.stockToLeave || 0))).map(fromC)) {
        const l = rotateNearest(loop, P.p);
        P.feed(l[0][0], l[0][1], h.bottom, t.feed);
        P.loopPass(l, h.bottom, t.feed);
      }
    }
    P.retract();
  }
  return cyc || {};
}

// Ramp from z0 down to z along an open line, back and forth; ends at the start of the line on z.
function lineRamp(P, line, z0, z, deg, f) {
  const drop = z0 - z, per = Math.tan((deg * Math.PI) / 180);
  if (!(drop > 1e-9) || !(per > 0)) { P.feed(line[0][0], line[0][1], z, f); return; }
  let left = drop / per, i = 0, dir = 1, guard = 0; // i: index of the point the tool stands on
  const zAt = () => z + left * per;
  while (left > 1e-9 && guard++ < 100000) {
    if (i + dir < 0 || i + dir >= line.length) { dir = -dir; continue; }
    const a = line[i], b = line[i + dir], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L <= left) { left -= L; i += dir; P.feed(b[0], b[1], zAt(), f); continue; }
    // the depth is reached inside this segment: on to that point, then back along the line to its start
    const u = left / L;
    left = 0;
    P.feed(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, z, f);
    break;
  }
  for (let k = dir > 0 ? i : i - 1; k >= 0; k--) P.feed(line[k][0], line[k][1], z, f);
}
const f2s = v => String(+(+v).toFixed(3));
// Circles of radius rr along a centre line, one level after the other. The loop starts at the back (towards the
// part already cut), so the way from one circle to the next runs through air and only the front half cuts.
function trochoidPass(P, line, rr, step, lv, t, climb, rampDeg, top) {
  const segs = [];
  let L = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > 1e-9) { segs.push({ a, d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l], s0: L, l }); L += l; }
  }
  if (!segs.length) throw new Error('Mittellinie der Nut hat keine Länge');
  // circle points close enough together that the post processor recognises the arcs (chord error 0.002 mm)
  const n = Math.max(1, Math.ceil(L / step)), N = Math.max(36, Math.min(360, Math.ceil(Math.PI / Math.acos(Math.max(0, 1 - 0.002 / rr)))));
  const at = s => { const g = segs.find(q => s <= q.s0 + q.l + 1e-9) || segs[segs.length - 1]; const u = Math.min(g.l, Math.max(0, s - g.s0)); return { c: [g.a[0] + g.d[0] * u, g.a[1] + g.d[1] * u], d: g.d }; };
  const circle = k => {
    const { c, d } = at((L * k) / n), a0 = Math.atan2(-d[1], -d[0]), sg = climb ? 1 : -1;
    return Array.from({ length: N }, (_, i) => { const a = a0 + (sg * 2 * Math.PI * i) / N; return [c[0] + rr * Math.cos(a), c[1] + rr * Math.sin(a)]; });
  };
  let zPrev = top;
  for (const z of lv) {
    for (let k = 0; k <= n; k++) {
      const loop = circle(k);
      if (k === 0) { if (P.p && P.p.z < P.link - 1e-6) P.retract(); P.enterLoop(loop, zPrev, z, t, rampDeg); }
      else P.feed(loop[0][0], loop[0][1], z, t.transitionFeed ?? t.feed);
      P.loopPass(loop, z, t.feed);
    }
    zPrev = z;
  }
}

// Tauchschruppen: the cutter goes straight down like a drill, row by row. The force runs along the spindle,
// which suits long tools, deep cavities and weak machines. Each plunge ends on the model plus the allowance.
function genPlunge3d(op, t, P, h, stock, ctx) {
  if (toolBase(t) !== 'flat') throw new Error('Tauchschruppen braucht ein Werkzeug mit flacher Stirn (Schaft-, Plan- oder Tauchfräser)');
  const hm = ctx.heightmap(), stl = opStl(op);
  const along = Math.max(0.05, +op.stepoverMm || t.dia * 0.5), across = Math.max(0.05, +op.rowStep || t.dia * 0.7);
  const inside = boundaryFn(op, t, stock, hm);
  const pull = Math.max(0, +(op.pullBack ?? 0.3)), minCut = Math.max(0.05, +(op.minPlunge ?? 0.3)), safe = Math.max(0.2, +(op.safeDist ?? 1));
  const zTravel = Math.min(P.link, stock.top + safe);
  // what earlier operations of the setup have cut away is gone: no plunges into air
  let field = null;
  const prior = op.usePrior === false ? [] : (ctx.prior || []).filter(r => r && !r.error && !r.disabled && r.moves?.length && r.tool && !r.rotary);
  if (prior.length) {
    field = new StockField(stock, null);
    for (const r of prior) for (let w = 1; w < r.moves.length; w++) if (r.moves[w].t !== 'r' && Number.isFinite(r.moves[w - 1].x)) field.cutMove(r.moves[w - 1], r.moves[w], r.tool);
  }
  let n = 0, skipped = 0;
  for (const row of zigzag(stock, +op.angle || 0, across, along)) {
    let prev = null;
    for (const [x, y] of row) {
      if (!inside(x, y)) { prev = null; continue; }
      const zs0 = Math.min(h.top, stockTopAt(stock, x, y));
      const zs = field ? Math.min(zs0, field.maxAlong(x, y, x, y, t.dia / 2)) : zs0;
      const zt = Math.max(h.bottom, dropCutter(hm, x, y, growStl(t, stl), h.bottom - stl) + stl);
      if (!(zs - zt >= minCut)) { if (zs0 - zt >= minCut) skipped++; prev = null; continue; }
      if (!P.p) P.moveAbove(x, y);
      else { if (P.p.z < zTravel - 1e-6) P.up(P.p.x, P.p.y, zTravel); P.rapid(x, y, Math.max(zTravel, P.p.z)); }
      if (P.p.z > zs + safe + 1e-6) P.rapid(x, y, zs + safe);
      P.feed(x, y, zt, t.plunge);
      // leave the wall before going up: a short move back towards the row already cut, slightly upwards
      if (pull > 0 && prev) {
        const dx = prev[0] - x, dy = prev[1] - y, l = Math.hypot(dx, dy) || 1, q = Math.min(pull, l * 0.5);
        const qx = x + (dx / l) * q, qy = y + (dy / l) * q;
        // only where the model lets the cutter go there (a wall rising towards the last plunge: straight up instead)
        if (dropCutter(hm, qx, qy, growStl(t, stl), h.bottom - stl) + stl <= zt + q - 1e-6) P.feed(qx, qy, zt + q, t.feed);
      }
      prev = [x, y];
      n++;
    }
  }
  if (!n) throw new Error(skipped ? 'Kein Material zum Tauchen übrig – die vorigen Operationen haben hier schon alles abgetragen' : 'Kein Material zum Tauchen gefunden – Begrenzung, Höhen oder Rohteil prüfen');
  return { plunges: n, plungesSaved: skipped };
}

// Bahnmuster: the finished path of an operation again at other places (linear grid, around a centre, mirrored).
// Returns the 2D transforms [a, b, c, d, tx, ty] (x' = a·x + b·y + tx, y' = c·x + d·y + ty) of the copies.
export function patternTransforms(op, org = { x: 0, y: 0 }) {
  const kind = op.patKind;
  if (!kind || kind === 'none') return [];
  const out = [];
  if (kind === 'linear') {
    const n1 = Math.max(1, Math.round(+op.patN1 || 1)), n2 = Math.max(1, Math.round(+op.patN2 || 1));
    const dx1 = +op.patDx1 || 0, dy1 = +op.patDy1 || 0, dx2 = +op.patDx2 || 0, dy2 = +op.patDy2 || 0;
    // "Gesamtstrecke": the distances are the way from the first to the last copy; "beidseitig": copies to both sides
    const ext = op.patSpacing === 'extent', s1 = ext && n1 > 1 ? 1 / (n1 - 1) : 1, s2 = ext && n2 > 1 ? 1 / (n2 - 1) : 1;
    for (let j = op.patBoth2 ? 1 - n2 : 0; j < n2; j++) for (let i = op.patBoth1 ? 1 - n1 : 0; i < n1; i++)
      if (i || j) out.push([1, 0, 0, 1, i * dx1 * s1 + j * dx2 * s2, i * dy1 * s1 + j * dy2 * s2]);
  } else if (kind === 'points') {
    // one copy per line: offset "X Y" from the original
    for (const ln of String(op.patPts || '').split(/[\n;]+/)) {
      const v = ln.trim().split(/\s+/).filter(Boolean).map(q => +q.replace(',', '.'));
      if (!v.length) continue;
      if (v.length !== 2 || !v.every(Number.isFinite)) throw new Error('Bahnmuster: je Zeile zwei Zahlen (Versatz X und Y), zum Beispiel „40 0“');
      if (v[0] || v[1]) out.push([1, 0, 0, 1, v[0], v[1]]);
    }
    if (!out.length) throw new Error('Bahnmuster: mindestens einen Versatz eintragen (X Y je Zeile)');
  } else if (kind === 'circular') {
    const n = Math.max(1, Math.round(+op.patN1 || 1)), total = +op.patAngle || 360;
    const cx = org.x + (+op.patCx || 0), cy = org.y + (+op.patCy || 0);
    const stepA = Math.abs(Math.abs(total) - 360) < 1e-9 ? total / n : total / Math.max(1, n - 1);
    for (let i = 1; i < n; i++) {
      const a = (stepA * i * Math.PI) / 180, c = Math.cos(a), s2 = Math.sin(a);
      out.push([c, -s2, s2, c, cx - c * cx + s2 * cy, cy - s2 * cx - c * cy]);
    }
  } else if (kind === 'mirror') {
    const cx = org.x + (+op.patCx || 0), cy = org.y + (+op.patCy || 0);
    if (op.patAxis === 'y') out.push([1, 0, 0, -1, 0, 2 * cy]); // across a line parallel to X
    else out.push([-1, 0, 0, 1, 2 * cx, 0]);
  }
  return out;
}
// the settings of a Bahnmuster (to carry one pattern over to further operations)
export const PATTERN_KEYS = ['patKind', 'patN1', 'patN2', 'patDx1', 'patDy1', 'patDx2', 'patDy2', 'patSpacing', 'patBoth1', 'patBoth2', 'patPts', 'patKeepFirst', 'patAngle', 'patCx', 'patCy', 'patAxis'];
export function copyPattern(from, to) {
  for (const k of PATTERN_KEYS) { if (from[k] === undefined) delete to[k]; else to[k] = from[k]; }
  return to;
}
// Inspection sheet of the probing operations that check a size: one line per size with its limits
// ops: [{ name, probe }] (probe = result of the probing operation), zero = Z of the work zero
export function probeReport(ops, zero = 0) {
  const r4 = v => +(+v).toFixed(4), rows = [];
  for (const { name, probe: pr } of ops) {
    const ck = pr?.check;
    if (!ck) continue;
    const add = (what, v) => rows.push({ op: name, what, nominal: r4(v), up: ck.up, low: ck.low, max: r4(v + ck.up), min: r4(v + ck.low) });
    if (pr.mode === 'z') add('Höhe Z', pr.z - zero);
    else if (pr.mode === 'bore') add('Bohrung Ø', pr.dia);
    else if (pr.mode === 'boss') add('Zapfen Ø', pr.dia);
    else { add(pr.mode === 'rectIn' ? 'Tasche, Maß in X' : 'Außenmaß in X', pr.w); add(pr.mode === 'rectIn' ? 'Tasche, Maß in Y' : 'Außenmaß in Y', pr.l); }
  }
  return rows;
}
function applyPattern(res, op, org) {
  const xfs = patternTransforms(op, org);
  if (!xfs.length || !res.moves?.length) return;
  if (xfs.length > 2000) throw new Error('Bahnmuster: mehr als 2000 Kopien');
  const base = res.moves, all = op.patKeepFirst === false ? [] : base.slice();
  for (const [a, b, c, d, tx, ty] of xfs) {
    const flip = a * d - b * c < 0;
    for (const m of base) {
      const q = { ...m, x: a * m.x + b * m.y + tx, y: c * m.x + d * m.y + ty };
      if (flip && q.comp) q.comp = q.comp === 'L' ? 'R' : 'L';
      all.push(q);
    }
  }
  res.moves = all;
  // control cycles: drilling points are repeated, shape cycles (pocket, stud) fall back to the path
  if (res.cycle?.pts) res.cycle = { ...res.cycle, pts: [...(op.patKeepFirst === false ? [] : res.cycle.pts), ...xfs.flatMap(([a, b, c, d, tx, ty]) => res.cycle.pts.map(([x, y]) => [a * x + b * y + tx, c * x + d * y + ty]))] };
  if (res.pocketCycle) { delete res.pocketCycle; res.pocketCycleWhy = 'Bahnmuster: Ausgabe als Bahn'; }
  if (res.studCycle) delete res.studCycle;
  res.pattern = { n: xfs.length + (op.patKeepFirst === false ? 0 : 1), mirror: xfs.some(([a, b, c, d]) => a * d - b * c < 0) };
}

// Fewer tool changes: an operation moves up to the last earlier operation with the same tool, but never past an
// operation that works in the same place (their areas overlap) or past a fixed one (manual NC, probing).
// items: [{ id, tool, fixed, box: [x0, y0, x1, y1] | null, cells: Set | undefined }] in machining order; cells are
// the squares of a coarse grid the cutter passes over (see opCells) – finer than the box: a contour around the
// part does not "work at" the holes inside it.
// Returns { order: [id …], before, after } (numbers of tool changes).
export function orderByTool(items) {
  const list = items.slice();
  const overlap = (a, b) => {
    if (!a.box || !b.box) return true;
    if (a.box[2] < b.box[0] || b.box[2] < a.box[0] || a.box[3] < b.box[1] || b.box[3] < a.box[1]) return false;
    if (!a.cells || !b.cells) return true;
    const [small, big] = a.cells.size < b.cells.size ? [a.cells, b.cells] : [b.cells, a.cells];
    for (const k of small) if (big.has(k)) return true;
    return false;
  };
  const changes = l => { let n = 0, cur = null; for (const o of l) { if (!o.tool) continue; if (cur !== null && o.tool !== cur) n++; cur = o.tool; } return n; };
  const before = changes(list);
  for (let i = 1; i < list.length; i++) {
    const op = list[i];
    if (op.fixed || !op.tool || list[i - 1].tool === op.tool) continue;
    let j = -1;
    for (let k = i - 1; k >= 0; k--) {
      if (list[k].fixed) break;
      if (list[k].tool === op.tool) { j = k; break; }
      if (overlap(list[k], op)) break;
    }
    if (j < 0) continue;
    list.splice(i, 1);
    list.splice(j + 1, 0, op);
  }
  return { order: list.map(o => o.id), before, after: changes(list) };
}

// The squares (size mm) of a grid that the cutter of radius R touches on its feed moves.
export function opCells(moves, R, size = 2) {
  const cells = new Set(), n = Math.ceil(R / size);
  const mark = (x, y) => {
    const ci = Math.floor(x / size), cj = Math.floor(y / size);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      // nearest point of the square to the cutter axis
      const qx = Math.max((ci + i) * size, Math.min(x, (ci + i + 1) * size)), qy = Math.max((cj + j) * size, Math.min(y, (cj + j + 1) * size));
      if (Math.hypot(qx - x, qy - y) <= R) cells.add((ci + i) * 100003 + (cj + j));
    }
  };
  for (let k = 1; k < moves.length; k++) {
    const a = moves[k - 1], b = moves[k];
    if (b.t === 'r' || !Number.isFinite(a.x) || !Number.isFinite(b.x)) continue;
    const L = Math.hypot(b.x - a.x, b.y - a.y), steps = Math.max(1, Math.ceil(L / size));
    for (let q = 0; q <= steps; q++) mark(a.x + ((b.x - a.x) * q) / steps, a.y + ((b.y - a.y) * q) / steps);
  }
  return cells;
}

// Vorschubanpassung: slower before and after sharp changes of direction, where the cutter wraps into the material.
export function cornerFeed(moves, angleDeg = 25, factor = 0.5, dist = 2) {
  const n = moves.length;
  if (n < 3 || !(factor > 0 && factor < 1) || !(dist > 0)) return { moves, corners: 0 };
  const plain = m => m.t === 'f' && !m.dwell && m.a == null && !m.lead && !m.polar && !m.live;
  const len = new Float64Array(n), dir = new Array(n).fill(null);
  for (let i = 1; i < n; i++) {
    const a = moves[i - 1], b = moves[i];
    if (!plain(b) || !Number.isFinite(a.x)) continue;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz);
    len[i] = l;
    if (l > 1e-9 && Math.hypot(dx, dy) > 1e-6) dir[i] = [dx / l, dy / l, dz / l];
  }
  const sEnd = new Float64Array(n), sStart = new Float64Array(n), cosLim = Math.cos((angleDeg * Math.PI) / 180);
  let corners = 0;
  for (let i = 1; i < n - 1; i++) {
    const u = dir[i], v = dir[i + 1];
    if (!u || !v || u[0] * v[0] + u[1] * v[1] + u[2] * v[2] >= cosLim) continue;
    corners++;
    let rem = dist;
    for (let k = i; k >= 1 && rem > 1e-9 && dir[k]; k--) { sEnd[k] = Math.max(sEnd[k], Math.min(len[k], rem)); rem -= len[k]; }
    rem = dist;
    for (let k = i + 1; k < n && rem > 1e-9 && dir[k]; k++) { sStart[k] = Math.max(sStart[k], Math.min(len[k], rem)); rem -= len[k]; }
  }
  if (!corners) return { moves, corners: 0 };
  const out = [moves[0]];
  for (let i = 1; i < n; i++) {
    const m = moves[i], L = len[i], a = sStart[i], b = sEnd[i];
    if (!(a > 0 || b > 0)) { out.push(m); continue; }
    const slow = Math.max(1, Math.round(m.f * factor)), p = moves[i - 1];
    const at = u => ({ ...m, x: p.x + (m.x - p.x) * u, y: p.y + (m.y - p.y) * u, z: p.z + (m.z - p.z) * u });
    if (a + b >= L - 1e-6) { out.push({ ...m, f: slow, slow: true }); continue; }
    if (a > 0) out.push({ ...at(a / L), f: slow, slow: true });
    if (b > 0) { out.push(at(1 - b / L)); out.push({ ...m, f: slow, slow: true }); } else out.push(m);
  }
  return { moves: out, corners };
}

function genCircular(op, t, P, h, project) {
  const holes = holesOf(op, project).items;
  const so = t.dia * (+op.stepover || t.stepover);
  const lv = levels(h.top, h.bottom, +op.stepdown || t.stepdown);
  if (!lv.length) throw new Error('Unterkante liegt über der Oberkante');
  const dir = op.direction === 'conventional' ? -1 : 1; // CCW inside a pocket = climb
  for (const { p: [cx, cy], r } of holes) {
    const R = r - t.dia / 2 - (+op.stockToLeave || 0);
    if (R <= 0) throw new Error(`Kreistasche Ø${+(2 * r).toFixed(2)} ist zu klein für Fräser Ø${t.dia}`);
    // entry: down a helix smaller than the cutter (no core is left, the centre of the cutter does not have to
    // cut); "Eintauchen" as plunge keeps the straight plunge at the centre
    const rampDeg = op.rampType === 'plunge' ? 0 : +op.ramp > 0 ? +op.ramp : 3;
    const rh = Math.min(R, 0.45 * t.dia), helix = rampDeg > 0 && rh >= 0.05;
    // "Kompensationstyp": at the control the circle on size is programmed on the wall itself (G41/G42), with
    // wear the path stays as it is and the control only adds the wear value
    const ctC = op.compType || 'computer', compC = ['control', 'wear', 'inverseWear'].includes(ctC) ? ((dir > 0) !== (ctC === 'inverseWear') ? 'L' : 'R') : null;
    const Rw = ctC === 'control' ? r - (+op.stockToLeave || 0) : R, leadC = leadOpts(op);
    let a = 0;
    for (const [i, z] of lv.entries()) {
      const at = (rr, z2, f) => P.feed(cx + rr * Math.cos(a), cy + rr * Math.sin(a), z2, f);
      let r0 = 0;
      if (!helix) {
        if (i === 0) P.plungeAt(cx, cy, z, t.plunge); else { P.feed(cx, cy, P.p.z, t.feed); P.feed(cx, cy, z, t.plunge); }
        a = 0;
      } else {
        const sx = cx + rh * Math.cos(a), sy = cy + rh * Math.sin(a);
        if (i === 0) P.plungeAt(sx, sy, Math.min(h.top + 0.5, P.clear), t.plunge); else P.feed(sx, sy, P.p.z, t.feed);
        const zFrom = P.p.z, drop = zFrom - z;
        const turns = Math.min(200, Math.max(1, Math.ceil(drop / (2 * Math.PI * rh * Math.tan((rampDeg * Math.PI) / 180))))), steps = turns * 72;
        for (let k = 1; k <= steps; k++) { a += dir * (Math.PI / 36); at(rh, zFrom - (drop * k) / steps, t.helixFeed ?? t.feed); }
        // one turn on the level flattens what the helix left
        if (rh < R - 1e-6) for (let k = 1; k <= 72; k++) { a += dir * (Math.PI / 36); at(rh, z, t.feed); }
        r0 = rh;
      }
      // Archimedean spiral out to the wall, then one full circle on size
      const a0 = a;
      for (let rr = r0; rr < R; ) {
        a += dir * (Math.PI / 36);
        rr = Math.min(R, r0 + (so * Math.abs(a - a0)) / (2 * Math.PI));
        at(rr, z, t.feed);
      }
      P.comp = compC;
      for (let k = 1; k <= (op.repeatFinish && i === lv.length - 1 ? 144 : 72); k++) { a += dir * (Math.PI / 36); at(Rw, z, t.feed); }
      // "Ausfahrt": off the wall on an arc instead of straight to the middle
      if (leadC && i === lv.length - 1) arcOff(P, cx, cy, Rw, a, dir, Math.min((leadC.out?.R ?? leadC.R) || t.dia * 0.25, Rw * 0.9), z, t.leadOutFeed ?? t.feed);
      P.comp = null;
    }
    P.feed(cx, cy, P.p.z, t.feed);
    P.retract();
  }
}

// leaves a circle of radius R (centre cx, cy) at the angle a on an arc of radius Rl that turns inwards by a quarter turn
function arcOff(P, cx, cy, R, a, dir, Rl, z, f) {
  if (!(Rl > 0.01)) return;
  const mx = cx + (R - Rl) * Math.cos(a), my = cy + (R - Rl) * Math.sin(a);
  for (let q = 1; q <= 9; q++) { const b = a + (dir * Math.PI * q) / 18; P.feed(mx + Rl * Math.cos(b), my + Rl * Math.sin(b), z, f); }
}
// V-carving: the deeper the V-cutter goes, the wider it cuts; rings further inside go deeper.
function genVcarve(op, t, P, h, project) {
  if (t.type !== 'chamfer') throw new Error('Für V-Gravur einen Fasenfräser (V) wählen');
  const g = opGeometry(op, project);
  const region = unionEvenOdd(g.regions.flatMap(r => [r.outer, ...r.holes]).map(toC));
  const half = ((t.angle || 90) / 2) * (Math.PI / 180), tipR = (t.tip || 0) / 2;
  const maxDepth = +op.maxDepth || 3;
  const step = +op.stepoverMm || 0.1;
  const zEdge = h.edge;
  let n = 0;
  // beyond max depth the cutter width is fixed: clear the rest like a pocket
  const capD = tipR + maxDepth * Math.tan(half), capStep = Math.max(step, capD * 0.8);
  for (let d = step / 2; ; d += d >= capD ? capStep : step) {
    const rings = smoothLoops(offsetPaths(region, -d).map(fromC).filter(l => l.length > 2), op);
    if (!rings.length) break;
    const depth = Math.min(maxDepth, Math.max(0.02, (d - tipR) / Math.tan(half)));
    const z = zEdge - depth;
    // "Tiefenschnitte": deep rings are taken in several depths
    const zs = op.vDepthCuts && +op.stepdown > 0 ? levels(zEdge, z, +op.stepdown) : [z];
    for (let loop of nearestOrder(rings, l => l[0])) {
      if (P.p) loop = rotateNearest(loop, P.p);
      zs.forEach((zk, qi) => {
        if (qi === 0) P.plungeAt(loop[0][0], loop[0][1], zk, t.plunge); else P.feed(loop[0][0], loop[0][1], zk, t.plunge);
        P.loopPass(loop, zk, t.feed);
      });
    }
    n++;
    if (n > 2000) break;
  }
  if (!n) throw new Error('Keine Fläche zum Gravieren');
  P.retract();
}

// "Flachbereichserkennung": the levels plus one at the height of every flat area of the part (T = height of the
// tool tip over the part on the grid), no nearer to another level than minStep
function flatLevels(lv, T, hm, h, t, minStep = 0) {
  const cnt = new Map(), out = lv.slice();
  for (let k = 0; k < T.length; k++) { const v = T[k]; if (v > h.bottom + 1e-3 && v < h.top - 1e-3) { const q = Math.round(v * 100); cnt.set(q, (cnt.get(q) || 0) + 1); } }
  const need = Math.max(6, (0.5 * t.dia * t.dia) / (hm.res * hm.res)), gap = Math.max(minStep, 0.02);
  for (const [q, n] of [...cnt].sort((a, b) => b[1] - a[1])) {
    const z = q / 100 + 1e-4;
    if (n >= need && out.every(l => Math.abs(l - z) >= gap)) out.push(z);
  }
  return out.sort((a, b) => b - a);
}
// Waterline finishing: one pass around the part at every Z level.
function genContour3d(op, t, P, h, stock, ctx) {
  const stl = +op.stockToLeave || 0;
  const { hm, T } = heightGrid(ctx, stock, t, stl, -Infinity);
  let lv = levels(h.top, h.bottom, +op.stepdown || 0.5);
  if (!lv.length) throw new Error('Keine Höhenstufen');
  if (op.flatDetect) lv = flatLevels(lv, T, hm, h, t);
  // "Reihenfolge von unten nach oben": the lowest level first (finishing a wall that is already roughed)
  if (op.bottomUp) lv.reverse();
  const climb = op.direction !== 'conventional';
  const bndW = boundaryPaths(op, t, stock, hm);
  // "Führungskurven": only the walls along the curves of a sketch (seen from above) – the passes are kept where
  // they run beside one of the curves, no further away than the tool radius plus the given distance
  let nearGuide = null;
  if (op.guideSketch) {
    const sk = CUR?.project?.features.find(f => f.id === op.guideSketch && f.type === 'sketch');
    if (!sk) throw new Error('Führungskurven: die Skizze gibt es nicht mehr');
    const X = sketchXY(sk), segs = [];
    for (const o of sk.entities.filter(e => !e.construction).flatMap(e => entityOutlines(e))) {
      const pts = o.pts.map(X.tr);
      if (o.closed && pts.length > 2) pts.push(pts[0]);
      for (let i = 1; i < pts.length; i++) segs.push([pts[i - 1], pts[i]]);
    }
    if (!segs.length) throw new Error('Führungskurven: die Skizze enthält keine Kurven');
    const D = t.dia / 2 + Math.max(0, stl) + (+op.guideDist > 0 ? +op.guideDist : 1), DD = D * D;
    nearGuide = (x, y) => segs.some(([a, b]) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, u = L2 > 1e-12 ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)) : 0;
      return (x - a[0] - dx * u) ** 2 + (y - a[1] - dy * u) ** 2 <= DD;
    });
  }
  if (bndW || nearGuide) {
    const inB = bndW ? insidePaths(bndW) : () => true, inside = nearGuide ? (x, y) => inB(x, y) && nearGuide(x, y) : inB, runs = [], step = sampleStep(hm);
    for (const z of lv) for (const loop of waterLoops(hm, T, z, climb)) {
      let cur = null;
      for (const [x, y] of densify(loop, step, true)) { if (inside(x, y)) (cur ||= []).push([x, y, z]); else { if (cur?.length > 1) runs.push(cur); cur = null; } }
      if (cur?.length > 1) runs.push(cur);
    }
    if (!runs.length) throw new Error(nearGuide ? 'Keine Wände an den Führungskurven – Abstand prüfen' : 'Keine Wände innerhalb der Begrenzung');
    // "Starterweiterung" / "Enderweiterung": an open pass goes on straight in its own direction beyond its ends,
    // as far as the tool stays free at this height
    const eS = +op.extStart || 0, eE = +op.extEnd || 0;
    if (eS > 0 || eE > 0) for (const r of runs) {
      const n = r.length;
      if (Math.hypot(r[0][0] - r[n - 1][0], r[0][1] - r[n - 1][1]) < 1e-6) continue;
      const ext = (p, q, L) => {
        const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        let best = null;
        for (let s = step; d > 1e-9 && s < L + step - 1e-9; s += step) {
          const u = Math.min(s, L) / d, x = p[0] + (p[0] - q[0]) * u, y = p[1] + (p[1] - q[1]) * u;
          if (T.exact(x, y) > p[2] + 1e-3) break;
          best = [x, y, p[2]];
        }
        return best;
      };
      const b = eE > 0 ? ext(r[n - 1], r[n - 2], eE) : null, a = eS > 0 ? ext(r[0], r[1], eS) : null;
      if (b) r.push(b);
      if (a) r.unshift(a);
    }
    emitRuns(P, runs, t, hm, stl, h.bottom, t.dia);
    return;
  }
  let n = 0;
  const minD = +op.minDia > 0 ? +op.minDia : 0, ov = +op.passOverlap > 0 ? +op.passOverlap : 0;
  const cutLoop = (loop, z) => {
    // "Kleinster Umlauf": loops smaller than this across are left out (small holes the cutter would only rub in)
    if (minD) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const [x, y] of loop) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (Math.max(x1 - x0, y1 - y0) < minD) return;
    }
    // around material (island) climb = clockwise; inner holes run the other way
    const isle = signedArea(loop) > 0;
    if ((signedArea(loop) < 0) !== (climb === isle)) loop = loop.slice().reverse();
    if (P.p) loop = rotateNearest(loop, P.p);
    P.plungeAt(loop[0][0], loop[0][1], z, t.plunge);
    P.loopPass(loop, z, t.feed);
    // "Schlichtdurchgang wiederholen": once more round at the same height (takes what the cutter sprang away from)
    if (op.repeatFinish) P.loopPass(loop, z, t.feed);
    // "Durchgangsüberlappung": on past the start by this distance, so no mark stays where the loop closes
    for (let i = 1, d = 0; ov && i <= loop.length && d < ov; i++) {
      const a = loop[i - 1], b = loop[i % loop.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1e-9) continue;
      const u = Math.min(1, (ov - d) / L);
      P.feed(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, z, t.feed);
      d += L;
    }
    P.retract();
    n++;
  };
  // "Nach Inseln sortieren": one wall after the other, each over all its levels, instead of level by level
  // (a wall = the loops that lie inside one another from level to level)
  const groups = [];
  // "Dünnwand-Modus": the two sides of a wall in turn, half a stepdown apart – around the outside of the material
  // at the levels themselves, inside its openings half a step higher (and at the bottom at the end); the wall is
  // then never cut on one side over its full height while the other still carries all its material
  let plan = lv.map(z => ({ z, kind: null }));
  if (op.thinWall && lv.length) {
    const sd = +op.stepdown || 0.5, lo = Math.min(...lv);
    plan = lv.map(z => ({ z, kind: 'isle' }));
    for (const z of lv) if (z + sd / 2 < h.top - 1e-6) plan.push({ z: z + sd / 2, kind: 'hole' });
    plan.push({ z: lo, kind: 'hole' });
    plan.sort((a, b) => (b.z - a.z) || (a.kind === 'isle' ? -1 : 1));
    if (op.bottomUp) plan.reverse();
  }
  const Rc = t.dia / 2 + Math.max(0, stl);
  for (const { z, kind } of plan) {
    let blocked = blockedAt(hm, T, z);
    if (!blocked.length) continue;
    blocked = smoothBlocked(blocked, hm);
    // "Scharfe Außenecken": around an outside corner of the part the path runs on straight to a point instead of
    // rolling round it on an arc (never nearer to the part than the rolled path)
    if (op.sharpCorners) { const core = offsetPaths(blocked, -Rc); if (core.length) blocked = clip(offsetPaths(core, Rc, true), blocked, 'ctUnion'); }
    const loops = blocked.map(fromC).filter(l => l.length > 2 && (!kind || (signedArea(l) > 0) === (kind === 'isle')));
    if (!op.byIsland) { for (const loop of nearestOrder(loops, l => l[0])) cutLoop(loop, z); continue; }
    for (const loop of loops) {
      const g = groups.find(q => q.z !== z && (pointInPoly(q.last[0], loop) || pointInPoly(loop[0], q.last)));
      if (g) { g.items.push({ loop, z }); g.last = loop; g.z = z; } else groups.push({ items: [{ loop, z }], last: loop, z });
    }
  }
  for (const g of nearestOrder(groups, q => q.items[0].loop[0])) for (const { loop, z } of g.items) cutLoop(loop, z);
  if (!n) throw new Error('Keine Wände gefunden – Unterkante prüfen');
}

// top of the material left by the operations before this one in the setup (tools stamped along their feed moves)
function restGrid(ctx, stock, hm, withPrior = true) {
  const { nx, ny, res } = hm, G = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) G[j * nx + i] = stockTopAt(stock, hm.minX + i * res, hm.minY + j * res);
  for (const r of withPrior ? ctx.prior || [] : []) {
    const tool = r.tool;
    if (!tool || !r.moves?.length || r.error) continue;
    const R = tool.dia / 2, half = ((tool.angle || 90) / 2) * (Math.PI / 180), tip = (tool.tip || 0) / 2;
    const prof = d => tool.profile ? (() => { const pr = tool.profile, f = (d / R) * (pr.length - 1), k = Math.min(pr.length - 2, Math.floor(f)), w = f - k; return pr[k][1] * (1 - w) + pr[k + 1][1] * w; })()
      : tool.type === 'ball' ? R - Math.sqrt(Math.max(0, R * R - d * d)) : tool.type === 'chamfer' || tool.type === 'drill' ? Math.max(0, d - tip) / Math.tan(half) : 0;
    const rc = Math.ceil(R / res), offs = [];
    for (let dj = -rc; dj <= rc; dj++) for (let di = -rc; di <= rc; di++) { const d = Math.hypot(di * res, dj * res); if (d <= R) offs.push([di, dj, prof(d)]); }
    const stamp = (x, y, z) => {
      const ci = Math.round((x - hm.minX) / res), cj = Math.round((y - hm.minY) / res);
      for (const [di, dj, pz] of offs) {
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
        const k = j * nx + i, v = z + pz;
        if (v < G[k]) G[k] = v;
      }
    };
    let prev = null;
    for (const m of r.moves) {
      if (m.t !== 'r' && prev && !m.dwell) {
        const L = Math.hypot(m.x - prev.x, m.y - prev.y, m.z - prev.z), n = Math.max(1, Math.ceil(L / (res * 0.7)));
        for (let k = 1; k <= n; k++) stamp(prev.x + ((m.x - prev.x) * k) / n, prev.y + ((m.y - prev.y) * k) / n, prev.z + ((m.z - prev.z) * k) / n);
      }
      prev = m;
    }
  }
  return G;
}

function genRough3d(op, t, P, h, stock, ctx) {
  const stl = +op.stockToLeave >= 0 ? +op.stockToLeave : 0.3;
  const { hm, T } = heightGrid(ctx, stock, t, stl, h.bottom);
  const bnd = boundaryPaths(op, t, stock, hm);
  // rest of earlier operations, or at least the shape of the stock (previous setup, solid blank)
  const rest = op.stockFrom === 'prevOps' ? restGrid(ctx, stock, hm) : stock.shape?.type === 'map' ? restGrid(ctx, stock, hm, false) : null;
  const ignore = Math.max(0, +(op.restIgnore ?? 0.1));
  // material at a level: stock outline, or what the previous operations left (thicker than "ignore")
  // lower end of the stock's top piece of material (stock from the previous setup: air under a skin)
  const sb = stock.shape?.type === 'map' && stock.shape.hm.hb ? (() => {
    const sh = stock.shape.hm, B = new Float32Array(hm.nx * hm.ny);
    for (let j = 0; j < hm.ny; j++) for (let i = 0; i < hm.nx; i++) {
      const ii = Math.round((hm.minX + i * hm.res - sh.minX) / sh.res), jj = Math.round((hm.minY + j * hm.res - sh.minY) / sh.res);
      B[j * hm.nx + i] = ii >= 0 && jj >= 0 && ii < sh.nx && jj < sh.ny ? sh.hb[jj * sh.nx + ii] : -Infinity;
    }
    return B;
  })() : null;
  const restAt = (z, zA) => (rest ? rasterPolys(hm, k => rest[k] > z + ignore && !(sb && sb[k] >= zA - 0.05)) : null);
  // rest machining: grid of the larger previous tool
  const Tprev = op.strategy === 'adaptive' && +op.restDia > t.dia ? heightGrid(ctx, stock, { type: 'flat', dia: +op.restDia }, stl, h.bottom).T : null;
  const so = t.dia * (+op.stepover || t.stepover);
  let lv = levels(h.top, h.bottom, +op.stepdown || t.stepdown);
  if (!lv.length) throw new Error('Kein Material zum Räumen');
  const minStep = Math.max(0, +op.minStepdown || 0), minAxial = Math.max(0, +op.minAxial || 0);
  // "Flachbereichserkennung": every flat area of the part gets a level of its own, so the stock to leave on it
  // is exact instead of whatever the level above happened to leave
  if (op.flatDetect) lv = flatLevels(lv, T, hm, h, t, minStep);
  const fine = +op.fineStep > 0 ? Math.max(+op.fineStep, minStep) : 0;
  let nFine = 0;
  const ceilH = SURF?.ceil && SURF.ceil.nx === hm.nx && SURF.ceil.ny === hm.ny ? SURF.ceil.h : null;
  const pad = t.dia / 2 + 1;
  const outer = [toC([[stock.minX - pad, stock.minY - pad], [stock.maxX + pad, stock.minY - pad], [stock.maxX + pad, stock.maxY + pad], [stock.minX - pad, stock.maxY + pad]])];
  // passes: every level, and where the stock is only a thin piece above it (a skin left by the previous
  // setup) an extra pass at the lower end of that piece – the skin is cut there, not at the full step depth
  const passes = [];
  {
    let zA = h.top;
    for (const z of lv) {
      if (rest && sb) {
        const zTop = zA;
        const depth = k => (sb[k] > z + 0.5 ? Math.floor(sb[k] * 2) / 2 : z);
        const bins = new Set();
        for (let k = 0; k < rest.length; k++) if (rest[k] > z + ignore && !(sb[k] >= zTop - 0.05)) bins.add(depth(k));
        const ds = [...bins].sort((a, b) => b - a), groups = [];
        for (const d of ds) { const gr = groups[groups.length - 1]; if (gr && (gr.hi - d <= 1.5 || groups.length >= 4)) gr.lo = d; else groups.push({ hi: d, lo: d }); }
        for (const gr of groups) passes.push({ z: gr.lo, zA: zTop, skin: gr.lo > z + 1e-9, pred: k => rest[k] > z + ignore && !(sb[k] >= zTop - 0.05) && depth(k) <= gr.hi + 1e-9 && depth(k) >= gr.lo - 1e-9 });
      } else passes.push({ z, zA });
      zA = z;
    }
  }
  const lastPs = passes[passes.length - 1];
  // one level (zone: only inside these areas); returns the area the tool reached, null when nothing was cut
  const cutPass = (ps, zone, zPrev) => {
    const z = ps.z;
    // "Minimaler axialer Eingriff": a level that would take off less than this is left to the next one
    if (minAxial > 0 && ps !== lastPs && !ps.pred && zPrev - z < minAxial - 1e-9) return false;
    const blocked = blockedAt(hm, T, z);
    let free = blocked.length ? clip(outer, blocked, 'ctDifference') : outer;
    if (bnd) free = clip(free, bnd, 'ctIntersection');
    if (zone) free = clip(free, zone, 'ctIntersection');
    // "Bodenflächen": beside the stock the levels know no floor – the tool centre stays over the stock
    if (SURF?.floor) free = clip(free, [toC([[hm.minX, hm.minY], [hm.minX + (hm.nx - 1) * hm.res, hm.minY], [hm.minX + (hm.nx - 1) * hm.res, hm.minY + (hm.ny - 1) * hm.res], [hm.minX, hm.minY + (hm.ny - 1) * hm.res]])], 'ctIntersection');
    // "Deckenflächen" of the face manager: nothing is cut where these faces lie at or below the level
    if (ceilH) {
      const okC = rasterPolys(hm, k => !(ceilH[k] > -Infinity) || ceilH[k] > z + 1e-6);
      free = okC.length ? clip(free, okC, 'ctIntersection') : [];
      if (!free.length) return null;
    }
    const restMat = ps.pred ? rasterPolys(hm, ps.pred) : restAt(z, ps.zA);
    if (rest && !restMat.length) return null;
    // "Luftschnitte reduzieren": only around material that is still there
    if (op.reduceAir || rest) {
      const near = offsetPaths(restMat || stockOutline(stock), t.dia / 2 + 0.5);
      free = near.length ? clip(free, near, 'ctIntersection') : free;
    }
    let cleaned = CL().Clipper.CleanPolygons(free, 0.02 * S);
    // "Kleine Bereiche ausschließen": areas the tool reaches that are narrower than this (with the tool) are left out
    if (+op.minRegion > 0) {
      const small = cleaned.filter(q => { if (!CL().Clipper.Orientation(q)) return false; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of q) { x0 = Math.min(x0, p.X); x1 = Math.max(x1, p.X); y0 = Math.min(y0, p.Y); y1 = Math.max(y1, p.Y); } return Math.max(x1 - x0, y1 - y0) / S + t.dia < +op.minRegion; });
      if (small.length) cleaned = clip(cleaned, small, 'ctDifference');
      if (!cleaned.length) return null;
    }
    // a thin skin (left by the previous setup) is faced off with wide passes instead of adaptive clearing
    let skinFace = false, zStart = zPrev;
    if (ps.pred) {
      // top of the material this pass cuts: the tool comes down in rapid only to just above it
      let top = -Infinity;
      for (let k = 0; k < rest.length; k++) if (rest[k] > top && ps.pred(k)) top = rest[k];
      zStart = Math.min(h.top, Math.max(zPrev, top));
      if (ps.skin && op.strategy === 'adaptive') skinFace = top - z <= Math.max(2, t.dia * 0.3);
    }
    if (op.strategy === 'adaptive' && !skinFace) {
      // material = the stock block (or what a bigger previous tool left); the part is excluded by the allowed region
      let material = restMat ? clip(stockOutline(stock), restMat, 'ctIntersection') : stockOutline(stock);
      if (Tprev) {
        // what the previous tool swept at this level = its free centre area grown by its radius
        const bp = blockedAt(hm, Tprev, z);
        const freePrev = bp.length ? clip(outer, bp, 'ctDifference') : outer;
        const swept = offsetPaths(freePrev, +op.restDia / 2 + 0.05);
        material = swept.length ? clip(material, swept, 'ctDifference') : material;
        // ignore slivers thinner than the stock allowance grid
        material = offsetPaths(offsetPaths(material, -hm.res), hm.res);
        if (!material.length) return null;
      }
      const opts = { predrill: (op.predrillPts || []).filter(q => Array.isArray(q)), noHelix: op.machineCavities === false, finishPass: !Tprev, z, zFrom: zStart + 0.5, tool: t, ae: t.dia * (+op.stepover || 0.1), rampDeg: +op.ramp || 2, climb: op.direction !== 'conventional', leadR: +op.adLeadR || 0, leadV: +op.adLeadV || 0, lift: +op.liftHeight || 0, both: !!op.bothWays, minCutRadius: +op.minCutRadius || 0, helixDia: +op.helixDia || 0, slotWidth: op.slotClear ? (+op.slotWidth > 0 ? +op.slotWidth : t.dia * 1.5) : 0, maxStay: +op.maxStayDown || 0, stayClear: +op.minStayClear || 0, stayLevel: op.stayLevel == null || op.stayLevel === '' ? 100 : +op.stayLevel, linkFeed: +op.linkFeedrate || 0, taperDeg: +op.rampTaper || 0, minRampDia: +op.minRampDia || 0, rampMaxStep: +op.rampMaxStep || 0, helixClear: +op.helixClear || 0 };
      if (!Tprev) adaptiveLevel(P, { allowed: cleaned, material, ...opts });
      else {
        // rest material is usually scattered (corners, holes): clear each zone on its own small grid
        for (const zone of offsetPaths(material, t.dia).filter(q => CL().Clipper.Orientation(q))) {
          const alw = clip(cleaned, [zone], 'ctIntersection'), mat = clip(material, [zone], 'ctIntersection');
          if (alw.length && mat.length) adaptiveLevel(P, { allowed: alw, material: mat, ...opts });
        }
      }
    } else {
      const sw = skinFace ? t.dia * 0.6 : so;
      const rings = [], Rsm = +op.smoothDev > 0 && !skinFace ? +op.smoothDev / (Math.SQRT2 - 1) : 0;
      let cur = cleaned;
      for (let guard = 0; cur.length && guard < 3000; guard++) {
        // "Glättungsabweichung": the corners of the inner rings are rounded (the ring along the wall stays exact)
        const sm = Rsm > 0 && guard > 0 ? offsetPaths(offsetPaths(cur, -Rsm), Rsm) : cur;
        rings.push((sm.length ? sm : cur).map(fromC));
        cur = offsetPaths(cur, -sw);
      }
      if (rings.length) clearRings(P, rings, [z], t, op, sw, zStart);
    }
    // "Feinzustellung": after a level the steps it left on sloping walls are taken off – a pass along the wall at
    // every fine level between this level and the one before, from the bottom up, only where the wall leans back
    if (fine > 0 && !ps.pred && zPrev - z > fine + 1e-6 && blocked.length) {
      const inner = offsetPaths(blocked, -0.05), inK = inner.length ? insidePaths(inner) : null, inBf = bnd ? insidePaths(bnd) : null, stp = sampleStep(hm);
      // the tool comes down where this level has cleared (beside the wall) and goes into the step sideways
      // (and a fine pass only runs where it joins what is cleared already: this level, then the fine levels below it –
      // a pocket whose floor lies between two levels is not cut into from the full material)
      const reachD = t.dia * 0.9;
      let done = cleaned, inFree = insidePaths(done), edge = done.flatMap(l => densify(fromC(l), stp, true)), reach = insidePaths(offsetPaths(done, reachD));
      const leadPt = p => {
        let q = null, bd = (t.dia * 2) ** 2;
        for (const e of edge) { const d = (e[0] - p[0]) ** 2 + (e[1] - p[1]) ** 2; if (d < bd) { bd = d; q = e; } }
        if (!q) return null;
        const L = Math.sqrt(bd), u = L > 1e-6 ? 0.1 / L : 0, q2 = [q[0] + (q[0] - p[0]) * u, q[1] + (q[1] - p[1]) * u];
        return inFree(q2[0], q2[1]) ? q2 : null;
      };
      for (let zf = z + fine; inK && zf < zPrev - 1e-6; zf += fine) {
        for (const loop of waterLoops(hm, T, zf, op.direction !== 'conventional')) {
          let cur = null;
          const runs = [];
          for (const [x, y] of densify(loop, stp, true)) { if (inK(x, y) && reach(x, y) && (!inBf || inBf(x, y)) && (!ceilH || !(ceilH[cellOf(hm, x, y)] <= zf))) (cur ||= []).push([x, y]); else { if (cur) runs.push(cur); cur = null; } }
          if (cur) runs.push(cur);
          for (const r of runs) {
            if (r.length < 2 || polyLen(r) < t.dia * 0.5) continue;
            const lp = leadPt(r[0]);
            if (lp) { P.plungeAt(lp[0], lp[1], zf, t.plunge); P.feed(r[0][0], r[0][1], zf, t.feed); } else P.plungeAt(r[0][0], r[0][1], zf, t.plunge);
            for (const [x, y] of r.slice(1)) P.feed(x, y, zf, t.feed);
            nFine++;
          }
        }
        P.retract();
        const bz = blockedAt(hm, T, zf), near = offsetPaths(done, reachD);
        const grown = near.length ? clip(bz.length ? clip(outer, bz, 'ctDifference') : outer, near, 'ctIntersection') : [];
        if (grown.length) { done = clip(done, grown, 'ctUnion'); inFree = insidePaths(done); edge = done.flatMap(l => densify(fromC(l), stp, true)); reach = insidePaths(offsetPaths(done, reachD)); }
      }
    }
    return cleaned;
  };
  if (!op.orderByArea) { let zp = h.top; for (const ps of passes) { if (cutPass(ps, null, zp) !== false) zp = ps.z; } }
  else {
    // "Nach Bereich sortieren": where a level falls apart into separate areas (pockets), each of them is taken
    // down to its floor before the next one begins
    const rec = (i, zone, zp) => {
      for (; i < passes.length; i++) {
        const cl = cutPass(passes[i], zone, zp), z = passes[i].z;
        const outs = cl ? cl.filter(q => CL().Clipper.Orientation(q)) : [];
        if (outs.length > 1) { for (const o of outs) { const part = offsetPaths(clip(cl, [o], 'ctIntersection'), so); if (part.length) rec(i + 1, zone ? clip(part, zone, 'ctIntersection') : part, z); } return; }
        if (cl !== false) zp = z;
      }
    };
    rec(0, null, h.top);
  }
}

function genParallel3d(op, t, P, h, stock, ctx) {
  const hm = ctx.heightmap();
  const stl = +op.stockToLeave || 0;
  const so = +op.stepoverMm || t.dia * (+op.stepover || 0.1);
  const step = Math.min(hm.res, 0.5);
  const ang = (((+op.angle || 0) % 180) + 180) % 180;
  const alongY = Math.abs(ang - 90) < 1e-6;
  const [a0, a1] = alongY ? [stock.minY, stock.maxY] : [stock.minX, stock.maxX];
  const [b0, b1] = alongY ? [stock.minX, stock.maxX] : [stock.minY, stock.maxY];
  const zAt = (a, b) => dropCutter(hm, alongY ? b : a, alongY ? a : b, growStl(t, stl), h.bottom - stl) + stl;
  const bndP = boundaryPaths(op, t, stock, hm);
  const upDn = op.upDown === 'up' || op.upDown === 'down' ? op.upDown : null;
  const Rfil = op.fillets && +op.filletR > 0 ? +op.filletR : 0;
  // the second set of passes of "Steile Bereiche bearbeiten": only where these passes climb steeply
  const tanS = op._steepOnly ? Math.tan(((+op.steepAngle > 0 ? Math.min(85, +op.steepAngle) : 45) * Math.PI) / 180) : 0;
  const pick = rs => { const o = tanS ? rs.flatMap(r => steepRuns(r, tanS)) : rs; return upDn ? o.flatMap(r => monoRuns(r, upDn === 'up')) : o; };
  // (a run inside a boundary: points every 0.5 mm again, rounded, thinned)
  const filRun = run => {
    const d = [run[0]];
    for (let i = 1; i < run.length; i++) { const a = run[i - 1], b = run[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5)); for (let k = 1; k <= n; k++) d.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n]); }
    const pr = filletProfile(d.map(q => [alongY ? q[1] : q[0], q[2]]), Rfil);
    return simplify3d(d.map((q, i) => [q[0], q[1], pr[i][1]]));
  };
  if (!alongY && ang > 1e-6) {
    // "Bearbeitungsrichtung" at any angle: straight lines across the stock, turned by the angle
    const th = (ang * Math.PI) / 180, c = Math.cos(th), s = Math.sin(th);
    const cx = (stock.minX + stock.maxX) / 2, cy = (stock.minY + stock.maxY) / 2, D = Math.hypot(stock.maxX - stock.minX, stock.maxY - stock.minY) / 2;
    const inB = bndP ? insidePaths(bndP) : null;
    const inside = (x, y) => x >= stock.minX - 1e-6 && x <= stock.maxX + 1e-6 && y >= stock.minY - 1e-6 && y <= stock.maxY + 1e-6 && (!inB || inB(x, y));
    const runs = [], n = Math.ceil(D / so);
    let rev = false;
    for (let i = -n; i <= n; i++) {
      const v = i * so, pts = [];
      for (let u = -D; u <= D + 1e-6; u += step) pts.push([cx + u * c - v * s, cy + u * s + v * c]);
      if (rev) pts.reverse();
      const rs = dropRuns(pts, hm, t, stl, h.bottom, inside);
      if (rs.length) { runs.push(...rs); rev = !rev; }
    }
    if (!runs.length) { if (tanS) return; throw new Error('Keine Bahnen im Bereich'); }
    const fil = run => {
      const d = [run[0]];
      for (let i = 1; i < run.length; i++) { const a = run[i - 1], b = run[i], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5)); for (let k = 1; k <= m; k++) d.push([a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m, a[2] + ((b[2] - a[2]) * k) / m]); }
      const pr = filletProfile(d.map(q => [q[0] * c + q[1] * s, q[2]]), Rfil);
      return simplify3d(d.map((q, i) => [q[0], q[1], pr[i][1]]));
    };
    const runsF = Rfil ? runs.map(fil) : runs;
    emitRuns(P, pick(runsF), t, hm, stl, h.bottom, upDn || tanS ? 0 : so * 1.5);
    return;
  }
  if (bndP) {
    // with a boundary: parallel passes as runs inside it
    const inside = insidePaths(bndP), runs = [];
    let rev = false;
    for (let b = b0; b <= b1 + 1e-6; b += so) {
      const pts = [];
      for (let a = a0; a <= a1 + 1e-6; a += step) pts.push(alongY ? [b, a] : [a, b]);
      if (rev) pts.reverse();
      rev = !rev;
      runs.push(...dropRuns(pts, hm, t, stl, h.bottom, inside));
    }
    if (!runs.length) { if (tanS) return; throw new Error('Keine Bahnen innerhalb der Begrenzung'); }
    const runsF = Rfil ? runs.map(filRun) : runs;
    emitRuns(P, pick(runsF), t, hm, stl, h.bottom, upDn || tanS ? 0 : so * 1.5);
    return;
  }
  const xy = (a, b) => (alongY ? [b, a] : [a, b]);
  const lines = [];
  for (let b = b0; b <= b1 + 1e-6; b += so) lines.push(Math.min(b, b1));
  let rev = false;
  for (const b of lines) {
    const pts = [];
    const n = Math.ceil((a1 - a0) / step);
    for (let k = 0; k <= n; k++) {
      const a = a0 + ((a1 - a0) * k) / n, z = zAt(a, b);
      // wall edges between two samples: extra points (in pass coordinates a, b)
      if (k) { const q = pts[pts.length - 1], ins = []; refineStep([q[0], 0, q[1]], [a, 0, z], u => zAt(u, b), ins); for (const m of ins) pts.push([m[0], m[2]]); }
      pts.push([a, z]);
    }
    if (Rfil) { const pr = filletProfile(pts, Rfil); for (let k = 0; k < pts.length; k++) pts[k] = pr[k]; }
    if (rev) pts.reverse();
    rev = !rev;
    // drop collinear points
    const simp = [pts[0]];
    for (let k = 1; k < pts.length - 1; k++) {
      const p0 = simp[simp.length - 1], p1 = pts[k], p2 = pts[k + 1];
      const cross = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
      if (Math.abs(cross) > 0.002 * Math.abs(p2[0] - p0[0] + 1e-9)) simp.push(p1);
    }
    simp.push(pts[pts.length - 1]);
    if (upDn || tanS) {
      // each climbing or falling piece (or each steep piece) on its own, lifted in between
      for (const piece of pick([simp.map(([a, z]) => [...xy(a, b), z])])) {
        P.plungeAt(piece[0][0], piece[0][1], piece[0][2], t.plunge);
        for (const q of piece.slice(1)) P.feed(q[0], q[1], q[2], t.feed);
        P.retract();
      }
      continue;
    }
    const [sx, sy] = xy(simp[0][0], b);
    if (!P.p) P.plungeAt(sx, sy, simp[0][1], t.plunge);
    else {
      // link along the boundary at a height that clears the model in between
      let zl = Math.max(P.p.z, simp[0][1]);
      for (let k = 0; k <= 8; k++) { const q = P.p.x + ((sx - P.p.x) * k) / 8, r = P.p.y + ((sy - P.p.y) * k) / 8; zl = Math.max(zl, dropCutter(hm, q, r, growStl(t, stl), h.bottom) + stl); }
      if (zl > P.p.z + 1e-6) P.feed(P.p.x, P.p.y, zl, t.feed);
      P.feed(sx, sy, zl, t.feed);
      if (simp[0][1] < zl - 1e-6) P.feed(sx, sy, simp[0][1], t.plunge);
    }
    for (const [a, z] of simp.slice(1)) { const [x, y] = xy(a, b); P.feed(x, y, z, t.feed); }
  }
  P.retract();
}

// ---------- more 3D strategies (Flach, Materialeinfahrt, Hohlkehle, Morph-Spirale, Leitkurven, Ecke, Fluss, Morph, Entgraten, Geodätisch) ----------
const opStl = op => +op.stockToLeave || 0;
const cellOf = (hm, x, y) => {
  const i = Math.round((x - hm.minX) / hm.res), j = Math.round((y - hm.minY) / hm.res);
  return i >= 0 && j >= 0 && i < hm.nx && j < hm.ny ? j * hm.nx + i : -1;
};
// slope (tan) of a height grid at a cell, Infinity at its edge to empty space
function gridSlope(hm, H, k) {
  const i = k % hm.nx, j = (k - i) / hm.nx;
  if (i < 1 || j < 1 || i >= hm.nx - 1 || j >= hm.ny - 1) return 0;
  const gx = (H[k + 1] - H[k - 1]) / (2 * hm.res), gy = (H[k + hm.nx] - H[k - hm.nx]) / (2 * hm.res);
  return Number.isFinite(gx) && Number.isFinite(gy) ? Math.hypot(gx, gy) : Infinity;
}
// 2D polyline with points every `step` mm
function densify(pts, step, closed = false) {
  const src = closed ? [...pts, pts[0]] : pts, out = [];
  for (let i = 0; i < src.length - 1; i++) {
    const a = src[i], b = src[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  out.push(src[src.length - 1]);
  return out;
}
const polyLen = pts => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
// n points evenly spaced along a polyline
function resample(pts, n) {
  const L = polyLen(pts), out = [];
  let i = 1, acc = 0;
  for (let k = 0; k < n; k++) {
    const d = (L * k) / Math.max(1, n - 1);
    while (i < pts.length - 1 && acc + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) < d) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); i++; }
    const a = pts[i - 1], b = pts[i], seg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = Math.min(1, Math.max(0, (d - acc) / seg));
    out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
  }
  return out;
}
// zig-zag lines across a box at an angle, as 2D point lists
function zigzag(stock, angleDeg, so, step) {
  const a = (angleDeg * Math.PI) / 180, d = [Math.cos(a), Math.sin(a)], n = [-d[1], d[0]];
  const cx = (stock.minX + stock.maxX) / 2, cy = (stock.minY + stock.maxY) / 2;
  const R = Math.hypot(stock.maxX - stock.minX, stock.maxY - stock.minY) / 2 + so;
  const lines = [];
  let rev = false;
  for (let s = -R; s <= R + 1e-6; s += so) {
    const pts = [];
    for (let u = -R; u <= R + 1e-6; u += step) {
      const x = cx + d[0] * u + n[0] * s, y = cy + d[1] * u + n[1] * s;
      if (x >= stock.minX - 1e-6 && x <= stock.maxX + 1e-6 && y >= stock.minY - 1e-6 && y <= stock.maxY + 1e-6) pts.push([x, y]);
    }
    if (pts.length < 2) continue;
    if (rev) pts.reverse();
    rev = !rev;
    lines.push(pts);
  }
  return lines;
}
// sketch curves of an operation (in setup coordinates), in the order they were chosen
function opCurves(op, project) {
  const sk = project.features.find(f => f.id === op.sketch && f.type === 'sketch');
  if (!sk) throw new Error('Keine Skizze mit Leitkurven gewählt');
  const X = sketchXY(sk);
  const ents = Array.isArray(op.entities) ? op.entities.map(id => sk.entities.find(e => e.id === id)).filter(Boolean) : sk.entities;
  return ents.flatMap(e => entityOutlines(e)).filter(o => o.pts.length >= 2).map(o => ({ pts: o.pts.map(X.tr), closed: o.closed }));
}

// Flach: only the flat areas (slope up to the limit), parallel passes at their exact height
function genFlat3d(op, t, P, h, stock, ctx) {
  const stl = opStl(op);
  const { hm, T } = heightGrid(ctx, stock, t, stl, -Infinity);
  const so = +op.stepoverMm || t.dia * 0.4, step = sampleStep(hm);
  const lim = Math.tan(((op.slope ?? 3) * Math.PI) / 180);
  const base = boundaryFn(op, t, stock, hm);
  const flat = (x, y) => { const k = cellOf(hm, x, y); return k >= 0 && base(x, y) && T[k] > -Infinity && gridSlope(hm, T, k) <= lim; };
  let runs;
  const flatRegion = () => CL().Clipper.CleanPolygons(offsetPaths(offsetPaths(rasterPolys(hm, k => T[k] > -Infinity && gridSlope(hm, T, k) <= lim && base(hm.minX + (k % hm.nx) * hm.res, hm.minY + Math.floor(k / hm.nx) * hm.res)), hm.res * 0.6), -hm.res * 1.2), hm.res * 0.3 * S);
  if (op.flatType === 'scallop') {
    // "Art der Bahnen: Versatz": rings following the outline of every flat area, each further in by the stepover
    runs = [];
    // "Spirale": the rings of an area become one path – the outline once round, then every turn drifts in to the
    // next ring, the innermost ring once round at the end. Where an area splits on the way in, each part gets
    // its own spiral.
    const spiral = region => {
      const levels = [];
      for (let guard = 0; region.length && guard < 2000; guard++) {
        levels.push(region.map(fromC).filter(p => p.length > 2).map(p => ({ poly: p, pts: densify(p, step, true).slice(0, -1), child: false })));
        region = offsetPaths(region, -so);
      }
      const near = (pts, q) => { let b = 0, bd = Infinity; for (let i = 0; i < pts.length; i++) { const d = (pts[i][0] - q[0]) ** 2 + (pts[i][1] - q[1]) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
      for (let k = 0; k < levels.length; k++) for (const first of levels[k]) {
        if (first.child) continue;
        const chain = [first];
        for (let q = k + 1; q < levels.length; q++) {
          // the ring one stepover further in: its points lie that far from the ring before (an island inside a hole of the area does not)
          const prev = chain[chain.length - 1].pts, lim2 = (so * 1.5 + step) ** 2, d2 = r => { const j = near(prev, r.pts[0]); return (prev[j][0] - r.pts[0][0]) ** 2 + (prev[j][1] - r.pts[0][1]) ** 2; };
          const next = levels[q].find(r => !r.child && d2(r) <= lim2);
          if (!next) break;
          next.child = true; chain.push(next);
        }
        let start = 0, path = [], whole = true;
        const loop = (pts, s) => { for (let i = 0; i <= pts.length; i++) path.push(pts[(s + i) % pts.length]); };
        const emit = () => { if (path.length > 1) runs.push(...dropRuns(path, hm, t, stl, h.bottom, flat)); path = []; };
        const reach = (so * 2 + step) ** 2;
        loop(chain[0].pts, 0);
        for (let c = 0; c + 1 < chain.length; c++) {
          const A = chain[c].pts, B = chain[c + 1].pts, m = A.length;
          let j = 0, close = false;
          for (let i = 1; i <= m; i++) {
            const p = A[(start + i) % m], f = i / m;
            j = near(B, p);
            // the next ring is only beside a part of this one (the area has split): there the path stays on its ring
            close = (B[j][0] - p[0]) ** 2 + (B[j][1] - p[1]) ** 2 <= reach;
            path.push(close ? [p[0] + (B[j][0] - p[0]) * f, p[1] + (B[j][1] - p[1]) * f] : p);
          }
          if (close) { start = j; whole = false; }
          else { emit(); loop(B, 0); start = 0; whole = true; } // no way across at the end of the turn: the next ring starts a path of its own
        }
        if (chain.length > 1 && !whole) loop(chain[chain.length - 1].pts, start);
        emit();
      }
    };
    const rings = region => {
      if (op.flatSpiral) return spiral(region);
      // "Glättungsabweichung": inner rings with rounded corners, at most this far off the sharp corner
      const Rsm = +op.smoothDev > 0 ? Math.min(so * 0.49, +op.smoothDev / (Math.SQRT2 - 1)) : 0;
      for (let guard = 0; region.length && guard < 2000; guard++) {
        const sm = Rsm > 0 && guard > 0 ? offsetPaths(offsetPaths(offsetPaths(offsetPaths(region, -Rsm), 2 * Rsm), -Rsm), 0) : region;
        for (const path of (sm.length ? sm : region).map(fromC)) if (path.length > 2) runs.push(...dropRuns(densify(path, step, true), hm, t, stl, h.bottom, flat));
        region = offsetPaths(region, -so);
      }
    };
    // "Schlichtdurchgang": the rings keep a finishing allowance off the outline, which is taken with one pass at the end
    const finAl = op.flatFinish ? (+op.flatFinishStock > 0 ? +op.flatFinishStock : Math.min(so * 0.5, 0.5)) : 0;
    if (!op.flatOpen && finAl) {
      const R0 = flatRegion();
      rings(offsetPaths(R0, -finAl));
      for (const path of R0.map(fromC)) if (path.length > 2) runs.push(...dropRuns(densify(path, step, true), hm, t, stl, h.bottom, flat));
    } else if (!op.flatOpen) rings(flatRegion());
    else {
      // "Offene Taschen optimieren": a flat area that has a wall on one side and is open on another gets passes
      // that follow the wall, each further away by the stepover; every pass runs out over the open edges and the
      // next one comes in from there – the area open to the outside first, the pass along the wall last. Areas
      // with walls all round, or with none at all, keep their rings.
      const n = hm.nx * hm.ny, lab = new Int32Array(n).fill(-1), isFlat = new Uint8Array(n);
      for (let k = 0; k < n; k++) if (T[k] > -Infinity && gridSlope(hm, T, k) <= lim && base(hm.minX + (k % hm.nx) * hm.res, hm.minY + Math.floor(k / hm.nx) * hm.res)) isFlat[k] = 1;
      const comps = [];
      for (let k0 = 0; k0 < n; k0++) {
        if (!isFlat[k0] || lab[k0] >= 0) continue;
        const id = comps.length, z = T[k0], stack = [k0];
        let cells = 0;
        lab[k0] = id;
        while (stack.length) {
          const k = stack.pop(), i = k % hm.nx, j = (k - i) / hm.nx;
          cells++;
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const ii = i + di, jj = j + dj;
            if (ii < 0 || jj < 0 || ii >= hm.nx || jj >= hm.ny) continue;
            const q = jj * hm.nx + ii;
            if (isFlat[q] && lab[q] < 0 && Math.abs(T[q] - z) < 0.02) { lab[q] = id; stack.push(q); }
          }
        }
        comps.push({ id, z, cells });
      }
      const tidy = r => CL().Clipper.CleanPolygons(offsetPaths(offsetPaths(r, hm.res * 0.6), -hm.res * 0.6), hm.res * 0.3 * S);
      const area = paths => paths.reduce((a, p) => a + Math.abs(CL().Clipper.Area(p)), 0) / (S * S);
      for (const c of comps.sort((a, b) => b.z - a.z)) {
        if (c.cells < 12) continue;
        const Ci = tidy(rasterPolys(hm, k => lab[k] === c.id));
        if (!Ci.length) continue;
        const rim = offsetPaths(Ci, hm.res * 3);
        // everything the cutter cannot enter at this height; the strip of it beside the area is the wall the passes follow
        const high = rasterPolys(hm, k => T[k] > c.z + 0.02), wall = clip(high, rim, 'ctIntersection');
        const low = clip(rasterPolys(hm, k => !(T[k] > c.z - 0.02)), rim, 'ctIntersection');
        if (area(wall) < hm.res * hm.res * 6 || area(low) < hm.res * hm.res * 6) { rings(Ci); continue; }
        const allowed = clip(offsetPaths(Ci, t.dia * 0.25 + hm.res), offsetPaths(high, hm.res * 0.5), 'ctDifference').map(fromC);
        const inA = q => allowed.reduce((m, l) => m + (pointInPoly(q, l) ? 1 : 0), 0) % 2 === 1;
        const passes = [];
        for (let k = 0; k < 2000; k++) {
          const made = [];
          for (const path of offsetPaths(wall, hm.res * 0.75 + k * so).map(fromC)) {
            if (path.length < 3) continue;
            const pts = densify(path, step, true), m = pts.length, ok = pts.map(inA);
            if (ok.every(Boolean)) { made.push([...pts, pts[0]].map(q => [q[0], q[1], c.z])); continue; }
            const start = ok.findIndex((v, i) => v && !ok[(i + m - 1) % m]);
            if (start < 0) continue;
            let cur = null;
            for (let s = 0; s < m; s++) {
              const i = (start + s) % m;
              if (ok[i]) (cur ||= []).push([pts[i][0], pts[i][1], c.z]);
              else if (cur) { made.push(cur); cur = null; }
            }
            if (cur) made.push(cur);
          }
          const keep = made.filter(r => polyLen(r) > t.dia * 0.25);
          if (!keep.length) break;
          passes.push(keep);
        }
        if (!passes.length) { rings(Ci); continue; }
        for (const p of passes.reverse()) runs.push(...p);
      }
    }
  } else runs = zigzag(stock, +op.angle || 0, so, step).flatMap(l => dropRuns(l, hm, t, stl, h.bottom, flat)).filter(r => polyLen(r) > t.dia * 0.25);
  // "Schlichtdurchgang am Umriss": after the lines once round the outline of every flat area
  if (op.flatFinish && op.flatType !== 'scallop' && runs.length) for (const path of flatRegion().map(fromC)) if (path.length > 2) runs.push(...dropRuns(densify(path, step, true), hm, t, stl, h.bottom, flat));
  if (!runs.length) throw new Error('Keine flachen Bereiche gefunden – Grenzwinkel erhöhen');
  // "Tiefenschnitte": the flat areas are taken down in several cuts, the upper ones first – every cut the same
  // passes, lifted by the stepdown (never above the top height)
  const nD = op.flatDepths ? Math.max(1, Math.min(50, Math.round(+op.flatSteps || 2))) : 1, sd = +op.flatStepdown > 0 ? +op.flatStepdown : 1;
  for (let k = nD - 1; k > 0; k--) {
    const up = runs.map(r => r.map(q => [q[0], q[1], q[2] + k * sd])).filter(r => r.every(q => q[2] <= h.top + 1e-6));
    if (up.length) emitRuns(P, up, t, hm, stl, h.bottom, 0);
  }
  emitRuns(P, runs, t, hm, stl, h.bottom, so * 1.5);
}

// waterline loops at one height (smoothed raster outline)
function waterLoops(hm, T, z, climb) {
  let blocked = blockedAt(hm, T, z);
  if (!blocked.length) return [];
  blocked = smoothBlocked(blocked, hm);
  return blocked.map(fromC).filter(l => l.length > 2).map(loop => {
    const isle = signedArea(loop) > 0;
    return (signedArea(loop) < 0) !== (climb === isle) ? loop.slice().reverse() : loop;
  });
}
// short link at a height that clears the model, else up and over (like emitRuns)
function linkTo(P, x, y, z, t, hm, stl, floor, hop) {
  if (P.p && P.p.z < P.clear - 1e-6 && Math.hypot(P.p.x - x, P.p.y - y) <= hop) {
    let zl = Math.max(P.p.z, z);
    for (let k = 1; k < 8; k++) zl = Math.max(zl, dropCutter(hm, P.p.x + ((x - P.p.x) * k) / 8, P.p.y + ((y - P.p.y) * k) / 8, growStl(t, stl), floor) + stl);
    if (zl > P.p.z + 1e-6) P.feed(P.p.x, P.p.y, zl, t.feed);
    P.feed(x, y, zl, t.transitionFeed ?? t.feed);
    if (z < zl - 1e-6) P.feed(x, y, z, t.plunge);
  } else P.plungeAt(x, y, z, t.plunge);
}

// Materialeinfahrt (Ramp): waterlines that descend continuously instead of stepping down
function genRamp3d(op, t, P, h, stock, ctx) {
  const stl = opStl(op);
  const { hm, T } = heightGrid(ctx, stock, t, stl, -Infinity);
  let lv = levels(h.top, h.bottom, +op.stepdown || 0.5);
  if (!lv.length) throw new Error('Keine Höhenstufen');
  if (op.flatDetect) lv = flatLevels(lv, T, hm, h, t);
  const climb = op.direction !== 'conventional';
  let zPrev = h.top, n = 0;
  lv.forEach((z, li) => {
    for (let loop of nearestOrder(waterLoops(hm, T, z, climb), l => l[0])) {
      if (P.p) loop = rotateNearest(loop, P.p);
      const L = loopLength(loop);
      if (L < 1e-6) continue;
      linkTo(P, loop[0][0], loop[0][1], zPrev, t, hm, stl, h.bottom, t.dia * 2);
      let walked = 0;
      for (let i = 1; i <= loop.length; i++) {
        const a = loop[i - 1], b = loop[i % loop.length];
        walked += Math.hypot(b[0] - a[0], b[1] - a[1]);
        P.feed(b[0], b[1], zPrev - (zPrev - z) * (walked / L), t.feed);
      }
      if (li === lv.length - 1) P.loopPass(loop, z, t.feed); // last level: one lap on height
      n++;
    }
    zPrev = z;
  });
  P.retract();
  if (!n) throw new Error('Keine Wände gefunden – Unterkante prüfen');
}

// one-pixel-wide centre lines of a grid mask (Zhang-Suen thinning) traced into polylines
function maskLines(hm, mask) {
  const { nx, ny } = hm, m = mask.slice();
  const at = (i, j) => (i >= 0 && j >= 0 && i < nx && j < ny ? m[j * nx + i] : 0);
  for (let changed = true, guard = 0; changed && guard < 200; guard++) {
    changed = false;
    for (const pass of [0, 1]) {
      const del = [];
      for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
        if (!m[j * nx + i]) continue;
        const p = [at(i, j - 1), at(i + 1, j - 1), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), at(i - 1, j + 1), at(i - 1, j), at(i - 1, j - 1)];
        const B = p.reduce((s, v) => s + v, 0);
        if (B < 2 || B > 6) continue;
        let A = 0;
        for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) A++;
        if (A !== 1) continue;
        if (pass === 0 ? p[0] * p[2] * p[4] || p[2] * p[4] * p[6] : p[0] * p[2] * p[6] || p[0] * p[4] * p[6]) continue;
        del.push(j * nx + i);
      }
      for (const k of del) m[k] = 0;
      if (del.length) changed = true;
    }
  }
  const nb = k => { const i = k % nx, j = (k - i) / nx, out = []; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if ((di || dj) && at(i + di, j + dj)) out.push((j + dj) * nx + i + di); return out; };
  const seen = new Uint8Array(nx * ny), lines = [];
  const trace = s => {
    const line = [s];
    seen[s] = 1;
    for (let cur = s; ;) {
      const next = nb(cur).find(q => !seen[q]);
      if (next == null) break;
      seen[next] = 1;
      line.push(next);
      cur = next;
    }
    return line;
  };
  const cells = [];
  for (let k = 0; k < nx * ny; k++) if (m[k]) cells.push(k);
  for (const k of cells) if (!seen[k] && nb(k).length === 1) lines.push(trace(k)); // open ends first
  for (const k of cells) if (!seen[k]) lines.push(trace(k));
  return lines.filter(l => l.length >= 3).map(l => l.map(k => [hm.minX + (k % nx) * hm.res, hm.minY + Math.floor(k / nx) * hm.res]));
}
// cells where the tool sits in a concave kink (it touches two surfaces at once)
function concaveMask(hm, T, minAngleDeg, K = 2) {
  const lim = Math.tan((minAngleDeg * Math.PI) / 180), mask = new Uint8Array(hm.nx * hm.ny);
  for (let j = K; j < hm.ny - K; j++) for (let i = K; i < hm.nx - K; i++) {
    const k = j * hm.nx + i, z = T[k];
    if (!(z > -Infinity)) continue;
    for (const [di, dj] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const a = T[k - K * (dj * hm.nx + di)], b = T[k + K * (dj * hm.nx + di)];
      if (!(a > -Infinity) || !(b > -Infinity)) continue;
      const d = K * hm.res * Math.hypot(di, dj);
      if ((a - z) / d + (b - z) / d > lim) { mask[k] = 1; break; }
    }
  }
  return mask;
}

// Hohlkehle (Pencil): one pass along every concave corner the tool can just fit into
function genPencil3d(op, t, P, h, stock, ctx) {
  const stl = opStl(op);
  const { hm, T } = heightGrid(ctx, stock, t, stl, -Infinity);
  // "Übermaß für die Erkennung": the kink is measured over a span wider by this amount, so fillets a little
  // larger than the tool (where it rolls through instead of sitting in a sharp corner) are found as well
  const over = +op.pencilOver > 0 ? +op.pencilOver : 0;
  const mask = concaveMask(hm, T, op.pencilAngle ?? 20, 2 + Math.min(40, Math.round(over / hm.res)));
  const step = sampleStep(hm);
  // "Anzahl der Querzustellungen": so many more passes on either side of each fillet line, each further out by
  // the stepover – the outermost first, the line in the fillet itself last
  const nSide = Math.max(0, Math.min(20, Math.round(+op.pencilPasses || 0))), soP = +op.stepoverMm > 0 ? +op.stepoverMm : t.dia * 0.1;
  const beside = (l, d) => {
    const n = l.length, out = [];
    for (let i = 0; i < n; i++) {
      const a = l[Math.max(0, i - 3)], b = l[Math.min(n - 1, i + 3)], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L > 1e-9) out.push([l[i][0] - ((b[1] - a[1]) / L) * d, l[i][1] + ((b[0] - a[0]) / L) * d]);
    }
    return out;
  };
  let runs = maskLines(hm, mask).flatMap(l0 => {
    const l = densify(l0, step), set = [];
    for (let k = nSide; k >= 1; k--) for (const sg of [1, -1]) { const q = beside(l, sg * k * soP); if (q.length > 1) set.push(q); }
    set.push(l);
    // "Reihenfolge: Von innen nach außen": the line in the fillet first, then the passes beside it outwards
    if (op.pencilOrder === 'inOut') set.reverse();
    return set.flatMap(q => dropRuns(q, hm, t, stl, h.bottom, () => true));
  });
  runs = runs.filter(r => polyLen(r) >= Math.max(1, t.dia * 0.5));
  if (!runs.length) throw new Error('Keine Hohlkehlen gefunden (Ecken größer als der Werkzeugradius?)');
  const ordered = nSide ? runs : nearestOrder(runs, r => r[0]);
  emitRuns(P, ordered, t, hm, stl, h.bottom, t.dia * 1.5);
}

// boundary polygon for spiral-like patterns: the stock or the part silhouette
function patternBoundary(op, t, stock, hm) {
  const bp = boundaryPaths(op, t, stock, hm);
  if (bp && op.boundary !== 'silhouette') return bp.map(fromC).sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)))[0];
  if (op.boundary === 'silhouette') {
    const sil = offsetPaths(rasterPolys(hm, k => hm.h[k] > -Infinity), t.dia / 2);
    if (sil.length) return sil.map(fromC).sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)))[0];
  }
  return [[stock.minX, stock.minY], [stock.maxX, stock.minY], [stock.maxX, stock.maxY], [stock.minX, stock.maxY]];
}

// Morph-Spirale: a spiral that takes on the shape of the boundary towards the outside
function genMorphSpiral3d(op, t, P, h, stock, ctx) {
  const hm = ctx.heightmap();
  const so = +op.stepoverMm || t.dia * 0.1, stl = opStl(op), step = sampleStep(hm);
  const B = patternBoundary(op, t, stock, hm);
  const cen = B.reduce((s, p) => [s[0] + p[0] / B.length, s[1] + p[1] / B.length], [0, 0]);
  const cx = op.cx != null && op.cx !== '' ? +op.cx : cen[0], cy = op.cy != null && op.cy !== '' ? +op.cy : cen[1];
  // distance from the centre to the boundary for 720 directions
  const NA = 720, Rt = new Float64Array(NA);
  for (let a = 0; a < NA; a++) {
    const th = (2 * Math.PI * a) / NA, dx = Math.cos(th), dy = Math.sin(th);
    let best = 0;
    for (let i = 0; i < B.length; i++) {
      const p = B[i], q = B[(i + 1) % B.length], ex = q[0] - p[0], ey = q[1] - p[1];
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const s = ((p[0] - cx) * ey - (p[1] - cy) * ex) / den, u = ((p[0] - cx) * dy - (p[1] - cy) * dx) / den;
      if (s > 0 && u >= 0 && u <= 1) best = Math.max(best, s);
    }
    Rt[a] = best;
  }
  const Rmax = Math.max(...Rt);
  if (!(Rmax > 0)) throw new Error('Mittelpunkt liegt außerhalb der Begrenzung');
  const laps = Math.max(1, Math.ceil(Rmax / so)), total = 2 * Math.PI * laps;
  const Rof = th => { const f = (((th / (2 * Math.PI)) % 1) + 1) % 1 * NA, a0 = Math.floor(f) % NA, a1 = (a0 + 1) % NA, w = f - Math.floor(f); return Rt[a0] * (1 - w) + Rt[a1] * w; };
  const pts = [];
  for (let th = 0; th <= total; ) {
    const s = th / total, av = op.spiralCw ? -th : th, r = s * Rof(av);
    pts.push([cx + r * Math.cos(av), cy + r * Math.sin(av)]);
    th += step / Math.max(r, step);
  }
  emitRuns(P, dropRuns(pts, hm, t, stl, h.bottom, () => true), t, hm, stl, h.bottom, so * 2);
}

// two guide curves, resampled to the same count and running the same way
function guidePair(op, project, step) {
  const cs = opCurves(op, project);
  if (cs.length < 2) throw new Error('Zwei Leitkurven in der Skizze auswählen');
  let A = cs[0].closed ? [...cs[0].pts, cs[0].pts[0]] : cs[0].pts, B = cs[1].closed ? [...cs[1].pts, cs[1].pts[0]] : cs[1].pts;
  const N = Math.max(40, Math.ceil(Math.max(polyLen(A), polyLen(B)) / step));
  A = resample(A, N); B = resample(B, N);
  const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  if (d(A[0], B[0]) + d(A[N - 1], B[N - 1]) > d(A[0], B[N - 1]) + d(A[N - 1], B[0])) B.reverse();
  return { A, B, N };
}
// Leitkurven-Blend: passes blend from the first guide curve into the second
function genBlend3d(op, t, P, h, stock, ctx, project) {
  const hm = ctx.heightmap();
  const so = +op.stepoverMm || t.dia * 0.1, stl = opStl(op), step = sampleStep(hm);
  const { A, B, N } = guidePair(op, project, step);
  const n = Math.max(1, Math.ceil(Math.max(...A.map((p, i) => Math.hypot(p[0] - B[i][0], p[1] - B[i][1]))) / so));
  const runs = [];
  // "Einfahrdurchgänge" / "Ausfahrdurchgänge": so many more passes before the first and after the second guide
  // curve, in the same spacing; those before start "Erste Höhe" above the model and come down to it step by step,
  // those after rise the same way
  const cnt = (on, v) => (on ? Math.max(1, Math.min(50, Math.round(+v || 1))) : 0);
  const nIn = cnt(op.blendIn, op.blendInCount), nOut = cnt(op.blendOut, op.blendOutCount);
  const hIn = Math.max(0, +op.blendInHeight || 0), hOut = Math.max(0, +op.blendOutHeight || 0);
  const closedG = Math.hypot(A[0][0] - A[N - 1][0], A[0][1] - A[N - 1][1]) < 1e-6 && Math.hypot(B[0][0] - B[N - 1][0], B[0][1] - B[N - 1][1]) < 1e-6;
  if (op.blendSpiral && closedG && !nIn && !nOut) {
    // "Spirale": between two closed guide curves the passes become one continuous path that moves over by the
    // stepover in every lap; a last lap lies on the second curve
    const line = [];
    for (let k = 0; k <= n; k++) for (let i = 0; i < N - 1; i++) { const s = Math.min(1, (k + i / (N - 1)) / n); line.push([A[i][0] * (1 - s) + B[i][0] * s, A[i][1] * (1 - s) + B[i][1] * s]); }
    line.push([B[0][0], B[0][1]]);
    emitRuns(P, dropRuns(densify(line, step), hm, t, stl, h.bottom, () => true), t, hm, stl, h.bottom, so * 2);
    return;
  }
  for (let k = -nIn; k <= n + nOut; k++) {
    const s = k / n, line = A.map((p, i) => [p[0] * (1 - s) + B[i][0] * s, p[1] * (1 - s) + B[i][1] * s]);
    if ((k + nIn) % 2) line.reverse();
    const lift = k < 0 ? (hIn * -k) / nIn : k > n ? (hOut * (k - n)) / nOut : 0;
    const made = dropRuns(densify(line, step), hm, t, stl, h.bottom, () => true);
    runs.push(...(lift ? made.map(r => r.map(q => [q[0], q[1], q[2] + lift])) : made));
  }
  emitRuns(P, runs, t, hm, stl, h.bottom, so * 2);
}
// Leitkurven-Morph: passes run across, from one guide curve to the other
function genGuideMorph3d(op, t, P, h, stock, ctx, project) {
  const hm = ctx.heightmap();
  const so = +op.stepoverMm || t.dia * 0.1, stl = opStl(op), step = sampleStep(hm);
  const { A, B, N } = guidePair(op, project, step);
  const M = Math.max(1, Math.ceil(Math.max(polyLen(A), polyLen(B)) / so));
  const Ar = resample(A, M + 1), Br = resample(B, M + 1);
  const runs = [];
  for (let j = 0; j <= M; j++) {
    const line = densify([Ar[j], Br[j]], step);
    if (j % 2) line.reverse();
    runs.push(...dropRuns(line, hm, t, stl, h.bottom, () => true));
  }
  emitRuns(P, runs, t, hm, stl, h.bottom, so * 2);
}

// Ecke: only what a bigger previous tool left in corners; shallow parts parallel, steep parts waterline
// Height of a tool's cutting edge above its tip at distance d from the axis.
function toolLift(tool, d) {
  const r = tool.dia / 2;
  if (tool.profile) {
    const pr = tool.profile, f = (Math.min(d, r) / r) * (pr.length - 1), k = Math.min(pr.length - 2, Math.floor(f)), w = f - k;
    return pr[k][1] * (1 - w) + pr[k + 1][1] * w;
  }
  if (tool.type === 'ball') return r - Math.sqrt(Math.max(0, r * r - d * d));
  if (tool.type === 'chamfer' || tool.type === 'drill') return Math.max(0, d - (tool.tip || 0) / 2) / Math.tan(((tool.angle || 90) / 2) * (Math.PI / 180));
  const cr = cornerOf(tool);
  return cr > 0 && d > r - cr ? cr - Math.sqrt(Math.max(0, cr * cr - (d - (r - cr)) * (d - (r - cr)))) : 0;
}
// Surface a tool leaves when its tip follows the grid T: lowest edge over all positions that reach the cell.
function machinedSurface(hm, T, tool, stl = 0) {
  // reach: half a cell beyond the radius, so both tools are measured alike on the grid
  const { nx, ny, res } = hm, R = tool.dia / 2 + res / 2, rc = Math.ceil(R / res);
  const offs = [];
  for (let dj = -rc; dj <= rc; dj++) for (let di = -rc; di <= rc; di++) {
    const d = Math.hypot(di, dj) * res;
    if (d <= R + 1e-9) offs.push([di, dj, toolLift(tool, Math.min(d, tool.dia / 2))]);
  }
  const M = new Float32Array(nx * ny);
  // beyond the grid (outside the stock): the tool position is dropped on the model directly – once per position
  // (every cell near the border asks for the same ones; without the memory a large tool took over a minute)
  const W = nx + 2 * rc, far = new Float32Array(W * (ny + 2 * rc)).fill(NaN), grown = growStl(tool, stl);
  const beyond = (ii, jj) => {
    const k = (jj + rc) * W + ii + rc;
    if (Number.isNaN(far[k])) far[k] = dropCutter(hm, hm.minX + ii * res, hm.minY + jj * res, grown, -Infinity) + stl;
    return far[k];
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let m = Infinity;
    for (const [di, dj, l] of offs) {
      const ii = i + di, jj = j + dj;
      const v = (ii < 0 || jj < 0 || ii >= nx || jj >= ny ? beyond(ii, jj) : T[jj * nx + ii]) + l;
      if (v < m) m = v;
    }
    M[j * nx + i] = m;
  }
  return M;
}

function genCorner3d(op, t, P, h, stock, ctx) {
  const stl = opStl(op);
  const { hm, T } = heightGrid(ctx, stock, t, stl, -Infinity);
  // reference: a tool of the library with its own shape (ball, flat, torus), or only a diameter with this tool's shape
  const lib = op.restTool ? (CUR?.project?.cam?.tools || []).find(x => x.id === op.restTool) : null;
  if (op.restTool && !lib) throw new Error('Referenzwerkzeug nicht mehr in der Werkzeugliste');
  const prev = lib ? +lib.dia : +op.restDia || t.dia * 2;
  if (!lib && prev <= t.dia) throw new Error('Referenzwerkzeug muss größer als das Werkzeug sein');
  const ref = lib ? { ...lib, type: toolBase(lib), kind: lib.kind || lib.type } : { ...t, dia: prev };
  if (lib && !['ball', 'flat'].includes(ref.type)) throw new Error('Als Referenz einen Kugel-, Schaft- oder Torusfräser wählen');
  const Tp = heightGrid(ctx, stock, ref, stl, -Infinity).T;
  const tol = +op.restTol || 0.02;
  // rest material = what the reference tool leaves standing minus what this tool leaves, both as machined
  // surfaces (not tool-centre heights: next to a vertical wall both cut the same, only their centres differ)
  const Mp = machinedSurface(hm, Tp, ref, stl), Ms = machinedSurface(hm, T, t, stl);
  let mask = new Uint8Array(hm.nx * hm.ny);
  // neither tool cuts below the part (+ stock to leave): compare what stands above it
  for (let k = 0; k < mask.length; k++) if (hm.h[k] > -Infinity && Math.max(Mp[k], hm.h[k] + stl) - Math.max(Ms[k], hm.h[k] + stl) > tol) mask[k] = 1;
  // tool centres within reach of the rest material, plus a little overlap into the area already finished
  // … and up to which height the rest material stands there: waterline passes above it would cut air along
  // a wall the reference tool has already finished
  const grow = Math.max(1, Math.round((t.dia * 0.75) / hm.res)), g2 = new Uint8Array(mask.length), restTop = new Float32Array(mask.length).fill(-Infinity);
  for (let j = 0; j < hm.ny; j++) for (let i = 0; i < hm.nx; i++) {
    const k0 = j * hm.nx + i;
    if (!mask[k0]) continue;
    for (let dj = -grow; dj <= grow; dj++) for (let di = -grow; di <= grow; di++) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= hm.nx || jj >= hm.ny) continue;
      const kk = jj * hm.nx + ii;
      g2[kk] = 1;
      if (Mp[k0] > restTop[kk]) restTop[kk] = Mp[k0];
    }
  }
  mask = g2;
  if (!mask.some(v => v)) throw new Error('Kein Restmaterial für dieses Referenzwerkzeug');
  const lim = Math.tan(((op.slope ?? 45) * Math.PI) / 180);
  const inB = boundaryFn(op, t, stock, hm);
  const inMask = (x, y, steep) => { const k = cellOf(hm, x, y); return k >= 0 && mask[k] && T[k] > -Infinity && inB(x, y) && (gridSlope(hm, T, k) > lim) === steep; };
  const so = +op.stepoverMm || t.dia * 0.1, step = sampleStep(hm);
  const runs = zigzag(stock, +op.angle || 0, so, step).flatMap(l => dropRuns(l, hm, t, stl, h.bottom, (x, y) => inMask(x, y, false)));
  const climb = op.direction !== 'conventional';
  for (const z of levels(h.top, h.bottom, +op.stepdown || so)) {
    for (const loop of waterLoops(hm, T, z, climb)) {
      let cur = null;
      for (const [x, y] of densify(loop, step, true)) {
        if (inMask(x, y, true) && z <= restTop[cellOf(hm, x, y)] + 1e-6) (cur ||= []).push([x, y, z]); else { if (cur?.length > 1) runs.push(cur); cur = null; }
      }
      if (cur?.length > 1) runs.push(cur);
    }
  }
  const keep = runs.filter(r => polyLen(r) > hm.res * 2);
  if (!keep.length) throw new Error('Kein Restmaterial für dieses Referenzwerkzeug');
  emitRuns(P, nearestOrder(keep, r => r[0]), t, hm, stl, h.bottom, so * 2);
}

// region of the picked faces (or closed sketch profiles) as Clipper paths
function regionPaths(op, project) {
  const g = opGeometry(op, project);
  return unionEvenOdd(g.regions.flatMap(r => [r.outer, ...r.holes]).map(toC));
}
// Fluss: passes along the main direction of the selected faces
function genFlow3d(op, t, P, h, stock, ctx, project) {
  const hm = ctx.heightmap();
  const so = +op.stepoverMm || t.dia * 0.1, stl = opStl(op), step = sampleStep(hm);
  const reg = regionPaths(op, project);
  if (!reg.length) throw new Error('Keine Fläche gewählt');
  const polys = reg.map(fromC), pts = polys.flat();
  // principal axis of the face outline
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of pts) { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
  const ang = op.flowAcross ? 0.5 * Math.atan2(2 * sxy, sxx - syy) + Math.PI / 2 : 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const inside = (x, y) => { let c = 0; for (const pl of polys) if (pointInPoly([x, y], pl)) c++; return c % 2 === 1; };
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const box = { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  const runs = zigzag(box, (ang * 180) / Math.PI, so, step).flatMap(l => dropRuns(l, hm, t, stl, h.bottom, inside));
  if (!runs.length) throw new Error('Die Fläche ist kleiner als der Bahnabstand');
  emitRuns(P, runs, t, hm, stl, h.bottom, so * 2);
}
// Flächen-Morph: passes morph from the face boundary towards its middle
function genMorph3d(op, t, P, h, stock, ctx, project) {
  const hm = ctx.heightmap();
  const so = +op.stepoverMm || t.dia * 0.1, stl = opStl(op), step = sampleStep(hm);
  let region = regionPaths(op, project);
  if (!region.length) throw new Error('Keine Fläche gewählt');
  const rings = [];
  for (let guard = 0; region.length && guard < 2000; guard++) {
    rings.push(region.map(fromC));
    region = offsetPaths(region, -so);
  }
  if (op.morphOutward) rings.reverse();
  const runs = [];
  for (const ring of rings) for (const loop of ring) runs.push(...dropRuns(densify(loop, step, true), hm, t, stl, h.bottom, () => true));
  emitRuns(P, runs, t, hm, stl, h.bottom, so * 1.5);
}

// Entgraten: along every sharp convex edge of the part that the tool can reach from above
function genDeburr3d(op, t, P, h, stock, ctx) {
  if (t.type !== 'ball' && t.type !== 'chamfer') throw new Error('Entgraten: Fasen-, Kugel- oder Lollipop-Fräser wählen');
  const vtool = t.type === 'chamfer';
  const hm = ctx.heightmap(), r = t.dia / 2, d0 = +op.depth || 0.2, stl = opStl(op);
  // "Kantenform": the same depth at every edge, or the same width of the chamfer – the depth then follows the angle
  // of the edge (a 90° edge: half the width)
  const wMode = op.deburrShape === 'width' && +op.deburrWidth > 0, vAng = new Map();
  const half = ((t.angle || 90) / 2) * (Math.PI / 180), cot = 1 / Math.tan(half), rt = (t.tip || 0) / 2;
  const minA = ((op.edgeAngle ?? 30) * Math.PI) / 180;
  const key = (x, y, z) => `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
  const V = new Map(), verts = [], edges = new Map();
  const vid = (x, y, z) => { const k = key(x, y, z); let i = V.get(k); if (i == null) { i = verts.length; V.set(k, i); verts.push([x, y, z]); } return i; };
  for (const b of ctx.bodies || []) {
    const pos = b.geometry.attributes.position, idx = b.geometry.index;
    const nt = idx ? idx.count / 3 : pos.count / 3;
    for (let f = 0; f < nt; f++) {
      const ids = [0, 1, 2].map(c => { const q = idx ? idx.getX(f * 3 + c) : f * 3 + c; return vid(pos.getX(q), pos.getY(q), pos.getZ(q)); });
      const [A, B, C] = ids.map(i => verts[i]);
      const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = Math.hypot(...n);
      if (L < 1e-12) continue;
      const nn = n.map(c => c / L), cen = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3];
      for (let e = 0; e < 3; e++) {
        const a = ids[e], c = ids[(e + 1) % 3], k = a < c ? `${a}_${c}` : `${c}_${a}`;
        (edges.get(k) || edges.set(k, []).get(k)).push({ n: nn, cen });
      }
    }
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const adj = new Map(), bis = new Map();
  for (const [k, fs] of edges) {
    if (fs.length !== 2) continue;
    const [f1, f2] = fs, ang = Math.acos(Math.max(-1, Math.min(1, dot(f1.n, f2.n))));
    if (ang < minA) continue;
    const [a, c] = k.split('_').map(Number), p = verts[a];
    if (dot([f2.cen[0] - p[0], f2.cen[1] - p[1], f2.cen[2] - p[2]], f1.n) > -1e-9) continue; // concave
    const nb = [f1.n[0] + f2.n[0], f1.n[1] + f2.n[1], f1.n[2] + f2.n[2]], L = Math.hypot(...nb);
    if (L < 1e-9 || nb[2] / L < 0.1) continue; // not reachable from above
    const b = nb.map(x => x / L);
    for (const [i, j] of [[a, c], [c, a]]) { (adj.get(i) || adj.set(i, []).get(i)).push(j); const s = bis.get(i) || [0, 0, 0]; bis.set(i, [s[0] + b[0], s[1] + b[1], s[2] + b[2]]); const q = vAng.get(i) || [0, 0]; vAng.set(i, [q[0] + ang, q[1] + 1]); }
  }
  if (!adj.size) throw new Error('Keine scharfen Außenkanten gefunden, die von oben erreichbar sind');
  const used = new Set(), ek = (i, j) => (i < j ? `${i}_${j}` : `${j}_${i}`), chains = [];
  for (const start of [...adj.keys()].sort((a, b) => adj.get(a).length - adj.get(b).length)) {
    for (const first of adj.get(start)) {
      if (used.has(ek(start, first))) continue;
      const ch = [start, first];
      used.add(ek(start, first));
      for (let cur = first, guard = 0; guard < 100000; guard++) {
        const nx = (adj.get(cur) || []).find(q => !used.has(ek(cur, q)));
        if (nx == null || adj.get(cur).length > 2) break;
        used.add(ek(cur, nx));
        ch.push(nx);
        cur = nx;
      }
      chains.push(ch);
    }
  }
  const step = sampleStep(hm), runs = [];
  for (const ch of chains) {
    const pts = [];
    for (const i of ch) {
      const p = verts[i], s = bis.get(i), L = Math.hypot(...s), b = s.map(x => x / L);
      let c, zt, expect;
      const va = vAng.get(i), d = wMode ? Math.min(r * 0.8, +op.deburrWidth / (2 * Math.tan(Math.max(0.2, (Math.PI - va[0] / va[1]) / 2)))) : d0;
      if (vtool) {
        // V tool, axis vertical: the cone flank passes through the point d inside the edge (along the bisector);
        // the axis stands outside the edge by the tip radius, so the tip never touches the lower face
        const bh = Math.hypot(b[0], b[1]), hx = bh > 0.05 ? b[0] / bh : 0, hy = bh > 0.05 ? b[1] / bh : 0;
        const sOut = bh > 0.05 ? rt + 0.02 : 0;
        const ax = [p[0] + hx * sOut, p[1] + hy * sOut];
        const q = [p[0] - b[0] * d, p[1] - b[1] * d, p[2] - b[2] * d];
        const rq = Math.hypot(q[0] - ax[0], q[1] - ax[1]);
        if (rq > r - 0.05) { if (pts.length > 1) runs.push(pts.splice(0)); else pts.length = 0; continue; }
        zt = q[2] - Math.max(0, rq - rt) * cot;
        c = [ax[0], ax[1], zt];
        expect = d * bh * cot + d * Math.abs(b[2]) + 0.05;
      } else {
        c = [p[0] + b[0] * (r - d), p[1] + b[1] * (r - d), p[2] + b[2] * (r - d)];
        zt = c[2] - r;
        expect = 2 * d + 0.2;
      }
      // never deeper than the depth below the safe drop position (protects other faces)
      const zs = dropCutter(hm, c[0], c[1], growStl(t, stl), -Infinity) + stl;
      if (zs - zt > expect) { if (pts.length > 1) runs.push(pts.splice(0)); else pts.length = 0; continue; }
      pts.push([c[0], c[1], zt]);
    }
    if (pts.length > 1) runs.push(pts);
  }
  let keep = runs.map(r2 => simplify3d(r2)).filter(r2 => r2.length > 1);
  if (!keep.length) throw new Error('Keine Kante ohne Kollision erreichbar');
  // "Tangentiale Verlängerung": an open edge is run on past both ends, as far as the tool stays clear of the part
  const ext = +op.tanExt > 0 ? +op.tanExt : 0;
  if (ext > 0) keep = keep.map(r2 => {
    const a = r2[0], b = r2[r2.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6) return r2;
    const grow = (end, from) => {
      const dv = [end[0] - from[0], end[1] - from[1], end[2] - from[2]], L = Math.hypot(...dv), out = [];
      if (L < 1e-9) return out;
      for (let s = Math.min(step, ext); s <= ext + 1e-9; s += step) {
        const q = [end[0] + (dv[0] / L) * s, end[1] + (dv[1] / L) * s, end[2] + (dv[2] / L) * s];
        if (dropCutter(hm, q[0], q[1], growStl(t, stl), -Infinity) + stl > q[2] + 0.02) break;
        out.push(q);
      }
      return out;
    };
    return [...grow(a, r2[1]).reverse(), ...r2, ...grow(b, r2[r2.length - 2])];
  });
  // "Richtung umkehren": every edge the other way round
  if (op.deburrReverse) keep = keep.map(r2 => r2.slice().reverse());
  emitRuns(P, nearestOrder(keep, r2 => r2[0]), t, hm, stl, h.bottom, step * 4);
}

// Geodätische Linie: passes at constant distance measured on the surface from the guide curves
function genGeodesic3d(op, t, P, h, stock, ctx, project) {
  const stl = opStl(op);
  const { hm, T } = heightGrid(ctx, stock, t, stl, h.bottom);
  const { nx, ny, res } = hm;
  const so = +op.stepoverMm || t.dia * 0.1, step = sampleStep(hm);
  const inside = boundaryFn(op, t, stock, hm);
  const D = new Float64Array(nx * ny).fill(Infinity);
  const heap = [];
  const push = (k, d) => { heap.push([d, k]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  // seeds: the guide curves of the sketch, else the outline of the machining area
  const seeds = [];
  if (op.sketch) for (const c of opCurves(op, project)) for (const [x, y] of densify(c.pts, res / 2, c.closed)) { const k = cellOf(hm, x, y); if (k >= 0) seeds.push(k); }
  else for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, x = hm.minX + i * res, y = hm.minY + j * res; if (inside(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([di, dj]) => !inside(x + di * res, y + dj * res))) seeds.push(k); }
  if (!seeds.length) throw new Error('Keine Leitkurve im Bearbeitungsbereich');
  for (const k of seeds) if (D[k] > 0) { D[k] = 0; push(k, 0); }
  const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (heap.length) {
    const [d, k] = pop();
    if (d > D[k]) continue;
    const i = k % nx, j = (k - i) / nx;
    for (const [di, dj] of NB) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
      const q = jj * nx + ii;
      if (!inside(hm.minX + ii * res, hm.minY + jj * res)) continue;
      const nd = d + Math.hypot(di * res, dj * res, T[q] - T[k]);
      if (nd < D[q]) { D[q] = nd; push(q, nd); }
    }
  }
  let maxD = 0;
  for (const v of D) if (v < Infinity && v > maxD) maxD = v;
  // "Spitzen an Schnittpunkten entfernen": where passes coming from two sides meet, a ridge is left between the
  // last two of them – one more pass runs along every such line (the cells no neighbour across lies further away)
  let ridge = null;
  if (op.geoRidges) {
    ridge = new Uint8Array(nx * ny);
    const lim = res * 0.25, fin = q => D[q] < Infinity;
    for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i, d = D[k];
      if (!(d < Infinity) || d < so * 0.75) continue;
      for (const [a, b] of [[k - 1, k + 1], [k - nx, k + nx], [k - nx - 1, k + nx + 1], [k - nx + 1, k + nx - 1]]) if (fin(a) && fin(b) && d > D[a] + lim && d > D[b] + lim) { ridge[k] = 1; break; }
    }
  }
  // "Querzustellungsrichtung umkehren": the passes are counted from the far side towards the guide curve
  if (op.geoReverse) for (let k = 0; k < D.length; k++) if (D[k] < Infinity) D[k] = maxD - D[k];
  // "Anzahl der Bahnen begrenzen": only so many passes, counted from the guide curve (or the outline)
  const nL = Math.min(op.limitPasses && +op.maxPasses >= 1 ? Math.round(+op.maxPasses) : Infinity, Math.max(0, Math.ceil((maxD - so / 2) / so)));
  const lev = m => so / 2 + m * so;
  // marching squares for all levels in one pass: every cell adds its crossing segments to the levels that
  // pass between its lowest and highest corner (was: one full scan of the grid per level)
  const segsByL = Array.from({ length: nL }, () => []);
  const v = [0, 0, 0, 0], C = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const k = j * nx + i;
    v[0] = D[k]; v[1] = D[k + 1]; v[2] = D[k + 1 + nx]; v[3] = D[k + nx];
    if (!(v[0] < Infinity && v[1] < Infinity && v[2] < Infinity && v[3] < Infinity)) continue;
    const lo = Math.min(v[0], v[1], v[2], v[3]), hi = Math.max(v[0], v[1], v[2], v[3]);
    for (let m = Math.max(0, Math.ceil((lo - so / 2) / so)); m < nL; m++) {
      const L = lev(m);
      if (L > hi) break;
      const cut = [];
      for (let e = 0; e < 4; e++) {
        const a = v[e], b = v[(e + 1) % 4];
        if ((a < L) !== (b < L)) { const u = (L - a) / (b - a), p = C[e], q = C[(e + 1) % 4]; cut.push([hm.minX + (i + p[0] + (q[0] - p[0]) * u) * res, hm.minY + (j + p[1] + (q[1] - p[1]) * u) * res]); }
      }
      if (cut.length === 2) segsByL[m].push(cut); else if (cut.length === 4) segsByL[m].push([cut[0], cut[1]], [cut[2], cut[3]]);
    }
  }
  const minR = +op.minCutRadius > 0 ? +op.minCutRadius : 0;
  // the crossing segments of one level joined to lines
  const chain = segs => {
    const lines = [];
    const kk = p => `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`, ends = new Map();
    segs.forEach((sg, i) => { for (const p of sg) { const key = kk(p); let l = ends.get(key); if (!l) ends.set(key, (l = [])); l.push(i); } });
    const used = new Uint8Array(segs.length);
    for (let s0 = 0; s0 < segs.length; s0++) {
      if (used[s0]) continue;
      used[s0] = 1;
      // grow both ways; the backward half is collected reversed and joined at the end (no unshift)
      const fwd = [segs[s0][0], segs[s0][1]], bwd = [];
      for (const back of [false, true]) {
        for (;;) {
          const tip = back ? (bwd.length ? bwd[bwd.length - 1] : fwd[0]) : fwd[fwd.length - 1];
          const tk = kk(tip);
          const nxt = (ends.get(tk) || []).find(q => !used[q]);
          if (nxt == null) break;
          used[nxt] = 1;
          const sg = segs[nxt], other = kk(sg[0]) === tk ? sg[1] : sg[0];
          (back ? bwd : fwd).push(other);
        }
      }
      let line = bwd.reverse().concat(fwd);
      // "Minimaler Schneidradius": closed passes do not turn tighter than this (corners rounded both ways)
      if (minR > 0 && line.length > 3 && Math.hypot(line[0][0] - line[line.length - 1][0], line[0][1] - line[line.length - 1][1]) < 1e-3) {
        const o = offsetPaths(offsetPaths(offsetPaths([toC(line.slice(0, -1))], -minR), 2 * minR), -minR).map(fromC).filter(l => l.length > 2);
        for (const l of o) lines.push([...l, l[0]]);
        continue;
      }
      if (polyLen(line) > res * 2) lines.push(line);
    }
    return lines;
  };
  const drop = pts => dropRuns(pts, hm, t, stl, h.bottom, inside);
  const linesByL = segsByL.map(chain);
  const runs = [], levelEnd = [];
  if (op.geoSpiral) {
    // "Spirale": closed passes that lie one stepover apart are joined to one path – during each turn the tool
    // moves over to the next pass, so it never stops to step over. Open passes stay as they are.
    const isRing = l => l.length > 3 && Math.hypot(l[0][0] - l[l.length - 1][0], l[0][1] - l[l.length - 1][1]) < 1e-3;
    const lv = linesByL.map(ls => ls.map(l => (isRing(l) ? { pts: densify(l, step).slice(0, -1), child: false } : { open: l })));
    const near = (pts, q) => { let b = 0, bd = Infinity; for (let i = 0; i < pts.length; i++) { const d = (pts[i][0] - q[0]) ** 2 + (pts[i][1] - q[1]) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
    const reach = (so * 2.5 + step) ** 2;
    for (let k = 0; k < lv.length; k++) for (const first of lv[k]) {
      if (first.open) { runs.push(...drop(densify(first.open, step))); continue; }
      if (first.child) continue;
      const rings = [first];
      for (let q = k + 1; q < lv.length; q++) {
        const prev = rings[rings.length - 1].pts;
        const next = lv[q].find(r => r.pts && !r.child && (() => { const j = near(prev, r.pts[0]); return (prev[j][0] - r.pts[0][0]) ** 2 + (prev[j][1] - r.pts[0][1]) ** 2 <= reach; })());
        if (!next) break;
        next.child = true; rings.push(next);
      }
      let start = 0, path = [], whole = true;
      const loop = (pts, s0) => { for (let i = 0; i <= pts.length; i++) path.push(pts[(s0 + i) % pts.length]); };
      const emit = () => { if (path.length > 1) runs.push(...drop(path)); path = []; };
      loop(rings[0].pts, 0);
      for (let c = 0; c + 1 < rings.length; c++) {
        const R0 = rings[c].pts, R1 = rings[c + 1].pts, m = R0.length;
        let j = 0, close = false;
        for (let i = 1; i <= m; i++) {
          const p = R0[(start + i) % m], u = i / m;
          j = near(R1, p);
          close = (R1[j][0] - p[0]) ** 2 + (R1[j][1] - p[1]) ** 2 <= reach;
          path.push(close ? [p[0] + (R1[j][0] - p[0]) * u, p[1] + (R1[j][1] - p[1]) * u] : p);
        }
        if (close) { start = j; whole = false; }
        else { emit(); loop(R1, 0); start = 0; whole = true; }
      }
      if (rings.length > 1 && !whole) loop(rings[rings.length - 1].pts, start);
      emit();
    }
  } else for (const lines of linesByL) {
    for (const line of lines) runs.push(...drop(densify(line, step)));
    levelEnd.push(runs.length);
  }
  // "Schnitte an Begrenzungen": one more pass along the edge of the machining area, where the passes end
  const edge = [];
  if (op.geoBoundary) {
    const segs = [], fin = k => (D[k] < Infinity ? 1 : 0);
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const k = j * nx + i, w = [fin(k), fin(k + 1), fin(k + 1 + nx), fin(k + nx)], n = w[0] + w[1] + w[2] + w[3];
      if (n === 0 || n === 4) continue;
      const cut = [];
      for (let e = 0; e < 4; e++) if (w[e] !== w[(e + 1) % 4]) { const p = C[e], q = C[(e + 1) % 4]; cut.push([hm.minX + (i + (p[0] + q[0]) / 2) * res, hm.minY + (j + (p[1] + q[1]) / 2) * res]); }
      if (cut.length === 2) segs.push(cut); else if (cut.length === 4) segs.push([cut[0], cut[1]], [cut[2], cut[3]]);
    }
    // half a cell inside the edge: the points are pulled onto the nearest cell that belongs to the area
    for (const line of chain(segs)) edge.push(...dropRuns(densify(line, step), hm, t, stl, h.bottom, () => true));
  }
  if (ridge) for (const l of maskLines(hm, ridge)) if (polyLen(l) > so) edge.push(...dropRuns(densify(l, step), hm, t, stl, h.bottom, () => true));
  if (!runs.length && !edge.length) throw new Error('Keine Bahnen – Bahnabstand oder Bereich prüfen');
  // level by level (reversed stepover direction, or "Nach Bereich sortieren" off): the order of the levels is
  // kept, nearest first within a level. Else one area after the other, always the nearest pass next.
  const byLevel = !op.geoSpiral && (op.geoReverse || op.geoByArea === false);
  const ordered = op.geoSpiral ? runs : byLevel ? levelEnd.flatMap((e, m) => nearestOrder(runs.slice(m ? levelEnd[m - 1] : 0, e), r => r[0])) : nearestOrder(runs, r => r[0]);
  emitRuns(P, [...ordered, ...nearestOrder(edge, r => r[0])], t, hm, stl, h.bottom, so * 2);
}

// ---------- driver ----------
// 4-axis simultaneous milling: the rotary axis A lies along the setup X axis through the centre of the stock
// (cylinder stock: its axis). A ball end mill stays radial to the axis (tool along machine Z, A turns the part)
// and follows the part as a helix ('helix') or as lines along X ('line'). The surface is sampled as a radius
// map r(x, θ); the ball centre is lifted until no sampled surface point lies inside the ball (+ allowance).
// Moves carry the part-frame tip position (x, y, z) and the machine values: a (degrees, continuous), my, mz.
function genRotary(op, t, stock, ctx, h, project) {
  const ball = t.type === 'ball';
  if (!ball && t.type !== 'flat') throw new Error('4-Achs-Bearbeitung braucht einen Kugel- oder Schaftfräser');
  const sh = stock.shape?.type === 'cyl' && stock.shape.axis === 'x' ? stock.shape : null;
  const cy = sh ? sh.cu : (stock.minY + stock.maxY) / 2, cz = sh ? sh.cv : (stock.bottom + stock.top) / 2;
  const Rs = sh ? sh.r : Math.hypot((stock.maxY - stock.minY) / 2, (stock.top - stock.bottom) / 2);
  const R = (+t.dia || 6) / 2, stl = +op.stockToLeave || 0, Re = R + stl;
  const num = (v, d) => (v != null && v !== '' && Number.isFinite(+v) ? +v : d);
  const x0 = num(op.xStart, stock.minX), x1 = num(op.xEnd, stock.maxX);
  if (!(x1 > x0)) throw new Error('Bereich X: Ende muss größer als Start sein');
  // radius map of the part
  const bvhs = ctx.bodies.map(b => new MeshBVH(b.geometry));
  // The map: cells of dx along X and dt around the axis; a cell holds the largest radius of the part anywhere in
  // it and counts for its whole width. Step sizes come from the tolerance (the arc is measured on the stock): a
  // wall stands off by up to one cell. (A step taken from the circumference alone gave 4° on a Ø 5 mm part –
  // 0.17 mm –, and point samples let a ball dip in between them.) Roughing leaves stock anyway and stays coarse.
  let arc = Math.min(0.5, Math.max(0.02, 2 * (+op.tolerance || 0.01), op.type === 'rotaryRough' ? Math.max(0.1, stl / 2) : 0));
  let dx = Math.max(0.05, Math.min(R / 3, 0.5, 2.5 * arc));
  // (large parts: not more than about 1.5 million cells)
  { const cells = ((x1 - x0 + 2 * Re) / dx) * ((2 * Math.PI * Rs) / arc); if (cells > 1.5e6) { const k = Math.sqrt(cells / 1.5e6); arc *= k; dx = Math.min(0.5, dx * k); } }
  const xa = x0 - Re, nx = Math.ceil((x1 - x0 + 2 * Re) / dx) + 1;
  const nt = Math.min(2880, Math.max(180, Math.ceil((2 * Math.PI * Rs) / arc))), dt = (2 * Math.PI) / nt;
  const rm = new Float32Array(nx * nt), rBig = Rs + 20;
  {
    // rays at the corners of the cells: over a flat facet the radius is largest on its border, so the corners of
    // a cell and the edges of the mesh inside it see every crest
    const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3()), cr = new Float32Array((nx + 1) * nt);
    for (let i = 0; i <= nx; i++) for (let j = 0; j < nt; j++) {
      const th = (j - 0.5) * dt, uy = Math.sin(th), uz = Math.cos(th);
      ray.origin.set(xa + (i - 0.5) * dx, cy + uy * rBig, cz + uz * rBig);
      ray.direction.set(0, -uy, -uz);
      let best = 0;
      for (const b of bvhs) { const hit = b.raycastFirst(ray, THREE.DoubleSide); if (hit) best = Math.max(best, rBig - hit.distance); }
      cr[i * nt + j] = best;
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nt; j++) { const j1 = (j + 1) % nt; rm[i * nt + j] = Math.max(cr[i * nt + j], cr[i * nt + j1], cr[(i + 1) * nt + j], cr[(i + 1) * nt + j1]); }
    const A3 = new THREE.Vector3(), B3 = new THREE.Vector3(), P3 = new THREE.Vector3();
    const put = p => {
      const i = Math.round((p.x - xa) / dx);
      if (i < 0 || i >= nx) return;
      const y = p.y - cy, z = p.z - cz, r = Math.hypot(y, z), j = ((Math.round(Math.atan2(y, z) / dt) % nt) + nt) % nt;
      if (r > rm[i * nt + j]) rm[i * nt + j] = r;
    };
    for (const b of ctx.bodies) {
      const pos = b.geometry.attributes.position, idx = b.geometry.index, n = idx ? idx.count : pos.count;
      const V = (k, out) => out.fromBufferAttribute(pos, idx ? idx.getX(k) : k);
      for (let t3 = 0; t3 < n; t3 += 3) for (let e = 0; e < 3; e++) {
        V(t3 + e, A3); V(t3 + ((e + 1) % 3), B3);
        if (Math.max(A3.x, B3.x) < xa - dx || Math.min(A3.x, B3.x) > xa + nx * dx) continue;
        // (steps short enough for both the X cells and the arc of a θ cell at that radius)
        const rr = Math.max(Math.hypot(A3.y - cy, A3.z - cz), Math.hypot(B3.y - cy, B3.z - cz));
        const k = Math.min(4000, Math.ceil(A3.distanceTo(B3) / Math.max(1e-3, 0.5 * Math.min(dx, rr * dt))) || 1);
        for (let q = 0; q <= k; q++) put(P3.lerpVectors(A3, B3, q / k));
      }
    }
  }
  const rm0 = rm;
  const jr = Math.ceil(Math.asin(Math.min(1, Re / Math.max(Re, 0.5 * Rs))) / dt) + 1;
  // tool tip radius at (x, θ): ball centre as low as possible without a surface point inside the ball;
  // flat end: every surface point under the tool's circle lies below the end face.
  // A cell stands for the material on its whole ray, from the axis out to its radius: beside a wall that runs
  // towards the axis the tool's side meets the wall further in, where the same width spans a wider angle (the
  // foot of the wall, at √rest / sin D from the axis) – not only the top edge counts.
  const tip = (x, th) => {
    let rc = ball ? Re : 0;
    const i0 = Math.max(0, Math.floor((x - Re - xa) / dx)), i1 = Math.min(nx - 1, Math.ceil((x + Re - xa) / dx));
    const jc = Math.round(th / dt);
    for (let i = i0; i <= i1; i++) {
      // (the nearest point of the cell: half a cell closer than its middle, along X and around the axis)
      const ddx = Math.max(0, Math.abs(xa + i * dx - x) - dx / 2), rest = Re * Re - ddx * ddx;
      if (rest <= 0) continue;
      for (let jj = jc - jr; jj <= jc + jr; jj++) {
        const r = rm[i * nt + (((jj % nt) + nt) % nt)];
        if (!(r > 0)) continue;
        const D = Math.max(0, Math.abs(jj * dt - th) - dt / 2), c = Math.cos(D), s = Math.sin(D);
        const q = rest - r * r * s * s;
        if (c <= 0) continue;
        // (how far out the ray stays inside the tool's width)
        const foot = s > 1e-9 ? Math.sqrt(rest) / s : Infinity;
        const v = ball ? (q >= 0 ? Math.max(r * c + Math.sqrt(q), Math.min(foot, r / c)) : foot) : Math.min(r, foot) * c + stl;
        if (v > rc) rc = v;
      }
    }
    return ball ? rc - R : rc;
  };
  const moves = [];
  const at = (t0, x, deg, rho, f) => {
    const th = (deg * Math.PI) / 180;
    const m = { t: t0, x, y: cy + rho * Math.sin(th), z: cz + rho * Math.cos(th), a: deg, my: cy, mz: cz + rho };
    if (t0 !== 'r') m.f = f;
    moves.push(m);
  };
  at.last = () => moves[moves.length - 1];
  const rSafe = Math.max(Rs + 2, h.safe - cz), rClear = Rs + 2;
  const aStep = Math.max(0.2, num(op.angleStep, 3));
  const step = Math.max(0.05, num(op.stepoverMm, R * 0.4));
  at('r', x0, 0, rSafe); at('r', x0, 0, rClear);
  let last = 0;
  if (op.type === 'rotaryWrap') {
    last = wrapCurves(op, t, project, { cy, cz, Rs, R, xa, dx, nx, nt, dt, rm0, at, rClear, x0 });
  } else if (op.type === 'rotaryRough') {
    // roughing: layers from the stock surface inwards, each one helix at max(layer radius, finished tip +
    // allowance), alternating along X; the next layer is entered radially where the last one ended
    const ap = Math.max(0.1, num(op.stepdown, t.stepdown || 1));
    let minTip = Infinity;
    for (let x = x0; x <= x1 + 1e-9; x += Math.max(dx, 1)) for (let d = 0; d < 360; d += 5) minTip = Math.min(minTip, tip(x, (d * Math.PI) / 180));
    const n = Math.ceil((((x1 - x0) / step) * 360) / aStep), adv = (step * aStep) / 360;
    let deg = 0;
    for (let rl = Rs - ap, layer = 0; layer < 500; rl -= ap, layer++) {
      const r = Math.max(rl, minTip), fwd = layer % 2 === 0;
      for (let k = 0; k <= n; k++) {
        const x = fwd ? Math.min(x1, x0 + adv * k) : Math.max(x0, x1 - adv * k);
        at('f', x, deg, Math.max(r, tip(x, ((deg % 360) * Math.PI) / 180)), k === 0 ? t.plunge : t.feed);
        if (k < n) deg += aStep;
      }
      if (r <= minTip + 1e-6) break;
    }
    last = deg;
  } else if (op.pattern === 'rings') {
    // "Rotationskontur": one full turn around the axis at each position along X, like contour passes at
    // levels along the axis; from ring to ring the tool follows the surface along X
    const n = Math.max(1, Math.ceil((x1 - x0) / step)), na = Math.ceil(360 / aStep), rad = d => ((((d % 360) + 360) % 360) * Math.PI) / 180;
    let deg = 0;
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n, sgn = op.bothWays && k % 2 ? -1 : 1;
      if (k === 0) at('f', x, deg, tip(x, 0), t.plunge);
      else {
        const xp = x0 + ((x1 - x0) * (k - 1)) / n, m = Math.max(1, Math.ceil((x - xp) / Math.max(dx, 0.5)));
        for (let q = 1; q <= m; q++) { const xx = xp + ((x - xp) * q) / m; at('f', xx, deg, tip(xx, rad(deg)), t.feed); }
      }
      for (let q = 1; q <= na; q++) { deg += (sgn * 360) / na; at('f', x, deg, tip(x, rad(deg)), t.feed); }
    }
    last = deg;
  } else if ((op.pattern || 'helix') === 'helix') {
    // one revolution per stepover along X
    const n = Math.ceil((((x1 - x0) / step) * 360) / aStep);
    for (let k = 0; k <= n; k++) {
      const deg = k * aStep, x = Math.min(x1, x0 + (step * deg) / 360);
      at('f', x, deg, tip(x, ((deg % 360) * Math.PI) / 180), k === 0 ? t.plunge : t.feed);
      last = deg;
    }
  } else {
    // lines along X, the part turned by the stepover (arc length on the stock) between them
    const dA = Math.max(aStep / 4, ((step / Math.max(1, Rs)) * 180) / Math.PI), nl = Math.ceil(360 / dA);
    const sx = Math.max(dx, 0.5);
    for (let l = 0; l < nl; l++) {
      const deg = (l * 360) / nl, th = (deg * Math.PI) / 180, fwd = l % 2 === 0;
      if (l > 0) {
        // over to the next line around the axis, following the surface
        const prev = (((l - 1) * 360) / nl), xe = fwd ? x0 : x1;
        for (let d = prev + aStep; d < deg - 1e-9; d += aStep) at('f', xe, d, tip(xe, (d * Math.PI) / 180), t.feed);
      }
      const nn = Math.ceil((x1 - x0) / sx);
      for (let k = 0; k <= nn; k++) { const x = fwd ? x0 + ((x1 - x0) * k) / nn : x1 - ((x1 - x0) * k) / nn; at('f', x, deg, tip(x, th), l === 0 && k === 0 ? t.plunge : t.feed); }
      last = deg;
    }
  }
  const p = moves[moves.length - 1];
  at('f', p.x, last, rClear, t.feed);
  at('r', p.x, last, rSafe);
  // back to an A position equal to 0° (multiple of 360°) at the safe radius
  at('r', p.x, Math.round(last / 360) * 360, rSafe);
  return { moves, heights: h, tool: t, rotary: { y: cy, z: cz, r: Rs }, ...stats(moves, ctx.rapid) };
}

// Wrap sketch curves onto the cylinder: the sketch plane lies parallel to the A axis (normal (0, sin φ, cos φ) in
// the setup frame); X stays X, the distance s across the axis becomes the angle φ + s / Rw (arc length on the wrap
// diameter). Cut at a fixed depth below the part surface (radius map), in depth steps; open curves back and forth.
function wrapCurves(op, t, project, W) {
  const { cy, cz, Rs, R, xa, dx, nx, nt, dt, rm0, at, rClear } = W;
  const sk = project?.features.find(f => f.id === op.sketch && f.type === 'sketch');
  if (!sk) throw new Error('Keine Skizze als Geometrie gewählt');
  const b = basis(sk);
  const n = b.n.clone().transformDirection(T), o = b.o.clone().applyMatrix4(T);
  if (Math.abs(n.x) > 0.02) throw new Error('Die Skizze muss parallel zur A-Achse (X des Setups) liegen');
  // the side of the axis the sketch looks at
  if ((o.y - cy) * n.y + (o.z - cz) * n.z < -1e-6) n.negate();
  const phi = Math.atan2(n.y, n.z), cp = Math.cos(phi), sp = Math.sin(phi);
  const curves = sk.entities
    .filter(e => !e.cons && (!Array.isArray(op.entities) || op.entities.includes(e.id)))
    .flatMap(e => entityOutlines(e))
    .filter(c => c.pts.length >= 2)
    .map(c => {
      const pts = c.pts.map(([u, v]) => { const p = toWorld(b, u, v).applyMatrix4(T); return [p.x, (p.y - cy) * cp - (p.z - cz) * sp]; });
      return { pts: c.closed ? [...pts, pts[0]] : pts, closed: c.closed };
    });
  if (!curves.length) throw new Error('Keine Kurven ausgewählt');
  // reference surface at (x, θ): the highest part radius within the tool radius + 1 mm around the point, so an
  // engraving that is already modelled (Prägen) is measured from the surface next to it, not from its floor
  const wr = R + 1, wi = Math.max(0, Math.ceil(wr / dx));
  const surf = (x, th) => {
    const ic = Math.round((x - xa) / dx), jc = Math.round(th / dt), wj = Math.min(nt >> 2, Math.ceil(wr / Math.max(0.05, 0.6 * Rs * dt)));
    let m = 0;
    for (let i = Math.max(0, ic - wi); i <= Math.min(nx - 1, ic + wi); i++) for (let j = jc - wj; j <= jc + wj; j++) m = Math.max(m, rm0[i * nt + (((j % nt) + nt) % nt)]);
    return m;
  };
  // wrap radius: given, or the mean part radius under the curves
  let Rw = +op.wrapDia > 0 ? +op.wrapDia / 2 : Rs;
  if (!(+op.wrapDia > 0)) for (let it = 0; it < 2; it++) {
    let sum = 0, cnt = 0;
    for (const c of curves) for (const [x, s] of c.pts) { const r = surf(x, phi + s / Rw); if (r > 0) { sum += r; cnt++; } }
    if (cnt) Rw = sum / cnt;
  }
  const depth = Math.max(0.01, +op.depth || 0.5), sd = +op.stepdown > 0 ? +op.stepdown : depth;
  const lv = [];
  for (let d = Math.min(sd, depth); ; d = Math.min(depth, d + sd)) { lv.push(d); if (d >= depth - 1e-9) break; }
  const seg = Math.max(0.05, Math.min(0.5, (+t.dia || 2) / 4));
  // nearest curve next (start point, compared by x and arc length); open curves may run backwards
  const order = [], left = curves.slice();
  let px = W.x0, ps = 0;
  while (left.length) {
    let bi = 0, bd = Infinity, rev = false;
    left.forEach((c, i) => {
      const a = c.pts[0], e = c.pts[c.pts.length - 1];
      const da = Math.hypot(a[0] - px, a[1] - ps), de = Math.hypot(e[0] - px, e[1] - ps);
      if (da < bd) { bd = da; bi = i; rev = false; }
      if (!c.closed && de < bd) { bd = de; bi = i; rev = true; }
    });
    const c = left.splice(bi, 1)[0];
    const pts = rev ? c.pts.slice().reverse() : c.pts;
    order.push({ pts, closed: c.closed });
    [px, ps] = pts[pts.length - 1];
  }
  let deg = 0;
  for (const c of order) {
    // densify: at most `seg` along X and around the surface
    const q = [c.pts[0]];
    for (let i = 1; i < c.pts.length; i++) {
      const [ax, as] = c.pts[i - 1], [bx, bs] = c.pts[i], k = Math.max(1, Math.ceil(Math.hypot(bx - ax, bs - as) / seg));
      for (let m = 1; m <= k; m++) q.push([ax + ((bx - ax) * m) / k, as + ((bs - as) * m) / k]);
    }
    // A of the first point: the turn nearest to where A is now (no needless full turns)
    const d0 = ((phi + q[0][1] / Rw) * 180) / Math.PI, off = Math.round((deg - d0) / 360) * 360;
    const pos = q.map(([x, s]) => { const th = phi + s / Rw, r = surf(x, th); return { x, deg: (th * 180) / Math.PI + off, r: r > 0 ? r : Rw }; });
    at('r', pos[0].x, pos[0].deg, rClear);
    lv.forEach((d, li) => {
      const seq = !c.closed && li % 2 ? pos.slice().reverse() : pos;
      seq.forEach((p, k) => at('f', p.x, p.deg, Math.max(0, p.r - d), k === 0 ? t.plunge : t.feed));
    });
    const e = at.last();
    at('f', e.x, e.a, rClear, t.feed);
    deg = e.a;
  }
  return deg;
}

function stats(moves, rapid = RAPID_FEED) {
  let len = 0, time = 0;
  for (let i = 1; i < moves.length; i++) {
    const a = moves[i - 1], b = moves[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    len += d;
    time += b.dwell ? b.dwell : (d / (b.t === 'r' ? rapid : b.f)) * 60;
  }
  return { length: len, time };
}

// ---------- probing: work offset from the part (touch probe cycles in the post) ----------
export const PROBE_MODES = { z: 'Z-Fläche (Höhe)', bore: 'Bohrung (Mitte X/Y)', boss: 'Zapfen (Mitte X/Y)', rectOut: 'Rechteck außen (Mitte X/Y)', rectIn: 'Rechtecktasche innen (Mitte X/Y)', surface: 'Fläche prüfen (mehrere Punkte in Z)' };
function genProbe(op, t, P, project) {
  const g = opGeometry(op, project);
  const mode = op.probeMode || 'z';
  let res;
  if (mode === 'bore' || mode === 'boss') {
    const it = g.items.find(i => i.e.type === 'circle');
    if (!it) throw new Error(mode === 'bore' ? 'Bohrung wählen (Zylinderfläche oder Kreis)' : 'Zapfen wählen (Zylinderfläche oder Kreis)');
    const [cx, cy] = g.X.tr([+it.e.cx, +it.e.cy]);
    res = { mode, x: cx, y: cy, z: g.X.z, dia: 2 * +it.e.r };
  } else {
    const pts = g.items.flatMap(i => i.poly);
    if (!pts.length) throw new Error('Fläche wählen');
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    res = { mode, x: (minX + maxX) / 2, y: (minY + maxY) / 2, z: g.X.z, w: maxX - minX, l: maxY - minY };
    // Z probing: the point must lie on the face (not in a hole of it)
    if (mode === 'z' && !g.regions.some(r => pointInPoly([res.x, res.y], r.outer) && !r.holes.some(hh => pointInPoly([res.x, res.y], hh)))) {
      const o = g.regions[0].outer;
      res.x = (o[0][0] * 2 + o[1][0] + o[o.length - 1][0]) / 4;
      res.y = (o[0][1] * 2 + o[1][1] + o[o.length - 1][1]) / 4;
    }
  }
  if (mode === 'surface') {
    // "Fläche prüfen": points spread over the chosen face, each measured in Z against the tolerance
    const want = Math.max(1, Math.min(100, Math.round(+op.probePoints || 4))), edge = Math.max(0, +op.probeEdge >= 0 && op.probeEdge !== '' && op.probeEdge != null ? +op.probeEdge : 3);
    const on = q => g.regions.some(r => pointInPoly(q, r.outer) && !r.holes.some(hh => pointInPoly(q, hh)));
    const clear = q => [[edge, 0], [-edge, 0], [0, edge], [0, -edge]].every(([dx, dy]) => on([q[0] + dx, q[1] + dy]));
    const xs = g.regions.flatMap(r => r.outer.map(q => q[0])), ys = g.regions.flatMap(r => r.outer.map(q => q[1]));
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    let pts = [];
    // a finer grid until enough points lie on the face
    for (let n = Math.ceil(Math.sqrt(want)); n <= 40 && pts.length < want; n++) {
      pts = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const q = [x0 + ((x1 - x0) * (i + 0.5)) / n, y0 + ((y1 - y0) * ((j % 2 ? n - 1 - i : i) + 0.5)) / n];
        const p = [x0 + ((x1 - x0) * ((j % 2 ? n - 1 - i : i) + 0.5)) / n, y0 + ((y1 - y0) * (j + 0.5)) / n];
        void q;
        if (on(p) && clear(p)) pts.push(p);
      }
    }
    if (!pts.length) throw new Error('Fläche prüfen: kein Messpunkt auf der Fläche – Randabstand verkleinern');
    // evenly thinned to the wanted number, in the order of the rows (zigzag)
    if (pts.length > want) pts = Array.from({ length: want }, (_, k) => pts[Math.round((k * (pts.length - 1)) / Math.max(1, want - 1))]);
    if (op.probeReverse) pts.reverse();
    res.points = pts.map(([x, y]) => ({ x, y }));
    res.x = pts[0][0]; res.y = pts[0][1];
    if (op.probeUse !== 'check') throw new Error('Fläche prüfen misst gegen eine Toleranz – Verwendung „Maß prüfen“ wählen');
  }
  const depth = Math.max(0, +op.probeDepth || 0);
  res.zMeas = mode === 'z' || mode === 'surface' ? res.z : res.z - (depth || 3);
  res.clearance = Math.max(0.5, +op.probeClear || 5);
  if (op.probeUse === 'check') {
    const up = Number.isFinite(+op.probeTolUp) && op.probeTolUp !== '' && op.probeTolUp != null ? +op.probeTolUp : 0.05;
    const low = Number.isFinite(+op.probeTolLow) && op.probeTolLow !== '' && op.probeTolLow != null ? +op.probeTolLow : -0.05;
    if (!(up > low)) throw new Error('Prüfen: die obere Toleranz muss über der unteren liegen');
    res.check = { up, low, stop: op.probeStop !== false };
  }
  // shown path only: above the point, down to the safety distance, back (the cycle does the probing)
  for (const q of res.points || [res]) {
    P.rapid(q.x, q.y, P.safe);
    P.rapid(q.x, q.y, res.z + res.clearance);
    P.rapid(q.x, q.y, P.safe);
  }
  return { probe: res };
}

// Drops the points of plain feed moves that lie on the straight line between their neighbours (offset rings and
// heightmap passes come with many of them): the path stays the same within tol, the program gets shorter and
// the machine does not have to chew through blocks of a few hundredths. Points on arcs stay (their sag is far
// above tol), so arc fitting in the post still finds them. Moves with compensation, leads, dwell or rotary
// values are left alone.
const LEAN_KEYS = new Set(['t', 'x', 'y', 'z', 'f']);
const isPlainFeed = m => { if (m.t !== 'f') return false; for (const k in m) if (!LEAN_KEYS.has(k)) return false; return true; };
const LEAN_ROUGH = ['rough3d', 'adaptive3d', 'pocket3d', 'adaptive', 'plunge3d'];
// Keeps the feed moves that lie between the heights lo and hi; where moves fall away the tool lifts to the
// retract height, goes over and comes down again at the plunge feed.
export function trimMoves(moves, lo, hi, zClear, plunge, ok = null) {
  const out = [], inR = m => (ok ? ok(m) : m.z >= lo - 1e-6 && m.z <= hi + 1e-6), same = (a, b) => a && b && Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6 && Math.abs(a.z - b.z) < 1e-6;
  let pos = null, cur = null, skipped = false;
  for (const m of moves) {
    if (!Number.isFinite(m.x)) { out.push(m); continue; }
    if (m.t !== 'f') {
      if (!skipped) { out.push(m); pos = m; }
      cur = m;
      continue;
    }
    if (cur && inR(cur) && inR(m)) {
      if (skipped && !same(pos, cur)) {
        if (pos) { out.push({ t: 'r', x: pos.x, y: pos.y, z: Math.max(zClear, pos.z) }); out.push({ t: 'r', x: cur.x, y: cur.y, z: Math.max(zClear, pos.z) }); }
        else out.push({ t: 'r', x: cur.x, y: cur.y, z: zClear });
        out.push({ t: 'f', x: cur.x, y: cur.y, z: cur.z, f: plunge });
      }
      skipped = false;
      out.push(m);
      pos = m;
    } else skipped = true;
    cur = m;
  }
  if (skipped && pos && cur) out.push({ t: 'r', x: pos.x, y: pos.y, z: Math.max(cur.z, pos.z) });
  return out;
}
// "Durchgänge löschen": a pass is a stretch of cutting moves that starts after a rapid or with a plunge straight
// down (a new depth), counted from 1. The passes in `skip` are left out; where one is missing the tool lifts to
// zClear and comes down again at the start of the next pass. → { moves, count }
export function dropPasses(moves, skip, zClear) {
  const out = [];
  let n = 0, inF = false, gone = false, pos = null, prev = null, flat = false;
  for (const m of moves) {
    if (!Number.isFinite(m.x)) { out.push(m); continue; }
    if (m.t === 'f') {
      const down = prev && Math.abs(m.x - prev.x) < 1e-6 && Math.abs(m.y - prev.y) < 1e-6 && m.z < prev.z - 1e-6;
      if (!inF || (down && flat)) { n++; inF = true; flat = false; }
      if (!down) flat = true;
      prev = m;
      if (skip.has(n)) { gone = true; continue; }
      if (gone && pos) { out.push({ t: 'r', x: pos.x, y: pos.y, z: Math.max(zClear, pos.z) }); out.push({ t: 'r', x: m.x, y: m.y, z: Math.max(zClear, pos.z) }); }
      gone = false;
    } else {
      inF = false; flat = false; prev = m;
      if (gone && pos) out.push({ t: 'r', x: pos.x, y: pos.y, z: Math.max(zClear, pos.z) });
      gone = false;
    }
    out.push(m);
    pos = m;
  }
  if (gone && pos) out.push({ t: 'r', x: pos.x, y: pos.y, z: Math.max(zClear, pos.z) });
  return { moves: out, count: n };
}
// "1-3, 7" → the set of these numbers
export function parsePassList(s) {
  const set = new Set();
  for (const part of String(s ?? '').split(/[,; ]+/)) {
    const m = part.match(/^([0-9]+)(?:-([0-9]+))?$/);
    if (!m) continue;
    for (let k = +m[1]; k <= Math.min(+(m[2] ?? m[1]), +m[1] + 5000); k++) set.add(k);
  }
  return set;
}
export function leanMoves(moves, tol = 0.0005) {
  const n = moves.length;
  if (n < 3) return moves;
  const keep = new Uint8Array(n).fill(1);
  const tol2 = tol * tol;
  let i = 1;
  while (i < n) {
    if (!isPlainFeed(moves[i])) { i++; continue; }
    let j = i;
    while (j + 1 < n && isPlainFeed(moves[j + 1]) && moves[j + 1].f === moves[i].f) j++;
    // chain: the point before the run, then the run; Douglas-Peucker between its ends
    if (j > i && Number.isFinite(moves[i - 1].x)) {
      for (let k = i; k < j; k++) keep[k] = 0;
      // a point where the tool turns back on its own line (peck, back and forth) lies on the chord and would be
      // dropped: such points stay, and the run is simplified between them
      const stack = [];
      let from = i - 1;
      for (let k = i; k < j; k++) {
        const p = moves[k - 1], q = moves[k], r = moves[k + 1], ax = q.x - p.x, ay = q.y - p.y, az = q.z - p.z, bx = r.x - q.x, by = r.y - q.y, bz = r.z - q.z;
        if (ax * bx + ay * by + az * bz < 0 && ax * ax + ay * ay + az * az > tol2 && bx * bx + by * by + bz * bz > tol2) { keep[k] = 1; stack.push([from, k]); from = k; }
      }
      stack.push([from, j]);
      while (stack.length) {
        const [a, b] = stack.pop();
        if (b - a < 2) continue;
        const A = moves[a], B = moves[b], ux = B.x - A.x, uy = B.y - A.y, uz = B.z - A.z, L2 = ux * ux + uy * uy + uz * uz;
        let worst = -1, wd = tol2;
        for (let k = a + 1; k < b; k++) {
          const q = moves[k], vx = q.x - A.x, vy = q.y - A.y, vz = q.z - A.z;
          const u = L2 > 1e-18 ? Math.max(0, Math.min(1, (vx * ux + vy * uy + vz * uz) / L2)) : 0;
          const dx = vx - u * ux, dy = vy - u * uy, dz = vz - u * uz, d = dx * dx + dy * dy + dz * dz;
          if (d > wd) { wd = d; worst = k; }
        }
        if (worst >= 0) { keep[worst] = 1; stack.push([a, worst], [worst, b]); }
      }
    }
    i = j + 1;
  }
  return moves.filter((_, k) => keep[k]);
}

export function manualResult(op) {
  const kind = op.manualKind in MANUAL_KINDS ? op.manualKind : 'comment';
  const sec = kind === 'dwell' ? Math.max(0, +op.manualSec || 0) : 0;
  const text = String(op.manualText ?? '').trim();
  if ((kind === 'comment' || kind === 'code' || kind === 'message' || kind === 'alarm') && !text) throw new Error(kind === 'code' ? 'NC-Code eintragen' : 'Text eintragen');
  if (MANUAL_MACHINE.includes(kind) && !text) throw new Error('NC-Code der Maschine für diese Funktion eintragen (steht im Handbuch der Maschine)');
  if (kind === 'callProg' && !text) throw new Error('Name oder Nummer des Programms eintragen');
  if (kind === 'dwell' && !(sec > 0)) throw new Error('Verweilzeit in Sekunden eintragen');
  const num = v => (v != null && v !== '' && Number.isFinite(+v) ? +v : null);
  const vals = MANUAL_HANDLING.includes(kind) ? { z: num(op.manualZ), f: num(op.manualF), s: op.manualStop ? 0 : num(op.manualS), dwell: num(op.manualDwell) } : null;
  if (vals) for (const m of text.matchAll(/\{(z|f|s|dwell)\}/g)) if (vals[m[1]] == null) throw new Error('Im NC-Code steht ein Platzhalter ohne Wert: ' + '{' + m[1] + '}');
  return { moves: [], manual: { kind, text, sec, ...(vals ? { vals } : {}) }, length: 0, time: sec + (vals?.dwell > 0 ? vals.dwell : 0) };
}

// ISO fit of an operation: the radial stock that puts the diameter into the middle of the tolerance zone
export const FIT_OPS = ['contour', 'pocket', 'bore', 'circular'];
export function fitOffset(op, project) {
  if (!op.fit || !FIT_OPS.includes(op.type)) return null;
  const f = parseFit(op.fit);
  if (!f) throw new Error(`Passung „${op.fit}“ unbekannt (z. B. H7 für Bohrungen, g6 für Wellen)`);
  const inside = op.type === 'contour' ? op.side === 'inside' : true;
  if (f.hole !== inside) throw new Error(`Passung ${f.cls}: ${f.hole ? 'Großbuchstaben gelten für Bohrungen – für einen Zapfen Kleinbuchstaben (g6, h6)' : 'Kleinbuchstaben gelten für Wellen – für eine Bohrung Großbuchstaben (H7)'}`);
  let size = +op.fitSize || 0;
  if (!size && (op.type === 'bore' || op.type === 'circular')) { const c = circlesOf(op, project); size = 2 * Math.max(...c.map(x => x.r)); }
  if (!(size > 0)) throw new Error(`Passung ${f.cls}: Nennmaß eintragen`);
  size = Math.round(size * 1000) / 1000;
  const mid = fitMid(f, size);
  if (mid == null) throw new Error(`Passung ${f.cls} für Ø${size} nicht in ISO 286 (bis 500 mm)`);
  // the deviation is on the diameter: half of it on each side; a hole grows with less stock, a shaft shrinks
  return { cls: f.cls, size, mid, radial: (f.hole ? -1 : 1) * mid / 2 };
}

export function generateOp(op, project, stock, ctx) {
  if (op.type === 'manual') return manualResult(op);
  let t = project.cam.tools.find(x => x.id === op.tool);
  if (!t) throw new Error('Kein Werkzeug gewählt');
  // cutting data preset of the tool ("Schnittdaten")
  const pre = op.preset && (t.presets || []).find(x => x.id === op.preset);
  if (pre) t = { ...t, ...Object.fromEntries(Object.entries({ rpm: pre.rpm, feed: pre.feed, plunge: pre.plunge, stepdown: pre.stepdown, stepover: pre.stepover, coolant: pre.coolant }).filter(([, v]) => v != null && v !== '' && !(typeof v === 'number' && !Number.isFinite(v)))) };
  t = applyCutData(t, op);
  // switched-off sections of the dialog ("Rohteil-Aufmaß", "Tiefenschnitte")
  if (op.stockOn === false) op = { ...op, stockToLeave: 0, axialStock: 0 };
  // ISO fit (H7, g6): to the middle of the tolerance zone – a hole a little larger, a shaft a little smaller
  const fit = fitOffset(op, project);
  if (fit) op = { ...op, stockOn: true, stockToLeave: (+op.stockToLeave || 0) + fit.radial, _fit: fit };
  if (op.multiDepth === false && ['pocket', 'adaptive', 'rough3d', 'adaptive3d', 'pocket3d', 'contour3d', 'ramp3d', 'slot', 'circular', 'trace', 'steep3d'].includes(op.type)) op = { ...op, stepdown: 1e6 };
  if (!t.type || t.type === 'none') throw new Error('Dieses Werkzeug (Halter oder Auftragskopf) kann nicht zerspanen');
  if (op.type === 'probe' && t.type !== 'probe') throw new Error('Für Antasten einen 3D-Taster als Werkzeug wählen');
  if (op.type !== 'probe' && t.type === 'probe') throw new Error('Mit dem 3D-Taster kann nicht zerspant werden');
  const milling = !['drill', 'probe'].includes(op.type);
  if (milling && ['drill', 'tap', 'ream'].includes(t.type)) throw new Error('Mit diesem Werkzeug kann nicht gefräst werden');
  if (op.type === 'thread' && t.type !== 'thread') throw new Error('Für Gewindefräsen einen Gewindefräser wählen');
  const s = ctx.setup;
  // "Setup-Modell" row of the face manager adds to the stock to leave
  if (+op.modelRadial || +op.modelAxial) op = { ...op, stockToLeave: (+op.stockToLeave || 0) + (+op.modelRadial || 0), axialStock: (+op.axialStock || 0) + (+op.modelAxial || 0) };
  CUR = { project, op };
  SURF = OPS_3D.includes(op.type) ? surfaceFor(op, stock, ctx) : null;
  try {
    if (op.type === 'trace' && op.serialOn) {
      const sk = project.features.find(f => f.id === op.sketch && f.type === 'sketch');
      if (sk && !sk.entities.some(e => e.type === 'text' && /#/.test(e.text || '') && (!Array.isArray(op.entities) || op.entities.includes(e.id))))
        throw new Error('Seriennummer: in der Skizze einen Text mit # als Platzhalter anlegen (z. B. SN-####)');
      const nums = serialNumbers(op, s);
      const res = nums.map(n => generateOpInner({ ...op, _sn: n }, project, stock, ctx, t, s));
      return { ...res[0], serial: nums, parts: res.length > 1 ? res : undefined };
    }
    return generateOpInner(op, project, stock, ctx, t, s);
  } finally { SURF = null; CUR = null; }
}

// a height grid with its empty cells filled from the nearest cell that has a height ("Bodenflächen" go on beyond
// their own outline at the height of their edge)
function spreadHeights(hm) {
  const { nx, ny, h } = hm, q = new Int32Array(nx * ny);
  let n = 0;
  for (let k = 0; k < h.length; k++) if (h[k] > -Infinity) q[n++] = k;
  for (let a = 0; a < n; a++) {
    const k = q[a], i = k % nx, j = (k - i) / nx;
    if (i > 0 && !(h[k - 1] > -Infinity)) { h[k - 1] = h[k]; q[n++] = k - 1; }
    if (i < nx - 1 && !(h[k + 1] > -Infinity)) { h[k + 1] = h[k]; q[n++] = k + 1; }
    if (j > 0 && !(h[k - nx] > -Infinity)) { h[k - nx] = h[k]; q[n++] = k - nx; }
    if (j < ny - 1 && !(h[k + nx] > -Infinity)) { h[k + nx] = h[k]; q[n++] = k + nx; }
  }
}
// heightmaps of the face groups (geometry comes from main.js, in model coordinates)
function surfaceFor(op, stock, ctx) {
  const groups = (op.faceGroupGeo || []).filter(g => g.geometry && g.action !== 'ignore' && g.action !== 'ceiling');
  // "Deckenflächen": faces above which nothing is cut (roughing); "Bodenflächen": the tool never goes below them
  const ceilG = (op.faceGroupGeo || []).filter(g => g.geometry && g.action === 'ceiling');
  if (!groups.length && !op.ignoreGeo && !ceilG.length) return null;
  const hm = ctx.heightmap(), res = hm.res;
  const xf = g => ({ geometry: g.clone().applyMatrix4(T) });
  const out = { base: op.ignoreGeo ? buildHeightmap([xf(op.ignoreGeo)], stock, res) : null, groups: [] };
  for (const g of groups) {
    const radial = g.action === 'floor' ? 0 : Math.max(0, +g.radial || 0), axial = +g.axial || 0;
    if (g.action === 'machine' && !radial && !axial) continue; // same as the model
    // (a floor also holds where the tool stands beside the stock: its grid reaches further out)
    const gh = buildHeightmap([xf(g.geometry)], g.action === 'floor' ? { ...stock, minX: stock.minX - 60 * res, minY: stock.minY - 60 * res, maxX: stock.maxX + 60 * res, maxY: stock.maxY + 60 * res } : stock, res);
    if (g.action === 'floor') spreadHeights(gh);
    if (g.action === 'floor') out.floor = true;
    out.groups.push({ hm: gh, radial, axial });
  }
  out.ceil = ceilG.length ? buildHeightmap(ceilG.map(g => xf(g.geometry)), stock, res) : null;
  return out.base || out.groups.length || out.ceil ? out : null;
}

function generateOpInner(op, project, stock, ctx, t, s) {
  EVEN_STEPS = !!op.evenStepdown;
  try { return generateOpInner2(op, project, stock, ctx, t, s); } finally { EVEN_STEPS = false; }
}
function generateOpInner2(op, project, stock, ctx, t, s) {
  const h = opHeights(op, project, stock, s);
  const P = new Path(h.safe, h.retract);
  P.feedZ = h.feed;
  P.top = h.top;
  // linking ("Verknüpfung")
  if (op.retractPolicy === 'minimal') P.link = Math.min(h.retract, h.top + Math.max(0.1, +(op.safeDist ?? 1)));
  if (op.rapidRetract === false) { P.noRapidUp = true; P.upFeed = +op.highFeed || t.feed; }
  if (op.keepDown) { P.keepDown = true; P.keepDist = +op.keepDownDist || t.dia; P.lift = +op.liftHeight || 0; P.linkFeed = t.transitionFeed ?? t.feed; }
  let extra = {};
  RUN_OPT = RUN_OPS.includes(op.type) ? { fil: op.fillets && +op.filletR > 0 ? +op.filletR : 0, up: op.upDown === 'up' || op.upDown === 'down' ? op.upDown : null, ext: +op.tanExt > 0 ? +op.tanExt : 0, minLen: +op.minRunLen > 0 ? +op.minRunLen : 0, revOrder: !!op.revOrder, oneWay: op.runDir === 'one', rev: !!op.outsideIn && ['spiral3d', 'radial3d', 'scallop3d', 'morphspiral3d'].includes(op.type) } : null;
  // "Spitzenhöhe" instead of a stepover (cutters with a ball or a corner radius)
  if (CUSP_OPS.includes(op.type) && +op.cusp > 0) { const so = cuspStepover(cuspRadius(t), +op.cusp); if (so > 0) op = { ...op, stepoverMm: so }; }
  if (op.type === 'rotary' || op.type === 'rotaryRough' || op.type === 'rotaryWrap') return genRotary(op, t, stock, ctx, h, project);
  // swarf milling, "Mehrere Durchgänge": the wall is approached in several passes, each nearer by the stepover
  const swarfOn = multiAxisOn(op) && op.toolAxis === 'swarf';
  const swN = swarfOn && op.swarfMulti ? Math.max(1, Math.min(10, Math.round(+op.swarfPasses || 2))) : 1, swS = +op.swarfStep > 0 ? +op.swarfStep : t.dia * 0.1;
  const swOps = Array.from({ length: swN }, (_, i) => { const k = swN - 1 - i; return k ? { ...op, stockOn: true, stockToLeave: (op.stockOn === false ? 0 : +op.stockToLeave || 0) + k * swS } : op; });
  switch (op.type) {
    case 'face': extra = genFace(op, t, P, h, stock) || {}; break;
    case 'contour': extra = genContour(op, t, P, h, project, stock) || {}; break;
    case 'pocket': extra = genPocket(op, t, P, h, project, stock) || {}; break;
    case 'adaptive': genAdaptive(op, t, P, h, project, stock); break;
    case 'chamfer': genChamfer(op, t, P, h, project); break;
    case 'drill': extra = genDrill(op, t, P, h, project) || {}; break;
    case 'bore': extra = genBore(op, t, P, h, project) || {}; break;
    case 'thread': extra = genThread(op, t, P, h, project) || {}; break;
    case 'trace': genTrace(op, t, P, h, project); break;
    case 'rough3d': genRough3d(op, t, P, h, stock, ctx); break;
    case 'contour3d':
      for (const o of swOps) { genContour3d(o, t, P, h, stock, ctx); P.retract(); }
      // "Flachbereiche bearbeiten": the level areas between the walls as well, at their own height
      if (op.machineFlats && !swarfOn) { try { genFlat3d({ ...op, stepoverMm: +op.flatStepover > 0 ? +op.flatStepover : t.dia * 0.4, slope: 3, angle: 0 }, t, P, h, stock, ctx); } catch { /* no level areas */ } }
      break;
    case 'horizontal3d': genHorizontal3d(op, t, P, h, stock, ctx); break;
    case 'steep3d': for (const o of swOps) { genSteep3d(o, t, P, h, stock, ctx); P.retract(); } break;
    case 'scallop3d': genScallop3d(op, t, P, h, stock, ctx); break;
    case 'adaptive3d': genRough3d({ ...op, strategy: 'adaptive' }, t, P, h, stock, ctx); break;
    case 'pocket3d': genRough3d({ ...op, strategy: 'offset' }, t, P, h, stock, ctx); break;
    case 'flat3d': genFlat3d(op, t, P, h, stock, ctx); break;
    case 'ramp3d': genRamp3d(op, t, P, h, stock, ctx); break;
    case 'pencil3d': genPencil3d(op, t, P, h, stock, ctx); break;
    case 'morphspiral3d': genMorphSpiral3d(op, t, P, h, stock, ctx); break;
    case 'blend3d': genBlend3d(op, t, P, h, stock, ctx, project); break;
    case 'guidemorph3d': genGuideMorph3d(op, t, P, h, stock, ctx, project); break;
    case 'corner3d': genCorner3d(op, t, P, h, stock, ctx); break;
    case 'flow3d': genFlow3d(op, t, P, h, stock, ctx, project); break;
    case 'morph3d': genMorph3d(op, t, P, h, stock, ctx, project); break;
    case 'deburr3d': {
      // "Anzahl der Durchgänge": the depth is reached in several passes of equal depth
      const nD = Math.max(1, Math.min(10, Math.round(+op.deburrPasses || 1))), dD = +op.depth || 0.2;
      for (let k = 1; k <= nD; k++) genDeburr3d(nD > 1 ? { ...op, depth: (dD * k) / nD, deburrWidth: ((+op.deburrWidth || 0) * k) / nD } : op, t, P, h, stock, ctx);
      break;
    }
    case 'geodesic3d': genGeodesic3d(op, t, P, h, stock, ctx, project); break;
    case 'spiral3d': genSpiral3d(op, t, P, h, stock, ctx); break;
    case 'radial3d': genRadial3d(op, t, P, h, stock, ctx); break;
    case 'project3d': genProject3d(op, t, P, h, stock, ctx, project); break;
    case 'slot': extra = genSlot(op, t, P, h, project) || {}; break;
    case 'plunge3d': extra = genPlunge3d(op, t, P, h, stock, ctx) || {}; break;
    case 'circular': genCircular(op, t, P, h, project); break;
    case 'vcarve': genVcarve(op, t, P, h, project); break;
    case 'parallel3d':
      genParallel3d(op, t, P, h, stock, ctx);
      // "Zusätzlich um 90° gedrehte Bahnen": the same passes once more across the first ones
      if (op.crossPasses) { P.retract(); genParallel3d({ ...op, angle: (+op.angle || 0) + 90 }, t, P, h, stock, ctx); }
      else if (op.steepPasses) { P.retract(); genParallel3d({ ...op, angle: (+op.angle || 0) + 90, _steepOnly: true }, t, P, h, stock, ctx); }
      break;
    case 'probe': extra = genProbe(op, t, P, project); break;
  }
  RUN_OPT = null;
  // swarf milling, "Axialer Versatz": the whole path higher by this amount (the flank stays on the wall, the tip off the floor)
  if (swarfOn && +op.swarfAxial > 0) P.m = P.m.map(m => (Number.isFinite(m.z) && m.z < P.link - 1e-6 ? { ...m, z: Math.min(P.link, m.z + +op.swarfAxial) } : m));
  // "Tiefenschnitte" of the 3D finishing strategies: the whole path several times, first higher by the stepdown
  if (AXIAL_CUT_OPS.includes(op.type) && op.axialCuts) {
    const n = Math.max(1, Math.min(20, Math.round(+op.axialCount || 2))), d = +op.axialStep > 0 ? +op.axialStep : 1, base = P.m, all = [];
    for (let k = n - 1; k >= 0 && n > 1; k--) {
      const last = all[all.length - 1];
      if (last && Number.isFinite(last.z) && last.z < P.link - 1e-6) all.push({ t: 'r', x: last.x, y: last.y, z: P.link });
      for (const m of base) all.push(Number.isFinite(m.z) && m.z < P.link - 1e-6 && k ? { ...m, z: Math.min(P.link, m.z + k * d) } : m);
    }
    if (n > 1) P.m = all;
  }
  P.end();
  // a quarter of the operation's tolerance: arc fitting in the post (half of it) still accepts the thinned arcs
  // Roughing with stock to leave: the jitter of the sampled path (a few hundredths along straight walls) is
  // thinned away up to 15 % of the stock (at most 0.05 mm) – the finishing pass still finds all of its stock
  const stl = op.stockOn === false ? 0 : +op.stockToLeave || 0;
  const roughTol = LEAN_ROUGH.includes(op.type) && stl > 0 ? Math.min(0.05, stl * 0.15) : 0;
  // ("Glättungsfilter" of the 3D strategies: points within the tolerance of a straight line are dropped)
  const smooth3 = OPS_3D.includes(op.type) && op.smoothing && +op.smoothTol > 0 ? Math.min(0.5, +op.smoothTol) : 0;
  let moves = leanMoves(rapidMode(P.m, op, h), Math.max(roughTol, smooth3, Math.min(0.002, Math.max(0.0002, (+op.tolerance || 0.01) / 4))));
  // "Deckenflächen" (face manager) with the strategies that follow the surface: no cutting move on or above them
  // (roughing leaves these places out by itself, level by level)
  if (SURF?.ceil && !['rough3d', 'adaptive3d', 'pocket3d'].includes(op.type)) {
    const c = SURF.ceil, okPt = m => { const k = cellOf(c, m.x, m.y); return k < 0 || !(c.h[k] > -Infinity) || m.z < c.h[k] - 0.05; };
    // (a long straight move can cross the faces with both ends beside them: it is checked piece by piece)
    const fine = [];
    let pv = null;
    for (const m of moves) {
      if (m.t === 'f' && pv && Number.isFinite(m.x) && Number.isFinite(pv.x)) {
        const n = Math.min(4000, Math.ceil(Math.hypot(m.x - pv.x, m.y - pv.y) / c.res));
        for (let q = 1; q < n; q++) fine.push({ ...m, x: pv.x + ((m.x - pv.x) * q) / n, y: pv.y + ((m.y - pv.y) * q) / n, z: pv.z + ((m.z - pv.z) * q) / n });
      }
      fine.push(m);
      if (Number.isFinite(m.x)) pv = m;
    }
    moves = leanMoves(trimMoves(fine, -Infinity, Infinity, h.retract, t.plunge, okPt), Math.min(0.002, Math.max(0.0002, (+op.tolerance || 0.01) / 4)));
    if (!moves.some(m => m.t === 'f')) throw new Error('Deckenfläche: daneben und darunter bleibt keine Bahn');
  }
  // "Bahn stutzen": only the cutting moves between two heights stay
  if (op.trimOn && !['drill', 'probe'].includes(op.type) && (Number.isFinite(parseFloat(op.trimZMin)) || Number.isFinite(parseFloat(op.trimZMax)))) {
    moves = trimMoves(moves, Number.isFinite(parseFloat(op.trimZMin)) ? +op.trimZMin : -Infinity, Number.isFinite(parseFloat(op.trimZMax)) ? +op.trimZMax : Infinity, h.retract, t.plunge);
    if (!moves.some(m => m.t === 'f')) throw new Error('Bahn stutzen: zwischen diesen Höhen liegt keine Bahn');
  }
  if (op.trimOn && !['drill', 'probe'].includes(op.type)) {
    const dp = dropPasses(moves, parsePassList(op.trimSkip), h.retract);
    extra = { ...extra, passCount: dp.count };
    if (dp.moves.length !== moves.length) {
      moves = dp.moves;
      if (!moves.some(m => m.t === 'f')) throw new Error('Bahn stutzen: alle Durchgänge sind gelöscht');
    }
  }
  // slower around sharp corners ("Vorschubanpassung"); never on drilling cycles and probing
  if (op.feedOpt && !['drill', 'probe', 'plunge3d'].includes(op.type)) {
    const cf = cornerFeed(moves, +op.feedOptAngle || 25, Math.min(0.95, Math.max(0.05, (+op.feedOptPct || 50) / 100)), +op.feedOptDist > 0 ? +op.feedOptDist : t.dia / 2);
    moves = cf.moves;
    extra = { ...extra, feedOpt: { corners: cf.corners } };
  }
  const res = { moves, heights: h, tool: t, ...extra, ...stats(moves, ctx.rapid) };
  return multiAxisOn(op) ? tiltMoves(res, op, ctx, h) : res;
}

// ---------- 5-axis simultaneous: the tool axis follows the surface ----------
// 3D finishing strategies that can run with a tilted cutter
export const MULTI_OPS = ['rough3d', 'parallel3d', 'scallop3d', 'spiral3d', 'radial3d', 'contour3d', 'steep3d', 'flat3d', 'morphspiral3d', 'geodesic3d', 'pencil3d', 'flow3d', 'morph3d', 'blend3d', 'project3d'];
// how the tool axis is chosen ("Werkzeugachse")
export const AXIS_MODES = { normal: 'Flächennormale', point: 'Durch einen Punkt', line: 'Durch eine Linie', fixed: 'Fest zur Vorschubrichtung', swarf: 'Wälzfräsen (Flanke an der Wand)' };
// swarf milling needs the passes at constant height along the walls
export const SWARF_OPS = ['contour3d', 'steep3d'];
export const multiAxisOn = op => !!op && MULTI_OPS.includes(op.type) && Object.hasOwn(AXIS_MODES, op.toolAxis || '') && (op.toolAxis !== 'swarf' || SWARF_OPS.includes(op.type));
/** Height of the pivot above the tool tip: the point of the axis a tilted move is stored by (ball: its centre, torus: the height of its corner radius, flat: the tip). */
export const pivotOf = t => (!t ? 0 : toolBase(t) === 'ball' ? (+t.dia || 0) / 2 : cornerOf(t.kind ? t : { ...t, kind: t.type, type: toolBase(t) }));
/** Real tool tip of a move of a 5-axis operation (x, y, z hold the tip of the same tool standing upright on the same pivot; pv = pivotOf(tool)). */
export function multiTip(m, pv) { const a = m.ax; return a ? { x: m.x - pv * a[0], y: m.y - pv * a[1], z: m.z + pv * (1 - a[2]) } : { x: m.x, y: m.y, z: m.z }; }
const hmTop = new WeakMap();
const hmMaxZ = hm => { let v = hmTop.get(hm); if (v == null) { v = -Infinity; for (const z of hm.h) if (z > v) v = z; hmTop.set(hm, v); } return v; };
/**
 * How far a tilted cutter has to move back along its axis so that nothing of the part is inside it. The cutter is a
 * cylinder of radius R with a corner radius cr (0 = flat end, R = ball), its tip at `tip`, its axis `a` (unit, a[2] > 0);
 * above the cutting end it counts as an endless cylinder (flutes and shaft). Points of the height field nearer than
 * `Rc` to the axis are tested. → lift (mm along a), never below `lo`: 0 = only back, negative = the cutter may also
 * move forward that far until it touches (lo itself comes back where nothing is in reach).
 */
export function axialLift(hm, tip, a, R, cr, Rc = R, lo = 0) {
  const { minX, minY, nx, ny, res, h } = hm;
  const sMax = Math.min(400, Math.max(0, (hmMaxZ(hm) - tip.z) / Math.max(0.05, a[2]))) + R;
  const ex = tip.x + sMax * a[0], ey = tip.y + sMax * a[1];
  const bx = tip.x + lo * a[0], by = tip.y + lo * a[1];
  const i0 = Math.max(0, Math.floor((Math.min(tip.x, ex, bx) - R - minX) / res)), i1 = Math.min(nx - 1, Math.ceil((Math.max(tip.x, ex, bx) + R - minX) / res));
  const j0 = Math.max(0, Math.floor((Math.min(tip.y, ey, by) - R - minY) / res)), j1 = Math.min(ny - 1, Math.ceil((Math.max(tip.y, ey, by) + R - minY) / res));
  const rf = R - cr, RR = Rc * Rc;
  let lift = lo;
  const test = (px, py, pz) => {
    const dx = px - tip.x, dy = py - tip.y, dz = pz - tip.z, s = dx * a[0] + dy * a[1] + dz * a[2];
    if (s <= lift) return;
    const d2 = dx * dx + dy * dy + dz * dz - s * s;
    if (d2 >= RR) return;
    const d = Math.sqrt(Math.max(0, d2)), g = d <= rf ? 0 : cr - Math.sqrt(Math.max(0, cr * cr - (d - rf) * (d - rf)));
    if (s - g > lift) lift = s - g;
  };
  const { vStart, vPts } = hm;
  // a steep surface has its samples far apart in height: the line to the next cell is tested too
  const between = (x, y, z, x2, y2, k2) => {
    const z2 = h[k2];
    if (z2 === -Infinity || Math.abs(z2 - z) <= res) return;
    const n = Math.min(64, Math.ceil(Math.abs(z2 - z) / res));
    for (let q = 1; q < n; q++) { const f = q / n; test(x + (x2 - x) * f, y + (y2 - y) * f, z + (z2 - z) * f); }
  };
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = j * nx + i, z = h[k], x = minX + i * res, y = minY + j * res;
    if (z !== -Infinity) {
      test(x, y, z);
      if (i + 1 < nx) between(x, y, z, x + res, y, k + 1);
      if (j + 1 < ny) between(x, y, z, x, y + res, k + nx);
    }
    if (vPts) for (let v = vStart[k], ve = vStart[k + 1]; v < ve; v++) test(vPts[v * 3], vPts[v * 3 + 1], vPts[v * 3 + 2]);
  }
  return lift;
}
/**
 * How near does the part come to the axis of a leaning cutter, beside its flank? Points of the height field higher
 * than `s0` above the tip (along the axis) count. → the smallest distance from the axis, R where nothing is nearer.
 * (For swarf milling: the flank lies on the wall, so the wall may come as near as the radius, but not nearer.)
 */
export function sideReach(hm, tip, a, R, s0, s1) {
  const { minX, minY, nx, ny, res, h } = hm;
  const sMax = Math.min(s1, Math.max(0, (hmMaxZ(hm) - tip.z) / Math.max(0.05, a[2])) + R);
  if (sMax <= s0) return R;
  const ex = tip.x + sMax * a[0], ey = tip.y + sMax * a[1];
  const i0 = Math.max(0, Math.floor((Math.min(tip.x, ex) - R - minX) / res)), i1 = Math.min(nx - 1, Math.ceil((Math.max(tip.x, ex) + R - minX) / res));
  const j0 = Math.max(0, Math.floor((Math.min(tip.y, ey) - R - minY) / res)), j1 = Math.min(ny - 1, Math.ceil((Math.max(tip.y, ey) + R - minY) / res));
  let RR = R * R;
  const hit = (px, py, pz) => {
    const dx = px - tip.x, dy = py - tip.y, dz = pz - tip.z, s = dx * a[0] + dy * a[1] + dz * a[2];
    if (s > s0 && s < sMax) { const d2 = dx * dx + dy * dy + dz * dz - s * s; if (d2 < RR) RR = Math.max(0, d2); }
  };
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = j * nx + i, z = h[k], x = minX + i * res, y = minY + j * res;
    if (z === -Infinity) continue;
    hit(x, y, z);
    for (const [x2, y2, k2] of [[x + res, y, i + 1 < nx ? k + 1 : -1], [x, y + res, j + 1 < ny ? k + nx : -1]]) {
      if (k2 < 0) continue;
      const z2 = h[k2];
      if (z2 === -Infinity || Math.abs(z2 - z) <= res) continue;
      const n = Math.min(64, Math.ceil(Math.abs(z2 - z) / res));
      for (let q = 1; q < n; q++) { const f = q / n; hit(x + (x2 - x) * f, y + (y2 - y) * f, z + (z2 - z) * f); }
    }
  }
  return Math.sqrt(RR);
}
/**
 * The path of the 3-axis strategy is the base (free of gouges with the tool upright); every move on the surface gets a
 * tool axis m.ax = [i, j, k] (unit vector from the tip to the spindle, setup frame), never more than maxTilt from the
 * setup's Z:
 *   normal – towards the surface normal, with lead and side angle
 *   point  – along the line from a fixed point (below the part: fan out, above it: lean towards it)
 *   line   – the same with a line parallel to X or Y
 *   fixed  – lead and side angle to the feed direction only
 *   swarf  – along the wall beside the pass (the flank of the cutter lies on the wall)
 * A ball cuts with a sphere: where its centre runs decides the surface, not how the tool leans – its path stays as
 * it is. Any other cutter is turned about its pivot (see pivotOf) and then drawn back along its axis until nothing
 * of the part is inside it. Where the shaft or the holder would touch the part, or the cutter would have to draw
 * back too far, the tool is stood up again as far as needed (upright is the 3-axis path). x, y, z of the moves hold
 * the tip of the same tool standing upright on the same pivot; the post writes the real tip (multiTip).
 */
function tiltMoves(res, op, ctx, h) {
  const t = res.tool, moves = res.moves, base = toolBase(t), mode = op.toolAxis, swarf = mode === 'swarf';
  if (t.profile || (base !== 'ball' && base !== 'flat')) throw new Error('5-Achs-Simultan: Kugel-, Schaft-, Torus- oder Konusfräser wählen');
  const ball = base === 'ball';
  const hm = ctx.heightmap(), R = t.dia / 2, stl = +op.stockToLeave || 0, tool = growStl(t, stl), pv = pivotOf(t), cr = ball ? R : cornerOf(t);
  const maxT = (Math.min(85, Math.max(0, +op.maxTilt || 30)) * Math.PI) / 180, lead = Math.tan(((+op.leadAngle || 0) * Math.PI) / 180), side = Math.tan(((+op.sideAngle || 0) * Math.PI) / 180);
  const zAt = (x, y) => dropCutter(hm, x, y, tool, h.bottom - stl) + stl;
  const e = Math.max(hm.res, R / 4);
  const top = (x, y) => { const i = Math.round((x - hm.minX) / hm.res), j = Math.round((y - hm.minY) / hm.res); return i >= 0 && j >= 0 && i < hm.nx && j < hm.ny ? hm.h[j * hm.nx + i] : -Infinity; };
  // (between the cells: bilinear)
  const topB = (x, y) => {
    const fx = (x - hm.minX) / hm.res, fy = (y - hm.minY) / hm.res, i = Math.floor(fx), j = Math.floor(fy);
    if (i < 0 || j < 0 || i + 1 >= hm.nx || j + 1 >= hm.ny) return top(x, y);
    const k = j * hm.nx + i, a = hm.h[k], b = hm.h[k + 1], c = hm.h[k + hm.nx], d = hm.h[k + hm.nx + 1];
    if (a === -Infinity || b === -Infinity || c === -Infinity || d === -Infinity) return top(x, y);
    const u = fx - i, v = fy - j;
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
  // shaft and holder as rings of points around the axis: none may lie below the part
  const stick = +(t.stickout ?? defaultStickout(t)), Rs = Math.max(R, (+t.shaftDia || t.dia) / 2), Rh = +(t.holderDia ?? defaultHolderDia(t)) / 2, Lh = Math.max(20, 2.8 * Rh);
  const flute = Math.min(stick, +t.fluteLen || 3 * t.dia);
  // rings around the axis, s = distance from the point c along the axis
  const rings = (c, a, list) => {
    if (a[2] > 1 - 1e-9) return true;
    const ul = Math.hypot(a[0], a[1]), u = [a[1] / ul, -a[0] / ul, 0], w = [-a[2] * u[1], a[2] * u[0], a[0] * u[1] - a[1] * u[0]];
    for (const [s, rad] of list) {
      const qx = c[0] + s * a[0], qy = c[1] + s * a[1], qz = c[2] + s * a[2], rr = Math.max(0, rad - 0.75 * hm.res);
      for (let k = 0; k < 8; k++) {
        const cs = Math.cos((k * Math.PI) / 4), sn = Math.sin((k * Math.PI) / 4);
        const px = qx + rr * (cs * u[0] + sn * w[0]), py = qy + rr * (cs * u[1] + sn * w[1]), pz = qz + rr * (cs * u[2] + sn * w[2]);
        if (top(px, py) + stl > pz + 0.02) return false;
      }
    }
    return true;
  };
  // ball: shaft and holder measured from the centre of the ball
  const ballRings = [];
  for (let s = R * 0.5; s < stick; s += Math.max(R, 2 * hm.res)) ballRings.push([s, s < 3 * R ? R : Rs]);
  for (let s = stick; s <= stick + Lh; s += Math.max(Rh / 2, 2 * hm.res)) ballRings.push([s - R, Rh]);
  // other cutters: the cutting cylinder is covered by axialLift; a wider shaft and the holder measured from the tip
  const tipRings = [];
  if (Rs > R + 1e-6) for (let s = flute; s < stick; s += Math.max(R, 2 * hm.res)) tipRings.push([s, Rs]);
  for (let s = stick; s <= stick + Lh; s += Math.max(Rh / 2, 2 * hm.res)) tipRings.push([s, Rh]);
  const Z = [0, 0, 1], norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  // an axis no more than maxT from Z
  const limit = a => { const ang = Math.acos(Math.min(1, Math.max(-1, a[2]))); if (ang <= maxT && a[2] > 0) return a; const l = Math.hypot(a[0], a[1]) || 1, s = Math.sin(maxT); return [(a[0] / l) * s, (a[1] / l) * s, Math.cos(maxT)]; };
  const up = a => norm([a[0] * 0.6, a[1] * 0.6, a[2] * 0.6 + 0.4]);
  // Position of a move with the axis a → { a, p: [x, y, z] in the upright form } – stood up step by step until it fits
  // (on the surface the cutter may also move forward along its axis until it touches: an upright flat end rests on
  // its rim, turned to the normal its face would hover above the surface)
  // projecting engraves: the path runs `sink` below the surface – the cutter is set on the surface, then sunk along its axis
  const sink = op.type === 'project3d' ? +op.depth || 0.3 : 0;
  const Rg = R + stl, crg = Math.min(Rg, cr + stl), maxLift = Math.max(R, 1), maxDrop = Math.min(2 * R, R * Math.tan(maxT) + 0.5) + hm.res;
  const tryPlace = (m, a, w, drop) => {
    if (a[2] > 1 - 1e-9) return { a: Z, p: [m.x, m.y, m.z] };
    if (ball) return rings([m.x, m.y, m.z + R], a, ballRings) ? { a, p: [m.x, m.y, m.z] } : null;
    let tip, wn = null;
    if (w) {
      // swarf: the axis lies along the wall, w.d away from it (the distance the upright cutter kept); the lowest
      // point of the end stays at the height of the pass
      const hd = w.h[0] * a[0] + w.h[1] * a[1], n = norm([w.h[0] - hd * a[0], w.h[1] - hd * a[1], -hd * a[2]]);
      tip = [m.x - w.d * w.h[0] + w.d * n[0], m.y - w.d * w.h[1] + w.d * n[1], m.z + w.d * n[2]];
      wn = n;
    } else tip = [m.x - pv * a[0], m.y - pv * a[1], m.z + sink + pv * (1 - a[2])];
    // the cutter grown by the stock to leave: a torus of R + stl and cr + stl, its tip stl further down the axis
    const lo = drop && !w ? -maxDrop : 0;
    let lift = axialLift(hm, { x: tip[0] - stl * a[0], y: tip[1] - stl * a[1], z: tip[2] - stl * a[2] }, a, Rg, crg, w ? Rg - Math.max(1.5 * hm.res, 0.08 * R) : Rg, lo);
    if (lo < 0 && lift <= lo + 1e-9) lift = 0; // nothing of the part in reach: stay
    // the rim of the end can dip into a slope between the samples: tested on the surface between the cells
    if (!w) {
      const ul = Math.hypot(a[0], a[1]), u = [a[1] / ul, -a[0] / ul, 0], v = [-a[2] * u[1], a[2] * u[0], a[0] * u[1] - a[1] * u[0]];
      for (let it = 0; it < 4; it++) {
        let dz = 0;
        for (const [rho, s] of crg > 1e-6 ? [[Rg - crg, 0], [Rg, crg]] : [[Rg, 0]]) for (let k = 0; k < 24; k++) {
          const c = Math.cos((k * Math.PI) / 12), sn = Math.sin((k * Math.PI) / 12), sl = s + lift - stl;
          const px = tip[0] + sl * a[0] + rho * (c * u[0] + sn * v[0]), py = tip[1] + sl * a[1] + rho * (c * u[1] + sn * v[1]), pz = tip[2] + sl * a[2] + rho * (c * u[2] + sn * v[2]);
          const zs = topB(px, py);
          if (zs - pz > dz) dz = zs - pz;
        }
        if (dz < 1e-3) break;
        lift += dz * a[2];
      }
    }
    if (lift > (w ? maxLift / 2 : maxLift)) return null;
    tip = [tip[0] + lift * a[0], tip[1] + lift * a[1], tip[2] + lift * a[2]];
    // swarf: a wall that bulges (or a draft read too large) would be cut by the straight flank
    // (the cutter moves off the wall until the wall only touches its flank)
    if (w) {
      let off = 0;
      for (let it = 0; it < 3; it++) {
        const near = sideReach(hm, { x: tip[0], y: tip[1], z: tip[2] }, a, Rg, Math.max(crg, 2 * hm.res), stick);
        if (near >= Rg - 1e-4) break;
        if (it === 2 && near < Rg - 0.02) return null;
        const d = (Rg - near) * 1.02;
        off += d;
        tip = [tip[0] + d * wn[0], tip[1] + d * wn[1], tip[2] + d * wn[2]];
      }
      if (off > Math.max(R, 1)) return null;
    }
    if (tipRings.length && !rings(tip, a, tipRings)) return null;
    if (sink) tip = [tip[0] - sink * a[0], tip[1] - sink * a[1], tip[2] - sink * a[2]];
    return { a, p: [tip[0] + pv * a[0], tip[1] + pv * a[1], tip[2] - pv * (1 - a[2])] };
  };
  const place = (m, a, w, drop) => { let cur = a; for (let k = 0; k < 6; k++) { const r = tryPlace(m, cur, w, drop); if (r) return r; cur = k === 4 ? Z : up(cur); } return { a: Z, p: [m.x, m.y, m.z] }; };
  // fixed point / line of the axis (setup frame)
  const num = (v, d = 0) => (Number.isFinite(+v) && v !== '' && v != null ? +v : d);
  const fromRef = (c) => {
    const ref = mode === 'point' ? [num(op.axisX), num(op.axisY), num(op.axisZ, h.bottom - 50)]
      : op.axisLineDir === 'y' ? [num(op.axisLinePos), c[1], num(op.axisZ, h.bottom - 50)] : [c[0], num(op.axisLinePos), num(op.axisZ, h.bottom - 50)];
    const d = [c[0] - ref[0], c[1] - ref[1], c[2] - ref[2]];
    if (Math.hypot(d[0], d[1], d[2]) < 1e-6) return Z;
    return norm(d[2] < 0 ? [-d[0], -d[1], -d[2]] : d);
  };
  const n = moves.length, ax = new Array(n).fill(null), wall = swarf ? new Array(n).fill(null) : null, dir = new Array(n).fill(null);
  // lead and side angle follow the feed direction: passes running the other way (zigzag) are not smoothed into each other
  const same = (k, q) => !dir[k] || !dir[q] || dir[k][0] * dir[q][0] + dir[k][1] * dir[q][1] > 0.5;
  let stoodUp = 0, contact = 0;
  const off = (x, y) => !(top(x, y) > h.bottom + 1e-6); // nothing of the part below this point
  // swarf: the wall beside a move at constant height → { h: unit vector from the wall to the tool, d: distance of the axis from the wall, draft (rad) }
  const wallAt = (m, i) => {
    const p = moves[i - 1], q = moves[i + 1];
    const dx = (q && q.t === 'f' ? q.x : m.x) - (p && Number.isFinite(p.x) ? p.x : m.x), dy = (q && q.t === 'f' ? q.y : m.y) - (p && Number.isFinite(p.y) ? p.y : m.y), l = Math.hypot(dx, dy);
    if (l < 1e-9) return null;
    const nl = [-dy / l, dx / l], reach = R + stl + 2.5 * hm.res;
    const tl = top(m.x + reach * nl[0], m.y + reach * nl[1]), tr = top(m.x - reach * nl[0], m.y - reach * nl[1]);
    if (!(Math.max(tl, tr) > m.z + 2 * hm.res)) return null;
    const hd = tl > tr ? [-nl[0], -nl[1]] : nl; // from the wall to the tool
    const st = hm.res / 2, zl = m.z - stl, prof = [];
    let d0 = null, flat = 0, zt = zl;
    for (let d = 0; d < R + stl + 4 * t.dia + 20; d += st) {
      const z = topB(m.x - d * hd[0], m.y - d * hd[1]);
      if (d0 == null) { if (z > zl + 0.02) d0 = d; else continue; }
      prof.push([d, z]);
      if (z > zt + 0.1 * st) { zt = z; flat = 0; } else if (++flat >= 4) break;
      if (zt >= zl + flute) break;
    }
    if (d0 == null || d0 > reach + hm.res) return null;
    const H = Math.min(zt, zl + flute) - zl;
    let draft = 0;
    if (H > 3 * hm.res) {
      // where the wall crosses a height (between two samples)
      const at = f => { const zz = zl + f * H, k = prof.findIndex(q => q[1] >= zz - 1e-9); if (k < 0) return null; if (k === 0) return prof[0][0]; const p0 = prof[k - 1], p1 = prof[k]; return p1[1] - p0[1] > 1e-9 ? p0[0] + ((p1[0] - p0[0]) * (zz - p0[1])) / (p1[1] - p0[1]) : p1[0]; };
      const d1 = at(0.15), d9 = at(0.85);
      if (d1 != null && d9 != null && d9 - d1 > hm.res * 0.75) {
        draft = Math.atan2(d9 - d1, 0.7 * H);
      }
    }
    // (the place of the wall comes from the pass itself: the upright cutter touches the wall with the rim of its end)
    return { h: [hd[0], hd[1], 0], d: R + stl, draft: draft < (0.5 * Math.PI) / 180 ? 0 : draft };
  };
  for (let i = 0; i < n; i++) {
    const m = moves[i];
    if (m.t !== 'f' || !Number.isFinite(m.x) || !Number.isFinite(m.z)) continue;
    if (swarf) {
      const p = moves[i - 1];
      if (p && Number.isFinite(p.z) && Math.abs(p.z - m.z) > 1e-4 && !(moves[i + 1] && Math.abs(moves[i + 1].z - m.z) < 1e-4)) continue; // plunge / ramp
      const w = wallAt(m, i);
      if (!w) continue;
      contact++;
      wall[i] = w;
      // towards the wall by its draft (the flank lies on it)
      let a = limit(norm([-Math.sin(w.draft) * w.h[0], -Math.sin(w.draft) * w.h[1], Math.cos(w.draft)]));
      if (lead) { const q = moves[i + 1], dx = (q && q.t === 'f' ? q.x : m.x) - (p ? p.x : m.x), dy = (q && q.t === 'f' ? q.y : m.y) - (p ? p.y : m.y), l = Math.hypot(dx, dy); if (l > 1e-9) { a = limit(norm([a[0] + (lead * dx) / l, a[1] + (lead * dy) / l, a[2]])); dir[i] = [dx / l, dy / l]; } }
      ax[i] = a;
      continue;
    }
    // (projecting: the path was made with the cutter smaller by the depth and that much lower; the curve lies under
    // the middle of the cutter, so the slope of the part there counts, not that of the cutter's path)
    const zs = sink ? topB : zAt, mz = sink ? topB(m.x, m.y) : m.z;
    if (Math.abs(m.z - (sink ? dropCutter(hm, m.x, m.y, growStl(t, -sink), -Infinity) - sink : zAt(m.x, m.y))) > 0.05) continue; // not on the surface (plunge, link, retract)
    contact++;
    let a = Z;
    if (mode === 'normal') {
      // slope of the surface; next to an outer edge (the cutter rolls off on one side) the slope of the other side counts
      const slope = (dx, dy) => {
        const ol = off(m.x - dx, m.y - dy), or = off(m.x + dx, m.y + dy);
        if (ol && or) return 0;
        const l = (mz - zs(m.x - dx, m.y - dy)) / e, r = (zs(m.x + dx, m.y + dy) - mz) / e;
        return ol ? r : or ? l : (l + r) / 2;
      };
      const out0 = off(m.x, m.y), gx = out0 ? 0 : slope(e, 0), gy = out0 ? 0 : slope(0, e);
      a = limit(norm([-gx, -gy, 1]));
    } else if (mode === 'point' || mode === 'line') a = limit(fromRef([m.x, m.y, m.z + pv]));
    if (lead || side) {
      const p = moves[i - 1], q = moves[i + 1], dx = (q && q.t === 'f' ? q.x : m.x) - (p ? p.x : m.x), dy = (q && q.t === 'f' ? q.y : m.y) - (p ? p.y : m.y), l = Math.hypot(dx, dy);
      if (l > 1e-9) { a = limit(norm([a[0] + (lead * dx - side * dy) / l, a[1] + (lead * dy + side * dx) / l, a[2]])); dir[i] = [dx / l, dy / l]; }
    }
    ax[i] = a;
  }
  if (!contact) return res;
  const pos = new Array(n).fill(null), onSurf = new Array(n).fill(false);
  // smooth the axis along each run of contact moves (the rotary axes must not jerk from point to point)
  const win = Math.max(2 * R, 2);
  for (let i = 0; i < n;) {
    if (!ax[i]) { i++; continue; }
    let j = i; while (j + 1 < n && ax[j + 1]) j++;
    const s = [0]; for (let k = i + 1; k <= j; k++) s.push(s[s.length - 1] + Math.hypot(moves[k].x - moves[k - 1].x, moves[k].y - moves[k - 1].y, moves[k].z - moves[k - 1].z));
    const out = [];
    for (let k = i; k <= j; k++) {
      const acc = [0, 0, 0];
      for (let q = k; q >= i && s[k - i] - s[q - i] <= win && same(k, q); q--) { const wgt = 1 - (s[k - i] - s[q - i]) / (win * 1.0001); acc[0] += ax[q][0] * wgt; acc[1] += ax[q][1] * wgt; acc[2] += ax[q][2] * wgt; }
      for (let q = k + 1; q <= j && s[q - i] - s[k - i] <= win && same(k, q); q++) { const wgt = 1 - (s[q - i] - s[k - i]) / (win * 1.0001); acc[0] += ax[q][0] * wgt; acc[1] += ax[q][1] * wgt; acc[2] += ax[q][2] * wgt; }
      out.push(limit(norm(acc)));
    }
    for (let k = i; k <= j; k++) { const r = place(moves[k], out[k - i], wall && wall[k], true); if (r.a[0] * out[k - i][0] + r.a[1] * out[k - i][1] + r.a[2] * out[k - i][2] < 0.99999) stoodUp++; ax[k] = r.a; pos[k] = r.p; onSurf[k] = true; }
    i = j + 1;
  }
  // moves off the surface: the tool turns on the way there (axis of the next contact, after the last one: upright)
  let next = Z;
  for (let i = n - 1; i >= 0; i--) { if (ax[i]) next = ax[i]; else ax[i] = moves[i].t === 'f' || moves[i].t === 'r' ? next : null; }
  // (the first approach and everything after the last contact stand upright at the safe height)
  let last = n - 1; while (last >= 0 && !pos[last]) last--;
  for (let i = last + 1; i < n; i++) if (ax[i]) ax[i] = Z;
  // a leaning cutter that is no ball reaches lower than the upright one: links near the part are drawn back too
  if (!ball) for (let i = 0; i < n; i++) {
    const m = moves[i];
    if (pos[i] || !ax[i] || ax[i][2] > 1 - 1e-9 || !Number.isFinite(m.x) || !Number.isFinite(m.z) || m.z > hmMaxZ(hm) + stl + R + 1) continue;
    const r = place(m, ax[i], null, false);
    ax[i] = r.a; pos[i] = r.p;
  }
  let tiltMax = 0;
  const r6 = v => Math.round(v * 1e6) / 1e6 + 0;
  let out = [];
  const added = new Set(), baseOf = new Map(); // (baseOf: the upright place a block of a cutter that is no ball was made from)
  const at = i => (pos[i] && !ball ? { x: pos[i][0], y: pos[i][1], z: pos[i][2] } : moves[i]);
  // Between two blocks the control moves the tip in a straight line while the axis turns: the pivot then leaves
  // its line by pv·(1 − cos(angle / 2)). Moves that turn the axis by more than 4° are divided.
  const STEP = (4 * Math.PI) / 180;
  moves.forEach((m0, i) => {
    if (!ax[i]) { out.push(m0); return; }
    const m = pos[i] && !ball ? { ...m0, x: r6(pos[i][0]), y: r6(pos[i][1]), z: r6(pos[i][2]) } : m0;
    const a = norm(ax[i].map(r6)), p = i > 0 ? at(i - 1) : null, pa = i > 0 && ax[i - 1] ? norm(ax[i - 1].map(r6)) : null;
    tiltMax = Math.max(tiltMax, Math.acos(Math.min(1, a[2])));
    if (pa && (m.t === 'f' || m.t === 'r') && Number.isFinite(p.x) && Number.isFinite(p.z)) {
      const ang = Math.acos(Math.min(1, Math.max(-1, pa[0] * a[0] + pa[1] * a[1] + pa[2] * a[2])));
      // a leaning cutter that is no ball: between two blocks the contact can change from one side of the end to
      // the other – long moves are placed anew every few millimetres (points on a straight line are dropped again below)
      const b1 = moves[i - 1], fine = !ball && !swarf && m.t === 'f' && (a[2] < 1 - 1e-9 || pa[2] < 1 - 1e-9) ? Math.min(400, Math.ceil(Math.hypot(m0.x - b1.x, m0.y - b1.y, m0.z - b1.z) / Math.max(1, R / 2))) : 1;
      const k = Math.max(fine, Math.min(64, Math.ceil(ang / STEP - 1e-9)));
      for (let q = 1; q < k; q++) {
        const f = q / k, s0 = ang > 1e-9 ? Math.sin((1 - f) * ang) / Math.sin(ang) : 1 - f, s1 = ang > 1e-9 ? Math.sin(f * ang) / Math.sin(ang) : f; // even steps of angle
        const mid = norm([pa[0] * s0 + a[0] * s1, pa[1] * s0 + a[1] * s1, pa[2] * s0 + a[2] * s1]);
        // (a cutter that is no ball needs its own place at every axis: how far it is drawn back does not run evenly with the angle)
        if (!ball && !swarf) {
          const b0 = moves[i - 1], r = place({ x: b0.x + (m0.x - b0.x) * f, y: b0.y + (m0.y - b0.y) * f, z: b0.z + (m0.z - b0.z) * f }, mid, null, onSurf[i - 1] && onSurf[i]);
          const mm = { ...m, x: r6(r.p[0]), y: r6(r.p[1]), z: r6(r.p[2]), ax: r.a.map(r6) };
          added.add(mm);
          baseOf.set(mm, { x: b0.x + (m0.x - b0.x) * f, y: b0.y + (m0.y - b0.y) * f, z: b0.z + (m0.z - b0.z) * f, surf: onSurf[i - 1] && onSurf[i] });
          out.push(mm);
          continue;
        }
        out.push({ ...m, x: p.x + (m.x - p.x) * f, y: p.y + (m.y - p.y) * f, z: p.z + (m.z - p.z) * f, ax: mid.map(r6) });
      }
    }
    const last = { ...m, ax: a.map(r6) };
    if (!ball && !swarf && Number.isFinite(m0.x) && Number.isFinite(m0.z)) baseOf.set(last, { x: m0.x, y: m0.y, z: m0.z, surf: onSurf[i] });
    out.push(last);
  });
  // a block that was stood up can leave more than 4° to its neighbour: blocks in between, each placed on its own
  for (let round = 0; round < 4 && baseOf.size; round++) {
    const nx = [out[0]];
    let any = false;
    for (let i = 1; i < out.length; i++) {
      const p = out[i - 1], m = out[i], bp = baseOf.get(p), bm = baseOf.get(m);
      if (bp && bm && p.ax && m.ax && p.ax[0] * m.ax[0] + p.ax[1] * m.ax[1] + p.ax[2] * m.ax[2] < Math.cos(STEP + 1e-6)) {
        const b = { x: (bp.x + bm.x) / 2, y: (bp.y + bm.y) / 2, z: (bp.z + bm.z) / 2, surf: bp.surf && bm.surf };
        const r = place(b, norm([p.ax[0] + m.ax[0], p.ax[1] + m.ax[1], p.ax[2] + m.ax[2]]), null, b.surf);
        const mm = { ...m, x: r6(r.p[0]), y: r6(r.p[1]), z: r6(r.p[2]), ax: r.a.map(r6) };
        baseOf.set(mm, b);
        nx.push(mm);
        any = true;
      }
      nx.push(m);
    }
    out = nx;
    if (!any) break;
  }
  // half way between two blocks (tip and axis move evenly) the cutter can still dip into the part – at an edge it
  // rolls over, for one: a block of its own goes in there
  for (let round = 0, seen = new Map(); round < 4 && baseOf.size; round++) {
    const nx = [out[0]];
    let any = false;
    for (let i = 1; i < out.length; i++) {
      const p = out[i - 1], m = out[i], bp = baseOf.get(p), bm = baseOf.get(m);
      if (bp && bm && p.ax && m.ax && m.t === 'f' && seen.get(m) !== p && (p.ax[2] < 1 - 1e-9 || m.ax[2] < 1 - 1e-9)) {
        seen.set(m, p);
        const tp = multiTip(p, pv), tm = multiTip(m, pv), a = norm([p.ax[0] + m.ax[0], p.ax[1] + m.ax[1], p.ax[2] + m.ax[2]]);
        const T = { x: (tp.x + tm.x) / 2 - stl * a[0], y: (tp.y + tm.y) / 2 - stl * a[1], z: (tp.z + tm.z) / 2 - stl * a[2] };
        if (Math.hypot(tm.x - tp.x, tm.y - tp.y, tm.z - tp.z) > 0.02 && axialLift(hm, T, a, Rg, crg, Rg, 0) > 0.03) {
          const b = { x: (bp.x + bm.x) / 2, y: (bp.y + bm.y) / 2, z: (bp.z + bm.z) / 2, surf: bp.surf && bm.surf };
          const r = place(b, a, null, b.surf);
          const mm = { ...m, x: r6(r.p[0]), y: r6(r.p[1]), z: r6(r.p[2]), ax: r.a.map(r6) };
          baseOf.set(mm, b);
          nx.push(mm);
          any = true;
        }
      }
      nx.push(m);
    }
    out = nx;
    if (!any) break;
  }
  // added points on the straight line between their neighbours (place and axis) are not needed
  if (added.size) {
    const onLine = (p, q, m) => {
      const d = [q.x - p.x, q.y - p.y, q.z - p.z], L2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
      if (L2 < 1e-12) return false;
      const f = ((m.x - p.x) * d[0] + (m.y - p.y) * d[1] + (m.z - p.z) * d[2]) / L2;
      if (f < 0 || f > 1 || Math.hypot(m.x - p.x - f * d[0], m.y - p.y - f * d[1], m.z - p.z - f * d[2]) > 0.004) return false;
      const v = norm([p.ax[0] + (q.ax[0] - p.ax[0]) * f, p.ax[1] + (q.ax[1] - p.ax[1]) * f, p.ax[2] + (q.ax[2] - p.ax[2]) * f]);
      return v[0] * m.ax[0] + v[1] * m.ax[1] + v[2] * m.ax[2] > 0.9999985; // 0.1°
    };
    const kept = [];
    let from = 0;
    for (let i = 0; i < out.length; i++) {
      const m = out[i], q = out[i + 1];
      let drop = added.has(m) && q && q.ax && q.t === 'f' && out[from].ax && i + 1 - from <= 80 && out[from].ax[0] * q.ax[0] + out[from].ax[1] * q.ax[1] + out[from].ax[2] * q.ax[2] >= Math.cos(STEP);
      for (let k = from + 1; drop && k <= i; k++) drop = onLine(out[from], q, out[k]);
      if (drop) continue;
      kept.push(m);
      from = i;
    }
    out = kept;
  }
  // upright: the 3-axis path of the same tool (for controls without a tool vector)
  return { ...res, moves: out, multi: { maxTilt: (tiltMax * 180) / Math.PI, stoodUp, R: pv, ball, mode, upright: moves } };
}

// Cutting data of the operation ("Werkzeug" tab); empty = from tool / preset
export const CUT_KEYS = ['rpm', 'rampRpm', 'feed', 'leadInFeed', 'leadOutFeed', 'transitionFeed', 'helixFeed', 'plunge'];
export function applyCutData(t, op) {
  const c = op.cut || {};
  const v = k => (c[k] != null && c[k] !== '' && Number.isFinite(+c[k]) ? +c[k] : null);
  const out = { ...t };
  for (const k of CUT_KEYS) if (v(k) != null) out[k] = v(k);
  out.rampRpm ??= out.rpm;
  out.leadInFeed ??= out.feed;
  out.leadOutFeed ??= out.feed;
  out.transitionFeed ??= out.feed;
  out.helixFeed ??= out.feed;
  return out;
}

// common CAD/CAM "Schnellvorschub-Modus": keep rapids, rapids only on retract/clearance height, or all as high feed
function rapidMode(moves, op, h) {
  const mode = op.rapidMode || 'preserve';
  if (mode === 'preserve') return moves;
  const hf = +op.highFeed || 5000;
  return moves.map(m => {
    if (m.t !== 'r') return m;
    if (mode === 'clearance' && m.z >= Math.min(h.retract, h.safe) - 1e-6) return m;
    return { ...m, t: 'f', f: hf, highFeed: true };
  });
}

// ---------- links over the remaining material ("Kürzester sicherer Weg") ----------
// The material as it stands while the setup is machined: a height field (top of stock or model per cell, never
// below the model), cut by every feed move. Cells count as cut only where the tool surely was, so the field
// errs on the side of more material.
export class StockField {
  constructor(stock, model, resOverride) {
    const res = this.res = resOverride || Math.max(0.3, Math.min(1, Math.max(stock.maxX - stock.minX, stock.maxY - stock.minY) / 250));
    this.minX = stock.minX; this.minY = stock.minY;
    const nx = this.nx = Math.max(2, Math.round((stock.maxX - stock.minX) / res) + 1), ny = this.ny = Math.max(2, Math.round((stock.maxY - stock.minY) / res) + 1);
    const G = this.G = new Float32Array(nx * ny), M = this.M = new Float32Array(nx * ny).fill(-Infinity);
    const h2 = res / 2;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = stock.minX + i * res, y = stock.minY + j * res, k = j * nx + i;
      // the highest of the cell: its centre and corners (stock shapes and the model are sampled coarser or finer)
      let top = -Infinity, mt = -Infinity;
      for (const [dx, dy] of [[0, 0], [-h2, -h2], [h2, -h2], [-h2, h2], [h2, h2]]) {
        top = Math.max(top, stockTopAt(stock, Math.min(stock.maxX, Math.max(stock.minX, x + dx)), Math.min(stock.maxY, Math.max(stock.minY, y + dy))));
        if (model) {
          const mi = Math.round((x + dx - model.minX) / model.res), mj = Math.round((y + dy - model.minY) / model.res);
          for (let b = Math.max(0, mj - 1); b <= Math.min(model.ny - 1, mj + 1); b++) for (let a = Math.max(0, mi - 1); a <= Math.min(model.nx - 1, mi + 1); a++) mt = Math.max(mt, model.h[b * model.nx + a]);
        }
      }
      M[k] = mt;
      G[k] = Math.max(top, mt);
    }
  }
  // cutting profile of a tool: height above its tip at distance d from the axis
  static profile(tool) {
    const R = Math.max(0.05, (+tool.dia || 1) / 2), half = ((+tool.angle || 90) / 2) * (Math.PI / 180), tip = (+tool.tip || 0) / 2, cr = cornerOf(tool);
    if (tool.type === 'ball') return d => R - Math.sqrt(Math.max(0, R * R - d * d));
    if (tool.type === 'chamfer' || tool.type === 'drill' || tool.type === 'center' || tool.type === 'spot') return d => Math.max(0, d - tip) / Math.tan(half);
    if (cr > 0) return d => (d <= R - cr ? 0 : cr - Math.sqrt(Math.max(0, cr * cr - (d - (R - cr)) ** 2)));
    return () => 0;
  }
  cutMove(a, b, tool) {
    const { res, nx, ny, G, M, minX, minY } = this, R = Math.max(0.05, (+tool.dia || 1) / 2);
    let st = this.stamps?.get(tool);
    if (!st) {
      // only cells that lie inside the tool with half a cell to spare: the edge of the cut stays standing
      const prof = StockField.profile(tool), rc = Math.ceil(R / res), offs = [];
      for (let dj = -rc; dj <= rc; dj++) for (let di = -rc; di <= rc; di++) { const d = Math.hypot(di * res, dj * res) + res * 0.75; if (d <= R) offs.push(di, dj, prof(d)); }
      (this.stamps ||= new Map()).set(tool, (st = offs));
    }
    const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(1, Math.ceil(L / (res * 0.5)));
    for (let q = 0; q <= n; q++) {
      const x = a.x + ((b.x - a.x) * q) / n, y = a.y + ((b.y - a.y) * q) / n, z = a.z + ((b.z - a.z) * q) / n;
      const ci = Math.round((x - minX) / res), cj = Math.round((y - minY) / res);
      for (let o = 0; o < st.length; o += 3) {
        const i = ci + st[o], j = cj + st[o + 1];
        if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
        const k = j * nx + i, v = Math.max(z + st[o + 2], M[k]);
        if (v < G[k]) G[k] = v;
      }
    }
  }
  // highest material under a tool of radius rad travelling straight from a to b
  maxAlong(ax, ay, bx, by, rad) {
    const { res, nx, ny, G, minX, minY } = this, rr = rad + res, rc = Math.ceil(rr / res);
    const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / (res * 0.5)));
    let top = -Infinity;
    for (let q = 0; q <= n; q++) {
      const x = ax + ((bx - ax) * q) / n, y = ay + ((by - ay) * q) / n;
      const ci = Math.round((x - minX) / res), cj = Math.round((y - minY) / res);
      for (let dj = -rc; dj <= rc; dj++) for (let di = -rc; di <= rc; di++) {
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= nx || j >= ny || Math.hypot(di * res, dj * res) > rr + res) continue;
        if (G[j * nx + i] > top) top = G[j * nx + i];
      }
    }
    return top;
  }
}

// Retracts between two cuts go only as high as the material left on the way needs (plus the safe distance)
// instead of up to the retract height: [up, across, down] runs of rapids are rewritten, everything else stays.
// The field is cut along the way, so material this operation has already removed counts as gone.
function shortLinks(moves, tool, field, safeDist, linkZ) {
  const out = [], n = moves.length;
  const R = Math.max(0.05, (+tool.dia || 1) / 2);
  let saved = 0, links = 0;
  let i = 0;
  while (i < n) {
    const m = moves[i], prev = out[out.length - 1];
    if (m.t !== 'r' || !prev || !Number.isFinite(prev.x)) {
      if (prev && m.t !== 'r' && Number.isFinite(m.x) && Number.isFinite(prev.x) && m.a == null) field.cutMove(prev, m, tool);
      out.push(m); i++;
      continue;
    }
    // run of rapids from A (= prev) to B
    let j = i;
    while (j + 1 < n && moves[j + 1].t === 'r') j++;
    const A = prev, B = moves[j], run = moves.slice(i, j + 1);
    const zTop = Math.max(...run.map(q => q.z));
    // shape: straight up at A, across at the top, straight down at B (nothing else is touched)
    const plain = Object.keys(B).every(k => 'txyz'.includes(k)) && run.every((q, k) => {
      const p0 = k ? run[k - 1] : A, dxy = Math.hypot(q.x - p0.x, q.y - p0.y);
      return dxy < 1e-6 || (Math.abs(q.z - zTop) < 1e-6 && Math.abs(p0.z - zTop) < 1e-6);
    });
    const dist = Math.hypot(B.x - A.x, B.y - A.y);
    if (plain && j + 1 < n && zTop >= linkZ - 1e-6 && dist > 1e-6 && A.z < zTop - 1e-6) {
      const need = field.maxAlong(A.x, A.y, B.x, B.y, R + 0.5) + safeDist;
      // a straight feed down follows at B: it may start right above the material instead of at B's height
      const nx = moves[j + 1], plunge = nx.t === 'f' && Math.hypot(nx.x - B.x, nx.y - B.y) < 1e-6 && nx.z < B.z - 1e-6;
      const zh = Math.max(A.z, plunge ? nx.z : B.z, need);
      if (Number.isFinite(zh) && zh < zTop - 0.5) {
        if (zh > A.z + 1e-6) out.push({ t: 'r', x: A.x, y: A.y, z: zh });
        out.push({ t: 'r', x: B.x, y: B.y, z: zh });
        if (B.z < zh - 1e-6) out.push({ t: 'r', x: B.x, y: B.y, z: B.z });
        saved += 2 * (zTop - zh) - 0; links++;
        i = j + 1;
        continue;
      }
    }
    for (const q of run) out.push(q);
    i = j + 1;
  }
  return { moves: out, links, saved };
}

// Material left after a milling setup, as a height field in that setup's frame: the stock shape cut by
// every toolpath (flat or ball end). Used as the stock of the next setup ("Von vorherigem Setup").
export function remainingStock(gen) {
  const s = gen?.stock;
  if (!s || gen.kind === 'turn') return null;
  const res = Math.max(0.3, Math.min(1, Math.max(s.maxX - s.minX, s.maxY - s.minY) / 250));
  const nx = Math.max(2, Math.round((s.maxX - s.minX) / res) + 1), ny = Math.max(2, Math.round((s.maxY - s.minY) / res) + 1);
  const h = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = stockTopAt(s, s.minX + i * res, s.minY + j * res);
  const cut = (x, y, z, R, ball) => {
    const i0 = Math.max(0, Math.floor((x - R - s.minX) / res)), i1 = Math.min(nx - 1, Math.ceil((x + R - s.minX) / res));
    const j0 = Math.max(0, Math.floor((y - R - s.minY) / res)), j1 = Math.min(ny - 1, Math.ceil((y + R - s.minY) / res));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = s.minX + i * res - x, dy = s.minY + j * res - y, d2 = dx * dx + dy * dy;
      if (d2 > R * R) continue;
      const t = ball ? z + R - Math.sqrt(R * R - d2) : z, k = j * nx + i;
      if (h[k] > t) h[k] = t;
    }
  };
  for (const op of gen.ops || []) {
    const r = gen.results.get(op.id);
    if (op.enabled === false || !r || r.error || r.disabled || !r.moves?.length || !r.tool) continue;
    const R = Math.max(0.05, (+r.tool.dia || 1) / 2), ball = r.tool.type === 'ball';
    let a = null;
    for (const m of r.moves) {
      if (a) {
        const n = Math.min(5000, Math.max(1, Math.ceil(Math.hypot(m.x - a.x, m.y - a.y, m.z - a.z) / Math.max(res, R / 3))));
        for (let q = 1; q <= n; q++) cut(a.x + (m.x - a.x) * (q / n), a.y + (m.y - a.y) * (q / n), a.z + (m.z - a.z) * (q / n), R, ball);
      } else cut(m.x, m.y, m.z, R, ball);
      a = m;
    }
  }
  return { minX: s.minX, minY: s.minY, nx, ny, res, h, bottom: s.bottom };
}
// that material seen from above in another setup: Mi maps this setup's frame into the previous one
function projectRemaining(rem, Mi, st) {
  const res = Math.max(0.3, Math.min(1, Math.max(st.maxX - st.minX, st.maxY - st.minY) / 250));
  const nx = Math.max(2, Math.round((st.maxX - st.minX) / res) + 1), ny = Math.max(2, Math.round((st.maxY - st.minY) / res) + 1);
  const e = Mi.elements, h = new Float32Array(nx * ny).fill(-Infinity), hb = new Float32Array(nx * ny).fill(-Infinity);
  const inside = (x, y, z) => {
    const px = e[0] * x + e[4] * y + e[8] * z + e[12], py = e[1] * x + e[5] * y + e[9] * z + e[13], pz = e[2] * x + e[6] * y + e[10] * z + e[14];
    const i = Math.round((px - rem.minX) / rem.res), j = Math.round((py - rem.minY) / rem.res);
    if (i < 0 || j < 0 || i >= rem.nx || j >= rem.ny) return false;
    return pz > rem.bottom + 0.02 && pz < rem.h[j * rem.nx + i] - 0.02;
  };
  const dz = Math.min(res, 0.2), H = st.top - st.bottom;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = st.minX + i * res, y = st.minY + j * res;
    for (let k = 0; k * dz <= H + 1e-9; k++) {
      const z = st.top - k * dz;
      if (!inside(x, y, z)) continue;
      // refine the surface between the last empty and the first filled sample
      let lo = z, hi = Math.min(st.top, z + dz);
      if (k > 0) for (let it = 0; it < 6; it++) { const mid = (lo + hi) / 2; if (inside(x, y, mid)) lo = mid; else hi = mid; }
      h[j * nx + i] = lo;
      // where this piece of material ends downwards (air below it, e.g. under a thin skin)
      let kk = k + 1;
      while (kk * dz <= H + 1e-9 && inside(x, y, st.top - kk * dz)) kk++;
      hb[j * nx + i] = kk * dz <= H + 1e-9 ? st.top - kk * dz + dz / 2 : -Infinity;
      break;
    }
  }
  return { minX: st.minX, minY: st.minY, nx, ny, res, h, hb };
}

// Generates every operation of one setup in that setup's machine frame.
// bodies machined in a setup: the chosen ones (or all), never the fixtures
export function setupBodies(bodies, setup) {
  const fx = new Set(setup.fixtures || []);
  if (setup.stockMode === 'solid' && setup.stockBody) fx.add(setup.stockBody);
  let use = bodies.filter(b => !fx.has(b.id));
  if (Array.isArray(setup.bodies) && setup.bodies.length) use = use.filter(b => setup.bodies.includes(b.id));
  return use;
}

// Results of single operations, reused while nothing they depend on has changed (recomputes only the
// edited operation and the ones after it): key = model + setup/tools/sketches + all earlier ops of the setup + op.
const OP_CACHE = new Map(), OP_CACHE_MAX = 80;
const hashStr = str => {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36) + ':' + str.length;
};
// op fields that do not change the toolpath (and geometry objects that are described by other fields)
const opJson = op => JSON.stringify(op, (k, v) => (k === 'name' || k === 'faceGroupGeo' || k === 'ignoreGeo' || k === 'notes' ? undefined : v));
export function clearOpCache() { OP_CACHE.clear(); }

export function generateSetup(project, allBodies, setup, prevGen = null, modelKey = null) {
  const bodies = setupBodies(allBodies, setup);
  if (setup.kind === 'turn') {
    const m = findMachine(project, setup.machine);
    return generateTurnSetup(project, bodies, setup, m, m?.rapid || RAPID_FEED, { curves: (op, toolR) => liveCurves(op, project, toolR), manual: manualResult });
  }
  T = setupMatrix(setup);
  const results = new Map();
  const tBodies = bodies.map(b => ({ geometry: b.geometry.clone().applyMatrix4(T) }));
  const box = new THREE.Box3();
  for (const b of tBodies) { b.geometry.computeBoundingBox(); if (b.geometry.attributes.position.count) box.union(b.geometry.boundingBox); }
  const ops = project.cam.ops.filter(o => (o.setup || project.cam.setups[0].id) === setup.id);
  if (box.isEmpty()) return { stock: null, results, T, ops, error: 'Noch kein Körper vorhanden – erst in KONSTRUKTION modellieren.' };
  const hmRes = st => Math.max(0.25, Math.min(0.6, Math.max(st.maxX - st.minX, st.maxY - st.minY) / 300));
  const stock = computeStock(box, setup, { bodies: tBodies, all: allBodies, T, project, prevGen, heightmap: (bs, st) => buildHeightmap(bs, st, hmRes(st)) });
  const machine = findMachine(project, setup.machine);
  let hm = null;
  const ctx = {
    setup,
    bodies: tBodies,
    rapid: machine?.rapid || RAPID_FEED,
    heightmap: () => (hm ||= buildHeightmap(tBodies, stock, hmRes(stock))),
  };
  // everything an op can read besides itself and the earlier ops (null model key = no caching)
  const { ops: _o, ncPrograms: _n, ...camRest } = project.cam;
  let chain = modelKey == null ? null : hashStr(modelKey + '|' + (prevGen?.cacheKey || '') + '|' + JSON.stringify(camRest) + '|' + JSON.stringify(project.features) + '|' + JSON.stringify(machine || null));
  let hits = 0;
  // the material while the setup is machined (built when an operation asks for it): cut by the operations so far
  let field = null;
  const fieldUpTo = k => {
    field ||= Object.assign(new StockField(stock, ctx.heightmap()), { done: 0 });
    for (let q = field.done; q < k; q++) {
      const r = results.get(ops[q].id);
      if (!r || r.error || r.disabled || !r.moves?.length || !r.tool || r.rotary) continue;
      for (let w = 1; w < r.moves.length; w++) if (r.moves[w].t !== 'r' && Number.isFinite(r.moves[w - 1].x)) field.cutMove(r.moves[w - 1], r.moves[w], r.tool);
    }
    field.done = Math.max(field.done, k);
  };
  for (const op of ops) {
    if (chain) chain = hashStr(chain + opJson(op));
    if (op.enabled === false) { results.set(op.id, { moves: [], disabled: true }); continue; }
    const hit = chain && OP_CACHE.get(chain);
    if (hit) { OP_CACHE.delete(chain); OP_CACHE.set(chain, hit); results.set(op.id, hit); hits++; continue; }
    let res;
    try {
      const t0 = performance.now();
      ctx.prior = ops.slice(0, ops.indexOf(op)).map(o => results.get(o.id)).filter(Boolean);
      res = generateOp(op, project, stock, ctx);
      if (op.patKind && op.patKind !== 'none' && !res.rotary && !res.multi && !res.manual && op.type !== 'probe') {
        applyPattern(res, op, originOf(setup, stock));
        Object.assign(res, stats(res.moves, ctx.rapid));
      }
      // "Kürzester sicherer Weg": needs the material as it stands before this operation
      if (op.retractPolicy === 'stock' && res.moves?.length && res.tool && !res.rotary && op.type !== 'probe' && !(setup.fixtures || []).length) {
        fieldUpTo(ops.indexOf(op));
        const sl = shortLinks(res.moves, res.tool, field, Math.max(0.2, +(op.safeDist ?? 1)), res.heights?.retract ?? stock.top);
        field.done = ops.indexOf(op) + 1; // shortLinks has cut this operation into the field
        if (sl.links) { res.moves = sl.moves; Object.assign(res, stats(res.moves, ctx.rapid), { shortLinks: { n: sl.links, saved: sl.saved } }); }
      }
      // a thread mill around a pin cannot clear its own way
      if (op.type === 'thread' && op.side === 'outside' && res.moves?.length) {
        const share = fullStockShare(res, ctx.prior, stock);
        if (share > 0.1) { res.fullStock = share; res.warning = 'Der Gewindefräser läuft im vollen Material: Den Zapfen vorher freifräsen (2D-Kontur außen um den Zapfen bis zur Gewindetiefe).'; }
      }
      res.calcMs = performance.now() - t0;
    } catch (err) {
      res = { error: err.message, moves: [] };
    }
    results.set(op.id, res);
    if (chain) {
      OP_CACHE.set(chain, res);
      while (OP_CACHE.size > OP_CACHE_MAX) OP_CACHE.delete(OP_CACHE.keys().next().value);
    }
  }
  tBodies.forEach(b => b.geometry.dispose());
  checkFixtures(allBodies, setup, results);
  return { stock, results, T, ops, machine, cacheKey: chain, cacheHits: hits };
}
