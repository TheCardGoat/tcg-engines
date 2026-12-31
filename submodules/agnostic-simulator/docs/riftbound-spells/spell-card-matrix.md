# Riftbound automated spell card animation matrix

Read with the [shared design proposal](./design-proposal.md). **Base release: shared action recipes only; no card-specific motion or SFX.** Automated engine outcomes determine all targets, values, ordering, branches, and destinations. Each row maps the main family to a fixed recipe. Additional outcomes use the same recipe library: damage plus draw is DAMAGE then TRANSFER(draw), not a bespoke combined animation. Manual mode remains outside this feature scope.

Inventory re-audited 5 November 2026 against corrected canonical gameplay definitions: **271 spells (222 regular and 49 signature)**. The display catalog has 272 spell-typed records, including eight non-spells, and mislabels seven actual spells as units or gear. Canonical IDs preserve distinct entries; alternate printings reuse their canonical definition. This covers the checked-in gameplay inventory, not unretrieved future releases.

Run `pnpm run check:spell-matrix` from the agnostic-simulator workspace to check missing, extra, or duplicate rows, shared recipe names, and printed total/set counts. This also runs in the workspace `check` and CI gates. The checker uses corrected gameplay kinds rather than the display catalog filter; it does not certify effect playback.

| Set | Canonical spells | Excluded misclassified records |
| --- | ---: | ---: |
| OGN — Origins | 84 | 0 |
| OGS — Proving Grounds | 9 | 0 |
| RAD — Radiance | 38 | 8 |
| SFD — Spiritforged | 45 | 0 |
| UNL — Unleashed | 54 | 0 |
| VEN — Vendetta | 41 | 0 |

## Universal card modifiers

- Hidden: no identity-specific motion or sound before public reveal; revealing uses the normal short introduction.
- Repeat, Flow, or a new play of the same card: distinct confirmed instance and origin, compact replay cue; show banish only on its actual action.
- Costs: animate explicit discard, exhaustion, sacrifice, or buff expenditure separately before outcome. A countered spell does not reverse paid costs.
- Delayed or turn-long text: introduce a static marker; play the later outcome only when explicitly linked and performed. Expiry must follow a confirmed action, not elapsed wall time.
- Search and Predict: keep faces private to authorized viewers; public reveals are separate events.
- Choice: show only the selected branch. Numeric text, target eligibility, and token counts come from the actual action; creative geometry never determines them.

## Fixed base recipes

Version one has **10 shared motion recipes**. A card selects no bespoke animation or sound. The game adapter maps each actual engine outcome to a recipe; a spell with several outcomes composes these same recipes in engine order. The matrix names the main family for inventory purposes, not the complete executable effect.

| Recipe | Shared motion | Sound at the action beat |
| --- | --- | --- |
| DAMAGE | Short source-to-target streak when a source exists, then a compact local impact and actual damage update. Same shape for every damage spell; no fire/ice/lightning variants. | One short impact, reusing `combat.hit`. Combat, abilities, and spells use the same damage cue. |
| TRANSFER | Move the actual card along one eased path to its actual destination. Draws use deck → hand; discard, recycle, bounce, return, banish, and summon use their real origins/destinations. Hidden faces stay hidden. | Draw: `card.draw`; discard: `card.discard`; ordinary movement, return, recycle, banish: `card.move`; play/token arrival: `card.play`; rune/resource gain: `resource.gain`. One selected cue per transfer, not a stack of all matching cues. |
| STAT | Brief rising or contracting edge pulse plus the actual value change. Buffs use rise; debuffs use contraction. No damage hit or fake removal. | Shared ascending `stat.increase` or descending `stat.decrease` for buffs/debuffs (proposed new cue IDs). Health restoration uses `life.gain`; non-damage health loss uses `life.loss`; resource amount gains/spends use `resource.gain` / `resource.spend`. Damage remains DAMAGE, not a second life-loss sound. |
| STATUS | One border pulse and persistent icon/state marker for shield, stun, granted keyword, temporary status, or ongoing effect. No looping particles. | Shared `status.apply` / `status.remove` ticks (proposed); confirmed damage prevention uses existing `damage.prevent` instead of a hit. |
| REMOVE | Brief fade/compression followed by the actual destruction transfer. No unique execution, fire, or dissolve sequence. Banish and bounce are TRANSFER, not destruction. | `card.destroy` once; suppress a second transfer/discard sound for this same removal. |
| ORIENT | Rotate the actual object to its final ready/exhausted orientation. | Shared `card.ready` / `card.exhaust` clicks (proposed). If part of a single arriving-exhausted transfer, use its arrival sound only. |
| SHUFFLE | Small deck-stack compression and lateral riffle, with no exposure of order or faces. | Existing `deck.shuffle`, once per shuffle action. A recycle is not automatically a shuffle; require the engine event. |
| REVEAL | Short authorized flip or private selection fan. Selection brackets/checkmark use the same UI for every game. | `card.reveal` at a public/authorized reveal; one quiet `choice.confirm` tick on committed selection (proposed). No hover sounds or sound revealing private options. |
| COUNTER | Close the pending spell outline and cut its target connection; clear it when the engine removes it. | One short `effect.counter` cutoff (proposed); no successful outcome cue. |
| RELATION | Update the controller ribbon or attachment line with one short connection pulse. Actual subsequent movement uses TRANSFER. | Existing `resource.steal` only for resource theft; generic ownership/attachment change uses proposed `relation.change`. |

Shared card lift/hold/exit, pending lane, targeting lines, decision-owner marker, and turn/phase cues remain common UI scaffolding, not per-card effects. A scheduled effect introduces a STATUS marker; its actual later outcomes use these same recipes. Multi-target damage repeats the same impact at each affected target with grouped audio. A duel produces two actual DAMAGE outcomes, not a new duel cinematic. No particle count or loudness scaling with damage magnitude.

The shared cue schema now includes the new cue IDs with synthesized sounds; they are not dedicated CDN assets. Integration and timing acceptance remain separate from cue availability. Use the [base motion and sound palette](./design-proposal.md#base-motion-and-sound-palette) for all rows. No row requires a per-card audio file or unique motion.

## Action sound ownership

Sounds belong to **confirmed semantic actions**, regardless of whether the cause was a spell, attack, unit ability, phase rule, or another automatic effect. A damage event is audible without a spell animation. Shuffling, drawing, buffing, destruction, readying, exhaustion, and resource changes each have their own common cue.

One canonical presentation event owns both motion and its sound. A linked damage effect, counter update, and combat overlay must not each emit a hit for the same damage event. Likewise, a draw transfer is not also a generic move sound. Deduplicate by session + accepted event ID + cue role, retaining separate IDs for genuinely separate hits or draws. Do not deduplicate distinct repeated actions merely because they share a source card or cue.

Schedule the cue at impact, landing, rotation completion, or confirmed selection using the shared timeline. Speed and reduced motion apply to sound offsets too. A successful cast can have one quiet `card.play` onset; it never substitutes for the later action sound. Countered spells retain their already-committed cast cue but produce no damage/buff/summon cues. Pure hover previews remain silent.

For a simultaneous group, retain each target's visual result while mixing one group impact. Stagger multi-card draws gently and cap overlapping voices. Keep separate sequential effects in order. A batch limit reduces overlap, not semantic truth. Zero applied damage must not sound like a successful hit; use prevention feedback if the engine reports prevention. Reconnection and replay seek do not replay historical cues. Silent mode still shows actual state changes and selection markers.

## Deferred special effects

No bespoke card motion or SFX ships in version one, including Mobilize's trumpet and Hextech Ray's beam. Use the common resource transfer and damage recipes. Three provisional candidates for later special treatment are **The Ruination**, **Time Warp**, and **Super Mega Death Rocket!**. They still use the base today. Revisit only after the shared recipes and automated integration pass acceptance. A future special may replace a recipe's cosmetic treatment, but cannot add rules, change timing of decisions, leak hidden information, or double-play its action audio.

## Card plans

### OGN Origins

| Card and official image | Main family | Base recipe | Shared SFX |
| --- | --- | --- | --- |
| [Cleave](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/95d476a1e88ff547fb846149619177bc7e3cea9f-744x1039.png?accountingTag=RB) · `ogn-004-298` | empower | STAT / STATUS | Shared increase or status tick |
| [Disintegrate](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a27374ac3a81f3dfefb43c3c3237c23b4883cb5a-744x1039.png?accountingTag=RB) · `ogn-005-298` | damage | DAMAGE | Shared impact |
| [Get Excited!](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/2906c932c482af17fbb2979a8c42a6992f95d6a6-744x1039.png?accountingTag=RB) · `ogn-008-298` | damage | DAMAGE | Shared impact |
| [Hextech Ray](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/1e7d12693822c38377ddc8f15db23e2f9b6d560a-744x1039.png?accountingTag=RB) · `ogn-009-298` | damage | DAMAGE | Shared impact |
| [Sky Splitter](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/01faae468720dd5bf5e3fe12ba56c01af70263be-744x1039.png?accountingTag=RB) · `ogn-014-298` | damage | DAMAGE | Shared impact |
| [Thermo Beam](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/88661e852b864491e6d7f5f087caf4263f61c361-744x1039.png?accountingTag=RB) · `ogn-022-298` | remove | REMOVE | Shared destruction |
| [Void Seeker](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5b64b63c6be58ff3c33c7fb3c2dcb168d64e287e-744x1039.png?accountingTag=RB) · `ogn-024-298` | damage | DAMAGE | Shared impact |
| [Blind Fury](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/d74ba4998df9348408f1400090a0b0737c675fbd-744x1039.png?accountingTag=RB) · `ogn-025-298` | search | REVEAL → TRANSFER | Shared selection and actual transfer cues |
| [Falling Star](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/9cf2d2e59e1bf839cdf5c2a77e95f5d1e871788f-744x1039.png?accountingTag=RB) · `ogn-029-298` | damage | DAMAGE | Shared impact |
| [Shakedown](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ab71d92c94bf609e2fa6efc8fec06fe1e8b10108-744x1039.png?accountingTag=RB) · `ogn-033-298` | choice | REVEAL → selected outcome recipe | Shared selection and selected action cue |
| [Charm](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/62ae564505db8fcba70605eac2083ac2d4397b5a-744x1039.png?accountingTag=RB) · `ogn-043-298` | move | TRANSFER | Shared movement |
| [Defy](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4989bfcc4bd7be77051f0c2c349a981ba9c273e0-744x1039.png?accountingTag=RB) · `ogn-045-298` | counter | COUNTER | Shared cutoff |
| [En Garde](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/03c0ec7eaa5957a62869dad2a0ce40913fc874a9-744x1039.png?accountingTag=RB) · `ogn-046-298` | empower | STAT / STATUS | Shared increase or status tick |
| [Find Your Center](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/cd9d798b496fdce133c5b0106d636a230b6e7ebe-744x1039.png?accountingTag=RB) · `ogn-047-298` | resource | TRANSFER | Shared resource gain |
| [Meditation](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7103336ab0d7f7bebdaa4155e4258d8d9beb06de-744x1039.png?accountingTag=RB) · `ogn-048-298` | draw | TRANSFER | Shared draw |
| [Rune Prison](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/21867baeaced3c22cda5f40f6b6c9a8dad4b7042-744x1039.png?accountingTag=RB) · `ogn-050-298` | stun | STATUS | Shared status tick |
| [Stand United](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4d10570e70a998de520d4baba254c3b726caa4f0-744x1039.png?accountingTag=RB) · `ogn-053-298` | empower | STAT / STATUS | Shared increase or status tick |
| [Block](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/36f7352e715fe073631ed85be41408c9a38ab865-744x1039.png?accountingTag=RB) · `ogn-057-298` | shield | STATUS | Shared status; prevention only when applied |
| [Discipline](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/8b9613970b505e3ad6abe2d51d091778314a7d48-744x1039.png?accountingTag=RB) · `ogn-058-298` | empower | STAT / STATUS | Shared increase or status tick |
| [Reinforce](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5bb4ce960c7636dac103c560a2e2f4e32f9d5390-744x1039.png?accountingTag=RB) · `ogn-062-298` | search | REVEAL → TRANSFER | Shared selection and actual transfer cues |
| [Wind Wall](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/72c4dbe48d06916c847dab40340e5f05228fadfe-744x1039.png?accountingTag=RB) · `ogn-064-298` | counter | COUNTER | Shared cutoff |
| [Last Stand](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/9062d372d299c5c6a0c679f0ff07ba71590ca5f1-744x1039.png?accountingTag=RB) · `ogn-069-298` | empower | STAT / STATUS | Shared increase or status tick |
| [Party Favors](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/fddcef3c55663c5d6856f6d039d19cacfd64abb5-744x1039.png?accountingTag=RB) · `ogn-071-298` | choice | REVEAL → selected outcome recipe | Shared selection and selected action cue |
| [Mystic Reversal](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/298fe91f9d76086b7d77880e11016ed46389b61b-744x1039.png?accountingTag=RB) · `ogn-080-298` | control | RELATION | Shared relation change |
| [Consult the Past](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/198d950d3933972273ec714e9264cbd563ea6920-744x1039.png?accountingTag=RB) · `ogn-083-298` | draw | TRANSFER | Shared draw |
| [Falling Comet](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/eaaf300a07d5b2927fe9a601d70f2a01b512cc7e-744x1039.png?accountingTag=RB) · `ogn-085-298` | damage | DAMAGE | Shared impact |
| [Smoke Screen](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/06c34457afd09b828ee0b2862ed51eb31004d888-744x1039.png?accountingTag=RB) · `ogn-093-298` | weaken | STAT | Shared decrease |
| [Sprite Call](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ab3db48dcbb12b01151d3a08c2412020380b7ca5-744x1039.png?accountingTag=RB) · `ogn-094-298` | summon | TRANSFER | Shared arrival |
| [Stupefy](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/837a5976192bbf8bdb4086429802167548ecc119-744x1039.png?accountingTag=RB) · `ogn-095-298` | weaken | STAT | Shared decrease |
| [Portal Rescue](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/bafb4c68fa9a3eb71fecd0cdffb9e20b9f68d532-744x1039.png?accountingTag=RB) · `ogn-102-298` | move | TRANSFER | Shared movement |
| [Retreat](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/71ecf6c06d3110a81ac0f01c726c06921f479a13-744x1039.png?accountingTag=RB) · `ogn-104-298` | move | TRANSFER | Shared movement |
| [Singularity](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/792edce1a64d4a92740aa3fa240e21e161513944-744x1039.png?accountingTag=RB) · `ogn-105-298` | damage | DAMAGE | Shared impact |
| [Convergent Mutation](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/61d414fc67ff52b9082e282e628dd0916afd8454-744x1039.png?accountingTag=RB) · `ogn-108-298` | empower | STAT / STATUS | Shared increase or status tick |
| [Progress Day](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b15f479a8f29e31b6e4c06cf2d7c8cb8630073ef-744x1039.png?accountingTag=RB) · `ogn-114-298` | draw | TRANSFER | Shared draw |
| [Promising Future](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/1ea5e7e50aaecee0b2ee2657d3c829dff0718fba-744x1039.png?accountingTag=RB) · `ogn-115-298` | search | REVEAL → TRANSFER | Shared selection and actual transfer cues |
| [Time Warp](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b97bbcf3cf6cb6e5f4baaa1bfbb85dc860eb950b-744x1039.png?accountingTag=RB) · `ogn-122-298` | time | STATUS → later outcome recipe | Shared status; actual turn cue on turn change |
| [Unchecked Power](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/c44cd1f6f41144c770ac79f10e5ae75f0c6d6435-744x1039.png?accountingTag=RB) · `ogn-123-298` | damage | DAMAGE | Shared impact |
| [Cannon Barrage](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/07ef531829e5c6084a8d31044ebd783a9266f59e-744x1039.png?accountingTag=RB) · `ogn-127-298` | damage | DAMAGE | Shared impact |
| [Challenge](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f5c1aeaee373c481b7ea2a638cd6f9e815ac105d-744x1039.png?accountingTag=RB) · `ogn-128-298` | duel | DAMAGE | Shared grouped impacts |
| [Confront](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/691a38a7c344fdb5ee86e34d41321d99754286a7-744x1039.png?accountingTag=RB) · `ogn-129-298` | status | STATUS | Shared status tick |
| [Flurry of Blades](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/c72f872e7e71b55b2074c5be4f2d7a44fa6fafca-744x1039.png?accountingTag=RB) · `ogn-133-298` | damage | DAMAGE | Shared impact |
| [Mobilize](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/cb22153e84ce250192b8e6e75e7f4dc0b66a728c-744x1039.png?accountingTag=RB) · `ogn-134-298` | resource | TRANSFER | Shared resource gain |
| [Catalyst of Aeons](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4753707323ab6f9ac572c097f29f2f76ac62f54f-744x1039.png?accountingTag=RB) · `ogn-138-298` | resource | TRANSFER | Shared resource gain |
| [Spoils of War](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b8d59d015d6b8e15822b360447fcb364e14d550f-744x1039.png?accountingTag=RB) · `ogn-144-298` | draw | TRANSFER | Shared draw |
| [Unyielding Spirit](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/9afea96ec04ce0c2ee76c4affbf4e6df470e7647-744x1039.png?accountingTag=RB) · `ogn-145-298` | shield | STATUS | Shared status; prevention only when applied |
| [Wallop](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7bbd2eb8ce224e1872a1c920d7c64d796b2355cd-744x1039.png?accountingTag=RB) · `ogn-146-298` | ready | ORIENT | Shared ready click |
| [Overt Operation](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/69dba13c930ba3962851346d2bc6cbeb4ca48455-744x1039.png?accountingTag=RB) · `ogn-153-298` | ready | ORIENT | Shared ready click |
| [Primal Strength](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/dfd910a9836cd36340d0ffdb5fe8cb92a1069963-744x1039.png?accountingTag=RB) · `ogn-154-298` | empower | STAT / STATUS | Shared increase or status tick |
| [Sabotage](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/70f186b85fd224ee23dcf64957f0fab835d28040-744x1039.png?accountingTag=RB) · `ogn-156-298` | search | REVEAL → TRANSFER | Shared selection and actual transfer cues |
| [Fight or Flight](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/2e7c7ad72889878e2dd5932d203814b185e74a87-744x1039.png?accountingTag=RB) · `ogn-168-298` | move | TRANSFER | Shared movement |
| [Gust](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/dfd3b161ab76ba0c5d503384f1289b3395434b10-744x1039.png?accountingTag=RB) · `ogn-169-298` | move | TRANSFER | Shared movement |
| [Morbid Return](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/33b5ca4e580b94f2056bd884a4a35e8c630920a2-744x1039.png?accountingTag=RB) · `ogn-170-298` | return | TRANSFER | Shared movement |
| [Rebuke](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/c8e1ad72e9d562f9267c1512f29e9c04dc5cc15f-744x1039.png?accountingTag=RB) · `ogn-172-298` | move | TRANSFER | Shared movement |
| [Ride the Wind](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/864d9f8992db7f9a9e795d9438d941ca564ddde7-744x1039.png?accountingTag=RB) · `ogn-173-298` | move | TRANSFER | Shared movement |
| [Acceptable Losses](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b2b470bab1ae511ab9de0b1ce576e2050532a081-744x1039.png?accountingTag=RB) · `ogn-179-298` | remove | REMOVE | Shared destruction |
| [Fading Memories](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a2b366942f1a7ec1f4bd3c1b17e10356214705d7-744x1039.png?accountingTag=RB) · `ogn-180-298` | status | STATUS | Shared status tick |
| [Stacked Deck](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/fdcb22cb620a4c1c37920d6b744edb615647cbd4-744x1039.png?accountingTag=RB) · `ogn-183-298` | search | REVEAL → TRANSFER | Shared selection and actual transfer cues |
| [Whirlwind](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/24f5e0a8811b5a0e0930c0f6476600e2a37a5f93-744x1039.png?accountingTag=RB) · `ogn-187-298` | move | TRANSFER | Shared movement |
| [The Harrowing](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/6914034f56dd50ab37df26e3541c997479bb5a6d-744x1039.png?accountingTag=RB) · `ogn-198-298` | return | TRANSFER | Shared movement |
| [Invert Timelines](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b916326fdcf61af4630d953c7540a4aa97e6db01-744x1039.png?accountingTag=RB) · `ogn-201-298` | draw | TRANSFER | Shared draw |
| [Possession](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f26462174fd01407f25f7d49a70862d2b9af35cc-744x1039.png?accountingTag=RB) · `ogn-203-298` | control | RELATION | Shared relation change |
| [Back to Back](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7f5585dcd3e9c7866e3b99cb169a0404ea4c010f-744x1039.png?accountingTag=RB) · `ogn-206-298` | empower | STAT / STATUS | Shared increase or status tick |
| [Call to Glory](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ced53bc3fb15f263471067fc3868295b09e62a07-744x1039.png?accountingTag=RB) · `ogn-207-298` | empower | STAT / STATUS | Shared increase or status tick |
| [Cull the Weak](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/49338a4b31727c6ef50e7dbc54e7004dcd2b6f4c-744x1039.png?accountingTag=RB) · `ogn-209-298` | remove | REMOVE | Shared destruction |
| [Hidden Blade](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0437ab8a0b67f43ef5483a103bbae9e57fd05822-744x1039.png?accountingTag=RB) · `ogn-213-298` | remove | REMOVE | Shared destruction |
| [Facebreaker](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b7cddc717b886bb955b900ffaae4db9154a19280-744x1039.png?accountingTag=RB) · `ogn-220-298` | stun | STATUS | Shared status tick |
| [Imperial Decree](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/fc6ab617f1ce20c82ed76dc6446d42d416c08b34-744x1039.png?accountingTag=RB) · `ogn-221-298` | status | STATUS | Shared status tick |
| [Salvage](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/9bdbac358e7c9415c1354b6d1f6888dcf9c5519b-744x1039.png?accountingTag=RB) · `ogn-224-298` | draw | TRANSFER | Shared draw |
| [Vengeance](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a21e2ffee47ecdd1575bf48edb8c2a84722cc6b9-744x1039.png?accountingTag=RB) · `ogn-229-298` | remove | REMOVE | Shared destruction |
| [Grand Strategem](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/bda7514aefa94ac3f368690cdd2d0f955d44c089-744x1039.png?accountingTag=RB) · `ogn-233-298` | empower | STAT / STATUS | Shared increase or status tick |
| [King's Edict](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ec1b8b98e1ca7a34939322883309c71605bb8bc5-744x1039.png?accountingTag=RB) · `ogn-237-298` | remove | REMOVE | Shared destruction |
| [Divine Judgment](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/995778eea2e24fdc62ade38c2baa25b9f1e6ab79-744x1039.png?accountingTag=RB) · `ogn-244-298` | recycle | TRANSFER | Shared movement |
| [Icathian Rain](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/8df37f633d3da734f3f2d85808a7cb9eadec1b04-744x1039.png?accountingTag=RB) · `ogn-248-298` · Signature | damage | DAMAGE | Shared impact |
| [Stormbringer](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/d86c4137cc7f77f103cd7d6228125df8cb9a54e1-744x1039.png?accountingTag=RB) · `ogn-250-298` · Signature | damage | DAMAGE | Shared impact |
| [Super Mega Death Rocket!](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/95d6fd4d7944e759cfe7ee5e208fa329b719333b-744x1039.png?accountingTag=RB) · `ogn-252-298` · Signature | damage | DAMAGE | Shared impact |
| [Noxian Guillotine](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/57f646b0393b58b657cfabf66357d9fc4a34e046-744x1039.png?accountingTag=RB) · `ogn-254-298` · Signature | remove | REMOVE | Shared destruction |
| [Fox-Fire](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7ad9d6a46a1c54080d54950a0044da3a82e32b45-744x1039.png?accountingTag=RB) · `ogn-256-298` · Signature | remove | REMOVE | Shared destruction |
| [Dragon's Rage](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7f4cbd4fb340cc13b3fbe0ec0db706464d9b29f4-744x1039.png?accountingTag=RB) · `ogn-258-298` · Signature | duel | DAMAGE | Shared grouped impacts |
| [Last Breath](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e7e6dc840210124825f787095541a66ae5cea178-744x1039.png?accountingTag=RB) · `ogn-260-298` · Signature | damage | DAMAGE | Shared impact |
| [Zenith Blade](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a572f0bc3ed1bd47c5759d36f5b951b15338e57e-744x1039.png?accountingTag=RB) · `ogn-262-298` · Signature | stun | STATUS | Shared status tick |
| [Guerilla Warfare](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/3a1f70e49f1fdbac907a3395f517e96717e8afea-744x1039.png?accountingTag=RB) · `ogn-264-298` · Signature | return | TRANSFER | Shared movement |
| [Siphon Power](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b449170ba312711c82708d1fea2b044822ce5eaa-744x1039.png?accountingTag=RB) · `ogn-266-298` · Signature | empower | STAT / STATUS | Shared increase or status tick |
| [Bullet Time](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/96ed7f6b121a7f46003534393350838efe2776f0-744x1039.png?accountingTag=RB) · `ogn-268-298` · Signature | damage | DAMAGE | Shared impact |
| [Showstopper](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/c9b6f7a7cca1589fb53276f74ac8bc547b31e5ec-744x1039.png?accountingTag=RB) · `ogn-270-298` · Signature | move | TRANSFER | Shared movement |

### OGS Proving Grounds

| Card and official image | Main family | Base recipe | Shared SFX |
| --- | --- | --- | --- |
| [Firestorm](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a7a34129e64f0296bf2da166c2b06ed156d568db-744x1039.png?accountingTag=RB) · `ogs-002-024` | damage | DAMAGE | Shared impact |
| [Incinerate](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/46e4eaada1412f9b6c24751bdb3932c6a51e905f-744x1039.png?accountingTag=RB) · `ogs-003-024` | damage | DAMAGE | Shared impact |
| [Gentlemen's Duel](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4568ab827fdcd42d6bb86b1c2de6182e286c9ee9-744x1039.png?accountingTag=RB) · `ogs-008-024` | duel | DAMAGE | Shared grouped impacts |
| [Flash](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4d9cc1c13b75933e509e642213f13359350cd3f9-744x1039.png?accountingTag=RB) · `ogs-011-024` | move | TRANSFER | Shared movement |
| [Blast of Power](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/026f851a703601fce4142c0791e913377c170b47-744x1039.png?accountingTag=RB) · `ogs-012-024` | remove | REMOVE | Shared destruction |
| [Recruit the Vanguard](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/81d1c47459606f7b627778cce9b5f0e44d80f7fa-744x1039.png?accountingTag=RB) · `ogs-015-024` | summon | TRANSFER | Shared arrival |
| [Highlander](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/18c0818cbbfdf26a1237b4f7703b1f035f47b014-744x1039.png?accountingTag=RB) · `ogs-020-024` · Signature | shield | STATUS | Shared status; prevention only when applied |
| [Final Spark](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4558a2dc1bb1f1b8a73ec0d82244654e84b12687-744x1039.png?accountingTag=RB) · `ogs-022-024` · Signature | damage | DAMAGE | Shared impact |
| [Decisive Strike](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/986782271be078c184a8d1c196e375106459c6c5-744x1039.png?accountingTag=RB) · `ogs-024-024` · Signature | empower | STAT / STATUS | Shared increase or status tick |

### RAD Radiance

| Card and official image | Main family | Base recipe | Shared SFX |
| --- | --- | --- | --- |
| [Brawl](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/38fd13c7522bb47dcc5ce1596aeb6a638087ee09-744x1039.png?accountingTag=RB) · `rad-004-167` | empower | STAT / STATUS | Shared increase or status tick |
| [Scorched Earth](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e646f9850571e20eca22e07af5d4dd68813fdd19-744x1039.png?accountingTag=RB) · `rad-006-167` | damage | DAMAGE | Shared impact |
| [Rally for War](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/09c0fc35d8f4b72f58a95d1745b99c4133d02513-744x1039.png?accountingTag=RB) · `rad-007-167` | summon | TRANSFER | Shared token arrival for each confirmed Recruit |
| [Forbidden Technique](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/293518dcf6c2f9e3f59a2e259826fd813436b3a5-744x1039.png?accountingTag=RB) · `rad-010-167` | ready | ORIENT | Shared ready click |
| [Lost to the Sands](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/92071a0f4d495f5f7acdf78d060133b98d1cebae-744x1039.png?accountingTag=RB) · `rad-013-167` | choice | REVEAL → selected outcome recipe | Shared selection and selected action cue |
| [Consult the Heavens](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/120b20ee26d221cea31f510090cef037e74c023f-744x1039.png?accountingTag=RB) · `rad-025-167` | status / predict | STATUS → REVEAL → TRANSFER | Shared status tick; private selection; movement only if recycled |
| [Ki Burst](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/33af916b50007c01b33e78aef3dc99b757edc3f2-744x1039.png?accountingTag=RB) · `rad-028-167` | stun | STATUS | Shared status tick |
| [Life from Stone](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/6a849c0425f0fecb8d00e1b9494e975c4dbbba75-744x1039.png?accountingTag=RB) · `rad-029-167` | resource | TRANSFER | Shared resource gain |
| [Battle Preparations](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/9422caf2fcd4cfb346cf0dce48245ef13a77180f-744x1039.png?accountingTag=RB) · `rad-032-167` | empower | STAT / STATUS | Shared increase or status tick |
| [Command: Attack](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b025756992e22af480902e13b01e25acbc747221-744x1039.png?accountingTag=RB) · `rad-033-167` | choice | REVEAL → TRANSFER | Shared selection; selected gear movement or revealed draw and recycling |
| [Hunker Down](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/111c518590b17919e5b851ef6c713c7eb7504ae2-744x1039.png?accountingTag=RB) · `rad-034-167` | ready | ORIENT | Shared ready click |
| [Hush](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b9c1b9441e42639805b715466938ccd26b89892d-744x1039.png?accountingTag=RB) · `rad-041-167` | counter | COUNTER | Shared cutoff |
| [Fanfare](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/75a3d8fbfd8caeabfd5be38513a6624c61f5230f-744x1039.png?accountingTag=RB) · `rad-047-167` | status | STATUS | Shared status tick |
| [High Note](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/afba3669ea1063dafb0e4c2c766694e00540eb13-744x1039.png?accountingTag=RB) · `rad-048-167` | weaken | STAT | Shared decrease |
| [Parallel Convergence](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/55e382346c6fa890936a1cf14abaf57b8ee0b8f2-744x1039.png?accountingTag=RB) · `rad-051-167` | damage | DAMAGE | Shared impact |
| [Improvised Projectile](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ecbb970f955b8e12369921f30ad08cab04e59a3f-744x1039.png?accountingTag=RB) · `rad-056-167` | damage | DAMAGE | Shared impact; selected gear stays put unless an actual event moves it |
| [Supernova](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/bea8e402f99b0afb5af1b19c0ee8ea34052e736f-744x1039.png?accountingTag=RB) · `rad-059-167` | damage / draw | DAMAGE → TRANSFER | Shared impact, then two actual draw contacts |
| [Hold 'Em](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0d9af22d38d32b0ec2a6584d25abe201730f9e11-744x1039.png?accountingTag=RB) · `rad-070-167` | empower | STAT / STATUS | Shared increase or status tick |
| [Avalanche](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7b2103352935061e19cf90036a6aa4cd35ad5922-744x1039.png?accountingTag=RB) · `rad-079-167` | damage | DAMAGE | Shared impact |
| [Primordial Roar](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/945633b0c2ed7f303245c917ffbcdb80dcfb524e-744x1039.png?accountingTag=RB) · `rad-082-167` | damage | DAMAGE | Shared impact |
| [Cataclysm](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/dc551ece6cf007c76a3a16feba5f26fb7dd4ed65-744x1039.png?accountingTag=RB) · `rad-084-167` | status | STATUS | Shared status tick |
| [Satchel Charge](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b07c26438f600b87c92e4ed778a1c8b073b47f5c-744x1039.png?accountingTag=RB) · `rad-096-167` | move | TRANSFER | Shared movement |
| [Siren's Song](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/742967b3e85f51b242fc04b8db4c4e3cd7b88672-744x1039.png?accountingTag=RB) · `rad-098-167` | move | TRANSFER | Shared movement |
| [The Waters' Wage](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0552932562db1dd48f14c74779999a645d62cc0d-744x1039.png?accountingTag=RB) · `rad-100-167` | summon | TRANSFER | Shared arrival |
| [An Offer You Can't Refuse](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f724f95257abeacee82c774eff64973b56035357-744x1039.png?accountingTag=RB) · `rad-101-167` | remove / summon | REMOVE → TRANSFER | Shared destruction, then exhausted Gold arrival for its recipient |
| [Demon Shade](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e9dd313886624aafc7e0c7f9e1689225c042b484-744x1039.png?accountingTag=RB) · `rad-102-167` | choice | REVEAL → selected outcome recipe | Shared selection and selected action cue |
| [For Demacia!](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5d119653fcba423c150815de3a412922c4e481e8-744x1039.png?accountingTag=RB) · `rad-117-167` | shield | STATUS | Shared status; prevention only when applied |
| [One-Two Punch](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/1f246286c658d44dc4e7d51c158b2f822da39825-744x1039.png?accountingTag=RB) · `rad-121-167` | stun | STATUS | Shared status tick |
| [Burn Away](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/751629a34ee6ba6476ce2f0a821b9f84b5562acd-744x1039.png?accountingTag=RB) · `rad-124-167` | banish / burn | TRANSFER | Shared banish movement, then confirmed deck-to-trash transfers |
| [Rousing Display](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/18aa7cab082fd0e293260bcf480a1a76d12b64d9-744x1039.png?accountingTag=RB) · `rad-127-167` | summon | TRANSFER | Shared arrival |
| [Raucous Anthem](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0c307d5f4785efc4f0a4c8e486b53735f8cf04aa-744x1039.png?accountingTag=RB) · `rad-134-167` | ready | ORIENT | Shared ready click |
| [Remember the Fallen](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0bfd45446d5ffb816438ae2668ad4e5b7f188ad3-744x1039.png?accountingTag=RB) · `rad-135-167` | return | TRANSFER | Shared movement |
| [Chronobreak](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/af2123a99f3e3e7e6c9b101c5fc2c9b0ff56e096-744x1040.png?accountingTag=RB) · `rad-140-167` · Signature | move | TRANSFER | Shared movement |
| [Hexplosive Minefield](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/65b599befcc6ed873de0e7965bf497a805505327-744x1040.png?accountingTag=RB) · `rad-142-167` · Signature | time | STATUS → later outcome recipe | Shared status; actual turn cue on turn change |
| [Realm of Death](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/fd3b4c6939b6a80b33956da7e3a9102eba9c32a8-744x1040.png?accountingTag=RB) · `rad-144-167` · Signature | duel | DAMAGE | Shared grouped impacts |
| [Ntofo Strikes](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ab5aa7d29bd49efe2c9da3b62a8065295c189991-744x1040.png?accountingTag=RB) · `rad-148-167` · Signature | damage | DAMAGE | Shared impact |
| [Encore](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0200aeca5d0a1cca4b8ab5b3f3910207118ee4e4-744x1040.png?accountingTag=RB) · `rad-152-167` · Signature | choice | REVEAL → selected outcome recipe | Shared selection and selected action cue |
| [Last Caress](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/c34881b6fe2e63f6345845fe95cfe72eb9d4878c-744x1040.png?accountingTag=RB) · `rad-154-167` · Signature | status | STATUS | Shared status tick |

### SFD Spiritforged

| Card and official image | Main family | Base recipe | Shared SFX |
| --- | --- | --- | --- |
| [Against the Odds](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4c4ab0c838854ccd5d5399a045835876450287e8-744x1039.png?accountingTag=RB) · `sfd-001-221` | empower | STAT / STATUS | Shared increase or status tick |
| [Blood Rush](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/931b77b9ab56c3abc85686be4d2452c450f9b3e0-744x1039.png?accountingTag=RB) · `sfd-003-221` | empower | STAT / STATUS | Shared increase or status tick |
| [Bushwhack](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f728959ad6d4ee6c507310000c3c9e02c0772a16-744x1039.png?accountingTag=RB) · `sfd-004-221` | status | STATUS | Shared status tick |
| [Detonate](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e837fbd6aeeb1293386dcfa284aae5a4baca10ef-744x1039.png?accountingTag=RB) · `sfd-005-221` | remove | REMOVE | Shared destruction |
| [Angle Shot](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/757d507b684e55e333bac0ecdf2ec9ff3ad6045c-744x1039.png?accountingTag=RB) · `sfd-011-221` | equipment | RELATION | Shared relation change |
| [Sudden Storm](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ba3e8c3e95137a289dbdec88e96e5c5a9a45f2c7-744x1039.png?accountingTag=RB) · `sfd-017-221` | damage | DAMAGE | Shared impact |
| [Piercing Light](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7fb3283b11fb8e5b5b08f9ead9b98c695b75bff0-744x1039.png?accountingTag=RB) · `sfd-023-221` | damage | DAMAGE | Shared impact |
| [Desert's Call](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b38ab6c02238b5a8e456cdad9b5108bb30e718bc-744x1039.png?accountingTag=RB) · `sfd-031-221` | summon | TRANSFER | Shared arrival |
| [Feral Strength](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f07842b38914f6bc73235fe07788a3fce89b4785-744x1039.png?accountingTag=RB) · `sfd-034-221` | empower | STAT / STATUS | Shared increase or status tick |
| [Thwonk!](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/c414fdba5e47db294b8364a07f1258bc3e204c51-744x1039.png?accountingTag=RB) · `sfd-040-221` | stun | STATUS | Shared status tick |
| [Emperor's Divide](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/80f367f06549d597c7b5a77be73eb647eab34f59-744x1039.png?accountingTag=RB) · `sfd-043-221` | move | TRANSFER | Shared movement |
| [Not So Fast](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e576fefdce72ad862a7e374bf8c0fd509f359da9-744x1039.png?accountingTag=RB) · `sfd-045-221` | counter | COUNTER | Shared cutoff |
| [Frigid Touch](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/1caaf42d4cc12ab9acc57dc8c572448f8d8dd34d-744x1039.png?accountingTag=RB) · `sfd-066-221` | weaken | STAT | Shared decrease |
| [Wages of Pain](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/aef5c891bd6f7cbc3a97b1e01688868316599929-744x1039.png?accountingTag=RB) · `sfd-070-221` | damage | DAMAGE | Shared impact |
| [Production Surge](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/78783854dd9372138e599affbe96a269d8908c29-744x1039.png?accountingTag=RB) · `sfd-076-221` | summon | TRANSFER | Shared arrival |
| [Rocket Barrage](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0378f9adf9df08fed264fdd217ce0e94c3f611cb-744x1039.png?accountingTag=RB) · `sfd-077-221` | choice | REVEAL → selected outcome recipe | Shared selection and selected action cue |
| [Bellows Breath](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f0ae1c4bb788f6fadc251c9d9b36f3f92eef4c56-744x1039.png?accountingTag=RB) · `sfd-080-221` | damage | DAMAGE | Shared impact |
| [Premonition](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/20ad2f42bcf9a0402e2a0d5a21d55eacee9ecf35-744x1039.png?accountingTag=RB) · `sfd-087-221` | draw | TRANSFER | Shared draw |
| [Punch First](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/d124efad90ff61d4ac29ee69fe71e48a7cd6ece2-744x1039.png?accountingTag=RB) · `sfd-097-221` | empower | STAT / STATUS | Shared increase or status tick |
| [Show of Strength](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/d04ac6687931018fd68368c65cc024155867cab4-744x1039.png?accountingTag=RB) · `sfd-106-221` | draw | TRANSFER | Shared draw |
| [Strike Down](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/3570810e867d132fd5a60cc3462f53f42b245ad9-744x1039.png?accountingTag=RB) · `sfd-107-221` | damage | DAMAGE | Shared impact |
| [Here to Help](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/6daa8caf27f76f2b0bce189fb9df196129582afa-744x1039.png?accountingTag=RB) · `sfd-111-221` | summon | TRANSFER | Shared arrival |
| [Marching Orders](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b553f8e16e0ff1aaa57f74121e68954fbe45a07b-744x1039.png?accountingTag=RB) · `sfd-114-221` | duel | DAMAGE | Shared grouped impacts |
| [Called Shot](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/8fb07f0b3c0c697e324fb016f4cf7e4288aa4594-744x1039.png?accountingTag=RB) · `sfd-122-221` | search | REVEAL → TRANSFER | Shared selection and actual transfer cues |
| [Temptation](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4d5075a540ff5e4a2daec598cb6400fbb6570673-744x1039.png?accountingTag=RB) · `sfd-129-221` | move | TRANSFER | Shared movement |
| [Factory Recall](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/86bd2be6d0750e3444355bce229f83930825e968-744x1039.png?accountingTag=RB) · `sfd-135-221` | return | TRANSFER | Shared movement |
| [Hard Bargain](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/2b09887a6e0d2f109aefea62ca6744488794c233-744x1039.png?accountingTag=RB) · `sfd-136-221` | counter | COUNTER | Shared cutoff |
| [Switcheroo](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a4338f495feff5eee46d5349b5fded5e35e76176-744x1039.png?accountingTag=RB) · `sfd-145-221` | empower | STAT / STATUS | Shared increase or status tick |
| [Downwell](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/950eff0d07ef1e25be46fdb340fe8510c551c159-744x1039.png?accountingTag=RB) · `sfd-147-221` | move | TRANSFER | Shared movement |
| [Bonds of Strength](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/344034c00d9fad558e98a64efab0310ad4bac37c-744x1039.png?accountingTag=RB) · `sfd-151-221` | empower | STAT / STATUS | Shared increase or status tick |
| [Guards!](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/1dc4fef81d018c6cf14f0344b51ebcdec968aab9-744x1039.png?accountingTag=RB) · `sfd-154-221` | summon | TRANSFER | Shared arrival |
| [Blood Money](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0062fe2a96fc94bd8d85c01607a48e8619ed4e20-744x1039.png?accountingTag=RB) · `sfd-162-221` | remove | REMOVE | Shared destruction |
| [Deathgrip](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/695304200c6fd3b287bd319ac564d31936b23d66-744x1039.png?accountingTag=RB) · `sfd-163-221` | empower | STAT / STATUS | Shared increase or status tick |
| [Drag Under](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/2400881960412ada4c1d1066105f206b02f8998a-744x1039.png?accountingTag=RB) · `sfd-164-221` | remove | REMOVE | Shared destruction |
| [Rally the Troops](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/952476dd51338ff97774946ded134a2072b2e6c9-744x1039.png?accountingTag=RB) · `sfd-166-221` | status | STATUS | Shared status tick |
| [Danger Zone](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/c4652150ba885dd346b8f3622fd0e4ada7cf767f-744x1039.png?accountingTag=RB) · `sfd-182-221` · Signature | empower | STAT / STATUS | Shared increase or status tick |
| [Relentless Pursuit](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/48754730486abefdb56221d0760b9c963aae7c09-744x1039.png?accountingTag=RB) · `sfd-184-221` · Signature | move | TRANSFER | Shared movement |
| [Void Rush](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ce606f096ae76485cd8dd3cc337629b510f0d1e7-744x1039.png?accountingTag=RB) · `sfd-188-221` · Signature | search | REVEAL → TRANSFER | Shared selection and actual transfer cues |
| [Counter Strike](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7c643b3da9a78518b1b92e3eeb0078b88d82bf79-744x1039.png?accountingTag=RB) · `sfd-194-221` · Signature | shield | STATUS | Shared status; prevention only when applied |
| [Defiant Dance](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/6f5bc5c9e321830337998a2b85e4fec3cd8251c9-744x1039.png?accountingTag=RB) · `sfd-196-221` · Signature | empower | STAT / STATUS | Shared increase or status tick |
| [Arise!](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/346f4698fea2878dde88470c1793047140c981e3-744x1039.png?accountingTag=RB) · `sfd-198-221` · Signature | summon | TRANSFER | Shared arrival |
| [Arcane Shift](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a5d1d26dee01db24f32a1432639478753d22aa92-744x1039.png?accountingTag=RB) · `sfd-200-221` · Signature | damage | DAMAGE | Shared impact |
| [Hostile Takeover](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/56651a87166df7108ce9f945bd71390d4926770a-744x1039.png?accountingTag=RB) · `sfd-202-221` · Signature | control | RELATION | Shared relation change |
| [On the Hunt](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/3205df9cf3d12551c445a740889392264ec95b09-744x1039.png?accountingTag=RB) · `sfd-204-221` · Signature | ready | ORIENT | Shared ready click |
| [Riposte](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/07af52eada661904b467ca118c2715435f0a3b00-744x1039.png?accountingTag=RB) · `sfd-206-221` · Signature | counter | COUNTER | Shared cutoff |

### UNL Unleashed

| Card and official image | Main family | Base recipe | Shared SFX |
| --- | --- | --- | --- |
| [Smite](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f46252e8c65a2eb3f476ea51f214af7651d0622d-744x1039.png?accountingTag=RB) · `unl-007-219` | damage | DAMAGE | Shared impact |
| [Upstage Comedy](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4a636fcd682b32b41a4886c7383e781414139adb-744x1039.png?accountingTag=RB) · `unl-009-219` | ready | ORIENT | Shared ready click |
| [Vault Breaker](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/8046c9f133be83268d7dc9788abea58f461914d8-744x1039.png?accountingTag=RB) · `unl-010-219` | empower | STAT / STATUS | Shared increase or status tick |
| [Lotus Trap](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/9490f8c80da1bf4467e14c39b66ae4262e5f7f7b-744x1039.png?accountingTag=RB) · `unl-013-219` | status | STATUS | Shared status tick |
| [Monster Harpoon](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ed51ed36ad0938048ee50894d75d299c29d17759-744x1039.png?accountingTag=RB) · `unl-014-219` | damage | DAMAGE | Shared impact |
| [Right of Conquest](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/2467e43f316e8700ad43b66e3b5d490f3f9d3cea-744x1039.png?accountingTag=RB) · `unl-015-219` | draw | TRANSFER | Shared draw |
| [Square Up](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5e14c09db2f064e5f6986f500a04335d73d459dd-744x1039.png?accountingTag=RB) · `unl-017-219` | empower | STAT / STATUS | Shared increase or status tick |
| [Dancing Grenade](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/8afc30b1bc7cc1841dfe11cfa29adbcc02257845-744x1039.png?accountingTag=RB) · `unl-020-219` | damage | DAMAGE | Shared impact |
| [Combat Experience](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/537b66b5f0259f80bf25b1aafb78558f4db6886a-744x1039.png?accountingTag=RB) · `unl-031-219` | empower | STAT / STATUS | Shared increase or status tick |
| [Double Trouble](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/64e977213f50471ad7b6e8664488fb9017693f71-744x1039.png?accountingTag=RB) · `unl-032-219` | search | REVEAL → TRANSFER | Shared selection and actual transfer cues |
| [Skyward Strike](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/998740e590fec024f204ad26ed7e2dad2a0c8d66-744x1039.png?accountingTag=RB) · `unl-038-219` | move | TRANSFER | Shared movement |
| [Back Off](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a0e7f7fa55ae618f94fe48920f92406ddd7e3512-744x1039.png?accountingTag=RB) · `unl-042-219` | stun | STATUS | Shared status tick |
| [Flurry of Feathers](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/77bd864b29f4975868e557e31a39b94d06a4ecb2-744x1039.png?accountingTag=RB) · `unl-044-219` | choice | REVEAL → selected outcome recipe | Shared selection and selected action cue |
| [Friendship](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4a1a08ec8c23a2663babd2fc683481888347407a-744x1039.png?accountingTag=RB) · `unl-046-219` | empower | STAT / STATUS | Shared increase or status tick |
| [Tricksy Tentacles](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7e1e77df44c076599fa780f7fd01a4550f67af45-744x1039.png?accountingTag=RB) · `unl-054-219` | move | TRANSFER | Shared movement |
| [Downstage Dramatics](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/d76418eabcddbea148f3331913223b79a39aabda-744x1039.png?accountingTag=RB) · `unl-061-219` | draw | TRANSFER | Shared draw |
| [Eclipse](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/9fcef3d1d7de3c219aabcab88d0550c9d8cd4311-744x1039.png?accountingTag=RB) · `unl-063-219` | weaken | STAT | Shared decrease |
| [Moonlight Affliction](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/8f75280599fdb4d3b6191cf8e8443aadf33ad11e-744x1039.png?accountingTag=RB) · `unl-066-219` | weaken | STAT | Shared decrease |
| [Sprite Burst](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4427ceffae1c3e7b012167461ce7c080bb2c1fe4-744x1039.png?accountingTag=RB) · `unl-069-219` | summon | TRANSFER | Shared arrival |
| [Turn to Dust](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4986c0c2fea96d9a88d736789d604374a64d03fb-744x1039.png?accountingTag=RB) · `unl-070-219` | status | STATUS | Shared status tick |
| [Crescent Strike](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/34ab7eff1eb8833ab8b9978eac18c4fb18b1ac81-744x1039.png?accountingTag=RB) · `unl-072-219` | damage | DAMAGE | Shared impact |
| [Deadly Flourish](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/81195df7122beaba38ebc8b8212ceb0e7593afe9-744x1039.png?accountingTag=RB) · `unl-073-219` | damage | DAMAGE | Shared impact |
| [Smoke and Mirrors](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/38886634ee8646707d9c26020f977f14c934a4c0-744x1039.png?accountingTag=RB) · `unl-083-219` | move | TRANSFER | Shared movement |
| [Concentrate](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5e032420b6dcbdd96dca122b4d7875868feb82ed-744x1039.png?accountingTag=RB) · `unl-091-219` | draw | TRANSFER | Shared draw |
| [Grim Resolve](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4705a4ef2589f2a82021f1b70dcdb7e289a88fdf-744x1039.png?accountingTag=RB) · `unl-095-219` | empower | STAT / STATUS | Shared increase or status tick |
| [Call to Battle](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/3c7e0f93c72654f786f5df37895c6e95fa9d4d60-744x1039.png?accountingTag=RB) · `unl-101-219` | move | TRANSFER | Shared movement |
| [Disposal Order](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/de7b7c683f16a297418bc9a326178c520f17ef2b-744x1039.png?accountingTag=RB) · `unl-103-219` | choice | REVEAL → selected outcome recipe | Shared selection and selected action cue |
| [Repulse](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ca56ad44ec24db67e10a4ee18f5c7f3756c83d94-744x1039.png?accountingTag=RB) · `unl-106-219` | counter | COUNTER | Shared cutoff |
| [Stare Down](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/58d0353a966bb0ca292855a0a55de5769e28d155-744x1039.png?accountingTag=RB) · `unl-107-219` | move | TRANSFER | Shared movement |
| [Clash of Giants](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/afe7cbde874003db673925275a13614d5f35266b-744x1039.png?accountingTag=RB) · `unl-110-219` | duel | DAMAGE | Shared grouped impacts |
| [Isolate](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/bde23f07e4869fa96b14fcab329e782894b1e1e3-744x1039.png?accountingTag=RB) · `unl-124-219` | move | TRANSFER | Shared movement |
| [Lunar Boon](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7dc31cec93a355ba52b8cf2ca0b232a0edd57586-744x1039.png?accountingTag=RB) · `unl-125-219` | draw | TRANSFER | Shared draw |
| [Star-Crossed](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0bfa45e6e86dfc256de0163f96273b761e9592fb-744x1039.png?accountingTag=RB) · `unl-128-219` | move | TRANSFER | Shared movement |
| [Abandon](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/89929cfa4417c99576477793529c6808af145919-744x1039.png?accountingTag=RB) · `unl-131-219` | counter | COUNTER | Shared cutoff |
| [Existential Dread](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0a197ec3bf96e10307859e2a152c1742288b2b09-744x1039.png?accountingTag=RB) · `unl-134-219` | choice | REVEAL → selected outcome recipe | Shared selection and selected action cue |
| [Bone Skewer](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e06e3e3033640bc8a5bc98acd4e3a0925c6e2c9a-744x1039.png?accountingTag=RB) · `unl-139-219` | summon | TRANSFER | Shared arrival |
| [Conscription](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/1c05bff48666586a2b3552b5638deaf20d9006f7-744x1039.png?accountingTag=RB) · `unl-140-219` | control | RELATION | Shared relation change |
| [Heedless Resurrection](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/92419d138824a7d46155b59f0e5903196d68d9f7-744x1039.png?accountingTag=RB) · `unl-142-219` | return | TRANSFER | Shared movement |
| [Heroic Charge](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/944b89db8a7f7961a28e66ec4fb7d30bb863f324-744x1039.png?accountingTag=RB) · `unl-155-219` | stun | STATUS | Shared status tick |
| [Soul Harvest](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/baee7644d00219dfa4160d59e6f6e78e55f5e619-744x1039.png?accountingTag=RB) · `unl-159-219` | remove | REMOVE | Shared destruction |
| [Shadow's Call](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5a9a81d353131fc275313e737d55ca6e2661dce6-744x1039.png?accountingTag=RB) · `unl-165-219` | status | STATUS | Shared status tick |
| [Undying Loyalty](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/703b85f8284ed13865012289d03602e2cd24f4b2-744x1039.png?accountingTag=RB) · `unl-168-219` | return | TRANSFER | Shared movement |
| [Sacrifice](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/139153ae4b4f786442018c09765c67e35515df24-744x1039.png?accountingTag=RB) · `unl-173-219` | resource | TRANSFER | Shared resource gain |
| [Tactical Retreat](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/cd5abf6c27f5faac247f6044306db3d710fb9d61-744x1039.png?accountingTag=RB) · `unl-175-219` | shield | STATUS | Shared status; prevention only when applied |
| [The Ruination](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f1fea5bfad864f8d58b1b55b04de951285f6ad4e-744x1039.png?accountingTag=RB) · `unl-180-219` | remove | REMOVE | Shared destruction |
| [Curtain Call](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/01496068d9a8d5567672d802bd008297bd1fe8cc-744x1039.png?accountingTag=RB) · `unl-182-219` · Signature | choice | REVEAL → selected outcome recipe | Shared selection and selected action cue |
| [Thrill of the Hunt](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/2753c2b3ea4fd55e5225a4451a29736b5c3434a8-744x1039.png?accountingTag=RB) · `unl-184-219` · Signature | move | TRANSFER | Shared movement |
| [Death from Below](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/17d93a11a252287e3b0f4bbe32722ecc9469ec66-744x1039.png?accountingTag=RB) · `unl-186-219` · Signature | remove | REMOVE | Shared destruction |
| [Lilting Lullaby](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/272b71b493575e38ff8888ec187cd33e54c0eacc-744x1039.png?accountingTag=RB) · `unl-190-219` · Signature | counter | COUNTER | Shared cutoff |
| [Alpha Strike](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/154940caa774fd8219625cf051ddcb230ffc7f02-744x1039.png?accountingTag=RB) · `unl-192-219` · Signature | damage | DAMAGE | Shared impact |
| [Moonfall](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/2eda8d4bbee47857b1916599b5c7d5fa7ca400dc-744x1039.png?accountingTag=RB) · `unl-198-219` · Signature | weaken | STAT | Shared decrease |
| [Mirror Image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a7ef8a09c0297cd796c4e2dee15922745ede7417-744x1039.png?accountingTag=RB) · `unl-200-219` · Signature | summon | TRANSFER | Shared arrival |
| [Void Assault](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0b79108a9492fb34866cc63815b57bfab8a5aeae-744x1039.png?accountingTag=RB) · `unl-202-219` · Signature | move | TRANSFER | Shared movement |
| [Keeper's Verdict](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/90dcafd8ca6cedd534416232ebd29c451f12107c-744x1039.png?accountingTag=RB) · `unl-204-219` · Signature | move | TRANSFER | Shared movement |

### VEN Vendetta

| Card and official image | Main family | Base recipe | Shared SFX |
| --- | --- | --- | --- |
| [Brittle Steel](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/2264ab788558ec69b1b6ed3e03ce69a3f63bdbb7-744x1039.png?accountingTag=RB) · `ven-003-166` | remove | REMOVE | Shared destruction |
| [Ruthless Strike](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/90293ef9407950d171f5fdd040da289a0f6da487-744x1039.png?accountingTag=RB) · `ven-008-166` | damage | DAMAGE | Shared impact |
| [Consuming Curse](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/4254a96c88275f09c2c41653d46702125bc24d9f-744x1039.png?accountingTag=RB) · `ven-010-166` | damage | DAMAGE | Shared impact |
| [Perfect Execution](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/cb13c46f8c3872678b87f68891d9f4a416ba8080-744x1039.png?accountingTag=RB) · `ven-012-166` | ready | ORIENT | Shared ready click |
| [Decree of Rage](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/320d9f52a4f22fa3405bb9da82c4d02451d7c133-744x1039.png?accountingTag=RB) · `ven-015-166` | damage | DAMAGE | Shared impact |
| [Twilight Shroud](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0bd93298503d6b1b2f6faf7e97ab494e6e26db76-744x1039.png?accountingTag=RB) · `ven-031-166` | shield | STATUS | Shared status; prevention only when applied |
| [Resonating Strike](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/1a625de128019d65d41dd0af4f8d189d5de530a5-744x1039.png?accountingTag=RB) · `ven-034-166` | move | TRANSFER | Shared movement |
| [Sanction](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/daef24792dddefd0971b34d01bd60bc3b11adcca-744x1039.png?accountingTag=RB) · `ven-035-166` | choice | REVEAL → selected outcome recipe | Shared selection and selected action cue |
| [Crumbling Sands](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0d7491bdb2e9d18f64a5b53a16623b26a7cac6a1-744x1039.png?accountingTag=RB) · `ven-039-166` | counter | COUNTER | Shared cutoff |
| [Decree of Focus](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/3f9a1b209cfd6097bac6fa9aec57531e300ef511-744x1039.png?accountingTag=RB) · `ven-040-166` | empower | STAT / STATUS | Shared increase or status tick |
| [Dredge Up](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/cf561c8a0f8debde66b66d3e74ce861d0ce388ae-744x1039.png?accountingTag=RB) · `ven-049-166` | draw | TRANSFER | Shared draw |
| [Iterative Design](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/8d85a05075f95b63832ed7aa15620041eacb49d3-744x1039.png?accountingTag=RB) · `ven-051-166` | summon | TRANSFER | Shared arrival |
| [Mesmerize](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/854ceafc3f20c7e2d38c83170cb73232116f3d58-744x1039.png?accountingTag=RB) · `ven-052-166` | choice | REVEAL → selected outcome recipe | Shared selection and selected action cue |
| [Clairvoyance](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f43cb85d4939cc6ea1ed67b1c6526eef912cf9a6-744x1039.png?accountingTag=RB) · `ven-056-166` | search | REVEAL → TRANSFER | Shared selection and actual transfer cues |
| [Shock Blast](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a8b976725e4722dcbf327cde9f92625cb516150e-744x1039.png?accountingTag=RB) · `ven-059-166` | damage | DAMAGE | Shared impact |
| [Decree of Insight](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/da019355562b207814be6aec55bccf415bd416df-744x1039.png?accountingTag=RB) · `ven-061-166` | weaken | STAT | Shared decrease |
| [Temporal Breach](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7c670dc3d997c52b90d67043989b53c67a72f4c4-744x1039.png?accountingTag=RB) · `ven-066-166` | move | TRANSFER | Shared movement |
| [Guttural Roar](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/891f0f85b039b16593865c74b90b0640a312e59b-744x1039.png?accountingTag=RB) · `ven-072-166` | empower | STAT / STATUS | Shared increase or status tick |
| [Onslaught](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/6a1ef90c64e07b3f561e34c8d43ff5f64db925d8-744x1039.png?accountingTag=RB) · `ven-081-166` | empower | STAT / STATUS | Shared increase or status tick |
| [Rampage](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/3c85ae2c6bd5b2644651564fad0f86ad19c5709a-744x1039.png?accountingTag=RB) · `ven-083-166` | duel | DAMAGE | Shared grouped impacts |
| [Decree of Strength](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/12106889f9f76914421f38e8958a248462637a22-744x1039.png?accountingTag=RB) · `ven-085-166` | search | REVEAL → TRANSFER | Shared selection and actual transfer cues |
| [Wild Claw](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a58871b08a51efb8ce33f399fe4d168fd25b596a-744x1039.png?accountingTag=RB) · `ven-089-166` | search | REVEAL → TRANSFER | Shared selection and actual transfer cues |
| [Cataclysmic Duel](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/1fb5fcd8ca8be36b5aba234040b7428aab682576-744x1039.png?accountingTag=RB) · `ven-090-166` | remove | REMOVE | Shared destruction |
| [Up from the Deep](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/245942e8b2bf073d5d6d57074474ec273557f4df-744x1039.png?accountingTag=RB) · `ven-100-166` | summon | TRANSFER | Shared arrival |
| [Shadows of the Past](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/25e2130938a893833fcb8e29287adbd230c3b67f-744x1039.png?accountingTag=RB) · `ven-103-166` | return | TRANSFER | Shared movement |
| [Twilight Step](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/1c5c10009a9fb2605df5db1ff12647a47ac07d98-744x1039.png?accountingTag=RB) · `ven-105-166` | move | TRANSFER | Shared movement |
| [Wind and Ghosts](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ef118660422af84f6183d375b68ce1872acb1e2e-744x1039.png?accountingTag=RB) · `ven-106-166` | choice | REVEAL → selected outcome recipe | Shared selection and selected action cue |
| [Decree of Discord](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b0e82842acddb99c47af6793dab48164caf498c2-744x1039.png?accountingTag=RB) · `ven-107-166` | move | TRANSFER | Shared movement |
| [Dragon Form](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ded9b54d93d7c3ade8a1d65c8ac66a13d1246329-744x1039.png?accountingTag=RB) · `ven-116-166` | empower | STAT / STATUS | Shared increase or status tick |
| [Ki Barrier](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/10fa1b5646489adb8ae70ff41a63ff856d8f20d1-744x1039.png?accountingTag=RB) · `ven-126-166` | shield | STATUS | Shared status; prevention only when applied |
| [Lacerate](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f21bbd09545d949f095756281e5506128eb4809d-744x1039.png?accountingTag=RB) · `ven-127-166` | remove | REMOVE | Shared destruction |
| [Decree of Unity](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/220161ac48f1307e4d74c372d549fea18829a86b-744x1039.png?accountingTag=RB) · `ven-131-166` | remove | REMOVE | Shared destruction |
| [Shuriken Flip](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/bac1ecff92d022e99a3696ad00d020530a1a09e7-744x1039.png?accountingTag=RB) · `ven-140-166` · Signature | damage | DAMAGE | Shared impact |
| [Dominus](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/0d5ccc8bb0b70473add784a3f4c71e1e8635e2ce-744x1039.png?accountingTag=RB) · `ven-142-166` · Signature | empower | STAT / STATUS | Shared increase or status tick |
| [Death Mark](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/87ccfb8d1c19f402bb37ffa392011ee2f0880aa9-744x1039.png?accountingTag=RB) · `ven-144-166` · Signature | summon | TRANSFER | Shared arrival |
| [Siphoning Strike](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/8b28e4a0681eee9b19c29770a5f167e1e68c78cf-744x1039.png?accountingTag=RB) · `ven-146-166` · Signature | damage | DAMAGE | Shared impact |
| [Shadow Dash](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/c95a4862c3af5f3ec1cee1f1ae7291c8724df7a1-744x1039.png?accountingTag=RB) · `ven-148-166` · Signature | move | TRANSFER | Shared movement |
| [Acceleration Gate](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/31b71a16ee85cf30124fdaa2c575e709a4c83771-744x1039.png?accountingTag=RB) · `ven-150-166` · Signature | ready | ORIENT | Shared ready click |
| [Rebuttal](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/2df67fe2ba17f0796ff1f9c03b85d2db48fe954b-744x1039.png?accountingTag=RB) · `ven-152-166` · Signature | choice | REVEAL → selected outcome recipe | Shared selection and selected action cue |
| [Public Execution](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/c8348e2aef6bad5a38d4f71b1b1c277598670286-744x1039.png?accountingTag=RB) · `ven-154-166` · Signature | remove | REMOVE | Shared destruction |
| [Lightning Rush](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/22375e0d2d1a49cb0eb7e31aebf3e73a2e0bba55-744x1039.png?accountingTag=RB) · `ven-156-166` · Signature | search | REVEAL → TRANSFER | Shared selection and actual transfer cues |

## Confirmed catalog type exclusions

These records are tagged as spells in the display catalog but are non-spells in the corrected gameplay definitions. The first seven were also image-verified during the original audit; Coalesced Energy was found by the 5 November gameplay-kind comparison. Do not assign spell-cast profiles. Display-catalog repair remains separate; this proposal does not change catalog data.

| Card and official image | Snapshot ID | Corrected type | Presentation route |
| --- | --- | --- | --- |
| [Resplendent Rostrum](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/df1c12e65cc3c63c96fb6c96b2071795f37f30a6-744x1039.png?accountingTag=RB) | `rad-046-167` | Gear | Gear entry and separately confirmed ability cues |
| [Scrutinizing Scope](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/6a028fc372c14dda73864aba3d3e84063f6da98d-744x1039.png?accountingTag=RB) | `rad-064-167` | Gear | Gear entry and separately confirmed ability cues |
| [Zero Point Inflection](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5e0646270d27f9fa78f4c3a637695e5cdeb8ee67-744x1039.png?accountingTag=RB) | `rad-069-167` | Gear | Gear entry and separately confirmed ability cues |
| [Overloaded Traveler](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/6db2839d8702b15ab62413028c0321c75e87801c-744x1039.png?accountingTag=RB) | `rad-072-167` | Unit | Unit entry and separately confirmed ability cues |
| [Siren of the Shallows](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e666029dcebc507cc80435eee17db435305d1361-744x1039.png?accountingTag=RB) | `rad-097-167` | Unit | Unit entry and separately confirmed ability cues |
| [Battlefield Armorer](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/eb04c39763de8fb8e56153d1f0e4f799e15dced9-744x1039.png?accountingTag=RB) | `rad-130-167` | Unit | Unit entry and separately confirmed ability cues |
| [Demacian Illuminators](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/127c2700ee4e2557dfd463ed84c45f4600ad9723-744x1039.png?accountingTag=RB) | `rad-131-167` | Unit | Unit entry and separately confirmed ability cues |
| [Coalesced Energy](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/59e551045ca75d932ff76c4820d873d4a2cde9e8-744x1039.png?accountingTag=RB) | `rad-016-167` | Unit | Unit entry; its later rune recycling and channeling use confirmed transfer cues |

Rousing Display also contains a trailing `disa` fragment in the stored display text. Its proposed two-or-four Recruit presentation uses the readable preceding effect, but text cleanup should accompany the catalog audit.

## Reverse type corrections included

Rally for War, Consult the Heavens, Command: Attack, Improvised Projectile, Supernova, An Offer You Can't Refuse, and Burn Away are included above because their corrected gameplay kind is spell. The stored display catalog incorrectly calls them gear or units. Their plans use only shared recipes, and their confirmed branches and quantities remain engine-owned. See [gameplay corrections](../../../riftbound/packages/cards/src/gameplay/corrections.ts) and [canonical definitions](../../../riftbound/packages/cards/src/gameplay/definitions.ts).
