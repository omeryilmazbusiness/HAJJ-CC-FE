/** One-page A4 documents. A layout pass turns a document into draw operations that feed both the
 *  on-screen preview (SVG) and the real PDF file, so the two always match. Latin text only. */

export interface DocModel {
  ref: string;
  title: string;
  party: string;
  date: string;
  fields: [string, string][];
  table?: { head: string[]; rows: string[][]; widths: number[] };
  notes?: string[];
}

export type Op =
  | { k: 't'; x: number; y: number; s: number; b?: boolean; c: string; v: string }
  | { k: 'l'; x: number; y: number; w: number; c: string };

export const PAGE_W = 595;
export const PAGE_H = 842;
const M = 56;
const INK = '#0F172A';
const MUTE = '#64748B';
const LINE = '#CBD5E1';
const FOOTER = 'Sample document generated from demo data. Not a legal record.';

function wrap(text: string, width: number, size: number): string[] {
  const max = Math.floor(width / (size * 0.5));
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && line.length + word.length + 1 > max) { out.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(line);
  return out;
}

export function layout(d: DocModel): Op[] {
  const ops: Op[] = [];
  const t = (x: number, y: number, s: number, c: string, v: string, b = false) => ops.push({ k: 't', x, y, s, c, v, b });
  const l = (y: number, c = LINE) => ops.push({ k: 'l', x: M, y, w: PAGE_W - 2 * M, c });
  t(M, 70, 10, INK, 'HAJJ 360', true);
  t(M + 330, 70, 10, MUTE, d.ref);
  let y = 122;
  for (const line of wrap(d.title, PAGE_W - 2 * M, 25)) { t(M, y, 22, INK, line, true); y += 28; }
  t(M, y, 11, MUTE, d.party);
  y += 24;
  l(y, INK);
  y += 28;
  [['Issue date', d.date] as [string, string], ...d.fields].forEach(([k, v], i) => {
    const x = M + (i % 2) * 250;
    t(x, y, 9, MUTE, k);
    wrap(v, 226, 11.5).slice(0, 2).forEach((line, n) => t(x, y + 16 + n * 14, 11, INK, line, true));
    if (i % 2 || i === d.fields.length) y += 50;
  });
  if (d.table) {
    const cols = d.table.widths.map((_, i) => M + d.table!.widths.slice(0, i).reduce((a, w) => a + w, 0));
    y += 10;
    d.table.head.forEach((h, i) => t(cols[i], y, 9, MUTE, h));
    y += 9;
    l(y);
    for (const row of d.table.rows) {
      y += 19;
      row.forEach((v, i) => t(cols[i], y, 10.5, INK, v, i === 0));
      y += 9;
      l(y);
    }
    y += 28;
  }
  for (const note of d.notes ?? []) {
    for (const line of wrap(note, PAGE_W - 2 * M, 10.5)) { t(M, y, 10.5, '#334155', line); y += 16; }
    y += 8;
  }
  l(PAGE_H - 62);
  t(M, PAGE_H - 44, 8.5, MUTE, FOOTER);
  return ops;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
// Standard PDF fonts use a Latin-1 style encoding, so anything outside it becomes "?".
const str = (s: string) => s.replace(/[\u2212\u2013\u2014]/g, '-').replace(/[^\x20-\xff]/g, '?').replace(/([\\()])/g, '\\$1');

export function toPdf(d: DocModel): Blob {
  const body = [
    'q 0.93 0.95 0.97 rg BT /F2 120 Tf 0.707 0.707 -0.707 0.707 150 215 Tm (SAMPLE) Tj ET Q',
    ...layout(d).map((o) => o.k === 't'
      ? `BT ${rgb(o.c)} rg /${o.b ? 'F2' : 'F1'} ${o.s} Tf ${o.x} ${PAGE_H - o.y} Td (${str(o.v)}) Tj ET`
      : `${rgb(o.c)} RG 0.6 w ${o.x} ${PAGE_H - o.y} m ${o.x + o.w} ${PAGE_H - o.y} l S`),
  ].join('\n');
  const font = (n: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
    font('Helvetica'),
    font('Helvetica-Bold'),
    `<< /Length ${body.length} >>\nstream\n${body}\nendstream`,
    `<< /Title (${str(`${d.title} ${d.ref}`)}) >>`,
  ];
  let out = '%PDF-1.4\n';
  const at = objs.map((o, i) => { const p = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF`;
  // Every character is one byte here, which keeps the offsets above exact.
  return new Blob([Uint8Array.from(out, (ch) => ch.charCodeAt(0))], { type: 'application/pdf' });
}
