// The retro settings panel (opened by right-clicking The Don, or from the menu bar).
// Unlike the character overlay, this small window can take focus while open,
// because it has inputs; it closes when you click elsewhere.

import path from 'node:path';
import { app, BrowserWindow, ipcMain, screen } from 'electron';
import { rendererUrl } from './windowManager';
import type { SettingsStore } from './settingsStore';
import type { Level, Mode, Settings, SettingsSnapshot } from '../shared/types';
import type { DiagnosticsLog } from './diagnostics';

const SIZE = { width: 380, height: 620 };

export class SettingsWindow {
  private win: BrowserWindow | null = null;
  onPreview: (mode: Mode, level?: Level) => void = () => {};
  onResetPosition: () => void = () => {};
  onPlaceTarget: () => void = () => {};
  onOpenFile: () => void = () => {};

  constructor(private settings: SettingsStore, private diag: DiagnosticsLog) {
    const ours = (e: Electron.IpcMainInvokeEvent | Electron.IpcMainEvent) => !!this.win && e.sender === this.win.webContents;
    ipcMain.handle('settings:get', (e) => (ours(e) ? this.snapshot() : null));
    ipcMain.handle('settings:set', (e, patch: Partial<Settings>) => {
      if (!ours(e) || !patch || typeof patch !== 'object') return null;
      this.settings.set(patch);
      return this.snapshot();
    });
    ipcMain.on('settings:preview', (e, mode: Mode, level?: Level) => { if (ours(e)) this.onPreview(mode, level); });
    ipcMain.on('settings:reset-position', (e) => { if (ours(e)) this.onResetPosition(); });
    ipcMain.on('settings:place-target', (e) => { if (ours(e)) { this.close(); this.onPlaceTarget(); } });
    ipcMain.on('settings:open-file', (e) => { if (ours(e)) this.onOpenFile(); });
    ipcMain.on('settings:close', (e) => { if (ours(e)) this.close(); });
    settings.on('change', () => this.push());
  }

  snapshot(): SettingsSnapshot {
    return { settings: this.settings.all(), diagnostics: { ...this.diag.data, log: this.diag.data.log.slice(-8) }, version: app.getVersion(), isPackaged: app.isPackaged };
  }
  push() { if (this.win && !this.win.isDestroyed()) this.win.webContents.send('settings:update', this.snapshot()); }

  open(near?: Electron.Rectangle) {
    if (this.win && !this.win.isDestroyed()) { this.win.show(); this.win.focus(); return; }
    const wa = (near ? screen.getDisplayMatching(near) : screen.getPrimaryDisplay()).workArea;
    let x = wa.x + wa.width - SIZE.width - 20, y = wa.y + wa.height - SIZE.height - 20;
    if (near) {
      x = near.x + near.width / 2 > wa.x + wa.width / 2 ? near.x - SIZE.width + 40 : near.x + near.width - 40;
      y = near.y + near.height - SIZE.height;
    }
    x = Math.min(Math.max(x, wa.x), wa.x + wa.width - SIZE.width);
    y = Math.min(Math.max(y, wa.y), wa.y + wa.height - SIZE.height);
    const win = new BrowserWindow({
      x: Math.round(x), y: Math.round(y), ...SIZE, show: false, frame: false, resizable: false, maximizable: false,
      minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, backgroundColor: '#fffaf0',
      title: 'The Ringmaster — Settings',
      webPreferences: { preload: path.join(__dirname, 'settingsPreload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.on('blur', () => setTimeout(() => { if (this.win === win && !win.isDestroyed() && !win.isFocused()) this.close(); }, 150));
    win.on('closed', () => { if (this.win === win) this.win = null; });
    win.once('ready-to-show', () => { win.show(); win.focus(); });
    win.loadURL(rendererUrl('settings'));
    this.win = win;
  }

  close() { if (this.win && !this.win.isDestroyed()) this.win.close(); this.win = null; }
}
