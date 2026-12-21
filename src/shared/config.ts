import type { Level, Settings, Thresholds } from './types';

export const DEFAULT_THRESHOLDS: Thresholds = { impatient: 8, angry: 20, furious: 40, tantrum: 60 };

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  snoozeUntil: 0,
  muted: false,
  sound: false,                // no sounds unless you turn them on
  size: 3,
  intensity: 2,
  dialogueFrequency: 2,
  thresholds: { ...DEFAULT_THRESHOLDS },
  enterDelayMs: 1500,
  edge: 'left',
  position: null,
  patrol: true,
  target: null,
  followWindow: true,
  targetRel: null,
  settingsVersion: 3,
  launchAtLogin: false,
  showInDock: false,
  bossName: '',
  nagWhenIdle: false,         // off: he only appears while Claude is actually working or needs you
  peek: false,
};

/** On-screen height of the Ringmaster (boots to hat top) for each size setting. */
export const CHAR_HEIGHT: Record<2 | 3 | 4, number> = { 2: 128, 3: 160, 4: 196 };
export const charHeight = (size: number) => CHAR_HEIGHT[size as 2 | 3 | 4] ?? 160;

/** Where he aims when no whip target has been set: lower middle of the screen,
 *  roughly where the Claude app shows its progress when it fills the screen. */
export const DEFAULT_TARGET = { x: 0.38, y: 0.8 };

/** Make thresholds sane: positive, strictly increasing. */
export function sanitizeThresholds(t: Partial<Thresholds> | undefined): Thresholds {
  const n = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, 3600) : d);
  const out = {
    impatient: n(t?.impatient, DEFAULT_THRESHOLDS.impatient),
    angry: n(t?.angry, DEFAULT_THRESHOLDS.angry),
    furious: n(t?.furious, DEFAULT_THRESHOLDS.furious),
    tantrum: n(t?.tantrum, DEFAULT_THRESHOLDS.tantrum),
  };
  out.angry = Math.max(out.angry, out.impatient + 1);
  out.furious = Math.max(out.furious, out.angry + 1);
  out.tantrum = Math.max(out.tantrum, out.furious + 1);
  return out;
}

/** Anger level for a given active duration (ms). */
export function levelFor(elapsedMs: number, t: Thresholds): Level {
  const s = elapsedMs / 1000;
  if (s >= t.tantrum) return 'tantrum';
  if (s >= t.furious) return 'furious';
  if (s >= t.angry) return 'angry';
  if (s >= t.impatient) return 'impatient';
  return 'calm';
}

/** When (ms after busySince) the next level starts, or undefined at the top. */
export function nextLevelAt(elapsedMs: number, t: Thresholds): number | undefined {
  const s = elapsedMs / 1000;
  for (const v of [t.impatient, t.angry, t.furious, t.tantrum]) if (s < v) return v * 1000;
  return undefined;
}
