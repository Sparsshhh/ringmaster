// The mood director: all sessions -> ONE character state for The Don.
//
// Priority: WAITING > transient reactions (COMPLETED / ERROR / INTERRUPTED)
// > WORKING (anger level from active duration) > IDLE.
// The displayed session is the most recently active one. Level changes are
// driven by single setTimeout wake-ups at the next threshold (no polling).

import { EventEmitter } from 'node:events';
import { levelFor, nextLevelAt, DEFAULT_THRESHOLDS } from '../shared/config';
import type { DonState, Level, Mode, Thresholds } from '../shared/types';
import type { Moment, SessionRegistry } from './sessionRegistry';

export interface DirectorConfig {
  active: boolean;
  enterDelayMs: number;
  thresholds: Thresholds;
  nagWhenIdle: boolean;
}
const DEFAULTS: DirectorConfig = { active: true, enterDelayMs: 1500, thresholds: DEFAULT_THRESHOLDS, nagWhenIdle: false };

export const DURATION = { COMPLETED: 4200, COMPLETED_QUICK: 1800, ERROR: 3400, INTERRUPTED: 2600, NAG: 8000, PREVIEW: 9000 };

type Timers = { setTimeout: typeof setTimeout; clearTimeout: typeof clearTimeout };
type Partial2 = Omit<DonState, 'at'> & { wake?: number; until?: number };

const keyOf = (s: Partial<DonState>) => JSON.stringify([s.mode, s.level, s.busySince, s.project, s.sessions || 0, s.waitingReason, s.errorKind, s.tool, s.preview, s.othersBusy]);

export class MoodDirector extends EventEmitter {
  current: DonState = { mode: 'IDLE', sessions: 0, at: 0 };
  private key = keyOf(this.current);
  private onstage = false;
  private transient: Partial2 | null = null;
  private previewing: Partial2 | null = null;
  private lastToolError = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private getConfig: () => DirectorConfig;

  constructor(private registry: SessionRegistry, getConfig: () => Partial<DirectorConfig> = () => ({}),
    private now: () => number = Date.now, private timers: Timers = { setTimeout, clearTimeout }) {
    super();
    this.getConfig = () => ({ ...DEFAULTS, ...getConfig() });
    registry.on('change', () => this.update());
    registry.on('moment', (m: Moment) => this.onMoment(m));
  }

  private base(now: number, cfg: DirectorConfig): Partial2 {
    const all = this.registry.snapshot();
    const waiting = all.filter((s) => s.status === 'waiting').sort((a, b) => b.lastActiveAt - a.lastActiveAt);
    const busy = all.filter((s) => s.status === 'busy').sort((a, b) => b.lastActiveAt - a.lastActiveAt);
    const sessions = waiting.length + busy.length;
    if (waiting.length) return { mode: 'WAITING', project: waiting[0].project, waitingReason: waiting[0].waitingReason ?? undefined, sessions };
    if (!busy.length) return { mode: 'IDLE', sessions: 0 };

    const primary = busy[0]; // most recently active session drives the show
    const elapsed = now - primary.busySince;
    if (!this.onstage) {
      // Don't come out for quick answers. Any session past the delay brings him in.
      const longest = Math.max(...busy.map((s) => now - s.busySince));
      if (longest < cfg.enterDelayMs) {
        return { mode: 'IDLE', sessions: 0, wake: now + (cfg.enterDelayMs - longest) };
      }
    }
    const level: Level = levelFor(elapsed, cfg.thresholds);
    const next = nextLevelAt(elapsed, cfg.thresholds);
    return {
      mode: 'WORKING', level, busySince: primary.busySince, project: primary.project, sessions,
      tool: primary.tool ?? undefined, wake: next !== undefined ? primary.busySince + next : undefined,
    };
  }

  private onMoment(m: Moment) {
    const cfg = this.getConfig();
    const now = this.now();
    const project = m.session?.project;
    switch (m.type) {
      case 'stop':
        if (this.onstage) {
          const othersBusy = this.registry.activeCount() > 0;
          this.transient = { mode: 'COMPLETED', sessions: 0, project, othersBusy,
            until: now + (othersBusy ? DURATION.COMPLETED_QUICK : DURATION.COMPLETED) };
        }
        break;
      case 'stopFailure':
        if (cfg.active) this.transient = { mode: 'ERROR', sessions: 0, project, errorKind: 'api', until: now + DURATION.ERROR };
        break;
      case 'toolFailure':
        if (this.onstage && now - this.lastToolError > 15_000) {
          this.lastToolError = now;
          this.transient = { mode: 'ERROR', sessions: 0, project, errorKind: 'tool', until: now + DURATION.ERROR };
        }
        break;
      case 'interrupted':
        if (this.onstage) this.transient = { mode: 'INTERRUPTED', sessions: 0, project, until: now + DURATION.INTERRUPTED };
        break;
      case 'nag':
        if (cfg.nagWhenIdle && cfg.active && this.registry.activeCount() === 0) {
          this.transient = { mode: 'WAITING', sessions: 0, project, waitingReason: 'idle_prompt', until: now + DURATION.NAG };
        }
        break;
      case 'compact':
        if (this.onstage) this.emit('cue', { type: 'compact' });
        break;
    }
    this.update();
  }

  preview(mode: Mode, level?: Level) {
    const now = this.now();
    const t = this.getConfig().thresholds;
    const at: Record<Level, number> = { calm: 0, impatient: t.impatient, angry: t.angry, furious: t.furious, tantrum: t.tantrum };
    const lv = level ?? 'calm';
    this.previewing = {
      mode, level: mode === 'WORKING' ? lv : undefined, busySince: now - at[lv] * 1000 - 200, project: 'preview', sessions: 1,
      waitingReason: mode === 'WAITING' ? 'permission_prompt' : undefined, errorKind: mode === 'ERROR' ? 'api' : undefined,
      preview: true, until: now + (mode === 'WORKING' ? 14_000 : DURATION.PREVIEW),
    };
    this.update();
  }
  stopPreview() { this.previewing = null; this.update(); }

  update() {
    const now = this.now();
    const cfg = this.getConfig();
    const base = this.base(now, cfg);
    let out: Partial2;
    let wake = base.wake;
    if (this.previewing && (this.previewing.until ?? 0) > now) {
      out = this.previewing; wake = this.previewing.until;
    } else {
      this.previewing = null;
      if (!cfg.active) { out = { mode: 'IDLE', sessions: 0 }; this.transient = null; wake = undefined; }
      else {
        if (base.mode === 'WAITING' && this.transient?.mode !== 'WAITING') this.transient = null;
        if (this.transient && (this.transient.until ?? 0) > now) {
          // A reaction stands on its own: no anger level / tool leaking in from the base state.
          out = { ...this.transient, sessions: base.sessions };
          wake = Math.min(wake ?? Infinity, this.transient.until!);
        } else { this.transient = null; out = base; }
      }
    }
    const { wake: _w, until: _u, ...state } = out;
    this.onstage = state.mode !== 'IDLE';
    this.schedule(wake, now);
    const key = keyOf(state);
    if (key !== this.key) {
      this.key = key;
      if (state.mode === 'WORKING' && state.level !== this.current.level) (state as DonState).levelSince = now;
      else (state as DonState).levelSince = this.current.levelSince;
      this.current = { ...(state as DonState), at: now };
      this.emit('state', this.current);
    }
  }

  private schedule(wake: number | undefined, now: number) {
    if (this.timer) { this.timers.clearTimeout(this.timer); this.timer = null; }
    if (wake === undefined || !Number.isFinite(wake)) return;
    this.timer = this.timers.setTimeout(() => { this.timer = null; this.update(); }, Math.max(10, wake - now + 5));
    (this.timer as any)?.unref?.();
  }
  dispose() { if (this.timer) this.timers.clearTimeout(this.timer); }
}
