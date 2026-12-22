# Afterimage — Development Roadmap

## Purpose

This roadmap defines the order of work, expected deliverables, and completion gates for Afterimage. It is intentionally outcome-focused. The development agent owns the remaining creative, technical, architectural, engine, tooling, and implementation decisions.

Use the existing [GDD](GDD.md) and [Localization Plan](LOCALIZATION.md) as product context. Where this roadmap and the GDD differ in level of detail, the GDD describes the intended experience; this roadmap describes the order in which to validate and deliver it.

## Operating Principles

- Make the smallest reliable implementation that proves the intended player experience.
- Validate risky assumptions with playable prototypes before expanding content.
- Prefer readable, deterministic, maintainable systems over unnecessary complexity.
- Keep controls accessible to touch and preserve the game's observation-first puzzle identity.
- Do not add features, monetization, or production scope that weaken puzzle clarity.
- Keep the project buildable and playable at the end of every major phase.
- Record important decisions, test results, known issues, and next steps in the repository as work progresses.
- The 30-level campaign is a target, not a reason to ship repetitive or under-tested puzzles.

## Phase 0 — Project Foundation

**Goal:** Establish a reliable project that can be developed, tested, and built for the intended mobile platforms.

**Work:**
- Review the GDD, localization plan, repository, and available development environment.
- Select the engine, project structure, implementation architecture, and asset workflow.
- Establish source control conventions, repeatable builds, and a practical test workflow.
- Create the initial scene, camera, input path, basic environment, and placeholder interaction loop.
- Identify platform-specific constraints early.

**Deliverables:**
- A runnable project with documented setup/build instructions.
- A minimal playable scene on the chosen development target.
- A concise record of major technical decisions and known risks.

**Exit gate:** The project can be opened, run, built, and version-controlled reliably. Basic touch interaction is demonstrated.

## Phase 1 — Core Interaction and Feel

**Goal:** Prove that the player can comfortably navigate and interact with a small isometric puzzle space.

**Work:**
- Implement and tune movement, selection, interaction feedback, camera framing, and basic navigation.
- Establish clear visual states for selectable, active, blocked, and completed objects.
- Test input accuracy and readability on real mobile screen sizes.
- Add undo and restart behavior early enough to validate the intended experimentation loop.

**Deliverables:**
- A small interaction sandbox.
- A stable control and feedback model.
- A short record of usability findings and resulting adjustments.

**Exit gate:** A new player can understand how to move and interact without relying on a written manual. Undo and restart behave predictably.

## Phase 2 — Delay Room Prototype

**Goal:** Validate the time-echo mechanic as a satisfying, understandable puzzle system.

**Work:**
- Build a focused prototype around recording and replaying the player's past actions.
- Explore the practical limits and rules of recording, replay, reset, and echo interaction.
- Make the echo's state and actions visually legible.
- Test puzzles that require the echo to operate mechanisms while the player performs a separate action.
- Check edge cases and ensure replay behavior is predictable.

**Deliverables:**
- A playable Delay Room prototype.
- A small set of increasingly demanding test puzzles.
- Documented mechanic rules, limitations, edge cases, and unresolved questions.

**Exit gate:** Players can predict what the echo will do, understand why a solution works or fails, and solve the test puzzles without confusing or inconsistent replay behavior.

## Phase 3 — Shadow Swap Prototype

**Goal:** Validate the shadow manipulation mechanic independently of the time-echo mechanic.

**Work:**
- Build a focused prototype for selecting and manipulating interactive shadows.
- Determine and test the interaction rules, valid targets, constraints, and feedback.
- Distinguish puzzle shadows clearly from ordinary environmental shadows.
- Test how light, geometry, and shadow placement affect puzzle readability.
- Explore edge cases and reset behavior.

**Deliverables:**
- A playable Shadow Swap prototype.
- A small set of mechanic-focused test puzzles.
- Documented rules, limitations, edge cases, and unresolved questions.

**Exit gate:** Players can identify manipulable shadows, understand the result of an interaction, and solve the test puzzles without relying on visual guesswork.

## Phase 4 — Combined Mechanics and Vertical Slice

**Goal:** Prove that both mechanics form one coherent game rather than two disconnected puzzle features.

**Work:**
- Combine the validated mechanics in a shared environment.
- Create a progression from simple interaction to multi-step combined reasoning.
- Test a representative set of approximately 10–15 combined puzzle concepts; retain only those that are clear, fair, and meaningfully different.
- Build a polished vertical slice that demonstrates the intended visual, audio, control, puzzle, and presentation quality.
- Conduct external playtests and revise confusing rules or feedback.

**Deliverables:**
- A representative vertical slice.
- A tested combined-mechanics puzzle set.
- Updated design and technical documentation based on actual playtests.

**Exit gate:** A player unfamiliar with the design can learn both mechanics, understand their interaction, and complete the vertical slice without unexplained failures. The core loop is compelling enough to justify full production.

## Phase 5 — Campaign and Content Production

**Goal:** Build a complete campaign with a deliberate learning and difficulty curve.

**Work:**
- Produce the campaign in the intended sequence: mechanic introduction, mechanic practice, then combined-mechanics challenges.
- Use the 30-level target as a planning guide: approximately 10 Delay Room, 10 Shadow Swap, and 10 combined levels.
- Ensure each level introduces, develops, or meaningfully tests an idea.
- Remove or redesign repetitive, ambiguous, or unnecessarily difficult puzzles.
- Add world progression, environmental storytelling, level transitions, and completion feedback.
- Maintain a level validation process so content remains playable after system changes.

**Deliverables:**
- A complete campaign candidate.
- A progression map and level documentation.
- A record of puzzle test results and outstanding issues.

**Exit gate:** The campaign has a consistent difficulty curve, teaches every required rule before depending on it, and contains no known progression blockers. Quality takes priority over reaching a fixed level count.

## Phase 6 — Presentation and Product Polish

**Goal:** Bring the complete game to a consistent release-quality standard.

**Work:**
- Finalize the selected art direction and maintain consistency across environments, characters, materials, lighting, and effects.
- Improve animation, transitions, interaction feedback, sound design, and music.
- Complete menus, world/level selection, settings, pause, hints, and level-completion flows.
- Optimize performance, memory use, loading, battery impact, and touch responsiveness on representative devices.
- Review accessibility, readability, contrast, text scaling, and small-screen behavior.
- Fix defects and remove temporary assets or development-only UI.

**Deliverables:**
- A polished release candidate.
- A device compatibility and performance report.
- A prioritized defect list with critical issues resolved.

**Exit gate:** The game is visually and mechanically coherent, performs reliably on target devices, and has no known critical defects.

## Phase 7 — Localization and Release Preparation

**Goal:** Prepare the game and its store presence for the planned international audience.

**Work:**
- Implement the localization system according to the localization plan.
- Complete translation and native-language review for every locale claimed as supported.
- Test text expansion, fonts, line breaks, UI layout, tutorial instructions, hints, store materials, and platform-specific text.
- Prepare store assets, descriptions, screenshots, privacy information, support information, and required platform declarations.
- Verify purchase flows, restore behavior where applicable, rewarded hint ads, consent/privacy behavior, and offline/failed-network cases.
- Run final installation, upgrade, fresh-start, save/progression, and platform compliance tests.

**Deliverables:**
- Release-ready builds for the selected platforms.
- Verified localization packages and store materials.
- A release checklist with platform and monetization test results.

**Exit gate:** Every advertised feature and supported language has been tested. Purchase, restore, and optional rewarded-ad flows work as intended, and platform requirements are satisfied.

## Phase 8 — Launch and Post-Launch Improvement

**Goal:** Release safely, monitor real player experience, and improve the game based on evidence.

**Work:**
- Roll out in a controlled manner where platform tools allow.
- Monitor crashes, performance, progression drop-off, puzzle completion, hint usage, reviews, and purchase/ad flow health.
- Separate usability problems from intentional puzzle difficulty.
- Prioritize fixes by severity and player impact.
- Plan additional levels or features only after reviewing the stability and reception of the shipped game.

**Deliverables:**
- A monitored launch.
- A prioritized post-launch issue list.
- A follow-up update plan based on observed player behavior.

**Exit gate:** The live release is stable, critical issues have an owner and resolution plan, and follow-up work is based on collected evidence.

## Continuous Requirements

These apply throughout all phases:

1. **Checkpointing:** After each meaningful work session, record what changed, what was tested, the result, current blockers, and the exact next task.
2. **Build health:** Keep the project in a runnable state; do not allow unrelated work to accumulate behind a broken build.
3. **Validation:** Test actual gameplay, not only whether code compiles.
4. **Documentation:** Update the GDD, technical notes, and localization plan when validated decisions change.
5. **Scope control:** Do not add speculative systems without a clear player-facing purpose.
6. **Autonomy:** The development agent should proceed through the roadmap without asking for approval at every phase boundary. Ask only when a decision requires unavailable credentials, external authorization, a paid commitment, or an irreversible action that cannot reasonably be inferred.
7. **Honest status:** Distinguish implemented, tested, partially tested, and planned work. Never mark a phase complete based only on code being written.

## Definition of Done

A phase is complete only when:
- Its deliverables exist in the repository.
- Its exit gate has been tested and met.
- Relevant defects and limitations are documented.
- The project remains buildable and the work is committed.
- The next phase can begin without relying on undocumented assumptions.
