// Where is the window the user is working in? Asks macOS for the on-screen window list
// (front to back). Needs no permissions: bounds and owner names are not protected, only titles are.
import { execFile } from 'node:child_process';

export interface Rect { x: number; y: number; width: number; height: number }
export interface WinInfo { owner: string; rect: Rect }
export interface Pt { x: number; y: number }

// kCGWindowListOptionOnScreenOnly | kCGWindowListOptionExcludeDesktopElements = 17; layer 0 = normal app windows
const SCRIPT = `ObjC.import('CoreGraphics');
const l = ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo(17, 0)));
JSON.stringify(l.filter((w) => w.kCGWindowLayer === 0).map((w) => ({ o: w.kCGWindowOwnerName, b: w.kCGWindowBounds })));`;

/** Windows that belong to us (the overlay, settings, or Electron when run from source). */
export const OURS = ['The Don', 'The Ringmaster', 'Electron'];
/** Where the build status usually sits inside a Claude window, as a fraction of the window. */
export const DEFAULT_REL: Pt = { x: 0.3, y: 0.84 };

type Raw = { o?: string; b?: { X: number; Y: number; Width: number; Height: number } };

/** Real app windows (front to back) from the script's JSON output; ours and tiny ones are skipped. */
export function parseWindows(out: string, ignore: string | string[] = OURS): WinInfo[] {
  try {
    const skip = Array.isArray(ignore) ? ignore : [ignore];
    const list = JSON.parse(out) as Raw[];
    if (!Array.isArray(list)) return [];
    return list
      .filter((x) => x && x.b && typeof x.o === 'string' && !skip.includes(x.o) && x.b.Width > 150 && x.b.Height > 100)
      .map((x) => ({ owner: x.o as string, rect: { x: x.b!.X, y: x.b!.Y, width: x.b!.Width, height: x.b!.Height } }));
  } catch { return []; }
}

/** Topmost real window that isn't ours, from the script's JSON output. */
export function parseFront(out: string, ignoreOwner: string | string[] = OURS): Rect | null {
  return parseWindows(out, ignoreOwner)[0]?.rect ?? null;
}

/** The topmost window of one app (the app the user sent their prompt from). */
export function pickByOwner(list: WinInfo[], owner: string): WinInfo | null {
  return list.find((w) => w.owner === owner) ?? null;
}

const clamp = (v: number, lo = 0.03, hi = 0.97) => Math.min(hi, Math.max(lo, v));

/**
 * A spot inside a window (fractions of that window) -> a spot on the overlay (fractions of the
 * overlay, which covers `wa`, the display's work area). Null if the window isn't on that display.
 */
export function targetInWindow(win: Rect, rel: Pt, wa: Rect): Pt | null {
  const cx = win.x + win.width / 2, cy = win.y + win.height / 2;
  if (cx < wa.x || cx > wa.x + wa.width || cy < wa.y || cy > wa.y + wa.height) return null;
  const px = win.x + rel.x * win.width, py = win.y + rel.y * win.height;
  return { x: clamp((px - wa.x) / wa.width), y: clamp((py - wa.y) / wa.height) };
}

/** A screen point -> a spot inside the window (fractions), or null if it isn't inside it. */
export function relativeToWindow(win: Rect, pt: Pt): Pt | null {
  const x = (pt.x - win.x) / win.width, y = (pt.y - win.y) / win.height;
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
}

/** On-screen app windows, front to back. Never rejects: [] on any failure (not macOS, timeout, bad output). */
export function listWindows(): Promise<WinInfo[]> {
  if (process.platform !== 'darwin') return Promise.resolve([]);
  return new Promise((res) => {
    execFile('osascript', ['-l', 'JavaScript', '-e', SCRIPT], { timeout: 1500 }, (err, out) => res(err ? [] : parseWindows(String(out))));
  });
}

/** Never rejects; null on any failure. */
export async function frontWindowRect(): Promise<Rect | null> {
  return (await listWindows())[0]?.rect ?? null;
}
