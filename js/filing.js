// Filing of the designs: every design can carry a customer, a project and a part number. The data panel searches
// and filters by them, and in a storage folder the file lies under "<customer>/<project>/<part number> <name>.ofab".
export const FILING_KEYS = ['customer', 'project', 'partNo'];
const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
// the filing of a project (or of a stored record), always with all three fields
export const filingOf = o => { const f = o?.filing || o || {}; return { customer: clean(f.customer), project: clean(f.project), partNo: clean(f.partNo) }; };
export const hasFiling = o => { const f = filingOf(o); return !!(f.customer || f.project || f.partNo); };
// "Müller GmbH › Halterung › 4711"
export const filingText = o => { const f = filingOf(o); return [f.customer, f.project, f.partNo].filter(Boolean).join(' › '); };

export const safeFile = name => (String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/[. ]+$/, '').trim() || 'Unbenannt').slice(0, 80);
// where the file of a design lies in the storage folder: { dirs, base } (base without ".ofab").
// A project without a customer lies in the folder of the project; the part number stands in front of the name.
export function filePlace(name, filing) {
  const f = filingOf(filing), nm = String(name || '').trim();
  const base = f.partNo && !nm.toLowerCase().startsWith(f.partNo.toLowerCase()) ? `${f.partNo} ${nm}` : nm;
  return { dirs: [f.customer, f.project].filter(Boolean).map(safeFile), base: safeFile(base) };
}
export const placePath = (place, file) => [...place.dirs, file].join('/');
export const splitPath = path => { const parts = String(path || '').split('/').filter(Boolean); return { dirs: parts.slice(0, -1), file: parts.at(-1) || '' }; };
// a file found in the folder without filing in it: the folders it lies in say customer and project
export function filingFromPath(path) {
  const { dirs } = splitPath(path);
  return dirs.length >= 2 ? { customer: dirs[0], project: dirs[1], partNo: '' } : dirs.length === 1 ? { customer: dirs[0], project: '', partNo: '' } : { customer: '', project: '', partNo: '' };
}
// search: every word of the query must occur in the name, the customer, the project or the part number;
// filter: { customer, project } – exact values ('' = all)
export function matchDoc(rec, query = '', filter = {}) {
  const f = filingOf(rec);
  if (filter.customer && f.customer !== filter.customer) return false;
  if (filter.project && f.project !== filter.project) return false;
  const hay = [rec?.name, f.customer, f.project, f.partNo].join('\n').toLowerCase();
  return String(query).toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w));
}
// the customers and projects in use (projects: of one customer, when one is given), sorted
export function filingValues(recs, customer = '') {
  const set = k => [...new Set(recs.filter(r => k !== 'project' || !customer || filingOf(r).customer === customer).map(r => filingOf(r)[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
  return { customers: set('customer'), projects: set('project'), partNos: set('partNo') };
}
