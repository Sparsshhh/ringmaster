import { describe, it, expect } from 'vitest';
import { parseFront } from '../src/main/frontWindow';
import { bubbleLeft } from '../src/renderer/character/SpeechBubble';
import { SettingsStore } from '../src/main/settingsStore';
import { DEFAULT_SETTINGS } from '../src/shared/config';

const win = (o: string, X: number, Y: number, Width: number, Height: number) => ({ o, b: { X, Y, Width, Height } });

describe('frontWindow.parseFront', () => {
  it('takes the topmost real window that is not ours', () => {
    const out = JSON.stringify([win('The Don', 0, 0, 1920, 1080), win('Menubar', 0, 0, 1920, 30), win('Terminal', 2000, 100, 800, 500), win('Finder', 0, 0, 900, 600)]);
    expect(parseFront(out)).toEqual({ x: 2000, y: 100, width: 800, height: 500 });
  });
  it('skips tiny windows and survives garbage', () => {
    expect(parseFront(JSON.stringify([win('Dock', 0, 0, 100, 50)]))).toBeNull();
    expect(parseFront('not json')).toBeNull();
    expect(parseFront('[]')).toBeNull();
  });
});

describe('bubbleLeft', () => {
  it('puts the tail over his head and keeps the box on screen', () => {
    expect(bubbleLeft(500, 200, 'right', 1000)).toBeCloseTo(500 - 200 * 0.72);
    expect(bubbleLeft(500, 200, 'left', 1000)).toBeCloseTo(500 - 200 * 0.28);
    expect(bubbleLeft(10, 200, 'right', 1000)).toBe(6);
    expect(bubbleLeft(990, 200, 'left', 1000)).toBe(794);
  });
});

describe('settings defaults for the Ringmaster', () => {
  it('defaults to the left edge and clamps a bad whip spot', () => {
    expect(DEFAULT_SETTINGS.edge).toBe('left');
    const c = SettingsStore.clean({ ...DEFAULT_SETTINGS, edge: 'middle' as any, target: { x: 7, y: -2 } });
    expect(c.edge).toBe('left');
    expect(c.target).toEqual({ x: 1, y: 0 });
  });
});
