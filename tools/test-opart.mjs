// Pictures of the operations in the hints (js/opart.js). Run: node tools/test-opart.mjs
import './lib/node-env.mjs';
const { opArt, OP_ART_KEYS } = await import('../js/opart.js');
const { OP_TYPES } = await import('../js/cam.js');
const ok = (n, c, x = '') => { console.log((c ? 'OK   ' : 'FEHL ') + n + (x === '' ? '' : '  ' + x)); if (!c) process.exitCode = 1; };

const none = Object.keys(OP_TYPES).filter(k => k !== 'manual' && !opArt(k));
ok('Jede Operation hat ein Bild (außer Manuelle NC)', none.length === 0 && opArt('manual') === '', none.join(' '));
const bad = OP_ART_KEYS.filter(k => { const s = opArt(k); return !s.startsWith('<svg') || !s.endsWith('</svg>') || /NaN|undefined|Infinity/.test(s) || s.length > 40000; });
ok('Bilder sind gültiges SVG ohne fehlerhafte Zahlen und bleiben klein', bad.length === 0, bad.join(' '));
// everything drawn stays in the picture (0…220 × 0…130, a little room for the tool holder at the top)
const out = OP_ART_KEYS.filter(k => [...opArt(k).matchAll(/class="oa-(?:path|part|cut)[^"]*" d="([^"]+)"/g)].some(m => { const v = m[1].match(/-?\d+(\.\d+)?/g).map(Number); return v.some(q => q < -2 || q > 222); }));
ok('Bahnen und Teil liegen im Bild', out.length === 0, out.join(' '));
ok('5 Achsen: gleiche Bahnen, das Werkzeug steht schräg', opArt('parallel3d+5').includes('rotate(24)') && opArt('parallel3d').includes('rotate(0)') && opArt('parallel3d+5').length === opArt('parallel3d').length + 1);
ok('Unbekannte Art: kein Bild', opArt('gibtsnicht') === '' && opArt('') === '' && opArt(undefined) === '');
ok('Bilder unterscheiden sich', new Set(OP_ART_KEYS.filter(k => !['rough3d', 'twrap'].includes(k)).map(opArt)).size === OP_ART_KEYS.length - 2);
