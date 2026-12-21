import type { Key, PosePatch } from './animator';
import type { Joint3 } from './rig';

/**
 * The Ringmaster's move library: sequences of key poses.
 * Angles: + swings a limb forward (toward Claude, screen-left); knees bend with −.
 * Lean: − tips the torso forward.
 */
export const ARMS = {
  akimboF: [38, -92, 0] as Joint3,
  akimboB: [-38, 92, 0] as Joint3,
  readyF: [42, 58, 52] as Joint3,        // whip held up, lash hanging in front
  restF: [12, 14, 0] as Joint3,
  restB: [-10, -12, 0] as Joint3,
};
const STAND = { lF: [3, 0, 0] as Joint3, lB: [-3, 0, 0] as Joint3 };

export const run = (whip: boolean): Key[] => {
  const armsA = whip ? { aF: [60, 40, 50] as Joint3 } : { aF: [-28, -25, 0] as Joint3 };
  const armsB = whip ? { aF: [48, 52, 50] as Joint3 } : { aF: [32, -20, 0] as Joint3 };
  return [
    { p: { ...armsA, aB: [32, -25, 0], lF: [36, -18, 12], lB: [-30, -58, -8], y: -4, tail: 20, lean: -7 }, ms: 95, ease: 'linear' },
    { p: { aF: whip ? armsA.aF : [0, -15, 0], aB: [0, -15, 0], lF: [6, -58, 0], lB: [6, -12, 0], y: 0, tail: 10, lean: -7 }, ms: 95, ease: 'linear' },
    { p: { ...armsB, aB: [-26, -22, 0], lF: [-30, -58, -8], lB: [36, -18, 12], y: -4, tail: 20, lean: -7 }, ms: 95, ease: 'linear' },
    { p: { aF: whip ? armsB.aF : [0, -15, 0], aB: [0, -15, 0], lF: [6, -12, 0], lB: [6, -58, 0], y: 0, tail: 10, lean: -7 }, ms: 95, ease: 'linear' },
  ];
};

export const skid = (): Key[] => [
  { p: { ...STAND, lean: 9, tail: -14, y: 0, squash: 3, aF: [20, 10, 0], aB: [-20, -10, 0] }, ms: 140, ease: 'out' },
  { p: { lean: 0, tail: 0, squash: 0 }, ms: 260, ease: 'back' },
];

export const idle = (): Key[] => [
  { p: { y: 0, tail: 0 }, ms: 1100 },
  { p: { y: 1.6, tail: 2 }, ms: 1100 },
];

export const tipHat = (): Key[] => [
  { p: { aF: [150, 35, 0], expr: { mouth: 'smirk' } }, ms: 260, ease: 'out' },
  { p: { aF: [168, 26, 0], hatY: -9, hatRot: -14, head: -4 }, ms: 200, ease: 'out' },
  { p: {}, ms: 380 },
  { p: { aF: [160, 30, 0], hatY: 0, hatRot: 0, head: 0 }, ms: 200, ease: 'inOut' },
  { p: { aF: ARMS.restF }, ms: 260, ease: 'inOut' },
];

export const twirl = (): Key[] => [
  { p: { aF: [118, 96, 0], head: -3, expr: { stache: 'up', eyes: 'squint' } }, ms: 260, ease: 'out' },
  { p: { aF: [122, 104, 20] }, ms: 140 }, { p: { aF: [116, 92, -10] }, ms: 140 },
  { p: { aF: [122, 104, 20] }, ms: 140 }, { p: { aF: [116, 92, -10] }, ms: 140 },
  { p: { aF: ARMS.restF, head: 0, expr: { stache: 'normal', eyes: 'open' } }, ms: 280 },
];

export const tap = (): Key[] => [
  { p: { aF: ARMS.akimboF, aB: ARMS.akimboB, lF: [3, 0, 24], expr: { brows: 'annoyed', mouth: 'flat' } }, ms: 150, ease: 'out' },
  { p: { lF: [3, 0, 0] }, ms: 150, ease: 'in' },
];

export const watch = (): Key[] => [
  { p: { aF: [72, 74, 0], prop: 'watch', head: -2, expr: { brows: 'annoyed', mouth: 'flat', look: -0.3 } }, ms: 300, ease: 'out' },
  { p: { head: -6 }, ms: 500 },
  { p: { head: -9, expr: { brows: 'angry', mouth: 'frown' } }, ms: 110 }, { p: { head: 7 }, ms: 120 },
  { p: { head: -7 }, ms: 120 }, { p: { head: 0 }, ms: 120 },
  { p: { aF: ARMS.restF, prop: 'none', expr: { brows: 'annoyed', look: -1 } }, ms: 300 },
];

export const shake = (): Key[] => [
  { p: { head: -9, expr: { brows: 'annoyed', mouth: 'frown', eyes: 'squint' } }, ms: 110 },
  { p: { head: 9 }, ms: 120 }, { p: { head: -8 }, ms: 120 }, { p: { head: 7 }, ms: 120 },
  { p: { head: 0, expr: { eyes: 'open' } }, ms: 140 },
];

export const angry = (): Key[] => [
  { p: { aF: [165, 10, 0], aB: [-158, -10, 0], lean: 3, expr: { brows: 'raised', mouth: 'shout', red: 0.45 } }, ms: 170, ease: 'back' },
  { p: { aF: [125, 35, 0], aB: [-118, -35, 0], expr: { brows: 'angry' } }, ms: 150 },
  { p: { aF: [168, 10, 0], aB: [-160, -10, 0], expr: { brows: 'raised' } }, ms: 150 },
  { p: { aF: [125, 35, 0], aB: [-118, -35, 0], expr: { brows: 'angry' } }, ms: 150 },
];

export const stomp = (onLand: () => void): Key[] => [
  { p: { lF: [42, -64, 16], lean: 5, aF: [60, 20, 0], aB: [-60, -20, 0], expr: { brows: 'furious', mouth: 'grit', red: 0.5 } }, ms: 200, ease: 'out' },
  { p: { ...STAND, squash: 5, lean: -2 }, ms: 90, ease: 'in', onStart: () => setTimeout(onLand, 90) },
  { p: { squash: 0, lean: 0 }, ms: 180, ease: 'back' },
];

export const drawWhip = (onOut: () => void): Key[] => [
  { p: { aF: [-18, -35, 0], expr: { brows: 'angry', mouth: 'grit' } }, ms: 220, ease: 'out' },
  { p: { aF: ARMS.readyF, aB: ARMS.akimboB }, ms: 340, ease: 'back', onStart: onOut },
];

export const putAway = (onIn: () => void): Key[] => [
  { p: { aF: [-18, -35, 0] }, ms: 240, ease: 'inOut' },
  { p: { aF: ARMS.restF, aB: ARMS.restB }, ms: 220, onStart: onIn },
];

/** One whip crack. power 0..1 makes it faster and more violent. */
export const crack = (power: number, extra: PosePatch = {}): Key[] => [
  { p: { aF: [208, -30, 38], aB: [-35, 60, 0], lean: 6, expr: { mouth: 'grit' }, ...extra }, ms: 300 - power * 90, ease: 'inOut' },
  { p: { aF: [78, 4, 4], lean: -11, expr: { mouth: 'shout' }, ...extra }, ms: 105 - power * 30, ease: 'in' },
  { p: { aF: [42, 38, 26], lean: -4, ...extra }, ms: 210, ease: 'out' },
  { p: { aF: ARMS.readyF, lean: 0, expr: { mouth: 'grit' }, ...extra }, ms: 260 - power * 80, ease: 'inOut' },
];

export const jump = (onLand: () => void, height = 46): Key[] => [
  { p: { squash: 4 }, ms: 90, ease: 'out' },
  { p: { squash: 0, y: -height, lF: [42, -82, 10], lB: [-8, -74, 0], aF: [150, -30, 30], aB: [-165, -18, 0], hatY: -7, tail: 26 }, ms: 230, ease: 'out' },
  { p: { y: 0, ...STAND, hatY: 3, tail: -8, aF: [120, 30, 10], aB: [-110, -30, 0] }, ms: 210, ease: 'in', onStart: () => setTimeout(onLand, 200) },
  { p: { squash: 5, hatY: 0 }, ms: 80, ease: 'out' },
  { p: { squash: 0, tail: 0 }, ms: 160, ease: 'back' },
];

export const hatFly = (): Key[] => [
  { p: { hatY: -150, hatRot: -320, hatX: 10, expr: { brows: 'furious', mouth: 'shout', red: 0.8 } }, ms: 480, ease: 'out' },
  { p: { hatY: -6, hatRot: -360, hatX: 0 }, ms: 420, ease: 'in' },
  { p: { hatY: 0, hatRot: -360 }, ms: 120, ease: 'back' },
];

export const waitPose = (): Key[] => [
  { p: { aF: ARMS.akimboF, aB: ARMS.akimboB, head: 7, lean: 2, expr: { brows: 'annoyed', mouth: 'flat', look: 1, eyes: 'open', red: 0 } }, ms: 320, ease: 'out' },
];
export const waitTap = (): Key[] => [
  { p: { lF: [3, 0, 20] }, ms: 220, ease: 'out' }, { p: { lF: [3, 0, 0] }, ms: 220, ease: 'in' }, { p: {}, ms: 900 },
];

export const bow = (): Key[] => [
  { p: { lean: -30, head: -10, aF: [92, 12, 0], aB: [-40, 30, 0], hatX: -4, hatY: 3, hatRot: -14, expr: { eyes: 'closed', mouth: 'grin', brows: 'happy', red: 0 } }, ms: 380, ease: 'out' },
  { p: {}, ms: 360 },
  { p: { lean: 0, head: 0, aF: [138, -38, 0], aB: ARMS.akimboB, hatX: 0, hatY: 0, hatRot: 0, expr: { eyes: 'happy' } }, ms: 320, ease: 'back' },
];

export const shocked = (): Key[] => [
  { p: { lean: 9, hatY: -24, hatRot: 10, aF: [150, 25, 0], aB: [-150, -25, 0], expr: { eyes: 'wide', brows: 'raised', mouth: 'o', stache: 'droop', red: 0 } }, ms: 170, ease: 'back' },
  { p: { hatY: -10, hatRot: 4 }, ms: 320, ease: 'out' },
  { p: { lean: 4, aF: [130, 30, 0], aB: [-130, -30, 0] }, ms: 600 },
];

export const shrug = (): Key[] => [
  { p: { aF: [58, -76, 0], aB: [-58, 76, 0], head: 6, expr: { brows: 'raised', mouth: 'flat', look: 1, red: 0 } }, ms: 260, ease: 'back' },
  { p: {}, ms: 700 },
  { p: { aF: ARMS.restF, aB: ARMS.restB, head: 0 }, ms: 300 },
];

export const peek = (): Key[] => [
  { p: { lean: -14, head: -8, expr: { brows: 'raised', look: -1 } }, ms: 300, ease: 'out' },
  { p: {}, ms: 900 },
  { p: { lean: 0, head: 0, expr: { brows: 'calm' } }, ms: 300 },
];

export const turn = (): Key[] => [
  { p: { head: 6, expr: { look: 1 } }, ms: 140 },
];
