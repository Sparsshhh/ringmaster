import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SessionRegistry, isInterruptLine } from '../src/main/sessionRegistry';
import { MoodDirector } from '../src/main/moodDirector';
import { levelFor, sanitizeThresholds, DEFAULT_THRESHOLDS } from '../src/shared/config';
import type { HookEvent, DonState } from '../src/shared/types';

// Deterministic clock + timers.
function rig(cfg: Record<string, unknown> = {}) {
  let t = 1_000_000;
  const pending = new Set<{ fn: () => void; at: number }>();
  const timers = {
    setTimeout: ((fn: () => void, ms: number) => { const h = { fn, at: t + ms }; pending.add(h); return h; }) as any,
    clearTimeout: ((h: any) => pending.delete(h)) as any,
  };
  const registry = new SessionRegistry({ now: () => t, checkPids: false });
  const director = new MoodDirector(registry, () => cfg as any, () => t, timers);
  const states: DonState[] = [];
  director.on('state', (s) => states.push(s));
  const advance = (ms: number) => {
    const end = t + ms;
    for (;;) {
      const next = [...pending].filter((h) => h.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      pending.delete(next); t = next.at; next.fn();
    }
    t = end;
  };
  const ev = (name: HookEvent['hook_event_name'], extra: Partial<HookEvent> = {}, sid = 'A') =>
    registry.handle({ hook_event_name: name, session_id: sid, project: 'proj', ...extra } as HookEvent);
  const cur = () => director.current;
  return { registry, director, states, advance, ev, cur };
}

describe('anger progression', () => {
  it('thresholds map to levels', () => {
    const t = DEFAULT_THRESHOLDS;
    expect(levelFor(0, t)).toBe('calm');
    expect(levelFor(8000, t)).toBe('impatient');
    expect(levelFor(20_000, t)).toBe('angry');
    expect(levelFor(40_000, t)).toBe('furious');
    expect(levelFor(61_000, t)).toBe('tantrum');
  });
  it('thresholds are sanitized to be increasing', () => {
    expect(sanitizeThresholds({ impatient: 30, angry: 10, furious: -5 } as any)).toEqual({ impatient: 30, angry: 31, furious: 40, tantrum: 60 });
  });
  it('escalates through every level with real elapsed time, with no polling', () => {
    const r = rig();
    r.ev('UserPromptSubmit');
    r.advance(1600);
    expect(r.cur()).toMatchObject({ mode: 'WORKING', level: 'calm' });
    r.advance(7000); expect(r.cur().level).toBe('impatient');
    r.advance(12_000); expect(r.cur().level).toBe('angry');
    r.advance(20_000); expect(r.cur().level).toBe('furious');
    r.advance(20_000); expect(r.cur().level).toBe('tantrum');
    expect(r.states.map((s) => s.level)).toEqual(['calm', 'impatient', 'angry', 'furious', 'tantrum']);
  });
  it('custom thresholds are respected', () => {
    const r = rig({ thresholds: { impatient: 2, angry: 4, furious: 6, tantrum: 8 }, enterDelayMs: 0 });
    r.ev('UserPromptSubmit');
    r.advance(4100);
    expect(r.cur().level).toBe('angry');
  });
});

describe('modes', () => {
  it('short turns never bring him out', () => {
    const r = rig();
    r.ev('UserPromptSubmit'); r.advance(900); r.ev('Stop'); r.advance(10_000);
    expect(r.states).toEqual([]);
  });
  it('tools keep the session active until Stop, then celebration and exit', () => {
    const r = rig();
    r.ev('UserPromptSubmit'); r.advance(2000);
    r.ev('PreToolUse', { tool_name: 'Bash', tool_use_id: 't1' });
    expect(r.cur()).toMatchObject({ mode: 'WORKING', tool: 'Bash' });
    r.ev('PostToolUse', { tool_name: 'Bash', tool_use_id: 't1' });
    expect(r.cur().mode).toBe('WORKING');
    r.ev('Stop');
    expect(r.cur().mode).toBe('COMPLETED');
    r.advance(5000);
    expect(r.cur().mode).toBe('IDLE');
  });
  it('waiting for the user is separate and resets the anger clock', () => {
    const r = rig();
    r.ev('UserPromptSubmit'); r.advance(45_000);
    expect(r.cur().level).toBe('furious');
    r.ev('PreToolUse', { tool_name: 'Bash', tool_use_id: 't1' });
    r.ev('Notification', { notification_type: 'permission_prompt' });
    expect(r.cur()).toMatchObject({ mode: 'WAITING', waitingReason: 'permission_prompt' });
    expect(r.cur().level).toBeUndefined();
    r.advance(120_000); // user takes 2 minutes: no anger while waiting
    expect(r.cur().mode).toBe('WAITING');
    r.ev('PostToolUse', { tool_name: 'Bash', tool_use_id: 't1' });
    expect(r.cur()).toMatchObject({ mode: 'WORKING', level: 'calm' });
  });
  it('tool failure flashes ERROR; API failure always shows; Esc interrupt exits', () => {
    const r = rig();
    r.ev('UserPromptSubmit'); r.advance(2000);
    r.ev('PostToolUseFailure', { tool_name: 'Bash', has_error: true });
    expect(r.cur()).toMatchObject({ mode: 'ERROR', errorKind: 'tool' });
    r.advance(4000);
    expect(r.cur().mode).toBe('WORKING');
    r.ev('PostToolUseFailure', { tool_name: 'Bash', is_interrupt: true });
    expect(r.cur().mode).toBe('INTERRUPTED');
    r.advance(3000);
    expect(r.cur().mode).toBe('IDLE');
    r.ev('UserPromptSubmit'); r.advance(100);
    r.ev('StopFailure');
    expect(r.cur()).toMatchObject({ mode: 'ERROR', errorKind: 'api' });
  });
});

describe('multiple sessions', () => {
  it('one session finishing does not make him leave while another works', () => {
    const r = rig();
    r.ev('UserPromptSubmit', {}, 'A'); r.advance(7500); r.ev('UserPromptSubmit', {}, 'B');
    expect(r.cur().sessions).toBe(2);
    r.ev('Stop', {}, 'B');
    expect(r.cur()).toMatchObject({ mode: 'COMPLETED', othersBusy: true });
    const n = r.states.length;
    r.advance(1000); // A crosses a threshold mid-celebration: no duplicate COMPLETED states
    expect(r.cur().level).toBeUndefined();
    expect(r.states.length).toBe(n);
    r.advance(1500);
    expect(r.cur().mode).toBe('WORKING');
    expect(r.registry.get('A')!.status).toBe('busy');
  });
  it("an event from one session never completes another", () => {
    const r = rig();
    r.ev('UserPromptSubmit', {}, 'A'); r.advance(2000);
    r.ev('Stop', {}, 'OTHER');
    expect(r.registry.get('A')!.status).toBe('busy');
    expect(r.cur().mode).toBe('WORKING');
  });
  it('the most recently active session drives the display', () => {
    const r = rig();
    r.ev('UserPromptSubmit', { project: 'old' }, 'A'); r.advance(30_000);
    r.ev('UserPromptSubmit', { project: 'new' }, 'B'); r.advance(100);
    expect(r.cur()).toMatchObject({ project: 'new', level: 'calm' });
    r.ev('PreToolUse', { tool_name: 'Read', project: 'old' }, 'A');
    expect(r.cur().project).toBe('old');
  });
  it('waiting in any session has priority; SessionEnd cleans up', () => {
    const r = rig();
    r.ev('UserPromptSubmit', {}, 'A'); r.ev('UserPromptSubmit', {}, 'B'); r.advance(2000);
    r.ev('Notification', { notification_type: 'permission_prompt' }, 'B');
    expect(r.cur().mode).toBe('WAITING');
    r.ev('SessionEnd', {}, 'B');
    expect(r.registry.sessions.has('B')).toBe(false);
    expect(r.cur().mode).toBe('WORKING');
    r.ev('SessionEnd', {}, 'A');
    expect(r.cur().mode).toBe('IDLE');
  });
  it('late PostToolUse after Stop does not revive a session', () => {
    const r = rig();
    r.ev('UserPromptSubmit'); r.ev('Stop'); r.ev('PostToolUse', { tool_name: 'Bash', tool_use_id: 'z' });
    expect(r.registry.get('A')!.status).toBe('idle');
  });
  it('disabled companion stays hidden but keeps tracking', () => {
    const cfg: any = { active: false };
    const r = rig(cfg);
    r.ev('UserPromptSubmit'); r.advance(25_000);
    expect(r.cur().mode).toBe('IDLE');
    cfg.active = true; r.director.update();
    expect(r.cur()).toMatchObject({ mode: 'WORKING', level: 'angry' });
  });
});

describe('interrupt detection', () => {
  it('only real user interrupt messages count', () => {
    const real = JSON.stringify({ type: 'user', message: { content: [{ type: 'text', text: '[Request interrupted by user]' }] } });
    const tool = JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', content: '[Request interrupted by user]' }] } });
    expect(isInterruptLine(real)).toBe(true);
    expect(isInterruptLine(tool)).toBe(false);
  });
  it('Esc while thinking is caught from the transcript (fallback check even if fs events are missed)', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'don-'));
    const f = path.join(dir, 't.jsonl');
    fs.writeFileSync(f, '{}\n');
    const reg = new SessionRegistry({ checkPids: false });
    const moments: string[] = [];
    reg.on('moment', (m) => moments.push(m.type));
    reg.handle({ hook_event_name: 'UserPromptSubmit', session_id: 'A', transcript_path: f });
    fs.appendFileSync(f, JSON.stringify({ type: 'user', message: { content: [{ type: 'text', text: '[Request interrupted by user]' }] } }) + '\n');
    for (let i = 0; i < 300 && !moments.length; i++) await new Promise((r) => setTimeout(r, 50));
    expect(moments).toEqual(['interrupted']);
    reg.dispose();
  });
});

describe('settings', () => {
  it('migrates existing installs to the left edge with patrol on, keeping other choices', async () => {
    const { SettingsStore } = await import('../src/main/settingsStore');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rm-'));
    const f = path.join(dir, 'settings.json');
    fs.writeFileSync(f, JSON.stringify({ edge: 'right', size: 4, muted: true }));
    const s = new SettingsStore(f);
    expect(s.get('edge')).toBe('left');
    expect(s.get('patrol')).toBe(true);
    expect(s.get('size')).toBe(4);
    expect(s.get('muted')).toBe(true);
    s.set({ edge: 'right', target: { x: 1.5, y: 0.4 } });
    expect(s.get('edge')).toBe('right');            // a later choice is respected
    expect(s.get('target')).toEqual({ x: 1, y: 0.4 }); // clamped to the screen
    s.flush();
    expect(new SettingsStore(f).get('edge')).toBe('right');
  });
});

describe('why he might appear when nothing is running', () => {
  it('idle reminders do nothing by default', () => {
    const r = rig(); // default config
    r.ev('UserPromptSubmit'); r.advance(2000); r.ev('Stop'); r.advance(5000);
    r.ev('Notification', { notification_type: 'idle_prompt' });
    expect(r.cur().mode).toBe('IDLE');
  });
  it('idle reminder still works when switched on', () => {
    const r = rig({ nagWhenIdle: true });
    r.ev('UserPromptSubmit'); r.advance(2000); r.ev('Stop'); r.advance(5000);
    r.ev('Notification', { notification_type: 'idle_prompt' });
    expect(r.cur()).toMatchObject({ mode: 'WAITING', waitingReason: 'idle_prompt' });
    r.advance(9000);
    expect(r.cur().mode).toBe('IDLE');
  });
  it('a permission prompt nobody answers eventually stops showing him', () => {
    const r = rig();
    r.ev('UserPromptSubmit'); r.advance(2000);
    r.ev('Notification', { notification_type: 'permission_prompt' });
    expect(r.cur().mode).toBe('WAITING');
    r.advance(21 * 60_000);
    r.registry.sweep();
    expect(r.cur().mode).toBe('IDLE');
  });
});
