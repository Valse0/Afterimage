import type {
  Action,
  ChannelId,
  GameSnapshot,
  LevelDef,
  Pos,
  ShadowEntity,
  SwapEndpoint,
  TileDef,
} from './types.ts';

export const CHANNELS: ChannelId[] = ['amber', 'cyan', 'violet'];

export function posKey(p: Pos): string {
  return `${p.x},${p.y}`;
}

export function samePos(a: Pos | null | undefined, b: Pos | null | undefined): boolean {
  return !!a && !!b && a.x === b.x && a.y === b.y;
}

export function manhattan(a: Pos, b: Pos): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function inBounds(level: LevelDef, p: Pos): boolean {
  return p.x >= 0 && p.y >= 0 && p.x < level.width && p.y < level.height;
}

export function getTile(level: LevelDef, p: Pos): TileDef | null {
  if (!inBounds(level, p)) return null;
  return level.tiles[p.y][p.x];
}

export function computeEchoPos(level: LevelDef, history: Pos[], turn: number): Pos | null {
  if (level.echoDelay <= 0) return null;
  const idx = turn - level.echoDelay;
  if (idx < 0 || idx >= history.length) return null;
  return { ...history[idx] };
}

/** Preview the echo's next N upcoming positions (for crystal-clear visual prediction) */
export function getEchoPreview(
  level: LevelDef,
  snapshot: GameSnapshot,
  maxSteps = 4
): Array<{ pos: Pos; inTurns: number; isWarp: boolean }> {
  if (level.echoDelay <= 0) return [];
  const out: Array<{ pos: Pos; inTurns: number; isWarp: boolean }> = [];
  let prev = snapshot.echo;
  for (let step = 1; step <= maxSteps; step++) {
    const idx = snapshot.turn + step - level.echoDelay;
    if (idx < 0 || idx >= snapshot.history.length) continue;
    const next = snapshot.history[idx];
    const isWarp = prev ? manhattan(prev, next) > 1 : false;
    out.push({ pos: { ...next }, inTurns: step, isWarp });
    prev = next;
  }
  return out;
}

export function isPlateActive(
  tile: TileDef,
  p: Pos,
  player: Pos,
  echo: Pos | null,
  shadows: ShadowEntity[]
): boolean {
  const hasTwin = shadows.some((s) => s.kind === 'twin' && samePos(s.pos, p));
  const hasPlayer = samePos(player, p);
  const hasEcho = !!echo && samePos(echo, p);

  switch (tile.kind) {
    case 'plate':
      return hasPlayer || hasEcho || hasTwin;
    case 'echo_plate':
      return hasEcho;
    case 'shadow_plate':
      return hasTwin;
    default:
      return false;
  }
}

export function evaluateWorld(
  level: LevelDef,
  player: Pos,
  echo: Pos | null,
  shadows: ShadowEntity[]
): { channels: Record<ChannelId, boolean>; exitOpen: boolean; activePlates: string[] } {
  const plateCounts: Record<ChannelId, number> = { amber: 0, cyan: 0, violet: 0 };
  const pressedCounts: Record<ChannelId, number> = { amber: 0, cyan: 0, violet: 0 };
  const activePlates: string[] = [];

  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const tile = level.tiles[y][x];
      if (tile.kind === 'plate' || tile.kind === 'echo_plate' || tile.kind === 'shadow_plate') {
        const ch = tile.channel ?? 'amber';
        plateCounts[ch]++;
        if (isPlateActive(tile, { x, y }, player, echo, shadows)) {
          pressedCounts[ch]++;
          activePlates.push(posKey({ x, y }));
        }
      }
    }
  }

  const channels: Record<ChannelId, boolean> = {
    amber: plateCounts.amber === 0 || pressedCounts.amber === plateCounts.amber,
    cyan: plateCounts.cyan === 0 || pressedCounts.cyan === plateCounts.cyan,
    violet: plateCounts.violet === 0 || pressedCounts.violet === plateCounts.violet,
  };

  // If a channel has zero plates, consider it satisfied (no gates should depend on it anyway).
  const exitOpen = !level.exitChannel || channels[level.exitChannel];

  return { channels, exitOpen, activePlates };
}

export function createInitialSnapshot(level: LevelDef): GameSnapshot {
  const player = { ...level.start };
  const shadows = level.shadows.map((s) => ({ id: s.id, kind: s.kind, pos: { ...s.pos } }));
  const history = [{ ...player }];
  const echo = computeEchoPos(level, history, 0);
  const { channels, exitOpen, activePlates } = evaluateWorld(level, player, echo, shadows);

  return {
    turn: 0,
    player,
    history,
    echo,
    shadows,
    channels,
    exitOpen,
    won: false,
    lastAction: null,
    echoWarped: false,
    activePlates,
  };
}

/** True if a tile can currently be walked onto by the Player */
export function isWalkable(
  level: LevelDef,
  snapshot: GameSnapshot,
  p: Pos
): boolean {
  const tile = getTile(level, p);
  if (!tile) return false;
  if (tile.kind === 'void' || tile.kind === 'wall') return false;

  // Chasm gap is walkable ONLY if a shadow bridge currently covers it
  if (tile.kind === 'gap') {
    const hasBridge = snapshot.shadows.some((s) => s.kind === 'bridge' && samePos(s.pos, p));
    if (!hasBridge) return false;
  }

  // Gate tile is walkable ONLY if its channel is active
  if (tile.kind === 'gate') {
    const ch = tile.channel ?? 'amber';
    if (!snapshot.channels[ch]) return false;
  }

  // Exit tile is walkable only when exitOpen
  if (tile.kind === 'exit' && !snapshot.exitOpen) return false;

  // Solid Shadow Twin occupies its tile (cannot walk through it; swap instead!)
  const hasTwin = snapshot.shadows.some((s) => s.kind === 'twin' && samePos(s.pos, p));
  if (hasTwin) return false;

  return true;
}

/** Return all swappable endpoints currently on the board */
export function getSwapEndpoints(level: LevelDef, snapshot: GameSnapshot): SwapEndpoint[] {
  const endpoints: SwapEndpoint[] = [
    { id: 'player', kind: 'player', pos: { ...snapshot.player } },
  ];

  for (const s of snapshot.shadows) {
    endpoints.push({
      id: s.id,
      kind: s.kind,
      pos: { ...s.pos },
    });
  }

  // Empty anchors (anchors not currently occupied by player or any shadow)
  for (const a of level.anchors) {
    const occupiedByPlayer = samePos(snapshot.player, a.pos);
    const occupiedByShadow = snapshot.shadows.some((s) => samePos(s.pos, a.pos));
    if (!occupiedByPlayer && !occupiedByShadow) {
      endpoints.push({
        id: a.id,
        kind: 'anchor',
        pos: { ...a.pos },
        accepts: a.accepts,
      });
    }
  }

  return endpoints;
}

/** Rules determining whether two swap endpoints can exchange places */
export function canSwapPair(
  level: LevelDef,
  snapshot: GameSnapshot,
  a: SwapEndpoint,
  b: SwapEndpoint
): boolean {
  if (a.id === b.id) return false;

  const pair = [a.kind, b.kind].sort().join('+');

  // Cannot swap player with empty anchor (would be teleporting for free without a shadow!)
  if (pair === 'anchor+player') return false;
  // Cannot swap two empty anchors
  if (pair === 'anchor+anchor') return false;
  // Cannot swap player with a flat shadow bridge
  if (pair === 'bridge+player') return false;

  // Helper: check if a position is a gap
  const isGap = (p: Pos) => getTile(level, p)?.kind === 'gap';

  // Helper: check if a shadow twin can safely stand on a tile
  const canTwinStandOn = (p: Pos) => {
    const t = getTile(level, p);
    if (!t || t.kind === 'void' || t.kind === 'wall' || t.kind === 'gap') return false;
    if (t.kind === 'exit') return false;
    return true;
  };

  // Player <-> Twin swap: both swap positions cleanly!
  // Neither can stand in a gap/wall/void (already guaranteed for player and twin).
  if (pair === 'player+twin') {
    return canTwinStandOn(a.pos) && canTwinStandOn(b.pos);
  }

  // Twin <-> Twin swap: allowed (repositioning? rarely useful, allowed if distinct)
  if (pair === 'twin+twin') {
    return false;
  }

  // Bridge <-> Bridge swap: both already bridges, no-op
  if (pair === 'bridge+bridge') {
    return false;
  }

  // Shadow (Twin or Bridge) <-> Empty Anchor swap
  if (a.kind === 'anchor' || b.kind === 'anchor') {
    const anchor = a.kind === 'anchor' ? a : b;
    const shadow = a.kind === 'anchor' ? b : a;
    if (anchor.accepts && anchor.accepts !== 'any' && anchor.accepts !== shadow.kind) {
      return false;
    }
    if (shadow.kind === 'twin' && !canTwinStandOn(anchor.pos)) {
      return false;
    }
    // Bridge can sit on gap or floor anchor
    if (shadow.kind === 'bridge') {
      // Don't pull a bridge out from under the player or echo!
      if (isGap(shadow.pos)) {
        if (samePos(snapshot.player, shadow.pos)) return false;
        if (snapshot.echo && samePos(snapshot.echo, shadow.pos)) return false;
      }
      const anchorTile = getTile(level, anchor.pos);
      if (!anchorTile || anchorTile.kind === 'void' || anchorTile.kind === 'wall') return false;
    }
    return true;
  }

  // Twin <-> Bridge swap: swaps shadow twin and bridge!
  // Only valid if bridge is NOT over a gap (since twin cannot fall into gap) and player isn't on gap.
  if (pair === 'bridge+twin') {
    const bridge = a.kind === 'bridge' ? a : b;
    const twin = a.kind === 'twin' ? a : b;
    if (isGap(bridge.pos)) return false;
    if (!canTwinStandOn(bridge.pos)) return false;
    if (samePos(snapshot.player, bridge.pos)) return false;
    const twinTile = getTile(level, twin.pos);
    if (!twinTile || twinTile.kind === 'void' || twinTile.kind === 'wall') return false;
    return true;
  }

  return false;
}

/** Return all valid swap targets for a given endpoint ID */
export function getValidSwapTargets(
  level: LevelDef,
  snapshot: GameSnapshot,
  selectedId: string
): SwapEndpoint[] {
  const endpoints = getSwapEndpoints(level, snapshot);
  const selected = endpoints.find((e) => e.id === selectedId);
  if (!selected) return [];
  return endpoints.filter((e) => canSwapPair(level, snapshot, selected, e));
}

/** Check if a given action is legal from the current state */
export function isActionLegal(
  level: LevelDef,
  snapshot: GameSnapshot,
  action: Action
): boolean {
  if (snapshot.won) return false;

  if (action.type === 'wait') return true;

  if (action.type === 'move') {
    if (manhattan(snapshot.player, action.to) !== 1) return false;
    return isWalkable(level, snapshot, action.to);
  }

  if (action.type === 'swap') {
    const endpoints = getSwapEndpoints(level, snapshot);
    const a = endpoints.find((e) => e.id === action.fromId);
    const b = endpoints.find((e) => e.id === action.toId);
    if (!a || !b) return false;
    return canSwapPair(level, snapshot, a, b);
  }

  return false;
}

/** Pure, deterministic state transition. Returns a new GameSnapshot (or null if illegal). */
export function applyAction(
  level: LevelDef,
  snapshot: GameSnapshot,
  action: Action
): GameSnapshot | null {
  if (!isActionLegal(level, snapshot, action)) return null;

  let nextPlayer = { ...snapshot.player };
  const nextShadows: ShadowEntity[] = snapshot.shadows.map((s) => ({
    ...s,
    pos: { ...s.pos },
  }));

  if (action.type === 'move') {
    nextPlayer = { ...action.to };
  } else if (action.type === 'swap') {
    const endpoints = getSwapEndpoints(level, snapshot);
    const a = endpoints.find((e) => e.id === action.fromId)!;
    const b = endpoints.find((e) => e.id === action.toId)!;

    // Swap positions
    const posA = { ...a.pos };
    const posB = { ...b.pos };

    const applyPos = (ep: SwapEndpoint, newPos: Pos) => {
      if (ep.kind === 'player') {
        nextPlayer = newPos;
      } else if (ep.kind === 'twin' || ep.kind === 'bridge') {
        const target = nextShadows.find((s) => s.id === ep.id);
        if (target) target.pos = newPos;
      }
      // Anchors are static level definitions — when a shadow moves off an anchor, the anchor becomes free again.
    };

    applyPos(a, posB);
    applyPos(b, posA);
  }

  const nextTurn = snapshot.turn + 1;
  const nextHistory = [...snapshot.history, { ...nextPlayer }];
  const nextEcho = computeEchoPos(level, nextHistory, nextTurn);
  const echoWarped =
    !!snapshot.echo && !!nextEcho && manhattan(snapshot.echo, nextEcho) > 1;

  const { channels, exitOpen, activePlates } = evaluateWorld(
    level,
    nextPlayer,
    nextEcho,
    nextShadows
  );

  // Check if player stands on open exit portal (or if they stepped onto exit and plates closed? We check current state!)
  const won = samePos(nextPlayer, level.exit) && exitOpen;

  return {
    turn: nextTurn,
    player: nextPlayer,
    history: nextHistory,
    echo: nextEcho,
    shadows: nextShadows,
    channels,
    exitOpen,
    won,
    lastAction: action,
    echoWarped,
    activePlates,
  };
}

/** BFS shortest walkable path from player's current position to destination (for tap-to-move) */
export function findPath(
  level: LevelDef,
  snapshot: GameSnapshot,
  target: Pos
): Pos[] | null {
  if (samePos(snapshot.player, target)) return [];
  if (!isWalkable(level, snapshot, target)) return null;

  const visited = new Set<string>([posKey(snapshot.player)]);
  const queue: Array<{ pos: Pos; path: Pos[] }> = [{ pos: snapshot.player, path: [] }];
  const dirs = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const d of dirs) {
      const next = { x: cur.pos.x + d.x, y: cur.pos.y + d.y };
      const key = posKey(next);
      if (visited.has(key)) continue;
      if (!isWalkable(level, snapshot, next)) continue;
      const newPath = [...cur.path, next];
      if (samePos(next, target)) return newPath;
      visited.add(key);
      queue.push({ pos: next, path: newPath });
    }
  }

  return null;
}

/** List all legal actions from the current snapshot */
export function listLegalActions(level: LevelDef, snapshot: GameSnapshot): Action[] {
  if (snapshot.won) return [];
  const actions: Action[] = [];

  // Moves
  const dirs = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];
  for (const d of dirs) {
    const to = { x: snapshot.player.x + d.x, y: snapshot.player.y + d.y };
    if (isWalkable(level, snapshot, to)) {
      actions.push({ type: 'move', to });
    }
  }

  // Wait (only meaningful if Delay Room echo is enabled!)
  if (level.echoDelay > 0) {
    actions.push({ type: 'wait' });
  }

  // Swaps (canonical unordered pairs so we don't duplicate a<->b and b<->a)
  const endpoints = getSwapEndpoints(level, snapshot);
  for (let i = 0; i < endpoints.length; i++) {
    for (let j = i + 1; j < endpoints.length; j++) {
      if (canSwapPair(level, snapshot, endpoints[i], endpoints[j])) {
        actions.push({ type: 'swap', fromId: endpoints[i].id, toId: endpoints[j].id });
      }
    }
  }

  return actions;
}
