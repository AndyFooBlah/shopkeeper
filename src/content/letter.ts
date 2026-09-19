import { Rng } from '../sim/rng'
import { format } from '../sim/money'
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

export interface Letter {
  from: string
  relation: string
  body: string[]
  signoff: string
}

export function generateLetter(seed: number, playerName: string, town: string, shopName: string): Letter {
  const rng = new Rng(seed)
  const rel = rng.pick(RELATIVES)
  const name = rng.pick(rel.names)

  return {
    from: name,
    relation: rel.title,
    signoff: `${rel.sign}, ${name}`,
    body: [
      `My dear ${playerName},`,
      `By the time this reaches you I shall have handed in the keys. I have kept the shop at ${town} for thirty-one years and ${rng.pick(AILMENTS)}, so it is yours now if you will have it.`,
      `You will find it swept and entirely empty, which I am afraid is the honest state of it. I have enclosed ${format(STARTING_CASH)} to set you up. The rent is ${format(MONTHLY_RENT)} a month and falls due on the first, beginning the day you take the keys.`,
      `I have asked only this: that at the end of your first month — ${DAYS_PER_MONTH} trading days — you can show me the shop is worth more than the money I put into it. Count everything, mind: the coin in the drawer, the goods on the shelves and whatever you have bought to work with. If you can do that, ${shopName} is yours outright and I shall not say another word about it.`,
      rng.pick(WARNINGS),
      rng.pick(HOPES),
    ],
  }
}
