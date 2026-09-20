import type { Difficulty, GameState, World } from './types'
import type { GameEvent } from './events'

/**
 * Saving is the event log, not the state.
 *
 * The world is a pure function of the seed, and every event carries its
 * randomness already resolved, so a game is fully described by its seed and
 * the ordered list of things that happened. Replaying is cheap, involves no
 * dice and no model calls, and gives rewind for nothing.
 */
export interface SaveFile {
  v: 1
  seed: number
  difficulty: Difficulty
  playerName: string
  /** The rng state after the last event, so play resumes exactly. */
  rngState: number
  /** How many times this game has been rewound. Never itself rewound. */
  rewinds: number
  events: GameEvent[]
  savedAt: string
}

export const SAVE_KEY = 'shopkeeper.save.v1'

export function isSaveFile(x: unknown): x is SaveFile {
  const s = x as SaveFile | undefined
  return Boolean(
    s &&
      s.v === 1 &&
      typeof s.seed === 'number' &&
      typeof s.playerName === 'string' &&
      Array.isArray(s.events),
  )
}

/**
 * Browser storage, wrapped so that a private window, blocked site data or a
 * full quota degrades to "no save" rather than to a crash mid-game.
 */
export function writeSave(save: SaveFile, storage: Storage | undefined = safeStorage()): boolean {
  if (!storage) return false
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save))
    return true
  } catch {
    return false
  }
}

export function readSave(storage: Storage | undefined = safeStorage()): SaveFile | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(SAVE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isSaveFile(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function clearSave(storage: Storage | undefined = safeStorage()): void {
  try {
    storage?.removeItem(SAVE_KEY)
  } catch {
    /* nothing to be done */
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

/** Summary of a save, for the title screen's "carry on" offer. */
export interface SaveSummary {
  playerName: string
  difficulty: Difficulty
  day: number
  savedAt: string
  rewinds: number
}

export function summarise(save: SaveFile): SaveSummary {
  let day = 0
  for (const ev of save.events) if (ev.t === 'day_started') day = ev.day
  return {
    playerName: save.playerName,
    difficulty: save.difficulty,
    day,
    savedAt: save.savedAt,
    rewinds: save.rewinds,
  }
}

/** Kept here so the UI need not reach into the engine's internals. */
export type { GameState, World }
