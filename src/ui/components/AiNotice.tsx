/**
 * "A computer writes what the customers say."
 *
 * Anthropic's Usage Policy requires that people be told they are talking to
 * an AI rather than a person, "at a minimum at the beginning of each chat
 * session or in the product interface", and its guidelines for products
 * serving minors make the same point in plainer words. This is both: a line
 * on the title screen before anyone starts, and a line that sits above the
 * counter for as long as there is a counter.
 *
 * It is written for a seven-year-old, which rules out "AI-generated content"
 * and "large language model". A child who can read "the customers' words are
 * written by a computer" has been told the truth; one who has been handed a
 * compliance sentence has not.
 *
 * It deliberately does not disappear once dismissed. See docs/child-safety.md.
 */
export function AiNotice({ where }: { where: 'title' | 'counter' }) {
  if (where === 'title') {
    return (
      <p className="ai-notice ai-notice-title">
        When you talk to a customer at the counter, a computer writes what they
        say back — there is no person on the other end. Everything else in the
        shop, every price and every penny, is worked out by the game itself.{' '}
        <a href="/child-safety.md" target="_blank" rel="noreferrer">
          What this means for your privacy
        </a>
      </p>
    )
  }
  return (
    <p className="ai-notice ai-notice-counter">
      A computer writes what the customers say. It is not a real person, and it
      cannot see or hear you.
    </p>
  )
}
