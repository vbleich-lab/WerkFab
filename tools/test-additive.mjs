// Additive manufacturing without a browser: slicing, walls, solid layers, infill, supports and G-code.
// Run: node tools/test-additive.mjs
import './lib/node-env.mjs';
const { planPrint, printGcode, parseGcode, sliceTriangles } = await import('../js/additive.js');
const ok = (n, c, x = '') => { console.log((c ? 'OK   ' : 'FEHL ') + n + '  ' + x); if (!c) process.exitCode = 1; };
// axis-parallel box as a triangle soup
const box = (x0, y0, z0, x1, y1, z1) => {
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  return new Float32Array(f.flatMap(t => t.flatMap(i => v[i])));
};
const cat = (...a) => { const o = new Float32Array(a.reduce((s, x) => s + x.length, 0)); let k = 0; for (const x of a) { o.set(x, k); k += x.length; } return o; };
const kinds = l => new Set(l.paths.map(p => p.k));

const cube = box(0, 0, 0, 20, 20, 20);
ok('Schnitt durch den Würfel: eine geschlossene Kontur', sliceTriangles(cube, 10.00001).length === 1);
const p = planPrint([cube], {});
ok('Schichtzahl', p.stats.layers === 100, `${p.stats.layers}`);
ok('Schichtfläche 400 mm²', p.layers.every(l => Math.abs(l.area - 400) < 0.5), `${p.layers[50].area.toFixed(2)}`);
const outer = p.layers[50].paths.filter(q => q.k === 'outer');
ok('Außenwand liegt eine halbe Bahnbreite innen', outer.length === 1 && Math.abs(outer[0].len - 4 * (20 - 0.45)) < 0.6, `${outer[0]?.len.toFixed(2)}`);
ok('Zwei Wände je Schicht', p.layers[50].paths.filter(q => q.k === 'inner').length === 1);
ok('Boden und Decke voll, Mitte mit Füllung', kinds(p.layers[0]).has('solid') && !kinds(p.layers[0]).has('infill') && kinds(p.layers[99]).has('solid') && kinds(p.layers[50]).has('infill') && !kinds(p.layers[50]).has('solid'));
ok('Vier Boden- und vier Deckschichten', kinds(p.layers[3]).has('solid') && !kinds(p.layers[4]).has('solid') && kinds(p.layers[96]).has('solid') && !kinds(p.layers[95]).has('solid'));
ok('Schürze nur in der ersten Schicht', kinds(p.layers[0]).has('skirt') && !kinds(p.layers[1]).has('skirt'));
ok('Auf der Bauplatte zentriert', (() => { let a = Infinity, b = -Infinity; for (const q of p.layers[50].paths) for (const t of q.pts) { a = Math.min(a, t[0]); b = Math.max(b, t[0]); } return Math.abs((a + b) / 2 - 110) < 0.05; })());
ok('Kein Hinweis beim Würfel', p.warnings.length === 0, p.warnings.join('; '));

const full = planPrint([cube], { infill: 100, skirt: 0 });
const vol = full.stats.filament * Math.PI * 0.875 ** 2;
ok('100 % Füllung: Filamentvolumen = Würfelvolumen', Math.abs(vol - 8000) / 8000 < 0.08, `${vol.toFixed(0)} mm³`);
const half = planPrint([cube], { infill: 50, skirt: 0 }), none = planPrint([cube], { infill: 0, skirt: 0 });
ok('Füllgrad wirkt', none.stats.filament < p.stats.filament && p.stats.filament < half.stats.filament && half.stats.filament < full.stats.filament);
ok('Ohne Füllung keine Füllbahnen', !none.layers.some(l => kinds(l).has('infill')));
ok('Drei Wände', planPrint([cube], { walls: 3 }).layers[50].paths.filter(q => q.k === 'inner').length === 2);
ok('Rand statt Schürze', planPrint([cube], { brim: 5 }).layers[0].paths.filter(q => q.k === 'skirt').length === 5);
ok('Dickere Schichten: weniger Schichten', planPrint([cube], { layer: 0.3, firstLayer: 0.3 }).stats.layers === 67, `${planPrint([cube], { layer: 0.3, firstLayer: 0.3 }).stats.layers}`);

// T shape: a wide plate on a narrow post
const tee = cat(box(8, 8, 0, 12, 12, 10), box(0, 0, 10, 20, 20, 12));
const t0 = planPrint([tee], {}), t1 = planPrint([tee], { supports: true });
ok('Überhang ohne Stützen wird gemeldet', t0.warnings.some(x => x.includes('Überhänge')) && !t0.layers.some(l => kinds(l).has('support')));
ok('Stützen unter dem Überhang bis zur Bauplatte', t1.stats.supports && t1.layers.slice(0, 48).every(l => kinds(l).has('support')) && !t1.layers.slice(50).some(l => kinds(l).has('support')));
ok('Stützen halten Abstand zum Teil', (() => { for (const q of t1.layers[20].paths.filter(q => q.k === 'support')) for (const [x, y] of q.pts) { const X = x - t1.shift[0], Y = y - t1.shift[1]; if (Math.hypot(Math.max(8 - X, 0, X - 12), Math.max(8 - Y, 0, Y - 12)) < 0.75) return false; } return true; })());
ok('Die Platte über der Stütze ist unten voll', kinds(t1.layers[49]).has('solid') || kinds(t1.layers[50]).has('solid'));
// two bodies
const two = planPrint([box(0, 0, 0, 10, 10, 5), box(20, 0, 0, 30, 10, 5)], {});
ok('Zwei Körper: zwei Außenwände je Schicht', two.layers[10].paths.filter(q => q.k === 'outer').length === 2);
ok('Zu groß für die Bauplatte wird gemeldet', planPrint([box(0, 0, 0, 300, 20, 2)], {}).warnings.some(x => x.includes('Bauplatte')));

const g = printGcode(p, 'Würfel');
const back = parseGcode(g);
ok('G-Code: Kopf mit Temperaturen', g.includes('M140 S60') && g.includes('M109 S210') && g.includes('G28'));
ok('G-Code: jede Schicht', (g.match(/^;LAYER:/gm) || []).length === 100 && back.layers.length === 100, `${back.layers.length}`);
ok('G-Code: Filamentmenge stimmt mit der Planung', Math.abs(back.filament - p.stats.filament) / p.stats.filament < 0.002, `${back.filament.toFixed(1)} / ${p.stats.filament.toFixed(1)}`);
ok('G-Code: Rückzug vor Leerfahrten', /G1 E-?[\d.]+ F2100\nG0 X/.test(g));
ok('G-Code: Lüfter ab der zweiten Schicht', g.indexOf('M106 S255') > g.indexOf(';LAYER:1') && g.indexOf('M106 S255') < g.indexOf(';LAYER:2'));
ok('G-Code: Bahnarten erkannt', new Set(back.layers[50].paths.map(q => q.k)).has('infill') && new Set(back.layers[0].paths.map(q => q.k)).has('skirt'));
ok('G-Code: alles innerhalb der Bauplatte', back.layers.every(l => l.paths.every(q => q.pts.every(([x, y]) => x >= 0 && x <= 220 && y >= 0 && y <= 220))));
ok('Druckzeit und Gewicht plausibel', p.stats.time > 600 && p.stats.time < 7200 && p.stats.weight > 2 && p.stats.weight < 10, `${Math.round(p.stats.time / 60)} min, ${p.stats.weight.toFixed(1)} g`);
