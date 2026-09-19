/**
 * Deterministic seeded PRNG (mulberry32).
 *
 * The whole game must be reconstructible from a seed plus an ordered event
 * log (docs/design.md 14.1), so every random decision in the simulation goes
 * through one of these. State is a single uint32, which makes it trivially
 * serialisable into a snapshot.
 */
export class Rng {
  private s: number

  constructor(seed: number) {
    this.s = seed >>> 0
  }

  /** Current internal state — capture this in a snapshot to resume exactly. */
  get state(): number {
    return this.s
  }

  static fromState(state: number): Rng {
    return new Rng(state)
  }

  /** Uniform float in [0, 1). */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0
    let t = this.s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  /** Integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1))
  }

  /** Float in [min, max). */
  float(min: number, max: number): number {
    return min + this.next() * (max - min)
  }

  /** True with probability p. */
  chance(p: number): boolean {
    return this.next() < p
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('Rng.pick: empty array')
    return items[this.int(0, items.length - 1)]!
  }

  /** Weighted pick. Weights must be non-negative and not all zero. */
  weighted<T>(items: readonly T[], weightOf: (item: T) => number): T {
    if (items.length === 0) throw new Error('Rng.weighted: empty array')
    let total = 0
    for (const it of items) {
      const w = weightOf(it)
      if (w < 0) throw new Error('Rng.weighted: negative weight')
      total += w
    }
    if (total <= 0) return this.pick(items)
    let r = this.next() * total
    for (const it of items) {
      r -= weightOf(it)
      if (r < 0) return it
    }
    return items[items.length - 1]!
  }

  /** Fisher-Yates, returns a new array. */
  shuffle<T>(items: readonly T[]): T[] {
    const a = items.slice()
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.int(0, i)
      const ai = a[i]!
      a[i] = a[j]!
      a[j] = ai
    }
    return a
  }

  /** n distinct items, or all of them if n >= length. */
  sample<T>(items: readonly T[], n: number): T[] {
    return this.shuffle(items).slice(0, Math.max(0, n))
  }
}

/** Derive a stable 32-bit seed from a string, so "Jane" always plays the same. */
export function seedFromString(s: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}
