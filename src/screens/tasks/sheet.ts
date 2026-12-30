/** Reads the rows of a table: a CSV file, or the first sheet of an Excel workbook (.xlsx). */

function readCsv(text: string): string[][] {
  const rows: string[][] = [[]], t = text.replace(/^\uFEFF/, ''), head = t.split('\n', 1)[0];
  // Excel writes a semicolon where the comma stands in numbers.
  const cut = [',', ';', '\t'].map((c) => ({ c, n: head.split(c).length })).sort((a, b) => b.n - a.n)[0].c;
  let cell = '', quoted = false;
  const end = () => { rows[rows.length - 1].push(cell.trim()); cell = ''; };
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (quoted) { if (x !== '"') cell += x; else if (t[i + 1] === '"') { cell += x; i++; } else quoted = false; } else if (x === '"' && !cell.trim()) { cell = ''; quoted = true; } else if (x === cut) end(); else if (x === '\n') { end(); rows.push([]); } else if (x !== '\r') cell += x;
  }
  end();
  return rows;
}

/** The files of a zip archive that are asked for. */
async function unzip(buf: ArrayBuffer, wanted: (name: string) => boolean): Promise<Map<string, string>> {
  const v = new DataView(buf), out = new Map<string, string>();
  let at = buf.byteLength - 22;
  while (at >= 0 && v.getUint32(at, true) !== 0x06054b50) at--;
  if (at < 0) throw new Error('not a zip file');
  let p = v.getUint32(at + 16, true);
  for (let i = v.getUint16(at + 10, true); i > 0; i--) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nameLen = v.getUint16(p + 28, true), from = v.getUint32(p + 42, true), name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nameLen));
    if (wanted(name)) {
      const start = from + 30 + v.getUint16(from + 26, true) + v.getUint16(from + 28, true), raw = new Blob([new Uint8Array(buf, start, size)]);
      out.set(name, await new Response(how === 8 ? raw.stream().pipeThrough(new DecompressionStream('deflate-raw')) : raw.stream()).text());
    }
    p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}

async function readXlsx(buf: ArrayBuffer): Promise<string[][]> {
  const files = await unzip(buf, (n) => n === 'xl/sharedStrings.xml' || n === 'xl/workbook.xml' || n === 'xl/_rels/workbook.xml.rels' || n.startsWith('xl/worksheets/sheet')), xml = (n: string) => new DOMParser().parseFromString(files.get(n) ?? '<x/>', 'application/xml');
  const all = (n: Document | Element, tag: string) => [...n.getElementsByTagNameNS('*', tag)], text = (n: Element) => all(n, 't').filter((x) => x.parentElement?.localName !== 'rPh').map((x) => x.textContent).join('');
  // The first sheet as the person sees it, which is not always sheet1.xml.
  const rel = all(xml('xl/workbook.xml'), 'sheet')[0]?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
  const target = all(xml('xl/_rels/workbook.xml.rels'), 'Relationship').find((r) => r.getAttribute('Id') === rel)?.getAttribute('Target')?.replace(/^\/?(xl\/)?/, 'xl/'), name = target && files.has(target) ? target : [...files.keys()].find((n) => n.startsWith('xl/worksheets/'));
  if (!name) throw new Error('no sheet');
  const shared = all(xml('xl/sharedStrings.xml'), 'si').map(text);
  return all(xml(name), 'row').map((row) => {
    const out: string[] = [];
    for (const c of all(row, 'c')) {
      const col = [...(c.getAttribute('r') ?? '').replace(/\d/g, '')].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1, raw = all(c, 'v')[0]?.textContent ?? '', type = c.getAttribute('t');
      out[col < 0 ? out.length : col] = (type === 's' ? shared[Number(raw)] ?? '' : type === 'inlineStr' ? text(c) : raw).trim();
    }
    return Array.from(out, (x) => x ?? '');
  });
}

/** The rows with something in them. Throws when the file is no table. */
export async function readTable(file: File): Promise<string[][]> {
  const buf = await file.arrayBuffer(), zip = buf.byteLength > 4 && new DataView(buf).getUint32(0, true) === 0x04034b50;
  if (!zip && /\.xlsx?$/i.test(file.name)) throw new Error('an old Excel file');
  return (zip ? await readXlsx(buf) : readCsv(new TextDecoder().decode(buf))).filter((r) => r.some(Boolean));
}
