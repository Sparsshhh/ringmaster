import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { DEFAULT_SETTINGS, sanitizeThresholds } from '../shared/config';
import type { Settings } from '../shared/types';

/** Preferences as JSON in ~/Library/Application Support/The Ringmaster/settings.json. */
export class SettingsStore extends EventEmitter {
  private data: Settings;
  private saveTimer: NodeJS.Timeout | null = null;
  constructor(private file: string) {
    super();
    let loaded: Partial<Settings> = {};
    try { loaded = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* first run */ }
    // v2: the Ringmaster lives on the left edge and patrols to the whip target
    if ((loaded.settingsVersion ?? 1) < 2) { loaded = { ...loaded, edge: 'left', patrol: true, settingsVersion: 2 }; }
    // v3: the idle reminder is opt-in (it made him pop in when nothing was running)
    if ((loaded.settingsVersion ?? 1) < 3) { loaded = { ...loaded, nagWhenIdle: false, settingsVersion: 3 }; }
    this.data = SettingsStore.clean({ ...DEFAULT_SETTINGS, ...loaded });
  }

  static clean(s: Settings): Settings {
    const pick = <T>(v: T, ok: readonly T[], d: T) => (ok.includes(v) ? v : d);
    return {
      ...s,
      size: pick(s.size, [2, 3, 4] as const, 3),
      intensity: pick(s.intensity, [1, 2, 3] as const, 2),
      dialogueFrequency: pick(s.dialogueFrequency, [1, 2, 3] as const, 2),
      edge: pick(s.edge, ['right', 'left'] as const, 'left'),
      patrol: s.patrol !== false,
      target: s.target && Number.isFinite(s.target.x) && Number.isFinite(s.target.y)
        ? { x: Math.min(1, Math.max(0, s.target.x)), y: Math.min(1, Math.max(0, s.target.y)) } : null,
      followWindow: s.followWindow !== false,
      targetRel: s.targetRel && Number.isFinite(s.targetRel.x) && Number.isFinite(s.targetRel.y)
        ? { x: Math.min(1, Math.max(0, s.targetRel.x)), y: Math.min(1, Math.max(0, s.targetRel.y)) } : null,
      thresholds: sanitizeThresholds(s.thresholds),
      enterDelayMs: Math.min(10_000, Math.max(0, Number(s.enterDelayMs) || 0)),
      bossName: String(s.bossName || '').slice(0, 24),
      snoozeUntil: Number(s.snoozeUntil) || 0,
    };
  }

  all(): Settings { return { ...this.data, thresholds: { ...this.data.thresholds } }; }
  get<K extends keyof Settings>(k: K): Settings[K] { return this.data[k]; }

  set(patch: Partial<Settings>) {
    this.data = SettingsStore.clean({ ...this.data, ...patch, thresholds: { ...this.data.thresholds, ...(patch.thresholds || {}) } });
    this.emit('change', this.all(), patch);
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush(), 300);
  }

  flush() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.data, null, 2));
      fs.renameSync(this.file + '.tmp', this.file);
    } catch { /* non-fatal */ }
  }

  isActive(now = Date.now()) { return this.data.enabled && !(this.data.snoozeUntil > now); }
  get path() { return this.file; }
}
