/**
 * THE RINGMASTER: an articulated flat-vector character.
 *
 * The character is one SVG built from jointed groups (hips, knees, ankles,
 * shoulders, elbows, wrists, neck, hat). A Pose sets joint angles; render()
 * writes the transforms. Forward kinematics gives the whip-handle tip, where a
 * small verlet rope simulation hangs the lash, so it trails, curls and cracks
 * naturally whatever the arm does.
 *
 * Coordinates: character-local units, origin on the ground under his hips,
 * y up is negative, he faces left (toward Claude). Angles in degrees; 0 = limb
 * hanging straight down, positive swings it forward (to his front / screen left).
 */

export type Brows = 'calm' | 'annoyed' | 'angry' | 'furious' | 'raised' | 'happy';
export type Eyes = 'open' | 'wide' | 'closed' | 'squint' | 'happy';
export type Mouth = 'smirk' | 'flat' | 'frown' | 'shout' | 'o' | 'grin' | 'grit';
export type Stache = 'normal' | 'up' | 'droop';
export interface Expr { brows: Brows; eyes: Eyes; mouth: Mouth; stache: Stache; red: number; look: number }
export type Joint3 = [number, number, number];
export interface Pose {
  x: number; y: number; lean: number; head: number; squash: number;
  hatX: number; hatY: number; hatRot: number;
  aF: Joint3; aB: Joint3; lF: Joint3; lB: Joint3;
  tail: number;
  expr: Expr;
  prop: 'none' | 'watch';
}

export const NEUTRAL: Pose = {
  x: 0, y: 0, lean: 0, head: 0, squash: 0,
  hatX: 0, hatY: 0, hatRot: 0,
  aF: [12, 14, 0], aB: [-10, -12, 0], lF: [3, 0, 0], lB: [-3, 0, 0],
  tail: 0,
  expr: { brows: 'calm', eyes: 'open', mouth: 'smirk', stache: 'normal', red: 0, look: -1 },
  prop: 'none',
};

// ---------------------------------------------------------------- geometry
const HIP_Y = -106;                      // hips above the ground
const SHOULDER = { F: [-24, -66], B: [24, -66] } as const;   // relative to hips (torso frame)
const HIP = { F: [-6, 0], B: [6, 0] } as const;
const UPPER = 30, FORE = 28, THIGH = 44, SHIN = 44, HANDLE = 24;
const NECK: [number, number] = [0, -78];
const HAT: [number, number] = [0, -43];  // hat pivot relative to the neck

const INK = '#1d1720';
const OL = `stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
const OLw = (w: number) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const CRIMSON = '#b8263c', CRIMSON_DK = '#931c2f', GOLD = '#f0bf4c', GOLD_LT = '#f8d978', SKIN = '#f2c39c', SKIN_DK = '#e1a882';
const GLOVE = '#fbf7ee', HAT_C = '#231c27';

const rad = (d: number) => (d * Math.PI) / 180;
const rot = ([x, y]: readonly number[], d: number): [number, number] => {
  const c = Math.cos(rad(d)), s = Math.sin(rad(d));
  return [x * c - y * s, x * s + y * c];
};
const add = (a: readonly number[], b: readonly number[]): [number, number] => [a[0] + b[0], a[1] + b[1]];

// ---------------------------------------------------------------- markup
function limb(len: number, width: number, fill: string) {
  const r = width / 2;
  return `<rect x="${-r}" y="${-r}" width="${width}" height="${len + width}" rx="${r}" fill="${fill}" ${OL}/>`;
}
const BOOT = `<path d="M-6 -3 h12 v13 q0 8 -8 8 h-17 q-8 0 -6 -7 q2 -6 19 -14 z" fill="${INK}" ${OL}/>
  <path d="M-19 13 q7 -4 14 -3" stroke="#6b6577" stroke-width="2" fill="none" stroke-linecap="round"/>`;

function svgMarkup(): string {
  const leg = (s: 'F' | 'B') => `
    <g id="leg${s}"> ${limb(THIGH, 12, 'url(#rmStripe)')}
      <g id="shin${s}"> ${limb(SHIN, 11, 'url(#rmStripe)')}
        <g id="foot${s}">${BOOT}</g>
      </g>
    </g>`;
  const arm = (s: 'F' | 'B', fill: string) => `
    <g id="arm${s}"> ${limb(UPPER, 12, fill)}
      <g id="fore${s}"> ${limb(FORE, 11, fill)}
        <rect x="-6.5" y="${FORE - 5}" width="13" height="5" rx="2" fill="${GOLD}" ${OLw(1.8)}/>
        <g id="hand${s}">
          ${s === 'F' ? `<g id="whipHandle"><path d="M0 0 L0 ${HANDLE}" stroke="#3a2312" stroke-width="6" stroke-linecap="round"/>
             <path d="M0 4 L0 ${HANDLE - 2}" stroke="#7a4a22" stroke-width="2" stroke-linecap="round"/>
             <circle cx="0" cy="${HANDLE}" r="3.2" fill="${GOLD}" ${OLw(1.6)}/></g>` : ''}
          ${s === 'F' ? `<g id="watch" style="display:none"><circle cx="-2" cy="10" r="7" fill="${GOLD}" ${OLw(2)}/><circle cx="-2" cy="10" r="4.6" fill="#fffaf0"/><path d="M-2 10 v-3.4 M-2 10 h2.6" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/></g>` : ''}
          <circle cx="0" cy="3" r="7.6" fill="${GLOVE}" ${OL}/>
          <path d="M-4 1 q4 -2 8 0" stroke="#cfc6b4" stroke-width="1.6" fill="none" stroke-linecap="round"/>
        </g>
      </g>
    </g>`;
  return `
  <svg id="rmSvg" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <pattern id="rmStripe" width="7" height="10" patternUnits="userSpaceOnUse">
        <rect width="7" height="10" fill="#f3e8d2"/><rect width="3" height="10" fill="#2b2230"/>
      </pattern>
    </defs>
    <g id="charRoot">
      <ellipse id="shadow" cx="0" cy="3" rx="46" ry="6" fill="#000" opacity=".18"/>
      <g id="rope" pointer-events="none">
        <path id="ropeThick" fill="none" stroke="#4e2f15" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path id="ropeMain" fill="none" stroke="#5e3a1d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <path id="ropeHi" fill="none" stroke="#b07a40" stroke-width="1.1" stroke-dasharray="3 3" stroke-linecap="round"/>
        <path id="ropeTip" fill="none" stroke="#f6eedb" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <g id="rig">
        <g class="body" id="wrapArmB">${arm('B', CRIMSON_DK)}</g>
        <g class="body" id="wrapTails">
          <path id="tailF" d="M-14 -6 L-34 70 L-5 32 Z" fill="${CRIMSON_DK}" ${OL}/>
          <path id="tailB" d="M14 -6 L36 72 L6 32 Z" fill="#7a1220" ${OL}/>
        </g>
        <g id="legs">${leg('B')}${leg('F')}</g>
        <g class="body" id="wrapTorso">
          <path d="M-28 -72 Q0 -82 28 -72 L21 4 Q0 11 -21 4 Z" fill="${CRIMSON}"/>
          <path d="M0 -76 L28 -72 L21 4 Q10 8 0 9 Z" fill="${CRIMSON_DK}"/>
          <path d="M-28 -72 Q0 -82 28 -72 L21 4 Q0 11 -21 4 Z" fill="none" ${OL}/>
          <path d="M-9 -76 L0 -32 L9 -76 Z" fill="#fbf7ee" ${OL}/>
          <path d="M-13 -75 L0 -30 L-7 -73 Z" fill="${INK}"/><path d="M13 -75 L0 -30 L7 -73 Z" fill="${INK}"/>
          <path d="M-8 -72 l8 5 l8 -5 v9 l-8 -5 l-8 5 z" fill="${INK}"/>
          <g stroke="${GOLD}" stroke-width="3.2" stroke-linecap="round"><path d="M-16 -50 h11 M5 -50 h11 M-17 -35 h12 M5 -35 h13 M-18 -20 h13 M5 -20 h14"/></g>
          <g fill="${GOLD_LT}" ${OLw(1.6)}><circle cx="-15" cy="-50" r="3"/><circle cx="15" cy="-50" r="3"/><circle cx="-16" cy="-35" r="3"/><circle cx="16" cy="-35" r="3"/><circle cx="-17" cy="-20" r="3"/><circle cx="17" cy="-20" r="3"/></g>
          <path d="M-34 -70 q8 -8 18 -2 l-4 8 q-8 -4 -14 2 z" fill="${GOLD}" ${OL}/>
          <path d="M34 -70 q-8 -8 -18 -2 l4 8 q8 -4 14 2 z" fill="${GOLD}" ${OL}/>
          <g id="head">
            <rect x="-6" y="-10" width="12" height="14" fill="${SKIN_DK}" ${OL}/>
            <ellipse cx="0" cy="-24" rx="18" ry="21" fill="${SKIN}" ${OL}/>
            <path d="M0 -45 a18 21 0 0 1 18 21 a18 21 0 0 1 -9 18 q6 -17 -9 -39z" fill="${SKIN_DK}"/>
            <ellipse id="redFace" cx="0" cy="-24" rx="17" ry="20" fill="#ff3d3d" opacity="0"/>
            <ellipse cx="15" cy="-22" rx="3.6" ry="5" fill="${SKIN_DK}" ${OL}/>
            <g id="brows"></g><g id="eyes"></g>
            <path d="M-6 -24 q-7 6 -1 9" stroke="#c4835c" stroke-width="2.2" fill="none" stroke-linecap="round"/>
            <g id="mouth"></g><g id="stache"></g>
            <g id="sweat" style="display:none"><path d="M20 -38 q4 6 0 9 q-4 -3 0 -9z" fill="#8fd3ff" ${OLw(1.4)}/></g>
            <g id="hat">
              <ellipse cx="0" cy="0" rx="30" ry="6.5" fill="${INK}"/>
              <path d="M-17 0 L-15 -46 Q0 -52 15 -46 L17 0 Z" fill="${HAT_C}" ${OL}/>
              <path d="M-11 -42 L-12 -4" stroke="#4a4152" stroke-width="3" stroke-linecap="round"/>
              <path d="M-16 -12 L16 -12 L17 -2 L-17 -2 Z" fill="${CRIMSON}" ${OLw(2)}/>
              <circle cx="11" cy="-7" r="3" fill="${GOLD}"/>
            </g>
          </g>
        </g>
        <g class="body" id="wrapArmF">${arm('F', CRIMSON)}</g>
      </g>
    </g>
  </svg>`;
}

// ---------------------------------------------------------------- face parts
const BROWS: Record<Brows, string> = {
  calm: 'M-18 -33 q5 -4 10 -1 M0 -34 q5 -3 10 1',
  annoyed: 'M-18 -34 q5 -1 10 2 M0 -32 q5 -3 10 -1',
  angry: 'M-18 -36 l11 5 M-1 -31 l11 -5',
  furious: 'M-19 -38 l12 7 M-2 -31 l13 -7',
  raised: 'M-18 -39 q5 -5 10 -1 M0 -40 q5 -4 10 1',
  happy: 'M-18 -35 q5 -5 10 -1 M0 -36 q5 -4 10 1',
};
function eyesMarkup(e: Eyes, look: number) {
  const dx = look * 1.6;
  const pos = [[-12, -26], [5, -26]];
  return pos.map(([x, y]) => {
    switch (e) {
      case 'wide': return `<circle cx="${x}" cy="${y}" r="5" fill="#fff" ${OLw(1.8)}/><circle cx="${x + dx}" cy="${y}" r="2.2" fill="${INK}"/>`;
      case 'closed': return `<path d="M${x - 3.5} ${y} q3.5 3 7 0" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
      case 'happy': return `<path d="M${x - 3.5} ${y + 1} q3.5 -4 7 0" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
      case 'squint': return `<path d="M${x - 3.5} ${y} h7" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`;
      default: return `<ellipse cx="${x + dx}" cy="${y}" rx="2.5" ry="3.1" fill="${INK}"/><circle cx="${x + dx + 0.9}" cy="${y - 1}" r=".95" fill="#fff"/>`;
    }
  }).join('');
}
const MOUTH: Record<Mouth, string> = {
  smirk: `<path d="M-9 -5 q5 3 10 -1" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  flat: `<path d="M-8 -4 h9" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`,
  frown: `<path d="M-9 -2 q5 -4 10 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  grit: `<rect x="-10" y="-7" width="13" height="6" rx="2" fill="#fff" ${OLw(1.8)}/><path d="M-6 -7 v6 M-2 -7 v6" stroke="${INK}" stroke-width="1.2"/>`,
  shout: `<path d="M-11 -8 q6 -2 13 0 q0 11 -6.5 12 q-6.5 -1 -6.5 -12z" fill="#5a1520" ${OLw(1.8)}/><path d="M-10 -7 h11" stroke="#fff" stroke-width="2.4"/><ellipse cx="-4.5" cy="1" rx="3.5" ry="2" fill="#e0606c"/>`,
  o: `<ellipse cx="-4" cy="-3" rx="3.4" ry="4.2" fill="#5a1520" ${OLw(1.8)}/>`,
  grin: `<path d="M-11 -7 q6.5 2 13 0 q-1 9 -6.5 9 q-5.5 0 -6.5 -9z" fill="#5a1520" ${OLw(1.8)}/><path d="M-10 -6 h11" stroke="#fff" stroke-width="2.6"/>`,
};
const STACHE: Record<Stache, string> = {
  normal: 'M-3 -11 Q-13 -16 -21 -11 Q-28 -7 -33 -15 Q-31 -4 -19 -4 Q-9 -4 -3 -8 Q3 -4 13 -4 Q25 -4 27 -15 Q22 -7 15 -11 Q7 -16 -3 -11 Z',
  up: 'M-3 -11 Q-13 -16 -21 -13 Q-30 -12 -32 -22 Q-34 -6 -19 -5 Q-9 -4 -3 -8 Q3 -4 13 -5 Q28 -6 26 -22 Q24 -12 15 -13 Q7 -16 -3 -11 Z',
  droop: 'M-3 -11 Q-13 -15 -21 -9 Q-27 -3 -28 4 Q-31 -2 -20 -3 Q-9 -3 -3 -7 Q3 -3 14 -3 Q25 -2 22 4 Q21 -3 15 -9 Q7 -15 -3 -11 Z',
};

// ---------------------------------------------------------------- rope (whip lash)
const SEGS = 20, SEG_LEN = 8.8;
interface P { x: number; y: number; px: number; py: number }

export class Rig {
  readonly el: SVGSVGElement;
  private g: Record<string, SVGGElement | SVGElement> = {};
  private lastExpr = '';
  private rope: P[] = [];
  whipOut = false;
  facingRight = false;
  onCrack: (x: number, y: number, speed: number) => void = () => {};
  private lastCrack = 0;
  private handleTip: [number, number] = [0, 0];
  private handleDir: [number, number] = [0, 1];
  hatTop: [number, number] = [0, -300];
  pose: Pose = structuredClone(NEUTRAL);

  constructor(host: HTMLElement) {
    host.innerHTML = svgMarkup();
    this.el = host.querySelector('#rmSvg') as SVGSVGElement;
    for (const id of ['charRoot', 'shadow', 'legF', 'shinF', 'footF', 'legB', 'shinB', 'footB', 'armF', 'foreF', 'handF', 'armB', 'foreB', 'handB',
      'head', 'hat', 'brows', 'eyes', 'mouth', 'stache', 'redFace', 'sweat', 'watch', 'whipHandle', 'rope', 'ropeThick', 'ropeMain', 'ropeHi', 'ropeTip', 'tailF', 'tailB', 'legs']) {
      this.g[id] = this.el.querySelector('#' + id) as SVGGElement;
    }
    this.resetRope();
  }

  /** Place the character: origin (ground under hips) at window (x, y), uniform scale. */
  place(x: number, y: number, scale: number) {
    this.g.charRoot.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${(this.facingRight ? -scale : scale).toFixed(4)} ${scale.toFixed(4)})`);
  }

  setSweat(on: boolean) { (this.g.sweat as SVGElement).style.display = on ? '' : 'none'; }

  // forward kinematics for one arm/leg chain
  private chain(base: [number, number], baseAngle: number, j: Joint3, l1: number, l2: number) {
    const a1 = baseAngle + j[0];
    const mid = add(base, rot([0, l1], a1));
    const a2 = a1 + j[1];
    const end = add(mid, rot([0, l2], a2));
    return { a1, a2, a3: a2 + j[2], mid, end };
  }

  render(p: Pose) {
    this.pose = p;
    const hip: [number, number] = [p.x, HIP_Y + p.y + p.squash];
    const body = `translate(${hip[0].toFixed(2)} ${hip[1].toFixed(2)}) rotate(${p.lean.toFixed(2)})`;
    for (const el of this.el.querySelectorAll('.body')) el.setAttribute('transform', body);
    const J = (id: string, x: number, y: number, a: number) => this.g[id].setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${a.toFixed(2)})`);

    // arms (inside the torso frame)
    for (const s of ['F', 'B'] as const) {
      const j = s === 'F' ? p.aF : p.aB;
      J('arm' + s, SHOULDER[s][0], SHOULDER[s][1], j[0]);
      J('fore' + s, 0, UPPER, j[1]);
      J('hand' + s, 0, FORE, j[2]);
    }
    // legs hang from the hips (not leaning with the torso)
    this.g.legs.setAttribute('transform', `translate(${hip[0].toFixed(2)} ${hip[1].toFixed(2)})`);
    for (const s of ['F', 'B'] as const) {
      const j = s === 'F' ? p.lF : p.lB;
      J('leg' + s, HIP[s][0], HIP[s][1], j[0]);
      J('shin' + s, 0, THIGH, j[1]);
      J('foot' + s, 0, SHIN, j[2]);
    }
    J('tailF', 0, 0, p.tail); J('tailB', 0, 0, p.tail * 0.8);
    J('head', NECK[0], NECK[1], p.head);
    this.g.hat.setAttribute('transform', `translate(${(HAT[0] + p.hatX).toFixed(2)} ${(HAT[1] + p.hatY).toFixed(2)}) rotate(${p.hatRot.toFixed(2)})`);
    const lift = Math.max(0, -p.y);
    this.g.shadow.setAttribute('rx', String(Math.max(18, 46 - lift * 0.35)));
    this.g.shadow.setAttribute('opacity', String(Math.max(0.06, 0.18 - lift * 0.002)));
    (this.g.watch as SVGElement).style.display = p.prop === 'watch' ? '' : 'none';
    (this.g.whipHandle as SVGElement).style.display = this.whipOut ? '' : 'none';
    (this.g.rope as SVGElement).style.display = this.whipOut ? '' : 'none';

    // expression (only rebuilt when it changes)
    const e = p.expr;
    const key = JSON.stringify([e.brows, e.eyes, e.mouth, e.stache, Math.round(e.look * 4)]);
    if (key !== this.lastExpr) {
      this.lastExpr = key;
      this.g.brows.innerHTML = `<path d="${BROWS[e.brows]}" stroke="${INK}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
      this.g.eyes.innerHTML = eyesMarkup(e.eyes, e.look);
      this.g.mouth.innerHTML = MOUTH[e.mouth];
      this.g.stache.innerHTML = `<path d="${STACHE[e.stache]}" fill="${INK}"/>`;
    }
    this.g.redFace.setAttribute('opacity', (e.red * 0.42).toFixed(3));

    // kinematics for the whip handle tip and hat top (character space)
    const sh = add(hip, rot(SHOULDER.F, p.lean));
    const arm = this.chain(sh, p.lean, p.aF, UPPER, FORE);
    const handA = arm.a3;
    this.handleDir = rot([0, 1], handA);
    this.handleTip = add(arm.end, rot([0, HANDLE], handA));
    const neck = add(hip, rot(NECK, p.lean));
    const hatPivot = add(neck, rot([HAT[0] + p.hatX, HAT[1] + p.hatY], p.lean + p.head));
    this.hatTop = add(hatPivot, rot([0, -50], p.lean + p.head + p.hatRot));
  }

  // ---------------------------------------------------------------- rope physics
  resetRope() {
    const [tx, ty] = this.handleTip;
    this.rope = Array.from({ length: SEGS + 1 }, (_, i) => ({ x: tx - i * 1.5, y: ty + i * SEG_LEN * 0.6, px: tx - i * 1.5, py: ty + i * SEG_LEN * 0.6 }));
  }

  stepRope(dt: number, now: number) {
    if (!this.whipOut) return;
    dt = Math.min(dt, 1 / 30);
    const g = 1500, damp = 0.985;
    const R = this.rope;
    for (let i = 1; i < R.length; i++) {
      const p = R[i];
      const vx = (p.x - p.px) * damp, vy = (p.y - p.py) * damp;
      p.px = p.x; p.py = p.y;
      p.x += vx; p.y += vy + g * dt * dt;
    }
    const [tx, ty] = this.handleTip, [dx, dy] = this.handleDir;
    R[0].x = R[0].px = tx; R[0].y = R[0].py = ty;
    for (let it = 0; it < 16; it++) {
      // the first segment continues the handle's direction (stiff "fall" of the whip)
      R[1].x += (tx + dx * SEG_LEN - R[1].x) * 0.5;
      R[1].y += (ty + dy * SEG_LEN - R[1].y) * 0.5;
      for (let i = 0; i < SEGS; i++) {
        const a = R[i], b = R[i + 1];
        const ddx = b.x - a.x, ddy = b.y - a.y;
        const d = Math.hypot(ddx, ddy) || 0.0001;
        const diff = (d - SEG_LEN) / d;
        if (i === 0) { b.x -= ddx * diff; b.y -= ddy * diff; }
        else { a.x += ddx * diff * 0.5; a.y += ddy * diff * 0.5; b.x -= ddx * diff * 0.5; b.y -= ddy * diff * 0.5; }
      }
      // light bending stiffness near the handle
      for (let i = 0; i < 6; i++) {
        const a = R[i], b = R[i + 2];
        const ddx = b.x - a.x, ddy = b.y - a.y;
        const d = Math.hypot(ddx, ddy) || 0.0001;
        const want = SEG_LEN * 1.92;
        if (d < want) {
          const diff = ((d - want) / d) * 0.25;
          if (i > 0) { a.x += ddx * diff; a.y += ddy * diff; }
          b.x -= ddx * diff; b.y -= ddy * diff;
        }
      }
      R[0].x = tx; R[0].y = ty;
      for (const p of R) if (p.y > 0) { p.y = 0; p.px = p.x - (p.x - p.px) * 0.55; }
    }
    // crack detection: the tip breaking the "sound barrier"
    const tip = R[R.length - 1];
    const speed = Math.hypot(tip.x - tip.px, tip.y - tip.py) / dt;
    if (speed > 1900 && now - this.lastCrack > 280) { this.lastCrack = now; this.onCrack(tip.x, tip.y, speed); }
  }

  drawRope() {
    if (!this.whipOut) return;
    const R = this.rope;
    const path = (from: number, to: number) => {
      let d = `M${R[from].x.toFixed(1)} ${R[from].y.toFixed(1)}`;
      for (let i = from + 1; i < to; i++) {
        const mx = (R[i].x + R[i + 1].x) / 2, my = (R[i].y + R[i + 1].y) / 2;
        d += ` Q${R[i].x.toFixed(1)} ${R[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
      }
      d += ` L${R[to].x.toFixed(1)} ${R[to].y.toFixed(1)}`;
      return d;
    };
    const all = path(0, R.length - 1);
    this.g.ropeThick.setAttribute('d', path(0, 8));
    this.g.ropeMain.setAttribute('d', all);
    this.g.ropeHi.setAttribute('d', all);
    this.g.ropeTip.setAttribute('d', path(R.length - 3, R.length - 1));
  }

  /** Character-space point -> the SVG's (window) coordinates, given placement. */
  static toWindow(pt: [number, number], origin: [number, number], scale: number, facingRight: boolean): [number, number] {
    return [origin[0] + pt[0] * scale * (facingRight ? -1 : 1), origin[1] + pt[1] * scale];
  }
  ropeTip(): [number, number] { const t = this.rope[this.rope.length - 1]; return [t.x, t.y]; }
}
