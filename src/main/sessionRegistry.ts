// Active-session registry: one record per Claude Code session_id.
//
//   idle     – waiting for the next prompt
//   busy     – a turn is running (thinking, streaming, or running tools)
//   waiting  – blocked on the user (permission prompt / question)
//
// Emits 'change' and 'moment' ({type, session}) for one-off reactions:
// stop, stopFailure, toolFailure, interrupted, compact, nag, sessionEnd.
// Events only ever touch their own session.

import fs from 'node:fs';
import { EventEmitter } from 'node:events';
import { execFile } from 'node:child_process';
import type { HookEvent } from '../shared/types';

const INTERRUPT_MARKER = 'Request interrupted by user';
const WAITING_NOTIFICATIONS = new Set(['permission_prompt', 'elicitation_dialog', 'elicitation_url_dialog']);
const LIVENESS_MS = 15_000;
const TRANSCRIPT_FALLBACK_MS = 2000;
const STALE_THINKING_MS = 30 * 60_000;
const STALE_TOOL_MS = 3 * 60 * 60_000;
const STALE_WAITING_MS = 20 * 60_000;   // a permission prompt nobody answered for this long: stop showing it
const FORGET_IDLE_MS = 12 * 60 * 60_000;

export type Status = 'idle' | 'busy' | 'waiting';
export interface Session {
  id: string;
  project: string;
  status: Status;
  busySince: number;          // start of the current *uninterrupted* active stretch
  lastActiveAt: number;       // for "most recently active session"
  tools: Map<string, { name: string; since: number }>;
  waitingReason: string | null;
  manualCompact: boolean;
  lastEventAt: number;
  pid: number | null;
  pidVerified: boolean;
  transcriptPath: string | null;
}
export interface SessionView {
  id: string; project: string; status: Status; busySince: number; lastActiveAt: number;
  waitingReason: string | null; tool: string | null;
}
export interface Moment { type: string; session: SessionView; duration?: number }

/** A transcript line is an interrupt only if it's a *user text message* starting with the marker. */
export function isInterruptLine(line: string): boolean {
  if (!line.includes(INTERRUPT_MARKER)) return false;
  let e: any;
  try { e = JSON.parse(line); } catch { return false; }
  if (!e || e.type !== 'user' || !e.message) return false;
  const c = e.message.content;
  const starts = (t: unknown) => typeof t === 'string' && t.trimStart().startsWith('[' + INTERRUPT_MARKER);
  if (typeof c === 'string') return starts(c);
  return Array.isArray(c) && c.some((b: any) => b && b.type === 'text' && starts(b.text));
}

interface Watch { watcher: fs.FSWatcher | null; offset: number; partial: string; file: string; timer: NodeJS.Timeout | null }

export class SessionRegistry extends EventEmitter {
  readonly sessions = new Map<string, Session>();
  private watches = new Map<string, Watch>();
  private livenessTimer: NodeJS.Timeout | null = null;
  constructor(private o: { now?: () => number; log?: (...a: unknown[]) => void; checkPids?: boolean } = {}) { super(); }
  private now() { return (this.o.now ?? Date.now)(); }

  get(id: string) { return this.sessions.get(id); }

  private ensure(e: HookEvent): Session {
    let s = this.sessions.get(e.session_id);
    if (!s) {
      s = { id: e.session_id, project: '', status: 'idle', busySince: 0, lastActiveAt: 0, tools: new Map(), waitingReason: null,
        manualCompact: false, lastEventAt: 0, pid: null, pidVerified: false, transcriptPath: null };
      this.sessions.set(e.session_id, s);
    }
    if (e.project) s.project = e.project;
    if (e.transcript_path) s.transcriptPath = e.transcript_path;
    if (e.pid && e.pid !== s.pid) { s.pid = e.pid; s.pidVerified = false; this.verifyPid(s); }
    s.lastEventAt = this.now();
    return s;
  }

  private setBusy(s: Session) {
    // Coming back from "waiting" restarts the anger clock (the user was the bottleneck).
    if (s.status !== 'busy') s.busySince = this.now();
    s.status = 'busy';
    s.waitingReason = null;
    s.lastActiveAt = this.now();
    this.watchTranscript(s);
  }
  private setIdle(s: Session) {
    s.status = 'idle'; s.busySince = 0; s.tools.clear(); s.waitingReason = null; s.manualCompact = false;
    this.unwatch(s);
  }

  view(s: Session): SessionView {
    let tool: string | null = null; let since = Infinity;
    for (const t of s.tools.values()) if (t.since < since) { since = t.since; tool = t.name; }
    return { id: s.id, project: s.project, status: s.status, busySince: s.busySince, lastActiveAt: s.lastActiveAt, waitingReason: s.waitingReason, tool };
  }
  snapshot(): SessionView[] { return [...this.sessions.values()].map((s) => this.view(s)); }

  handle(e: HookEvent) {
    const s = this.ensure(e);
    const moment = (type: string, extra: Partial<Moment> = {}) => this.emit('moment', { type, session: this.view(s), ...extra });
    switch (e.hook_event_name) {
      case 'SessionStart':
        if (e.source === 'compact') { if (s.manualCompact) this.setIdle(s); }
        else if (s.status !== 'idle') this.setIdle(s);
        break;
      case 'UserPromptSubmit':
        s.status = 'idle'; s.tools.clear();
        this.setBusy(s);
        break;
      case 'PreToolUse':
        this.setBusy(s);
        s.tools.set(e.tool_use_id || `${e.tool_name}:${this.now()}`, { name: e.tool_name || 'tool', since: this.now() });
        break;
      case 'PostToolUse':
      case 'PostToolUseFailure': {
        this.removeTool(s, e);
        if (e.hook_event_name === 'PostToolUseFailure' && e.is_interrupt) { this.setIdle(s); moment('interrupted'); break; }
        if (s.status === 'idle') break; // late event after Stop: don't revive
        this.setBusy(s);
        if (e.hook_event_name === 'PostToolUseFailure') moment('toolFailure');
        break;
      }
      case 'Notification':
        if (e.notification_type && WAITING_NOTIFICATIONS.has(e.notification_type)) {
          s.status = 'waiting'; s.waitingReason = e.notification_type; s.lastActiveAt = this.now();
          this.watchTranscript(s);
        } else if (e.notification_type === 'idle_prompt' && s.status === 'idle') moment('nag');
        break;
      case 'PreCompact':
        if (e.trigger === 'manual' && s.status === 'idle') { s.manualCompact = true; this.setBusy(s); }
        moment('compact');
        break;
      case 'Stop': {
        const wasActive = s.status !== 'idle';
        const duration = s.busySince ? this.now() - s.busySince : 0;
        this.setIdle(s);
        if (wasActive) moment('stop', { duration });
        break;
      }
      case 'StopFailure':
        this.setIdle(s);
        moment('stopFailure');
        break;
      case 'SessionEnd':
        this.remove(s.id);
        moment('sessionEnd');
        break;
    }
    this.emit('change');
    this.updateLiveness();
  }

  private removeTool(s: Session, e: HookEvent) {
    if (e.tool_use_id && s.tools.delete(e.tool_use_id)) return;
    for (const [k, t] of s.tools) if (t.name === e.tool_name) { s.tools.delete(k); return; }
  }

  remove(id: string) {
    const s = this.sessions.get(id);
    if (!s) return;
    this.unwatch(s);
    this.sessions.delete(id);
  }

  // ---- Esc while thinking fires no hook, but the transcript records it.
  private watchTranscript(s: Session) {
    if (this.watches.has(s.id) || !s.transcriptPath) return;
    const file = s.transcriptPath;
    let offset: number;
    try { offset = fs.statSync(file).size; } catch { return; }
    const w: Watch = { watcher: null, offset, partial: '', file, timer: null };
    const check = () => {
      if (this.watches.get(s.id) !== w) return;
      let size: number;
      try { size = fs.statSync(file).size; } catch { return; }
      if (size < w.offset) w.offset = 0;
      if (size === w.offset) return;
      const len = Math.min(size - w.offset, 512 * 1024);
      let text = '';
      try {
        const fd = fs.openSync(file, 'r');
        const buf = Buffer.alloc(len);
        fs.readSync(fd, buf, 0, len, size - len);
        fs.closeSync(fd);
        text = buf.toString('utf8');
      } catch { return; }
      w.offset = size;
      const lines = (w.partial + text).split('\n');
      w.partial = (lines.pop() || '').slice(-64 * 1024);
      // Only the interrupt marker is looked for; nothing is stored or forwarded.
      if (lines.some(isInterruptLine) && s.status !== 'idle' && this.sessions.has(s.id)) {
        this.setIdle(s);
        this.emit('moment', { type: 'interrupted', session: this.view(s) });
        this.emit('change');
        this.updateLiveness();
      }
    };
    try {
      w.watcher = fs.watch(file, { persistent: false }, check);
      w.watcher.on('error', () => { try { w.watcher?.close(); } catch { /* */ } w.watcher = null; });
    } catch { w.watcher = null; }
    // macOS can drop file events; a cheap size check while active keeps this reliable.
    // Our own timer (not fs.watchFile): it compares sizes against our own offset, so it can't miss
    // a change that happened before a poller's first look. One cheap stat of one file every 2 s.
    w.timer = setInterval(check, TRANSCRIPT_FALLBACK_MS);
    w.timer.unref?.();
    this.watches.set(s.id, w);
  }
  private unwatch(s: Session) {
    const w = this.watches.get(s.id);
    if (!w) return;
    try { w.watcher?.close(); } catch { /* */ }
    if (w.timer) clearInterval(w.timer);
    this.watches.delete(s.id);
  }

  // ---- liveness: only while some session is active
  private verifyPid(s: Session) {
    if (this.o.checkPids === false || !s.pid) return;
    const pid = s.pid;
    execFile('ps', ['-o', 'comm=', '-p', String(pid)], { timeout: 2000 }, (err, out) => {
      if (s.pid !== pid) return;
      s.pidVerified = !err && /claude|node|bun/i.test(String(out));
    });
  }
  private alive(pid: number) {
    try { process.kill(pid, 0); return true; } catch (e: any) { return e.code === 'EPERM'; }
  }
  private updateLiveness() {
    const active = [...this.sessions.values()].some((s) => s.status !== 'idle');
    if (active && !this.livenessTimer) { this.livenessTimer = setInterval(() => this.sweep(), LIVENESS_MS); this.livenessTimer.unref?.(); }
    else if (!active && this.livenessTimer) { clearInterval(this.livenessTimer); this.livenessTimer = null; }
  }
  sweep() {
    const now = this.now();
    let changed = false;
    for (const s of [...this.sessions.values()]) {
      if (this.o.checkPids !== false && s.pidVerified && s.pid && !this.alive(s.pid)) {
        this.o.log?.('Claude process gone, dropping session', s.id);
        const v = this.view(s);
        this.remove(s.id);
        this.emit('moment', { type: 'sessionEnd', session: v });
        changed = true;
        continue;
      }
      const quiet = now - s.lastEventAt;
      if (s.status === 'busy' && quiet > (s.tools.size ? STALE_TOOL_MS : STALE_THINKING_MS)) { this.setIdle(s); changed = true; }
      else if (s.status === 'waiting' && quiet > STALE_WAITING_MS) { this.o.log?.('waiting session timed out', s.id.slice(0, 8)); this.setIdle(s); changed = true; }
      else if (s.status === 'idle' && quiet > FORGET_IDLE_MS) this.remove(s.id);
    }
    if (changed) this.emit('change');
    this.updateLiveness();
  }
  activeCount() { return [...this.sessions.values()].filter((s) => s.status !== 'idle').length; }
  dispose() {
    for (const s of this.sessions.values()) this.unwatch(s);
    if (this.livenessTimer) clearInterval(this.livenessTimer);
    this.livenessTimer = null;
  }
}
