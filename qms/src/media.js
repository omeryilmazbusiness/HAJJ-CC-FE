// Media verification for uploads: detect the real type by magic bytes, check size and video length,
// remove location and camera metadata. Runs in the Worker (no native libraries).

export function sniff(u8) {
  const b = (i) => u8[i];
  const ascii = (i, n) => String.fromCharCode(...u8.subarray(i, i + n));
  if (u8.length < 16) return null;
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return 'image/jpeg';
  if (b(0) === 0x89 && ascii(1, 3) === 'PNG') return 'image/png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return 'image/webp';
  if (b(0) === 0x1a && b(1) === 0x45 && b(2) === 0xdf && b(3) === 0xa3) return 'video/webm';
  if (ascii(4, 4) === 'ftyp') {
    const brand = ascii(8, 4);
    if (/^(heic|heix|hevc|mif1|msf1)$/.test(brand)) return 'image/heic';
    if (brand === 'qt  ') return 'video/quicktime';
    return 'video/mp4';
  }
  return null;
}

// JPEG: drop APP1..APP15 (EXIF, XMP, GPS, maker notes) and COM segments; keep APP0 (JFIF) and image data.
function stripJpeg(u8) {
  const out = [u8.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= u8.length) {
    if (u8[i] !== 0xff) return null;
    const m = u8[i + 1];
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01) { out.push(u8.subarray(i, i + 2)); i += 2; continue; }
    const len = (u8[i + 2] << 8) | u8[i + 3];
    if (len < 2 || i + 2 + len > u8.length) return null;
    if (m === 0xda) { out.push(u8.subarray(i)); i = u8.length; break; }   // start of scan: rest is image data
    const drop = (m >= 0xe1 && m <= 0xef) || m === 0xfe;
    if (!drop) out.push(u8.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  return concat(out);
}
// PNG: drop eXIf and text chunks
function stripPng(u8) {
  const out = [u8.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= u8.length) {
    const len = ((u8[i] << 24) >>> 0) + (u8[i + 1] << 16) + (u8[i + 2] << 8) + u8[i + 3];
    const type = String.fromCharCode(...u8.subarray(i + 4, i + 8));
    const end = i + 12 + len;
    if (end > u8.length) return null;
    if (!/^(eXIf|tEXt|iTXt|zTXt|tIME)$/.test(type)) out.push(u8.subarray(i, end));
    i = end;
    if (type === 'IEND') break;
  }
  return concat(out);
}
// WebP: drop EXIF and XMP chunks, clear the flags in VP8X
function stripWebp(u8) {
  const out = [];
  let i = 12;
  while (i + 8 <= u8.length) {
    const type = String.fromCharCode(...u8.subarray(i, i + 4));
    const len = u8[i + 4] | (u8[i + 5] << 8) | (u8[i + 6] << 16) | (u8[i + 7] << 24);
    const end = i + 8 + len + (len & 1);
    if (end > u8.length + 1) return null;
    if (type !== 'EXIF' && type !== 'XMP ') {
      const chunk = u8.slice(i, Math.min(end, u8.length));
      if (type === 'VP8X') chunk[8] &= ~0x0c;
      out.push(chunk);
    }
    i = end;
  }
  const body = concat(out);
  const head = new Uint8Array(12);
  head.set(u8.subarray(0, 12));
  const size = body.length + 4;
  head[4] = size & 255; head[5] = (size >> 8) & 255; head[6] = (size >> 16) & 255; head[7] = (size >> 24) & 255;
  return concat([head, body]);
}
// MP4 / MOV: read the duration from mvhd; blank out udta and meta boxes (location ©xyz lives there)
// by renaming them to 'free' and zeroing their content, so no offsets change.
function walkMp4(u8, start, end, cb, depth) {
  let i = start;
  while (i + 8 <= end) {
    let size = ((u8[i] << 24) >>> 0) + (u8[i + 1] << 16) + (u8[i + 2] << 8) + u8[i + 3];
    const type = String.fromCharCode(...u8.subarray(i + 4, i + 8));
    let hdr = 8;
    if (size === 1) { size = Number((BigInt(u8[i + 8]) << 56n) | (BigInt(u8[i + 9]) << 48n) | (BigInt(u8[i + 10]) << 40n) | (BigInt(u8[i + 11]) << 32n) | (BigInt(u8[i + 12]) << 24n) | (BigInt(u8[i + 13]) << 16n) | (BigInt(u8[i + 14]) << 8n) | BigInt(u8[i + 15])); hdr = 16; }
    else if (size === 0) size = end - i;
    if (size < hdr || i + size > end) return false;
    if (cb(type, i, size, hdr) && depth < 6) walkMp4(u8, i + hdr, i + size, cb, depth + 1);
    i += size;
  }
  return true;
}
function stripMp4(u8) {
  const out = u8.slice();
  let duration = null;
  const ok = walkMp4(out, 0, out.length, (type, i, size, hdr) => {
    if (type === 'moov' || type === 'trak' || type === 'mdia') return true;
    if (type === 'mvhd') {
      const v = out[i + hdr];
      const dv = new DataView(out.buffer, out.byteOffset);
      if (v === 1) { const ts = dv.getUint32(i + hdr + 20); const d = Number(dv.getBigUint64(i + hdr + 24)); duration = d / ts; }
      else { const ts = dv.getUint32(i + hdr + 12); const d = dv.getUint32(i + hdr + 16); duration = d / ts; }
      return false;
    }
    if (type === 'udta' || type === 'meta' || type === 'uuid' || type === 'Xtra') {
      out.set([0x66, 0x72, 0x65, 0x65], i + 4);         // 'free'
      out.fill(0, i + hdr, i + size);
    }
    return false;
  }, 0);
  return ok ? { bytes: out, duration } : null;
}
// WebM: read Segment › Info › Duration when present (MediaRecorder often leaves it out)
function webmDuration(u8) {
  const vint = (i) => { const f = u8[i]; let len = 1, mask = 0x80; while (len <= 8 && !(f & mask)) { len++; mask >>= 1; } let v = f & (mask - 1); for (let k = 1; k < len; k++) v = v * 256 + u8[i + k]; return [v, len]; };
  const id = (i) => { const f = u8[i]; let len = 1, mask = 0x80; while (len <= 4 && !(f & mask)) { len++; mask >>= 1; } let v = 0; for (let k = 0; k < len; k++) v = v * 256 + u8[i + k]; return [v, len]; };
  let scale = 1e6, dur = null;
  const scan = (s, e, depth) => {
    let i = s;
    while (i < e && i < u8.length - 2) {
      const [eid, il] = id(i); const [sz, sl] = vint(i + il); const body = i + il + sl;
      const unknown = sz >= 2 ** (7 * sl) - 1;
      const end = unknown ? e : Math.min(e, body + sz);
      if (eid === 0x18538067 || eid === 0x1549a966) { if (depth < 3) scan(body, end, depth + 1); if (eid === 0x1549a966) return; }
      else if (eid === 0x2ad7b1) { let v = 0; for (let k = 0; k < sz; k++) v = v * 256 + u8[body + k]; scale = v; }
      else if (eid === 0x4489) { const dv = new DataView(u8.buffer, u8.byteOffset + body, sz); dur = sz === 4 ? dv.getFloat32(0) : dv.getFloat64(0); }
      else if (eid === 0x1f43b675) return;          // first cluster: Info is always before it
      if (unknown) return;
      i = end;
    }
  };
  scan(0, u8.length, 0);
  return dur === null ? null : dur * scale / 1e9;
}

export function cleanMedia(u8, declared) {
  const real = sniff(u8);
  if (!real) return { ok: false, why: 'unknown_type' };
  const isVideo = real.startsWith('video/');
  if (declared && declared.split('/')[0] !== real.split('/')[0]) return { ok: false, why: 'type_mismatch' };
  let bytes = null, duration = null;
  if (real === 'image/jpeg') bytes = stripJpeg(u8);
  else if (real === 'image/png') bytes = stripPng(u8);
  else if (real === 'image/webp') bytes = stripWebp(u8);
  else if (real === 'image/heic') return { ok: false, why: 'heic_not_supported' };   // the reporter page converts to JPEG before upload
  else if (real === 'video/mp4' || real === 'video/quicktime') { const r = stripMp4(u8); if (r) { bytes = r.bytes; duration = r.duration; } }
  else if (real === 'video/webm') { bytes = u8; duration = webmDuration(u8); }
  if (!bytes) return { ok: false, why: 'corrupt' };
  return { ok: true, mime: real, bytes, duration, isVideo };
}

export function concat(parts) {
  let n = 0;
  parts.forEach((p) => { n += p.length; });
  const out = new Uint8Array(n);
  let o = 0;
  parts.forEach((p) => { out.set(p, o); o += p.length; });
  return out;
}
