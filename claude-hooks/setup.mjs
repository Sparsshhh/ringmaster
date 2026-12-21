#!/usr/bin/env node
// THE DON — safe installer for the Claude Code hooks.
//
//   node claude-hooks/setup.mjs              inspect, show the change, ask, back up, install
//   node claude-hooks/setup.mjs --dry-run    only show what would change (writes nothing)
//   node claude-hooks/setup.mjs --uninstall  remove ONLY The Don's entries (with a backup)
//   node claude-hooks/setup.mjs --yes        don't ask for confirmation
//   node claude-hooks/setup.mjs --keep-whip  leave old Claude Whip entries alone
//   node claude-hooks/setup.mjs --settings <path>   use another settings file
//
// Guarantees:
//   * never touches a hook that isn't The Don's (or, when retiring it, Claude Whip's);
//     entries are recognised by ".the-don/hook.sh" / ".claude-whip/whip-hook.sh"
//   * refuses to run if settings.json isn't valid JSON (never overwrites it)
//   * timestamped backup before every write, then an atomic write
//   * prints the exact rollback command

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

export const DON_MARKER = '.the-don/hook.sh';
export const WHIP_MARKER = '.claude-whip/whip-hook.sh';
export const EVENTS = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure',
  'Notification', 'PreCompact', 'Stop', 'StopFailure', 'SessionEnd'];
const TOOL_EVENTS = new Set(['PreToolUse', 'PostToolUse', 'PostToolUseFailure']);

const isMarked = (h, marker) => !!h && typeof h.command === 'string' && h.command.includes(marker);

/** Deep copy of settings with every hook entry whose command contains `marker` removed. */
export function removeMarked(settings, marker) {
  const out = structuredClone(settings ?? {});
  if (!out.hooks || typeof out.hooks !== 'object') return out;
  for (const event of Object.keys(out.hooks)) {
    const groups = out.hooks[event];
    if (!Array.isArray(groups)) continue;
    const kept = [];
    for (const g of groups) {
      if (!g || !Array.isArray(g.hooks)) { kept.push(g); continue; }
      const others = g.hooks.filter((h) => !isMarked(h, marker));
      if (others.length === g.hooks.length) kept.push(g);
      else if (others.length) kept.push({ ...g, hooks: others });
    }
    if (kept.length) out.hooks[event] = kept; else delete out.hooks[event];
  }
  if (!Object.keys(out.hooks).length) delete out.hooks;
  return out;
}

/** Deep copy with The Don's hooks appended (idempotent); optionally retires Claude Whip. */
export function install(settings, hookCommand, { retireWhip = true } = {}) {
  let out = removeMarked(settings, DON_MARKER);
  if (retireWhip) out = removeMarked(out, WHIP_MARKER);
  out.hooks = out.hooks ?? {};
  for (const event of EVENTS) {
    const group = { hooks: [{ type: 'command', command: hookCommand, timeout: 3 }] };
    if (TOOL_EVENTS.has(event)) group.matcher = '*';
    out.hooks[event] = [...(Array.isArray(out.hooks[event]) ? out.hooks[event] : []), group];
  }
  return out;
}

export function describe(settings) {
  const lines = [];
  for (const [event, groups] of Object.entries(settings?.hooks ?? {})) {
    if (!Array.isArray(groups)) continue;
    for (const g of groups) for (const h of g?.hooks ?? []) {
      const tag = isMarked(h, DON_MARKER) ? '  (The Don)' : isMarked(h, WHIP_MARKER) ? '  (Claude Whip — old)' : '';
      lines.push(`  ${event}${g.matcher ? ` [${g.matcher}]` : ''}: ${h.type === 'command' ? h.command : h.type}${tag}`);
    }
  }
  return lines.length ? lines.join('\n') : '  (none)';
}

function diff(a, b) {
  const A = a.split('\n'), B = b.split('\n');
  const dp = Array.from({ length: A.length + 1 }, () => new Array(B.length + 1).fill(0));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--)
    dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < A.length && j < B.length) {
    if (A[i] === B[j]) { i++; j++; continue; }
    if (dp[i + 1][j] >= dp[i][j + 1]) out.push('- ' + A[i++]); else out.push('+ ' + B[j++]);
  }
  while (i < A.length) out.push('- ' + A[i++]);
  while (j < B.length) out.push('+ ' + B[j++]);
  return out.length ? out.join('\n') : '(no changes)';
}

const ask = (q) => new Promise((res) => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(q, (a) => { rl.close(); res(a.trim()); }); });

async function main(argv) {
  const has = (f) => argv.includes(f);
  const sIdx = argv.indexOf('--settings');
  const home = os.homedir();
  const file = sIdx >= 0 ? path.resolve(argv[sIdx + 1]) : path.join(home, '.claude', 'settings.json');
  const donDir = path.join(home, '.the-don');
  const hookTarget = path.join(donDir, 'hook.sh');
  const here = path.dirname(fileURLToPath(import.meta.url));
  const uninstall = has('--uninstall'), dry = has('--dry-run');

  console.log(`\n🎩  THE DON — Claude Code hook setup\n\nSettings file: ${file}`);
  let original = '', settings = {}, mode;
  if (fs.existsSync(file)) {
    original = fs.readFileSync(file, 'utf8');
    mode = fs.statSync(file).mode & 0o777;
    if (original.trim()) {
      try { settings = JSON.parse(original); }
      catch (e) { console.error(`\n✖ ${file} is not valid JSON (${e.message}).\n  Nothing was changed. Fix the file first, then run this again.`); process.exit(1); }
    }
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) { console.error('\n✖ settings.json is not a JSON object. Nothing was changed.'); process.exit(1); }
  } else console.log('(file does not exist yet — it will be created)');

  console.log(`\nCurrent hooks:\n${describe(settings)}`);
  const others = Object.keys(settings).filter((k) => k !== 'hooks');
  if (others.length) console.log(`Other settings (left exactly as they are): ${others.join(', ')}`);

  const updated = uninstall ? removeMarked(settings, DON_MARKER) : install(settings, hookTarget, { retireWhip: !has('--keep-whip') });
  const before = original.trim() ? JSON.stringify(settings, null, 2) : '{}';
  const after = JSON.stringify(updated, null, 2);
  console.log(`\nPlanned change:\n${diff(before, after)}\n`);
  if (!uninstall) {
    console.log(`What this does:\n  • adds The Don's hook to ${EVENTS.length} events (appended after any hooks you already have)`);
    if (!has('--keep-whip') && describe(settings).includes('Claude Whip')) console.log('  • removes the old Claude Whip entries (retired)');
    console.log(`  • copies the hook relay to ${hookTarget}\n  • the relay sends only event names, ids, project folder name and tool names — never prompts, code or output\n`);
  }
  if (dry) { console.log('Dry run: nothing was written.'); return; }
  if (before === after && uninstall) { console.log('Nothing to remove.'); return; }
  if (!has('--yes')) {
    const a = await ask(`${uninstall ? 'Remove' : 'Install'} The Don's hooks? [y/N] `);
    if (!/^y(es)?$/i.test(a)) { console.log('Cancelled. Nothing was changed.'); return; }
  }
  if (!uninstall) {
    fs.mkdirSync(donDir, { recursive: true, mode: 0o700 });
    fs.copyFileSync(path.join(here, 'hook.sh'), hookTarget); fs.chmodSync(hookTarget, 0o755);
    fs.copyFileSync(path.join(here, 'filter.cjs'), path.join(donDir, 'filter.cjs'));
  }
  let backup = null;
  if (before !== after) {
    if (original) {
      backup = `${file}.bak-the-don-${new Date().toISOString().replace(/[:.]/g, '-')}`;
      fs.copyFileSync(file, backup);
      console.log(`Backup saved: ${backup}`);
    } else fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.the-don-tmp-${process.pid}`;
    fs.writeFileSync(tmp, after + '\n', { mode: mode ?? 0o644 });
    fs.renameSync(tmp, file);
  }
  if (uninstall) console.log('✔ The Don\'s hooks were removed. Your other hooks are untouched.');
  else {
    console.log('✔ Installed. Claude Code sessions started from now on report to The Don.\n  (Restart sessions that are already running.)');
    if (fs.existsSync(path.join(home, '.claude-whip'))) console.log(`\nThe old Claude Whip folder is no longer used. You can delete it with:\n  rm -rf ~/.claude-whip`);
  }
  if (backup) console.log(`\nRollback at any time:\n  cp "${backup}" "${file}"`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main(process.argv.slice(2)).catch((e) => { console.error(e); process.exit(1); });
}
