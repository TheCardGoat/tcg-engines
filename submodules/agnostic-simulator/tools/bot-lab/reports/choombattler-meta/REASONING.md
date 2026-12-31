# Rogue AI (Choombattler Expert) — decoded decision reasoning

Source: `bot.worker-B-areJVd.js` (sha256 `a9a33b19…`), closure-inspected via
`audit-new-worker.ts`-style injection. Every number below is the worker's own
minified constant, not a reconstruction.

## 1. The evaluation function (what it optimizes)

Expert maximizes `Ii(state) = Ei(state, me) − Ei(state, rival) + plan bonuses`,
where `Ei` scores one seat:

| Weight | Value | Feature |
| --- | --- | --- |
| `body` | **85.35** | each field unit (flat per unit) |
| `ready` | **36.05** | unit unspent (can still attack) |
| `power` | 21.91 | unit power |
| `gigLinear` | **30.28** | per gig die gained |
| `gigRamp` | −0.41 | × gigs² — diminishing returns on extra gigs |
| `nearWin` | 4.1 | bonus when gigs + raid capacity ≥ 7 (win line) |
| `eddie` | 28.83 | each unspent eddie card |
| `legendSpent` | **26.31** | a SPENT legend (using legends is good) |
| `legendUnspent` | 4.59 | an idle legend |
| `handCardPlayable` | 14.2 | hand card it can afford right now |
| `handCardPower` | 7.01 | power printed on hand cards (perfect-info) |
| `handCard` | **−16.82** | every hand card is a penalty |
| `streetCred` | 8.39 | street cred |
| `deckPanic` | **66.75** × (6 − deck) | deck below 6 cards |
| `fizzledAbility` | 12 | wasted action (subtracted from search score) |
| fixerDie / eddieSpent / combatShield / delayedEffect / stealBan / blockerUnit / quickUnit / lockedRaid | 0 | explicitly ignored features |

Win/loss = ±1,000,000 (`Zr`); a fizzled search line = −999,999.

**Behavioral fingerprints this explains** (all observed in PATTERNS.md):
- `handCard −16.82` → it always mulligans and dumps its hand every turn.
- `legendSpent 26.31 ≫ legendUnspent 4.59` → the turn-5 Go Solo spike (Go
  Solo spends the legend) and eager legend calls.
- `body 85 + ready 36 + power 22` → cheap-unit spam and attacking from
  turn 4 without ever passing.
- `gigLinear 30.28 (+ nearWin at 7)` → the gig rush; wins at 9–12 turns.
- `deckPanic 66.75` → it never decks out; long games are fine for it unless
  its board is behind (which is when we win).

An "economy" weight set `du` (used by the search's economy mode) differs:
`handCard 10` (keeps cards), `eddieSpent = eddie`, `streetCred 2`,
`lockedRaid 30`.

## 2. Search (how it decides)

Default config (`Qi`) for Expert:

```js
{ beamWidth: 5, depthLimit: 12, replyLines: 4, modelReactions: true,
  readDecks: true, deckCred: true, economy: true, sellCallFirst: true,
  lookThroughPrompts: true, closePromptChains: true, chainWidth: 2, drawFirst: true }
```

- Beam search: 5 lines × 12 actions deep; models our best replies (4 reply
  lines); walks through prompt chains (width 2).
- Each candidate line is fast-forwarded up to 40 commands (`Ki` with the
  hard chooser) and scored with `Ii` − wasted×12.
- `sellCallFirst`: once it commits a sell/call legend action, it replays it
  (decisions are sticky across prompts).
- `Hd`: easy = hidden info; hard/expert = `perfectInformation: true` —
  **it reads both decks in order** (`readDecks: true`), with a fitted
  effect model (`tf` card set: Afterparty, Alt Mother of Daemons, Bootleg
  Black Sapphire, Delamain, Dexsters, Dum Dum, Evelyn, Field Operator,
  Floor It, Fool on the Hill, Goro, Hanako, Heywood Ripperdoc, Industrial
  Assembly, Jackie…).

## 3. Gig planning (`qd`)

Beyond raw gig count, it scores a per-game gig *plan*: `distinctBonus` per
distinct gig value, `wantedBonus` for each wanted value (the plan derived
from its legend colors — the same color-tree idea our automation uses),
a `credGapBonus` when its street cred lead exceeds `credGap`, and per-eddie
`sellCost` discounts.

## 4. Exploits, restated with the numbers

- Keep a blocker ready for **turn 5**: Go Solo spends the legend, and the
  spike is worth ~26 pts to it — denying one Gig swing flips the race.
- Force **long games**: its deckPanic only punishes ITS deck < 6; instead,
  drag past turn 12 so its `gigRamp` (−0.41·g²) flattens and our removal
  (Detonate, Live with the Aftermath, Synapse Burnout) taxes its
  `body 85` board.
- Feed it **bad blocks**: its eval pays 0 for blocker/quick enemy units and
  0 for its own blockers — it does not respect defense, only its own
  ready body. Bait attacks into blocks it undervalues.
- Its hand penalty (−16.82) means it refills aggressively; punishing the
  refill (hand attack effects) hits a real weakness, not a stylistic one.

## 5. Live decision traces

`vs-rogue-ai.ts --trace-reasoning` exposes the worker's own `Ii` evaluator and
logs its score before/after every Rogue action. From a traced 4Y2R game
(`reports/choombattler-meta-traced/`):

**Game it won** — eval positive and climbing all game:
`CHOOSE_PLAY_ORDER +98 → GAIN_GIG +131 → PLAY 6th-street-recruits +157 →
Johnny Silverhand +137 → attacks +190 → +1491 by turn 7.` Every action it
took raised its own score; it never doubted.

**Game it lost** — its own eval was negative nearly the whole way
(−191 → −228 → −319 → −377 → −752 at turn 13). It still played the best line
it could see (Go Solo +178, attack-resolution swings +204/+225), and its
search KNEW the end: the final `END_TURN` scored **−1,000,000** — the loss
value it computed for itself a full action before losing.

Per-action valuations straight from the weights: `ATTACK` while unspent costs
−36 (= `ready` weight — the value of keeping the unit ready), `GAIN_GIG`
≈ +38–68, attack resolutions (gig steals) swing +136–+234.

## 6. Machine-readable captures

- `reports/choombattler-meta/*/game-*.json` — every action of every game.
- Closure probe: `audit-new-worker.ts` prints the derived API bindings and
  can dump `ut`/`du`/`Hd`/`Qi` on any future worker build (re-run when
  choombattler.com rotates the bundle and update `runtime.ts` pins).
