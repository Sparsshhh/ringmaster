import { describe, it, expect } from 'vitest';
import { parseWindows, pickByOwner, targetInWindow, relativeToWindow, DEFAULT_REL } from '../src/main/frontWindow';
import { SettingsStore } from '../src/main/settingsStore';
import { DEFAULT_SETTINGS } from '../src/shared/config';

const w = (o: string, X: number, Y: number, Width: number, Height: number) => ({ o, b: { X, Y, Width, Height } });
const list = parseWindows(JSON.stringify([
  w('The Ringmaster', 0, 0, 1440, 900), w('Electron', 0, 0, 800, 600),
  w('Google Chrome', 100, 80, 1200, 800), w('Claude', 300, 120, 1000, 700), w('Terminal', 50, 50, 600, 400),
]));
const wa = { x: 0, y: 38, width: 1440, height: 862 };

describe('following the window you prompted from', () => {
  it('ignores our own windows and finds the app you were typing in', () => {
    expect(list.map((x) => x.owner)).toEqual(['Google Chrome', 'Claude', 'Terminal']);
    expect(pickByOwner(list, 'Claude')?.rect).toEqual({ x: 300, y: 120, width: 1000, height: 700 });
    expect(pickByOwner(list, 'Slack')).toBeNull();
  });
  it('aims at the same spot inside the window, wherever it is', () => {
    const rel = { x: 0.3, y: 0.84 };
    const a = targetInWindow({ x: 300, y: 120, width: 1000, height: 700 }, rel, wa)!;
    expect(a.x).toBeCloseTo((300 + 300) / 1440);
    expect(a.y).toBeCloseTo((120 + 588 - 38) / 862);
    const moved = targetInWindow({ x: 100, y: 200, width: 1000, height: 700 }, rel, wa)!;   // user dragged the window
    expect(moved.x).toBeLessThan(a.x);
  });
  it('remembers a dropped target relative to the window, and round-trips', () => {
    const win = { x: 300, y: 120, width: 1000, height: 700 };
    const rel = relativeToWindow(win, { x: 600, y: 708 })!;
    expect(rel.x).toBeCloseTo(0.3); expect(rel.y).toBeCloseTo(0.84);
    expect(relativeToWindow(win, { x: 50, y: 50 })).toBeNull();             // dropped outside the window
    const back = targetInWindow(win, rel, wa)!;
    expect(back.x * wa.width).toBeCloseTo(600); expect(back.y * wa.height + wa.y).toBeCloseTo(708);
  });
  it('gives up (fixed spot) when the window is on another display', () => {
    expect(targetInWindow({ x: 2000, y: 100, width: 800, height: 500 }, DEFAULT_REL, wa)).toBeNull();
  });
  it('keeps the target on screen even if the window hangs off the edge', () => {
    const t = targetInWindow({ x: 900, y: 500, width: 1000, height: 700 }, { x: 0.9, y: 0.95 }, wa)!;   // spot would be at x=1800
    expect(t.x).toBe(0.97); expect(t.y).toBeLessThanOrEqual(0.97);
  });
  it('settings sanitise the saved window-relative spot', () => {
    const c = SettingsStore.clean({ ...DEFAULT_SETTINGS, targetRel: { x: 3, y: -1 } });
    expect(c.targetRel).toEqual({ x: 1, y: 0 });
    expect(SettingsStore.clean({ ...DEFAULT_SETTINGS, targetRel: { x: NaN, y: 0 } as any }).targetRel).toBeNull();
    expect(DEFAULT_SETTINGS.followWindow).toBe(true);
  });
});
