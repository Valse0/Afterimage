import type { RegionId } from '../core/types.ts';

export interface RegionPalette {
  id: RegionId;
  nameKey: string;
  descKey: string;
  /** CSS & sky dome gradient colors */
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  fogColor: string;
  fogDensity: number;
  /** Lighting */
  ambientColor: string;
  ambientIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPos: [number, number, number];
  rimColor: string;
  rimIntensity: number;
  /** Materials */
  tileLight: string;
  tileDark: string;
  tileSide: string;
  wallTop: string;
  wallSide: string;
  trimColor: string;
  accentGlow: string;
  portalColor: string;
  portalInner: string;
  /** Cloud / mist & background silhouettes */
  cloudColor: string;
  moonColor: string;
  moonVisible: boolean;
  /** Ambient synth root frequency (Hz) */
  musicRoot: number;
  musicMode: 'dorian' | 'minor' | 'lydian';
  uiAccent: string;
}

export const REGIONS: Record<RegionId, RegionPalette> = {
  // Inspired by photo-1.jpg: Twilight indigo ruins, teal portals, amber lanterns, brass armillary sphere
  delay_temple: {
    id: 'delay_temple',
    nameKey: 'region.delay_temple.name',
    descKey: 'region.delay_temple.desc',
    skyTop: '#161634',
    skyMid: '#2a2858',
    skyBottom: '#423b6e',
    fogColor: '#2c2957',
    fogDensity: 0.014,
    ambientColor: '#8d93d6',
    ambientIntensity: 0.65,
    hemiSky: '#7e8dd4',
    hemiGround: '#24213e',
    hemiIntensity: 0.72,
    sunColor: '#ffe0b3',
    sunIntensity: 1.55,
    sunPos: [-9, 14, 7],
    rimColor: '#48d6cf',
    rimIntensity: 0.9,
    tileLight: '#b8bdd4',
    tileDark: '#7b80a6',
    tileSide: '#3a3c5c',
    wallTop: '#5b5e82',
    wallSide: '#2c2f4a',
    trimColor: '#c9a15a',
    accentGlow: '#48e1da',
    portalColor: '#278f98',
    portalInner: '#6ef6e7',
    cloudColor: '#3f396d',
    moonColor: '#d9dcff',
    moonVisible: true,
    musicRoot: 220, // A3
    musicMode: 'dorian',
    uiAccent: '#56e2d9',
  },

  // Inspired by photo-2.jpg: Astral clockwork slate & antique brass observatory above violet clouds
  shadow_observatory: {
    id: 'shadow_observatory',
    nameKey: 'region.shadow_observatory.name',
    descKey: 'region.shadow_observatory.desc',
    skyTop: '#1d1836',
    skyMid: '#372b58',
    skyBottom: '#5a436e',
    fogColor: '#3b2e5a',
    fogDensity: 0.013,
    ambientColor: '#c2a6dc',
    ambientIntensity: 0.62,
    hemiSky: '#9a82c9',
    hemiGround: '#2a223b',
    hemiIntensity: 0.7,
    sunColor: '#ffd185',
    sunIntensity: 1.65,
    sunPos: [10, 15, 6],
    rimColor: '#ffbe5c',
    rimIntensity: 0.95,
    tileLight: '#6f7c9e',
    tileDark: '#4f5878',
    tileSide: '#2d3247',
    wallTop: '#4c5373',
    wallSide: '#25283a',
    trimColor: '#d7a955',
    accentGlow: '#ffcf6e',
    portalColor: '#b3863d',
    portalInner: '#ffe08a',
    cloudColor: '#56416d',
    moonColor: '#ffdfb0',
    moonVisible: false,
    musicRoot: 196, // G3
    musicMode: 'minor',
    uiAccent: '#f2c15c',
  },

  // Inspired by photo-3.jpg: Dreamy lavender-peach sunset sanctum, giant pale moon, distant clock tower
  twilight_sanctum: {
    id: 'twilight_sanctum',
    nameKey: 'region.twilight_sanctum.name',
    descKey: 'region.twilight_sanctum.desc',
    skyTop: '#645c96',
    skyMid: '#9a7fa9',
    skyBottom: '#f2ba96',
    fogColor: '#b290aa',
    fogDensity: 0.012,
    ambientColor: '#f7d8cc',
    ambientIntensity: 0.72,
    hemiSky: '#d9c4f0',
    hemiGround: '#755c78',
    hemiIntensity: 0.78,
    sunColor: '#ffe3bc',
    sunIntensity: 1.7,
    sunPos: [-11, 13, 8],
    rimColor: '#6de6ff',
    rimIntensity: 0.85,
    tileLight: '#ebd6c9',
    tileDark: '#cbb2b6',
    tileSide: '#6d5e7a',
    wallTop: '#c4abae',
    wallSide: '#695975',
    trimColor: '#e8b95f',
    accentGlow: '#ffd878',
    portalColor: '#d6a449',
    portalInner: '#fff0ad',
    cloudColor: '#e5b8aa',
    moonColor: '#ffead6',
    moonVisible: true,
    musicRoot: 261.63, // C4
    musicMode: 'lydian',
    uiAccent: '#ffd16d',
  },
};

export const REGION_ORDER: RegionId[] = [
  'delay_temple',
  'shadow_observatory',
  'twilight_sanctum',
];
