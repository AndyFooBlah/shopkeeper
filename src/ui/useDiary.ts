import { useEffect, useRef } from 'react'
import type { Engine } from '../sim/engine'
import { draftDiary } from '../ai/diary'

/**
 * Write up the day, whether or not anybody is looking.
 *
 * This used to live inside the diary panel, so an entry was only ever written
 * if the player happened to open that tab — a child who never clicked it
 * finished the month with an empty journal, and the one thing worth keeping
 * at the end did not exist. It belongs to the game, not to the page.
 *
 * Runs in the background and is never awaited by anything: the drafting must
 * not hold up the close of a day, and if it fails the plain account of the
 * day is written instead, which is always truthful.
 */
export function useDiary(engine: Engine, onWritten: () => void): void {
  /** Days already asked about, so a re-render does not ask twice. */
  const asked = useRef<Set<number>>(new Set())
  const st = engine.state

  useEffect(() => {
    // Only for a day that has actually closed.
    if (st.day < 1 || st.dayOpen) return
    if (st.diary[st.day] !== undefined) return
    if (asked.current.has(st.day)) return

    const day = st.day
    asked.current.add(day)
    let cancelled = false

    void draftDiary(engine, day).then(({ text }) => {
      if (cancelled) return
      // A rewind may have moved the game on; only write what is still missing.
      if (engine.state.diary[day] !== undefined) return
      engine.writeDiary(day, text)
      onWritten()
    })

    return () => {
      cancelled = true
    }
  }, [engine, st.day, st.dayOpen, st.diary, onWritten])

  // A rewound day should be written up again if it is played differently.
  useEffect(() => {
    for (const day of [...asked.current]) {
      if (day > st.day) asked.current.delete(day)
    }
  }, [st.day])
}
