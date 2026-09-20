/**
 * Sound, synthesised.
 *
 * No audio files: every sound here is made from oscillators and filtered
 * noise at the moment it plays. That keeps the bundle small, sidesteps
 * licensing entirely, and suits a game whose art direction is flat colour and
 * hard edges. It also means each sound is a few lines to tune rather than a
 * round trip through an editor.
 *
 * Browsers will not start audio before the player has touched the page, so the
 * context is created lazily on the first sound and resumed if suspended. Every
 * call is wrapped: a browser that refuses audio should cost the player nothing
 * but silence.
 */

export type SoundName =
  | 'bell' // the shop door
  | 'coins' // money into the drawer
  | 'chalk' // writing on the sign board
  | 'sign' // hanging the closed sign
  | 'tick' // a moment passing
  | 'chime' // the clock striking
  | 'door' // going out
  | 'thud' // something refused

const MUTE_KEY = 'shopkeeper.muted'

let ctx: AudioContext | null = null
let master: GainNode | null = null
let muted = readMuted()

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

export function isMuted(): boolean {
  return muted
}

export function setMuted(next: boolean): void {
  muted = next
  try {
    localStorage.setItem(MUTE_KEY, next ? '1' : '0')
  } catch {
    /* a viewer with storage blocked simply gets no memory of it */
  }
  if (master && ctx) master.gain.setTargetAtTime(next ? 0 : 0.5, ctx.currentTime, 0.02)
}

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      ctx = new Ctor()
      master = ctx.createGain()
      master.gain.value = muted ? 0 : 0.5
      master.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

/** A short burst of noise, shaped by a filter. The basis of the dry sounds. */
function noise(
  c: AudioContext,
  out: AudioNode,
  at: number,
  dur: number,
  type: BiquadFilterType,
  freq: number,
  gain: number,
  q = 1,
): void {
  const frames = Math.max(1, Math.floor(c.sampleRate * dur))
  const buf = c.createBuffer(1, frames, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  const filter = c.createBiquadFilter()
  filter.type = type
  filter.frequency.value = freq
  filter.Q.value = q
  const g = c.createGain()
  g.gain.setValueAtTime(gain, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  src.connect(filter).connect(g).connect(out)
  src.start(at)
  src.stop(at + dur)
}

/** A struck tone: fast attack, long decay, like something metal. */
function strike(
  c: AudioContext,
  out: AudioNode,
  at: number,
  freq: number,
  dur: number,
  gain: number,
  type: OscillatorType = 'sine',
): void {
  const osc = c.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(freq, at)
  const g = c.createGain()
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(gain, at + 0.004)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  osc.connect(g).connect(out)
  osc.start(at)
  osc.stop(at + dur + 0.02)
}

export function play(name: SoundName): void {
  if (muted) return
  const c = audio()
  if (!c || !master) return
  const t = c.currentTime

  try {
    switch (name) {
      case 'bell':
        // A small brass shop bell: a bright partial over a fifth, ringing on.
        strike(c, master, t, 1180, 1.4, 0.22)
        strike(c, master, t + 0.005, 1760, 1.1, 0.13)
        strike(c, master, t + 0.01, 2630, 0.6, 0.05)
        break

      case 'coins':
        // Three or four coins, not quite together.
        for (let i = 0; i < 4; i++) {
          const at = t + i * (0.035 + Math.random() * 0.03)
          strike(c, master, at, 2200 + Math.random() * 1400, 0.16, 0.08, 'triangle')
          noise(c, master, at, 0.05, 'highpass', 4000, 0.05)
        }
        break

      case 'chalk':
        noise(c, master, t, 0.09, 'bandpass', 2600, 0.14, 2)
        break

      case 'sign':
        // Wood on wood, with a little weight under it.
        noise(c, master, t, 0.07, 'lowpass', 1400, 0.3)
        strike(c, master, t, 165, 0.16, 0.16, 'triangle')
        break

      case 'tick':
        noise(c, master, t, 0.02, 'highpass', 2800, 0.05)
        break

      case 'chime':
        strike(c, master, t, 660, 1.6, 0.16)
        strike(c, master, t + 0.008, 990, 1.2, 0.08)
        break

      case 'door':
        // A dry creak: a falling tone under a hiss.
        {
          const osc = c.createOscillator()
          osc.type = 'sawtooth'
          osc.frequency.setValueAtTime(420, t)
          osc.frequency.exponentialRampToValueAtTime(190, t + 0.3)
          const f = c.createBiquadFilter()
          f.type = 'lowpass'
          f.frequency.value = 900
          const g = c.createGain()
          g.gain.setValueAtTime(0.0001, t)
          g.gain.exponentialRampToValueAtTime(0.07, t + 0.05)
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34)
          osc.connect(f).connect(g).connect(master)
          osc.start(t)
          osc.stop(t + 0.36)
        }
        break

      case 'thud':
        noise(c, master, t, 0.08, 'lowpass', 500, 0.16)
        break
    }
  } catch {
    /* silence is an acceptable failure mode */
  }
}

/**
 * Time going by.
 *
 * A few ticks for the hours spent, and the clock striking if the hour turned
 * while they were spent. Capped, because an eight-hour trip should not be
 * eight seconds of ticking.
 */
export function playTimePassing(fromHour: number, toHour: number): void {
  if (muted || toHour <= fromHour) return
  const c = audio()
  if (!c) return
  const ticks = Math.min(6, Math.max(1, Math.round((toHour - fromHour) * 2)))
  for (let i = 0; i < ticks; i++) {
    window.setTimeout(() => play('tick'), i * 110)
  }
  const struck = Math.floor(toHour) - Math.floor(fromHour)
  if (struck > 0) {
    window.setTimeout(() => play('chime'), ticks * 110 + 90)
  }
}
