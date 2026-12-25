// Lantern Vale — core constants, golden-hour palette, landmarks, roads, and quests

export const WORLD_SIZE = 900;
export const HALF_WORLD = WORLD_SIZE * 0.5;
export const WATER_LEVEL = 0.0;
export const WORLD_SEED = 20261224;
export const BOUND_RADIUS = 395;

export const PALETTE = {
  skyZenith: 0x2c4770,
  skyMid: 0x916c80,
  skyHorizon: 0xf4a15d,
  skySunGlow: 0xffe49e,
  fogColor: 0xe6a676,
  sunColor: 0xffd18c,
  hemiSky: 0xffd8b2,
  hemiGround: 0x72594a,
  lanternGlow: 0xffd86b,
  lanternWarm: 0xffb347,
  beaconGold: 0xffc654,
  waterDeep: 0x1f5f78,
  waterShallow: 0x459ca6,
  riverColor: 0x44a2ae,
  roofTerracotta: 0xc85d3c,
  roofSlate: 0x5c728a,
  roofOchre: 0xcf8f3e,
  wallCream: 0xf2e5cf,
  wallWarm: 0xe8d7ba,
  timberDark: 0x6c4931,
  stoneWarm: 0xb0a18f,
  stoneDark: 0x827770,
  barnRed: 0xc84e39,
  shrineRed: 0xcf452e,
  shrineDark: 0x3f424e,
  goldAccent: 0xf2c256,
};

// Bridge geometry shared by terrain ramps, landmark mesh, and walkable deck
export const BRIDGE_SPEC = {
  x: 5,
  z: -15,
  // Bridge spans WSW -> ENE, perpendicular to the SSE-flowing river
  angle: -0.36, // radians in XZ plane (cos(angle), sin(angle)) = (+0.936, -0.352)
  length: 54,
  width: 9.2,
  baseY: 4.1,
  archLift: 2.9,
};

export const LANDMARKS = [
  {
    id: 'village',
    name: 'Lantern Village',
    shortName: 'Village',
    x: -95,
    z: 45,
    plateauY: 9.5,
    flatRadius: 46,
    blendRadius: 34,
    icon: 'village',
    color: '#ffcf6b',
    deliveryOffset: [0, 0],
  },
  {
    id: 'bridge',
    name: 'Stone Bridge',
    shortName: 'Bridge',
    x: BRIDGE_SPEC.x,
    z: BRIDGE_SPEC.z,
    plateauY: null,
    flatRadius: 0,
    blendRadius: 0,
    icon: 'bridge',
    color: '#e6c9a8',
    deliveryOffset: [0, 0],
  },
  {
    id: 'farm',
    name: 'Meadow Farm',
    shortName: 'Farm',
    x: 95,
    z: 58,
    plateauY: 8.8,
    flatRadius: 40,
    blendRadius: 30,
    icon: 'farm',
    color: '#f0b84d',
    deliveryOffset: [-12, 8],
  },
  {
    id: 'windmill',
    name: 'Windmill Hill',
    shortName: 'Windmill',
    x: 170,
    z: -10,
    plateauY: 22.5,
    flatRadius: 21,
    blendRadius: 28,
    icon: 'windmill',
    color: '#f5d27a',
    deliveryOffset: [-10, 10],
  },
  {
    id: 'shrine',
    name: 'Mountain Shrine',
    shortName: 'Shrine',
    x: 35,
    z: -195,
    plateauY: 36.0,
    flatRadius: 24,
    blendRadius: 34,
    icon: 'shrine',
    color: '#ff7b5c',
    deliveryOffset: [0, 12],
  },
  {
    id: 'lighthouse',
    name: 'Lighthouse Point',
    shortName: 'Lighthouse',
    x: 255,
    z: -110,
    plateauY: 15.0,
    flatRadius: 20,
    blendRadius: 22,
    icon: 'lighthouse',
    color: '#ff946b',
    deliveryOffset: [-14, 6],
  },
  {
    id: 'harbour',
    name: 'Lantern Harbour',
    shortName: 'Harbour',
    x: -55,
    z: 205,
    plateauY: 1.9,
    flatRadius: 18,
    blendRadius: 18,
    icon: 'harbour',
    color: '#7ed4db',
    deliveryOffset: [0, 0],
  },
];

export const LANDMARK_BY_ID = Object.fromEntries(LANDMARKS.map((lm) => [lm.id, lm]));

// River flowing from northern mountain falls through bridge & Mirror Lake to southern bay
export const RIVER_CONTROL_POINTS = [
  [-86, -196],
  [-62, -150],
  [-30, -92],
  [-8, -46],
  [5, -15],   // Stone Bridge crossing
  [14, 34],
  [-6, 94],   // Mirror Lake center
  [-24, 154],
  [-36, 218], // Harbour bay mouth
  [-42, 310], // Open sea
];

// Dirt road polylines linking every landmark and scenic vista
export const ROAD_SEGMENTS = {
  overlookToVillage: [
    [-218, 142],
    [-190, 124],
    [-164, 105],
    [-132, 76],
    [-95, 45],
  ],
  villageToHarbour: [
    [-95, 45],
    [-104, 96],
    [-90, 152],
    [-55, 205],
  ],
  villageToBridge: [
    [-95, 45],
    [-64, 26],
    [-38, 7],
    [-20, -6],
    [5, -15],
  ],
  bridgeToFarm: [
    [5, -15],
    [30, -24],
    [58, -2],
    [80, 30],
    [95, 58],
  ],
  farmToWindmill: [
    [95, 58],
    [134, 48],
    [160, 22],
    [170, -10],
  ],
  windmillToShrine: [
    [170, -10],
    [138, -50],
    [104, -92],
    [70, -135],
    [48, -168],
    [35, -195],
  ],
  shrineToLighthouse: [
    [35, -195],
    [84, -195],
    [130, -184],
    [170, -162],
    [206, -140],
    [234, -122],
    [255, -110],
  ],
  lighthouseToWindmill: [
    [255, -110],
    [238, -72],
    [210, -36],
    [170, -10],
  ],
  windmillToBridge: [
    [170, -10],
    [122, -24],
    [74, -29],
    [30, -24],
    [5, -15],
  ],
  bridgeToShrine: [
    [5, -15],
    [30, -24],
    [40, -76],
    [38, -134],
    [35, -195],
  ],
};

// Five-leg festival lantern delivery quest chain
export const QUESTS = [
  {
    id: 0,
    fromId: 'village',
    toId: 'farm',
    title: 'Harvest Lantern',
    task: 'Cross Stone Bridge along the golden road to deliver the Harvest Lantern to Meadow Farm.',
    deliveredNote: 'Meadow Farm shines warmly over the pastures',
    route: [
      { seg: 'villageToBridge', rev: false },
      { seg: 'bridgeToFarm', rev: false },
    ],
  },
  {
    id: 1,
    fromId: 'farm',
    toId: 'windmill',
    title: 'Breeze Lantern',
    task: 'Carry the amber lantern up the sunlit switchback to Windmill Hill.',
    deliveredNote: 'The hillside windmill sails glow in the dusk breeze',
    route: [
      { seg: 'farmToWindmill', rev: false },
    ],
  },
  {
    id: 2,
    fromId: 'windmill',
    toId: 'shrine',
    title: 'Summit Lantern',
    task: 'Climb the pine-lined ridge trail north to light the Mountain Shrine.',
    deliveredNote: 'The Mountain Shrine crest glows above the valley',
    route: [
      { seg: 'windmillToShrine', rev: false },
    ],
  },
  {
    id: 3,
    fromId: 'shrine',
    toId: 'lighthouse',
    title: 'Harbour Beacon',
    task: 'Gallop east along the coastal cliff road to Lighthouse Point.',
    deliveredNote: 'Lighthouse Point beams warmly across the evening sea',
    route: [
      { seg: 'shrineToLighthouse', rev: false },
    ],
  },
  {
    id: 4,
    fromId: 'lighthouse',
    toId: 'village',
    title: 'Festival Homecoming',
    task: 'Bring the final golden lantern home to Lantern Village square to begin the festival.',
    deliveredNote: 'All five valley beacons shine tonight',
    route: [
      { seg: 'lighthouseToWindmill', rev: false },
      { seg: 'windmillToBridge', rev: false },
      { seg: 'villageToBridge', rev: true },
    ],
  },
];

// Hidden exploration viewpoints
export const VIEWPOINTS = [
  { id: 'overlook', name: 'Suncrest Overlook', subtitle: 'Golden vista above Lantern Village', x: -168, z: 108, radius: 18 },
  { id: 'falls', name: 'Whispering Falls', subtitle: 'Glacial spring feeding the valley river', x: -64, z: -166, radius: 22 },
  { id: 'pier', name: 'Harbour Pier', subtitle: 'Calm waters of the southern cove', x: -42, z: 218, radius: 18 },
  { id: 'cliffs', name: 'Pinecliff Coast', subtitle: 'Breezy bluffs above the eastern sea', x: 168, z: -164, radius: 20 },
  { id: 'lake', name: 'Mirror Lake Bend', subtitle: 'Still reflection of the northern peaks', x: -46, z: 96, radius: 20 },
];
