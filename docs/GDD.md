# Afterimage — Game Design Document

## 1. Product vision
Afterimage is a mobile, isometric, stylized 3D environmental puzzle adventure for Android and iOS. Its identity is built around two complementary ideas: past actions becoming physical echoes, and shadows behaving as manipulable puzzle objects.

Design goal: easy to understand, difficult to master. Challenge comes from observation, experimentation, and spatial reasoning—not reflexes.

## 2. Design benchmarks
Reference games: The Gardens Between, Viewfinder, Monument Valley, and Baba Is You. Extracted principles:
- Build depth from a small number of strong mechanics.
- Keep controls simple and readable.
- Teach rules through safe, staged interaction.
- Make undo/restart support experimentation.
- Calibrate difficulty through playtesting.
- Align world fiction with puzzle rules.
These are design references, not templates to copy.

## 3. Core gameplay loop
Observe the room → identify interactive objects and constraints → experiment with the active mechanic(s) → activate the objective → reach the exit. Failure has no penalty; the player can undo or restart freely.

## 4. Controls and accessibility
- Tap a walkable destination to move.
- Tap a clearly highlighted object to interact.
- No virtual joystick or directional buttons.
- One-finger interaction is the baseline.
- Unlimited undo and restart.
- No lives, energy system, or mandatory time limit.
- Keep important interactions visually and audibly legible.

## 5. Core mechanics

### 5.1 Delay Room
The game records a bounded sequence of player actions and replays it as a physical echo.
- Echo playback must be deterministic.
- The initial prototype allows one active echo.
- Echoes may activate designated pressure plates, hold mechanisms, and interact with explicitly supported objects.
- Prefer recorded action/state replay over unconstrained physics simulation.
- The player must be able to understand what was recorded and when playback begins.
- Reset/undo must return the room and echo to a consistent state.

**Prototype decisions to validate:** recording start/stop semantics, maximum recording length, echo lifecycle, supported interactions, collision rules, and reset edge cases. Do not treat these as finalized until tested.

### 5.2 Shadow Swap
Some shadows are independent gameplay objects rather than decoration.
- Interactive shadows must be visually distinguishable from ordinary environmental shadows.
- The player selects eligible shadows and manipulates their placement or exchanges their positions.
- A valid shadow configuration can activate designated plates, platforms, or mechanisms.
- Shadow behavior must remain visually understandable in relation to the scene's lighting.

**Prototype decisions to validate:** direct repositioning versus pairwise swapping (or both), valid target rules, movement constraints, light-source dependency, and interaction feedback.

### 5.3 Combined puzzles
Introduce combined puzzles only after each mechanic has been taught independently. Combined solutions must rely only on rules already introduced. Validate the interaction between echoes and shadows with 10–15 focused test puzzles before scaling level production.

## 6. Onboarding and UX
- Begin with a short atmospheric introduction, not a long cinematic.
- Make the first interaction playable immediately.
- Teach basic movement and interaction within the first 2–3 minutes.
- Teach Delay Room and Shadow Swap separately before combining them.
- Do not require an unexplained rule to solve a puzzle.

## 7. Screens and navigation
- Main menu: Continue, Worlds/Levels, Settings.
- Visual world map for level selection.
- Gameplay screen with minimal HUD.
- Level completion screen: Next Level, Retry.
- HUD: pause/back and level indicator at the top; show the current objective when useful; undo/restart and relevant mechanic controls near the bottom.

## 8. Progression and difficulty
Initial campaign target: 30 levels, organized as:
1. Levels 1–10: Delay Room.
2. Levels 11–20: Shadow Swap.
3. Levels 21–30: combined mechanics.

Difficulty arc: Learn → Practice in varied contexts → Combine. Thirty is a target, not a quality-compromising quota. Expand or reduce based on playtest results.

## 9. World and narrative
The setting is the remnant of a mysterious civilization where time and shadows have become distorted. Use architecture, symbols, environmental details, and brief visual moments for storytelling. Avoid long dialogue exposition.

Fictional logic:
- Echoes are physical traces of actions from the past.
- Special shadows are independently manipulable entities associated with light, but governed by explicit puzzle rules.

## 10. Art direction
- Isometric camera with a slightly elevated angle.
- Stylized 3D environments with readable silhouettes and geometry.
- Two distinct art directions may represent different regions of the same world. They must share camera language, character identity, material quality, and gameplay readability while allowing palette and atmosphere to vary.
- The first visual reference uses a surreal, dreamlike atmosphere; a second direction should be clearly different while remaining coherent with the same universe. Do not simply duplicate the first reference's composition, palette, or environmental design.
- Echoes and interactive shadows need distinct visual treatment.
- Prioritize puzzle readability over decorative complexity.

## 11. Audio
Use region-specific, atmospheric, non-vocal music. Give echo recording/playback and shadow interactions clear but restrained sound cues. Level completion receives a short, satisfying audio cue.

## 12. Monetization
- First 10 levels are free.
- A one-time in-app purchase unlocks the full game.
- Optional rewarded ads may unlock layered hints only.
- No forced interstitial ads.
- No energy, lives, or timer monetization.

Hint layers:
1. Highlight a relevant object.
2. Remind the player of the relevant mechanic.
3. Reveal the first solution step.

## 13. Localization and accessibility
Localization is a product requirement. English is the source language; Turkish receives full support from the first release. See LOCALIZATION.md. Do not hard-code player-facing strings. Test font glyph coverage, text expansion, layouts, tutorials, hints, store metadata, and legal/support text in every supported locale.

## 14. Prototype validation gates
Before full production:
1. Build a small standalone Delay Room prototype.
2. Build a separate Shadow Swap prototype.
3. Confirm each mechanic is understandable without verbal explanation.
4. Validate reset/undo consistency and edge cases.
5. Build 10–15 combined test puzzles and check for ambiguous or unintended solutions.
6. Playtest difficulty, readability, and hint usefulness.
7. Lock detailed mechanic semantics only after evidence from these tests.

## 15. Open decisions
The following are intentionally not finalized:
- Delay Room recording boundaries, duration limits, echo lifecycle, and exact interaction whitelist.
- Shadow manipulation semantics, valid destinations, and relationship to dynamic lighting.
- Final gesture mapping for selecting, moving, or swapping shadows.
- Hint pacing and exact free-to-paid boundary presentation.
- Final level count after playtesting.
