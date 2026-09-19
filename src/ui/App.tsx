import { useState } from 'react'
import type { Difficulty } from '../sim/types'
import { Title } from './screens/Title'
import { LetterScreen } from './screens/Letter'
import { GameScreen } from './screens/Game'

type Phase = 'title' | 'letter' | 'playing'

export function App() {
  const [phase, setPhase] = useState<Phase>('title')
  const [playerName, setPlayerName] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('easy')

  if (phase === 'title') {
    return (
      <Title
        onStart={(name, diff) => {
          setPlayerName(name)
          setDifficulty(diff)
          setPhase('letter')
        }}
      />
    )
  }

  return (
    <GameScreen
      playerName={playerName}
      difficulty={difficulty}
      showLetter={phase === 'letter'}
      onLetterRead={() => setPhase('playing')}
      LetterComponent={LetterScreen}
    />
  )
}
