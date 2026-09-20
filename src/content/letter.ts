import { Rng } from '../sim/rng'
import { format, type Minor } from '../sim/money'
import { MONTHLY_RENT, STARTING_CASH, DAYS_PER_MONTH } from '../sim/config'

/**
 * The letter that opens the game.
 *
 * The terms never change — five hundred dollars, thirty a month, one month to
 * show for it — but the relative and their voice are different each time.
 */
const RELATIVES = [
  { title: 'your aunt', sign: 'Your loving aunt', names: ['Hester', 'Prudence', 'Millicent', 'Augusta', 'Cordelia', 'Temperance'] },
  { title: 'your uncle', sign: 'Your affectionate uncle', names: ['Obadiah', 'Ezekiel', 'Bartholomew', 'Cornelius', 'Josiah', 'Mortimer'] },
  { title: 'your great-aunt', sign: 'Your great-aunt', names: ['Drusilla', 'Wilhelmina', 'Eudora', 'Henrietta'] },
  { title: 'your godfather', sign: 'Your godfather', names: ['Ambrose', 'Thaddeus', 'Horatio', 'Barnabas'] },
]

const AILMENTS = [
  'my knees have given up the argument',
  'the damp has got into my chest and will not be shifted',
  'I find I can no longer abide a six o’clock start',
  'the doctor speaks of rest in a tone I do not care for',
  'I am too old to be lifting flour barrels',
]

const HOPES = [
  'I shall expect to hear great things.',
  'Do not disgrace the name over the door.',
  'I have told everyone you will make a success of it, so you must.',
  'Write when you have news, and make it good news.',
  'I shall be watching the post.',
]

const WARNINGS = [
  'Mind the rent. It does not care whether you have had a good week.',
  'A shopkeeper who charges what a thing is worth will never want for customers.',
  'Buy nothing you cannot sell twice over.',
  'The town will tell you what it wants, if you have the sense to listen.',
  'Do not let the shelves eat all your money.',
]

/**
 * Who wrote to you.
 *
 * Both letters must come from the SAME person: the verdict used its own
 * seeded stream and so could arrive from an uncle when the shop had been left
 * to you by an aunt.
 */
export function pickRelative(seed: number): { relation: string; sign: string; name: string } {
  const rng = new Rng(seed)
  const rel = rng.pick(RELATIVES)
  return { relation: rel.title, sign: rel.sign, name: rng.pick(rel.names) }
}

export interface Letter {
  from: string
  relation: string
  body: string[]
  signoff: string
}

export function generateLetter(seed: number, playerName: string, town: string, shopName: string): Letter {
  const who = pickRelative(seed)
  // A separate stream for the flavour, so the writer stays fixed while the
  // ailments and the parting advice vary.
  const rng = new Rng(seed ^ 0x10e5)

  return {
    from: who.name,
    relation: who.relation,
    signoff: `${who.sign}, ${who.name}`,
    body: [
      `My dear ${playerName},`,
      `By the time this reaches you I shall have handed in the keys. I have kept the shop at ${town} for thirty-one years and ${rng.pick(AILMENTS)}, so it is yours now if you will have it.`,
      `You will find it swept and entirely empty, which I am afraid is the honest state of it. I have enclosed ${format(STARTING_CASH)} to set you up. The rent is ${format(MONTHLY_RENT)}, due every four weeks and payable the day you take the keys. It is marked on the calendar in red, so you shall have no excuse.`,
      `I have asked only this: that at the end of your first month — ${DAYS_PER_MONTH} trading days — you can show me the shop is worth more than the money I put into it. Count everything, mind: the coin in the drawer, the goods on the shelves and whatever you have bought to work with. If you can do that, ${shopName} is yours outright and I shall not say another word about it.`,
      rng.pick(WARNINGS),
      rng.pick(HOPES),
    ],
  }
}

// ---------------------------------------------------------------------------
// The verdict
// ---------------------------------------------------------------------------

import type { TownOpinion } from '../sim/score'

export type Outcome = 'handsome' | 'narrow' | 'short' | 'lost'

export interface Verdict {
  heading: string
  body: string[]
  signoff: string
  /** What the town made of the shopkeeper, said plainly for the first time. */
  townLine: string
}

/**
 * What the town thought, revealed at the end and never before.
 *
 * Reputation is a mechanism during play — it shows in who comes through the
 * door and how they greet you — and a score only here (design.md 8.3).
 */
const TOWN_LINES: Record<TownOpinion, string> = {
  swindler:
    'The town had you down as a swindler. They paid when they had to and went to Carson for the rest.',
  sharp:
    'The town thought you sharp. Not dishonest, but they counted their change.',
  fair:
    'The town thought you a fair dealer, and said so to each other, which is how these things get about.',
  generous:
    'The town thought you generous to a fault, and one or two of them took advantage.',
  fool:
    'The town could not understand how you stayed open. Kind, they said, but no head for it.',
  unknown: 'The town had not made its mind up about you yet.',
}

const OPENERS: Record<Outcome, string[]> = {
  handsome: [
    'Well! I confess I had my doubts, and I am glad to have been wrong about them.',
    'I have read your figures twice and they say the same thing both times.',
  ],
  narrow: [
    'It was closer than I would have liked, but close counts here.',
    'You came in ahead. Not by much, but ahead is ahead and I said nothing about the margin.',
  ],
  short: [
    'I am sorry to say the figures do not come to what we agreed.',
    'You have worked hard, I do not doubt it. But the sum is the sum.',
  ],
  lost: [
    'I had the news from the landlord before I had it from you, which stung a little.',
    'So the shop is gone. It happens to better shopkeepers than either of us.',
  ],
}

const CLOSERS: Record<Outcome, string[]> = {
  handsome: [
    'The shop is yours outright. Do not let it make you careless.',
    'It is yours. Put the deed somewhere safe and the takings somewhere safer.',
  ],
  narrow: [
    'The shop is yours. Keep a closer eye on the months to come than you did on this one.',
    'It is yours, and I shall not say another word about it. Mind the rent.',
  ],
  short: [
    'Come home for a while. The shop will keep, and so will you.',
    'You may try again in the spring if you have the stomach for it. I rather think you will.',
  ],
  lost: [
    'Come home. There is no disgrace in it that I can see.',
    'Write to me when you are settled. Do not make it a long letter about blame.',
  ],
}

export interface VerdictInput {
  seed: number
  playerName: string
  shopName: string
  outcome: Outcome
  opinion: TownOpinion
  netWorth: Minor
  startedWith: Minor
  rewinds: number
  lostReason?: string
}

export function generateVerdict(input: VerdictInput): Verdict {
  const who = pickRelative(input.seed)
  const rng = new Rng(input.seed ^ 0x5ee5)
  const diff = input.netWorth - input.startedWith

  const body: string[] = [`My dear ${input.playerName},`, rng.pick(OPENERS[input.outcome])]

  if (input.outcome === 'lost') {
    body.push(
      `${input.lostReason ?? 'The rent could not be met.'} That is the whole of it, and no arithmetic will soften it.`,
    )
  } else {
    body.push(
      `You were left ${format(input.startedWith)}. At the end of the month ${input.shopName} was worth ${format(input.netWorth)} all told \u2014 coin, goods on the shelves and everything you had bought to work with. That is ${diff >= 0 ? `${format(diff)} to the good` : `${format(-diff)} short`}.`,
    )
  }

  body.push(TOWN_LINES[input.opinion])

  if (input.rewinds > 0) {
    body.push(
      input.rewinds === 1
        ? 'I gather there was a week you would rather have over again. There usually is.'
        : `I gather you went back over your steps ${input.rewinds} times. I shall not hold it against you, though I notice it.`,
    )
  }

  body.push(rng.pick(CLOSERS[input.outcome]))

  return {
    heading:
      input.outcome === 'lost'
        ? 'The shop is lost'
        : input.outcome === 'short'
          ? 'The month is up'
          : 'The shop is yours',
    body,
    signoff: `${who.sign}, ${who.name}`,
    townLine: TOWN_LINES[input.opinion],
  }
}

export function outcomeOf(netWorth: Minor, startedWith: Minor, lost: boolean): Outcome {
  if (lost) return 'lost'
  if (netWorth < startedWith) return 'short'
  return netWorth >= startedWith * 1.08 ? 'handsome' : 'narrow'
}
