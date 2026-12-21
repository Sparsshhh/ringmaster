# 🎩 The Ringmaster

A lanky, top-hatted circus ringmaster who lives on the left edge of your Mac's screen.
When Claude Code takes its time, he marches over to Claude's build status, cracks his whip
at it, walks back, and comes again. The longer Claude takes, the more often and more
violently he does it. When Claude finishes, he takes a bow:

> **THAT'S BUSINESS. NEXT!**

![The Ringmaster](docs/demo.gif)

He reacts only to **real Claude Code events**, delivered by Claude Code hooks. There's no
fake timer and no polling of Claude Code.

| Claude Code… | The Ringmaster… |
|---|---|
| idle | stays hidden, using no CPU (an optional peek is off by default) |
| working 0–8 s | strides in from the left edge, tips his hat: "STEP RIGHT UP, CLAUDE!" |
| 8–20 s | strolls over to the build status, taps his foot at it, checks his watch, strolls back, repeats |
| 20–40 s | pulls out the whip, **marches over and cracks it on the build status**, walks back, comes again |
| 40–60 s | furious: runs over, more cracks plus jumps, shorter breaks between visits |
| 60 s+ | full tantrum (his hat flies off): "LISTEN HERE, CLAUDE. <YOUR NAME> IS WAITING. GET THE JOB DONE!" |
| waiting for you (permission, question) | puts the whip away, hands on hips, looks at you; the anger clock resets |
| finished | takes a bow, confetti: "THAT'S BUSINESS. NEXT!", then walks off |
| error (failed tool, API error) | shocked, hat pops up: "WHAT KIND OF SHOW IS THIS?!" |
| interrupted with Esc | shrugs: "INTERMISSION, I SUPPOSE." |

All thresholds can be changed in settings. With several Claude Code sessions, he follows the
most recently active one, and stays while any session is still working or waiting.

### He follows your window

When you send a prompt, the app notes which app you're typing in (the Claude desktop app,
Terminal, VS Code…). Before each whipping trip it looks up that app's window and aims at the
same spot inside it, so he still finds the build status if you move or resize the window. This
uses macOS's window list and needs no extra permissions (only window positions and app names
are read, never titles or contents). Turn it off with **Follow my window** in settings. To see
what it detects, run `npm run windows`.

### Set the whip target (once)

The app can't see inside other apps' windows, so you show him where Claude's build status
is. In the menu-bar top hat choose **Set whip target…** (or Settings → **Set target**), drag
the bullseye onto the line where Claude shows its progress (with your Claude window in front) (for example "Running the new
test… 1m 46s"), and press **✓ Save target**. Until you do, he aims at the lower middle of the
screen. To keep him at his edge instead, turn off **Patrol to build status**.

---

## Install on your Mac

You need Node.js 18 or newer. Your network inspects HTTPS traffic, so Node needs
`NODE_OPTIONS=--use-system-ca` for downloads.

```bash
cd ~/the-don && NODE_OPTIONS=--use-system-ca npm install
```

```bash
NODE_OPTIONS=--use-system-ca npx install-electron --no
```

```bash
npm test
```

### Install the Claude Code hooks (safe, reversible)

First see exactly what would change. Nothing is written:

```bash
npm run hooks:dry-run
```

Then install:

```bash
npm run hooks:install
```

The installer:
* lists your current hooks and shows a diff, then asks **y/N**
* backs up to `~/.claude/settings.json.bak-the-don-<timestamp>` before writing
* **appends** its own entries; every hook that isn't his (or old Claude Whip's) is left exactly as it is
* **retires Claude Whip** by removing its entries (`--keep-whip` keeps them)
* refuses to touch a settings file that isn't valid JSON
* copies the relay to `~/.the-don/hook.sh`
* prints the exact rollback command

Restart any Claude Code sessions that are already open; hooks load at startup.

### Run

```bash
npm start
```

A top-hat icon appears in the menu bar. **Right-click the Ringmaster** (or use the menu bar →
Settings…), open the **Test** tab, and press the preview buttons.

### Build the app and start it at login

```bash
npm run dist
```

```bash
cp -R "release/mac-arm64/The Ringmaster.app" /Applications/
```

```bash
open "/Applications/The Ringmaster.app"
```

Then turn on **LAUNCH AT LOGIN** in his settings. The build is signed ad-hoc for your own
Mac. If macOS complains the first time, right-click the app and choose **Open**.

### Retiring Claude Whip

`npm run hooks:install` already removed its hooks. Quit the old app (Ctrl+C in its
terminal) and, if you like, delete it:

```bash
rm -rf ~/claude-whip ~/.claude-whip
```

---

## Settings (right-click The Ringmaster)

| Setting | What it does |
|---|---|
| Companion, Break (15m/1h/3h) | turn him off, or temporarily |
| Mute talk / Sound FX | no speech bubbles / tiny 8-bit sounds (off by default) |
| Size | S/M/L ≈ 128 / 160 / 196 px tall (vector art, sharp at any size) |
| Intensity | Chill / Showman / Lion tamer: animation speed and effects |
| Talk | how often he speaks |
| Home side, Patrol, Whip target | which edge he lives on (left by default); whether he walks over to whip the build status; where that is |
| Boss name | the name in his lines; default is the first name of your macOS account |
| Anger tab | the four thresholds in seconds, plus how short a turn to ignore |
| Test tab | animation previews, hook status, event counters, "focus stolen" counter |

Mouse:
* **Drag him** anywhere; when you let go, the nearer side becomes his home.
* **Click him** to poke him.
* **Right-click him** for settings.
* **Everything else** lets clicks through to whatever is underneath. His overlay covers the
  screen but only his own body catches the mouse.

With more than one monitor, choose which one he lives on from the menu bar
(**Show on display**).

Preferences are stored in `~/Library/Application Support/The Ringmaster/settings.json`.

---

## How it works

```
Claude Code sessions ──hooks──▶ ~/.the-don/hook.sh ──Unix socket──▶ The Ringmaster (Electron)
                                 (keeps metadata only)   ~/.the-don/don.sock (0600)
```

* **Hook relay (`claude-hooks/hook.sh`):** filters each event with `jq`, or a tiny Node
  fallback, down to: event name, session id, project *folder name*, tool name, notification
  type, and a few flags. **Prompts, code, shell commands and tool output never leave the
  script.**
  * It prints nothing and always exits 0.
  * When The Ringmaster isn't running it exits in about 1 ms.
  * Delivery is capped at 1 s; the hook timeout is 3 s.
* **Activity server:** a Unix socket only, with no network port. Every field is checked
  against an allow-list, and anything else is dropped.
* **Session registry:**
  * one record per `session_id`; events only touch their own session
  * pressing Esc while Claude is thinking is caught from that session's transcript (only
    the interrupt marker is looked for)
  * a session whose Claude process disappears is cleaned up (checked every 15 s, and only
    while a session is active)
* **Mood director:**
  * combines all sessions into one state, with anger levels from the real active time
  * level changes are single timers set from event timestamps, not polling
  * "waiting for you" resets the clock
* **Overlay window:**
  * a non-activating panel covering the screen's work area (never takes keyboard focus)
  * always on top, hidden while idle
  * click-through except on the Ringmaster's own shapes
  * the UI is served from a private `don://` protocol
* **Character:** original flat-vector art built as a jointed figure (hips, knees, shoulders,
  elbows, wrists, head, hat), animated by blending between key poses. The whip lash is a
  small rope simulation hanging from the handle, so it trails and cracks naturally; a crack
  is detected when the tip moves fast enough. It's drawn in SVG, so it's sharp at any size.

Known limit: Claude Code has no event for "you approved the permission prompt", so after
approval The Ringmaster goes back to work at the next tool event.

## Development

```bash
npm run dev
```

This uses Vite with hot reload for the UI and starts Electron. Other commands:

| Command | What it does |
|---|---|
| `npm test` | Unit and integration tests (Vitest) |
| `npm run typecheck` | Type-check both processes |
| `npm run monitor` | Print live hook events and states without the UI (quit the app first) |
| `npm run build` | Production build of main and renderer |
| `npm run dist` | Build `The Ringmaster.app` |

## Rollback

Remove only The Ringmaster's hooks:

```bash
npm run hooks:uninstall
```

Or restore the exact file from before the install:

```bash
cp ~/.claude/settings.json.bak-the-don-<timestamp> ~/.claude/settings.json
```

To remove everything, run the uninstall above, quit The Ringmaster, then:

```bash
rm -rf ~/.the-don "$HOME/Library/Application Support/The Ringmaster"
```

Then delete the app.

Diagnostics log: `~/Library/Logs/The Ringmaster/diagnostics.log`.

---

Character art: original. Internal folder and hook names still say `the-don`, so existing
hook installs keep working.
