// Minimal DXF (ASCII) import/export for sketches.
// Import: LINE, ARC, CIRCLE, LWPOLYLINE (with bulges), POLYLINE/VERTEX.
// Loose lines and arcs are chained into polylines; closed chains become profiles.
// Export: R12 POLYLINE/VERTEX and CIRCLE entities (read by practically every CAD/CAM/laser tool).
import { entityOutlines } from './profiles.js';

const TAU = Math.PI * 2;

function pairs(text) {
  const lines = text.split(/\r?\n/);
  const out = [];
  for (let i = 0; i + 1 < lines.length; i += 2) out.push([+lines[i].trim(), lines[i + 1].trim()]);
  return out;
}

function arcPoints(cx, cy, r, a0, a1, ccw = true) {
  let sweep = a1 - a0;
  if (ccw) { while (sweep <= 0) sweep += TAU; } else { while (sweep >= 0) sweep -= TAU; }
  const n = Math.max(2, Math.min(256, Math.ceil((Math.abs(sweep) * r) / 0.4)));
  return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (sweep * i) / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
}

// bulge = tan(sweep/4) between two polyline vertices
function bulgePoints(p, q, b) {
  if (!b) return [q];
  const sweep = 4 * Math.atan(b);
  const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const r = d / (2 * Math.sin(Math.abs(sweep) / 2));
  const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const h = Math.sqrt(Math.max(0, r * r - (d / 2) ** 2)) * Math.sign(b) * (Math.abs(sweep) > Math.PI ? -1 : 1);
  const nx = -(q[1] - p[1]) / d, ny = (q[0] - p[0]) / d;
  const c = [mid[0] + nx * h, mid[1] + ny * h];
  const a0 = Math.atan2(p[1] - c[1], p[0] - c[0]);
  return arcPoints(c[0], c[1], r, a0, a0 + sweep, sweep > 0).slice(1);
}

export function parseDXF(text) {
  const P = pairs(text);
  let i = P.findIndex(([c, v]) => c === 2 && v === 'ENTITIES');
  if (i < 0) throw new Error('Kein ENTITIES-Abschnitt gefunden (nur ASCII-DXF wird unterstützt)');
  const circles = [], polys = [], segs = [];
  const skipped = {};
  let cur = null;
  const flush = () => {
    if (!cur) return;
    const g = cur.g;
    const num = c => (g[c] ? +g[c][0] : 0);
    if (cur.type === 'LINE') segs.push([[num(10), num(20)], [num(11), num(21)]]);
    else if (cur.type === 'CIRCLE') circles.push({ cx: num(10), cy: num(20), r: num(40) });
    else if (cur.type === 'ARC') segs.push(arcPoints(num(10), num(20), num(40), (num(50) * Math.PI) / 180, (num(51) * Math.PI) / 180, true));
    else if (cur.type === 'LWPOLYLINE') {
      const xs = g[10] || [], ys = g[20] || [];
      const closed = (num(70) & 1) === 1;
      // bulges belong to vertices; rebuild per-vertex order from the raw sequence
      const verts = cur.seq;
      const pts = [];
      for (let k = 0; k < verts.length; k++) {
        const v = verts[k], nx = verts[(k + 1) % verts.length];
        if (!pts.length) pts.push([v.x, v.y]);
        if (k === verts.length - 1 && !closed) break;
        pts.push(...bulgePoints([v.x, v.y], [nx.x, nx.y], v.b));
      }
      if (closed && pts.length > 1) pts.pop();
      if (xs.length) polys.push({ pts, closed });
    } else if (cur.type === 'POLYLINE') {
      cur.closed = (num(70) & 1) === 1;
      return; // vertices follow
    } else if (cur.type === 'VERTEX' && cur.parent) cur.parent.verts.push({ x: num(10), y: num(20), b: num(42) });
    else if (cur.type === 'SEQEND' && cur.parent) {
      const pl = cur.parent, vs = pl.verts, pts = [];
      for (let k = 0; k < vs.length; k++) {
        if (!pts.length) pts.push([vs[k].x, vs[k].y]);
        if (k === vs.length - 1 && !pl.closed) break;
        pts.push(...bulgePoints([vs[k].x, vs[k].y], [vs[(k + 1) % vs.length].x, vs[(k + 1) % vs.length].y], vs[k].b));
      }
      if (pl.closed && pts.length > 1) pts.pop();
      polys.push({ pts, closed: pl.closed });
    } else skipped[cur.type] = (skipped[cur.type] || 0) + 1;
  };
  let polyline = null;
  for (i = i + 1; i < P.length; i++) {
    const [c, v] = P[i];
    if (c === 0) {
      if (cur && cur.type === 'POLYLINE') { flush(); polyline = { verts: [], closed: cur.closed }; }
      else flush();
      if (v === 'ENDSEC') { cur = null; break; }
      cur = { type: v, g: {}, seq: [], parent: polyline };
      if (v === 'SEQEND') { flush(); polyline = null; cur = null; }
      continue;
    }
    if (!cur) continue;
    (cur.g[c] ||= []).push(v);
    if (cur.type === 'LWPOLYLINE') {
      if (c === 10) cur.seq.push({ x: +v, y: 0, b: 0 });
      else if (c === 20 && cur.seq.length) cur.seq[cur.seq.length - 1].y = +v;
      else if (c === 42 && cur.seq.length) cur.seq[cur.seq.length - 1].b = +v;
    }
  }
  flush();
  // chain loose segments end-to-end
  const tol = 1e-3;
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < tol;
  const rest = segs.map(s => s.slice());
  while (rest.length) {
    let chain = rest.shift();
    let grew = true;
    while (grew) {
      grew = false;
      for (let k = 0; k < rest.length; k++) {
        const s = rest[k];
        const head = chain[0], tail = chain[chain.length - 1];
        if (near(tail, s[0])) chain = chain.concat(s.slice(1));
        else if (near(tail, s[s.length - 1])) chain = chain.concat(s.slice(0, -1).reverse());
        else if (near(head, s[s.length - 1])) chain = s.slice(0, -1).concat(chain);
        else if (near(head, s[0])) chain = s.slice(1).reverse().concat(chain);
        else continue;
        rest.splice(k, 1);
        grew = true;
        break;
      }
    }
    const closed = chain.length > 2 && near(chain[0], chain[chain.length - 1]);
    if (closed) chain.pop();
    polys.push({ pts: chain, closed });
  }
  return { circles, polys, skipped };
}

const r6 = v => +(+v).toFixed(6);

// colours of the layers a flat pattern is written on (AutoCAD colour index): what is cut stays white/black, bends
// up red, bends down blue – as laser and press brake programs sort by layer or by colour
export const DXF_LAYERS = { 0: 7, BIEGUNG: 8, BIEGUNG_AUF: 1, BIEGUNG_AB: 5, BIEGETEXT: 2, UMFORMUNG: 3, TAFEL: 8 };
export function writeDXF(entities) {
  const out = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC'];
  // the layers in use, each with its colour (only when there is more than layer 0: plain files stay as they were)
  const layers = [...new Set(entities.map(e => e.layer || '0'))];
  if (layers.some(l => l !== '0')) {
    out.push('0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', String(layers.length));
    for (const l of layers) out.push('0', 'LAYER', '2', l, '70', '0', '62', String(DXF_LAYERS[l] ?? 7), '6', 'CONTINUOUS');
    out.push('0', 'ENDTAB', '0', 'ENDSEC');
  }
  out.push('0', 'SECTION', '2', 'ENTITIES');
  for (const e of entities) {
    // e.layer: the layer of the entity (bend lines of a flat pattern go to a layer of their own)
    const ly = e.layer || '0';
    // a note: { type: 'label', x, y, text, size, rot (degrees) } – plain ASCII, as old readers want it
    if (e.type === 'label') { out.push('0', 'TEXT', '8', ly, '10', r6(e.x), '20', r6(e.y), '30', '0', '40', r6(e.size || 2.5), '1', String(e.text).replace(/°/g, '%%d').replace(/[^\x20-\x7e]/g, '?'), '50', r6(e.rot || 0)); continue; }
    if (e.type === 'circle') { out.push('0', 'CIRCLE', '8', ly, '10', r6(e.cx), '20', r6(e.cy), '30', '0', '40', r6(e.r)); continue; }
    for (const o of entityOutlines(e)) {
      if (o.pts.length < 2) continue;
      out.push('0', 'POLYLINE', '8', ly, '66', '1', '10', '0', '20', '0', '30', '0', '70', o.closed ? '1' : '0');
      for (const [x, y] of o.pts) out.push('0', 'VERTEX', '8', ly, '10', r6(x), '20', r6(y), '30', '0');
      out.push('0', 'SEQEND', '8', ly);
    }
  }
  out.push('0', 'ENDSEC', '0', 'EOF');
  return out.join('\n');
}

// Edges of a model or of a view (js/dxfout.js): { t: 'line', a, b } · { t: 'circle', c, r, n? } · { t: 'arc', c, r,
// a0, a1, n? } (degrees, counter-clockwise; with n the centre is given in the plane's own axes) · { t: 'pline', v:
// [[x, y, bulge]], closed } · { t: 'pline3', pts, closed }, each with a layer. The layer VERDECKT (hidden edges of a
// view) is dashed and grey.
export function writeDXFEntities(ents) {
  const out = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC'];
  const layers = [...new Set(['0', ...ents.map(l => l.layer || '0')])];
  out.push('0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LTYPE', '70', '2',
    '0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0',
    '0', 'LTYPE', '2', 'DASHED', '70', '0', '3', 'Dashed __ __ __', '72', '65', '73', '2', '40', '3', '49', '2', '49', '-1',
    '0', 'ENDTAB', '0', 'TABLE', '2', 'LAYER', '70', String(layers.length));
  for (const l of layers) out.push('0', 'LAYER', '2', l, '70', '0', '62', l === 'VERDECKT' ? '8' : '7', '6', l === 'VERDECKT' ? 'DASHED' : 'CONTINUOUS');
  out.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');
  const r8 = v => +(+v).toFixed(8);
  const nrm = n => (n && !(Math.abs(n[0]) < 1e-9 && Math.abs(n[1]) < 1e-9 && n[2] > 0) ? ['210', r8(n[0]), '220', r8(n[1]), '230', r8(n[2])] : []);
  for (const e of ents) {
    const ly = e.layer || '0';
    if (e.t === 'line') out.push('0', 'LINE', '8', ly, '10', r6(e.a[0]), '20', r6(e.a[1]), '30', r6(e.a[2] || 0), '11', r6(e.b[0]), '21', r6(e.b[1]), '31', r6(e.b[2] || 0));
    else if (e.t === 'circle') out.push('0', 'CIRCLE', '8', ly, '10', r6(e.c[0]), '20', r6(e.c[1]), '30', r6(e.c[2] || 0), '40', r6(e.r), ...nrm(e.n));
    else if (e.t === 'arc') out.push('0', 'ARC', '8', ly, '10', r6(e.c[0]), '20', r6(e.c[1]), '30', r6(e.c[2] || 0), '40', r6(e.r), '50', r6(e.a0), '51', r6(e.a1), ...nrm(e.n));
    else if (e.t === 'pline') {
      out.push('0', 'POLYLINE', '8', ly, '66', '1', '10', '0', '20', '0', '30', '0', '70', e.closed ? '1' : '0');
      for (const [x, y, b] of e.v) out.push('0', 'VERTEX', '8', ly, '10', r6(x), '20', r6(y), '30', '0', ...(b ? ['42', r8(b)] : []));
      out.push('0', 'SEQEND', '8', ly);
    } else if (e.t === 'pline3') {
      out.push('0', 'POLYLINE', '8', ly, '66', '1', '10', '0', '20', '0', '30', '0', '70', e.closed ? '9' : '8');
      for (const [x, y, z] of e.pts) out.push('0', 'VERTEX', '8', ly, '10', r6(x), '20', r6(y), '30', r6(z), '70', '32');
      out.push('0', 'SEQEND', '8', ly);
    }
  }
  out.push('0', 'ENDSEC', '0', 'EOF');
  return out.join('\n');
}
