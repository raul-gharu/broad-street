export type EnemyArchetype = 'brawler' | 'striker' | 'thug' | 'gunman';
export type BossId = 'bandstand' | 'bullring' | 'digbeth';

export type PropKind =
  | 'park_bench'
  | 'cast_iron_bin'
  | 'wood_crate'
  | 'cafe_table'
  | 'street_bollard'
  | 'city_bin'
  | 'market_crate'
  | 'oil_drum'
  | 'wood_pallet'
  | 'brewery_crate'
  | 'alley_bin';

export const PROP_FRAME_INDEX: Record<PropKind, number> = {
  park_bench: 0,
  cast_iron_bin: 2,
  wood_crate: 4,
  cafe_table: 6,
  street_bollard: 8,
  city_bin: 10,
  market_crate: 12,
  oil_drum: 14,
  wood_pallet: 16,
  brewery_crate: 18,
  alley_bin: 20,
};

export interface PropSpawn {
  kind: PropKind;
  x: number;
  y: number;
  drop: 'health' | 'score' | 'none';
}

export interface EnemySpawn {
  type: EnemyArchetype;
  side: 'left' | 'right';
  y: number;
  delayMs: number;
}

export interface ZoneConfig {
  id: string;
  lockX: number; // Camera scrollX lock point (left edge of 960 viewport)
  landmarkHint: string;
  isGunZone?: boolean;
  gunPickupX?: number;
  gunPickupY?: number;
  gunAmmo?: number;
  isBossZone?: boolean;
  waves: EnemySpawn[][];
}

export interface BossSpec {
  id: BossId;
  name: string;
  title: string;
  spriteKey: string;
  portraitKey: string;
  maxHp: number;
  speedX: number;
  speedY: number;
  damage: number;
  accentColor: number;
}

export interface LevelConfig {
  index: number; // 0, 1, 2
  number: 1 | 2 | 3;
  name: string;
  subtitle: string;
  timeOfDay: string;
  worldWidth: number;
  bgKey: string;
  atmosphere: 'golden_dust' | 'rain' | 'digbeth_neon';
  musicTrack: 0 | 1 | 2;
  // Street plane palette matched to the Birmingham location
  floorTopColor: number;
  floorBottomColor: number;
  curbColor: number;
  curbHighlight: number;
  laneLineColor: number;
  gradeTint: number;
  gradeAlpha: number;
  focusGradeTint: number;
  accentHex: string;
  boss: BossSpec;
  props: PropSpawn[];
  zones: ZoneConfig[];
}

export const LEVELS: readonly LevelConfig[] = [
  {
    index: 0,
    number: 1,
    name: 'HANDSWORTH PARK',
    subtitle: 'Grove Lane Gates to the Victorian Bandstand',
    timeOfDay: 'LATE GOLDEN HOUR',
    worldWidth: 3200,
    bgKey: 'bg_level1_handsworth',
    atmosphere: 'golden_dust',
    musicTrack: 0,
    floorTopColor: 0x626b6e,
    floorBottomColor: 0x3b484e,
    curbColor: 0xa69478,
    curbHighlight: 0xd8c29a,
    laneLineColor: 0x877f70,
    gradeTint: 0xffa63d,
    gradeAlpha: 0.12,
    focusGradeTint: 0xff5a2a,
    accentHex: '#f5a623',
    boss: {
      id: 'bandstand',
      name: 'GARETH "IRON" VANCE',
      title: 'BANDSTAND HEAVY BRAWLER',
      spriteKey: 'boss_bandstand',
      portraitKey: 'portrait_boss1',
      maxHp: 320,
      speedX: 148,
      speedY: 108,
      damage: 20,
      accentColor: 0xf5a623,
    },
    props: [
      { kind: 'park_bench', x: 460, y: 374, drop: 'score' },
      { kind: 'cast_iron_bin', x: 790, y: 468, drop: 'health' },
      { kind: 'wood_crate', x: 1240, y: 392, drop: 'score' },
      { kind: 'park_bench', x: 1580, y: 472, drop: 'health' },
      { kind: 'wood_crate', x: 2040, y: 378, drop: 'score' },
      { kind: 'cast_iron_bin', x: 2420, y: 466, drop: 'health' },
      { kind: 'wood_crate', x: 2760, y: 382, drop: 'health' },
    ],
    zones: [
      {
        id: 'l1-z1',
        lockX: 140,
        landmarkHint: 'GROVE LANE GATES',
        waves: [
          [
            { type: 'brawler', side: 'right', y: 400, delayMs: 0 },
            { type: 'brawler', side: 'right', y: 460, delayMs: 300 },
            { type: 'striker', side: 'left', y: 425, delayMs: 600 },
          ],
          [
            { type: 'brawler', side: 'right', y: 385, delayMs: 200 },
            { type: 'striker', side: 'right', y: 468, delayMs: 450 },
          ],
        ],
      },
      {
        id: 'l1-z2',
        lockX: 980,
        landmarkHint: 'BROAD WALK & BOATING LAKE',
        waves: [
          [
            { type: 'thug', side: 'right', y: 405, delayMs: 0 },
            { type: 'brawler', side: 'left', y: 455, delayMs: 250 },
            { type: 'striker', side: 'right', y: 472, delayMs: 550 },
          ],
          [
            { type: 'thug', side: 'left', y: 392, delayMs: 150 },
            { type: 'brawler', side: 'right', y: 430, delayMs: 350 },
            { type: 'striker', side: 'right', y: 478, delayMs: 650 },
          ],
        ],
      },
      {
        id: 'l1-z3',
        lockX: 1740,
        landmarkHint: 'FOUNTAIN CANOPY — GUN-FU SET-PIECE',
        isGunZone: true,
        gunPickupX: 1900,
        gunPickupY: 425,
        gunAmmo: 12,
        waves: [
          [
            { type: 'gunman', side: 'right', y: 395, delayMs: 150 },
            { type: 'gunman', side: 'right', y: 465, delayMs: 400 },
            { type: 'brawler', side: 'right', y: 430, delayMs: 650 },
          ],
          [
            { type: 'gunman', side: 'right', y: 388, delayMs: 200 },
            { type: 'striker', side: 'left', y: 456, delayMs: 400 },
            { type: 'gunman', side: 'right', y: 472, delayMs: 700 },
          ],
        ],
      },
      {
        id: 'l1-boss',
        lockX: 2240,
        landmarkHint: 'VICTORIAN OCTAGONAL BANDSTAND',
        isBossZone: true,
        waves: [
          [{ type: 'brawler', side: 'right', y: 468, delayMs: 350 }],
        ],
      },
    ],
  },
  {
    index: 1,
    number: 2,
    name: 'THE BULLRING',
    subtitle: 'The Guardian Bull to St Martin\'s Square & Selfridges',
    timeOfDay: 'RAIN-SLICKED DUSK',
    worldWidth: 3400,
    bgKey: 'bg_level2_bullring',
    atmosphere: 'rain',
    musicTrack: 1,
    floorTopColor: 0x3b4868,
    floorBottomColor: 0x1d2540,
    curbColor: 0x8294b4,
    curbHighlight: 0xc8daf4,
    laneLineColor: 0x54668c,
    gradeTint: 0x2d6bff,
    gradeAlpha: 0.14,
    focusGradeTint: 0xd93870,
    accentHex: '#4ea8ff',
    boss: {
      id: 'bullring',
      name: 'KIRA "COBALT" SHAW',
      title: 'ST MARTIN\'S DUAL-BLADE ENFORCER',
      spriteKey: 'boss_bullring',
      portraitKey: 'portrait_boss2',
      maxHp: 370,
      speedX: 206,
      speedY: 144,
      damage: 18,
      accentColor: 0x4ea8ff,
    },
    props: [
      { kind: 'cafe_table', x: 480, y: 382, drop: 'score' },
      { kind: 'street_bollard', x: 820, y: 468, drop: 'score' },
      { kind: 'city_bin', x: 1260, y: 384, drop: 'health' },
      { kind: 'market_crate', x: 1620, y: 472, drop: 'health' },
      { kind: 'cafe_table', x: 2080, y: 380, drop: 'score' },
      { kind: 'market_crate', x: 2490, y: 468, drop: 'health' },
      { kind: 'city_bin', x: 2920, y: 386, drop: 'health' },
    ],
    zones: [
      {
        id: 'l2-z1',
        lockX: 160,
        landmarkHint: 'WEST MALL & THE GUARDIAN BULL',
        waves: [
          [
            { type: 'striker', side: 'right', y: 396, delayMs: 0 },
            { type: 'brawler', side: 'right', y: 460, delayMs: 250 },
            { type: 'thug', side: 'left', y: 425, delayMs: 550 },
          ],
          [
            { type: 'striker', side: 'left', y: 392, delayMs: 200 },
            { type: 'striker', side: 'right', y: 444, delayMs: 400 },
            { type: 'thug', side: 'right', y: 476, delayMs: 650 },
          ],
        ],
      },
      {
        id: 'l2-z2',
        lockX: 1060,
        landmarkHint: 'SKYPLANE PLAZA & ROTUNDA VIEW',
        waves: [
          [
            { type: 'thug', side: 'right', y: 394, delayMs: 0 },
            { type: 'thug', side: 'left', y: 464, delayMs: 280 },
            { type: 'striker', side: 'right', y: 428, delayMs: 520 },
          ],
          [
            { type: 'brawler', side: 'right', y: 386, delayMs: 150 },
            { type: 'striker', side: 'left', y: 442, delayMs: 360 },
            { type: 'thug', side: 'right', y: 476, delayMs: 620 },
          ],
        ],
      },
      {
        id: 'l2-z3',
        lockX: 1860,
        landmarkHint: 'PARAMETRIC BRIDGE — GUN-FU AMBUSH',
        isGunZone: true,
        gunPickupX: 2020,
        gunPickupY: 426,
        gunAmmo: 14,
        waves: [
          [
            { type: 'gunman', side: 'right', y: 388, delayMs: 120 },
            { type: 'gunman', side: 'right', y: 468, delayMs: 360 },
            { type: 'striker', side: 'right', y: 428, delayMs: 600 },
          ],
          [
            { type: 'gunman', side: 'right', y: 395, delayMs: 180 },
            { type: 'gunman', side: 'left', y: 458, delayMs: 420 },
            { type: 'thug', side: 'right', y: 432, delayMs: 700 },
          ],
        ],
      },
      {
        id: 'l2-boss',
        lockX: 2440,
        landmarkHint: 'ST MARTIN\'S SQUARE & SELFRIDGES',
        isBossZone: true,
        waves: [
          [{ type: 'striker', side: 'right', y: 470, delayMs: 400 }],
        ],
      },
    ],
  },
  {
    index: 2,
    number: 3,
    name: 'DIGBETH',
    subtitle: 'Bordesley Viaduct to the Custard Factory Courtyard',
    timeOfDay: 'GRITTY MIDNIGHT',
    worldWidth: 3600,
    bgKey: 'bg_level3_digbeth',
    atmosphere: 'digbeth_neon',
    musicTrack: 2,
    floorTopColor: 0x35323e,
    floorBottomColor: 0x1a1822,
    curbColor: 0x6b535e,
    curbHighlight: 0xc27b56,
    laneLineColor: 0x524658,
    gradeTint: 0xd9368b,
    gradeAlpha: 0.13,
    focusGradeTint: 0xff9b26,
    accentHex: '#ff4fa3',
    boss: {
      id: 'digbeth',
      name: 'MARCUS VANE',
      title: 'SYNDICATE GUN-FU LIEUTENANT',
      spriteKey: 'boss_digbeth',
      portraitKey: 'portrait_boss3',
      maxHp: 440,
      speedX: 184,
      speedY: 132,
      damage: 21,
      accentColor: 0xff4fa3,
    },
    props: [
      { kind: 'oil_drum', x: 500, y: 382, drop: 'score' },
      { kind: 'wood_pallet', x: 860, y: 468, drop: 'health' },
      { kind: 'brewery_crate', x: 1320, y: 392, drop: 'score' },
      { kind: 'alley_bin', x: 1700, y: 470, drop: 'health' },
      { kind: 'oil_drum', x: 2180, y: 382, drop: 'score' },
      { kind: 'brewery_crate', x: 2620, y: 466, drop: 'health' },
      { kind: 'wood_pallet', x: 3120, y: 384, drop: 'health' },
    ],
    zones: [
      {
        id: 'l3-z1',
        lockX: 180,
        landmarkHint: 'BORDESLEY VIADUCT ARCHES',
        waves: [
          [
            { type: 'thug', side: 'right', y: 395, delayMs: 0 },
            { type: 'striker', side: 'right', y: 462, delayMs: 240 },
            { type: 'brawler', side: 'left', y: 428, delayMs: 520 },
          ],
          [
            { type: 'thug', side: 'left', y: 390, delayMs: 180 },
            { type: 'striker', side: 'right', y: 442, delayMs: 360 },
            { type: 'thug', side: 'right', y: 476, delayMs: 620 },
          ],
        ],
      },
      {
        id: 'l3-z2',
        lockX: 1120,
        landmarkHint: 'FLOODGATE & GIBB STREET MURALS',
        waves: [
          [
            { type: 'striker', side: 'right', y: 388, delayMs: 0 },
            { type: 'thug', side: 'right', y: 442, delayMs: 250 },
            { type: 'brawler', side: 'left', y: 474, delayMs: 500 },
          ],
          [
            { type: 'thug', side: 'right', y: 394, delayMs: 150 },
            { type: 'striker', side: 'left', y: 434, delayMs: 350 },
            { type: 'striker', side: 'right', y: 476, delayMs: 580 },
            { type: 'brawler', side: 'left', y: 406, delayMs: 800 },
          ],
        ],
      },
      {
        id: 'l3-z3',
        lockX: 1960,
        landmarkHint: 'VIADUCT KILLBOX — GUN-FU SET-PIECE',
        isGunZone: true,
        gunPickupX: 2120,
        gunPickupY: 426,
        gunAmmo: 16,
        waves: [
          [
            { type: 'gunman', side: 'right', y: 386, delayMs: 100 },
            { type: 'gunman', side: 'right', y: 468, delayMs: 340 },
            { type: 'thug', side: 'right', y: 428, delayMs: 600 },
          ],
          [
            { type: 'gunman', side: 'right', y: 392, delayMs: 150 },
            { type: 'gunman', side: 'left', y: 448, delayMs: 380 },
            { type: 'gunman', side: 'right', y: 476, delayMs: 640 },
            { type: 'striker', side: 'left', y: 404, delayMs: 820 },
          ],
        ],
      },
      {
        id: 'l3-boss',
        lockX: 2640,
        landmarkHint: 'CUSTARD FACTORY COURTYARD',
        isBossZone: true,
        waves: [
          [{ type: 'gunman', side: 'right', y: 472, delayMs: 450 }],
        ],
      },
    ],
  },
];
