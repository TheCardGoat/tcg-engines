# Animation playground

Open [the local playground](http://127.0.0.1:5193/animation-fixtures) in the multi-game simulator.
The [fixture index](http://127.0.0.1:5193/simulator-ui-fixtures) links to each view.
Use the same paths on a mounted simulator. No match or signed-in user is required for the shared checks.

## Run a review

1. In **Motion**, select Normal speed. Run all 65 cases or filter by name, step or category.
   Compare the planned times above the result with the measured frames and sound offsets below it.
   Use **Recheck timing** to repeat the flagged cases with the same settings.
   Elapsed time includes preparation, rendering and cleanup. Select a failed row to read
   the reason and retry it. Skip stops the batch. Reset returns the card to its starting state.
2. Repeat a move at Fast and Slow. Use Off or Reduce motion to check the final state and
   scheduled sound without travel. These results are marked **instant**. Remove targets to
   test a missing endpoint. These results are marked **diagnostic**. A speed, motion or mute
   change clears motion results. Keep the tab visible while running a batch.
3. In **Action effects**, run all 28 registered actions and three additional damage cases.
   Compare each observed sound start with its impact or cue callback. Repeated hits have separate readings.
   Compare the same action with sound muted.
4. In **Transitions**, choose a speed and open a scenario. Check menu dismissal, target
   selection, card ordering, effect choices and the return of input after a hold.
   A system request for reduced motion takes precedence. The shared control and panel
   durations at Normal are 110 ms and 200 ms. Each link carries the selected speed.
5. In **Sounds**, select a pack and run all 35 cues. Repeat for each pack.
   Run all includes each rotating variant. The individual play button auditions one sample.
   The game selector changes the example links. Preview settings do not update player preferences.
   Retry reloads failed recordings. A generated substitute for a missing recording is marked
   **Fallback**. Zero volume, loading errors, playback errors and timeouts are separate outcomes.
6. In [**Match stress**](http://127.0.0.1:5193/animation-fixtures?tab=stress), run each case at Normal and Slow.
   Inspect the queue depth, board version, input lock and sound count. Use Stop to cancel a run.
7. In **Game fixtures**, select a simulator. Open a scenario and follow the instructions in
   its row. Check the final card count, face, input state and sound at the point of contact.
   Game links open in a separate tab and use that simulator's settings.
   A saved link such as `/animation-fixtures?game=riftbound` still opens the inventory.

## What the checks prove

The [motion runner](../apps/multi-game-simulator/src/components/animation-fixtures/CinematicBench.tsx)
uses the shared animation scope, registered anchors, cue scheduler and production overlays.
It checks all 11 step types, 14 cinematic styles and nine scene track kinds.
The [observer](../apps/multi-game-simulator/src/components/animation-fixtures/motion-audit.ts)
looks for rendered layers with geometry and visible opacity, scene track registration,
one matching completion, the expected sound starts and clean removal of overlays.
It checks the settled board for duplicate cards, zone, face, orientation, appearance and counters.
A hold expects silence and no visual layer. Turn and phase banners can continue after input
returns. Their own deadline governs cleanup.

A visible frame does not establish smooth motion on every device. Scene track markers
confirm registration. Inspect the artwork, camera and reaction movement during replay.
A cue callback alone does not establish audible output. The [browser sound test](../apps/multi-game-simulator/e2e/specs/sound-bench.spec.ts)
also measures the peak sample in each decoded Web Audio buffer at playback.
Use speakers or headphones to judge relative loudness, clipping and mix quality.

## Reading the measurements

**Frames.** The [frame checks](../apps/multi-game-simulator/src/components/animation-fixtures/frame-trace.ts)
compare moving card centers with the registered source and destination captured before each run.
The underlay path includes a waypoint below the host. A frozen transfer, large jump, missed
endpoint, wrong path, compressed flight or sustained mid-flight stall fails the check.
The three in-place card changes must show a changing transform. Other effects retain their
visibility and cleanup checks. FPS measures browser frame callbacks during presentation.
Use 60 FPS as a reference. A gap of 50 ms or more prompts a timing review.

**Sound.** The [audio observer](../packages/simulator-presentation/src/audio/onset.ts) reads the
first sample at or above −60 dBFS across the playing clip, including its seek offset and rate.
It uses the Web Audio output timestamp when available and otherwise estimates render time.
If the Howler voice or audio clock is unavailable, the UI labels the callback as the only evidence.
This diagnostic runs only when a playground observer requests it.

Motion compares a play sound with the observed landing. For weighted landings, it uses the
frame of maximum card compression. Other cues use the first visible frame of their own step
plus any authored offset. Action effects use the renderer's impact or cue
callback. The center line marks zero drift. Left means early and right means late.
An absolute difference of 50 ms or more, or callback-only evidence, prompts review.
Missing, silent or unexpected starts fail playback. A timing alert is separate from the
functional result so a device delay is visible without making it a rendering failure.
For automated checks, read both `data-result` and `data-review` on a case.
Instant playback has no visual reference for sync.

**Match stress.** These local tests use the Cyberpunk script builder and viewer projection
with deterministic card movement events. The shared store receives all updates before waiting for idle.

| Case          | Expected outcome                                                                                                                           |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Ordered burst | Four transfers appear in order. The board and sound counts match the four updates.                                                         |
| Live catch-up | With the shared live policy enabled, 28 updates exceed the six-second threshold. The queue skips stale playback and the latest board wins. |
| Reconnect     | A snapshot interrupts the first transfer. The store rejects an older update and no cancelled landing sound starts.                         |

The board-current time uses Cyberpunk's presentation check. The shared command gate must stay
closed during playback and reopen within 50 ms of final settlement. With motion off or reduced,
the result is marked instant and the live backlog threshold is not exercised. These cases test
local playback and snapshot handling. They do not measure server delivery or network latency.

## Game coverage on 16 December 2026

The [inventory](../apps/multi-game-simulator/src/components/animation-fixtures/inventory.ts)
covers 110 game and step combinations. **Ready** links to a shared step example.
**Partial** links to an equivalent native interaction or preview. **Disabled** indicates
a step the adapter excludes. **Missing** indicates that no repeatable example has been
verified for that game. The last column counts cue examples with a game route.
It does not count distinct recordings or assert a successful live game.

| Simulator           |  Ready | Partial | Disabled | Missing | Sound examples |
| ------------------- | -----: | ------: | -------: | ------: | -------------: |
| Cyberpunk 2077      |      8 |       1 |        0 |       2 |             11 |
| Flesh and Blood     |      2 |       0 |        9 |       0 |              4 |
| Gundam Card Game    |      8 |       0 |        0 |       3 |              9 |
| One Piece Card Game |      3 |       0 |        0 |       8 |              4 |
| Riftbound           |      0 |       6 |        0 |       5 |              8 |
| Alpha Clash         |      0 |       6 |        0 |       5 |              4 |
| Grand Archive       |      0 |       6 |        0 |       5 |              7 |
| Hubworld Aidalon    |      0 |       4 |        0 |       7 |              6 |
| Disney Lorcana      |      0 |       2 |        0 |       9 |              6 |
| Naruto              |      0 |       4 |        0 |       7 |              5 |
| **Local total**     | **21** |  **29** |    **9** |  **51** |         **64** |

The local inventory includes 17 sequences and 52 specialist links.
Steps, sequences, sound examples and specialist links share some destinations.
The [route tests](../apps/multi-game-simulator/src/components/animation-fixtures/inventory.test.ts)
check 90 distinct local destinations against router patterns and scenario catalogs.
Development-only previews are hidden in a production build.
For the adapter details, see the [motion audit](simulator-motion-audit.md) and
[Flesh and Blood transfer guide](../apps/multi-game-simulator/src/games/flesh-and-blood/ANIMATION_FIXTURES.md).

## Repeat the automated checks

Run these commands from `submodules/agnostic-simulator/apps/multi-game-simulator`.
Use the workspace Node 24 toolchain. The browser suite uses the local simulator at
port 5193. It reuses an existing service at that port.

```sh
vp test run --configLoader runner src/components/animation-fixtures/ src/components/AnimationFixturesPage src/components/FixtureIndex src/components/InteractionPromptFixturesPage src/components/SharedInteractionPrompt src/components/SimulatorUiFixturesPage src/simulator/audio/
vp run check-types
./node_modules/.bin/playwright test e2e/specs/animation-playground.spec.ts e2e/specs/playground-stress.spec.ts e2e/specs/playground-transitions.spec.ts e2e/specs/sound-bench.spec.ts e2e/specs/animation-fixtures.spec.ts --project=chromium --workers=2
PLAYGROUND_TIMING=1 ./node_modules/.bin/playwright test e2e/specs/animation-playground.spec.ts --grep "playground timing" --workers=1
PLAYGROUND_AUDIO_CDN=1 ./node_modules/.bin/playwright test e2e/specs/sound-bench.spec.ts --project=chromium
```

The timing run checks the first play and replay in all three browser engines.
It measures the arrival sound at 1280 and 375 px and the pixel camera at 1280 px.
Use an idle machine with a visible tab. Run screenshots and video capture separately
because they can delay frames. The check fails at the same 50 ms limit as the playground.

The default sound check uses Original. The last command requires the recording CDN.
It exercises seven packs, 34 protocol cues and the attention reminder, plus ten
additional variant plays. The local Chromium sweep observed all 255 starts and
nonzero buffers without fallback. A forced missing Tabletop recording produced
a fallback. Retry played the recording after the fault was removed.

### Sound startup observations

The first play after a pack change can include a recording download and decode.
In one Chromium run, the median request-to-start callback across 35 cues was
12 to 18 ms per pack. The first draw took 283 to 464 ms in five packs.
These measurements came from the isolated sound panel, with a separate run
for each pack. They include browser and network conditions. They do not measure
the delay at the speakers or establish a production latency guarantee.

| Pack          | Plays with variants | Median callback per cue | First draw |
| ------------- | ------------------: | ----------------------: | ---------: |
| Original      |                  35 |                   12 ms |      22 ms |
| Kenney Casino |                  40 |                   12 ms |     283 ms |
| Kenney Sci-Fi |                  40 |                   14 ms |      19 ms |
| Tabletop      |                  35 |                   13 ms |     464 ms |
| Arcane        |                  35 |                   12 ms |     314 ms |
| Kinetic       |                  35 |                   18 ms |     360 ms |
| Signal        |                  35 |                   12 ms |     319 ms |

The Sounds panel now displays the slowest observed start across the tested variants, with its clock source. The table above records the earlier callback measurements.
Measure first play separately from replay when checking synchronization.
A late first play can be audible even when every sample passes.

### Arrival sound and pixel camera

In **Arrival → effect → recovery**, the play sound previously started up to
78 ms after the card came within 2 px of its destination in local tests.
The [playback compiler](../packages/simulator-runtime/src/animation/compile-plan.ts)
now accounts for the slow end of the card movement. The scheduler also
allows for the active audio device's reported latency. Across 18 Normal plays
in Chromium, Firefox and WebKit at two viewport widths, the measured offset
ranged from 25 ms early to 32 ms late. These are browser estimates.

In **Board camera: pixel**, the camera filters the marked card artwork.
The grid, labels and counters stay sharp. The old full-board filter clipped
offset boards in WebKit. A second filter on the moving grid also forced
the browser to process the entire layer on each frame. Boards without marked
artwork retain the board filter. Scenes with other artwork retain the scene filter.

### Earlier motion results

The local motion sweep passed at Fast, Normal and Slow. Off and system reduced
motion each completed all 65 instant checks. The action sweep found and fixed
a duplicate damage contact during React Strict Mode remounts.

These checks cover the shared library and selected local game flows. Hosted match
timing, every game-specific trigger and device output require separate verification.
