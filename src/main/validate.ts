import { HOOK_EVENTS, type HookEvent, type HookEventName } from '../shared/types';

// Strict allow-list validation of what the hook relay sends. Anything not
// listed here is dropped, so even an unfiltered payload (e.g. a hand-written
// curl) can't push prompts or code into the app.

const SESSION_ID = /^[A-Za-z0-9._:-]{1,128}$/;
const SHORT = /^[A-Za-z0-9 ._:@/+-]{0,120}$/;

const str = (v: unknown, max = 120, re: RegExp = SHORT): string | undefined =>
  typeof v === 'string' && v.length <= max && re.test(v) ? v : undefined;

export function validateEvent(raw: unknown, headerPid?: unknown): HookEvent | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const name = o.hook_event_name;
  if (typeof name !== 'string' || !(HOOK_EVENTS as readonly string[]).includes(name)) return null;
  const sid = str(o.session_id, 128, SESSION_ID);
  if (!sid) return null;

  const evt: HookEvent = { hook_event_name: name as HookEventName, session_id: sid };
  const project = typeof o.project === 'string' ? o.project : typeof o.cwd === 'string' ? o.cwd.split('/').pop() : undefined;
  const p = str(project, 80, /^[^\u0000-\u001f]{0,80}$/);
  if (p) evt.project = p;
  if (typeof o.transcript_path === 'string' && o.transcript_path.length < 1024 && o.transcript_path.endsWith('.jsonl')
    && !o.transcript_path.includes('\u0000')) evt.transcript_path = o.transcript_path;
  const tool = str(o.tool_name, 120, /^[A-Za-z0-9_.:-]{1,120}$/);
  if (tool) evt.tool_name = tool;
  const tuid = str(o.tool_use_id, 128, /^[A-Za-z0-9_-]{1,128}$/);
  if (tuid) evt.tool_use_id = tuid;
  for (const k of ['notification_type', 'source', 'reason', 'trigger'] as const) {
    const v = str(o[k], 60, /^[A-Za-z0-9_-]{1,60}$/);
    if (v) evt[k] = v;
  }
  if (o.is_interrupt === true) evt.is_interrupt = true;
  if (o.has_error === true || (o.error !== undefined && o.error !== null && o.error !== false)) evt.has_error = true;
  const pid = typeof headerPid === 'string' ? parseInt(headerPid, 10) : typeof o.pid === 'number' ? o.pid : NaN;
  if (Number.isInteger(pid) && pid > 1 && pid < 4_194_304) evt.pid = pid;
  return evt;
}
