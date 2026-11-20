// Minimal spreadsheet reader for Import Q&Q: first sheet of an .xlsx (no library needed —
// an .xlsx is a zip of XML files; the browser's DecompressionStream unzips it), or a .csv.
// Returns an array of rows, each an array of cell strings.

async function inflate(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
  return new Uint8Array(await out.arrayBuffer());
}

async function unzip(buf) {
  const v = new DataView(buf);
  const u8 = new Uint8Array(buf);
  // find End Of Central Directory record
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not a valid .xlsx file');
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const files = {};
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const csize = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true), extraLen = v.getUint16(p + 30, true), commLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nameLen));
    files[name] = { method, csize, local };
    p += 46 + nameLen + extraLen + commLen;
  }
  return async function read(name) {
    const f = files[name];
    if (!f) return null;
    const lp = f.local;
    const start = lp + 30 + v.getUint16(lp + 26, true) + v.getUint16(lp + 28, true);
    const data = u8.subarray(start, start + f.csize);
    const raw = f.method === 0 ? data : await inflate(data);
    return dec.decode(raw);
  };
}

function colIndex(ref) {
  const letters = ref.replace(/[0-9]/g, '');
  let n = 0;
  for (let i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
  return n - 1;
}

async function readXlsx(buf) {
  const read = await unzip(buf);
  const xml = (s) => new DOMParser().parseFromString(s, 'application/xml');
  // shared strings
  const shared = [];
  const ss = await read('xl/sharedStrings.xml');
  if (ss) {
    Array.from(xml(ss).getElementsByTagName('si')).forEach((si) => {
      shared.push(Array.from(si.getElementsByTagName('t')).map((t) => t.textContent).join(''));
    });
  }
  // first sheet path from the workbook relationships
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const wb = await read('xl/workbook.xml'), rels = await read('xl/_rels/workbook.xml.rels');
  if (wb && rels) {
    const first = xml(wb).getElementsByTagName('sheet')[0];
    const rid = first && (first.getAttribute('r:id') || first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
    Array.from(xml(rels).getElementsByTagName('Relationship')).forEach((r) => {
      if (r.getAttribute('Id') === rid) {
        const t = r.getAttribute('Target').replace(/^\//, '');
        sheetPath = t.startsWith('xl/') ? t : 'xl/' + t;
      }
    });
  }
  const sheet = await read(sheetPath);
  if (!sheet) throw new Error('first worksheet not found');
  const rows = [];
  Array.from(xml(sheet).getElementsByTagName('row')).forEach((r) => {
    const row = [];
    Array.from(r.getElementsByTagName('c')).forEach((c) => {
      const t = c.getAttribute('t');
      const vEl = c.getElementsByTagName('v')[0];
      let val = '';
      if (t === 's') val = shared[parseInt(vEl ? vEl.textContent : '0', 10)] || '';
      else if (t === 'inlineStr') val = Array.from(c.getElementsByTagName('t')).map((x) => x.textContent).join('');
      else if (t === 'b') val = vEl && vEl.textContent === '1' ? 'TRUE' : 'FALSE';
      else val = vEl ? vEl.textContent : '';
      row[colIndex(c.getAttribute('r') || '')] = val;
    });
    for (let i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = '';
    rows.push(row);
  });
  return rows;
}

function readCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',' || ch === ';' || ch === '\t') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

export async function readSheet(file) {
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.csv') || name.endsWith('.txt')) return readCsv(await file.text()).filter((r) => r.some((c) => String(c).trim()));
  return (await readXlsx(await file.arrayBuffer())).filter((r) => r.some((c) => String(c).trim()));
}
