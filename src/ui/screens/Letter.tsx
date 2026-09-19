import type { Letter } from '../../content/letter'

export function LetterScreen({ letter, onRead }: { letter: Letter; onRead: () => void }) {
  return (
    <div className="screen screen-letter">
      <article className="letter">
        {letter.body.map((para, i) => (
          <p key={i} className={i === 0 ? 'letter-salutation' : undefined}>
            {para}
          </p>
        ))}
        <p className="letter-signoff">{letter.signoff}</p>
        <button className="btn btn-primary" onClick={onRead}>
          Take the keys
        </button>
      </article>
    </div>
  )
}
