// Surface patterns for the appearances: a brightness between 0 and 1 for every spot of a tile (u, v in 0 … 1).
// Every pattern repeats without a seam, so the tile can be laid side by side. Used as a factor on the colour.

export const TEXTURES = { wood: 'Holzmaserung', brushed: 'Gebürstet', carbon: 'Kohlefaser-Gewebe', knurl: 'Rändel (Kreuz)', checker: 'Karo', noise: 'Körnung' };

const fr = x => x - Math.floor(x);
const rnd = (i, j, s) => fr(Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453);
// smooth noise that repeats after nu cells along u and nv cells along v
function noise(u, v, nu, nv, s = 1) {
  const x = u * nu, y = v * nv, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, sa = a * a * (3 - 2 * a), sb = b * b * (3 - 2 * b);
  const w = (p, q) => rnd(((p % nu) + nu) % nu, ((q % nv) + nv) % nv, s);
  return (w(i, j) * (1 - sa) + w(i + 1, j) * sa) * (1 - sb) + (w(i, j + 1) * (1 - sa) + w(i + 1, j + 1) * sa) * sb;
}
export function texValue(kind, u, v) {
  u = fr(u); v = fr(v);
  let x = 1;
  if (kind === 'wood') x = 0.74 + 0.16 * Math.sin(2 * Math.PI * (5 * v + 1.3 * noise(u, v, 3, 6, 2))) + 0.1 * noise(u, v, 4, 96, 3); // grain runs along u
  else if (kind === 'brushed') x = 0.8 + 0.2 * (0.6 * noise(u, v, 3, 128, 4) + 0.4 * noise(u, v, 9, 256, 5)); // fine lines along u
  else if (kind === 'carbon') {
    const cx = Math.floor(u * 8), cy = Math.floor(v * 8), over = (cx + cy) % 4 < 2, t = over ? fr(v * 8) : fr(u * 8);
    x = (over ? 0.5 : 0.36) + 0.5 * Math.sin(Math.PI * t) ** 0.7;
  } else if (kind === 'knurl') x = 0.55 + 0.45 * Math.abs(Math.sin(2 * Math.PI * 4 * (u + v))) * Math.abs(Math.sin(2 * Math.PI * 4 * (u - v)));
  else if (kind === 'checker') x = (Math.floor(u * 4) + Math.floor(v * 4)) % 2 ? 1 : 0.68;
  else if (kind === 'noise') x = 0.78 + 0.22 * (0.6 * noise(u, v, 32, 32, 6) + 0.4 * noise(u, v, 96, 96, 7));
  return Math.max(0, Math.min(1, x));
}
// the tile as bytes (n × n, one byte per spot)
export function texTile(kind, n = 256) {
  const out = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) out[j * n + i] = Math.round(255 * texValue(kind, (i + 0.5) / n, (j + 0.5) / n));
  return out;
}
// what a body shows: its own choice (kind 'none' switches the pattern off, a name forces one) or that of the
// appearance; size = edge of a tile in mm, rot in degrees, ox / oy shift in mm → null without a pattern
export function texFor(meta = {}, look = {}) {
  const t = meta.tex || {}, kind = t.kind && t.kind !== 'auto' ? t.kind : look?.tex;
  if (!kind || kind === 'none' || !TEXTURES[kind]) return null;
  return { kind, size: Math.max(0.1, +t.size || +look?.texSize || 40), rot: +t.rot || 0, ox: +t.ox || 0, oy: +t.oy || 0 };
}
