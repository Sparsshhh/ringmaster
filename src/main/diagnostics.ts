import fs from 'node:fs';
import path from 'node:path';
import type { Diagnostics } from '../shared/types';

/**
 * Local-only diagnostics so you can verify on the real Mac that the overlay
 * never takes focus, that events arrive, etc. Shown in the settings panel and
 * appended to ~/Library/Logs/The Don/diagnostics.log. Nothing leaves the Mac.
 */
export class DiagnosticsLog {
  data: Diagnostics;
  private pending: string[] = [];
  private flushTimer: NodeJS.Timeout | null = null;
  constructor(private file: string | null, socketPath: string) {
    this.data = {
      startedAt: Date.now(), eventsReceived: 0, eventsRejected: 0, lastEventAt: 0, activeSessions: 0,
      focusEvents: 0, shows: 0, interactiveToggles: 0, hooksInstalled: false, claudeWhipHooksFound: false,
      socketPath, log: [],
    };
  }
  line(msg: string) {
    const l = `${new Date().toISOString()} ${msg}`;
    this.data.log.push(l);
    if (this.data.log.length > 120) this.data.log.shift();
    if (!this.file) return;
    this.pending.push(l);
    if (!this.flushTimer) this.flushTimer = setTimeout(() => this.flush(), 2000);
  }
  flush() {
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = null;
    if (!this.file || !this.pending.length) return;
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      // keep the file small
      try { if (fs.statSync(this.file).size > 512 * 1024) fs.renameSync(this.file, this.file + '.old'); } catch { /* none yet */ }
      fs.appendFileSync(this.file, this.pending.join('\n') + '\n');
    } catch { /* non-fatal */ }
    this.pending = [];
  }
}
