/**
 * Every tunable number of the game in one place.
 * World units: 1 unit ≈ 2 cm, Y is up, +Z points toward the player (front edge).
 */
export const CONFIG = {
  physics: {
    gravity: -22,
    timestep: 1 / 60,
    maxStepsPerFrame: 3,
    solverIterations: 6,
  },

  table: {
    halfWidth: 3,          // playfield spans x ∈ [-3, 3]
    backZ: -7.6,           // floor reaches under the retracted pusher
    frontZ: 3,             // coins that fall past this edge are won
    floorThickness: 0.5,
    wallHeight: 3.2,
    wallThickness: 0.25,
  },

  pusher: {
    halfHeight: 0.45,
    halfDepth: 2.5,
    /** Z of the pusher's front face: oscillates between these two values. */
    frontMin: -2.3,
    frontMax: -0.5,
    periodSec: 3.4,
    /** How fast speed / stroke follow a change (1/s): keeps the kinematic motion smooth. */
    easeRate: 1.5,
  },

  /** Fixed wall above the pusher top: scrapes coins off the pusher when it retracts. */
  backWall: { z: -4.35, thickness: 0.2, gapAbovePusher: 0.03 },

  coin: {
    radius: 0.38,
    halfThickness: 0.065,
    border: 0.02,
    friction: 0.45,
    restitution: 0.08,
    density: 1,
    linearDamping: 0.15,
    angularDamping: 0.4,
    maxCoins: 420,
  },

  drop: {
    y: 3.6,
    z: -3.3,
    /** How far from the side walls a coin may be dropped. */
    edgeMargin: 0.45,
    cooldownMs: 110,
    jitter: 0.05,
  },

  start: {
    balance: 60,
    tableCoins: 150,
    settleSteps: 240,
    refill: 30,
  },

  /** Coins below this height are removed; counted as won if past table.frontZ. */
  killY: -1.2,

  sound: {
    forceThreshold: 30,
    minGapMs: 35,
    volume: 0.35,
  },

  prizes: {
    /** A prize joins the drop every N coins the player drops. */
    everyCoins: 12,
    maxOnTable: 7,
    startCount: 3,
    weights: { chip: 6, gem: 3, chest: 1 },
  },

  bonus: {
    /** Won value (coins + prize values) that fills the meter and fires a bonus. */
    meterGoal: 40,
    rain: { coins: 24, durationMs: 2200 },
    turbo: { durationMs: 10000, speed: 1.9, extraStroke: 0.7 },
    prizeRain: { prizes: 2, coins: 6, durationMs: 1200 },
    bannerMs: 1800,
  },

  fx: {
    comboWindowMs: 1400,
    comboMin: 3,
    maxFlyers: 14,
    shake: 0.07,
    sparks: 320,
  },

  /**
   * Cabinet skin cut from art/mockup.jpg by tools/slice-art.py. Numbers are mockup pixels;
   * the board image is scaled to the game column width.
   */
  skin: {
    image: 'art/backboard.jpg',
    width: 1344,
    height: 1110,
    /** Where the 3D pusher top meets the board (bottom of the bulb row). */
    wallBaseY: 1105,
    /** Back wall base span: the 3D table width at the back wall is fitted to it. */
    wallLeftX: 195,
    wallRightX: 1150,
    coinsLabel: [340, 741],
    coinsValue: [341, 823],
    wonLabel: [1003, 741],
    wonValue: [1006, 823],
    labelSize: 40,
    valueSize: 86,
    meter: { x: 672, y: 822, w: 250, h: 52 },
    /** Narrowest screen aspect the column keeps (wider screens get side margins). */
    maxAspect: 0.52,
  },

  saveEveryMs: 4000,
  storageKey: 'coin-dozer-state-v2',
} as const;
