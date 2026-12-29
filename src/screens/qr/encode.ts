/** A QR code of version 6, error correction M: 41 x 41 squares for a link of up to 106 letters. Returns the dark squares as one path. */
export const SIZE = 41;
const DATA = 108, BLOCKS = 4, PER = 27, EC = 16;

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = x & 128 ? (x << 1) ^ 285 : x << 1; }
const mul = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
let GEN = [1];
for (let i = 0; i < EC; i++) { const next = [...GEN, 0]; GEN.forEach((g, j) => { next[j + 1] ^= mul(g, EXP[i]); }); GEN = next; }
const remainder = (d: number[]) => {
  const r = [...d, ...new Array<number>(EC).fill(0)];
  for (let i = 0; i < d.length; i++) if (r[i]) { const f = r[i]; GEN.forEach((g, j) => { r[i + j] ^= mul(g, f); }); }
  return r.slice(d.length);
};

export function qrPath(text: string): string {
  const bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > DATA - 2) throw new Error('Too long for this QR code');
  const bits: number[] = [];
  const put = (v: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  put(4, 4); put(bytes.length, 8); bytes.forEach((b) => put(b, 8)); put(0, 4);
  const words: number[] = [];
  for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let i = 0; words.length < DATA; i++) words.push(i % 2 ? 17 : 236);
  const data = Array.from({ length: BLOCKS }, (_, b) => words.slice(b * PER, (b + 1) * PER)), ec = data.map(remainder), all: number[] = [];
  for (let i = 0; i < PER; i++) data.forEach((d) => all.push(d[i]));
  for (let i = 0; i < EC; i++) ec.forEach((d) => all.push(d[i]));

  const m = Array.from({ length: SIZE }, () => new Int8Array(SIZE).fill(-1)), set = (x: number, y: number, v: boolean | number) => { if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) m[y][x] = v ? 1 : 0; };
  for (const [cx, cy] of [[3, 3], [SIZE - 4, 3], [3, SIZE - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const r = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, r !== 2 && r !== 4); }
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(SIZE - 7 + dx, SIZE - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  for (let i = 8; i < SIZE - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  // Error correction M (00) with mask 0.
  const format = 0b101010000010010, f = (i: number) => (format >> i) & 1;
  for (let i = 0; i < 6; i++) set(8, i, f(i));
  set(8, 7, f(6)); set(8, 8, f(7)); set(7, 8, f(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, f(i));
  for (let i = 0; i < 8; i++) set(SIZE - 1 - i, 8, f(i));
  for (let i = 8; i < 15; i++) set(8, SIZE - 15 + i, f(i));
  set(8, SIZE - 8, 1);

  let k = 0;
  for (let right = SIZE - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < SIZE; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? SIZE - 1 - v : v;
      if (m[y][x] >= 0) continue;
      const bit = k < all.length * 8 ? (all[k >> 3] >> (7 - (k & 7))) & 1 : 0;
      k++;
      m[y][x] = bit ^ ((x + y) % 2 ? 0 : 1);
    }
  }
  let d = '';
  m.forEach((row, y) => { for (let x = 0; x < SIZE; x++) if (row[x]) { let w = 1; while (x + w < SIZE && row[x + w]) w++; d += `M${x} ${y}h${w}v1h-${w}z`; x += w; } });
  return d;
}
