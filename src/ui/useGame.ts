import { useCallback, useRef, useState } from 'react'
import { Engine } from '../sim/engine'
import { generateGame } from '../content/worldgen'
import { seedFromString } from '../sim/rng'
import { clearSave, readSave, writeSave, type SaveFile } from '../sim/save'
import type { Difficulty } from '../sim/types'

export interface Game {
  engine: Engine
  town: string
  shopName: string
  trades: string[]
  tick: number
  run: <T>(command: () => T) => T
  /** True when the last autosave failed, so the UI can say so once. */
  saveFailed: boolean
}

export interface StartOptions {
  playerName: string
  difficulty: Difficulty
  /** Resume this save instead of starting fresh. */
  restore?: SaveFile
}

/**
 * Owns the Engine for the React tree, and keeps it on disk.
 *
 * The simulation mutates its own state in place for the harness's sake, so
 * this keeps a tick counter and bumps it after every command rather than
 * pretending the state object is immutable. Every command is also written
 * through to storage: a child does not finish a month in one sitting, and
 * losing a shop to a closed tab would be its own kind of bankruptcy.
 */
export function useGame(opts: StartOptions) {
  const [tick, setTick] = useState(0)
  const [saveFailed, setSaveFailed] = useState(false)
  const ref = useRef<Omit<Game, 'tick' | 'run' | 'saveFailed'> | null>(null)

  const persist = useCallback((engine: Engine) => {
    const ok = writeSave(engine.save())
    setSaveFailed(!ok)
  }, [])

  const run = useCallback(
    <T,>(command: () => T): T => {
      const result = command()
      if (ref.current) persist(ref.current.engine)
      setTick((t) => t + 1)
      return result
    },
    [persist],
  )

  if (!ref.current) {
    const { playerName, difficulty, restore } = opts
    const seed = restore ? restore.seed : (seedFromString(playerName) ^ Date.now()) >>> 0
    const name = restore ? restore.playerName : playerName
    const diff = restore ? restore.difficulty : difficulty
    const gen = generateGame(seed, diff, name)

    const engine = restore
      ? Engine.restore(restore, gen.world)
      : Engine.newGame({
          seed,
          difficulty: diff,
          playerName: name,
          shopName: gen.shopName,
          town: gen.town,
          world: gen.world,
          profile: gen.profile,
          townsfolk: gen.townsfolk,
          startingRecipes: gen.startingRecipes,
        })

    ref.current = {
      engine,
      town: engine.state.town || gen.town,
      shopName: engine.state.shopName || gen.shopName,
      trades: gen.trades,
    }
    if (!restore) writeSave(engine.save())
  }

  if (import.meta.env.DEV) {
    ;(globalThis as unknown as { shop?: unknown }).shop = { ...ref.current, tick, run }
  }

  return { ...ref.current, tick, run, saveFailed }
}

/** What is on disk, if anything. Read once at the title screen. */
export function existingSave(): SaveFile | null {
  return readSave()
}

export function abandonSave(): void {
  clearSave()
}
