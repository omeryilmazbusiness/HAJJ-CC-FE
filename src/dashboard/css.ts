import type { CSSProperties } from 'react';

const cache = new Map<string, CSSProperties>();

function camel(prop: string): string {
  if (prop.startsWith('--')) return prop;
  if (prop.startsWith('-ms-')) return 'ms' + camel(prop.slice(4)).replace(/^./, (c) => c.toUpperCase());
  const s = prop.replace(/^-/, '').replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
  return s.replace(/^(webkit|moz)/, (m) => m[0].toUpperCase() + m.slice(1));
}

function splitDecls(input: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote = '';
  let cur = '';
  for (const ch of input) {
    if (quote) {
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (ch === ';' && depth === 0 && !quote) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

/** Parses an inline CSS declaration string ("color:red;--x:1") into a React style object (memoised). */
export function css(input: string | undefined | null): CSSProperties | undefined {
  if (!input) return undefined;
  const hit = cache.get(input);
  if (hit) return hit;
  const style: Record<string, string> = {};
  for (const decl of splitDecls(input)) {
    const i = decl.indexOf(':');
    if (i < 1) continue;
    const prop = decl.slice(0, i).trim();
    const val = decl.slice(i + 1).trim();
    if (prop && val) style[camel(prop)] = val;
  }
  if (cache.size > 4000) cache.clear();
  cache.set(input, style as CSSProperties);
  return style as CSSProperties;
}
