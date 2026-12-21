# Graph Report - src  (2026-12-06)

## Corpus Check
- 35 files · ~22,936 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 1 file(s) not represented in the graph (top: .woff2 1)

## Summary
- 475 nodes · 1163 edges · 18 communities (17 shown, 1 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 126 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Ringmaster
- Don
- start
- ringmaster.ts
- rig.ts
- Effects
- SessionRegistry
- main/main.ts
- SettingsMenu.tsx
- character/main.ts
- moodDirector.ts
- SpriteManager
- activityServer.ts
- monitor.ts
- MoodDirector
- sessionRegistry.ts
- tray.ts
- types.ts

## God Nodes (most connected - your core abstractions)
1. `Ringmaster` - 57 edges
2. `Don` - 48 edges
3. `start()` - 40 edges
4. `SessionRegistry` - 25 edges
5. `Effects` - 20 edges
6. `WindowManager` - 19 edges
7. `SettingsStore` - 18 edges
8. `Level` - 18 edges
9. `MoodDirector` - 16 edges
10. `Rig` - 15 edges

## Surprising Connections (you probably didn't know these)
- `ActivityServerOptions` --references--> `HookEvent`  [EXTRACTED]
  src/main/activityServer.ts → src/shared/types.ts
- `start()` --calls--> `ActivityServer`  [EXTRACTED]
  src/main/main.ts → src/main/activityServer.ts
- `start()` --calls--> `handleScheme()`  [EXTRACTED]
  src/main/main.ts → src/main/appProtocol.ts
- `start()` --calls--> `DiagnosticsLog`  [EXTRACTED]
  src/main/main.ts → src/main/diagnostics.ts
- `start()` --calls--> `MoodDirector`  [EXTRACTED]
  src/main/main.ts → src/main/moodDirector.ts

## Import Cycles
- None detected.

## Communities (18 total, 1 thin omitted)

### Community 0 - "Ringmaster"
Cohesion: 0.06
Nodes (28): endDrag(), setInteractive(), angry(), ARMS, bow(), crack(), drawWhip(), hatFly() (+20 more)

### Community 1 - "Don"
Cohesion: 0.09
Nodes (5): AnimationController, chance(), Don, SpeechBubble, step()

### Community 2 - "start"
Cohesion: 0.10
Nodes (6): start(), SettingsStore, SettingsWindow, DonTray, hookStatus(), WindowManager

### Community 3 - "ringmaster.ts"
Cohesion: 0.07
Nodes (31): Animator, compose(), Ease, EASE, Key, lerp(), lerp3(), PosePatch (+23 more)

### Community 4 - "rig.ts"
Cohesion: 0.08
Nodes (22): add(), Brows, BROWS, Eyes, eyesMarkup(), HAT, HIP, limb() (+14 more)

### Community 5 - "Effects"
Cohesion: 0.14
Nodes (5): CONFETTI, Effects, rand(), chance(), Sound

### Community 6 - "SessionRegistry"
Cohesion: 0.17
Nodes (6): ActivityServerOptions, isInterruptLine(), SessionRegistry, moment(), check(), HookEvent

### Community 7 - "main/main.ts"
Cohesion: 0.19
Nodes (8): handleScheme(), registerScheme(), DiagnosticsLog, log(), SIZE, rendererUrl(), Diagnostics, Settings

### Community 8 - "SettingsMenu.tsx"
Cohesion: 0.12
Nodes (6): Choice(), PREVIEWS, SettingsApi, SettingsMenu(), Toggle(), SettingsSnapshot

### Community 9 - "character/main.ts"
Cohesion: 0.10
Nodes (6): Bridge, eye, layer, marker, rm, tpos

### Community 10 - "moodDirector.ts"
Cohesion: 0.15
Nodes (14): DEFAULTS, DirectorConfig, DURATION, keyOf(), Partial2, Timers, CHAR_HEIGHT, DEFAULT_SETTINGS (+6 more)

### Community 11 - "SpriteManager"
Cohesion: 0.15
Nodes (7): FrameHook, PlayOptions, AnimMeta, PNGS, pngUrl(), SheetMeta, SpriteManager

### Community 12 - "activityServer.ts"
Cohesion: 0.29
Nodes (3): ActivityServer, probeSocket(), validateEvent()

### Community 13 - "monitor.ts"
Cohesion: 0.24
Nodes (7): director, quit(), registry, server, t0, ts(), SOCKET_PATH

### Community 15 - "sessionRegistry.ts"
Cohesion: 0.22
Nodes (6): Moment, Session, SessionView, Status, WAITING_NOTIFICATIONS, Watch

### Community 16 - "tray.ts"
Cohesion: 0.36
Nodes (5): CLAUDE_SETTINGS, DON_DIR, HOOK_MARKER, WHIP_MARKER, LABEL

### Community 17 - "types.ts"
Cohesion: 0.32
Nodes (5): Edge, HOOK_EVENTS, HookEventName, LEVELS, Mode

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Ringmaster` connect `Ringmaster` to `Don`, `ringmaster.ts`, `rig.ts`, `Effects`, `character/main.ts`?**
  _High betweenness centrality (0.193) - this node is a cross-community bridge._
- **Are the 28 inferred relationships involving `start()` (e.g. with `.start()` and `.stop()`) actually correct?**
  _`start()` has 28 INFERRED edges - model-reasoned connections that need verification._
- **Should `Ringmaster` be split into smaller, more focused modules?**
  _Cohesion score 0.06327006327006326 - nodes in this community are weakly interconnected._
- **Why does `Level` connect `Ringmaster` to `Don`, `start`, `ringmaster.ts`, `Effects`, `main/main.ts`, `SettingsMenu.tsx`, `moodDirector.ts`, `MoodDirector`, `types.ts`?**
  _High betweenness centrality (0.176) - this node is a cross-community bridge._
- **Should `Don` be split into smaller, more focused modules?**
  _Cohesion score 0.08587570621468926 - nodes in this community are weakly interconnected._
- **Why does `DonState` connect `Ringmaster` to `Don`, `start`, `ringmaster.ts`, `main/main.ts`, `character/main.ts`, `moodDirector.ts`, `MoodDirector`, `types.ts`?**
  _High betweenness centrality (0.165) - this node is a cross-community bridge._
- **Should `start` be split into smaller, more focused modules?**
  _Cohesion score 0.10106382978723404 - nodes in this community are weakly interconnected._