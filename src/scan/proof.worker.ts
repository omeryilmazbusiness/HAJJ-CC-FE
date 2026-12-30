/** Does the sum of proof.ts beside the page, so that nothing on it stutters. It brings its own SHA-256: the one of the browser answers later each time, which makes thousands of small hashes slow. */
const K = new Int32Array(64), H = new Int32Array(8), W = new Int32Array(64), utf8 = new TextEncoder();
for (let n = 2, i = 0; i < 64; n++) {
  let prime = true;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
  if (!prime) continue;
  const frac = (x: number) => ((x - Math.floor(x)) * 2 ** 32) | 0;
  if (i < 8) H[i] = frac(Math.sqrt(n));
  K[i++] = frac(Math.cbrt(n));
}

/** The first 32 bits of the hash of the block whose first 16 words are in W. */
function first(): number {
  for (let i = 16; i < 64; i++) {
    const x = W[i - 15], y = W[i - 2];
    W[i] = (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) + W[i - 7] + (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10)) + W[i - 16];
  }
  let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
  for (let i = 0; i < 64; i++) {
    const t = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
    const u = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    h = g; g = f; f = e; e = (d + t) | 0; d = c; c = b; b = a; a = (t + u) | 0;
  }
  return (H[0] + a) >>> 0;
}
/** Four hex digits as the four bytes of their letters. */
const HEX = Int32Array.from({ length: 65536 }, (_, n) => [12, 8, 4, 0].reduce((w, s) => (w << 8) | '0123456789abcdef'.charCodeAt((n >> s) & 15), 0));

/** For each of the eight parts a nonce, so that SHA-256 of "body.", the part and the nonce starts with as many zero bits as the last byte of the body says. The body has 34 letters: all of it is one block, and the nonce is words 9 and 10. */
function solve(body: string): string {
  const zeros = atob(`${body.replace(/-/g, '+').replace(/_/g, '/')}==`).charCodeAt(24), block = new DataView(new ArrayBuffer(64));
  if (body.length !== 34 || !(zeros > 0 && zeros < 32)) throw new Error('unknown challenge');
  let out = '';
  for (let part = 0; part < 8; part++) {
    utf8.encode(`${body}.${part}`).forEach((byte, i) => block.setUint8(i, byte));
    for (let n = 0; ; n++) {
      for (let i = 0; i < 9; i++) W[i] = block.getInt32(i * 4);
      W[9] = HEX[n >>> 16]; W[10] = HEX[n & 65535]; W[11] = 0x80000000 | 0; W[12] = W[13] = W[14] = 0; W[15] = 44 * 8;
      if (first() >>> (32 - zeros) === 0) { out += n.toString(16).padStart(8, '0'); break; }
    }
  }
  return out;
}
self.onmessage = (e: MessageEvent<string>) => self.postMessage(solve(e.data));
