// Prints the agents' progress as one readable line per event while a run is going.
// Reads Claude Code stream-json from stdin (run.sh pipes it here).
import readline from 'node:readline';
const rl = readline.createInterface({ input: process.stdin });
const t0 = Date.now();
const ts = () => { const s = Math.round((Date.now() - t0) / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
rl.on('line', line => {
  let m; try { m = JSON.parse(line); } catch { return; }
  const who = m.parent_tool_use_id ? 'tester' : 'lead  ';
  if (m.type === 'assistant') for (const c of m.message?.content || []) {
    if (c.type === 'tool_use') {
      const i = c.input || {};
      if (c.name === 'Agent' || c.name === 'Task') console.log(`${ts()} ${who} → ${i.subagent_type || 'agent'}: ${(i.description || '').slice(0, 80)}`);
      else if (c.name.includes('browser_')) console.log(`${ts()} ${who}   ${c.name.split('__').pop().replace('browser_', '')} ${i.url || i.element || i.text || ''}`.slice(0, 140));
      else if (c.name === 'Write' && /results\//.test(i.file_path || '')) { let s = ''; try { s = JSON.parse(i.content).status; } catch {} console.log(`${ts()} ${who} ✔ result ${i.file_path.split('/').pop()} ${s}`); }
    } else if (c.type === 'text' && !m.parent_tool_use_id && c.text.trim()) console.log(`${ts()} lead     ${c.text.trim().split('\n')[0].slice(0, 140)}`);
  }
  if (m.type === 'result') console.log(`${ts()} done · ${m.num_turns} turns · $${(m.total_cost_usd ?? 0).toFixed(2)} · ${m.subtype}`);
});
