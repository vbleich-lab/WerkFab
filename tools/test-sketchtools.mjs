// Tests for the extra sketch drawing methods (node tools/test-sketchtools.mjs)
import { centerRect, rect3, circle2, circleThrough, centerArc } from '../js/sketchtools.js';
const ok = (n, c, x = '') => { console.log((c ? 'OK   ' : 'FEHL ') + n + '  ' + x); if (!c) process.exitCode = 1; };
const J = JSON.stringify;
ok('Mittelpunkt-Rechteck', J(centerRect([10, 5], [16, 9])) === J({ x: 4, y: 1, w: 12, h: 8 }), J(centerRect([10, 5], [16, 9])));
ok('Mittelpunkt-Rechteck (Ecke links unten)', J(centerRect([0, 0], [-3, -2])) === J({ x: -3, y: -2, w: 6, h: 4 }));
ok('3-Punkt-Rechteck achsparallel', J(rect3([0, 0], [10, 0], [7, 4])) === J([[0, 0], [10, 0], [10, 4], [0, 4]]), J(rect3([0, 0], [10, 0], [7, 4])));
const r = rect3([0, 0], [6, 8], [0, 20]);
const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
ok('3-Punkt-Rechteck gedreht (rechte Winkel)', r && Math.abs(d(r[0], r[2]) ** 2 - d(r[0], r[1]) ** 2 - d(r[1], r[2]) ** 2) < 1e-6, J(r));
ok('2-Punkt-Kreis', J(circle2([0, 0], [10, 0])) === J({ cx: 5, cy: 0, r: 5 }));
ok('3-Punkt-Kreis', J(circleThrough([5, 0], [0, 5], [-5, 0])) === J({ cx: 0, cy: 0, r: 5 }), J(circleThrough([5, 0], [0, 5], [-5, 0])));
ok('3-Punkt-Kreis kollinear → null', circleThrough([0, 0], [1, 1], [2, 2]) === null);
const a = centerArc([0, 0], [10, 0], [0, 3]);
ok('Mittelpunkt-Bogen (Viertel, Ende auf Kreis)', J(a) === J([[10, 0], [7.0711, 7.0711], [0, 10]]), J(a));
const b = centerArc([0, 0], [10, 0], [0, -3]);
ok('Mittelpunkt-Bogen im Uhrzeigersinn', b[1][1] < 0 && J(b[2]) === J([0, -10]), J(b));
import { endTangent, tangentArc } from '../js/sketchtools.js';
{
  const ents = [{ id: 'L', type: 'poly', pts: [[0, 0], [10, 0]] }, { id: 'A', type: 'poly', curve: 'arc', pts: [[10, 0], [17.0711, 2.9289], [20, 10]] }];
  const t = endTangent(ents, 'L:p1');
  ok('Tangente am Linienende', JSON.stringify(t) === JSON.stringify({ p: [10, 0], T: [1, 0], k: 0, curve: 'L:l0' }), JSON.stringify(t));
  const ta = endTangent(ents, 'A:p2');
  ok('Tangente am Bogenende (nach oben)', ta && Math.abs(ta.T[0]) < 1e-3 && ta.T[1] > 0.999, JSON.stringify(ta));
  const q = tangentArc([10, 0], [1, 0], [20, 10]);
  ok('Tangentialbogen = Viertelkreis', JSON.stringify(q) === JSON.stringify([[10, 0], [17.0711, 2.9289], [20, 10]]), JSON.stringify(q));
  const q2 = tangentArc([10, 0], [1, 0], [10, -20]);
  ok('Tangentialbogen nach rechts unten (Halbkreis)', q2 && JSON.stringify(q2[1]) === JSON.stringify([20, -10]), JSON.stringify(q2));
  ok('geradeaus → kein Bogen', tangentArc([0, 0], [1, 0], [5, 0]) === null);
  ok('Mittelpunkt eines Linienzugs → keine Tangente', endTangent([{ id: 'P', type: 'poly', pts: [[0, 0], [1, 0], [1, 1]] }], 'P:p1') === null);
}

// circles touching lines
{
  const { lineSegAt, circleTan2, circleTan3 } = await import('../js/sketchtools.js');
  const near = (k, c, r) => !!k && Math.abs(k.cx - c[0]) < 1e-9 && Math.abs(k.cy - c[1]) < 1e-9 && Math.abs(k.r - r) < 1e-9;
  const box = [{ type: 'rect', id: 'r', x: 0, y: 0, w: 10, h: 6 }];
  const bottom = lineSegAt(box, [5, 0.1], 1), left = lineSegAt(box, [0.1, 3], 1), top = lineSegAt(box, [5, 5.9], 1);
  ok('Linie unter dem Klick: Rechteckseite', !!bottom && J(bottom.a) === J([0, 0]) && J(bottom.b) === J([10, 0]) && lineSegAt(box, [5, 3], 1) === null);
  ok('Kreis an zwei Linien: Mitte auf der Winkelhalbierenden', near(circleTan2([bottom, left], [2, 2.5]), [2.25, 2.25], 2.25), J(circleTan2([bottom, left], [2, 2.5])));
  ok('Kreis an zwei parallelen Linien: zwischen ihnen, außerhalb keiner', near(circleTan2([bottom, top], [4, 1]), [4, 3], 3) && circleTan2([bottom, top], [5, 20]) === null);
  ok('Kreis an drei Linien: drei Seiten des Rechtecks', near(circleTan3([bottom, left, top], [3, 3]), [3, 3], 3));
  const tri = [{ type: 'poly', id: 'p', closed: true, pts: [[0, 0], [4, 0], [0, 3]] }];
  const s = [[2, 0], [0, 1.5], [2, 1.5]].map(p => lineSegAt(tri, p, 0.5));
  ok('Kreis an drei Linien: Inkreis des Dreiecks 3-4-5', near(circleTan3(s, [1, 1]), [1, 1], 1), J(circleTan3(s, [1, 1])));
  ok('Kreis an drei parallelen Linien → null', circleTan3([bottom, top, { a: [0, 2], b: [10, 2] }], [5, 3]) === null);
}

// conic, blend curve, slot along an arc, break
{
  const { conicPts, blendPts, arcSlot, breakAt, breakRef } = await import('../js/sketchtools.js');
  const c = conicPts([0, 0], [10, 0], [5, 10]);
  ok('Konische Kurve: von Ende zu Ende, Scheitel auf halber Höhe (Rho 0,5)', c.length === 13 && J(c[0]) === J([0, 0]) && J(c[12]) === J([10, 0]) && J(c[6]) === J([5, 5]), J(c[6]));
  ok('Konische Kurve: Rho 0,75 liegt näher an der Spitze', J(conicPts([0, 0], [10, 0], [5, 10], 0.75)[6]) === J([5, 7.5]));
  const b = blendPts([0, 0], [1, 0], [9, 3], [-1, 0]);
  ok('Verschmelzungskurve: Enden und Richtung an beiden Enden', b.length === 13 && J(b[0]) === J([0, 0]) && J(b[12]) === J([9, 3]) && Math.abs(b[1][1]) < 0.08 && Math.abs(b[11][1] - 3) < 0.08 && b[1][0] > 0 && b[11][0] < 9, J([b[1], b[11]]));
  ok('Verschmelzungskurve: gleiche Punkte → null', blendPts([1, 1], [1, 0], [1, 1], [0, 1]) === null);
  const s = arcSlot([0, 0], [10, 0], [0, 10], 2);
  const cl = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-3;
  ok('Langloch am Bogen: vier Bögen, geschlossen', s.length === 4 && s.every((a, i) => cl(a[2], s[(i + 1) % 4][0])));
  ok('Langloch am Bogen: außen R12, innen R8, Kappen 2 über das Ende hinaus', cl(s[0][0], [12, 0]) && cl(s[0][2], [0, 12]) && cl(s[2][0], [0, 8]) && cl(s[2][2], [8, 0]) && cl(s[1][1], [-2, 10]) && cl(s[3][1], [10, -2]), J([s[1][1], s[3][1]]));
  ok('Langloch am Bogen: zu breit oder ohne Winkel → null', arcSlot([0, 0], [10, 0], [0, 10], 10) === null && arcSlot([0, 0], [10, 0], [20, 0], 2) === null);
  const ents = [{ id: 'L', type: 'poly', pts: [[0, 0], [10, 0], [10, 10]] }, { id: 'R', type: 'poly', closed: true, pts: [[20, 0], [30, 0], [30, 5]] }, { id: 'A', type: 'poly', curve: 'arc', pts: [[0, 20], [5, 25], [10, 20]] }];
  const r = breakAt(ents, [10.2, 4], 1);
  ok('Auftrennen: Stelle auf der zweiten Strecke', J(r) === J({ id: 'L', seg: 1, q: [10, 4] }), J(r));
  ok('Auftrennen: nicht am Ende, nicht bei geschlossenen Formen oder Bögen', breakAt(ents, [0.05, 0], 1) === null && breakAt(ents, [25, 0], 1) === null && breakAt(ents, [5, 25], 1) === null);
  ok('Auftrennen: Bezüge wandern mit', breakRef('L:p0', 'L', 1, 'N') === 'L:p0' && breakRef('L:p1', 'L', 1, 'N') === 'L:p1' && breakRef('L:p2', 'L', 1, 'N') === 'N:p1' && breakRef('L:l0', 'L', 1, 'N') === 'L:l0' && breakRef('L:l1', 'L', 1, 'N') === null && breakRef('X:p2', 'L', 1, 'N') === 'X:p2' && breakRef('L', 'L', 1, 'N') === 'L');
}

// control-point spline
{
  const { bsplinePts } = await import('../js/sketchtools.js');
  const q = bsplinePts([[0, 0], [0, 10], [10, 10], [10, 0]]);
  ok('Kontrollpunkt-Spline: beginnt und endet an den Endpunkten, Mitte der Bézierkurve', J(q[0]) === J([0, 0]) && J(q[q.length - 1]) === J([10, 0]) && J(q[q.length / 2 | 0]) === J([5, 7.5]), J(q[q.length / 2 | 0]));
  const l = bsplinePts([[0, 0], [10, 0]]);
  ok('Kontrollpunkt-Spline: zwei Punkte → Gerade', J(l[0]) === J([0, 0]) && J(l[l.length - 1]) === J([10, 0]) && l.every(p => p[1] === 0));
  const m = bsplinePts([[0, 0], [5, 8], [10, 0], [15, 8], [20, 0], [25, 8]]);
  ok('Kontrollpunkt-Spline: sechs Punkte, bleibt in der Hülle', m.length === 25 && m.every(p => p[1] >= -1e-9 && p[1] <= 8 && p[0] >= 0 && p[0] <= 25) && J(m[24]) === J([25, 8]), m.length);
  ok('Kontrollpunkt-Spline: ein Punkt → null', bsplinePts([[1, 1]]) === null);
}

// Geometrische Anordnung: points filling an outline
{
  const { fillPoints } = await import('../js/sketchtools.js');
  const sq = [[0, 0], [40, 0], [40, 40], [0, 40]];
  const g = fillPoints([sq], { spacing: 10, margin: 4 });
  ok('Anordnung, Raster: Quadrat 40 mit Abstand 10 und Rand 4 → 3 × 3 Punkte um die Mitte', g.length === 9 && g.some(p => p[0] === 20 && p[1] === 20) && g.every(p => p[0] >= 10 && p[0] <= 30), String(g.length));
  const hole = [[15, 15], [25, 15], [25, 25], [15, 25]];
  ok('Anordnung: ein Umriss im Umriss ist ein Loch', fillPoints([sq, hole], { spacing: 10, margin: 1 }).length === 8);
  const h = fillPoints([sq], { layout: 'hex', spacing: 10, margin: 0.5 });
  const dmin = Math.min(...h.flatMap((p, i) => h.slice(i + 1).map(q => Math.hypot(p[0] - q[0], p[1] - q[1]))));
  ok('Anordnung, versetzt: mehr Punkte als im Raster, kleinster Abstand bleibt 10', h.length > 16 && Math.abs(dmin - 10) < 1e-6, `${h.length} ${dmin}`);
  const r = fillPoints([sq], { layout: 'rings', spacing: 8, margin: 1 });
  ok('Anordnung, Ringe: Mitte plus Ringe im Abstand 8', r.some(p => p[0] === 20 && p[1] === 20) && r.filter(p => Math.abs(Math.hypot(p[0] - 20, p[1] - 20) - 8) < 1e-5).length === 6 && r.length > 13, String(r.length));
  const a = fillPoints([sq], { spacing: 10, margin: 1, anchor: [3, 3] });
  ok('Anordnung: das Raster läuft durch den Ankerpunkt', a.some(p => p[0] === 3 && p[1] === 3) && a.length === 16, String(a.length));
  ok('Anordnung: gedreht um 45° und begrenzt', fillPoints([sq], { spacing: 10, angle: 45 }).length >= 7 && fillPoints([sq], { spacing: 1, limit: 50 }).length === 50 && fillPoints([sq], { spacing: 0 }).length === 0);
}

// link that continues the curvature
{
  const { blendG2, endTangent } = await import('../js/sketchtools.js');
  const curv = (P, i) => { const a = P[i - 1], b = P[i], c = P[i + 1], cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); return (2 * cr) / (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) * Math.hypot(c[0] - a[0], c[1] - a[1])); };
  // from a line end (0,0) heading +X to an arc end of radius 10
  const q = blendG2([0, 0], [1, 0], 0, [300, 100], [-1, 0], -0.01, 100);
  ok('Krümmungsstetig: beginnt und endet in den Punkten, läuft in Richtung der Enden los', q[0][0] === 0 && q[100][0] === 300 && q[100][1] === 100 && Math.abs(q[1][1]) < 0.05 && Math.abs(q[99][1] - 100) < 0.05);
  ok('Krümmungsstetig: Krümmung am Linienende 0, am Bogenende 1/100', Math.abs(2 * curv(q, 1) - curv(q, 2)) < 0.0003 && Math.abs(Math.abs(2 * curv(q, 99) - curv(q, 98)) - 0.01) < 0.0003, `${(2 * curv(q, 1) - curv(q, 2)).toFixed(5)} ${(2 * curv(q, 99) - curv(q, 98)).toFixed(5)} (auf das Ende hochgerechnet), y nach dem ersten Schritt ${q[1][1]}`);
  // the arc's own bend comes from its end: arc through (10,0) (7.07,7.07) (0,10) about the origin, end (0,10)
  const ents = [{ id: 'a', type: 'poly', curve: 'arc', pts: [[10, 0], [7.0711, 7.0711], [0, 10]], closed: false }, { id: 'l', type: 'poly', pts: [[0, 0], [5, 0]], closed: false }];
  const ta = endTangent(ents, 'a:p2'), tl = endTangent(ents, 'l:p1');
  ok('Ende eines Bogens: Krümmung 1/r nach links (läuft gegen den Uhrzeigersinn weiter), Linie 0', Math.abs(ta.k - 0.1) < 1e-4 && Math.abs(ta.T[0] + 1) < 1e-4 && tl.k === 0, JSON.stringify(ta));
  // continuing a circle onto itself: half a circle of radius 5 between two arc ends stays close to the circle
  const h = blendG2([5, 0], [0, 1], 0.2, [-5, 0], [0, 1], -0.2, 200), far = Math.max(...h.map(p => Math.abs(Math.hypot(p[0], p[1]) - 5)));
  ok('Krümmungsstetig: zwischen zwei Enden desselben Kreises bleibt die Kurve nahe am Kreis', far < 0.1 && Math.abs(Math.abs(curv(h, 100)) - 0.2) < 0.02, far.toFixed(3));
}
