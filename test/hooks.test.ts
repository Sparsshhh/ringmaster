import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { ActivityServer } from '../src/main/activityServer';
import type { HookEvent } from '../src/shared/types';

const ROOT = path.join(__dirname, '..');
const HOOK = path.join(ROOT, 'claude-hooks', 'hook.sh');
const SETUP = path.join(ROOT, 'claude-hooks', 'setup.mjs');
const tmp = (p: string) => fs.mkdtempSync(path.join(os.tmpdir(), p));

function runHook(env: Record<string, string>, input: string): Promise<{ status: number | null; out: string; ms: number }> {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const p = spawn('/bin/sh', ['-c', HOOK], { env: { ...process.env, ...env } });
    let out = '';
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
    p.on('close', (status) => resolve({ status, out, ms: Date.now() - t0 }));
    p.stdin.end(input);
  });
}

const FULL_EVENT = JSON.stringify({
  hook_event_name: 'PreToolUse', session_id: 'sess-1', cwd: '/Users/me/top-secret-app', transcript_path: '/x/y.jsonl',
  tool_name: 'Bash', tool_use_id: 'toolu_1', permission_mode: 'default',
  tool_input: { command: 'export API_KEY=sk-live-123 && deploy' }, prompt: 'PRIVATE PROMPT TEXT',
});

describe('hook relay', () => {
  it('is silent, exits 0 and is fast when The Don is not running', async () => {
    await runHook({ THE_DON_SOCK: '/nonexistent/don.sock' }, '{}'); // warm-up (macOS first-run scan)
    const r = await runHook({ THE_DON_SOCK: '/nonexistent/don.sock' }, FULL_EVENT);
    expect(r.status).toBe(0);
    expect(r.out).toBe('');
    expect(r.ms).toBeLessThan(500);
  });

  for (const mode of ['jq', 'node'] as const) {
    it(`sends only metadata to the app (${mode} filter)`, async () => {
      const dir = tmp('don-');
      const sock = path.join(dir, 'don.sock');
      const got: HookEvent[] = [];
      const raw: string[] = [];
      const server = new ActivityServer({ socketPath: sock, onEvent: (e) => got.push(e) });
      await server.start();
      // spy on the raw body too
      const origEmit = (server as any).handle.bind(server);
      (server as any).handle = (req: any, res: any) => { let b = ''; req.on('data', (c: Buffer) => (b += c)); req.on('end', () => raw.push(b)); origEmit(req, res); };
      const env: Record<string, string> = { THE_DON_SOCK: sock };
      if (mode === 'node') {
        // hide jq: PATH with only node, curl, ps and sh
        const bin = tmp('bin-');
        for (const t of ['node', 'curl', 'ps', 'cat']) {
          const real = execFileSync('/bin/sh', ['-c', `command -v ${t}`], { encoding: 'utf8' }).trim();
          fs.symlinkSync(real, path.join(bin, t));
        }
        const home = tmp('home-');
        fs.mkdirSync(path.join(home, '.the-don'));
        fs.copyFileSync(path.join(ROOT, 'claude-hooks', 'filter.cjs'), path.join(home, '.the-don', 'filter.cjs'));
        Object.assign(env, { PATH: bin, HOME: home });
      }
      const r = await runHook(env, FULL_EVENT);
      expect(r.status).toBe(0);
      expect(r.out).toBe('');
      for (let i = 0; i < 50 && !got.length; i++) await new Promise((res) => setTimeout(res, 20));
      server.stop();
      expect(got).toHaveLength(1);
      expect(got[0]).toMatchObject({ hook_event_name: 'PreToolUse', session_id: 'sess-1', project: 'top-secret-app', tool_name: 'Bash', tool_use_id: 'toolu_1' });
      expect(typeof got[0].pid).toBe('number');
      expect(raw[0]).not.toContain('sk-live');
      expect(raw[0]).not.toContain('PRIVATE PROMPT');
      expect(raw[0]).not.toContain('/Users/me');
    });
  }

  it('survives a stale socket file (crashed app)', async () => {
    const dir = tmp('don-');
    const sock = path.join(dir, 'don.sock');
    const a = new ActivityServer({ socketPath: sock, onEvent: () => {} });
    await a.start();
    (a as any).server.close(); // crash: socket file left behind
    await new Promise((r) => setTimeout(r, 50));
    const r = await runHook({ THE_DON_SOCK: sock }, FULL_EVENT);
    expect(r.status).toBe(0);
    expect(r.out).toBe('');
    const b = new ActivityServer({ socketPath: sock, onEvent: () => {} });
    await b.start(); // replaces the stale socket
    const c = new ActivityServer({ socketPath: sock, onEvent: () => {} });
    await expect(c.start()).rejects.toThrow(/already running/);
    b.stop();
    expect(fs.existsSync(sock)).toBe(false);
  });
});

describe('installer', () => {
  const env = () => { const home = tmp('home-'); fs.mkdirSync(path.join(home, '.claude')); return { home, file: path.join(home, '.claude', 'settings.json') }; };
  const run = (home: string, args: string[]) => execFileSync(process.execPath, [SETUP, ...args], { env: { ...process.env, HOME: home }, encoding: 'utf8' });

  it('retires Claude Whip, keeps everything else, backs up, is idempotent, and uninstalls cleanly', () => {
    const { home, file } = env();
    const whip = (ev: string) => ({ hooks: [{ type: 'command', command: '/Users/u/.claude-whip/whip-hook.sh', timeout: 3 }], ...(ev.startsWith('P') && ev.includes('Tool') ? { matcher: '*' } : {}) });
    const original = {
      model: 'sonnet', theme: 'dark', enabledPlugins: { 'warp@claude-code-warp': true },
      hooks: {
        Stop: [{ hooks: [{ type: 'command', command: 'say done' }] }, whip('Stop')],
        PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: '~/guard.sh' }] }, whip('PreToolUse')],
        SessionStart: [whip('SessionStart')],
      },
    };
    fs.writeFileSync(file, JSON.stringify(original, null, 2));

    expect(run(home, ['--dry-run'])).toMatch(/Dry run/);
    expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toEqual(original);

    run(home, ['--yes']);
    run(home, ['--yes']);
    const after = JSON.parse(fs.readFileSync(file, 'utf8'));
    const text = JSON.stringify(after);
    expect(text).not.toContain('claude-whip');
    expect(after.model).toBe('sonnet');
    expect(after.enabledPlugins).toEqual(original.enabledPlugins);
    expect(after.hooks.Stop[0]).toEqual(original.hooks.Stop[0]);
    expect(after.hooks.PreToolUse[0]).toEqual(original.hooks.PreToolUse[0]);
    expect(after.hooks.Stop).toHaveLength(2);
    expect(Object.keys(after.hooks)).toHaveLength(10);
    expect(fs.existsSync(path.join(home, '.the-don', 'hook.sh'))).toBe(true);
    const backups = fs.readdirSync(path.join(home, '.claude')).filter((f) => f.includes('.bak-the-don-'));
    expect(JSON.parse(fs.readFileSync(path.join(home, '.claude', backups.sort()[0]), 'utf8'))).toEqual(original);

    run(home, ['--uninstall', '--yes']);
    const un = JSON.parse(fs.readFileSync(file, 'utf8'));
    expect(JSON.stringify(un)).not.toContain('the-don');
    expect(un.hooks.Stop).toEqual([original.hooks.Stop[0]]);
    expect(un.hooks.PreToolUse).toEqual([original.hooks.PreToolUse[0]]);
    expect(un.hooks.SessionStart).toBeUndefined();
  });

  it('--keep-whip leaves Claude Whip entries alone', () => {
    const { home, file } = env();
    fs.writeFileSync(file, JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: '/u/.claude-whip/whip-hook.sh' }] }] } }));
    run(home, ['--yes', '--keep-whip']);
    expect(fs.readFileSync(file, 'utf8')).toContain('claude-whip');
  });

  it('refuses to touch invalid JSON', () => {
    const { home, file } = env();
    fs.writeFileSync(file, '{ "model": "x", }');
    const r = spawnSync(process.execPath, [SETUP, '--yes'], { env: { ...process.env, HOME: home }, encoding: 'utf8' });
    expect(r.status).toBe(1);
    expect(fs.readFileSync(file, 'utf8')).toBe('{ "model": "x", }');
  });
});
