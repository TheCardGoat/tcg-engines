# Baron Nashor: third battlefield validation

Rules checked on 2026-10-31 against Riot's [current Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf) and [Radiance FAQ](https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/).

## Rules and interactions

- Baron creates a Pit only if no Baron Pit is on the board. Only the creating Baron's entry is redirected. Later Barons use their chosen legal play location (Core Rules 369.3).
- The Pit is a separate battlefield token. Returning or killing Baron does not remove it. It uses normal control, showdown, conquer, hold, and Hidden rules.
- Units of either player can Standard Move to the Pit from another battlefield without Ganking (187.9). This grants no reverse permission and does not waive exhaustion, taxes, or movement prohibitions.
- A final conquer point requires scoring every battlefield that turn, including the Pit; otherwise the player draws. Hold scoring has no such final-point restriction (473.1).
- Hunters' Circle determines its discount at the chosen play location during finalization. Riven's ready-entry effect is also determined there. Both still apply when Baron enters the new Pit (Radiance FAQ).
- Baron's printed protection prevents enemy targeting; it permits friendly targeting and does not prevent area effects. His other friendly units gain two Might across locations. Multiple Barons give their other friendly units cumulative bonuses. Copying a Baron already on the board does not replay entry instructions.
- Replacing a Pit with Brush removes that token, so it cannot be restored as an original card. Another Baron can then create a new Pit. The existing engine replacement tests cover the token removal; this browser fixture covers the ordinary two-to-three-field duel, not that additional-field sequence.

The authored behavior and existing card tests are in [`baron-nashor.ts`](../../riftbound/packages/cards/src/gameplay/cards/baron-nashor.ts) and its adjacent test file. Printed source images: [Baron Nashor](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/59946969e8d21869c3ffe801a3ffbdd8165a873f-744x1039.png), [Baron Pit](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e44f173629322a4e0c32d3f8902c294d4482ef42-1039x744.png).

## Repeatable local check

Reuse the simulator server from this checkout. Run `pnpm run dev:riftbound-baron` from `apps/multi-game-simulator` and open `http://127.0.0.1:5197/`. The full simulator also exposes the fixture at `/riftbound/simulator/tests?fixture=baron`. Open the match panel if its controls are collapsed.

1. Select **Play Baron Nashor**. Public engine actions pay its cost and create the Pit. A violet fracture opens in the center. The native Baron card grows upright for its reveal, then the same 3D card moves, shrinks, and rotates into its exhausted battlefield position. No separate HTML card image is drawn.
2. Select **Resolve showdown**. Confirm three battlefields, one point, and Baron's 12 Might. The friendly Sergeant at the starting field has 6 Might; the enemy Sergeant has 4.
3. Select **Hide card at Baron Pit**. Switch to the opponent view. Confirm the hidden card stays at the center field and its identity is concealed.
4. Select **Return Baron to hand**. Confirm that the empty Pit remains, its control is lost, and the friendly Sergeant returns to 4 Might. Normal control-loss cleanup puts the hidden card in trash.
5. Select **Play second Baron**. Confirm it enters base and no new field or rift appears.
6. Select **Reset entrance** to repeat. An existing Pit on initial load does not replay the entrance. Reduced motion and animation-off settings skip the effect; fast and slow settings adjust its duration.

The fixture arranges resources and cards. Its transitions use the production reducer through the existing `RiftboundTestEngine` API. It does not establish normal deck access, hosted transport, or online assisted-tabletop automation.

## Single-card entrance sequence

`useBaronArrival` captures the creating Baron's instance id when a new Pit arrives. The existing `ArenaCard` and `SceneCard` keep that identity, texture, and geometry through opening, reveal, and landing. The rift overlay draws only light and a caption. The card is hidden during the opening, grows upright from 24% of the sequence, holds for inspection, and moves to the exact native position and rotation from 64%. Shared `useCardPose` performs the transfer and delays the turn so movement leads exhaustion. It does not change or delay engine state.

The card's resting hit target and center-field identity label stay hidden during the entrance so they cannot appear over the focus card. They return at completion. The animation cancels if Baron leaves or becomes concealed, or if motion is disabled. Initial snapshots and later Barons at an existing Pit do not replay it. Fast, Normal, and Slow use 1400, 2400, and 3600 ms. Reduced motion and Off show native placement immediately; the entrance audio keeps the existing volume and visibility rules.

Focused validation covers native Baron play, phase order at all three speeds, unrelated state updates, leaving, initial snapshots, disabled motion, one persistent card face and texture, and the final exhausted pose. Browser evidence uses the native fixture action, with a frame recording at Normal and Slow, the opponent's portrait phone view, and Off. These are local simulator checks, not hosted-match evidence.

## Entrance sound

The entrance uses `teleport_02.ogg` from rubberduck's [50 CC0 Sci-Fi SFX](https://opengameart.org/content/50-cc0-sci-fi-sfx), already in the shared asset catalog. The original 1.744-second Ogg file is served from the existing CDN. The catalog also contains the shorter `teleport_01.ogg` (0.447 s) and Kenney's `forceField_000`–`004` (about 0.955 s each). The longer teleport was selected to span the rift opening and summon.

The sample is preloaded and plays once when a new Pit appears. It uses the shared sound service, including the user's volume and mute controls. Reduced motion and animation off do not mute audio. An initial snapshot with a Pit, a second Baron using that Pit, and unrelated state updates do not replay the sound. A queued load cannot play after the Pit leaves or its scene unmounts. Sound is suppressed while the page is hidden. These checks verify playback behavior; they are not an auditory quality review.

Audio validation: seven focused tests passed in `BaronRift.test.tsx` and `sound-service.test.ts`; the scoped simulator type and lint checks passed. On the running fixture, the real Howler `started` callback confirmed playback, two Baron plays produced one entrance cue, and volume zero produced a suppressed event. Volume was restored to 50 after the check. The CDN returned HTTP 200 for the original Ogg sample.

## Focused checks

### Riftbound default sounds

Riftbound uses six Kenney Casino Audio card-handling recordings and the die throw. The other 19 defaults use licensed Rogue Waves Fantasy Deck Builder files, delivered as 48 kHz, 192 kbps MP3s. The source pack and WAV masters remain private. Each export has an immutable filename derived from its SHA-256. All 163 game delivery files are served from `public/riftbound/audio/fantasy-deck-builder/v1/`; 19 are mapped as defaults and 144 are available for future game use. The 80 original CC0 rubberduck RPG effects are also published under `public/audio/opengameart/rubberduck/rpg-sfx/`.

| Action | Fantasy Deck Builder source |
| --- | --- |
| Reveal card | Card Flip, Deal (single) 5 (0.542 seconds) |
| Gain resource | EXP 1 |
| Spend resource | Coins Purchase |
| Steal resource | Coin Rattle |
| Move counter / place counter | Hover (non card) 1 / Select |
| Gain life / lose life | Heal Short 1 / Debuff 2 |
| Start combat / hit / block | Sword Attack 1 / Sword Hit 1 / Armour Block |
| Prevent damage / trigger ability | Buff 03 / Buff 02 |
| Change phase / change turn | Page Turn / Menu |
| Flip coin | Coin Drop 2 |
| Win / lose | Level Up 2 / Battle Start Hit 3 |
| Action reminder | EXP 3 |

Shuffle uses Kenney `card-fan-1.ogg` (0.721 seconds), previously used for reveal. It replaces the 3.063-second `card-shuffle.ogg`. Reveal uses an isolated single-card flip so it has a different texture from the short deck rustle. Other card recordings and Baron's entrance are unchanged.

Leading padding below -60 dB is removed, the full release tail is retained, and peaks are set between -16 dBFS for frequent feedback and -8 dBFS for game results and combat impact. These levels apply before the user's volume setting. Each cue has a distinct recording. Exact URLs are in `apps/multi-game-simulator/src/games/riftbound/riftbound-audio.ts`. Baron's dedicated `teleport_02.ogg` entrance remains unchanged and takes priority over the ordinary ability sound.

These mappings do not add engine event emitters. The fixture previews all 26 slots; live play emits only the events already supported by the simulator. A combat or life preview does not prove a native combat or life transition emits that cue.

The game provider registers these recordings whenever Riftbound is mounted. A saved global preset such as Signal cannot bypass them. The global preference remains saved for other games; profile cleanup cancels pending playback and restores that pack when Riftbound exits. Shared volume and mute controls apply to every recording.

Expand **Sound check** in the fixture's match panel to play each cue through the regular service. All 26 default cues resolve to available audio files, and the browser reported a real Howler `started` callback for each button. Volume zero suppressed playback; volume 50 was restored. Baron's entrance also played after the profile was active. This confirms local playback and routing, not auditory quality or hosted matches.

Follow-up validation passed: 89 tests across `sound-service.test.ts`, `riftbound-audio.test.tsx`, `BaronFixture.page.test.tsx`, `BaronRift.test.tsx`, and `fixtures/manual-action-fixtures.test.ts`; scoped lint/type checks; and the standalone fixture build.

The saved-pack regression uses the real settings provider, audio provider, audio service, and sound-check buttons, with browser audio output and storage supplied by the test environment. It checks all 26 cues with Signal, Tabletop, Arcane, and Kinetic saved, then confirms that leaving Riftbound restores the saved pack. Browser tracing reproduced Signal bypassing the recordings before the fix and confirmed recording URLs for all 26 button clicks after it.

Fantasy Deck Builder validation (2026-11-01): 16 focused tests passed, including exact retained-card mappings, distinct cue files, each button's selected file under four saved global presets, Baron entrance lifecycle, and the shared audio service. The standalone fixture type check and scoped lint/format checks passed. The scoped CDN workflow published all 243 audio files plus the CC0 source notice. All 244 CDN objects returned HTTP 200 and matched local SHA-256 values. Each audio file decoded locally. The in-app browser reported 26 playback starts, the selected mixed-library URLs, a muted resource cue, and Baron's original `teleport_02.ogg` entrance after a native play action. Volume was restored to 50. This verifies local playback and CDN delivery; it does not assess auditory quality or hosted play.

From `apps/multi-game-simulator`:

```sh
vp test run --configLoader runner src/games/riftbound/BaronFixture.page.test.tsx src/games/riftbound/BaronRift.test.tsx src/games/riftbound/baron-battlefield.test.ts src/games/riftbound/RiftboundArena.test.tsx src/games/riftbound/arena-layout.test.ts src/games/riftbound/BattlefieldEnvironment.test.tsx src/games/riftbound/practice.test.ts src/simulator/audio/sound-service.test.ts src/games/riftbound/riftbound-audio.test.tsx src/games/riftbound/fixtures/manual-action-fixtures.test.ts
vp exec tsc --noEmit -p riftbound-baron-preview/tsconfig.json
```

From `riftbound/packages/cards`:

```sh
vp test run src/gameplay/cards/baron-nashor.test.ts
vp exec tsc -p tsconfig.json --noEmit
```

The new tests cover final-point scoring, both viewer projections, empty-Pit persistence, hidden-card location/privacy, three-field bounds, and animation creation, expiry, replay, initial-load suppression, and reduced motion.

Isolated PR validation: 21 Baron card tests and 46 simulator/audio tests passed (67 total). The standalone Baron fixture build and its TypeScript check passed, as did the tabletop and card type checks. Changed simulator source files passed lint and formatting checks. The broader `tsconfig.riftbound.json` check reports TS2366 at the unchanged `practice.ts:54` on the main branch; no practice-bot fix is included. Browser checks used the existing server from this checkout: desktop, 390 × 844 portrait, the existing landscape orientation guard, both viewers, hidden cards, conquer scoring, Baron leaving, a second Baron, reduced motion, and animation off. The entrance was also recorded with the Slow setting; Normal was restored after review.

The fixture uses the existing main-branch card names and public test harness API. It has a separate preview entry so the assisted-tabletop bundle keeps its engine-import guard.
