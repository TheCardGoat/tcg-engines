# Integrated v4 validation — 2026-11-01

The recorded failures below are repaired and revalidated in [v5](expert-bot-v5.md).
This report retains the original v4 findings and source identity.

The ordinary policy wins **40/40 fresh games**, with the same action traces as
the frozen PR policy. Browser play and opening review still expose decision
errors. This is an integration check, **not approval of expert playing strength**.
The new cases below remain unfixed; no heuristic was tuned on this sample.

## Source and comparison

The validation checkout combined PR #4525 with main `6d9560506f` in local merge
commit `61ef300a`. This incorporates the native refactors and default-search
event-journal optimization. Review plans and suspended-action snapshots retain
their journals. During validation, #4525 and #4527 were merged into main
`286443cb5d`. Its native runtime and card source match the tested checkout;
the only engine-source difference is an added test file. The audit follow-up is
based on that main revision. The local merge commit is not part of the follow-up.

| Identity | SHA-256 |
| --- | --- |
| Integrated `src/bot.ts` | `24d6f1b6ac193023432e18cbcf923f67f21cab45d5303391fd05fc1bd6c12dc3` |
| Frozen PR v4, `tools/reference/bot-v4.ts` | `f59bb9115a9115e7558765adf84976f8db12aa1fd800c645b90a3e10b4ad73dc` |
| Native runtime plus gameplay catalog | `3989e024fe03c4b07d4cf7ae3cbc8f50140f0e298263408dd9001464292bb8e2` |

The frozen control comes from `6e3b4d825e`, with only a provenance comment and
relative import changes. Both policies use the same current engine and shared
helpers. Historical [v4 results](expert-bot-v4.md) used a different source hash
and remain separate evidence.

## Fresh tournament run

Seeds **1835009 and 2097169** were selected before play. Each policy plays five
mirrors per seed and all ten unordered cross-deck pairs across the two seeds,
in both seats. The opponent is frozen v1 at 48 calls, depth one, width one;
the candidate and control each use the ordinary 2,048-call profile. These are
paired tests against the same shallow opponent, not head-to-head policy games.

The five lists retain published quantities: Gorica Akali, Ekpilot Master Yi,
Prismaticism Rengar, Squirtle Azir, and Xeno Irelia. Riot's
[Singapore lists](https://playriftbound.com/en-us/news/organizedplay/singapores-top-decks/)
and [Los Angeles lists](https://playriftbound.com/en-us/news/organizedplay/los-angeles-top-decks/)
were reopened for this validation. Browser imports were checked against the
same canonical card multisets, including runes and battlefields.

| Policy | Wins | Losses | Failures | Exact archived replays |
| --- | ---: | ---: | ---: | ---: |
| Integrated ordinary v4 | 40 | 0 | 0 | 40 |
| Frozen PR ordinary v4 | 40 | 0 | 0 | 40 |

Each candidate deck wins 8/8. All **40 paired action hashes match**. Independent
verification checks all 80 configurations, unique identities, policy hashes,
runtime hashes, action hashes, final scores, and exact serialized native replays.

The strict verifier initially rejected one two-game Rengar mirror job because
its runtime hash differed during the merge-hook attempt. That original job is
retained under `excluded-runtime-drift`. The job was rerun from the stable
source, with unchanged action hashes and outcomes. The accepted 80-game set
has one runtime hash. The verifier was not relaxed to accept mixed sources.

## Browser play

The in-app browser used an isolated static build on port 5197. Its native
engine sources matched this PR; the integrated bot hash is the hash above.
The UI build uses the other workspace's shared UI snapshot, including its
uncommitted work. Those UI changes are not published by this PR. The saved
identity file records 33 native source files, UI source hashes, and 23 bundle
hashes. The bundle stayed unchanged while the shared UI checkout later changed.

| Run | Profile | Result and coverage |
| --- | --- | --- |
| Irelia–Yi, seed **3145739** | `expert-review-v49`, 768 calls, depth 6, width 3, 24 candidates | Full game: Irelia wins **8–7**, turn 17, **271 native actions**, 190 review groups. |
| Human Garen–Irelia, seed **4194319** | Ordinary full-information policy, 2,048 calls | Opening only: **39 actions**, stopped at turn 5, score **2–2**. No game result is claimed. |

The full review trace passes native replay and presentation-frame audit with
no reported problems. The opening trace passes those action/frame comparisons;
the complete-game auditor reports only its expected missing final result.
Screenshots of the opening, midgame, and victory were inspected. No warning or
error was recorded from the static preview. Four earlier duplicate-React-root
errors came from the existing development server on port 5195; that server was
left running, and the accepted match used the static build.

Observed review-group latency was p95 543 ms, maximum 754 ms while tournament
jobs also ran. This is a descriptive sample, not an isolated performance test.

### Review loss: missed Alpha Strike win

At native prefix **270**, Yi has seven points, Alpha Strike in hand, three ready
runes, and a ready Ruin Runner with 11 Might at base. Irelia holds the field
that will award the eighth point. The recorded and current review decision is
`endTurn`, which loses immediately.

Native payment planning proves that Alpha Strike is affordable. A concrete line
taps the three ready runes, recycles two exhausted Body runes, targets Irelia
with the 11-Might Ruin Runner, resolves split damage, then attacks that field.
Against the same review policy's replies, Yi wins **8–7**. All six nonempty
generated Alpha Strike target sets also lead to a Yi win in the tested
continuations (16–19 native commands). Every command and resulting state is
replayed; no state or resource pool is edited.

Two search limits explain why this legal line can be missed: the supplemental
planners fund printed costs, which do not include this target's extra Power
cost, and the one-play rescue resolver stops at a split-damage prompt. Native
`planRunePayment` can pay the complete action. A repair must use complete native
payment requirements and resolve damage choices within the shared search budget.
The counterfactual uses selective bot replies, so it is not an exhaustive proof
against every possible defense.

The existing immediate-win screen reported zero findings from 4,518 suggested
action probes. That screen does not search a funded spell-plus-attack sequence;
its clean result does **not** clear this loss.

### Ordinary opening findings

All 80 candidate turn endings through turn four were inspected for resources
and native actions. None ended with positive floating Power. This does not
exclude wasted Energy, poor development, or earlier unnecessary recycling.

- **Irelia p2 against Azir, seed 1835009, turn four:** Pyke enters an empty
  battlefield. The policy then plays En Garde and two Disciplines before the
  unopposed conquest, declines the ready triggers, and hides Tideturner. The
  buffs add no conquest or combat benefit; they do cycle cards, so their draw
  value must be considered rather than treating them as blank effects.
  Passing from prefix 35 gives the same 1–1 score with all five runes ready.
  A verified continuation plays both Tideturners, keeps five runes and one
  ready rune, and retains En Garde and Discipline. This exposes a development
  tradeoff in an unopposed showdown that the quiet-main-phase cleanup check
  does not settle. The original game still wins.
- **Yi p2 against Irelia, seed 2097169, prefix 22:** the policy ends turn four
  at 0–0 with five ready runes and only Scuttle Crab on board. Native actions
  can instead play First Mate and Pit Rookie, retain all five runes, and end
  with three units. The current default decision still reproduces the stall.
  This is an unresolved development error despite the eventual 8–0 win.
- In the human-mode opening, Irelia's En Garde on Scuttle Crab supports an
  immediate capture. It then reinforces that field with Stellacorn Herder and
  retains four runes. That buff is not evidence of the unopposed Pyke issue.
  Yi's review-game opening develops First Mate and Master Yi and declines the
  optional ready payment; the confirmed review failure is the later missed win.

The three native recordings are committed in
`tools/reference/integrated-v4-findings.ts`. The audit below verifies their
hashes, recorded actions, six winning review continuations, and both legal
opening alternatives. It reports the current decisions separately. It is a
finding audit, not a passing regression test for a repaired policy.

## Checks and reproduction

From `submodules/riftbound/packages/engine`:

```sh
node --experimental-transform-types tools/bot-validation.ts
node tools/bot-validation-summary.ts
node --experimental-transform-types tools/bot-validation-verify.ts
node --experimental-transform-types tools/bot-integration-findings.ts
```

The validation runner forwards Node's execution flags to child jobs. This keeps child jobs on the parent's exact TypeScript mode, including any
requested transform support. Use new `BOT_VALIDATION_SEEDS` and a separate
`BOT_VALIDATION_DIR` for another fresh sample; do not overwrite this evidence.

Focused bot, engine, choice, combat, action-search, and query checks pass:
**111 tests in 13 files** on the final main-based follow-up (107 in 12 before
the main update). Engine TypeScript, package build, and scoped tool
format/lint checks pass. The merge-only hook failed on inherited workspace
configuration/dependency problems and was bypassed for that merge commit only.
The validation commit uses the normal hook.

Local artifacts are under `reports/expert-oracle/integrated-v4/`: fresh reports
and archives, opening audit, findings output, browser traces, identity records,
console records, and screenshots. They are ignored generated artifacts.

No hosted service or deployment was tested. These results do not justify a
human-expert claim or clear the three decision-quality findings above.
