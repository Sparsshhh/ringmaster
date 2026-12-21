import os from 'node:os';
import path from 'node:path';

export const DON_DIR = process.env.THE_DON_DIR || path.join(os.homedir(), '.the-don');
export const SOCKET_PATH = process.env.THE_DON_SOCK || path.join(DON_DIR, 'don.sock');
export const CLAUDE_SETTINGS = path.join(os.homedir(), '.claude', 'settings.json');
export const HOOK_MARKER = '.the-don/hook.sh';
export const WHIP_MARKER = '.claude-whip/whip-hook.sh';
