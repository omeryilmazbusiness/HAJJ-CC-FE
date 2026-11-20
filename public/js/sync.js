// Keeps QMS issues reported from the field and their tasks in step.
// Every field report gets a task (id "T-Q" + issue number) on the Task Management board, assigned to
// the same person with the issue's SLA. Status changes on either side are copied to the other.
import * as M from './model.js';

const H = 3600e3;
export const taskIdFor = (issueId) => 'T-Q' + String(issueId).replace(/\D/g, '');
export const fromField = (i) => i && i.log && i.log[0] && i.log[0].by === 'QMS';

function taskStatusOf(i) {
  if (i.status === 'closed') return 'done';
  if (i.blocked) return 'blocked';
  if (i.status === 'progress') return 'progress';
  return 'opened';
}
export function taskFromIssue(i) {
  const tent = i.tent || null;
  const status = taskStatusOf(i);
  const slaH = i.slaH || M.ISSUE_SLA_H[i.sev] || 24;
  return {
    id: taskIdFor(i.id), title: i.title, desc: i.desc || '', zone: i.zone, sector: i.sector, camp: i.camp, tent,
    assignee: i.owner || '', prio: i.sev in M.SEV_ORDER ? i.sev : 'high', slaH, dueAt: i.createdAt + slaH * H,
    createdAt: i.createdAt, updatedAt: i.updatedAt || i.createdAt, status, source: 'qms', issue: i.id,
    reason: i.blocked ? i.blocked.reason : '', doneAt: status === 'done' ? (i.updatedAt || Date.now()) : null,
    tents: tent ? { [M.tKey(tent)]: { s: status === 'done' ? 'done' : status === 'blocked' ? 'blocked' : status === 'progress' ? 'progress' : 'pending', pct: status === 'progress' ? 50 : undefined } } : {},
    log: [{ at: i.createdAt, by: 'QMS', ev: 'created' }]
  };
}
// Changes to copy onto the linked task after an issue changed. Returns null when nothing differs.
export function taskPatchFromIssue(i, t, by) {
  const status = taskStatusOf(i);
  const p = {};
  if (t.status !== status) {
    p.status = status;
    p.doneAt = status === 'done' ? Date.now() : null;
    if (t.tent) p['tents.' + M.tKey(t.tent)] = { s: status === 'done' ? 'done' : status === 'blocked' ? 'blocked' : status === 'progress' ? 'progress' : 'pending', pct: 50, at: Date.now() };
  }
  const reason = i.blocked ? i.blocked.reason : '';
  if ((t.reason || '') !== reason && (status === 'blocked' || t.reason)) p.reason = reason;
  if ((t.assignee || '') !== (i.owner || '')) p.assignee = i.owner || '';
  if (!Object.keys(p).length) return null;
  p.updatedAt = Date.now();
  p.log = (t.log || []).concat(p.status ? [{ at: Date.now(), by, ev: 'status:' + status }] : []).concat(p.assignee !== undefined ? [{ at: Date.now(), by, ev: 'assignee:' + p.assignee }] : []);
  return p;
}
// Changes to copy onto the linked issue after its task changed.
export function issuePatchFromTask(t, i, by) {
  const want = t.status === 'done' ? 'closed' : (t.status === 'progress' || t.status === 'blocked') ? 'progress' : (i.owner || t.assignee ? 'assigned' : 'open');
  const p = {};
  if (i.status !== want) p.status = want;
  if (t.status === 'blocked' && !(i.blocked && i.blocked.reason === tx(t.reason))) p.blocked = { reason: tx(t.reason), at: Date.now(), by, from: i.owner || '' };
  if (t.status !== 'blocked' && i.blocked) p.blocked = null;
  if ((t.assignee || '') !== (i.owner || '')) p.owner = t.assignee || '';
  if (!Object.keys(p).length) return null;
  p.updatedAt = Date.now();
  p.log = (i.log || []).concat(p.status ? [{ at: Date.now(), by, ev: 'status:' + want }] : []).concat(p.owner !== undefined ? [{ at: Date.now(), by, ev: 'owner:' + p.owner }] : []);
  return p;
}
function tx(v) { return v && typeof v === 'object' ? (v.en || v.ar || '') : (v || ''); }

// After an issue write: bring its task in line.
export async function syncTaskOfIssue(store, issueId, by) {
  const i = store.data.issues[issueId];
  if (!i) return;
  const t = Object.values(store.data.tasks).find((x) => x.issue === issueId && x.source === 'qms');
  if (!t) { if (fromField(i)) await store.set('tasks', taskIdFor(i.id), taskFromIssue(i)); return; }
  const p = taskPatchFromIssue(i, t, by);
  if (p) await store.update('tasks', t.id, p);
}
// After a task write: bring its issue in line (only for tasks made from field reports).
export async function syncIssueOfTask(store, taskId, by) {
  const t = store.data.tasks[taskId];
  if (!t || t.source !== 'qms' || !t.issue) return;
  const i = store.data.issues[t.issue];
  if (!i) return;
  const p = issuePatchFromTask(t, i, by);
  if (p) await store.update('issues', i.id, p);
}
// Field reports that have no task yet (e.g. made before this feature) get one. Safe to run often:
// the task id is fixed per issue, so two browsers doing it at once write the same record.
const tried = new Set();
export async function ensureIssueTasks(store) {
  const have = new Set(Object.values(store.data.tasks).map((t) => t.issue).filter(Boolean));
  for (const i of Object.values(store.data.issues)) {
    if (!fromField(i) || have.has(i.id) || tried.has(i.id) || store.data.tasks[taskIdFor(i.id)]) continue;
    tried.add(i.id);
    try { await store.set('tasks', taskIdFor(i.id), taskFromIssue(i)); } catch (e) { tried.delete(i.id); }
  }
}
