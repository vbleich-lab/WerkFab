// Surface patterns of the appearances (js/textures.js). Run: node tools/test-textures.mjs
import { TEXTURES, texValue, texTile, texFor } from '../js/textures.js';
const ok = (n, c, x = '') => { console.log((c ? 'OK   ' : 'FEHL ') + n + (x === '' ? '' : '  ' + x)); if (!c) process.exitCode = 1; };

for (const k of Object.keys(TEXTURES)) {
  const t = texTile(k, 64);
  let lo = 255, hi = 0, seam = 0;
  for (const v of t) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  // no seam: the value just before the edge of the tile equals the one just after it
  for (let q = 0; q < 50; q++) { const s = q / 50 + 0.003; seam = Math.max(seam, Math.abs(texValue(k, 1 - 1e-7, s) - texValue(k, 1e-7, s)), Math.abs(texValue(k, s, 1 - 1e-7) - texValue(k, s, 1e-7))); }
  ok(`Muster „${TEXTURES[k]}“: hat Zeichnung (hell/dunkel), bleibt im Bereich, weiche Muster ohne Naht`, hi - lo > 30 && lo >= 60 && (k === 'checker' || k === 'carbon' || seam < 0.02), `${lo}–${hi}, Naht ${seam.toFixed(4)}`);
}
ok('Holz: die Maserung läuft entlang u (quer ändert sie sich stärker)', (() => { let a = 0, b = 0; for (let i = 0; i < 200; i++) { const u = i / 200; a += Math.abs(texValue('wood', u + 0.005, 0.3) - texValue('wood', u, 0.3)); b += Math.abs(texValue('wood', 0.3, u + 0.005) - texValue('wood', 0.3, u)); } return b > 2 * a; })());
ok('Auswahl: die Darstellung gibt Muster und Kachelgröße vor', JSON.stringify(texFor({}, { tex: 'wood', texSize: 60 })) === '{"kind":"wood","size":60,"rot":0,"ox":0,"oy":0}');
ok('Auswahl: der Körper kann abschalten, ein anderes Muster wählen und es drehen/verschieben', texFor({ tex: { kind: 'none' } }, { tex: 'wood' }) === null && texFor({ tex: { kind: 'carbon', size: 8, rot: 45, ox: 2 } }, {}).rot === 45 && texFor({ tex: { size: 20 } }, { tex: 'brushed' }).size === 20 && texFor({}, {}) === null && texFor({ tex: { kind: 'gibtsnicht' } }, {}) === null);
