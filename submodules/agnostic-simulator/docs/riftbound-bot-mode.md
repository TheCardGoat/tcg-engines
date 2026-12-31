# Riftbound bot-versus-bot inspection

The automated bot viewer is local. Both seats use the existing engine and
its expert review policy with full information, including hidden cards. A fixed
384-node search limit keeps decisions suitable for visible step review. [Human-versus-bot](riftbound-human-bot-mode.md) uses
a separate page with a fixed human seat and private player projection.

## Open

In the multi-game simulator, open
`/riftbound/simulator/practice?mode=bots`, or select **Bot versus bot** in the
Riftbound tester hub.

For isolated development, from `apps/multi-game-simulator`:

```sh
vp run dev:riftbound-bots
```

Open `http://127.0.0.1:5195/?mode=bots`. Reuse an existing server for this checkout.
This entry needs no platform services, login, database, or Docker. The
assisted-tabletop fixture entry remains separate and retains its build check
against importing the automated engine.

## Controls

- The game starts paused. **Next action** executes one bot decision plus all
  engine events caused by that decision. It does not pause inside an atomic
  rules transition.
- **Run**, **Pause**, and **Action interval** control pacing. Decisions run in
  a worker. The interval starts after observed motion and expected audio outcomes
  settle. Pause, reset, and history navigation discard pending answers. A stuck
  presentation stops the run instead of advancing through it.
- **Previous**, **Next action** while reviewing, **Latest**, and **Action
  history** inspect recorded positions without changing the live game.
  Running from an earlier position resumes the latest position.
- **Board view** selects which bot's hand to display. It does not change bot
  control or decisions. Manual board mutations remain disabled.
- The panel shows the decision owner, phase, score, showdown, action events,
  chain, pending triggers, and state details.
- **Decks and new game** selects independent decks for both seats and a seed.
  **Start new game** applies the selections and starts paused. Garen starter
  mechanics, Akali (Gorica), and Master Yi (Ekpilot) are available, with list
  previews. Changing a selector does not change the current match. Both bots use
  the expert policy; inspect its choices as part of each review.
- A run stops at victory, an explicit error, or 2,000 actions. The action
  limit is an unfinished game, not a draw or a winner.

## Review loop

**Review evidence** exposes the current step's before/after state, expected cues,
actual renderer and audio callbacks, and an editable review note. A settled
callback or a checked review box does not certify a clean game. Check rules,
bot choices, visual motion, sound, and pacing together. History and changing the
viewed hand remain quiet. Export before resetting to retain the review.

## Trace

**Export trace** downloads a local JSON document with the rules version,
seed/decks, ordered player actions, selected history position, winner, and
any displayed error. Version 2 also includes native state frames, motion/audio
lifecycle records, per-step review notes, and decision timings/search limits. Its `config` and `actions` can be passed to the engine's
`replayGame(config, actions)` function to reproduce the state using the same
engine/card implementation. It is a diagnostic format, not a hosted replay
archive, and the viewer does not yet import traces.

State inspection and traces contain both bots' private information. They
are local to this debugging surface and are not player-facing projections
for a future human game. Reproducibility across different engine versions
is not guaranteed; retain the tested source revision with a bug report.

## Validation scope

Focused tests cover complete seeded games, trace replay equivalence, board
might/resource projection, hand visibility, stale decisions, history,
pause/reset, and mode routing. Run from `apps/multi-game-simulator`:

```sh
vp test run --configLoader runner src/games/riftbound/practice-decks.test.ts src/games/riftbound/bot-match.test.ts src/games/riftbound/BotMatch.page.test.tsx src/games/riftbound/automated-session.test.ts src/games/riftbound/practice.test.ts src/games/riftbound/PracticeMode.page.test.tsx
vp exec tsc --noEmit -p tsconfig.riftbound.json
vp run build:riftbound-bots
```

Browser checks exercise the real worker, pause/step/history, hand switching,
seed reset, trace download, and desktop/mobile controls. This scope does not
validate every card, hosted matches, deployment, or every human-versus-bot decision.

Deck selection uses the engine's shared `tournamentDecks` export, also used by
its benchmark tool. Quantities and the source note remain in
`submodules/riftbound/packages/engine/src/practice-decks.ts`. The simulator
validates each preset with `deckIssues`; invalid lists are unavailable.
Exported traces retain the actual selected deck lists. These presets and custom imports are local to practice; saved platform decks
are not loaded automatically.

Deck-selection checks cover all nine seat pairings, exact opening cards,
replay with selected lists, pending selections, and stale worker answers after
a deck change. Desktop and 390px browser checks cover both mode entry points;
evidence is in `.cache/riftbound-deck-selection/` at the repository root.

## Custom imports (both bot modes)

1. Open **Decks and new game**, then **Import your deck**, **Import bot deck**,
   or **Import bot 1/2 deck** for the intended seat.
2. Paste a TCG Online Riftbound v2 text/JSON export, or choose a `.txt` or
   `.json` file. **Use current deck as template** gives a complete editable list.
3. Select **Read deck**, choose a champion if the list does not declare one,
   and correct any reported errors. Select **Use imported deck** when valid.
4. Check the selected list, then select **Start new game**. Importing alone
   does not change the active match. Each seat has an independent import.

Text uses `[Legend]`, `[Main Deck]`, `[Runes]`, `[Battlefields]`, optional
`[Sideboard]` and `[Bench]` sections. Each card line is `quantity identity`;
canonical IDs, printing IDs, set/collector references, and unique catalog names
use the existing Riftbound parser. The template supplies stable IDs. The main
deck count includes the chosen champion: one copy is moved into the engine's
separate champion slot. `# Name:` sets the imported list name and
`# Chosen Champion:` can declare its canonical ID.

Unknown cards are blocking errors, even when the general parser would skip
them. JSON identities/printings and quantities are checked before expansion;
files are limited to 300 KB and 1,000 registered/bench cards. The native engine
checks deck legality and executable card support. There are no substitutions.
Sideboard cards remain registered and are included in traces; they are not
shuffled into the main deck. Bench cards are explicitly excluded from play.

**Use imported deck** saves the accepted list in this browser's local storage.
Entries marked **Saved** are available to either seat in both bot modes after
reloading or changing mode, on the same site (including the port). The library
does not sync to an account. Reloading does not restore the active match or its
seat selections; select a saved deck and start a new game to reuse it.

Importing the same exact list reuses its saved entry. Different lists with the
same name receive a numbered suffix. Saved lists are revalidated when loaded;
invalid or unsupported entries remain stored but cannot be selected. If storage
is unavailable or full, a warning appears and the imported deck remains usable
for the current page. Existing unreadable data is not overwritten.

Editing the input requires another **Read deck**; an invalid or canceled import
preserves the accepted selection. Bot traces include the actual imported deck
lists for replay.

Focused import checks:

```sh
vp test run --configLoader runner src/games/riftbound/deck-import.test.ts src/games/riftbound/PracticeDeckImport.test.tsx src/games/riftbound/practice-decks.test.ts src/games/riftbound/saved-practice-decks.test.ts
```

Browser evidence for paste, file loading, champion selection, mobile review,
and native openings is in `.cache/riftbound-custom-import/` at the repo root.
Local-library validation covered importing in human-versus-bot, reloading,
selecting the saved list for a new game, and reusing it in bot-versus-bot.
The resulting board and saved selection are in
`.cache/riftbound-saved-decks/library.jpg`. Focused tests also cover both mode
directions, duplicate imports, invalid stored data, and storage failures.

For a focused repair check, use `?mode=bots&review=target`,
`?mode=bots&review=token-damage`, or `?mode=bots&review=lethal-damage`, or `?mode=bots&review=unused-power` on the
isolated bot preview. Each case replays recorded native actions and stops before
the action under review. **Next action** uses the real bot and reducer. The
**Diagnostic fixture** label distinguishes these checks from full-game reviews.

## Local recordings

Full `fixtures/bot-review-game*.ts` recordings are local artifacts and are not part of the source tree. The bot page starts a new match from the selected decks and seed; archived `?review=` positions and the recorded-action shortcut are no longer available. Keep new automated regressions small and arrange them with `RiftboundTestEngine`. The remaining payment, projection, and engine tests do not need recorded games.
