import { useCallback, useMemo, useRef, useState } from 'react'
import { Engine } from '../sim/engine'
import { generateGame } from '../content/worldgen'
import { seedFromString } from '../sim/rng'
import type { Difficulty } from '../sim/types'

/**
 * Owns the Engine for the React tree.
 *
 * The simulation mutates its own state in place for the harness's sake, so
 * the hook keeps a tick counter and bumps it after every command rather than
 * pretending the state object is immutable.
 */
export interface Game {
  engine: Engine
  town: string
  shopName: string
  trades: string[]
  /** Increments after every command; use as a render key. */
  tick: number
  run: <T>(command: () => T) => T
}

export function useGame(playerName: string, difficulty: Difficulty, seedInput?: number) {
  const [tick, setTick] = useState(0)
  const ref = useRef<Game | null>(null)

  const seed = useMemo(
    () => seedInput ?? (seedFromString(playerName) ^ Date.now()) >>> 0,
    [playerName, seedInput],
  )

  const run = useCallback(<T,>(command: () => T): T => {
    const result = command()
    setTick((t) => t + 1)
    return result
  }, [])

  if (!ref.current) {
    const gen = generateGame(seed, difficulty, playerName)
    const engine = Engine.newGame({
      seed,
      difficulty,
      playerName,
      shopName: gen.shopName,
      town: gen.town,
      world: gen.world,
      profile: gen.profile,
      townsfolk: gen.townsfolk,
      startingRecipes: gen.startingRecipes,
    })
    ref.current = {
      engine,
      town: gen.town,
      shopName: gen.shopName,
      trades: gen.trades,
      tick: 0,
      run,
    }
  }

  // Dev-only handle so the running game can be inspected from the console.
  if (import.meta.env.DEV) {
    ;(globalThis as unknown as { shop?: unknown }).shop = ref.current
  }

  return { ...ref.current, tick, run }
}
