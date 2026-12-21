// Types shared by the main process and both renderer pages.

export const HOOK_EVENTS = [
  'SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure',
  'Notification', 'PreCompact', 'Stop', 'StopFailure', 'SessionEnd',
] as const;
export type HookEventName = (typeof HOOK_EVENTS)[number];

/** A validated, minimal hook event. Prompts, code and tool output never get here. */
export interface HookEvent {
  hook_event_name: HookEventName;
  session_id: string;
  project?: string;            // basename of cwd only
  transcript_path?: string;    // used locally to notice Esc interrupts
  tool_name?: string;
  tool_use_id?: string;
  notification_type?: string;
  source?: string;
  reason?: string;
  trigger?: string;
  is_interrupt?: boolean;
  has_error?: boolean;
  pid?: number;                // Claude Code process id (from the relay)
}

/** What Claude is doing, as far as the character is concerned. */
export type Mode = 'IDLE' | 'WORKING' | 'WAITING' | 'COMPLETED' | 'ERROR' | 'INTERRUPTED';
/** Anger level while WORKING, driven by active-task duration. */
export type Level = 'calm' | 'impatient' | 'angry' | 'furious' | 'tantrum';
export const LEVELS: Level[] = ['calm', 'impatient', 'angry', 'furious', 'tantrum'];

export interface DonState {
  mode: Mode;
  level?: Level;
  busySince?: number;
  levelSince?: number;
  project?: string;
  sessions: number;            // sessions currently working or waiting
  othersBusy?: boolean;        // COMPLETED while another session still works
  waitingReason?: string;
  errorKind?: 'tool' | 'api';
  tool?: string;
  preview?: boolean;
  at: number;
}

export interface Thresholds {
  impatient: number;           // seconds of continuous activity
  angry: number;
  furious: number;
  tantrum: number;
}

export type Edge = 'right' | 'left';

export interface Settings {
  enabled: boolean;
  snoozeUntil: number;
  muted: boolean;
  sound: boolean;
  size: 2 | 3 | 4;             // S / M / L
  intensity: 1 | 2 | 3;
  dialogueFrequency: 1 | 2 | 3;
  thresholds: Thresholds;
  enterDelayMs: number;        // ignore turns shorter than this (no flicker)
  edge: Edge;                  // home side: where he waits and where he enters/leaves
  position: { displayId: number; bottom: number } | null;
  patrol: boolean;             // walk over to the whip target (Claude's build status) and whip it
  target: { x: number; y: number } | null;  // whip target as fractions of the screen's work area (fallback)
  followWindow: boolean;       // aim at the same spot inside the window you prompted from
  targetRel: { x: number; y: number } | null; // that spot as fractions of the window
  settingsVersion: number;
  launchAtLogin: boolean;
  showInDock: boolean;
  bossName: string;            // '' = first name of the macOS account, else "BOSS"
  nagWhenIdle: boolean;
  peek: boolean;
}

export interface Diagnostics {
  startedAt: number;
  eventsReceived: number;
  eventsRejected: number;
  lastEventAt: number;
  activeSessions: number;
  focusEvents: number;         // times the character window became key (should stay 0)
  shows: number;
  interactiveToggles: number;
  hooksInstalled: boolean;
  claudeWhipHooksFound: boolean;
  socketPath: string;
  log: string[];
}

export interface SettingsSnapshot {
  settings: Settings;
  diagnostics: Diagnostics;
  version: string;
  isPackaged: boolean;
}
