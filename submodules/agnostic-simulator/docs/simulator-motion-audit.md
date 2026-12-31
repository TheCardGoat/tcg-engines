# Simulator motion and sound audit

16 December 2026 · All ten games in the [multi-game app](../apps/multi-game-simulator/src/games), their presentation adapters and the separate Lorcana regression board.

## Finding

Cyberpunk compressed several successive actions into the time for one move. Its
routine budget was 560 minus 80 authoring milliseconds. At Normal that left
336 ms **for the whole sequence**. Two equal moves could get only 168 ms each.
A hand play also had its own short 360 ms authoring value, or 252 ms at Normal.
Some 3D paths then replaced the duration again. Speed, arrival, sound and the
time at which input returned could disagree.

The reference for an ordinary cross-zone move is now Riftbound's **392 ms**.
A played unit can take **560 ms** to enter, close to Alpha Clash's existing
550 ms departure. A card can finish its move while a banner is still visible.
These are targets for individual movements. A full command can include a
reveal, a choice, an impact and cleanup.

## Industry evidence and design decisions

The published sources below give design guidance. They do not establish a
universal duration for a digital card action or disclose either competitor's
complete timing or audio settings.

- Blizzard describes speeding up long Battlegrounds combat and slowing near the
  finish in its [Hearthstone 31.6 notes](https://hearthstone.blizzard.com/en-us/news/24179332).
  Overlap independent draws and cap their start delays. Keep final outcomes and
  ordered reveals legible.
- Wizards explains the cost of repeating an interaction frequently in its
  [MTG Arena Sylvan Library diary](https://magic.wizards.com/en/news/mtg-arena/dev-diary-sylvan-library).
  Reserve extra reading time for commands, reveals and combat. Routine card
  movement needs no extra reading pause.
- [IBM Carbon motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview)
  differentiates short feedback from movement over larger distances. A hover
  should respond quickly. A card crossing a board should visibly start, travel
  and stop. [web.dev](https://web.dev/articles/animations-and-performance/)
  recommends measuring rendering cost and favoring transforms and opacity.
  Reuse one moving card and keep its aspect ratio. Avoid duplicate artwork on
  arrival. A duration alone cannot guarantee a frame rate.
- [WCAG 2.3.3](https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions)
  describes disabling nonessential interaction motion at level AAA. Honor the
  system setting without changing the saved speed. Preserve the final state,
  readable labels and input availability.
- [Xbox guideline 103](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/103)
  calls for redundant cues. [Xbox guideline 105](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/105)
  covers audio controls. [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/ensure-sound-music-choices-for-each-key-objects-events-are-distinct-from-each-other/)
  advises distinct sounds for key events. A player should recognize the same
  action across boards and be able to mute it without losing game information.

## One timing source

[Protocol timing](../packages/protocol/src/animations/timing.ts) is the source
for game adapters, the Cyberpunk animation builder and the
[playback compiler](../packages/simulator-runtime/src/animation/compile-plan.ts).
The compiler multiplies authoring milliseconds by 0.35, 0.70 or 1.10 and rounds
once. Fast takes half the Normal time. Slow takes about 1.57 times as long.
These multipliers preserve existing player speed settings.

| Action                           | Authoring ms | Fast ms | Normal ms | Slow ms |
| -------------------------------- | -----------: | ------: | --------: | ------: |
| Button or hover feedback         |          157 |      55 |       110 |     173 |
| Panel or sidebar                 |          286 |     100 |       200 |     315 |
| Tap, exhaust or ready            |          286 |     100 |       200 |     315 |
| Rearrange a hand or nearby card  |          429 |     150 |       300 |     472 |
| Cross-zone transfer              |          560 |     196 |       392 |     616 |
| Flip a face                      |          714 |     250 |       500 |     785 |
| Unit entrance or ordinary effect |          800 |     280 |       560 |     880 |
| Parallel start spacing           |          100 |      35 |        70 |     110 |
| Maximum parallel start delay     |          500 |     175 |       350 |     550 |
| Short settle                     |           80 |      28 |        56 |      88 |
| Layout adjustment                |          240 |      84 |       168 |     264 |
| Game result                      |         1200 |     420 |       840 |    1320 |

Off and system reduced motion give the shared clock zero travel time.
Some surfaces use a short opacity change or advance an opening in small
steps. A timer that measures a player's decision, a network timeout, the
minimum time to read a public reveal and a ceremonial opening have separate
jobs. The table does not override them.

The [settings provider](../apps/multi-game-simulator/src/simulator/settings/SimulatorSettingsProvider.tsx)
publishes the saved speed and effects volume. [Presentation settings](../packages/simulator-presentation/src/presentation-settings.tsx)
apply system and local motion preferences to nested boards and CSS variables
for menus and portals. An authored step gets scaled by the compiler. A native
renderer uses the effective duration directly. An existing sequence expressed
in Normal milliseconds uses the relative scale once.

## Findings by board

| Game                                                                                                 | What caused variation                                                                                                                                   | Change and deliberate exceptions                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Cyberpunk](../../cyberpunk/packages/engine/src/animation/durations.ts)                              | Batch compression, a separate hand-play speed and renderer overrides. A first visit could select a different global sound pack.                         | Removed the compression and separate renderer clocks. Ordinary moves take 392 ms at Normal. A unit entrance takes 560 ms and reaches contact at 79%. The 56 ms settle is separate. Public retrieval, program reading time and combat keep their staged sequences. |
| [Riftbound](../apps/multi-game-simulator/src/games/riftbound/ManualCardFlights.tsx)                  | Good transfer timing, fixed offsets on simultaneous moves and one direct shuffle with sound but no visible shuffle.                                     | Kept 392 ms transfers and 300 ms local moves. Shared start delays and cues apply to routine movement. Shuffle now moves hidden backs. Public reveals keep a reading floor. The Baron effect and its cleanup scale together.                                       |
| [Alpha Clash](../apps/multi-game-simulator/src/games/alpha-clash/components/Arena3D)                 | Similar zone changes used different clocks. The board copied the volume setting.                                                                        | Aligned zone changes, staging, inspection and hand feedback. Kept the longer opening and special exits. Nested sound controls now use the shared volume directly.                                                                                                 |
| [Grand Archive](../apps/multi-game-simulator/src/games/grand-archive/board-renderer/scene.tsx)       | General smoothing drove some zone moves. The opening preview could miss the saved speed and mute.                                                       | Zone movement has an explicit duration. Opening beats, impact feedback, effects volume and reduced motion use shared settings. Starting the opening does not wait for all sound files.                                                                            |
| [Gundam](../packages/gundam/gundam-server-adapter/src/gundam-animation.ts)                           | Separate transfer, rotation, layout and deal constants. Even a routine move could carry a reading pause.                                                | Uses the shared move, tap, flip, layout and start spacing. Command and combat effects can take 980 ms plus a 245 ms pause at Normal. Live catch-up remains available.                                                                                             |
| [Flesh and Blood](../packages/flesh-and-blood/flesh-and-blood-server-adapter/src/state-transfers.ts) | A fixed speed and separate transfer offsets could disagree with the player setting.                                                                     | Practice and adapter use shared timing and contact cues. Defense removal stays ordered. The reduced-motion path uses a crossfade.                                                                                                                                 |
| [One Piece](../packages/one-piece/one-piece-server-adapter/src/animation.ts)                         | Practice and server assigned timing and cues separately.                                                                                                | Both use the same presentation mapping for moves, attacks, resource attachment and effects. Only related moves share a stagger.                                                                                                                                   |
| [Hubworld Aidalon](../apps/multi-game-simulator/src/games/hubworld-aidalon/HubworldPractice.tsx)     | Bot actions could bypass the player's feedback path. Inspection had its own speed table.                                                                | Shared arrivals, inspection, hover, start spacing and sound for committed actions. Private choices and restoring a session stay quiet.                                                                                                                            |
| [Lorcana](../apps/multi-game-simulator/src/games/lorcana)                                            | The React board lacked consistent public action sounds. The [Svelte fixture](../packages/lorcana/fixture-tools) had separate timing and sound playback. | React uses public events and shared tap timing. The fixture uses shared durations and audio, deduplicates parallel cues and retains its motion-off default when no speed was saved.                                                                               |
| [Naruto](../apps/multi-game-simulator/src/games/naruto)                                              | Independent CSS animation durations and a hand delay that depended on the wrong child index. Limited sound feedback.                                    | Shared deal spacing by card index, flip, controls and feedback. Practice and live views map committed public actions to shared cues.                                                                                                                              |

## Sound and synchronization

- The [shared sound service](../packages/simulator-presentation/src/audio/sound-service.ts)
  honors the saved pack and volume. New players start on Original. Draw, move,
  play, discard and shuffle follow the selected pack. Special events can use a
  game profile. See the [cue and recording inventory](kenney-sfx.md).
- A routine transfer reaches its resting position at 90% of the step, about
  **353 ms** at Normal. The card covers less than 2% of its path in the last
  8% of travel. The compiler targets the start of that interval for the
  automatic play sound, about **325 ms** at Normal. This adjustment is
  limited to 40 ms on longer flights.
- For automatic landings, the player also subtracts the running audio
  context's reported base and output latency. The limit is 10% of the step
  or 33 ms, whichever is less. Playback cannot start before scheduling.
  Explicit offsets, including zero, keep their authored times. An underlay
  still completes insertion first. Renderer startup time is subtracted once.
  Audio timing does not control input release.
- The [scheduler](../apps/multi-game-simulator/src/simulator/audio/useSimulatorCueScheduler.ts)
  cancels pending cues on skip, mute, resync, tab hiding or unmount. An
  individual recording must still be permitted when its decoder is ready.
  An old cue cannot resume merely because the player unmutes.
- [Committed log audio](../apps/multi-game-simulator/src/simulator/audio/useCommittedLogAudio.ts)
  supports surfaces without a compiled audio track. Start from a silent
  snapshot and use newly appended public entries. Deduplicate repeated lines
  for one action. A viewer change or undo resets the baseline.

## Verification and limits

The focused checks cover compiler math, contact offsets, late mounts, cue
cancellation, visibility, hydration with a stored speed, adapter mappings and
game-specific rendering. The [fixture inventory](../apps/multi-game-simulator/e2e/specs/animation-fixtures.spec.ts)
covers Cyberpunk, Riftbound, Gundam and One Piece in Chromium, Firefox and
WebKit. Additional Chromium checks cover desktop and mobile transfers, reduced
motion, defense cleanup, single sounds and volume restoration.

### Local playback observations

In Chromium at 1440 × 900, the Field Operator fixture produced the following
samples. The full sequence includes payment, movement, placement and a draw.
The measured interval starts when the board reports running and ends when
layout begins. One sample per speed illustrates behavior on this machine.
Frame scheduling and rendering add variance. Use the compiler table for
deterministic test expectations.

| Setting | Routine transfer target | Observed full running phase | Final board           |
| ------- | ----------------------: | --------------------------: | --------------------- |
| Fast    |                  196 ms |                      591 ms | One unit, input ready |
| Normal  |                  392 ms |                      966 ms | One unit, input ready |
| Slow    |                  616 ms |                     1505 ms | One unit, input ready |
| Off     |                    0 ms |            No running phase | One unit, input ready |

All four runs emitted one playback start each for resource spend, movement,
placement and draw. Off leaves sound available. The [Cyberpunk catalog test](../apps/multi-game-simulator/src/games/cyberpunk/animation/programs-play-animation.test.ts)
also checks both seat projections for 34 programs. The old test assumed an
immediate discard. In this fixture, 22 programs wait for a choice and 12 finish
immediately. The restored checks distinguish those states.

The Grand Archive opening preview restored 37% volume after mute. Enabling
system motion reduction changed Fast from 196 ms to 0 ms. Disabling it restored
196 ms. The shuffle and coin each started once. In Lorcana, a confirmed quest
with 12 characters generated one exhaust sound. The separate Svelte fixture
showed 100, 200 and 315 ms tap durations and no transform with Off or system
motion reduction. Naruto practice produced draw and play cues after keeping
the hand. Hubworld verified one sound per Network draw in both motion modes.

### Repeat the checks

To reproduce, use the simulator workspace and an existing local app on port 5193. Open `/animation-fixtures` for the step inventory. Run the tests from
`apps/multi-game-simulator` with the workspace toolchain.

```sh
pnpm exec playwright test e2e/specs/animation-fixtures.spec.ts --project=chromium --project=firefox --project=webkit --workers=2
pnpm exec playwright test e2e/specs/animation-simplification.spec.ts e2e/specs/fab-defender-zone-exit-animation.spec.ts --project=chromium
pnpm exec playwright test e2e/specs/hubworld-aidalon.spec.ts --grep 'Network draw|unmuting|drag a Council' --project=chromium
```

For manual review, check one source card, one moving copy and one final card.
Check that a fast follow-up or a hidden tab produces no duplicate cue. Use
`?audioDebug=1` to distinguish scheduled cues from playback starts. Compare
the same action at each speed, at narrow widths and with OS motion reduction.
Inspect the slower public reveal separately from a routine transfer.

This is local simulator evidence. A browser playback event confirms a start
request reached the audio engine. It cannot establish perceived loudness,
speaker quality or CDN reliability. Hosted latency, long multiplayer queues,
all devices, all card combinations and every themed effect need separate
validation. Dedicated design previews can keep independent choreography.
