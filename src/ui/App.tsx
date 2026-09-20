import { useState } from 'react'
import type { Difficulty } from '../sim/types'
import type { SaveFile } from '../sim/save'
import { Title } from './screens/Title'
import { LetterScreen } from './screens/Letter'
import { GameScreen } from './screens/Game'
import { abandonSave, existingSave } from './useGame'

type Phase = 'title' | 'letter' | 'playing'

export function App() {
  const [phase, setPhase] = useState<Phase>('title')
  const [playerName, setPlayerName] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('easy')
  const [restore, setRestore] = useState<SaveFile | undefined>(undefined)
  // Read once: the save on disk at the moment the page opened.
  const [save, setSave] = useState<SaveFile | null>(() => existingSave())

  if (phase === 'title') {
    return (
      <Title
        save={save}
        onAbandon={() => {
          abandonSave()
          setSave(null)
        }}
        onResume={() => {
          if (!save) return
          setRestore(save)
          setPlayerName(save.playerName)
          setDifficulty(save.difficulty)
          // A resumed game does not re-read the letter.
          setPhase('playing')
        }}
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
      {...(restore ? { restore } : {})}
      showLetter={phase === 'letter'}
      onLetterRead={() => setPhase('playing')}
      onNewShop={() => {
        abandonSave()
        setSave(null)
        setRestore(undefined)
        setPlayerName('')
        setPhase('title')
      }}
      LetterComponent={LetterScreen}
    />
  )
}
