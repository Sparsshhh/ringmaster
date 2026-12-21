// The Ringmaster's window: a transparent overlay covering the screen's work
// area, so he can walk from his home edge over to Claude's build status.
// Non-activating (never takes keyboard focus), always on top, click-through
// everywhere except his own painted shapes, and hidden while Claude is idle.

import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BrowserWindow, ipcMain, screen, type Display } from 'electron';
import type { DonState, Settings } from '../shared/types';
import type { SettingsStore } from './settingsStore';
import type { DiagnosticsLog } from './diagnostics';
import { listWindows, pickByOwner, targetInWindow, relativeToWindow, DEFAULT_REL } from './frontWindow';

/** Where the UI pages load from: the Vite dev server, or the private don:// protocol. */
export function rendererUrl(page: 'character' | 'settings'): string {
  const dev = process.env.DON_DEV_URL;
  return dev ? `${dev}/${page}/index.html` : `don://app/${page}/index.html`;
}

export class WindowManager {
  win: BrowserWindow | null = null;
  private ready = false;
  private visible = false;
  private lastState: DonState = { mode: 'IDLE', sessions: 0, at: 0 };
  private placing = false;
  private watchOwner: string | null = null;   // the app the latest prompt was sent from
  private autoBoss: string | null = null;
  onOpenSettings: (bounds: Electron.Rectangle) => void = () => {};

  constructor(private settings: SettingsStore, private diag: DiagnosticsLog) { this.wireIpc(); }

  private display(): Display {
    const pos = this.settings.get('position');
    return (pos && screen.getAllDisplays().find((d) => d.id === pos.displayId)) || screen.getPrimaryDisplay();
  }

  bounds(): Electron.Rectangle {
    const wa = this.display().workArea;
    return { x: wa.x, y: wa.y, width: wa.width, height: wa.height };
  }

  /** Move him to another display (menu-bar choice). */
  moveToDisplay(id: number) {
    this.settings.set({ position: { displayId: id, bottom: this.settings.get('position')?.bottom ?? 0 } });
    this.reposition();
  }

  create() {
    this.ready = false;
    const win = new BrowserWindow({
      ...this.bounds(),
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      focusable: false,                 // never becomes the key window
      acceptFirstMouse: true,           // clicks/drags work without activating the app
      alwaysOnTop: true,
      roundedCorners: false,
      type: process.platform === 'darwin' ? 'panel' : 'toolbar', // NSPanel: non-activating
      title: 'The Ringmaster',
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false,
        backgroundThrottling: true,
      },
    });
    win.setAlwaysOnTop(true, 'floating');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    win.setIgnoreMouseEvents(true, { forward: true });
    win.on('focus', () => { this.diag.data.focusEvents++; this.diag.line('WARNING: character window received focus'); });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.webContents.on('render-process-gone', (_e, d) => {
      this.diag.line(`renderer gone (${d.reason}); recreating`);
      this.destroy();
      setTimeout(() => this.create(), 500);
    });
    win.on('closed', () => { if (this.win === win) this.win = null; });
    win.loadURL(rendererUrl('character'));
    this.win = win;
  }

  private wireIpc() {
    const ours = (e: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent) => !!this.win && e.sender === this.win.webContents;
    ipcMain.on('don:ready', (e) => { if (!ours(e)) return; this.ready = true; this.pushSettings(); this.showState(this.lastState); });
    ipcMain.on('don:hidden', (e) => {
      if (!ours(e) || !this.win) return;
      if (this.lastState.mode === 'IDLE' && this.visible && !this.placing) {
        this.win.setIgnoreMouseEvents(true, { forward: true });
        this.win.hide();
        this.visible = false;
      }
    });
    ipcMain.on('don:interactive', (e, v: boolean) => {
      if (!ours(e) || !this.win || this.placing) return;
      this.win.setIgnoreMouseEvents(!v, { forward: true });
      this.diag.data.interactiveToggles++;
    });
    // Dragging happens inside the overlay; on drop the renderer reports his new home.
    ipcMain.on('don:home', (e, h: { edge: 'left' | 'right'; bottom: number }) => {
      if (!ours(e) || !h || (h.edge !== 'left' && h.edge !== 'right')) return;
      const bottom = Math.max(0, Math.min(2000, Math.round(Number(h.bottom) || 0)));
      this.settings.set({ edge: h.edge, position: { displayId: this.display().id, bottom } });
      this.diag.line(`home set to ${h.edge} edge, ${bottom}px above bottom`);
    });
    ipcMain.on('don:target-done', async (e, t: { x: number; y: number } | null) => {
      if (!ours(e) || !this.win) return;
      this.placing = false;
      this.win.setIgnoreMouseEvents(true, { forward: true });
      if (t && Number.isFinite(t.x) && Number.isFinite(t.y)) {
        // Remember the spot relative to the window it was dropped on, so it still lands on the
        // status line after you move or resize that window.
        let targetRel = null;
        try {
          const wa = this.display().workArea;
          const front = (await listWindows())[0];
          if (front) targetRel = relativeToWindow(front.rect, { x: wa.x + t.x * wa.width, y: wa.y + t.y * wa.height });
        } catch { /* fall back to the fixed spot */ }
        this.settings.set({ target: { x: t.x, y: t.y }, targetRel });
        this.diag.line(`whip target set to ${(t.x * 100).toFixed(0)}%, ${(t.y * 100).toFixed(0)}%${targetRel ? ' (tracks the window)' : ' (fixed on screen)'}`);
      }
      if (this.lastState.mode === 'IDLE' && this.win) { this.win.hide(); this.visible = false; }
    });
    // Before each whipping trip the renderer asks where the build status is right now.
    ipcMain.handle('don:resolve-target', async (e) => (ours(e) ? this.resolveTarget() : null));
    ipcMain.on('don:open-settings', (e) => { if (ours(e) && this.win) this.onOpenSettings(this.win.getBounds()); });
  }

  /** Called when a prompt is sent: remember which app (window) you're working in. */
  async noteSubmit() {
    if (!this.settings.get('followWindow')) return;
    try {
      const front = (await listWindows())[0];
      if (front) { this.watchOwner = front.owner; this.diag.line(`following the window of "${front.owner}"`); }
    } catch { /* keep the previous one */ }
  }

  /** The whip target as fractions of the overlay, from that app's window; null = use the fixed spot. */
  async resolveTarget(): Promise<{ x: number; y: number } | null> {
    if (!this.settings.get('followWindow')) return null;
    try {
      const list = await listWindows();
      const win = this.watchOwner ? pickByOwner(list, this.watchOwner) : list[0] ?? null;
      if (!win) return null;
      return targetInWindow(win.rect, this.settings.get('targetRel') ?? DEFAULT_REL, this.display().workArea);
    } catch { return null; }
  }

  /** Show the draggable bullseye so the user can mark Claude's build status. */
  placeTarget() {
    if (!this.win || !this.ready) return;
    this.placing = true;
    this.win.setBounds(this.bounds());
    this.win.setIgnoreMouseEvents(false);
    if (!this.visible) { this.win.showInactive(); this.visible = true; }
    this.win.webContents.send('don:place-target', this.settings.get('target'));
  }

  resetPosition() { this.settings.set({ position: null, edge: 'left', target: null }); this.reposition(); }

  reposition() { if (this.win) this.win.setBounds(this.bounds()); }

  /** Who he yells about: settings.bossName, else the macOS account's first name, else BOSS. */
  bossName(): string {
    const custom = this.settings.get('bossName').trim();
    if (custom) return custom.toUpperCase();
    if (this.autoBoss === null) {
      let name = '';
      if (process.platform === 'darwin') {
        try { name = execFileSync('id', ['-F'], { encoding: 'utf8', timeout: 1000 }).trim().split(/\s+/)[0]; } catch { /* */ }
      }
      if (!name) { try { name = os.userInfo().username; } catch { /* */ } }
      if (!name || /^(user|users|admin|administrator|root|guest|mac|owner|me|test|dev)$/i.test(name)) name = 'BOSS';
      this.autoBoss = name.toUpperCase().slice(0, 20);
    }
    return this.autoBoss;
  }

  pushSettings() {
    if (!this.win || !this.ready) return;
    const s: Settings & { resolvedBoss: string } = { ...this.settings.all(), resolvedBoss: this.bossName() };
    this.win.webContents.send('don:settings', s);
  }

  showState(state: DonState) {
    this.lastState = state;
    if (!this.win || !this.ready) return;
    if (state.mode !== 'IDLE' && !this.visible) {
      this.win.setBounds(this.bounds());
      this.win.showInactive();          // show without activating the app
      this.visible = true;
      this.diag.data.shows++;
    }
    this.win.webContents.send('don:state', state);
  }

  cue(c: unknown) { if (this.win && this.ready && this.visible) this.win.webContents.send('don:cue', c); }

  destroy() {
    const w = this.win;
    this.win = null; this.visible = false; this.ready = false;
    if (w && !w.isDestroyed()) w.destroy();
  }
}
