/**
 * Retro speech bubble: cream panel, chunky pixel border, typewriter text,
 * auto-hide. Positioned above The Don's head and kept inside the window.
 */
/** Left edge of the bubble: tail over the anchor, box kept inside the window. */
export function bubbleLeft(anchorX: number, width: number, side: 'left' | 'right', windowWidth: number): number {
  const left = anchorX - (side === 'right' ? width * 0.72 : width * 0.28);
  return Math.max(6, Math.min(windowWidth - width - 6, left));
}

export interface SayOptions { sticky?: boolean; shout?: boolean; duration?: number }

export class SpeechBubble {
  private hideTimer: ReturnType<typeof setTimeout> | null = null;
  private typeTimer: ReturnType<typeof setTimeout> | null = null;
  muted = false;
  onType: () => void = () => {};

  constructor(private el: HTMLElement, private textEl: HTMLElement) {}

  /** x,y = point above his head (window coords); side = which window edge he's docked to. */
  say(text: string, anchor: { x: number; y: number }, side: 'right' | 'left', o: SayOptions = {}) {
    if (this.muted || !text) return;
    this.clearTimers();
    const el = this.el;
    el.classList.toggle('shout', !!o.shout);
    el.classList.remove('show');
    this.textEl.textContent = '';
    el.style.visibility = 'hidden';
    el.style.width = ''; el.style.height = '';
    el.classList.add('measuring');
    this.textEl.textContent = text;
    const box = el.getBoundingClientRect();
    const w = Math.ceil(box.width) + 2, h = Math.ceil(box.height); // round up so the text never re-wraps
    el.classList.remove('measuring');
    // lock the final size so the box and its tail don't move while the text types out
    el.style.width = `${w}px`; el.style.height = `${h}px`;
    const W = window.innerWidth;
    // keep the tail over his head, the box inside the window
    const left = bubbleLeft(anchor.x, w, side, W);
    const top = Math.max(4, anchor.y - h - 18);
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
    el.style.setProperty('--tail', `${Math.round(Math.max(14, Math.min(w - 20, anchor.x - left)))}px`);
    el.style.visibility = '';
    this.textEl.textContent = '';
    requestAnimationFrame(() => el.classList.add('show'));

    // typewriter
    let i = 0;
    const step = () => {
      i = Math.min(text.length, i + 2);
      this.textEl.textContent = text.slice(0, i);
      if (i % 6 === 0) this.onType();
      if (i < text.length) this.typeTimer = setTimeout(step, 28);
    };
    step();
    if (!o.sticky) {
      const ms = o.duration ?? Math.min(6000, 2200 + text.length * 55);
      this.hideTimer = setTimeout(() => this.hide(), ms);
    }
  }

  hide() {
    this.clearTimers();
    this.el.classList.remove('show');
  }

  private clearTimers() {
    if (this.hideTimer) clearTimeout(this.hideTimer);
    if (this.typeTimer) clearTimeout(this.typeTimer);
    this.hideTimer = this.typeTimer = null;
  }
}
