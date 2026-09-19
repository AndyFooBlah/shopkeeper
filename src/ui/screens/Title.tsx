import { useState } from 'react'
import type { Difficulty } from '../../sim/types'

const TIERS: { id: Difficulty; label: string; ages: string; blurb: string }[] = [
  { id: 'easy', label: 'Apprentice', ages: 'ages 7–10', blurb: 'A busy town that knows what it wants. Almost any honest plan will do.' },
  { id: 'medium', label: 'Shopkeeper', ages: 'ages 10–14', blurb: 'Fewer customers, tighter margins, and tastes that shift. You will have to think.' },
  { id: 'hard', label: 'Merchant', ages: 'ages 14–18', blurb: 'A thin town, dear equipment and no patience for a high price. Very nearly impossible.' },
]

export function Title({ onStart }: { onStart: (name: string, d: Difficulty) => void }) {
  const [name, setName] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('easy')
  const trimmed = name.trim()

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
        </form>
      </div>
    </div>
  )
}
