import { useEffect, useRef, useState } from 'react'
import type { Engine } from '../../sim/engine'
import { draftDiary } from '../../ai/diary'

/**
 * The diary: the one journal the player writes in.
 *
 * Drafted for them at the close of each day and entirely theirs to change.
 * Nothing here is scored and nothing depends on it. It exists because a child
 * who narrates their own week of trading is consolidating the lesson, and
 * because the accumulated diary is what is worth keeping at the end.
 */
export function Diary({ engine, onChange }: { engine: Engine; onChange: () => void }) {
  const st = engine.state
  const days = Object.keys(st.diary).map(Number).sort((a, b) => b - a)
  const [editing, setEditing] = useState<number | null>(null)
  const [draft, setDraft] = useState('')
  const [writing, setWriting] = useState(false)
  const asked = useRef<Set<number>>(new Set())

  // Draft the entry for the last closed day, once, in the background.
  useEffect(() => {
    const day = st.day
    if (day < 1 || st.dayOpen) return
    if (st.diary[day] !== undefined || asked.current.has(day)) return
    asked.current.add(day)
    setWriting(true)
    void draftDiary(engine, day)
      .then(({ text }) => {
        engine.writeDiary(day, text)
        onChange()
      })
      .finally(() => setWriting(false))
  }, [engine, st.day, st.dayOpen, st.diary, onChange])

  return (
    <section className="panel diary">
      <h2>Diary</h2>
      <p className="hint">
        Written up for you each evening. Change it however you like — nobody
        checks it but you.
      </p>

      {writing && <p className="empty">Writing up the day…</p>}
      {days.length === 0 && !writing && (
        <p className="empty">Nothing written yet. Close a day and an entry will appear.</p>
      )}

      <ul className="diary-entries">
        {days.map((day) => (
          <li key={day}>
            <div className="diary-head">
              <strong>Day {day}</strong>
              {editing === day ? (
                <span className="diary-actions">
                  <button
                    className="btn btn-small"
                    onClick={() => {
                      engine.writeDiary(day, draft.trim().slice(0, 700))
                      setEditing(null)
                      onChange()
                    }}
                  >
                    Keep it
                  </button>
                  <button className="btn btn-small" onClick={() => setEditing(null)}>
                    Leave it
                  </button>
                </span>
              ) : (
                <button
                  className="btn btn-small"
                  onClick={() => {
                    setDraft(st.diary[day] ?? '')
                    setEditing(day)
                  }}
                >
                  Change it
                </button>
              )}
            </div>
            {editing === day ? (
              <textarea
                className="diary-edit"
                value={draft}
                maxLength={700}
                rows={4}
                onChange={(e) => setDraft(e.target.value)}
                autoFocus
              />
            ) : (
              <p className="diary-text">{st.diary[day]}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
