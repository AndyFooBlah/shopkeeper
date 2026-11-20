import { useState } from 'react'
import { AiNotice } from '../components/AiNotice'
import type { Difficulty } from '../../sim/types'
import { summarise, type SaveFile } from '../../sim/save'
import { formatDate } from '../../sim/calendar'

const TIERS: { id: Difficulty; label: string; ages: string; blurb: string }[] = [
  { id: 'easy', label: 'Apprentice', ages: 'ages 7–10', blurb: 'A busy town that knows what it wants. Almost any honest plan will do.' },
  { id: 'medium', label: 'Shopkeeper', ages: 'ages 10–14', blurb: 'Fewer customers, tighter margins, and tastes that shift. You will have to think.' },
  { id: 'hard', label: 'Merchant', ages: 'ages 14–18', blurb: 'A thin town, dear equipment and no patience for a high price. Very nearly impossible.' },
]

export function Title({
  onStart,
  onResume,
  save,
  onAbandon,
}: {
  onStart: (name: string, d: Difficulty) => void
  onResume: () => void
  save: SaveFile | null
  onAbandon: () => void
}) {
  const [name, setName] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('easy')
  const [startingOver, setStartingOver] = useState(false)
  const trimmed = name.trim()
  const previous = save ? summarise(save) : null

  // A shop left open is the first thing you should see.
  if (previous && !startingOver) {
    return (
      <div className="screen screen-title">
        <div className="title-card">
          <p className="title-eyebrow">California, 1883</p>
          <h1 className="title-name">Shopkeeper</h1>
          <p className="title-sub">
            You left a shop open. {previous.playerName} was at it on{' '}
            {previous.day > 0 ? formatDate(previous.day) : 'the first morning'}
            {previous.rewinds > 0 && `, having gone back ${previous.rewinds} time${previous.rewinds === 1 ? '' : 's'}`}.
          </p>
          <div className="resume-actions">
            <button className="btn btn-primary" onClick={onResume}>
              Carry on
            </button>
            <button
              className="btn"
              onClick={() => {
                onAbandon()
                setStartingOver(true)
              }}
            >
              Start a new shop
            </button>
          </div>
          <p className="hint resume-warning">
            Starting a new shop closes the old one for good.
          </p>
          <AiNotice where="title" />
        </div>
      </div>
    )
  }

  return (
    <div className="screen screen-title">
      <div className="title-card">
        <p className="title-eyebrow">California, 1883</p>
        <h1 className="title-name">Shopkeeper</h1>
        <p className="title-sub">
          A relative is retiring. The shop is empty. You have five hundred dollars
          and one month to show for it.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (trimmed) onStart(trimmed, difficulty)
          }}
        >
          <label className="field">
            <span>What is your name?</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={20}
              autoFocus
              placeholder="Jane"
            />
          </label>

          <fieldset className="tiers">
            <legend>How hard should it be?</legend>
            {TIERS.map((t) => (
              <label key={t.id} className={`tier ${difficulty === t.id ? 'tier-on' : ''}`}>
                <input
                  type="radio"
                  name="difficulty"
                  checked={difficulty === t.id}
                  onChange={() => setDifficulty(t.id)}
                />
                <span className="tier-label">
                  {t.label} <em>{t.ages}</em>
                </span>
                <span className="tier-blurb">{t.blurb}</span>
              </label>
            ))}
          </fieldset>

          <button type="submit" className="btn btn-primary" disabled={!trimmed}>
            Open the letter
          </button>
          <AiNotice where="title" />
        </form>
      </div>
    </div>
  )
}
