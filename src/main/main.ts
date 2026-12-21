// THE DON — main process. hook events -> registry -> director -> overlay window.

import path from 'node:path';
import { app, dialog, powerMonitor, screen, shell } from 'electron';
import { ActivityServer } from './activityServer';
import { SessionRegistry } from './sessionRegistry';
import { MoodDirector } from './moodDirector';
import { SettingsStore } from './settingsStore';
import { WindowManager } from './windowManager';
import { SettingsWindow } from './settingsWindow';
import { DonTray, hookStatus } from './tray';
import { DiagnosticsLog } from './diagnostics';
import { SOCKET_PATH } from './paths';
import { registerScheme, handleScheme } from './appProtocol';

const log = (...a: unknown[]) => console.log('[the-don]', ...a);

registerScheme();
if (!app.requestSingleInstanceLock()) app.quit();
else start();

function start() {
  process.on('uncaughtException', (e) => log('uncaught:', e?.stack || e));
  process.on('unhandledRejection', (e) => log('unhandled rejection:', e));
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) process.on(sig, () => app.quit());

  app.whenReady().then(async () => {
    handleScheme();
    const settings = new SettingsStore(path.join(app.getPath('userData'), 'settings.json'));
    const diag = new DiagnosticsLog(process.platform === 'darwin' ? path.join(app.getPath('logs'), 'diagnostics.log') : null, SOCKET_PATH);
    const applyDock = () => {
      if (process.platform !== 'darwin') return;
      if (settings.get('showInDock')) app.dock?.show(); else app.dock?.hide();
    };
    applyDock();

    const registry = new SessionRegistry({ log: (...a) => diag.line(a.join(' ')) });
    const director = new MoodDirector(registry, () => ({
      active: settings.isActive(),
      enterDelayMs: settings.get('enterDelayMs'),
      thresholds: settings.get('thresholds'),
      nagWhenIdle: settings.get('nagWhenIdle'),
    }));
    const windows = new WindowManager(settings, diag);
    const settingsWin = new SettingsWindow(settings, diag);
    windows.create();
    windows.onOpenSettings = (b) => settingsWin.open(b);
    settingsWin.onPreview = (mode, level) => director.preview(mode, level);
    settingsWin.onResetPosition = () => windows.resetPosition();
    settingsWin.onPlaceTarget = () => windows.placeTarget();
    settingsWin.onOpenFile = () => { settings.flush(); shell.openPath(settings.path); };

    const tray = new DonTray(settings, director, {
      openSettings: () => settingsWin.open(windows.win?.getBounds()),
      placeTarget: () => windows.placeTarget(),
      moveToDisplay: (id) => windows.moveToDisplay(id),
      quit: () => app.quit(),
    });

    const refreshHooks = () => { const h = hookStatus(); diag.data.hooksInstalled = h.don; diag.data.claudeWhipHooksFound = h.whip; };
    refreshHooks();

    const why = () => registry.snapshot().filter((x) => x.status !== 'idle')
      .map((x) => `${x.id.slice(0, 6)}:${x.project || '?'}:${x.status}${x.tool ? `:${x.tool}` : ''}`).join(' ');
    director.on('state', (s) => {
      diag.line(`STATE ${s.mode}${s.level ? '/' + s.level : ''}${s.waitingReason ? ' (' + s.waitingReason + ')' : ''}${s.preview ? ' [preview]' : ''} sessions=[${why()}]`);
      windows.showState(s);
      tray.refreshStatus();
      diag.data.activeSessions = registry.activeCount();
      settingsWin.push();
    });
    director.on('cue', (c) => windows.cue(c));

    let snoozeTimer: NodeJS.Timeout | null = null;
    const armSnooze = () => {
      if (snoozeTimer) clearTimeout(snoozeTimer);
      const until = settings.get('snoozeUntil');
      if (until > Date.now()) snoozeTimer = setTimeout(() => settings.set({ snoozeUntil: 0 }), until - Date.now() + 50);
    };
    armSnooze();

    settings.on('change', (_all, patch) => {
      if ('position' in patch) windows.reposition();
      if ('snoozeUntil' in patch) armSnooze();
      if ('showInDock' in patch) applyDock();
      if ('launchAtLogin' in patch && app.isPackaged) app.setLoginItemSettings({ openAtLogin: settings.get('launchAtLogin') });
      windows.pushSettings();
      director.update();
      tray.refresh();
    });

    const server = new ActivityServer({
      socketPath: SOCKET_PATH,
      log: (...a) => diag.line(a.join(' ')),
      onReject: (why) => { diag.data.eventsRejected++; diag.line(`rejected event (${why})`); },
      onEvent: (e) => {
        if (e.hook_event_name !== 'PreToolUse' && e.hook_event_name !== 'PostToolUse') {
          diag.line(`EVENT ${e.hook_event_name} ${e.session_id.slice(0, 6)} project=${e.project ?? '?'}${e.notification_type ? ' ' + e.notification_type : ''}${e.source ? ' ' + e.source : ''}`);
        }
        if (e.hook_event_name === 'UserPromptSubmit') void windows.noteSubmit();
        diag.data.eventsReceived++;
        diag.data.lastEventAt = Date.now();
        registry.handle(e);
      },
    });
    try { await server.start(); }
    catch (e) { dialog.showErrorBox('The Ringmaster', (e as Error).message); app.quit(); return; }

    powerMonitor.on('resume', () => { registry.sweep(); director.update(); });
    const reposition = () => windows.reposition();
    screen.on('display-added', reposition);
    screen.on('display-removed', reposition);
    screen.on('display-metrics-changed', reposition);

    if (app.isPackaged && app.getLoginItemSettings().openAtLogin !== settings.get('launchAtLogin')) {
      app.setLoginItemSettings({ openAtLogin: settings.get('launchAtLogin') });
    }
    diag.line(`started (hooks installed: ${diag.data.hooksInstalled})`);
    log('ready');

    app.on('before-quit', () => {
      server.stop(); registry.dispose(); director.dispose(); settings.flush(); diag.flush(); tray.destroy();
    });
  });

  app.on('window-all-closed', () => { /* menu-bar app: keep running */ });
}
