# The Ringmaster — test checklist

✅ = verified in the build environment (Linux, real Claude Code 2.1.336, real Electron 45).
🍎 = needs your Mac (macOS window behaviour can only be checked there).

## Claude Code activity

| # | Scenario | How | Status |
|---|---|---|---|
| 1 | Claude starts working | any prompt longer than 1.5 s | ✅ real session: strides in, tips his hat |
| 2 | Claude uses tools | prompt that reads files | ✅ `PreToolUse`/`PostToolUse` tracked per `tool_use_id` |
| 3 | Terminal commands | "run sleep 20" | ✅ session stays active across tools |
| 4 | Takes a long time | "run sleep 70" | ✅ impatient → whip → furious → tantrum (signature line) |
| 5 | Finishes | — | ✅ "THAT'S BUSINESS. NEXT!", confetti, walks off |
| 6 | Error | "run ls /nope" | ✅ shocked, hat pops: "WHO APPROVED THIS CODE?" |
| 7 | Permission prompt | interactive `claude`, ask for an unapproved command | 🍎 (logic unit-tested; non-interactive runs can't show prompts) |
| 8 | Waiting for input / idle reminder | leave a finished session alone for about 60 s | 🍎 (unit-tested) |
| 9 | Multiple sessions | two terminals at once | ✅ real: one finishes with a thumbs-up, he stays for the other |
| 10 | Esc interrupt | press Esc while Claude is thinking | ✅ unit-tested (transcript marker) · 🍎 live |
| 11 | Companion closed while Claude works | quit the app mid-task | ✅ hook exits 0 in about 1 ms, no output |
| 12 | Companion restarts | quit and reopen | ✅ stale socket replaced; the next event reconnects |
| 13 | macOS restart | reboot with Launch at login on | 🍎 |

## Desktop behaviour (🍎 all)

- [ ] He enters from the right edge and stops in the bottom-right corner.
- [ ] Typing in another app is **never** interrupted while he animates (Settings → TEST → "FOCUS STOLEN" stays 0).
- [ ] Clicking next to him reaches the window underneath.
- [ ] Hovering over his pixels, then dragging, moves him; releasing near the left half docks him on the left edge.
- [ ] Right-click on him opens the retro settings; clicking elsewhere closes it.
- [ ] Two monitors: drag him to the other display; he remembers it.
- [ ] Light and dark desktop: he's readable on both (thin rim in dark mode).
- [ ] Full-screen apps: he still shows on top.
- [ ] Activity Monitor: about 0% CPU while hidden.

Useful while testing:

```bash
npm run monitor
```

Quit the app first. The monitor prints every hook event, the exact fields received, and
every state change.
