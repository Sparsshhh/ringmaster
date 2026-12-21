import { DIALOGUES, type Category } from './dialogues';

/**
 * Picks lines at random per category with "shuffle bags": every line in a
 * category is used once before any repeats, and a refilled bag never starts
 * with the line that was just said. Frequency controls how often he talks.
 */
export class DialogueEngine {
  private bags = new Map<string, string[]>();
  private last = new Map<string, string>();
  private lastSaid = '';
  lastAt = 0;

  constructor(private random: () => number = Math.random, private lines: Record<Category, string[]> = DIALOGUES) {}

  pick(cat: Category, vars: Record<string, string | number> = {}): string {
    const pool = this.lines[cat];
    if (!pool || !pool.length) return '';
    let bag = this.bags.get(cat);
    if (!bag || !bag.length) {
      bag = pool.slice();
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      const prev = this.last.get(cat);
      if (bag.length > 1 && (bag[bag.length - 1] === prev || bag[bag.length - 1] === this.lastSaid)) bag.unshift(bag.pop()!);
      this.bags.set(cat, bag);
    }
    let line = bag.pop()!;
    // never say the exact same thing twice in a row, even across categories
    if (line === this.lastSaid && bag.length) { const alt = bag.pop()!; bag.unshift(line); line = alt; }
    this.last.set(cat, line);
    this.lastSaid = line;
    return line.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '')).replace(/\s+/g, ' ').trim();
  }

  /** Base gap between lines, scaled by dialogue frequency (1 rare, 2 normal, 3 chatty). */
  static gapMs(base: number, frequency: 1 | 2 | 3) {
    return base * ({ 1: 1.8, 2: 1, 3: 0.6 } as const)[frequency];
  }
  due(now: number, gapMs: number) { return now - this.lastAt >= gapMs; }
}
