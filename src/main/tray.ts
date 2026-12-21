// Menu-bar fallback controls (the main settings live in the right-click panel).
import fs from 'node:fs';
import path from 'node:path';
import { Menu, Tray, nativeImage, screen } from 'electron';
import { CLAUDE_SETTINGS, HOOK_MARKER, WHIP_MARKER } from './paths';
import type { SettingsStore } from './settingsStore';
import type { MoodDirector } from './moodDirector';

export function hookStatus(file = CLAUDE_SETTINGS) {
  let don = false, whip = false;
  try {
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const groups of Object.values(s.hooks || {})) {
      if (!Array.isArray(groups)) continue;
      for (const g of groups as any[]) for (const h of g?.hooks || []) {
        const c = String(h?.command || '');
        if (c.includes(HOOK_MARKER)) don = true;
        if (c.includes(WHIP_MARKER)) whip = true;
      }
    }
  } catch { /* no settings file */ }
  return { don, whip };
}

const LABEL: Record<string, string> = {
  IDLE: 'Off duty — Claude is idle', WORKING: 'Supervising Claude', WAITING: 'Claude needs you',
  COMPLETED: 'Take a bow — task done', ERROR: 'We have a problem', INTERRUPTED: 'Interrupted',
};

export class DonTray {
  private tray: Tray;
  private last = '';
  constructor(private settings: SettingsStore, private director: MoodDirector, private actions: { openSettings: () => void; placeTarget: () => void; moveToDisplay: (id: number) => void; quit: () => void }) {
    const icon = nativeImage.createFromPath(path.join(__dirname, '..', '..', '..', 'assets', 'trayTemplate.png'));
    icon.setTemplateImage(true);
    this.tray = new Tray(icon);
    this.tray.setToolTip('The Ringmaster');
    this.refresh();
  }
  status() {
    const s = this.settings.all();
    if (!s.enabled) return 'Stopped';
    if (s.snoozeUntil > Date.now()) return `On a break until ${new Date(s.snoozeUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    const c = this.director.current;
    return LABEL[c.mode] + (c.sessions > 1 ? ` (${c.sessions} sessions)` : '');
  }
  refresh() {
    const s = this.settings.all();
    const hooks = hookStatus();
    const label = this.status();
    this.tray.setContextMenu(Menu.buildFromTemplate([
      { label, enabled: false },
      { label: hooks.don ? 'Claude Code hooks: installed' : 'Hooks not installed — npm run hooks:install', enabled: false },
      { type: 'separator' },
      { label: 'Settings…', click: () => this.actions.openSettings() },
      { label: 'Set whip target…', click: () => this.actions.placeTarget() },
      ...(screen.getAllDisplays().length > 1 ? [{
        label: 'Show on display',
        submenu: screen.getAllDisplays().map((d, i) => ({
          label: `Display ${i + 1} (${d.size.width}×${d.size.height})`, type: 'radio' as const,
          checked: (s.position?.displayId ?? screen.getPrimaryDisplay().id) === d.id, click: () => this.actions.moveToDisplay(d.id),
        })),
      }] : []),
      { label: 'Companion enabled', type: 'checkbox', checked: s.enabled, click: (i) => this.settings.set({ enabled: i.checked, snoozeUntil: 0 }) },
      { label: 'Mute dialogues', type: 'checkbox', checked: s.muted, click: (i) => this.settings.set({ muted: i.checked }) },
      s.snoozeUntil > Date.now()
        ? { label: 'Back to work now', click: () => this.settings.set({ snoozeUntil: 0 }) }
        : { label: 'Take a break for 1 hour', click: () => this.settings.set({ snoozeUntil: Date.now() + 3_600_000 }) },
      { type: 'separator' },
      { label: 'Quit The Ringmaster', click: () => this.actions.quit() },
    ]));
    this.last = label;
  }
  refreshStatus() { if (this.status() !== this.last) this.refresh(); }
  destroy() { this.tray.destroy(); }
}
