/**
 * Flat-style effects: each particle is one small element animated with the Web
 * Animations API, removed when finished; hard-capped so nothing piles up.
 */
const MAX = 90;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const CONFETTI = ['#f0bf4c', '#b8263c', '#fffaf0', '#4d7cc7', '#6cc28a', '#f08a3c'];
const SMOOTH = 'cubic-bezier(.2,.75,.3,1)';

export class Effects {
  private live = 0;
  px = 2;
  constructor(private layer: HTMLElement) {}

  private spawn(cls: string, x: number, y: number, frames: Keyframe[], o: KeyframeAnimationOptions, setup?: (el: HTMLElement) => void) {
    if (this.live >= MAX) return;
    const el = document.createElement('div');
    el.className = 'fx ' + cls;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    setup?.(el);
    this.layer.appendChild(el);
    this.live++;
    const a = el.animate(frames, { fill: 'forwards', ...o });
    const done = () => { el.remove(); this.live--; };
    a.onfinish = done; a.oncancel = done;
  }
  private dotStyle(color: string, size: number) {
    return (el: HTMLElement) => { el.style.width = el.style.height = `${size}px`; el.style.background = color; };
  }

  dust(x: number, y: number, n = 4, dir = 0) {
    for (let i = 0; i < n; i++) {
      const dx = (dir || (Math.random() < 0.5 ? -1 : 1)) * rand(8, 24);
      this.spawn('dot', x, y, [
        { transform: 'translate(-50%,-50%) scale(.5)', opacity: 0.8 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% - ${rand(4, 14)}px)) scale(1.5)`, opacity: 0 },
      ], { duration: rand(420, 620), easing: SMOOTH }, this.dotStyle('rgba(200,188,172,.85)', rand(7, 13)));
    }
  }

  sparks(x: number, y: number, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), d = rand(10, 26);
      this.spawn('dot', x, y, [
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(.3)`, opacity: 0 },
      ], { duration: rand(240, 400), easing: 'ease-out' }, (el) => { this.dotStyle('#ffe066', 4)(el); el.style.boxShadow = '0 0 6px 2px rgba(255,183,3,.8)'; });
    }
  }

  burst(x: number, y: number, big = false) {
    const s = big ? 1.4 : 1, r = rand(0, 90);
    this.spawn('burst', x, y, [
      { transform: `translate(-50%,-50%) rotate(${r}deg) scale(.1)`, opacity: 1 },
      { transform: `translate(-50%,-50%) rotate(${r + 12}deg) scale(${s})`, opacity: 1, offset: 0.35 },
      { transform: `translate(-50%,-50%) rotate(${r + 24}deg) scale(${s * 1.15})`, opacity: 0 },
    ], { duration: 280, easing: 'ease-out' });
  }

  /** Expanding ring where the whip hits the target. */
  ring(x: number, y: number) {
    this.spawn('ring', x, y, [
      { transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 },
      { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 },
    ], { duration: 420, easing: 'ease-out' }, (el) => { el.style.width = el.style.height = '44px'; });
  }

  word(x: number, y: number, text: string, red = false) {
    const rot = rand(-14, 14);
    this.spawn('word' + (red ? ' red' : ''), x, y, [
      { transform: `translate(-50%,-50%) rotate(${rot}deg) scale(.3)`, opacity: 1 },
      { transform: `translate(-50%,-50%) rotate(${rot}deg) scale(1.2)`, opacity: 1, offset: 0.25 },
      { transform: `translate(-50%,-70%) rotate(${rot}deg) scale(1)`, opacity: 1, offset: 0.75 },
      { transform: `translate(-50%,-110%) rotate(${rot}deg) scale(.95)`, opacity: 0 },
    ], { duration: 680, easing: SMOOTH }, (el) => { el.textContent = text; });
  }

  confetti(x: number, y: number, n = 26) {
    for (let i = 0; i < n; i++) {
      const dx = rand(-90, 70), up = rand(30, 90), spin = rand(-540, 540);
      this.spawn('', x, y, [
        { transform: 'translate(-50%,-50%) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * 0.6}px), calc(-50% - ${up}px)) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.4 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${rand(30, 90)}px)) rotate(${spin}deg)`, opacity: 0 },
      ], { duration: rand(1200, 1800), easing: SMOOTH }, (el) => {
        el.style.width = `${rand(5, 8)}px`; el.style.height = `${rand(8, 12)}px`; el.style.borderRadius = '2px';
        el.style.background = CONFETTI[i % CONFETTI.length];
      });
    }
  }

  steam(x: number, y: number) {
    for (let i = 0; i < 3; i++) {
      this.spawn('dot', x + (i - 1) * 8, y, [
        { transform: 'translate(-50%,-50%) scale(.5)', opacity: 0.9 },
        { transform: `translate(calc(-50% + ${(i - 1) * 8}px), calc(-50% - 30px)) scale(1.6)`, opacity: 0 },
      ], { duration: 900, delay: i * 110, easing: SMOOTH }, this.dotStyle('rgba(255,255,255,.92)', 12));
    }
  }

  /** Cartoon anger mark. */
  anger(x: number, y: number) {
    const svg = `<svg width="22" height="22" viewBox="0 0 22 22"><g fill="none" stroke="#e0313f" stroke-width="3" stroke-linecap="round">
      <path d="M8 2 Q9 7 3 8"/><path d="M14 2 Q13 7 19 8"/><path d="M8 20 Q9 15 3 14"/><path d="M14 20 Q13 15 19 14"/></g></svg>`;
    this.spawn('', x, y, [
      { transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 },
      { transform: 'translate(-50%,-50%) scale(1.25)', opacity: 1, offset: 0.3 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.8 },
      { transform: 'translate(-50%,-80%) scale(1)', opacity: 0 },
    ], { duration: 900, easing: SMOOTH }, (el) => { el.innerHTML = svg; });
  }

  sweat(x: number, y: number) {
    this.spawn('dot', x, y, [
      { transform: 'translate(-50%,-50%)', opacity: 1 },
      { transform: 'translate(calc(-50% + 8px), calc(-50% + 18px))', opacity: 0 },
    ], { duration: 700, easing: 'ease-in' }, this.dotStyle('#8fd3ff', 6));
  }

  clear() { this.layer.getAnimations({ subtree: true }).forEach((a) => a.cancel()); }
}
