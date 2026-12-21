// Overlay bootstrap: wires the Ringmaster to the main process and handles the
// mouse. The overlay ignores the mouse (clicks reach the apps beneath) except
// while the pointer is over the Ringmaster himself, or while you're placing
// the whip target.

import '../styles/character.css';
import { Ringmaster } from './ringmaster';
import { DEFAULT_TARGET } from '../../shared/config';
import type { DonState } from '../../shared/types';

interface Bridge {
  onState(cb: (s: DonState) => void): void;
  onSettings(cb: (s: any) => void): void;
  onCue(cb: (c: any) => void): void;
  onPlaceTarget(cb: (t: { x: number; y: number } | null) => void): void;
  ready(): void; hidden(): void; setInteractive(v: boolean): void;
  setHome(edge: 'left' | 'right', bottom: number): void;
  targetDone(t: { x: number; y: number } | null): void;
  resolveTarget(): Promise<{ x: number; y: number } | null>;
  openSettings(): void;
}
const noop = () => {};
const api: Bridge = (window as any).donBridge ?? {
  onState: noop, onSettings: noop, onCue: noop, onPlaceTarget: noop, ready: noop, hidden: noop,
  setInteractive: noop, setHome: noop, targetDone: noop, openSettings: noop, resolveTarget: async () => null,
};
const $ = (id: string) => document.getElementById(id)!;

const rm = new Ringmaster({
  world: $('world'), rigHost: $('rigHost'), fx: $('fx'),
  bubble: $('bubble'), bubbleText: $('bubble-text'), stage: $('stage'),
}, { hidden: () => api.hidden(), resolveTarget: () => api.resolveTarget() });
(window as any).__don = rm; // for screenshots / debugging

api.onSettings((s) => rm.applySettings(s));
api.onState((s) => rm.setState(s));
api.onCue((c) => rm.cue(c));

// ---- click-through: only the Ringmaster's own shapes catch the mouse
let interactive = false;
let placing = false;
const setInteractive = (v: boolean) => { if (v !== interactive) { interactive = v; api.setInteractive(v); } };
let drag: { id: number; moved: boolean; sx: number; sy: number } | null = null;
window.addEventListener('mousemove', (e) => { if (!drag && !placing) setInteractive(rm.hit(e.clientX, e.clientY)); });
window.addEventListener('mouseleave', () => { if (!drag && !placing) setInteractive(false); });

window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (!placing && rm.hit(e.clientX, e.clientY)) api.openSettings();
});

// ---- drag him anywhere; on drop the nearest side becomes his home
window.addEventListener('pointerdown', (e) => {
  if (placing || e.button !== 0 || !rm.hit(e.clientX, e.clientY)) return;
  drag = { id: e.pointerId, moved: false, sx: e.clientX, sy: e.clientY };
  document.body.setPointerCapture?.(e.pointerId);
});
window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 4) {
    drag.moved = true;
    rm.dragStart(drag.sx, drag.sy);
    document.body.classList.add('dragging');
  }
  if (drag.moved) rm.dragTo(e.clientX, e.clientY);
});
const endDrag = (e: PointerEvent) => {
  if (!drag) return;
  const moved = drag.moved;
  try { document.body.releasePointerCapture?.(drag.id); } catch { /* */ }
  drag = null;
  document.body.classList.remove('dragging');
  if (moved) { const home = rm.dragEnd(); api.setHome(home.edge, home.bottom); }
  else rm.poke();
  setInteractive(rm.hit(e.clientX, e.clientY));
};
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

// ---- whip target placement: a draggable bullseye you drop on Claude's build status
const layer = $('targetLayer'), marker = $('targetMarker');
const eye = marker.querySelector('svg') as SVGSVGElement;  // only the bullseye drags; the card's buttons stay clickable
let tpos = { x: 0, y: 0 };
const putMarker = () => { marker.style.left = `${tpos.x}px`; marker.style.top = `${tpos.y}px`; };
api.onPlaceTarget((t) => {
  const f = t ?? DEFAULT_TARGET;
  tpos = { x: f.x * window.innerWidth, y: f.y * window.innerHeight };
  putMarker();
  placing = true;
  layer.hidden = false;
});
let mdrag: { id: number; dx: number; dy: number } | null = null;
eye.addEventListener('pointerdown', (e) => {
  mdrag = { id: e.pointerId, dx: tpos.x - e.clientX, dy: tpos.y - e.clientY };
  eye.setPointerCapture(e.pointerId);
  marker.classList.add('grabbed');
});
eye.addEventListener('pointermove', (e) => {
  if (!mdrag) return;
  tpos = { x: Math.max(10, Math.min(window.innerWidth - 10, e.clientX + mdrag.dx)), y: Math.max(10, Math.min(window.innerHeight - 10, e.clientY + mdrag.dy)) };
  putMarker();
});
eye.addEventListener('pointerup', () => { mdrag = null; marker.classList.remove('grabbed'); });
const finish = (save: boolean) => {
  layer.hidden = true;
  placing = false;
  interactive = false;
  api.targetDone(save ? { x: tpos.x / window.innerWidth, y: tpos.y / window.innerHeight } : null);
};
$('targetSave').addEventListener('click', () => finish(true));
$('targetCancel').addEventListener('click', () => finish(false));

api.ready();
