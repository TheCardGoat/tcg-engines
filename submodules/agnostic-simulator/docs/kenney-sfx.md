# Simulator sound effects

The [catalog](../packages/simulator-presentation/src/audio/kenney.ts) lists 54 Casino Audio 1.1 recordings and 73 Sci-Fi Sounds 1.0 recordings. These counts cover every OGG in each Audio directory, excluding the pack preview. The original CC0 licenses are in the assets repository beside those directories. See [Casino Audio](https://kenney.nl/assets/casino-audio) and [Sci-Fi Sounds](https://kenney.nl/assets/sci-fi-sounds).

To use a mirror, set `VITE_SIMULATOR_KENNEY_AUDIO_BASE` at build time to the directory containing `kenney_casino-audio` and `kenney_sci-fi-sounds`. The default is `https://cdn.tcg.online/public/audio/kenney`. Other recorded packs use `VITE_SIMULATOR_SOUND_ASSET_BASE`.

The simulator reads files from the configured CDN. The catalog keeps the original filenames and case. A preset loads only its mapped recordings. The sound service cycles through variants, applies clip offsets and per-recording gain, and retains the player's master volume. Draw, movement, play, discard and shuffle use the same selected pack on every board. Game profiles take precedence for themed effects. Unmapped Kenney cues use the original synthesized sounds.

- Every game starts with Original unless the player has a saved pack. Cyberpunk offers both Kenney presets in Sound Effects. Card and combat events use the existing animation scheduler.
- Riftbound keeps its fantasy effects and Baron entrance. Die rolls rotate recordings. A countered effect uses a quiet force field. Use Sound check in the preview fixtures.
- Hubworld practice uses the shared sound service for the opening shuffle and accepted player and bot actions. The SFX control sets the master volume. Hidden opening selections, forced passes without a public change and restoring a saved session stay silent.

## Which sound plays?

[Search all 127 recordings by filename](kenney-recordings.csv). The CSV lists each cue, variant order, clip start, duration, gain and CDN link. **31 recordings have a mapping and 96 are unassigned** across these profiles. An assignment means a cue can use the file. It does not prove every game emits that cue.

The table omits the .ogg extension. Commas between filenames indicate rotation in playback order. The Sci-Fi and Casino columns describe optional global packs. Riftbound and Hubworld retain themed effects. Hubworld examples assume the Casino pack. “Fantasy” means Fantasy Deck Builder. A dash means no Kenney assignment in that column. Hubworld lists gameplay triggers. “Profile only” marks an override that no current Hubworld move emits.

| Action and cue | Kenney Sci-Fi | Riftbound | Hubworld with Casino | Optional Casino preset |
| --- | --- | --- | --- | --- |
| Apply status · `status.apply` | doorOpen_000 | Preset | — | — |
| Remove status · `status.remove` | doorClose_000 | Preset | — | — |
| Ready card · `card.ready` | card-slide-7 | Preset | — | card-slide-7 |
| Exhaust card · `card.exhaust` | card-slide-8 | Preset | — | card-slide-8 |
| Counter effect · `effect.counter` | forceField_002 | forceField_002 | — | — |
| Change control or attachment · `relation.change` | impactMetal_000 | Preset | Profile only → impactMetal_000 | chips-stack-1 |
| Draw card · `card.draw` | card-slide-5 | Preset | draw, replacement draw → card-slide-5 | card-slide-5 |
| Move card · `card.move` | card-slide-2, card-slide-3, card-slide-4 | Preset | shift, continue, return to Network → card-slide-2, card-slide-3, card-slide-4 | card-slide-2, card-slide-3, card-slide-4 |
| Play card · `card.play` | card-place-2, card-place-1 | Preset | stage, rush → card-place-2, card-place-1 | card-place-2, card-place-1 |
| Discard card · `card.discard` | card-shove-1, card-shove-3 | Preset | archive → card-shove-1, card-shove-3 | card-shove-1, card-shove-3 |
| Destroy card · `card.destroy` | explosionCrunch_000 | cards-pack-open-2 | take (scrap) → explosionCrunch_000 | — |
| Reveal card · `card.reveal` | card-slide-6 | Fantasy | forge, discover, set aside → card-slide-6 | card-slide-6 |
| Shuffle deck · `deck.shuffle` | card-fan-1 | Preset | Start match, replace own cards → card-fan-1 | card-fan-1 |
| Gain resource · `resource.gain` | chips-collide-2 | Fantasy | gain, collect, take (secure) → chips-collide-2 | chips-collide-2 |
| Spend resource · `resource.spend` | chip-lay-3 | chip-lay-3 | heat, payBarrier → chip-lay-3 | chip-lay-3 |
| Steal resource · `resource.steal` | chips-collide-1 | Fantasy | — | chips-collide-1 |
| Move counter · `counter.move` | chips-handle-2 | Fantasy | — | chips-handle-2 |
| Place counter · `counter.land` | chip-lay-1 | Fantasy | cache → chip-lay-1 | chip-lay-1 |
| Start combat · `combat.start` | — | Fantasy | delve, skipHeat → doorOpen_000 | — |
| Combat hit · `combat.hit` | impactMetal_002 | Fantasy | confront → impactMetal_002 | — |
| Block · `combat.block` | impactMetal_004 | Fantasy | avoid → forceField_000 | — |
| Prevent damage · `damage.prevent` | forceField_000 | Fantasy | — | — |
| Trigger ability · `effect.trigger` | laserSmall_001 | Fantasy | ability, trigger, effect → laserSmall_001 | — |
| Roll die · `random.die` | die-throw-1, die-throw-2 | die-throw-1, die-throw-2 | — | die-throw-1, die-throw-2 |
| Flip coin · `random.coin` | chip-lay-2 | Fantasy | — | chip-lay-2 |

Cyberpunk also uses [these signature effects](../apps/multi-game-simulator/src/games/cyberpunk/animation/cyberpunk-effect-audio.ts). Defeat uses `card.destroy`, lock-on uses `combat.block`, wipe charge uses `effect.trigger`, wipe impact uses `combat.hit` and Go Solo uses `card.play`.

The table reflects the [shared presets](../packages/simulator-presentation/src/audio/kenney.ts), [Riftbound overrides](../apps/multi-game-simulator/src/games/riftbound/riftbound-audio.ts) and [Hubworld actions](../apps/multi-game-simulator/src/games/hubworld-aidalon/audio.ts). Update both references when these mappings change.

## Gameplay trigger audit

| Game | Action | Expected playback |
| --- | --- | --- |
| Cyberpunk | Play a unit or attach gear | A placement or attachment sound. Enhanced transfers also play a slide at launch. |
| Cyberpunk | Spend Eddies, exhaust or ready | One spend per payment. A separate tap or ready has its own orientation sound. |
| Cyberpunk | Attack, redirect, resolve | Start, block, then hit or prevention. A defeated card has its own exit. A board wipe replaces individual defeat sounds. |
| Cyberpunk | New phase, new turn, Gig roll, end game | A phase or turn cue per banner, one die per roll and one result from the end screen. A draw has no victory sound. |
| Riftbound | Automated damage | An impact plays at contact. A target without an on-screen position uses the event sound once. |
| Riftbound | Manual play | A deck return uses movement. Rotation uses exhaust or ready. An attachment uses relation change. Repeated snapshots and branch recovery stay silent. |
| Riftbound | Win or lose | The sound follows the viewing seat. Bot practice waits for the board to settle. |
| Hubworld | Place or shift | A click uses the card flight. A drag uses the landing callback. Only one plays the contact. |
| Hubworld | Opening Council | The player hears their own selections. The opponent hears the same confirmation for keep and replace. |
| Hubworld | Pass, retreat, round and result | A manual pass or retreat uses phase change. New rounds use turn change. A seated viewer hears win or loss. A draw uses phase change. |

The shared service supplies choice, phase, turn and result cues when the profile has no recording. Distinct draws and die rolls remain separate even when they occur in one command.

See the [Cyberpunk adapter](../packages/cyberpunk/cyberpunk-server-adapter/src/animation.ts), [Riftbound engine events](../apps/multi-game-simulator/src/games/riftbound/action-presentation.ts), [Riftbound tabletop changes](../apps/multi-game-simulator/src/games/riftbound/manual-feedback.ts) and [Hubworld move plans](../apps/multi-game-simulator/src/games/hubworld-aidalon/motion.ts).

## ChoomBattler reference

Reviewed the [credits](https://choombattler.com/about) and the public production scripts on 6 December 2026. The [sound definitions](https://choombattler.com/assets/index-CTC1f4FM.js), [board events](https://choombattler.com/assets/useUndoControls-DY2lZrfZ.js) and [end-of-game sequence](https://choombattler.com/assets/ReactionPanel-Sv7aBonU.js) are versioned bundles. A later build can change their URLs.

The client selects variants, adjusts perceived loudness toward −18 LUFS, and schedules each recording so its contact point falls on the visual event. It can skip the lead-in when playback starts late. The two card groups below match Kenney filenames. Other names are logical MP3 names and do not establish the source recording or a particular Kenney variant. No ChoomBattler audio was imported.

| Board event | ChoomBattler recording and use |
| --- | --- |
| Draw | draw-1 or draw-2 at the start of the transfer |
| Lift | card-slide-2, 3 or 4 with contacts at 62, 77 and 92 ms |
| Tuck | card-shove-1 or 3 with contacts at 117 and 135 ms, including sliding gear underneath |
| Placement and unit landing | placing-card for a tap or Eddie, six segments of stomps for weighted landings |
| Attach | gear-attach-1 through 6 near the end of the gear slide |
| Flip | card-flip split at 600 ms for the flip and landing tap |
| Shuffle | riffle-shuffle when the shuffle animation starts |
| Die bounce | three short dice-roll regions with successive impact levels and a consistent pitch per roll |
| Fight | punch or punch-2 on impact, hit-blocker on interception, protected on prevention |
| Defeat and ranged hit | short-circuit for defeat, sniper-rifle for the special hit |
| Gig change | dice-clack for a successful steal, force-field for a prevented steal |
| Ability | excerpt of effect with fades, effect-fizzled for no effect |
| Special sequences | sandevistan, scary-entrance-adam-smasher, explosion-bomb, missile-launch and explosion for their named events |
| Time | overtime on the transition and a loop of tick-tock for low time |
| End of game | short impact-metal clips change pitch as dice gather, followed by gather-won or gather-lost |
| Queue | notification, opponent-accepted and match-starting for the three queue alerts |

The Kenney presets use the matching slide and shove groups for card movement and discard. The remaining mappings are independent choices from the licensed catalog. In particular, the metal and shield samples are substitutes. The game adapters keep their own event timing.
