# Afterimage

An isometric, stylized 3D environmental puzzle adventure for Android and iOS.

## Core mechanics
- **Delay Room:** records player actions and deterministically replays them as a physical echo. The first prototype supports one active echo.
- **Shadow Swap:** selected shadows act as independent puzzle objects that can be repositioned or exchanged to activate mechanisms. Exact manipulation rules remain subject to prototype validation.

Teach each mechanic separately before combining them.

## Initial campaign target
30 levels: 10 Delay Room, 10 Shadow Swap, and 10 combined-mechanics levels. Quality takes priority over the target count.

## Product principles
- Single-finger, tap-based interaction; no virtual joystick.
- Unlimited undo and restart.
- No lives, energy gates, or mandatory timers.
- Observation and spatial reasoning over reflex challenges.
- Short onboarding and environmental storytelling.

## Monetization direction
First 10 levels free; one-time IAP unlocks the full game. Optional rewarded ads provide layered hints only. No forced interstitial ads or energy monetization.

## Playable Vertical Slice (Web / Three.js)
The repository contains a playable 3D isometric vertical slice with **15 solver-verified chambers** across 3 regions (*Delay Temple*, *Shadow Observatory*, and *Twilight Sanctum*) and P0 localization (`tr`, `en`, `es-419`).

```bash
npm install
npm run dev            # Start local dev server (http://localhost:5173)
npm run verify-levels  # Verify all 15 chambers with the automated BFS solver
npm run build          # Typecheck and build production bundle to dist/
```

## Documentation
- [Game Design Document](docs/GDD.md)
- [Development Roadmap](docs/ROADMAP.md)
- [Localization Plan](docs/LOCALIZATION.md)
- [Technical Decisions](docs/TECH_DECISIONS.md)
- [Current Checkpoint](docs/CHECKPOINT.md)
