// Each stage = 4 entries: level 1, level 2 (has powerup), level 3, boss.
// stageIdx is derived in code as Math.floor(levelIdx / 4).

export const LEVELS = [
  // ── Stage 1 ─────────────────────────────────────────────────────────────────
  {
    name: 'Forest Hills',
    bg1: '#1e3a5f', bg2: '#0a1825',
    worldW: 3000,
    platforms: [
      { x: 0,    y: 418, w: 700,  h: 32 },
      { x: 800,  y: 418, w: 400,  h: 32 },
      { x: 1300, y: 418, w: 500,  h: 32 },
      { x: 1900, y: 418, w: 600,  h: 32 },
      { x: 2600, y: 418, w: 400,  h: 32 },
      { x: 280,  y: 330, w: 120, h: 18 },
      { x: 480,  y: 270, w: 100, h: 18 },
      { x: 680,  y: 318, w: 120, h: 18 },
      { x: 860,  y: 255, w: 150, h: 18, mx: 1, mr: 90, ms: 1.5 },
      { x: 1150, y: 308, w: 110, h: 18 },
      { x: 1380, y: 248, w: 100, h: 18 },
      { x: 1560, y: 298, w: 150, h: 18, my: 1, mr: 70, ms: 1.2 },
      { x: 1810, y: 248, w: 130, h: 18 },
      { x: 2040, y: 308, w: 100, h: 18 },
      { x: 2240, y: 248, w: 120, h: 18, mx: 1, mr: 100, ms: 2 },
      { x: 2530, y: 278, w: 150, h: 18 },
      { x: 2800, y: 308, w: 170, h: 18 },
    ],
    enemies: [
      { x: 350, y: 388, x1: 200,  x2: 694,  spd: 0.9  },
      { x: 830, y: 388, x1: 800,  x2: 1194, spd: 1.2  },
      { x: 1600,y: 388, x1: 1300, x2: 1894, spd: 1.2  },
      { x: 2650,y: 388, x1: 2600, x2: 2994, spd: 1.32 },
      { x: 490, y: 236, x1: 480,  x2: 574,  spd: 0.72 },
    ],
    coins: [
      { x: 315, y: 295 }, { x: 510, y: 235 }, { x: 715, y: 283 },
      { x: 930, y: 220 }, { x: 1185, y: 273 }, { x: 1415, y: 213 },
      { x: 1640, y: 263 }, { x: 1865, y: 213 }, { x: 2070, y: 273 },
      { x: 2285, y: 213 }, { x: 2575, y: 243 },
    ],
    start: { x: 60, y: 382 },
    goal:  { x: 2855, y: 272 },
  },

  {
    name: 'Crystal Caves',
    powerups: [{ x: 240, y: 298, type: 'fireball' }],
    bg1: '#1a0a30', bg2: '#080215',
    worldW: 3400,
    platforms: [
      { x: 0,    y: 418, w: 750, h: 32 },
      { x: 870,  y: 418, w: 200, h: 32 },
      { x: 1180, y: 418, w: 180, h: 32 },
      { x: 1480, y: 418, w: 200, h: 32 },
      { x: 1780, y: 418, w: 700, h: 32 },
      { x: 2600, y: 418, w: 800, h: 32 },
      { x: 200,  y: 328, w: 100, h: 18 },
      { x: 390,  y: 258, w: 100, h: 18 },
      { x: 570,  y: 193, w: 100, h: 18 },
      { x: 750,  y: 313, w: 100, h: 18, my: 1, mr: 100, ms: 1.3 },
      { x: 940,  y: 258, w: 100, h: 18, mx: 1, mr:  80, ms: 2   },
      { x: 1200, y: 318, w: 100, h: 18 },
      { x: 1400, y: 248, w: 100, h: 18 },
      { x: 1590, y: 313, w: 130, h: 18, my: 1, mr: 120, ms: 1.5 },
      { x: 1850, y: 258, w: 100, h: 18 },
      { x: 2050, y: 328, w: 130, h: 18, mx: 1, mr:  90, ms: 2.5 },
      { x: 2280, y: 258, w: 100, h: 18 },
      { x: 2480, y: 318, w: 100, h: 18 },
      { x: 2750, y: 253, w: 130, h: 18 },
      { x: 2980, y: 298, w: 100, h: 18 },
      { x: 3200, y: 263, w: 180, h: 18 },
    ],
    enemies: [
      { x: 300,  y: 388, x1: 200,  x2: 744,  spd: 1.2  },
      { x: 900,  y: 388, x1: 870,  x2: 1064, spd: 1.5  },
      { x: 1500, y: 388, x1: 1180, x2: 1674, spd: 1.2  },
      { x: 1900, y: 388, x1: 1780, x2: 2494, spd: 1.68 },
      { x: 2750, y: 388, x1: 2600, x2: 3394, spd: 1.5  },
      { x: 580,  y: 161, x1: 570,  x2: 664,  spd: 0.9  },
      { x: 1870, y: 226, x1: 1850, x2: 1944, spd: 1.2  },
    ],
    coins: [
      { x: 230, y: 293 }, { x: 415, y: 223 }, { x: 600, y: 158 },
      { x: 980, y: 223 }, { x: 1240, y: 283 }, { x: 1435, y: 213 },
      { x: 1880, y: 223 }, { x: 2080, y: 293 }, { x: 2310, y: 223 },
      { x: 2510, y: 283 }, { x: 2785, y: 218 }, { x: 3010, y: 263 },
      { x: 3220, y: 228 },
    ],
    start: { x: 60, y: 382 },
    goal:  { x: 3270, y: 227 },
  },

  {
    name: 'Sky Fortress',
    bg1: '#0a200a', bg2: '#001500',
    worldW: 3800,
    platforms: [
      { x: 0,    y: 418, w: 280, h: 32 },
      { x: 380,  y: 360, w: 90, h: 18, mx: 1, mr:  60, ms: 2   },
      { x: 560,  y: 298, w: 90, h: 18 },
      { x: 740,  y: 245, w: 90, h: 18, my: 1, mr:  80, ms: 1.5 },
      { x: 920,  y: 328, w: 90, h: 18, mx: 1, mr:  80, ms: 2.2 },
      { x: 1100, y: 265, w: 90, h: 18 },
      { x: 1280, y: 338, w: 90, h: 18, my: 1, mr: 100, ms: 1.5 },
      { x: 1460, y: 275, w: 90, h: 18, mx: 1, mr: 100, ms: 2.5 },
      { x: 1700, y: 338, w: 90, h: 18 },
      { x: 1880, y: 273, w: 90, h: 18, my: 1, mr:  90, ms: 1.8 },
      { x: 2060, y: 338, w: 90, h: 18 },
      { x: 2250, y: 265, w: 90, h: 18, mx: 1, mr: 120, ms: 3   },
      { x: 2500, y: 328, w: 90, h: 18 },
      { x: 2680, y: 265, w: 90, h: 18, my: 1, mr: 100, ms: 2   },
      { x: 2870, y: 338, w: 90, h: 18, mx: 1, mr:  80, ms: 2   },
      { x: 3060, y: 275, w: 90, h: 18 },
      { x: 3250, y: 328, w: 90, h: 18, my: 1, mr:  80, ms: 1.8 },
      { x: 3440, y: 275, w: 90, h: 18 },
      { x: 3620, y: 325, w: 180, h: 18 },
    ],
    enemies: [
      { x: 200,  y: 388, x1: 180,  x2: 274,  spd: 1.5  },
      { x: 1110, y: 233, x1: 1100, x2: 1184, spd: 1.2  },
      { x: 1710, y: 306, x1: 1700, x2: 1784, spd: 1.32 },
      { x: 2510, y: 296, x1: 2500, x2: 2584, spd: 1.2  },
      { x: 3070, y: 243, x1: 3060, x2: 3144, spd: 1.5  },
      { x: 3450, y: 243, x1: 3440, x2: 3524, spd: 1.32 },
      { x: 3640, y: 293, x1: 3620, x2: 3795, spd: 1.2  },
    ],
    coins: [
      { x: 130,  y: 383 }, { x: 420, y: 325 }, { x: 600, y: 263 },
      { x: 780,  y: 210 }, { x: 960, y: 293 }, { x: 1140, y: 230 },
      { x: 1315, y: 303 }, { x: 1500, y: 240 }, { x: 1740, y: 303 },
      { x: 1920, y: 238 }, { x: 2100, y: 303 }, { x: 2290, y: 230 },
      { x: 2540, y: 293 }, { x: 2720, y: 230 }, { x: 2910, y: 303 },
      { x: 3100, y: 240 }, { x: 3290, y: 293 }, { x: 3480, y: 240 },
    ],
    start: { x: 60, y: 382 },
    goal:  { x: 3670, y: 289 },
  },

  {
    name: 'Shadow Lord',
    bg1: '#1a0000', bg2: '#060000',
    worldW: 800,
    isBoss: true,
    platforms: [
      { x: 0,   y: 418, w: 800, h: 32 },
      { x: 64,  y: 295, w: 87,  h: 18 },
      { x: 649, y: 295, w: 87,  h: 18 },
      { x: 348, y: 358, w: 105, h: 18 },
    ],
    enemies: [], coins: [],
    start: { x: 50, y: 382 },
    goal:  { x: 400, y: 418 },
  },

  // ── Stage 2 ─────────────────────────────────────────────────────────────────
  // Design language: sparse ground, stepping-stone traversal, crumbling platforms,
  // wider gaps requiring timed jumps, more moving platforms in crucial positions.
  {
    name: 'Volcanic Wastes',
    bg1: '#3a0c00', bg2: '#150300',
    worldW: 2500,
    platforms: [
      // Starting ground — extended so dude has room before the first mob
      { x: 0,    y: 418, w: 320, h: 32 },

      // Section 1 — stepping stones rising leftward to rightward
      { x: 240,  y: 370, w: 78,  h: 18 },
      { x: 375,  y: 318, w: 78,  h: 18 },
      { x: 500,  y: 278, w: 78,  h: 18, mx: 1, mr: 60, ms: 1.6 },
      { x: 640,  y: 328, w: 72,  h: 18, crumble: true },
      { x: 770,  y: 272, w: 82,  h: 18 },

      // Small mid ground
      { x: 910,  y: 418, w: 150, h: 32 },

      // Section 2 — more vertical, moving + crumbling mix
      { x: 1120, y: 358, w: 78,  h: 18, my: 1, mr: 72, ms: 1.5 },
      { x: 1255, y: 295, w: 78,  h: 18 },
      { x: 1375, y: 255, w: 72,  h: 18, crumble: true },
      { x: 1510, y: 308, w: 82,  h: 18, mx: 1, mr: 80, ms: 2.0 },
      { x: 1685, y: 255, w: 82,  h: 18 },

      // Small mid-right ground
      { x: 1835, y: 418, w: 130, h: 32 },

      // Section 3 — tighter platforms, final crumble before goal
      { x: 2025, y: 358, w: 78,  h: 18 },
      { x: 2155, y: 298, w: 72,  h: 18, crumble: true },
      { x: 2285, y: 258, w: 78,  h: 18, my: 1, mr: 62, ms: 1.8 },
      { x: 2415, y: 310, w: 82,  h: 18 },
    ],
    enemies: [
      { x: 270,  y: 388, x1: 210, x2: 314,  spd: 1.1 },
      { x: 980,  y: 388, x1: 910, x2: 1054, spd: 1.3 },
      { x: 1890, y: 388, x1:1835, x2: 1959, spd: 1.2 },
      { x: 782,  y: 238, x1: 770, x2: 846,  spd: 1.0 },
      { x: 1698, y: 221, x1:1685, x2: 1761, spd: 1.1 },
    ],
    coins: [
      { x: 278,  y: 335 }, { x: 413, y: 283 }, { x: 539, y: 243 },
      { x: 674,  y: 293 }, { x: 810, y: 237 }, { x: 990, y: 383 },
      { x: 1160, y: 323 }, { x: 1293,y: 260 }, { x: 1414,y: 220 },
      { x: 1549, y: 273 }, { x: 1724,y: 220 },
    ],
    start: { x: 60, y: 382 },
    goal:  { x: 2455, y: 274 },
  },

  {
    name: 'Magma Caverns',
    powerups: [{ x: 258, y: 284, type: 'shield' }],
    bg1: '#2a0800', bg2: '#0e0200',
    worldW: 2900,
    platforms: [
      // Starting ground — extended so dude has room before the first mob
      { x: 0,    y: 418, w: 290, h: 32 },

      // Dense rising cluster — shield powerup sits on the first small ledge
      { x: 215,  y: 320, w: 80,  h: 18 },
      { x: 345,  y: 265, w: 78,  h: 18 },
      { x: 468,  y: 210, w: 78,  h: 18 },

      // Moving bridge + first crumble
      { x: 608,  y: 310, w: 78,  h: 18, my: 1, mr: 88, ms: 1.4 },
      { x: 740,  y: 255, w: 72,  h: 18, crumble: true },
      { x: 862,  y: 205, w: 78,  h: 18 },

      // Tiny mid ground
      { x: 990,  y: 418, w: 120, h: 32 },

      // Second cluster — horizontal mover + crumble
      { x: 1168, y: 350, w: 78,  h: 18 },
      { x: 1295, y: 290, w: 78,  h: 18, mx: 1, mr: 75, ms: 2.1 },
      { x: 1430, y: 248, w: 72,  h: 18, crumble: true },
      { x: 1558, y: 298, w: 78,  h: 18 },
      { x: 1685, y: 248, w: 78,  h: 18, my: 1, mr: 90, ms: 1.6 },

      // Another tiny ground
      { x: 1830, y: 418, w: 110, h: 32 },

      // Third cluster — two crumbles in sequence
      { x: 2000, y: 348, w: 78,  h: 18 },
      { x: 2128, y: 288, w: 72,  h: 18, crumble: true },
      { x: 2255, y: 248, w: 78,  h: 18, mx: 1, mr: 70, ms: 2.3 },
      { x: 2390, y: 298, w: 72,  h: 18, crumble: true },
      { x: 2515, y: 255, w: 78,  h: 18 },

      // Goal platform
      { x: 2720, y: 275, w: 175, h: 18 },
    ],
    enemies: [
      { x: 240,  y: 388, x1: 190, x2: 284,  spd: 1.3 },
      { x: 1040, y: 388, x1: 990, x2: 1104, spd: 1.5 },
      { x: 1880, y: 388, x1:1830, x2: 1934, spd: 1.4 },
      { x:  872, y: 171, x1: 862, x2: 934,  spd: 1.0 },
      { x: 1698, y: 214, x1:1685, x2: 1757, spd: 1.2 },
      { x: 2528, y: 221, x1:2515, x2: 2587, spd: 1.1 },
    ],
    coins: [
      { x: 253,  y: 285 }, { x: 382, y: 230 }, { x: 505, y: 175 },
      { x: 647,  y: 275 }, { x: 778, y: 220 }, { x: 898, y: 170 },
      { x: 1050, y: 383 }, { x: 1206,y: 315 }, { x: 1333,y: 255 },
      { x: 1468, y: 213 }, { x: 1596,y: 263 }, { x: 1724,y: 213 },
      { x: 2039, y: 313 }, { x: 2167,y: 253 }, { x: 2428,y: 263 },
      { x: 2553, y: 220 },
    ],
    start: { x: 60, y: 382 },
    goal:  { x: 2770, y: 239 },
  },

  {
    name: 'Inferno Heights',
    bg1: '#1e0600', bg2: '#090100',
    worldW: 3200,
    platforms: [
      // Minimal ground — dude is essentially always in the air
      { x: 0,    y: 418, w: 160, h: 32 },

      // Alternating high-low pattern with fast movers
      { x: 210,  y: 355, w: 74,  h: 18, mx: 1, mr: 50, ms: 2.0 },
      { x: 345,  y: 295, w: 74,  h: 18 },
      { x: 468,  y: 245, w: 72,  h: 18, my: 1, mr: 68, ms: 1.7 },
      { x: 595,  y: 308, w: 72,  h: 18, crumble: true },
      { x: 720,  y: 255, w: 74,  h: 18, mx: 1, mr: 72, ms: 2.4 },
      { x: 855,  y: 305, w: 72,  h: 18 },

      // Tiny ground pocket
      { x: 980,  y: 418, w: 100, h: 32 },

      // Mid section — crumble + fast mover combo
      { x: 1138, y: 348, w: 72,  h: 18 },
      { x: 1262, y: 288, w: 72,  h: 18, crumble: true },
      { x: 1385, y: 245, w: 74,  h: 18, mx: 1, mr: 80, ms: 2.6 },
      { x: 1525, y: 298, w: 72,  h: 18 },
      { x: 1648, y: 248, w: 72,  h: 18, my: 1, mr: 78, ms: 2.0 },

      // Tiny ground pocket
      { x: 1790, y: 418, w: 100, h: 32 },

      // Final section — crumble sequence, no safety net
      { x: 1950, y: 348, w: 72,  h: 18, mx: 1, mr: 55, ms: 2.2 },
      { x: 2080, y: 288, w: 72,  h: 18, crumble: true },
      { x: 2205, y: 248, w: 74,  h: 18 },
      { x: 2330, y: 300, w: 72,  h: 18, crumble: true },
      { x: 2455, y: 252, w: 74,  h: 18, my: 1, mr: 68, ms: 2.1 },
      { x: 2590, y: 305, w: 72,  h: 18 },

      // Tiny pocket
      { x: 2720, y: 418, w: 100, h: 32 },

      // Goal stretch
      { x: 2875, y: 348, w: 72,  h: 18 },
      { x: 2998, y: 285, w: 72,  h: 18, mx: 1, mr: 60, ms: 2.0 },
      { x: 3120, y: 318, w: 175, h: 18 },
    ],
    enemies: [
      { x:  90,  y: 388, x1:  10, x2: 154,  spd: 1.4 },
      { x: 1025, y: 388, x1: 980, x2: 1074, spd: 1.5 },
      { x: 1830, y: 388, x1:1790, x2: 1884, spd: 1.4 },
      { x: 2760, y: 388, x1:2720, x2: 2814, spd: 1.5 },
      { x:  869, y: 271, x1: 855, x2: 923,  spd: 1.2 },
      { x: 1662, y: 214, x1:1648, x2: 1714, spd: 1.3 },
      { x: 2604, y: 271, x1:2590, x2: 2656, spd: 1.2 },
    ],
    coins: [
      { x: 248,  y: 320 }, { x: 382, y: 260 }, { x: 505, y: 210 },
      { x: 630,  y: 273 }, { x: 758, y: 220 }, { x: 893, y: 270 },
      { x: 1010, y: 383 }, { x: 1176,y: 313 }, { x: 1299,y: 253 },
      { x: 1422, y: 210 }, { x: 1563,y: 263 }, { x: 1686,y: 213 },
      { x: 1988, y: 313 }, { x: 2118,y: 253 }, { x: 2244,y: 213 },
      { x: 2368, y: 265 }, { x: 2493,y: 217 }, { x: 2628,y: 270 },
      { x: 2913, y: 313 }, { x: 3036,y: 250 },
    ],
    start: { x: 60, y: 382 },
    goal:  { x: 3155, y: 282 },
  },

  {
    name: 'Lava Titan',
    bg1: '#2a0400', bg2: '#0a0100',
    worldW: 800,
    isBoss: true,
    platforms: [
      { x: 0,   y: 418, w: 800, h: 32 },
      { x: 64,  y: 295, w: 87,  h: 18 },
      { x: 649, y: 295, w: 87,  h: 18 },
      { x: 348, y: 358, w: 105, h: 18 },
    ],
    enemies: [], coins: [],
    start: { x: 50, y: 382 },
    goal:  { x: 400, y: 418 },
  },
];
