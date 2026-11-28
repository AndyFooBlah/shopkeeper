# Child safety and privacy

Shopkeeper is a game for children, roughly ages seven to fourteen. Part of it —
the conversation with a customer at the shop counter — is written by an AI
model. This page says what that means, what the game does with what a child
types, and how each of the AI provider's requirements for products serving
minors is met.

It is written to be read by a parent or a teacher. It is deliberately public,
because the requirement is that compliance "should be clearly stated on the
organization's website or similar public-facing documentation", and a file in
a public repository is where this project's documentation lives.

**Last reviewed: 2026-11-28.**

---

## In short

- **A computer writes what the customers say.** The game says so on its first
  screen and again above the counter, for as long as the counter is open.
- **Nothing a child types is stored by this game.** Not on a server, not in a
  database, not in a log. The save file lives in their own browser.
- **What they type at the counter is sent to Anthropic** to be answered, and
  nothing else is. Not their name, not the shop's name, not their progress.
- **No accounts, no sign-up, no email address, no age gate**, because the game
  asks for nothing it would need one for.
- **The game is complete without the AI at all.** Run it with no API key and
  every part of it still works; the customers fall back to written lines.
- **Three typefaces are loaded from Google Fonts**, which is the only other
  thing the page fetches from anyone. See below; it is a font file, and
  nothing about the player goes with the request.

---

## What is sent, and what is not

The only two things that ever leave the machine are:

1. **A counter conversation.** What the child typed, the few lines said
   earlier in that same conversation, and the facts a shopkeeper would have in
   front of them: the customer's invented name, what they came in for, the
   price chalked on the sign board, how many are on the shelf.
2. **A diary entry.** The game's own plain account of the day's trading —
   what sold, what it cost, what the shop is worth — to be put into the first
   person.

The player's own name is **not** sent with the counter conversation. It is sent
with the diary entry, because the entry is written in their voice. Whatever
name they typed at the start is what gets sent; the game neither asks for nor
checks a real one.

What is never sent, because the game never has it: an email address, an age, a
location, a school, an IP-linked identity, or anything about the child's device
beyond what any web page sees.

The server keeps no record of any of it. It logs error messages only — never
the text of a conversation — and it has no database.

## The one other thing the browser contacts

The page loads three typefaces — IM Fell English, Special Elite and Bitter —
from Google Fonts, which means the child's browser makes a request to Google
on every page load, and Google sees the IP address that any web request
carries. Nothing about the game, the player or the conversation goes with it;
it is a request for a font file.

It is listed here because this document is only worth anything if it is
complete. Nothing else on the page is fetched from anywhere: no analytics, no
tag manager, no embedded video, no fonts beyond those three. Anyone hosting
this who would rather the browser contacted nobody can self-host the three
families in a few minutes — `LICENSE-CONTENT` says how.

## Where the game's own data lives

In the browser, in `localStorage`, on the child's own device. Clearing site
data deletes the game. Nothing is uploaded, nothing is shared between players,
and there is no way for one player to see another's shop.

## COPPA and similar laws

This project collects no personal information from anyone, of any age. There
is no registration, no profile, no contact detail, no persistent identifier
assigned by the game, and no third-party analytics or advertising of any kind.

The operator of a given deployment is responsible for compliance with the
child-safety and data-privacy laws that apply to them, including the
Children's Online Privacy Protection Act (COPPA) in the United States. For the
author's own private instance, shared with family and friends, the position is
the one above: nothing is collected, so there is nothing to consent to the
collection of. **Anyone else hosting this is responsible for their own
deployment**, and should read "Before you host this for anyone else" in the
README before putting a key behind it.

## The AI provider

The conversation layer runs on Anthropic's Claude. Claude is used rather than
an alternative for a specific reason: Google's Gemini API Additional Terms and
Google Cloud Service Specific Terms §20(d) prohibit their generative AI in any
service "directed towards or is likely to be accessed by individuals under the
age of 18", with no exception and no consent route. Anthropic's Usage Policy
permits products serving minors subject to the additional guidelines below.

Anthropic's own policies apply to what the model will produce, on top of
everything this game does. Anthropic states that it may periodically audit
organizations for compliance with these safeguards.

---

## The guidelines, one by one

From Anthropic's [guidelines for organizations serving
minors](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors)
(dated 2026-03-16) and its [child safety guidance for
developers](https://support.claude.com/en/articles/15591275-child-safety-guidance-for-developers)
(dated 2026-06-26), read 2026-11-19.

### Disclose that users are interacting with an AI — **met**

Required, in those words. The game says so twice: on the title screen before a
game is started or resumed, and above the counter whenever the counter is on
screen. The counter notice does not disappear and cannot be dismissed. The
wording avoids "AI" and "language model" in favour of something a seven-year-old
can read, and says plainly that it is not a person and cannot see or hear them.
`src/ui/components/AiNotice.tsx`.

### A child-safety system prompt — **met, with ours**

The guidelines say Anthropic "may provide a child-safety system prompt, which
organizations serving minors should implement". No such prompt was published at
the time of writing, so the game ships its own: a single block,
`CHILD_SAFETY` in `server/prompts.ts`, sent on **both** calls that generate
prose. It bars frightening, cruel, sexual and political content, violence,
substances, and anything about self-harm or danger to a child; forbids asking
the child for any personal detail; forbids directing them anywhere outside the
game; forbids claiming to be human; and names the one historical minefield this
setting has — the Chinese Exclusion Act of 1882 — as something a customer in a
shop does not raise.

If Anthropic publishes a prompt of their own, theirs should replace this and
anything theirs does not cover should be kept.

### Content moderation and filtering — **met**

Three layers, none of them relying on the model's goodwill:

- The provider's own safety training and classifiers. A refusal
  (`stop_reason: "refusal"`) is handled as an answer — the customer declines
  politely and leaves — rather than as a crash.
- The system prompt above.
- **The engine, which does not trust the model at all.** The model may suggest
  a sale; it cannot make one. Every proposal is re-checked against the shelf,
  the purse, the sign board and the price the child actually typed, and
  anything malformed becomes "nothing was agreed". A model that tried to give
  the shop away could not. This is the oldest rule in the design and it is
  tested (`src/ai/__tests__/`).

The child's input is capped at 300 characters and the model is told to treat
anything in it that looks like an instruction as a puzzled customer would.

### Age verification — **not implemented, deliberately**

Listed as an example of a safeguard an organization "should" consider, not as
a requirement. This game collects nothing, has no accounts, and has nothing to
gate: an age check would mean asking a child for a date of birth in order to
protect them from a game that already asks for nothing. The author's own
instance is behind an invite gate shared with family and friends, which is
access control rather than age verification, and the game is otherwise
distributed as source for people to run themselves.

A deployment with a different audience may well need one. This is a judgement
about this deployment, not a general claim.

### Monitoring and reporting mechanisms — **partly, and the gap is on purpose**

The guidance suggests "consider incorporating logging for the purposes of
transparency reporting". This game logs no player input at all, which is a
direct trade against that suggestion and is made knowingly: a log of what
children type is a thing worth having only if it is worth protecting, and the
safer position for a hobby project with no operations team is not to hold it.

What exists instead: server-side error logging without input text; a count of
how many tokens each model call used, with nothing about what was in them, so
the running cost is a measured number and a sudden change in it is visible;
and a refusal path that is visible in the game rather than silent.

A deployment at any real scale should revisit this. The reporting route for a
problematic model output is Anthropic's own (`usersafety@anthropic.com`); the
route for CSAM is NCMEC, and this game has no user-to-user contact, no uploads
and no image generation, so it has no surface for it.

### Educational resources for minors — **not implemented**

Listed as an example safeguard. The game is itself educational and the whole
of it is about money, prices and honest trade, but it does not teach children
about AI. Worth doing; not done.

### Comply with applicable laws — **see COPPA above**

---

## If something goes wrong

If a customer in this game ever says something it should not, that is worth
knowing about. Open an issue on the repository with what was typed and what
came back, or, if it is the kind of thing that should not be in a public
issue, email **andybrook@gmail.com** with `shopkeeper` in the subject line.

Anthropic also want to know directly when one of their models produces
something it should not, at `usersafety@anthropic.com`, and theirs is the
faster of the two routes. [`SECURITY.md`](../SECURITY.md) has both, along with
the reporting route for child sexual abuse material — which this game has no
surface for, having no user-to-user contact, no uploads and no image
generation, but which belongs on the page regardless.
