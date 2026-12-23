export type RegionId = 'delay_temple' | 'shadow_observatory' | 'twilight_sanctum';

export type Locale = 'tr' | 'en' | 'es-419';

export interface Pos {
  x: number;
  y: number;
}

export type TileKind =
  | 'void'          // Empty air around island
  | 'floor'         // Walkable stone tile
  | 'wall'          // Raised stone pillar / ruin wall (blocks movement)
  | 'gap'           // Chasm inside island (impassable unless a shadow bridge is placed here!)
  | 'plate'         // Standard pressure plate (Player, Echo, or Shadow Twin)
  | 'echo_plate'    // Cyan hourglass plate (Echo ONLY!)
  | 'shadow_plate'  // Deep indigo/gold moon plate (Shadow Twin ONLY!)
  | 'gate'          // Retractable archway gate linked to a channel
  | 'exit';         // Exit portal tile (opens when exitChannel is satisfied, or always open if no exitChannel)

export type ChannelId = 'amber' | 'cyan' | 'violet';

export interface TileDef {
  kind: TileKind;
  channel?: ChannelId;  // For plates & gates: which channel links them
  elev?: number;        // Optional visual elevation offset (default 0)
  decor?: 'lantern' | 'pillar_short' | 'moss' | 'sundial' | 'gear_inlay' | 'rune';
}

export type ShadowKind =
  | 'twin'    // Dark hooded shadow twin: weighs plates (standard + moon), swaps with Player, Twin, or Anchor
  | 'bridge'; // Obsidian shadow slab: makes gap walkable, swaps with Bridge or Anchor (or gap/floor anchor)

export interface ShadowEntityDef {
  id: string;
  kind: ShadowKind;
  pos: Pos;
}

export interface ShadowEntity {
  id: string;
  kind: ShadowKind;
  pos: Pos;
}

export interface AnchorDef {
  id: string;
  pos: Pos;
  /** Which shadow kinds can be swapped onto this anchor */
  accepts: 'any' | 'twin' | 'bridge';
}

export interface LevelDef {
  id: string;
  number: number;
  region: RegionId;
  titleKey: string;
  subtitleKey: string;
  hintKeys: [string, string, string];
  /** Optional short onboarding badge key shown cleanly as diegetic callout */
  teachKey?: string;
  /** Width (x) and height (y) of grid */
  width: number;
  height: number;
  /** Turn delay before Time Echo replays player positions. 0 = Echo disabled (pure Shadow Swap). */
  echoDelay: number;
  /** Player spawn position */
  start: Pos;
  /** Exit portal position */
  exit: Pos;
  /** Optional channel that unlocks the exit portal itself (in addition to gate tiles) */
  exitChannel?: ChannelId;
  /** Grid rows, length = height, each row length = width */
  tiles: TileDef[][];
  /** Interactive shadow entities (Shadow Twin or Shadow Bridge) */
  shadows: ShadowEntityDef[];
  /** Empty shadow anchor sockets that accept swapped shadows */
  anchors: AnchorDef[];
  /** Expected par turns (computed & verified by scripts/verify-levels.ts) */
  par: number;
  /** Optional tile/entity hint coordinates for Hint Layer 1 */
  hintTarget?: Pos;
}

export type Action =
  | { type: 'move'; to: Pos }
  | { type: 'wait' }
  | { type: 'swap'; fromId: string; toId: string };
  // For swap: fromId/toId can be 'player', a shadow entity id, or an anchor id!

export interface GameSnapshot {
  turn: number;
  player: Pos;
  /** Complete history of player positions at each turn index [0..turn] */
  history: Pos[];
  /** Active echo position (null if delay === 0 or turn < echoDelay) */
  echo: Pos | null;
  shadows: ShadowEntity[];
  /** Channel active map (true = all plates on that channel are pressed) */
  channels: Record<ChannelId, boolean>;
  /** True if player stepped onto an open exit portal */
  won: boolean;
  /** True if exit portal is unlocked */
  exitOpen: boolean;
  /** Last action taken to reach this snapshot (useful for animation) */
  lastAction: Action | null;
  /** Last echo warp flag (true if echo jumped > 1 Manhattan tile from previous turn) */
  echoWarped: boolean;
  /** Active plate positions currently held down */
  activePlates: string[];
}

export interface SwapEndpoint {
  id: string;
  kind: 'player' | 'twin' | 'bridge' | 'anchor';
  pos: Pos;
  accepts?: 'any' | 'twin' | 'bridge';
}
