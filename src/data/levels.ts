import type {
  AnchorDef,
  ChannelId,
  LevelDef,
  Pos,
  RegionId,
  ShadowEntityDef,
  TileDef,
} from '../core/types.ts';

interface RawLevelSpec {
  id: string;
  number: number;
  region: RegionId;
  echoDelay: number;
  exitChannel?: ChannelId;
  teachKey?: string;
  map: string[];
  shadows?: ShadowEntityDef[];
  anchors?: AnchorDef[];
  par?: number;
  hintTarget?: Pos;
  decors?: Array<{ x: number; y: number; decor: TileDef['decor'] }>;
}

function parseMap(raw: RawLevelSpec): LevelDef {
  const height = raw.map.length;
  const width = raw.map[0].length;
  let start: Pos = { x: 0, y: 0 };
  let exit: Pos = { x: width - 1, y: height - 1 };

  const tiles: TileDef[][] = [];
  for (let y = 0; y < height; y++) {
    const row: TileDef[] = [];
    const line = raw.map[y];
    if (line.length !== width) {
      throw new Error(`Level ${raw.id} row ${y} length mismatch: expected ${width}, got ${line.length}`);
    }
    for (let x = 0; x < width; x++) {
      const ch = line[x];
      let tile: TileDef = { kind: 'floor' };
      switch (ch) {
        case '.': tile = { kind: 'void' }; break;
        case '_': tile = { kind: 'floor' }; break;
        case '#': tile = { kind: 'wall' }; break;
        case '~': tile = { kind: 'gap' }; break;
        case 'S':
          tile = { kind: 'floor' };
          start = { x, y };
          break;
        case 'E':
          tile = { kind: 'exit' };
          exit = { x, y };
          break;
        case 'p':
          tile = { kind: 'plate', channel: 'amber' };
          break;
        case 'g':
          tile = { kind: 'gate', channel: 'amber' };
          break;
        case 'h':
          tile = { kind: 'echo_plate', channel: 'cyan' };
          break;
        case 'c':
          tile = { kind: 'gate', channel: 'cyan' };
          break;
        case 'm':
          tile = { kind: 'shadow_plate', channel: 'violet' };
          break;
        case 'v':
          tile = { kind: 'gate', channel: 'violet' };
          break;
        default:
          throw new Error(`Unknown tile char '${ch}' in level ${raw.id}`);
      }
      row.push(tile);
    }
    tiles.push(row);
  }

  if (raw.decors) {
    for (const d of raw.decors) {
      if (tiles[d.y]?.[d.x]) {
        tiles[d.y][d.x].decor = d.decor;
      }
    }
  }

  return {
    id: raw.id,
    number: raw.number,
    region: raw.region,
    titleKey: `lvl.${raw.number}.title`,
    subtitleKey: `lvl.${raw.number}.sub`,
    hintKeys: [
      `lvl.${raw.number}.h1`,
      `lvl.${raw.number}.h2`,
      `lvl.${raw.number}.h3`,
    ],
    teachKey: raw.teachKey,
    width,
    height,
    echoDelay: raw.echoDelay,
    start,
    exit,
    exitChannel: raw.exitChannel,
    tiles,
    shadows: raw.shadows ?? [],
    anchors: raw.anchors ?? [],
    par: raw.par ?? 1,
    hintTarget: raw.hintTarget,
  };
}

const RAW_LEVELS: RawLevelSpec[] = [
  // =========================================================================
  // REGION 1: DELAY TEMPLE (Levels 1-5) — Time Echo Mechanic Only
  // Note: With sliding delay D, echo reaches a plate exactly D turns after player!
  // =========================================================================
  {
    id: 'delay-01',
    number: 1,
    region: 'delay_temple',
    echoDelay: 3,
    exitChannel: 'amber',
    teachKey: 'teach.echo',
    // Straightforward walk across p -> wait 1 -> E (dist(p,E) = 2, wait 1 puts echo right on p!)
    map: [
      '##__#',
      'S_p_E',
      '____#',
      '#___#',
    ],
    hintTarget: { x: 2, y: 1 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 4, y: 0, decor: 'lantern' },
      { x: 0, y: 3, decor: 'moss' },
      { x: 4, y: 2, decor: 'pillar_short' },
    ],
    par: 6,
  },
  {
    id: 'delay-02',
    number: 2,
    region: 'delay_temple',
    echoDelay: 3,
    exitChannel: 'amber',
    teachKey: 'teach.wait',
    // p at (2,1) opens gate g at (3,2) AND exit E at (4,2) — dist(p,g)=2, dist(p,E)=3!
    map: [
      '##__#',
      'S_p_#',
      '__#gE',
      '#___#',
    ],
    hintTarget: { x: 2, y: 1 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 4, y: 0, decor: 'lantern' },
      { x: 2, y: 2, decor: 'moss' },
    ],
    par: 7,
  },
  {
    id: 'delay-03',
    number: 3,
    region: 'delay_temple',
    echoDelay: 3,
    exitChannel: 'cyan',
    // Introduces cyan hourglass plate h (ONLY Echo can activate!).
    // Player detours to h=(2,0), then walks back to E=(3,2) — dist(h,E) = 3!
    map: [
      '#_h_#',
      'S___#',
      '#_#E#',
      '#___#',
    ],
    hintTarget: { x: 2, y: 0 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 4, y: 0, decor: 'lantern' },
      { x: 2, y: 2, decor: 'sundial' },
    ],
    par: 7,
  },
  {
    id: 'delay-04',
    number: 4,
    region: 'delay_temple',
    echoDelay: 3,
    exitChannel: 'cyan',
    // Two separate seals: amber plate p=(2,0) opens gate g=(4,1), then cyan hourglass h=(4,2) unlocks E=(6,1)!
    // Player must use echo for p->g FIRST, then echo for h->E!
    map: [
      '#_p_##_',
      'S___g_E',
      '#_#_#h_',
      '____#__',
    ],
    hintTarget: { x: 2, y: 0 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 4, y: 0, decor: 'lantern' },
      { x: 2, y: 2, decor: 'moss' },
      { x: 5, y: 0, decor: 'pillar_short' },
    ],
    par: 13,
  },
  {
    id: 'delay-05',
    number: 5,
    region: 'delay_temple',
    echoDelay: 4,
    exitChannel: 'cyan',
    // Grand Delay Temple finale! Delay = 4 turns!
    // Loop around the central pillar: amber p opens gate g, then cyan h opens exit E (dist 4 away!).
    map: [
      '#_p__#_',
      'S__#_g_',
      '_#___#_',
      '_#__h_E',
      '#_____#',
    ],
    hintTarget: { x: 2, y: 0 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 5, y: 0, decor: 'lantern' },
      { x: 3, y: 1, decor: 'sundial' },
      { x: 5, y: 2, decor: 'moss' },
    ],
    par: 11,
  },

  // =========================================================================
  // REGION 2: SHADOW OBSERVATORY (Levels 6-10) — Shadow Swap Only
  // =========================================================================
  {
    id: 'shadow-01',
    number: 6,
    region: 'shadow_observatory',
    echoDelay: 0,
    exitChannel: 'violet',
    teachKey: 'teach.twin',
    map: [
      '#___#',
      'S_m_E',
      '____#',
      '#___#',
    ],
    shadows: [
      { id: 'twin1', kind: 'twin', pos: { x: 2, y: 2 } },
    ],
    anchors: [
      { id: 'a1', pos: { x: 2, y: 1 }, accepts: 'twin' },
    ],
    hintTarget: { x: 2, y: 2 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 4, y: 0, decor: 'lantern' },
      { x: 4, y: 2, decor: 'gear_inlay' },
    ],
    par: 5,
  },
  {
    id: 'shadow-02',
    number: 7,
    region: 'shadow_observatory',
    echoDelay: 0,
    exitChannel: 'amber',
    map: [
      '#__~__#',
      'S_p~__E',
      '#__~__#',
    ],
    shadows: [
      { id: 'twin1', kind: 'twin', pos: { x: 4, y: 1 } },
    ],
    anchors: [],
    hintTarget: { x: 4, y: 1 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 6, y: 0, decor: 'lantern' },
      { x: 0, y: 2, decor: 'gear_inlay' },
      { x: 6, y: 2, decor: 'sundial' },
    ],
    par: 5,
  },
  {
    id: 'shadow-03',
    number: 8,
    region: 'shadow_observatory',
    echoDelay: 0,
    teachKey: 'teach.bridge',
    map: [
      '#__#__#',
      'S__~__E',
      '___#__#',
      '#__#___',
    ],
    shadows: [
      { id: 'br1', kind: 'bridge', pos: { x: 1, y: 2 } },
    ],
    anchors: [
      { id: 'gap1', pos: { x: 3, y: 1 }, accepts: 'bridge' },
      { id: 'slot1', pos: { x: 1, y: 2 }, accepts: 'bridge' },
    ],
    hintTarget: { x: 1, y: 2 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 6, y: 0, decor: 'lantern' },
      { x: 3, y: 0, decor: 'gear_inlay' },
    ],
    par: 7,
  },
  {
    id: 'shadow-04',
    number: 9,
    region: 'shadow_observatory',
    echoDelay: 0,
    exitChannel: 'violet',
    // Bridge the chasm, then swap the Shadow Twin onto the Moon Plate alcove!
    map: [
      '#___#_m#',
      'S_#_~__E',
      '____#__#',
      '#___#___',
    ],
    shadows: [
      { id: 'br1', kind: 'bridge', pos: { x: 2, y: 2 } },
      { id: 'twin1', kind: 'twin', pos: { x: 5, y: 2 } },
    ],
    anchors: [
      { id: 'gap1', pos: { x: 4, y: 1 }, accepts: 'bridge' },
      { id: 'slot1', pos: { x: 2, y: 2 }, accepts: 'bridge' },
      { id: 'm_slot', pos: { x: 6, y: 0 }, accepts: 'twin' },
    ],
    hintTarget: { x: 2, y: 2 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 7, y: 0, decor: 'lantern' },
      { x: 4, y: 0, decor: 'sundial' },
    ],
    par: 5,
  },
  {
    id: 'shadow-05',
    number: 10,
    region: 'shadow_observatory',
    echoDelay: 0,
    exitChannel: 'violet',
    // Both twin seals must be held simultaneously (m opens E, p opens gate g!).
    map: [
      '#__#___#',
      'S__~_p_#',
      '___#___#',
      '#m_#__gE',
    ],
    shadows: [
      { id: 'br1', kind: 'bridge', pos: { x: 2, y: 2 } },
      { id: 'twin1', kind: 'twin', pos: { x: 1, y: 0 } },
      { id: 'twin2', kind: 'twin', pos: { x: 2, y: 0 } },
    ],
    anchors: [
      { id: 'gap1', pos: { x: 3, y: 1 }, accepts: 'bridge' },
      { id: 'slot1', pos: { x: 2, y: 2 }, accepts: 'bridge' },
      { id: 'moon_slot', pos: { x: 1, y: 3 }, accepts: 'twin' },
      { id: 'amb_slot', pos: { x: 5, y: 1 }, accepts: 'twin' },
    ],
    hintTarget: { x: 2, y: 2 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 7, y: 0, decor: 'lantern' },
      { x: 3, y: 0, decor: 'gear_inlay' },
      { x: 3, y: 3, decor: 'sundial' },
    ],
    par: 8,
  },

  // =========================================================================
  // REGION 3: TWILIGHT SANCTUM (Levels 11-15) — Combined Echo + Shadow Swap
  // =========================================================================
  {
    id: 'combo-01',
    number: 11,
    region: 'twilight_sanctum',
    echoDelay: 3,
    exitChannel: 'cyan',
    teachKey: 'teach.combined',
    // Swap across chasm -> step on h -> swap back -> your Echo WARPS across the chasm to press h!
    map: [
      '#__~__#',
      'S_E~_h#',
      '#__~__#',
    ],
    shadows: [
      { id: 'twin1', kind: 'twin', pos: { x: 4, y: 1 } },
    ],
    anchors: [],
    hintTarget: { x: 4, y: 1 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 6, y: 0, decor: 'lantern' },
      { x: 0, y: 2, decor: 'moss' },
    ],
    par: 6,
  },
  {
    id: 'combo-02',
    number: 12,
    region: 'twilight_sanctum',
    echoDelay: 3,
    exitChannel: 'cyan',
    // Twin holds moon plate m (opening gate v), while your echo hits hourglass plate h!
    map: [
      '#___#__#',
      'S_h_~__#',
      '#_m_#__v',
      '#___#__E',
    ],
    shadows: [
      { id: 'twin1', kind: 'twin', pos: { x: 5, y: 1 } },
    ],
    anchors: [
      { id: 'm_anc', pos: { x: 2, y: 2 }, accepts: 'twin' },
    ],
    hintTarget: { x: 2, y: 1 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 7, y: 0, decor: 'lantern' },
      { x: 4, y: 0, decor: 'moss' },
    ],
    par: 10,
  },
  {
    id: 'combo-03',
    number: 13,
    region: 'twilight_sanctum',
    echoDelay: 4,
    exitChannel: 'violet',
    // Bridge the gap, walk past h so your echo triggers cyan gate c, and keep twin on moon plate m!
    map: [
      '#___#__#',
      'S___~_cE',
      '__h_#__#',
      '#m__#__#',
    ],
    shadows: [
      { id: 'br1', kind: 'bridge', pos: { x: 1, y: 2 } },
      { id: 'twin1', kind: 'twin', pos: { x: 5, y: 1 } },
    ],
    anchors: [
      { id: 'gap1', pos: { x: 4, y: 1 }, accepts: 'bridge' },
      { id: 'slot1', pos: { x: 1, y: 2 }, accepts: 'bridge' },
      { id: 'm_anc', pos: { x: 1, y: 3 }, accepts: 'twin' },
    ],
    hintTarget: { x: 1, y: 2 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 7, y: 0, decor: 'lantern' },
      { x: 4, y: 2, decor: 'sundial' },
    ],
    par: 9,
  },
  {
    id: 'combo-04',
    number: 14,
    region: 'twilight_sanctum',
    echoDelay: 4,
    exitChannel: 'cyan',
    // Twin must seal moon plate m (opens gate v) AND your echo must step onto h right as you enter E!
    map: [
      '#__#__#',
      'S__~_h#',
      '#m_#__v',
      '#__#__E',
    ],
    shadows: [
      { id: 'twin1', kind: 'twin', pos: { x: 4, y: 1 } },
      { id: 'twin2', kind: 'twin', pos: { x: 2, y: 0 } },
    ],
    anchors: [
      { id: 'm_anc', pos: { x: 1, y: 2 }, accepts: 'twin' },
    ],
    hintTarget: { x: 1, y: 2 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 6, y: 0, decor: 'lantern' },
      { x: 3, y: 2, decor: 'moss' },
    ],
    par: 7,
  },
  {
    id: 'combo-05',
    number: 15,
    region: 'twilight_sanctum',
    echoDelay: 3,
    exitChannel: 'cyan',
    // Grand Finale: Bridge + Twin + Moon Gate + Cyan Hourglass across the void!
    map: [
      '#__#___#',
      'S__~_h_#',
      '#m_#__vE',
      '#__#___#',
    ],
    shadows: [
      { id: 'br1', kind: 'bridge', pos: { x: 1, y: 1 } },
      { id: 'twin1', kind: 'twin', pos: { x: 4, y: 2 } },
    ],
    anchors: [
      { id: 'gap1', pos: { x: 3, y: 1 }, accepts: 'bridge' },
      { id: 'slot1', pos: { x: 1, y: 1 }, accepts: 'bridge' },
      { id: 'm_anc', pos: { x: 1, y: 2 }, accepts: 'twin' },
    ],
    hintTarget: { x: 1, y: 1 },
    decors: [
      { x: 0, y: 0, decor: 'lantern' },
      { x: 7, y: 0, decor: 'lantern' },
      { x: 3, y: 0, decor: 'sundial' },
      { x: 3, y: 2, decor: 'moss' },
    ],
    par: 7,
  },
];

export const LEVELS: LevelDef[] = RAW_LEVELS.map(parseMap);

export function getLevelById(id: string): LevelDef | undefined {
  return LEVELS.find((l) => l.id === id);
}

export function getLevelsByRegion(region: RegionId): LevelDef[] {
  return LEVELS.filter((l) => l.region === region);
}
