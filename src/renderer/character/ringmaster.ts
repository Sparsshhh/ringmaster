import type { DonState, Level, Settings } from '../../shared/types';
import { charHeight, DEFAULT_TARGET } from '../../shared/config';
import { DialogueEngine } from '../dialogue/dialogueEngine';
import type { Category } from '../dialogue/dialogues';
import { Rig, NEUTRAL, type Pose } from './rig';
import { Animator, compose, type Key } from './animator';
import * as M from './moves';
import { SpeechBubble } from './SpeechBubble';
import { Effects } from './effects';
import { Sound } from './sound';

/**
 * THE RINGMASTER's brain. He lives on his home edge (left by default). While
 * Claude works he patrols: walks over to the whip target (Claude's build status,
 * which you mark once in settings), whips it, walks back home, and comes again,
 * more often and more violently the longer Claude takes.
 *
 * One requestAnimationFrame loop drives poses, the whip rope and movement, and
 * it only runs while he is on screen.
 */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const chance = (p: number) => Math.random() < p;
const RANK: Record<Level, number> = { calm: 0, impatient: 1, angry: 2, furious: 3, tantrum: 4 };
const CRACK_WORDS = ['CRACK!', 'WHAP!', 'SNAP!', 'KRAK!'];
const UNITS_TALL = 282;     // character height in rig units (boots to hat top)
const REACH = 255;          // rig units from his feet to where the whip cracks (horizontal)
const CRACK_HEIGHT = 165;   // rig units above his feet where the crack lands
const WALK_SPEED: Record<Level, number> = { calm: 240, impatient: 280, angry: 360, furious: 520, tantrum: 680 }; // px/s

type RSettings = Settings & { resolvedBoss: string };
interface Move { fx: number; fy: number; tx: number; ty: number; t0: number; ms: number; res: (ok: boolean) => void }

export class Ringmaster {
  phase: 'off' | 'entering' | 'on' | 'exiting' | 'peeking' = 'off';
  state: DonState = { mode: 'IDLE', sessions: 0, at: 0 };
  settings: RSettings | null = null;
  readonly rig: Rig;
  readonly anim = new Animator();
  readonly bubble: SpeechBubble;
  readonly fx: Effects;
  readonly sound = new Sound();
  readonly talk = new DialogueEngine();
  private gen = 0;
  x = 0;
  gy = 0;                    // y of his feet (window coords)
  private move: Move | null = null;
  private raf = 0;
  private lastT = 0;
  private appliedKey = '';
  private justEntered = false;
  private peak: Level = 'calm';
  private signatureSaid = false;
  private atTarget = false;  // cracks land on the target while true
  private liveTarget: { x: number; y: number } | null = null; // from the followed window, refreshed before each trip
  locked = false;            // being dragged

  constructor(private els: { world: HTMLElement; rigHost: HTMLElement; fx: HTMLElement; bubble: HTMLElement; bubbleText: HTMLElement; stage: HTMLElement },
    private api: { hidden(): void; resolveTarget(): Promise<{ x: number; y: number } | null> }) {
    this.rig = new Rig(els.rigHost);
    this.bubble = new SpeechBubble(els.bubble, els.bubbleText);
    this.fx = new Effects(els.fx);
    this.fx.px = 2;
    this.rig.onCrack = (cx, cy, speed) => this.onCrack(cx, cy, speed);
  }

  // ------------------------------------------------------------ geometry
  get sc() { return charHeight(this.settings?.size ?? 3) / UNITS_TALL; }
  get k() { return ({ 1: 0.6, 2: 1, 3: 1.6 } as const)[this.settings?.intensity ?? 2]; }
  get leftHome() { return (this.settings?.edge ?? 'left') === 'left'; }
  get W() { return window.innerWidth; }
  get H() { return window.innerHeight; }
  get homeY() { return this.H - 6 - Math.min(this.H * 0.6, this.settings?.position?.bottom ?? 0); }
  get homeX() { return this.leftHome ? 48 * this.sc + 6 : this.W - 48 * this.sc - 6; }
  get offX() { return this.leftHome ? -95 * this.sc : this.W + 95 * this.sc; }
  /** The whip target in window coordinates. */
  get target() {
    const t = this.liveTarget ?? this.settings?.target ?? DEFAULT_TARGET;
    return { x: t.x * this.W, y: t.y * this.H };
  }
  /** Where to stand so the crack lands on the target, and which way to face. */
  standSpot() {
    const t = this.target, sc = this.sc;
    const fromLeft = this.x <= t.x;
    let x = fromLeft ? t.x - REACH * sc : t.x + REACH * sc;
    let y = t.y + CRACK_HEIGHT * sc;
    x = Math.max(40 * sc, Math.min(this.W - 40 * sc, x));
    y = Math.max(UNITS_TALL * sc + 30, Math.min(this.H - 6, y));
    return { x, y, faceRight: fromLeft };
  }

  /** character space -> window coordinates */
  toWindow(pt: [number, number]) {
    const [wx, wy] = Rig.toWindow(pt, [this.x, this.gy], this.sc, this.rig.facingRight);
    return { x: wx, y: wy };
  }

  applySettings(s: RSettings) {
    const before = this.settings;
    this.settings = s;
    this.bubble.muted = s.muted;
    if (s.muted) this.bubble.hide();
    this.sound.enabled = s.sound;
    this.anim.speed = ({ 1: 0.85, 2: 1, 3: 1.2 } as const)[s.intensity];
    document.documentElement.dataset.size = String(s.size);
    // home moved (drag or settings): if he's idling at home, walk to the new spot
    if (before && (before.edge !== s.edge || before.position?.bottom !== s.position?.bottom) && this.phase === 'on' && !this.atTarget && !this.locked) {
      this.rig.facingRight = this.homeX > this.x;
      void this.moveTo(this.homeX, this.homeY, 500);
    }
  }

  // ------------------------------------------------------------ frame loop (only while visible)
  private startLoop() {
    if (this.raf) return;
    this.lastT = performance.now();
    const tick = (now: number) => {
      this.raf = 0;
      if (this.phase === 'off') return;
      const dt = Math.min(0.05, (now - this.lastT) / 1000);
      this.lastT = now;
      if (this.move && !this.locked) {
        const m = this.move;
        const t = Math.min(1, (now - m.t0) / m.ms);
        this.x = m.fx + (m.tx - m.fx) * t;
        this.gy = m.fy + (m.ty - m.fy) * t;
        if (t >= 1) { this.move = null; m.res(true); }
      }
      const pose = this.anim.tick(now);
      this.rig.render(pose);
      this.rig.place(this.x, this.gy, this.sc);
      this.rig.stepRope(dt / 2, now); this.rig.stepRope(dt / 2, now);
      this.rig.drawRope();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
  private stopLoop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; }

  private moveTo(x: number, y: number, ms: number): Promise<boolean> {
    if (this.move) { const m = this.move; this.move = null; m.res(false); }
    return new Promise((res) => { this.move = { fx: this.x, fy: this.gy, tx: x, ty: y, t0: performance.now(), ms: Math.max(1, ms), res }; });
  }
  private stopMove() { if (this.move) { const m = this.move; this.move = null; m.res(false); } }

  /** Walk (with the run cycle) to a point, facing the direction of travel. */
  private async walk(g: number, x: number, y: number, speed: number, whip = this.rig.whipOut) {
    const dist = Math.hypot(x - this.x, y - this.gy);
    if (dist < 3) return true;
    this.rig.facingRight = x > this.x;
    void this.anim.play(M.run(whip), { loop: true });
    const ok = await this.moveTo(x, y, (dist / speed) * 1000 / this.anim.speed);
    if (g === this.gen) this.anim.cancel();
    return ok && this.alive(g);
  }

  /** Window point -> is it on the Ringmaster? (painted SVG parts only) */
  hit(cx: number, cy: number) {
    if (this.phase === 'off') return false;
    const el = document.elementFromPoint(cx, cy);
    return !!el?.closest?.('#rig');
  }

  // ------------------------------------------------------------ speech & effects
  private vars() { return { BOSS: this.settings?.resolvedBoss || 'BOSS', N: this.state.sessions || 1 }; }
  say(cat: Category, o: { shout?: boolean; sticky?: boolean; duration?: number } = {}) {
    const text = this.talk.pick(cat, this.vars());
    this.talk.lastAt = Date.now();
    const top = this.toWindow(this.rig.hatTop);
    // the bubble opens toward the middle of the screen
    this.bubble.say(text, { x: top.x, y: top.y - 4 }, this.x > this.W / 2 ? 'right' : 'left', o);
  }
  private sayIfDue(cat: Category, base: number, o: { shout?: boolean } = {}) {
    if (this.talk.due(Date.now(), DialogueEngine.gapMs(base, this.settings?.dialogueFrequency ?? 2))) this.say(cat, o);
  }
  private onCrack(cx: number, cy: number, speed: number) {
    if (this.phase !== 'on') return;
    const tip = this.toWindow([cx, cy]);
    const power = Math.min(1, (speed - 1900) / 2500);
    this.fx.sparks(tip.x, tip.y, Math.round((4 + power * 4) * this.k));
    // when he's whipping the build status, the hit lands right on it
    const p = this.atTarget ? this.target : tip;
    this.fx.burst(p.x, p.y, power > 0.3 || this.atTarget);
    if (this.atTarget) { this.fx.ring(p.x, p.y); this.fx.sparks(p.x, p.y, Math.round(8 * this.k)); }
    if (this.atTarget || chance(0.45 + 0.3 * this.k)) this.fx.word(p.x, p.y - 18, CRACK_WORDS[Math.floor(Math.random() * CRACK_WORDS.length)], power > 0.5);
    this.sound.crack();
  }
  private land() {
    if (this.phase !== 'on') return;
    const f = this.toWindow([-6, 0]);
    this.fx.dust(f.x, f.y, Math.round(5 * this.k));
    this.sound.stomp();
    if (this.k > 1.2) this.els.stage.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(2px,-2px)' }, { transform: 'translate(-2px,2px)' }, { transform: 'translate(0,0)' }], { duration: 150 });
  }
  private moods(level: Level) {
    const head = this.toWindow(this.rig.hatTop);
    if (RANK[level] >= 2 && chance(0.35 * this.k)) this.fx.anger(head.x + 18, head.y + 40);
    if (RANK[level] >= 3 && chance(0.35 * this.k)) this.fx.steam(head.x, head.y + 4);
  }

  // ------------------------------------------------------------ state flow
  setState(st: DonState) {
    if (st.mode === 'WORKING' && st.level && RANK[st.level] > RANK[this.peak]) this.peak = st.level;
    this.state = st;
    this.settle();
  }
  private settle() {
    const want = this.state.mode !== 'IDLE';
    if ((this.phase === 'off' || this.phase === 'peeking') && want) this.enter();
    else if (this.phase === 'on' && !want) this.exit();
    else if (this.phase === 'on' && want) this.apply();
  }

  private stance(whip: boolean, extra: Partial<Pose> = {}) {
    this.anim.stance = compose(NEUTRAL, whip ? { aF: M.ARMS.readyF, aB: M.ARMS.akimboB, ...extra } : extra);
  }
  private setWhip(out: boolean) {
    if (out && !this.rig.whipOut) { this.rig.whipOut = true; this.rig.resetRope(); }
    if (!out) this.rig.whipOut = false;
  }

  private async enter() {
    this.phase = 'entering';
    const g = ++this.gen;
    this.appliedKey = '';
    this.peak = 'calm';
    this.signatureSaid = false;
    this.atTarget = false;
    this.setWhip(false);
    this.stance(false);
    this.anim.current = structuredClone(NEUTRAL);
    this.els.stage.hidden = false;
    this.x = this.offX; this.gy = this.homeY;
    this.startLoop();
    this.rig.facingRight = this.leftHome;
    void this.anim.play(M.run(false), { loop: true });
    await this.moveTo(this.homeX, this.homeY, Math.max(650, Math.abs(this.homeX - this.offX) * 3.6 / this.anim.speed));
    if (g !== this.gen) return;
    const f = this.toWindow([-6, 0]);
    this.fx.dust(f.x, f.y, 4, this.leftHome ? -1 : 1);
    await this.anim.play(M.skid());
    if (g !== this.gen) return;
    this.phase = 'on';
    this.justEntered = true;
    this.settle();
  }

  private async exit() {
    this.phase = 'exiting';
    const g = ++this.gen;
    const leaving = this.appliedKey.split('|')[0];
    this.appliedKey = '';
    this.atTarget = false;
    this.stopMove();
    if (leaving !== 'COMPLETED' && leaving !== 'INTERRUPTED') this.bubble.hide();
    if (this.rig.whipOut) await this.anim.play(M.putAway(() => this.setWhip(false)));
    if (g !== this.gen) return;
    this.stance(false);
    // head back to his home edge and off screen
    this.rig.facingRight = this.offX > this.x;
    void this.anim.play(M.run(false), { loop: true });
    const dist = Math.hypot(this.offX - this.x, this.homeY - this.gy);
    await this.moveTo(this.offX, this.homeY, Math.max(600, dist * 2.4 / this.anim.speed));
    if (g !== this.gen) return;
    this.anim.cancel();
    this.bubble.hide();
    this.fx.clear();
    this.els.stage.hidden = true;
    this.phase = 'off';
    this.stopLoop();
    this.api.hidden();
    this.settle();
  }

  async peek() {
    if (this.phase !== 'off') return;
    this.phase = 'peeking';
    const g = ++this.gen;
    this.setWhip(false); this.stance(false);
    this.anim.current = structuredClone(NEUTRAL);
    this.els.stage.hidden = false;
    this.rig.facingRight = this.leftHome;
    this.x = this.offX; this.gy = this.homeY;
    this.startLoop();
    await this.moveTo(this.leftHome ? -8 * this.sc : this.W + 8 * this.sc, this.homeY, 500);
    if (g !== this.gen) return;
    await this.anim.play(M.peek());
    if (g !== this.gen) return;
    await this.moveTo(this.offX, this.homeY, 450);
    if (g !== this.gen) return;
    this.els.stage.hidden = true;
    this.phase = 'off';
    this.stopLoop();
    this.api.hidden();
  }

  private apply() {
    const st = this.state;
    const key = [st.mode, st.level, st.waitingReason, st.errorKind, st.othersBusy, st.preview].join('|');
    if (key === this.appliedKey) return;
    this.appliedKey = key;
    const entered = this.justEntered;
    this.justEntered = false;
    const g = ++this.gen;
    this.stopMove();
    this.anim.cancel();
    const run: Record<string, () => Promise<void>> = {
      WORKING: () => this.working(g, st.level ?? 'calm', entered),
      WAITING: () => this.waiting(g),
      COMPLETED: () => this.completed(g),
      ERROR: () => this.error(g),
      INTERRUPTED: () => this.interrupted(g),
    };
    run[st.mode]?.().catch((e) => console.error(e));
  }

  private alive(g: number) { return g === this.gen && this.phase === 'on'; }
  private async go(g: number, keys: Key[], o: { loop?: boolean } = {}) {
    if (!this.alive(g)) return false;
    return this.anim.play(keys, o);
  }
  private async draw(g: number) {
    if (this.rig.whipOut) return;
    await this.go(g, M.drawWhip(() => this.setWhip(true)));
    this.stance(true, { expr: { ...NEUTRAL.expr, brows: 'angry', mouth: 'grit' } });
  }
  private async holster(g: number) {
    if (!this.rig.whipOut) return;
    await this.go(g, M.putAway(() => this.setWhip(false)));
    this.stance(false);
  }
  private async goHome(g: number, level: Level) {
    this.atTarget = false;
    const ok = await this.walk(g, this.homeX, this.homeY, WALK_SPEED[level]);
    if (ok) this.rig.facingRight = this.leftHome;   // face the screen
    return ok;
  }
  private async goToTarget(g: number, level: Level) {
    try { this.liveTarget = await this.api.resolveTarget(); } catch { this.liveTarget = null; }
    if (!this.alive(g)) return false;
    const s = this.standSpot();
    const ok = await this.walk(g, s.x, s.y, WALK_SPEED[level]);
    if (ok) { this.rig.facingRight = s.faceRight; this.atTarget = true; }
    return ok;
  }
  private fixHat() { this.anim.current = { ...this.anim.current, hatRot: 0 }; }

  // ------------------------------------------------------------ behaviours
  private async working(g: number, level: Level, entered: boolean) {
    const patrol = this.settings?.patrol !== false;
    const multi = (this.state.sessions || 1) > 1;
    const talk = (cat: Category, gap: number, shout = false) => {
      if (multi && chance(0.25)) this.sayIfDue('multi', gap, { shout }); else this.sayIfDue(cat, gap, { shout });
    };

    if (level === 'calm') {
      await this.holster(g);
      this.stance(false);
      if (!this.atTarget) this.rig.facingRight = this.leftHome;
      if (entered) { this.say('start'); await this.go(g, M.tipHat()); }
      while (this.alive(g)) {
        await this.go(g, M.idle());
        if (!this.alive(g)) return;
        if (chance(0.3)) await this.go(g, M.twirl());
        this.sayIfDue('calm', 12_000);
      }
      return;
    }

    if (level === 'impatient') {
      await this.holster(g);
      this.stance(false, { expr: { ...NEUTRAL.expr, brows: 'annoyed', mouth: 'flat' } });
      this.say(entered ? 'start' : 'impatient');
      while (this.alive(g)) {
        if (patrol) {
          // stroll over, glare at the build status, tap a foot, check the watch, stroll back
          if (!(await this.goToTarget(g, level))) return;
          this.stance(false, { expr: { ...NEUTRAL.expr, brows: 'annoyed', mouth: 'flat' } });
          talk('impatient', 6000);
          for (let i = 0; i < 3 && this.alive(g); i++) await this.go(g, M.tap());
          if (this.alive(g) && chance(0.6)) await this.go(g, M.watch());
          if (!(await this.goHome(g, level))) return;
          await this.go(g, M.idle());
          await sleep(rand(3000, 5000) / this.k);
        } else {
          const r = Math.random();
          if (r < 0.45) { for (let i = 0; i < 3 && this.alive(g); i++) await this.go(g, M.tap()); }
          else if (r < 0.75) await this.go(g, M.watch());
          else await this.go(g, M.shake());
          talk('impatient', 7000);
        }
      }
      return;
    }

    // angry / furious / tantrum: whip the build status, go back, come again
    const tantrum = level === 'tantrum', furious = level === 'furious';
    const expr = { ...NEUTRAL.expr, brows: tantrum || furious ? 'furious' as const : 'angry' as const, mouth: tantrum || furious ? 'shout' as const : 'grit' as const, red: tantrum ? 0.8 : furious ? 0.55 : 0.25 };
    if (tantrum && !this.signatureSaid) { this.signatureSaid = true; this.say('signature', { shout: true, duration: 5200 }); }
    else if (level === 'angry' && !this.rig.whipOut) {
      this.say('angry', { shout: true });
      await this.go(g, M.angry());
      await this.go(g, M.stomp(() => this.land()));
    } else this.say(tantrum ? 'tantrum' : 'furious', { shout: true });
    await this.draw(g);
    this.stance(true, { expr });
    const cracks = tantrum ? 5 : furious ? 4 : 3;
    const power = tantrum ? 1 : furious ? 0.7 : 0.35;
    const rest = tantrum ? [700, 1400] : furious ? [1600, 2600] : [3000, 4500];

    while (this.alive(g)) {
      if (patrol && !(await this.goToTarget(g, level))) return;
      this.stance(true, { expr });
      if (tantrum && chance(0.5)) { await this.go(g, M.hatFly()); this.fixHat(); }
      for (let i = 0; i < cracks && this.alive(g); i++) {
        await this.go(g, M.crack(power));
        if ((furious || tantrum) && i === 1 && this.alive(g)) await this.go(g, M.jump(() => this.land(), tantrum ? 50 : 38));
      }
      if (!this.alive(g)) return;
      this.moods(level);
      talk(tantrum ? 'tantrum' : furious ? 'furious' : 'angry', tantrum ? 4000 : 5500, true);
      if (patrol) { if (!(await this.goHome(g, level))) return; }
      if (furious || tantrum) await this.go(g, M.stomp(() => this.land()));
      await sleep(rand(rest[0], rest[1]) / this.k);
    }
  }

  private async waiting(g: number) {
    this.atTarget = false;
    await this.holster(g);
    this.stance(false);
    const nag = this.state.waitingReason === 'idle_prompt';
    this.say(nag ? 'nag' : 'waiting', { sticky: true });
    await this.go(g, M.waitPose());
    this.stance(false, { aF: M.ARMS.akimboF, aB: M.ARMS.akimboB, head: 7, lean: 2, expr: { ...NEUTRAL.expr, brows: 'annoyed', mouth: 'flat', look: 1 } });
    let last = Date.now();
    while (this.alive(g)) {
      await this.go(g, M.waitTap());
      if (Date.now() - last > 10_000 && this.alive(g)) { last = Date.now(); this.say(nag ? 'nag' : 'waiting', { sticky: true }); }
    }
  }

  private async completed(g: number) {
    this.atTarget = false;
    await this.holster(g);
    this.stance(false);
    if (!this.alive(g)) return;
    const top = this.toWindow(this.rig.hatTop);
    this.fx.confetti(top.x, top.y + 30, Math.round((this.state.othersBusy ? 14 : 30) * this.k));
    this.sound.win();
    if (this.state.othersBusy) { this.say('completeQuick'); await this.go(g, M.tipHat()); return; }
    this.say(RANK[this.peak] >= 2 ? 'completeLong' : 'complete', { shout: true });
    this.peak = 'calm';
    await this.go(g, M.bow());
    while (this.alive(g)) await this.go(g, M.jump(() => this.land(), 30));
  }

  private async error(g: number) {
    this.atTarget = false;
    this.setWhip(false);
    this.stance(false);
    this.sound.oops();
    this.rig.setSweat(true);
    this.say(this.state.errorKind === 'api' ? 'apiError' : 'error', { shout: true });
    await this.go(g, M.shocked());
    this.rig.setSweat(false);
  }

  private async interrupted(g: number) {
    this.atTarget = false;
    await this.holster(g);
    this.say('interrupted');
    await this.go(g, M.shrug());
  }

  poke() {
    if (this.phase !== 'on') return;
    this.say('poke');
    const top = this.toWindow(this.rig.hatTop);
    this.fx.anger(top.x + 18, top.y + 40);
  }
  cue(c: { type?: string }) {
    if (c?.type === 'compact' && this.phase === 'on') this.say('compact');
    if (c?.type === 'peek') void this.peek();
  }

  // ------------------------------------------------------------ dragging (inside the overlay)
  private grab = { dx: 0, dy: 0 };
  dragStart(px: number, py: number) {
    this.locked = true;
    this.grab = { dx: this.x - px, dy: this.gy - py };
    void this.anim.play(M.run(this.rig.whipOut), { loop: true });   // legs kick while carried
  }
  dragTo(px: number, py: number) {
    this.x = Math.max(20, Math.min(this.W - 20, px + this.grab.dx));
    this.gy = Math.max(UNITS_TALL * this.sc + 20, Math.min(this.H - 6, py + this.grab.dy));
  }
  /** Drop: returns the new home (nearest side, height above the bottom). */
  dragEnd(): { edge: 'left' | 'right'; bottom: number } {
    this.locked = false;
    this.anim.cancel();
    if (this.move) { this.move.fx = this.x; this.move.fy = this.gy; this.move.t0 = performance.now(); }
    this.atTarget = false;
    return { edge: this.x < this.W / 2 ? 'left' : 'right', bottom: Math.max(0, Math.round(this.H - 6 - this.gy)) };
  }
}
