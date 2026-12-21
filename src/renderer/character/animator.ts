import { NEUTRAL, type Expr, type Joint3, type Pose } from './rig';

/** A pose change: anything left out keeps the stance value. */
export type PosePatch = Partial<Omit<Pose, 'expr'>> & { expr?: Partial<Expr> };
export type Ease = 'linear' | 'in' | 'out' | 'inOut' | 'back';
export interface Key { p: PosePatch; ms: number; ease?: Ease; onStart?: () => void }

const EASE: Record<Ease, (t: number) => number> = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t) => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: Joint3, b: Joint3, t: number): Joint3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function compose(base: Pose, patch: PosePatch): Pose {
  return { ...base, ...patch, expr: { ...base.expr, ...(patch.expr || {}) } } as Pose;
}

/**
 * Plays sequences of key poses with easing. Driven by the caller's frame loop
 * (tick), so nothing runs while the character is hidden.
 */
export class Animator {
  stance: Pose = structuredClone(NEUTRAL);
  current: Pose = structuredClone(NEUTRAL);
  speed = 1;
  private from: Pose = this.current;
  private to: Pose = this.current;
  private t0 = 0;
  private dur = 0;
  private ease: (t: number) => number = EASE.inOut;
  private keys: Key[] = [];
  private idx = 0;
  private loop = false;
  private done: ((ok: boolean) => void) | null = null;

  /** Play keys from the current pose. Resolves true when finished, false if replaced. */
  play(keys: Key[], o: { loop?: boolean } = {}): Promise<boolean> {
    this.cancel();
    this.keys = keys;
    this.loop = !!o.loop;
    this.idx = -1;
    return new Promise((res) => { this.done = res; this.next(performance.now()); });
  }

  cancel() { const d = this.done; this.done = null; this.keys = []; d?.(false); }
  get busy() { return this.keys.length > 0; }

  private next(now: number) {
    this.idx++;
    if (this.idx >= this.keys.length) {
      if (this.loop && this.keys.length) this.idx = 0;
      else { this.keys = []; const d = this.done; this.done = null; d?.(true); return; }
    }
    const k = this.keys[this.idx];
    this.from = this.current;
    this.to = compose(this.stance, k.p);
    // discrete expression parts switch at the start of the move; redness blends
    this.from = { ...this.from, expr: { ...this.to.expr, red: this.from.expr.red } };
    this.t0 = now;
    this.dur = Math.max(1, k.ms / this.speed);
    this.ease = EASE[k.ease ?? 'inOut'];
    k.onStart?.();
  }

  tick(now: number): Pose {
    if (this.keys.length) {
      let t = (now - this.t0) / this.dur;
      if (t >= 1) { this.current = this.to; this.next(now); t = this.keys.length ? (now - this.t0) / this.dur : 1; }
      if (this.keys.length) {
        const e = this.ease(Math.min(1, Math.max(0, t)));
        const a = this.from, b = this.to;
        this.current = {
          ...b,
          x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), lean: lerp(a.lean, b.lean, e), head: lerp(a.head, b.head, e),
          squash: lerp(a.squash, b.squash, e), hatX: lerp(a.hatX, b.hatX, e), hatY: lerp(a.hatY, b.hatY, e), hatRot: lerp(a.hatRot, b.hatRot, e),
          aF: lerp3(a.aF, b.aF, e), aB: lerp3(a.aB, b.aB, e), lF: lerp3(a.lF, b.lF, e), lB: lerp3(a.lB, b.lB, e),
          tail: lerp(a.tail, b.tail, e),
          expr: { ...b.expr, red: lerp(a.expr.red, b.expr.red, e) },
        };
      }
    }
    return this.current;
  }
}
