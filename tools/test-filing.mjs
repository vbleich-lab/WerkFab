// Filing of the designs by customer, project and part number (js/filing.js). Run: node tools/test-filing.mjs
import { filingOf, hasFiling, filingText, filePlace, placePath, splitPath, filingFromPath, matchDoc, filingValues } from '../js/filing.js';
const ok = (n, c, x = '') => { console.log((c ? 'OK   ' : 'FEHL ') + n + (x === '' ? '' : '  ' + x)); if (!c) process.exitCode = 1; };
const J = JSON.stringify;

ok('Ablage eines Projekts: alle drei Felder, Leerzeichen bereinigt', J(filingOf({ filing: { customer: '  Müller   GmbH ', partNo: 4711 } })) === J({ customer: 'Müller GmbH', project: '', partNo: '4711' }) && !hasFiling({}) && !hasFiling(null) && hasFiling({ filing: { project: 'P' } }));
ok('Ablage als Text', filingText({ filing: { customer: 'Müller', project: 'Halter', partNo: '4711' } }) === 'Müller › Halter › 4711' && filingText({ filing: { project: 'Halter' } }) === 'Halter' && filingText({}) === '');
const pl = filePlace('Grundplatte', { customer: 'Müller GmbH', project: 'Halter/2026', partNo: '4711-A' });
ok('Datei im Ordner: Kunde/Projekt/Teilenummer Name', placePath(pl, pl.base + '.ofab') === 'Müller GmbH/Halter_2026/4711-A Grundplatte.ofab', placePath(pl, pl.base + '.ofab'));
ok('Teilenummer steht nicht doppelt im Namen', filePlace('4711-A Grundplatte', { partNo: '4711-a' }).base === '4711-A Grundplatte');
ok('Ohne Ablage: Datei direkt im Ordner', J(filePlace('Teil', {})) === J({ dirs: [], base: 'Teil' }) && J(filePlace('Teil', { project: 'P1' }).dirs) === J(['P1']) && filePlace('', {}).base === 'Unbenannt');
ok('Pfad zerlegen', J(splitPath('A/B/c.ofab')) === J({ dirs: ['A', 'B'], file: 'c.ofab' }) && J(splitPath('c.ofab')) === J({ dirs: [], file: 'c.ofab' }));
ok('Ablage aus den Ordnern einer fremden Datei', filingFromPath('Müller/Halter/x.ofab').project === 'Halter' && filingFromPath('Müller/x.ofab').customer === 'Müller' && filingFromPath('Müller/x.ofab').project === '' && !hasFiling(filingFromPath('x.ofab')));
const recs = [
  { name: 'Grundplatte', customer: 'Müller', project: 'Halter', partNo: '4711' },
  { name: 'Deckel', customer: 'Müller', project: 'Gehäuse', partNo: '4712' },
  { name: 'Welle 10', customer: 'Schmidt', project: 'Antrieb', partNo: 'W-10' },
  { name: 'Ohne Ablage' },
];
const hit = (q, f) => recs.filter(r => matchDoc(r, q, f)).map(r => r.name).join(',');
ok('Suche nach Kunde, Projekt, Teilenummer und Name', hit('müller') === 'Grundplatte,Deckel' && hit('antrieb') === 'Welle 10' && hit('4712') === 'Deckel' && hit('ohne') === 'Ohne Ablage' && hit('') .split(',').length === 4);
ok('Suche: alle Wörter müssen vorkommen', hit('müller 4711') === 'Grundplatte' && hit('müller antrieb') === '' && hit('  HALTER   grund ') === 'Grundplatte');
ok('Filter nach Kunde und Projekt', hit('', { customer: 'Müller' }) === 'Grundplatte,Deckel' && hit('', { customer: 'Müller', project: 'Gehäuse' }) === 'Deckel' && hit('deckel', { customer: 'Schmidt' }) === '');
const v = filingValues(recs);
ok('Werte für die Auswahl: sortiert, ohne Doppelte', J(v.customers) === J(['Müller', 'Schmidt']) && J(v.projects) === J(['Antrieb', 'Gehäuse', 'Halter']) && J(filingValues(recs, 'Müller').projects) === J(['Gehäuse', 'Halter']));
