// Builds the test report from the agents' result files.
// Usage: node qa/report/build.mjs [RUN_DIR]   (default qa/runs/latest)
// Makes RUN_DIR/report.html, RUN_DIR/junit.xml, RUN_DIR/summary.md
import fs from 'node:fs';
import path from 'node:path';

const run = path.resolve(process.argv[2] || process.env.RUN_DIR || new URL('../runs/latest', import.meta.url).pathname);
const resDir = path.join(run, 'results');
const casesFile = new URL('../test-cases.md', import.meta.url);

// All case IDs from the case table, so cases with no result show as "not run".
const caseRows = {};
for (const line of fs.readFileSync(casesFile, 'utf8').split('\n')) {
  const m = line.match(/^\|\s*([A-Z]{3}-\d{2})\s*\|\s*(P\d)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*$/);
  if (m) caseRows[m[1]] = { id: m[1], priority: m[2], steps: m[3], expected: m[4] };
}

const results = {};
if (fs.existsSync(resDir)) for (const f of fs.readdirSync(resDir).filter(f => f.endsWith('.json'))) {
  try { const r = JSON.parse(fs.readFileSync(path.join(resDir, f), 'utf8')); results[r.id || f.replace(/\.json$/, '')] = r; }
  catch (e) { const id = f.replace(/\.json$/, ''); results[id] = { id, status: 'blocked', notes: 'Result file is not valid JSON: ' + e.message }; }
}

const ids = [...new Set([...Object.keys(caseRows), ...Object.keys(results)])];
const rows = ids.map(id => {
  const c = caseRows[id] || {}; const r = results[id];
  return {
    id, priority: r?.priority || c.priority || '', title: r?.title || (c.steps || '').replace(/[*`]/g, ''), agent: r?.agent || '',
    status: r ? r.status : 'not run', defect: r?.defect || null, notes: r?.notes || '',
    secs: r?.started && r?.finished ? Math.round((Date.parse(r.finished) - Date.parse(r.started)) / 1000) : null,
    steps: r?.steps || [], video: r?.video, console: r?.console_errors || [], failed: r?.failed_requests || [],
  };
});
const ran = rows.filter(r => r.status !== 'not run');
const count = s => rows.filter(r => r.status === s).length;
const tot = { pass: count('pass'), fail: count('fail'), blocked: count('blocked'), skipped: count('skipped'), notRun: count('not run') };
const p1bad = rows.filter(r => r.priority === 'P1' && r.status !== 'pass' && r.status !== 'not run');
const go = ran.length > 0 && p1bad.length === 0 && !rows.some(r => r.priority === 'P1' && r.status === 'not run');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rel = p => p ? esc(p) : '';
const when = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
const groups = { PUB: 'Public reporter', MGR: 'Camp manager', BLK: 'Blocked hand-up chain', GPM: 'GPM', SEC: 'Security and abuse' };

// summary.md
let md = `# HAJJ 360 functional test run\n\n${when} · ${go ? '**GO**' : '**NO-GO**'} · pass ${tot.pass} · fail ${tot.fail} · blocked ${tot.blocked} · skipped ${tot.skipped} · not run ${tot.notRun}\n\n`;
md += '| ID | P | Status | Agent | Defect |\n|---|---|---|---|---|\n';
for (const r of rows) md += `| ${r.id} | ${r.priority} | ${r.status} | ${r.agent} | ${r.defect ? `${r.defect.severity}: ${r.defect.summary}` : ''} |\n`;
fs.mkdirSync(run, { recursive: true });
fs.writeFileSync(path.join(run, 'summary.md'), md);

// junit.xml (for CI dashboards)
let x = `<?xml version="1.0" encoding="UTF-8"?>\n<testsuites name="hajj360-agents" tests="${ran.length}" failures="${tot.fail}" errors="${tot.blocked}" skipped="${tot.skipped}">\n`;
for (const g of Object.keys(groups)) {
  const gr = ran.filter(r => r.id.startsWith(g)); if (!gr.length) continue;
  x += ` <testsuite name="${groups[g]}" tests="${gr.length}">\n`;
  for (const r of gr) {
    x += `  <testcase classname="${g}" name="${esc(r.id + ' ' + r.title)}"${r.secs != null ? ` time="${r.secs}"` : ''}>`;
    if (r.status === 'fail') x += `<failure message="${esc(r.defect?.summary || 'failed')}">${esc((r.defect?.repro || []).join('\n'))}</failure>`;
    if (r.status === 'blocked') x += `<error message="${esc(r.notes || 'blocked')}"/>`;
    if (r.status === 'skipped') x += '<skipped/>';
    x += '</testcase>\n';
  }
  x += ' </testsuite>\n';
}
fs.writeFileSync(path.join(run, 'junit.xml'), x + '</testsuites>\n');

// report.html (one self-contained page, opens from the run folder so screenshots and videos load)
const badge = s => `<span class="b ${s.replace(' ', '')}">${s}</span>`;
const bar = Object.entries({ pass: tot.pass, fail: tot.fail, blocked: tot.blocked, skipped: tot.skipped, notrun: tot.notRun })
  .filter(([, n]) => n).map(([k, n]) => `<i class="${k}" style="flex:${n}" title="${k} ${n}"></i>`).join('');
let body = '';
for (const g of Object.keys(groups)) {
  const gr = rows.filter(r => r.id.startsWith(g)); if (!gr.length) continue;
  body += `<h2>${groups[g]}</h2>`;
  for (const r of gr) {
    body += `<details${r.status === 'fail' ? ' open' : ''}><summary>${badge(r.status)}<b>${r.id}</b><span class="p">${r.priority}</span>${esc(r.title)}<em>${esc(r.agent)}${r.secs != null ? ' · ' + r.secs + ' s' : ''}</em></summary>`;
    if (r.defect) body += `<div class="def"><b>${esc(r.defect.severity)}</b> ${esc(r.defect.summary)}<br><small>Expected: ${esc(r.defect.expected)} — Actual: ${esc(r.defect.actual)}</small><ol>${(r.defect.repro || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>`;
    if (r.steps.length) body += '<table><tr><th>#</th><th>Action</th><th>Expected</th><th>Actual</th><th></th></tr>' + r.steps.map(s =>
      `<tr class="${s.ok ? '' : 'bad'}"><td>${s.n ?? ''}</td><td>${esc(s.action)}</td><td>${esc(s.expected)}</td><td>${esc(s.actual)}</td><td>${s.shot ? `<a href="${rel(s.shot)}"><img src="${rel(s.shot)}" alt=""></a>` : ''}</td></tr>`).join('') + '</table>';
    if (r.video) body += `<p><a href="${rel(r.video)}">Video of this case</a></p>`;
    if (r.console.length || r.failed.length) body += `<p class="warn">Console errors: ${r.console.length} · failed requests: ${r.failed.length}</p>`;
    if (r.notes) body += `<p class="n">${esc(r.notes)}</p>`;
    body += '</details>';
  }
}
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HAJJ 360 test run ${when}</title>
<style>body{font:14px/1.45 system-ui,sans-serif;margin:0;color:#17201b;background:#f6f5f1}header{background:#0f3d2e;color:#fff;padding:20px 28px}h1{margin:0 0 4px;font-size:20px}main{max-width:1100px;margin:0 auto;padding:16px 24px 60px}
.go{display:inline-block;padding:3px 10px;border-radius:4px;font-weight:700;background:${go ? '#2f9e5b' : '#c0392b'}}.bar{display:flex;height:10px;border-radius:5px;overflow:hidden;margin:14px 0 4px;background:#ddd}.bar i{display:block}
.pass{background:#2f9e5b}.fail{background:#c0392b}.blocked{background:#e08e0b}.skipped,.notrun{background:#9aa5a0}.k{display:flex;gap:18px;font-size:13px;opacity:.9}
h2{font-size:15px;margin:26px 0 8px;color:#0f3d2e}details{background:#fff;border:1px solid #e3e1da;border-radius:6px;margin:6px 0}summary{cursor:pointer;padding:9px 12px;display:flex;gap:10px;align-items:center}summary em{margin-left:auto;color:#68736d;font-style:normal;font-size:12px}
.b{font-size:11px;font-weight:700;text-transform:uppercase;color:#fff;border-radius:3px;padding:2px 6px;min-width:52px;text-align:center}.p{font-size:11px;color:#68736d}
table{border-collapse:collapse;width:calc(100% - 24px);margin:0 12px 10px;font-size:13px}td,th{border-top:1px solid #eee;padding:6px;text-align:left;vertical-align:top}tr.bad td{background:#fdecea}img{max-width:120px;border:1px solid #ddd}
.def{margin:0 12px 10px;padding:8px 10px;background:#fdecea;border-left:3px solid #c0392b}.warn{margin:0 12px 8px;color:#a35d00}.n{margin:0 12px 10px;color:#45504a}</style>
<header><h1>HAJJ 360 · functional test run</h1><div>${when} · <span class="go">${go ? 'GO' : 'NO-GO'}</span> ${p1bad.length ? ' · P1 not passing: ' + p1bad.map(r => r.id).join(', ') : ''}</div>
<div class="bar">${bar}</div><div class="k"><span>Pass ${tot.pass}</span><span>Fail ${tot.fail}</span><span>Blocked ${tot.blocked}</span><span>Skipped ${tot.skipped}</span><span>Not run ${tot.notRun}</span></div></header>
<main>${body}</main></html>`;
fs.writeFileSync(path.join(run, 'report.html'), html);
console.log(`report: ${path.join(run, 'report.html')} · ${go ? 'GO' : 'NO-GO'} · pass ${tot.pass} fail ${tot.fail} blocked ${tot.blocked} not run ${tot.notRun}`);
