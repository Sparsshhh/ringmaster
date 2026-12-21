// Local event server. Claude Code hooks POST a small JSON event over a Unix
// domain socket (no TCP port, nothing reachable from the network, 0600 perms).

import fs from 'node:fs';
import net from 'node:net';
import http from 'node:http';
import path from 'node:path';
import { validateEvent } from './validate';
import type { HookEvent } from '../shared/types';

const MAX_BODY = 64 * 1024; // the relay sends < 1 KB; anything big is not ours

export function probeSocket(socketPath: string): Promise<boolean> {
  return new Promise((resolve) => {
    const c = net.connect(socketPath);
    const done = (alive: boolean) => { c.destroy(); resolve(alive); };
    c.once('connect', () => done(true));
    c.once('error', () => done(false));
    setTimeout(() => done(false), 300);
  });
}

export interface ActivityServerOptions {
  socketPath: string;
  onEvent: (e: HookEvent) => void;
  onReject?: (reason: string) => void;
  log?: (...a: unknown[]) => void;
}

export class ActivityServer {
  private server: http.Server | null = null;
  private stopped = false;
  private retryTimer: NodeJS.Timeout | null = null;
  constructor(private o: ActivityServerOptions) {}

  async start(): Promise<void> {
    this.stopped = false;
    const { socketPath } = this.o;
    fs.mkdirSync(path.dirname(socketPath), { recursive: true, mode: 0o700 });
    if (fs.existsSync(socketPath)) {
      if (await probeSocket(socketPath)) throw new Error(`Another copy of The Ringmaster is already running (${socketPath}).`);
      fs.unlinkSync(socketPath); // stale socket left by a crash
    }
    const server = http.createServer((req, res) => this.handle(req, res));
    server.keepAliveTimeout = 1000;
    server.headersTimeout = 2000;
    server.requestTimeout = 2000;
    this.server = server;
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(socketPath, () => {
        server.off('error', reject);
        server.on('error', (err) => { this.o.log?.('activity server error:', err.message); this.scheduleRestart(); });
        try { fs.chmodSync(socketPath, 0o600); } catch { /* ignore */ }
        resolve();
      });
    });
    this.o.log?.('listening on', socketPath);
  }

  private scheduleRestart() {
    if (this.stopped || this.retryTimer) return;
    this.retryTimer = setTimeout(async () => {
      this.retryTimer = null;
      try { this.server?.close(); } catch { /* ignore */ }
      try { await this.start(); } catch (e) { this.o.log?.('restart failed:', (e as Error).message); this.scheduleRestart(); }
    }, 2000);
  }

  private handle(req: http.IncomingMessage, res: http.ServerResponse) {
    if (req.method === 'GET' && req.url === '/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}'); return; }
    if (req.method !== 'POST' || req.url !== '/event') { res.writeHead(404); res.end(); return; }
    const chunks: Buffer[] = [];
    let size = 0;
    let tooBig = false;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) { tooBig = true; return; }
      chunks.push(c);
    });
    req.on('end', () => {
      res.writeHead(tooBig ? 413 : 204); res.end(); // answer first: the hook returns immediately
      if (tooBig) { this.o.onReject?.('too large'); return; }
      let raw: unknown;
      try { raw = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { this.o.onReject?.('bad json'); return; }
      const evt = validateEvent(raw, req.headers['x-don-pid']);
      if (!evt) { this.o.onReject?.('invalid'); return; }
      try { this.o.onEvent(evt); } catch (e) { this.o.log?.('event handler error:', e); }
    });
    req.on('error', () => { /* client went away */ });
  }

  stop() {
    this.stopped = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    try { this.server?.close(); } catch { /* ignore */ }
    try { if (fs.existsSync(this.o.socketPath)) fs.unlinkSync(this.o.socketPath); } catch { /* ignore */ }
  }
}
