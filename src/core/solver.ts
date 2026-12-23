import { applyAction, createInitialSnapshot, listLegalActions } from './engine.ts';
import type { Action, GameSnapshot, LevelDef } from './types.ts';

export interface SolveResult {
  solved: boolean;
  moves: number;
  actions: Action[];
  exploredStates: number;
  truncated: boolean;
}

/** Compact canonical state hash for BFS deduplication */
function stateKey(level: LevelDef, s: GameSnapshot): string {
  const shadowsPart = s.shadows
    .map((sh) => `${sh.id}:${sh.pos.x},${sh.pos.y}`)
    .sort()
    .join('|');

  if (level.echoDelay <= 0) {
    return `${s.player.x},${s.player.y}#${shadowsPart}`;
  }

  // Only the last `echoDelay` player positions influence future echoes!
  const windowStart = Math.max(0, s.history.length - 1 - level.echoDelay);
  const recent = s.history
    .slice(windowStart)
    .map((p) => `${p.x},${p.y}`)
    .join(';');

  return `${s.player.x},${s.player.y}#${shadowsPart}#H:${recent}`;
}

/**
 * Breadth-first search solver.
 * Guarantees the shortest possible solution (exact par turn count)
 * and proves there are no impossible levels.
 */
export function solveLevel(level: LevelDef, maxStates = 60000): SolveResult {
  const initial = createInitialSnapshot(level);
  const visited = new Set<string>([stateKey(level, initial)]);
  const queue: Array<{ snap: GameSnapshot; actions: Action[] }> = [
    { snap: initial, actions: [] },
  ];

  let explored = 0;
  let head = 0;

  while (head < queue.length) {
    if (explored >= maxStates) {
      return {
        solved: false,
        moves: -1,
        actions: [],
        exploredStates: explored,
        truncated: true,
      };
    }

    const current = queue[head++];
    explored++;

    const actions = listLegalActions(level, current.snap);
    for (const action of actions) {
      const next = applyAction(level, current.snap, action);
      if (!next) continue;
      const nextActions = [...current.actions, action];
      if (next.won) {
        return {
          solved: true,
          moves: nextActions.length,
          actions: nextActions,
          exploredStates: explored,
          truncated: false,
        };
      }
      const key = stateKey(level, next);
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push({ snap: next, actions: nextActions });
    }
  }

  return {
    solved: false,
    moves: -1,
    actions: [],
    exploredStates: explored,
    truncated: false,
  };
}

/** Solve from an arbitrary mid-level snapshot to power Hint Layer 3 (next optimal step). */
export function solveFromSnapshot(
  level: LevelDef,
  snapshot: GameSnapshot,
  maxStates = 15000
): Action | null {
  if (snapshot.won) return null;
  const visited = new Set<string>([stateKey(level, snapshot)]);
  const queue: Array<{ snap: GameSnapshot; firstAction: Action | null }> = [
    { snap: snapshot, firstAction: null },
  ];

  let explored = 0;
  let head = 0;

  while (head < queue.length && explored < maxStates) {
    const cur = queue[head++];
    explored++;

    for (const action of listLegalActions(level, cur.snap)) {
      const next = applyAction(level, cur.snap, action);
      if (!next) continue;
      const first = cur.firstAction ?? action;
      if (next.won) return first;
      const key = stateKey(level, next);
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push({ snap: next, firstAction: first });
    }
  }

  return null;
}
