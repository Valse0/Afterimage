# Afterimage — Technical Decisions & Architecture

This document records the core technical, design, and validation decisions made during Phases 0–4 of Afterimage.

## 1. Engine & Platform Architecture
- **Stack:** TypeScript + Vite + Three.js (WebGL orthographic isometric 3D) + Web Audio procedural synth.
- **Rationale:**
  - Builds and runs deterministically in any modern mobile or desktop browser, with `base: './'` for clean packaging inside Capacitor / Cordova / WebView shells for Android and iOS.
  - Strict separation of simulation (`src/core/`) from rendering (`src/render/`) and UI (`src/ui/`), allowing headless Node.js automated puzzle verification (`scripts/verify-levels.ts`).
  - Zero external binary assets required for the vertical slice: stone masonry, engraved plate runes, clock faces, glows, and sky gradients are generated procedurally on HTML5 Canvas.

## 2. Validated Mechanic Semantics (Phases 2–4)

### Delay Room (Time Echo)
- **Sliding-delay model (`echoDelay` = 3 or 4 turns):** Every action (walk step, wait, or shadow swap) appends the player's position to `history` and advances `turn` by 1. At turn `t`, the cyan translucent Time Echo stands at `history[t - echoDelay]`.
- **Why sliding-delay over manual record/stop:** Eliminates onboarding friction and matches the visual clarity of the reference concept ("Every move repeats N turns later").
- **Forecasting:** `getEchoPreview()` renders translucent cyan step rings and curved warp arcs for up to 4 upcoming echo positions so outcomes are 100% predictable before committing a move.
- **Plate interaction:**
  - Standard amber plate (`plate`): activated by Player, Echo, or Shadow Twin.
  - Hourglass cyan plate (`echo_plate`): activated **only** by the Time Echo.
  - Wait action: tapping the player (or the Hourglass button) waits 1 turn so the player can deliberately hold a seal for their future echo.
- **Reset/Undo:** Every turn pushes an immutable `GameSnapshot` onto `undoStack`; undo and restart are instantaneous and 100% deterministic.

### Shadow Swap (Independent Shadows)
- **Shadow Twin (`twin`):** Solid dark-indigo hooded figure framed in a bright golden square outline. Can press standard (`plate`) and moon (`shadow_plate`) plates. Swaps positions with the **Player** or with an empty **Shadow Anchor** (`accepts: 'twin' | 'any'`), even across chasms.
- **Shadow Bridge (`bridge`):** Flat obsidian slab framed in pale cyan-gold. Swaps with empty **Shadow Anchors** (`accepts: 'bridge' | 'any'`); when placed over a `gap` tile, it turns the chasm into walkable ground for both Player and Echo. Cannot be pulled out from under a standing Player or Echo.
- **Visual distinction:** All interactive shadows carry a crisp luminous square floor frame and respond immediately on tap with curved golden preview arcs highlighting every valid swap target.

### Combined Mechanics
- Every **Shadow Swap** advances time by 1 turn and records the player's post-swap position in `history`.
- Consequently, when the Player swaps with a Shadow Twin across a chasm, their **Time Echo later warps across the chasm too** — enabling multi-island timing puzzles (`combo-01` through `combo-05`).

## 3. Controls & Accessibility
- One-finger tap-to-move using BFS shortest-path navigation (`findPath()`).
- Zero virtual joystick or directional buttons (matching GDD §4).
- Drag canvas gently to orbit the isometric camera, or tap the Rotate 90° button.
- Unlimited Undo and Restart, zero lives/energy/timers.
- Layered progressive Hints (1: object highlight, 2: mechanic reminder, 3: **dynamic live BFS next-step solver** via `solveFromSnapshot()`).

## 4. Localization (P0 Languages)
- Zero hard-coded UI strings in gameplay or UI code.
- Full P0 coverage shipped in vertical slice: **English (`en`)**, **Turkish (`tr`)**, and **Latin American Spanish (`es-419`)**.
- Typography: `Cinzel` + `Plus Jakarta Sans` (full Latin Extended glyph support for `ğ ş ı İ ö ü ç á é í ó ú ñ`).

## 5. Known Risks & Open Decisions for Next Milestone
- Confirm whether final production remains on **Three.js + Capacitor** (fast web/mobile iteration, small binary) or ports the validated `src/core/` rules to Unity/Godot for native store features (IAP, rewarded ads, native haptics).
- Tune Region 3 (`combo-02`–`combo-05`) difficulty with external playtesters before expanding from 15 chambers to the full 30-level campaign target.
- Add native linguistic review for `en`, `tr`, and `es-419` before store release.
