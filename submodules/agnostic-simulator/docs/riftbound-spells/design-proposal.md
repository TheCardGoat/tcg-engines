# Riftbound automated spell animation and sound proposal

Proposal dated 4 November 2026. Use the actual card to identify the spell, a visible pending-card lane to preserve response context, and source-to-target motion to show the outcome. Adapt Arena’s pending-spell and target connections with Hearthstone’s effect-driven feedback. Routine effects do not need explanatory banners. Reserve large card inspection for deliberate hover, focus, or tap inspection.

The [complete card plan](./spell-card-matrix.md) covers 271 canonical gameplay spells (222 regular and 49 signature), including seven spells misclassified by the display catalog, and excludes eight incorrectly spell-typed records. This is the target design. The shared action/audio foundation is partially implemented; complete motion, timing, and cross-game acceptance are still pending.

## Scope and evidence

The supplied screenshot shows a large Mobilize preview covering much of the battlefield and hand. A still image cannot establish whether this is hover inspection or a cast animation. Keep that large treatment available for inspection; do not use its size or persistence as the automatic cast treatment.

## Manual and Automated modes

The product has two distinct modes. This proposal targets **Automated mode**, including automated practice and hosted play. Manual mode remains available and is not being converted into an engine-driven game by this work.

| Mode | Authority | Presentation scope |
| --- | --- | --- |
| Manual | Players manipulate cards, counters, and zones | Preserve existing manual controls and motion. Shared renderer fixes may benefit it, but do not add automatic costs, legal-target claims, response windows, or spell resolution. |
| Automated | Engine validates commands, owns legal choices, priority, costs, resolution, and outcomes | Implement the spell lifecycle, raised pending cards, decision cues, targeting, SFX, and transitions described here. |

Mode must be explicit in session/routing state and retained through reconnect and replay. Do not infer mode from card type, visual layout, or whether the viewer is a bot. Reusing a tabletop component or projected table-shaped state does not make an automated match manual. Do not silently fall back to Manual when engine metadata is missing, or turn a settings toggle into an in-progress rules-mode conversion. Automated board correction, where supported, remains a separate explicit session capability; it is not the Manual mode entry point.

### Verified automated implementation reference

The working checkout used for the original investigation is older and exposes the manual surface. Read-only inspection on 4 November 2026 of the newer `codex/riftbound-priority-token` checkout at `f5bada2c37` confirmed automated code at the following repository-relative paths. These files are implementation references from that checkout, not claims that the older working tree already contains them:

- `submodules/agnostic-simulator/apps/multi-game-simulator/src/games/riftbound/automated-session.ts`: `runtimeMode: "automated"`, engine `GameState`, revision checks, human/bot ownership, and `applyPriorityActions`.
- `.../riftbound/automated-board-interactions.ts`: candidate/selected IDs, action availability, legal action drafts, and advance/pass handling based on prompt, priority, and chain state.
- `.../riftbound/practice-projection.ts`: `projectGame` viewer projection and `runtimeProfile: "automated-practice"`; reuses board layout while manual mutations are disabled.
- `.../riftbound/RiftboundTabletop.tsx`: distinguishes `automated-practice` and `automated-hosted` profiles from manual controls.
- `.../riftbound/RiftboundPriorityControls.tsx`: engine-backed next-priority hold controls.

Implement against the automated-capable baseline after reconciling the existing shared presentation changes. The original manual `animation.ts` and manual fixtures are not the integration owner for automated spell semantics. Hosted event/projection parity still needs verification on that baseline; local session code alone does not prove hosted behavior.

Existing shared animation primitives already include entity transfer, emphasis, state changes, value deltas, and cinematic effects such as beam, wave, shield, tether, dissolve, and summon. Existing audio includes synthesized cues and selectable CDN sound packs; scheduler deduplication uses plan ID, step ID, and cue. These are useful foundations, not evidence that bespoke Riftbound effects already work.

Sources in this checkout:

- [Riftbound animation adapter](../../apps/multi-game-simulator/src/games/riftbound/animation.ts)
- [Riftbound tabletop and interaction boundary](../../apps/multi-game-simulator/src/games/riftbound/RiftboundTabletop.tsx)
- [Shared animation steps](../../packages/protocol/src/animations/steps.ts) and [cinematic vocabulary](../../packages/protocol/src/animations/cinematics.ts)
- [Audio service](../../packages/simulator-presentation/src/audio/sound-service.ts), [packs](../../packages/simulator-presentation/src/audio/sound-packs.ts), and [scheduler](../../packages/simulator-presentation/src/audio/scheduler.ts)
- [Catalog snapshot](../../../riftbound/packages/cards/src/generated/riftbound-catalog.json), provenance: Riot Card Gallery, fetched 27 October 2026; source SHA-256 `bcdb050f4383abf8e9d76ba2307162b1ac55170aa18e12d7a1da5da70a9207dd`.
- [Official gallery](https://playriftbound.com/en-us/card-gallery/) checked 4 November 2026. Its dynamically populated browser page does not establish a fresh exhaustive inventory; counts here refer to the local snapshot. Each matrix row links the snapshot's official card image. The seven type exclusions were checked visually against those images.

## Reference language and visual direction

Arena exposes pending spells in a stack and lets players inspect their targets and full card details. Use that spatial clarity for pending Riftbound spells without importing Magic rules; map the pending lane to Riftbound’s engine-owned chain and prompt lifecycle. [Arena interface guide](https://mtgazone.com/playing-a-match/)

Hearthstone’s VFX team describes using shapes, materials, and palettes to communicate effects. For Magnetic, it replaced small UI marks with a stronger magical connection; larger effects are reserved for major events. Its audio team identifies cast and hit as distinct spell beats. These are the design precedents for this proposal, not a frame-by-frame audit of current clients. [Blizzard VFX breakdown](https://hearthstone.blizzard.com/en-gb/news/22552047/developer-insights-the-art-behind-the-science), [sound-team interview](https://hearthstone.blizzard.com/en-gb/news/23964694/inside-battle-net-meet-the-sound-team-behind-hearthstone-s-harmonic-design/)

Use fine metallic borders, translucent magic, restrained particles, and the existing card art. Carry the card’s domain styling as an accent. Damage is an impact; Might changes are rising or falling stat pulses; protection encloses; destruction removes; movement travels along a path. Real card movement, orientation, counters, and stat values carry the meaning. No routine “spell played,” “rune gained,” or “unit buffed” toast. Keep detailed wording in card inspection, the log, and accessible descriptions. Short task instructions and numeric results remain useful.

Preserve portrait card proportions. Briefly lift and straighten the played card, then park it in a compact pending-card lane at the board edge. Show the actual card rather than a replacement name banner. Reserve a stable lane outside the playable board bounds. The current lane scales from 80–176 px, with an inset 64–160 px portrait card; narrow screens retain a compact thumbnail. Full-card inspection remains a separate interaction requirement. Pending cards remain visible through response and choice windows. No mandatory gold pedestal or generic casting circle on every spell; the earlier trumpet concept is deferred; Mobilize uses shared cues in the base release.

Separate interaction geometry from effect geometry. While choosing, use a crisp directional line, corner brackets, and a stronger hovered outline. After a selection is committed, use a subdued target connection while pending. Only resolution converts that connection into a projectile, beam, or other outcome effect. An arrow means “this is the selection,” never “damage has already happened.” Non-targeted resource spells do not get an artificial unit-target arrow.

Effects stay at card borders and in empty space; do not cover text, counters, controls, or the target. No board-wide dimming, camera zoom, camera shake, or full-screen flash. Offscreen destinations use their zone badge. If an anchor disappears, use its last valid location or destination without delaying the underlying state update.

## Who needs to act now

Turn owner, response owner, and decision owner are different concepts. Never change the turn indicator just because a player is selecting a target, choosing a card, or responding. Maintain a quiet persistent turn marker separately from the stronger current-action cue.

The current-action cue has three mutually reinforcing parts:

1. **Who:** a double ivory/amber rim and small inward triangle on the deciding player’s portrait. On handoff, one brief pulse and one soft attention tick; then hold a static rim until they finish. The shape must remain identifiable without color or motion.
2. **Where:** selectable cards or mode tiles receive white corner brackets. Hover/focus strengthens the outline. Selected objects receive a checkmark and, for multiple selections, an order badge. Unrelated hand cards and objects remain neutral.
3. **What:** one short contextual instruction/control next to the hand, such as “Choose a unit,” “Keep 1,” or “Discard 1.” Do not replace precise tasks with a generic “Your turn.” An accessible description can contain the full instruction even when the visual control is short.

| State | Local player view | Other player view | Completion |
| --- | --- | --- | --- |
| Local target or mode choice | Own portrait rim, relevant brackets, short task | Deciding player’s rim; no private cursor previews | Selected action committed by its owner |
| Opponent response or choice | Opponent portrait rim; quiet hourglass and “Opponent choosing” accessible label | Their own response/choice controls | Explicit pass, response, or choice; never a timer |
| Multiple selections | Current task remains active; prior picks retain numbered checkmarks | Committed public selections only | Required selection count is reached and confirmed |
| Private deck inspection | Own private selection fan and privacy icon | Deck backs/count and a quiet waiting cue | Authorized player commits the choice |
| Outcome playing | No choice brackets or instruction; actual effect at target | Same public outcome, respecting private faces | Presentation ends; new cue appears only if another decision exists |
| No pending decision | No attention rim | No attention rim | Normal engine-authorized controls remain available |

The waiting control is not an End Turn button. During a decision, show the precise task there. A disabled confirmation remains visible before selection and becomes enabled after a valid explicit selection. Clicking an unrelated empty area must not silently commit or pass. Permit changing uncommitted selections and provide a clear back/cancel affordance where the game flow allows it. Do not offer cancellation after a committed irreversible action. Do not automatically select a sole option unless a separately established interaction policy permits it.

These interactions are driven by the automated engine. Legal candidate objects, decision owner, allowed counts, privacy, and commit/cancel permissions come from engine state or validated action drafts, projected for the viewer. Never parse printed text to infer legality. The shared component renders normalized interaction data; it does not duplicate game rules. If required interaction metadata is absent, surface a recoverable synchronization/unsupported-prompt state and prevent that ambiguous command. Do not substitute manual selection or guess a legal target.

## Automated event and decision contract

Use a game-owned adapter between the engine and shared presentation. Normalize match mode, revision, stable event/decision ID, public source identity, chain order, priority owner, decision owner, allowed actions, candidate references, selected groups, selection counts, audience, and cancellation permissions. These are proposed presentation requirements, not assertions that every engine field already exists under these names. Audit the actual engine API and add missing metadata at its owning boundary.

- Local drag and hover may preview an intention, but only an engine-accepted command creates a public pending spell or plays its committed cast cue. A rejected command restores the local draft without success VFX.
- The engine decides when a response window is present or automatically passed according to priority preferences. Never fabricate a response window or delay automatic resolution just to play an introduction.
- A real prompt stops at its engine decision owner, which can be the caster or another player and may arise during resolution. Keep the pending source card visible. Use the engine's ordering for targets, payment, mode, discard, and search; storyboard order is illustrative, not a command sequence.
- Engine resolution events supply actual damage, prevention, stat changes, removals, draws, tokens, branches, and destinations. Map the complete ordered event batch with source causality. Do not ask players to manually confirm automatic consequences.
- Share rendering and audio scheduling across games; keep card rules and native commands in their game adapters. Automated practice and hosted play should feed the same normalized presentation contract from their respective authoritative state sources.
- Project private faces and choices before constructing browser-visible plans. Reconnect rebuilds pending state and active decisions without replaying old impacts; replay consumes recorded accepted events without requesting live choices. Stable revision/event IDs prevent duplicate audio and duplicate commits.

## Shared lifecycle and timing

The following times are design targets, to tune in fixtures. They are not existing implementation guarantees.

| Stage | Motion | Audio | Timing |
| --- | --- | --- | --- |
| Inspect or hover | Existing deliberate preview, without spell VFX | None | User controlled |
| Announce confirmed play | Card rises slightly, straightens, then settles in the announcement lane | Soft card placement plus a brief spell-family onset | 0–220 ms |
| Await response or choice | Actual pending card and subdued target connections; decision owner and selectable objects marked; no looping energy charge | Silent | As long as needed |
| Confirm outcome | Target path or local effect, followed by actual value/state change | Impact exactly at visual contact | Usually 250–500 ms |
| Settle | Clear effect geometry; preserve necessary status marker; transfer spell only when a real action changes its zone | Quiet tail, at most 120–250 ms | Usually 100–180 ms |

Typical uninterrupted presentation: 650–900 ms. A mass effect can take 900–1,200 ms, with all affected cards grouped rather than seconds of serial impacts. Decisions, reactions, costs, and later effects are separate events, not part of a fixed animation timeout. Announce immediately, but never auto-resolve after the presentation delay.

A countered spell gets a closing seal and a short cutoff sound; no hit, token creation, or success fanfare. A changed target updates the line before resolution. Repeated effects get short distinct beats in confirmed order, without replaying the full card introduction. Multi-target simultaneous effects can stagger decorative trails by 30–50 ms, but should present actual stat/counter changes together; sequential effects must remain sequential.

## Mobilize and Hextech Ray

![Mobilize waiting and resolution, Hextech Ray selection and resolution](./concepts/mobilize-hextech-ray-v2.png)

Earlier visual concept, not an implemented screen. Its custom beam/trumpet styling is superseded by the fixed base recipes below; retain its pending-card, targeting, decision-owner, and depth layout. Panel titles are editorial, outside the proposed game UI. Card crops, portraits, rune backs, and layout are illustrative; production keeps the actual Riftbound art, card proportions, public faces, and existing statistics. The pending lane is distinct from the discard pile. No Hearthstone attack/health pairs or resource gems are part of this design.

**Mobilize**

1. Lift the card from its public origin and settle it into the pending lane in approximately 220 ms. Use the common quiet card-play cue; no unique brass gesture in the base release.
2. If an opponent has the response action, mark their portrait, keep Mobilize visible, and show a quiet waiting cue locally. No rune or draw animation yet. Mobilize is not a “choose a rune or draw” modal spell: the fallback is conditional.
3. On a engine-confirmed channel outcome, move the actual rune from its origin into the rune row and settle it sideways. A short warm trail and quiet landing chime emphasize arrival. No “Rune channeled exhausted” banner. Render its face only as allowed by the viewer projection.
4. If the engine selects the draw fallback, use the actual deck-to-hand transfer and paper cue instead. No false rune arrival or failed-choice error.
5. Clear the pending card only when its linked action or public pending state ends. A decorative fade is not an automatic discard command.

**Hextech Ray**

1. While the caster chooses a unit, mark the caster’s portrait, bracket candidate battlefield units, and show “Choose a unit.” The hovered card gets a stronger outline and a targeting line. Do not restrict candidates to enemies merely because the concept happens to show an enemy target.
2. On commit, retain a subdued public target connection and the pending spell. If response ownership passes, move the attention cue to that player. Do not fire the beam yet.
3. On confirmed resolution, the common damage streak reaches the selected unit’s edge. Synchronize the shared impact with contact and the actual damage display. Damage does not imply destruction; animate removal only if it occurs.
4. A counter interrupts the pending spell without playing the beam or damage burst.

## Caster choice examples

![Mode choice, private card choice, second unit selection, and discard selection](./concepts/caster-choices-v2.png)

These four examples show the local caster’s view. The highlighted lower portrait means “you have a decision now,” not necessarily “it is your turn.” The image’s simplified card art is illustrative and is not replacement catalog art. For Get Excited!, the expanded hand strip represents selection of those same hand objects, not additional drawn copies.

| Spell | Caster task and visual cue | Confirmation and next state | Other viewers |
| --- | --- | --- | --- |
| Lost to the Sands | Two equally weighted tiles: sand-dart/unit “Deal 4” and broken-gear “Kill gear.” No default selected mode. Own portrait rim; “Choose one.” | Commit the mode, then select the appropriate object; only the chosen branch receives an outcome animation. Show a back path while still uncommitted. | Public pending spell; mode and target only when committed and public. |
| Stacked Deck | Private three-card fan linked to deck; corner brackets, lifted selection, checkmark, and small privacy icon. “Keep 1” disabled until selected. | On confirmation one actual card moves to hand; remaining cards recycle. No forced automatic selection. | Card backs/count and waiting cue only; no selected name, face, cursor, or private hover sound. |
| Challenge | First choose a friendly unit. It retains a numbered checkmark. Task changes to “Choose enemy”; enemy candidate brackets and a line from the first unit guide the second choice. | Keep caster attention through both selections, then confirm the pair. Reciprocal damage occurs only after the relevant response/resolution flow. Selection order here is a UI staging proposal, not a new rules requirement. | Only committed public pair; never premature impact. |
| Get Excited! | When the explicit flow requests discard, expand the existing hand, bracket candidates, and preview selected card-to-discard travel. “Discard 1” disabled until selection. | After discard is committed, display the associated target/response stage according to the owning flow; use the discarded card’s confirmed Energy value for later damage. The printed discard is not reclassified as an additional casting cost by this proposal. | No private hand previews; only the actual discard when public and the eventual confirmed outcome. |

A no-choice spell must not gain an unnecessary confirmation dialog. After play and any engine-owned response window, Mobilize channels an exhausted rune or draws through engine resolution. The player never chooses between these outcomes or manually moves the rune to complete the effect.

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

The new cue IDs now exist in the shared schema with synthesized sounds for every sound pack. They are not CDN assets. The per-action integration and audible timing checks remain in progress. Existing cues should be reused; no per-card audio files are required for the base.

### Base motion and sound palette

These are initial tuning targets, not claims about current renderer timings. Keep one treatment per action across games; game themes may change a shared palette, but card names must not select different base motions or samples.

| Action | Motion target at normal speed | Common sound character and synchronization |
| --- | --- | --- |
| Deal damage | 160 ms travel, then 140 ms local impact; omit travel when no visible source exists | Short dry impact with a soft low body, at contact; no elemental accent or full-board shake |
| Draw or move a card | 280 ms eased transfer; stagger multiple draws by 70 ms | Light paper slide and landing tick; draw has one recognizable shared cue at arrival |
| Buff or debuff | 240 ms edge pulse, rising for increase and contracting for decrease | Brief ascending or descending two-note cue at the value change |
| Shuffle | 360 ms stack compression, small lateral riffle, and settle | One short paper riffle per confirmed shuffle, aligned to the stack motion |
| Apply or remove status | 220 ms border pulse, then retain the actual status marker | Soft apply/release tick; no continuous sound while the status remains |
| Destroy | 180 ms compression/fade followed by the existing destination transfer | Short muted break at removal; the same destruction does not also play discard audio |
| Ready or exhaust | 180 ms orientation change | Light mechanical click at completion |
| Reveal or choose | 220 ms authorized flip; immediate selection checkmark | Light flip tick at reveal; separate quiet confirmation only when a choice is committed |
| Counter | 180 ms closing outline and severed connection | Short descending cutoff when countering is confirmed |
| Change controller or attachment | 220 ms ribbon/connection pulse | Soft connection tick at the relationship update |

Use restrained, similar perceived loudness across the palette. Damage should be distinct from a buff, shuffle, or draw without being louder simply because its numerical value is larger. Never rely on sound or color alone: the actual card movement, value, orientation, or status remains visible. Reduced motion replaces travel and pulses with short fades and the final state; action audio remains synchronized unless muted. Cosmetic durations never delay a newly available decision.

Deliver damage, transfer/draw, stat change, and shuffle first as independently auditionable shared actions. Then complete the remaining six recipes through the same renderer and audio service. A card with several outcomes composes these actions; it does not receive another recipe. For example, Mobilize uses resource arrival or its confirmed draw fallback, and Hextech Ray uses the same damage treatment as every other damage source. Neither receives custom brass, beam, or charge-up audio in the base.

## Action sound ownership

Sounds belong to **confirmed semantic actions**, regardless of whether the cause was a spell, attack, unit ability, phase rule, or another automatic effect. A damage event is audible without a spell animation. Shuffling, drawing, buffing, destruction, readying, exhaustion, and resource changes each have their own common cue.

One canonical presentation event owns both motion and its sound. A linked damage effect, counter update, and combat overlay must not each emit a hit for the same damage event. Likewise, a draw transfer is not also a generic move sound. Deduplicate by session + accepted event ID + cue role, retaining separate IDs for genuinely separate hits or draws. Do not deduplicate distinct repeated actions merely because they share a source card or cue.

Schedule the cue at impact, landing, rotation completion, or confirmed selection using the shared timeline. Speed and reduced motion apply to sound offsets too. A successful cast can have one quiet `card.play` onset; it never substitutes for the later action sound. Countered spells retain their already-committed cast cue but produce no damage/buff/summon cues. Pure hover previews remain silent.

For a simultaneous group, retain each target's visual result while mixing one group impact. Stagger multi-card draws gently and cap overlapping voices. Keep separate sequential effects in order. A batch limit reduces overlap, not semantic truth. Zero applied damage must not sound like a successful hit; use prevention feedback if the engine reports prevention. Reconnection and replay seek do not replay historical cues. Silent mode still shows actual state changes and selection markers.

## Deferred special effects

No bespoke card motion or SFX ships in version one, including Mobilize's trumpet and Hextech Ray's beam. Use the common resource transfer and damage recipes. Three provisional candidates for later special treatment are **The Ruination**, **Time Warp**, and **Super Mega Death Rocket!**. They still use the base today. Revisit only after the shared recipes and automated integration pass acceptance. A future special may replace a recipe's cosmetic treatment, but cannot add rules, change timing of decisions, leak hidden information, or double-play its action audio.

Preserve the existing sound-pack selection, volume/mute controls, synthesized fallback, and scheduler. Start with original synthesized cues; any future sampled assets need recorded provenance and permission. Sound loading must never block play.

## Accessibility and small screens

- Reduced motion: replace travel, shake, rotation embellishments, and particles with a short fade, persistent state/icon/counter updates, and destination emphasis. Preserve actual card orientation in the final state. Offer an instant mode as well.
- Silent play conveys the same information through selection shapes, icons, actual card changes, short task controls, and the activity log. Announce grouped outcomes once to assistive technology, not every particle or target.
- On mobile, use the compact pending-card lane and target-edge effects; no automatic enlarged card across the board. Keep action/response buttons and hand access uncovered. Do not require hover.
- Pending markers remain static. No flashing loops. Allow sound and motion preferences to be controlled independently.
- Cosmetic animation must not globally block response input. For Automated mode, derive available actions from current engine priority/prompt state. Do not reuse a blanket manual-tabletop animation lock. Short geometry-sensitive input guards must not hide or consume a real decision window.

## Integration plan

1. **Catalog audit:** the matrix now follows corrected canonical gameplay definitions and has a repeatable coverage check. The 5 November audit found seven reverse type errors and one additional non-spell, yielding 271 canonical spells. Keep display-catalog repair in its ingestion owner; key profiles by canonical ID and map alternate printings to the same definition. This verifies the checked-in inventory, not every official printing against a newly fetched source.
2. **Automated spell lifecycle and decisions:** integrate the automated session, board interaction adapter, and viewer projection. Read accepted plays, pending chain entries, prompts, priority preferences, and decision ownership from the engine. Refactor existing automated choice controls to use the shared presentation rather than introducing parallel manual announcement statements. Preserve native commands, revision validation, and cancellation semantics.
3. **Engine outcome mapping:** associate ordered engine resolution events with their spell/ability source and actual targets. Cover automatic resolution, mid-resolution prompts, counters, replacements, repeated effects, and delayed triggers. Add missing source/event metadata in the game-owned engine/adapter boundary when necessary; do not infer spell outcomes from manual card transfers or display text.
4. **Game-owned profiles:** proposed `games/riftbound/spell-presentation-profiles.ts` maps confirmed semantic outcomes to the fixed shared recipes and accessibility description. Card identity is only used for source presentation and coverage; no per-card motion or audio override ships in version one. Outcome values and branches are supplied by confirmed actions, never by the profile. Keep Riftbound keywords and card names out of shared protocol code.
5. **Plan compilation:** build the automated presentation mapper over the complete ordered accepted-event batch; the old manual adapter’s `animations.at(-1)` is not a suitable event source. Reuse shared transfers/effects. Link steps so generic transfers and special effects do not duplicate a card or sound. Public projection must happen before plans are compiled for each viewer.
6. **Fixture coverage:** extend `AnimationFixturesPage.tsx` with catalog search, every profile, branch selection, local/opponent decision ownership, private choices, multiple-selection progress, source/target layouts, reduced-motion/instant mode, sound pack selection, and mobile preview. Unmapped identities get a neutral source-card announcement, never a guessed animation.
7. **Asset rollout:** begin with shared geometry and synthesized audio. Audition representative families first, then expand coverage through the same recipes. Keep all bespoke accents deferred. Store approved asset content in the sibling assets repository; infrastructure stays in its existing owner. No deployment/configuration changes are part of this proposal.

## Delivery order and acceptance

First implement Mobilize, Hextech Ray, Wind Wall, Rune Prison, Primal Strength, Charm, Sprite Call, and Progress Day. They cover rune/draw branching, damage, countering, stun, stat change, movement, summon, and batch draw. Next implement Last Stand, Tactical Retreat, Hard Bargain, Mystic Reversal, and The Ruination for delayed effects, choices, control change, and mass outcomes. Then map the remainder through the matrix.

Before broad rollout, verify at 1440×900, 390×844, and mobile landscape: the announcement does not cover controls; each actual target and result is recognizable with audio off; responses remain usable while a spell is pending; effects respect player/spectator hidden information; countered or cancelled spells never show successful outcomes; repeat and multi-target order remains faithful; audio plays once per confirmed event; reconnect/seek produces no duplicate burst; reduced/instant modes preserve task controls, selection shapes, and final state. Compare sound start to visual impact in a captured browser recording, with a target offset within 50 ms.

Use only the owning simulator and fixtures initially. Focused adapter/audio tests should cover association, ordering, deduplication, hidden information, and branch selection when implemented. Hosted transport and persistence proof is a separate later validation scope. This documentation change requires link, count, and content review, not starting application services.

## Decision clarity acceptance

Run a small usability check with at least five people unfamiliar with the mockups. Hide editorial panel headings. With audio off, each person should identify within three seconds (a) who must act, (b) what is selectable, and (c) what completes the task. Target at least four of five correct for every state; investigate any confusion rather than treating the proposed glow as proven sufficient. Include local choice, opponent choice, resolution, and ordinary play so the portrait rim cannot simply be guessed as “my turn.”

Exercise all four caster examples through selection, back/change, commit, and handoff. Confirm no beam, rune arrival, discard, or recycling occurs on hover. Repeat in grayscale, reduced motion, keyboard focus, and at 390 px width. Verify private choices from the opponent and spectator views. Simulate reconnect during a decision: retain the correct task and selections without a repeated attention sound or duplicate commit. These checks are required at implementation; the generated illustrations do not prove interaction clarity or rules correctness.

The concept sheets were generated with the built-in image generation tool. Exact prompts, including the correction pass, are saved in [generation prompts](./concepts/generation-prompts.md).

## Shared implementation and depth

Build the shared presentation first; game adapters supply public identity, actual targets, decision ownership, and confirmed outcomes. Reuse CardPresentationPlane, PendingResolutionCards, ResolvingEntityStage, the animation plan compiler, and the existing sound service. Do not create separate Riftbound timing, playback, or sound controllers.

The automated-capable baseline already has shared `simulator-presentation` damage strikes, card transfers/departures, resolution focus, and layer tokens. Raise the focus token above transitions, impacts, and departures; verify the actual stacking contexts, not just the numbers. Keep dialogs and essential controls reachable. Use the existing elevated-card shadow and rise/settle motion. Avoid creating another parallel renderer.

### Implementation checkpoint — 4 November 2026

Implementation lives in branch `codex/shared-action-presentation`, based on `e5bc12eae7`, in the isolated `shared-action-presentation` worktree. The older working checkout remains separate.

- Added game-independent `ACTION_PRESENTATIONS`: ten recipes, mapping semantic actions to existing or shared synthesized cues; no card-name overrides.
- Added nine common cue IDs and synthesized recipes. Recording profiles remain partial overrides so every game can use the common fallback without requesting nonexistent files.
- Automated Riftbound feedback now maps accepted engine outcomes rather than calling the manual-tabletop diff helper. Public resource pool changes retain gain/spend feedback. Authorized reveal filtering prevents private reveal sounds. Manual behavior is unchanged.
- The event mapper preserves engine sequence IDs and repeated actions. The existing batch playback still groups cue names: ordered per-event scheduling and contact-time ownership remain unfinished.
- Added confirmed `countered` events with pending-item identity and signed `mightChanged` observations. Presentation uses one stat beat for a buff token plus its resulting Might change. Dedicated shuffle event coverage remains to be audited; recycling does not imply a full-deck shuffle.
- Added shared edge feedback for stat/status/relation outcomes and deck-stack shuffle feedback. Automated practice uses it for stable, visible card targets. It owns the cue at its emphasis beat, preserves repeated events, and cancels pending cues when unmounted. Moving targets still require transfer-aware scheduling; they are deliberately excluded from stale-position overlays.
- Damage now supports speed scaling and genuine instant mode. Feedback capture consumes the whole accepted batch, including grouped payments.
- Verified shared presentation and Riftbound type checks, the automated preview build, sixteen focused adapter/hook tests, four local motion lifecycle tests, and six recording-profile tests. Updated the two stale page tests to the actual pregame flow.
- The production feedback renderer is available in `/animation-fixtures` and the standalone automated preview at `?fixture=actions`. Inspected at 1440×900 and 390×844; exercised buff, shuffle, relationship, reduced motion, mute, and instant completion. Captures: [mobile buff](./concepts/shared-feedback-mobile.png), [desktop relationship](./concepts/shared-feedback-desktop.png). These are renderer-level checks, not evidence of complete spell, hosted, or cross-game integration.

- Added automated pending-card presentation using the existing shared pending renderer and board-relative portal. The source follows the chain or suspended resolution lifecycle; authorized projection determines whether its face can be shown. It remains raised during priority and caster-choice windows and exits after resolution.
- Added a shared static decision-owner rim and pointer around the player's identity area, driven by prompt/priority ownership rather than turn ownership. The opponent pointer faces inward to avoid viewport clipping. Existing legal-candidate and selected-card cues remain engine-owned.
- Unified Riftbound card/rune flights under shared transition depth; pending cards use scene focus, and dragged cards sit one step higher. The scene focus plane remains below dialogs. Fixed the decision fixture's board bounds so pending cards do not cover its controls.
- Verified 39 engine counter/Might cases, 16 automated interaction cases, three pending-source projection cases, the shared six-case pending renderer suite, and the focused Manual-flight/presentation checks. Browser evidence shows priority handoff while the card remains raised, a caster payment decision, and card exit after accepted resolution: [caster decision](./concepts/pending-caster-choice-desktop.png). Hosted behavior is still unverified.

- Transfer sounds now use a shared event-ID batch tied to actual card-flight completion. Distinct draws remain distinct sounds; instant/unmeasured transfers settle immediately, and reset/unmount cancels late cues. Replacement draws use each viewer's projected hand slots, including concealed opponent cards. Board-only movement still uses immediate fallback until its renderer exposes contact callbacks. Rune transfers now expose those callbacks.
- Focused verification for this increment: 3 shared contact-ownership tests and 19 automated/motion tests passed. Automated Riftbound type checking passed. This does not establish audible timing on every game surface.

- Bot-versus-bot now uses the same automated presentation hook as human practice, replacing its duplicated impact/audio lifecycle. Viewer selection and replay seeking retain silent presentation reset; review decision metadata stays intact.
- Browser proof: in a seed-17 replacement draw, return and draw sound requests coincided with their respective flight settlement callbacks (within 0.1 ms); actual audio-start callbacks followed by approximately 36 ms. The board returned to ready without console errors. This verifies browser playback callbacks, not a subjective audio-quality audition. Departure and arrival have separate public contact keys even when they reuse a concealed hand slot.
- After the bot-view refactor, 18 focused bot-view, transfer-mapping, and card-flight tests passed, plus the 7 automated-presentation tests. Automated type checking and diff whitespace checks passed.

- Rune channel/recycle transfers now report measured contact through the same shared sound batch, separated by renderer and player so card-flight readiness cannot play rune sounds early. Instant playback settles immediately; switching animation off settles any remaining contact and releases the motion. Manual feedback retains its existing path.
- Rune verification: 21 focused automated/tabletop/rune cases passed, followed by 7 rune-area cases including new instant and mid-flight setting-change checks; type checking passed. In-browser seed-17 action 2 produced two `resource.gain` requests at their respective rune arrivals (within 0.1 ms), with playback-start callbacks 29–37 ms later. Evidence: [rendered trace](concepts/rune-contact-evidence.json), [settled board](concepts/rune-contact-verification.png). A development hot-reload retained the old ref shape during this refactor; a full reload restored the preview, and the subsequent transitions settled successfully.

- Human automated controls now distinguish an impact that still displays the prior board from cosmetic settlement. A legal next action can cancel old card/rune ghosts, masks, queued contact sounds, and shared edge feedback through an abort signal. The review ledger marks this as decision interruption instead of a failed animation. Bot scheduling continues to await settlement; impacts retain their short input guard while showing the prior board.
- Fixed instant automated capture so animation-off/reduced-motion transfers still notify sound ownership. Validation: 31 focused presentation, card-flight, rune, and review tests passed; 3 shared audio ownership cases and 4 shared edge-motion cases passed; app and shared type checks passed. Browser human practice completed opening, two resource actions, and a follow-up Daring Poro play with no console error. That browser trace did not interrupt a live effect (the prior steps had settled); actual interruption is covered by focused cancellation tests, and still needs a timed browser check.
- Resolved the rune pointer overlap: the local floating pool now sits above its bank and the opponent pool below its bank. Pointer selection with a nonempty pool passed at the normal viewport and 390×844. Automated resource help no longer instructs players to clear the pool manually; Manual retains that guidance. [Mobile fixture](concepts/resource-pointer-mobile.png).
- Sound ownership now excludes exact event IDs rather than whole cue names. A stable target's buff overlay cannot silence another target's buff; repeated unmeasured outcomes remain distinct. Destruction suppresses only the same card's redundant discard observation. Twenty focused mapper/presentation tests and the automated type check passed.

Historical checkpoint notes above and below record the evidence available at each increment; their remaining-work statements may be superseded by later checkpoints. Use the current completion audit for release status. Remaining acceptance includes the unverified recipe timing and named-spell branches, human decision interruption, mobile landscape, full hosted transport, and audible quality review. The fixed palette remains the release scope; bespoke effects stay deferred.

### Current completion audit

| Requirement | Verified evidence | Still open |
| --- | --- | --- |
| Fixed shared families and complete spell plan | Shared action recipes; inventory check covers 271 canonical spells with no missing/extra rows; no bespoke base effects. | Full per-spell rendered acceptance is not implied by inventory coverage. |
| Automated human and bot practice | Common presentation hook, engine-driven prompt/focus tests; Mobilize branches, Hextech Ray, Get Excited, native counter-chain, private Stacked Deck selection, both Lost to the Sands branches, and Challenge browser checks. Native ordered-caller test verifies contact ordering and no duplicate movement cue. | Production board gesture paths, stale/rejected commands across decisions, auto-pass/hold-priority combinations, and native practice interruption acceptance. |
| Hosted automated surface | Viewer-safe pending source, decision owner, sequence cursor, and typed public movement destinations; local production-hook browser fixtures. | Real network delivery, reconnect, persistence, and hosted two-player acceptance. |
| Compound and repeated outcomes | Contact-owned cues; repeated damage; discard-before-hit and move-before-hit-before-removal checked; active movement resync cancellation and Off/mute checked in browser. | Private-zone transfers and zone re-entry still need equivalent stage coverage. Public movement/orientation, stat/status, control changes, and attachment/detachment have ordered stages and local browser traces; relation movement settles before later hits. |
| Depth and decision readability | Reserved elevated source lane; crowded desktop/390px board; inspection and portrait/landscape recovery; counter source retained through priority handoff. | Physical touch-device review and external decision-clarity study. Landscape gameplay remains outside the existing portrait-only game policy. |
| Shared audio | Fixed action cues, game asset profiles, missing-recording isolation with preserved volume/rate, mute, per-playback diagnostics; request/start callback traces saved. | Captured audio-output timing and subjective quality review. Howler callback delay is not audible onset. |
| Cross-game reuse and Manual | Shared rendering/audio consumed by Alpha Clash and Grand Archive; focused consumer tests; Manual draw/shuffle/discard smoke check. | Broader consumer rollout/acceptance beyond those checked paths. |

Completion remains unproven. Checkpoint sections below retain historical evidence and may describe gaps later fixed; this table is the current status.

## Automated mode acceptance and Manual regression boundary

Verify Mobilize automatically selects its channel or draw outcome with no extra resolution click. Verify Hextech Ray exposes only engine-legal candidates and does not hit before accepted resolution. Exercise Lost to the Sands, Stacked Deck, Challenge, and Get Excited! through their actual engine prompt order, including private views, rejected/stale commands, changing uncommitted selections, and response handoffs. Test auto-pass and hold-priority preferences, counters, and a choice that interrupts resolution. A card remains raised until its chain/decision lifecycle ends, not until an animation timer expires.

Run focused automated engine/adapter tests and automated board fixtures first. Verify local practice and hosted projection/event contracts separately; add hosted transport coverage only for the affected integration boundary. Check that Manual still supports its existing free manipulation and never receives automated decision controls, rule enforcement, or engine outcomes as a side effect of shared rendering changes. Both modes may use the same depth and audio primitives; only Automated supplies this feature’s semantic lifecycle.

## Base release acceptance

Damage from two different spells, an attack, and a unit ability must share the same impact motion and sound. Draws caused by a spell and by a normal draw action must share the same transfer and cue. Test buffs, debuffs, shuffle, ready/exhaust, resource gain/spend, removal, reveal, and counter independently of spell playback. Verify compound outcomes (Disintegrate damage followed by conditional draw; Get Excited! discard followed by damage; Mobilize resource arrival or draw fallback) compose the base recipes without duplicates. Cover simultaneous and sequential multi-target events, prevented damage, repeated events, mute, speed, reduced motion, reconnect, and replay seek. Base-release completion requires no per-card assets and no special animations.

### Hosted presentation checkpoint

The browser consumes the minimal pending-card model rather than engine state. Concealed event card/source references are removed; a public draw retains its action and player without disclosing the card face. The cursor includes filtered events so consumers can baseline reconnects without replaying history. The native practice renderer delegates to the same projected-card renderer, which also refuses face-down cards. Hosted action/priority submissions remain server-owned.

This checkpoint verifies projection and rendering-model contracts, not full hosted animation playback. Next integrate accepted event batches with transfer/contact audio and shared feedback, baseline initial/reconnected snapshots silently, and inspect the hosted fixture in the browser. No hosted transport or deployment acceptance is claimed.

### Hosted action playback checkpoint

Live accepted hosted updates now capture transfers before committing the next board and use shared contact-owned card/rune sound batches. Stat/status/relation feedback uses the existing shared overlay. Practice and hosted play share `projectedTransferContacts`; neither needs a per-card effect. Joins, resyncs, cursor resets, hidden-tab updates, and duplicate versions do not replay historical audio. Disconnects and replacement batches cancel pending contacts.

Focused evidence: 11 event-sequencing/transfer-mapping tests, followed by 11 hosted/practice hook tests, and the Riftbound app type check passed. The hosted contact test checks one draw cue on arrival, no duplicate landing cue, and cancellation of a later stale contact. These are local contract tests, not browser or hosted-transport acceptance.

Remaining hosted work: damage impact timing (currently the action cue uses the immediate fallback), resource/turn cues without semantic events, replacement-hand hints, and browser fixture verification. Repeated damage and moving-target feedback remain part of the broader audit.

### Ordered damage checkpoint

Practice and hosted presentation now use the same damage renderer with ordered target entries. Distinct events on one target are no longer summed into one amount. Ordered numbers use a 360 ms cadence and 360 ms display motion at normal speed so repeated values do not overlap. Existing consumers retain their default simultaneous-local behavior unless they opt into ordered targets. Projectile trails now follow the same speed multiplier as bolts and impact feedback.

Hosted damage holds the pre-impact board, emits sound at each impact, then captures and releases departures. A resync aborts the impact scope and cancels pending transfers. The hosted hook test renders the actual instant-speed impact and verifies two hit cues before one transfer release. Shared damage tests cover normal/reduced contact counts, scaled timing, instant completion, and an already-aborted scope. App and shared package type checks pass.

Browser evidence: the shared action fixture completed two contacts at slow speed, reduced-motion/muted playback, and instant speed. [Saved completion state](./concepts/repeated-damage-verification.png). This is shared-renderer browser evidence, not proof of the hosted match flow or audible output quality. Hosted resource/turn cues, replacement-hand hints, full hosted browser coverage, moving-target feedback, and the wider acceptance audit remain open.

### Public resource and phase cue checkpoint

Practice and hosted play now share `publicStateCues` for public resource-pool deltas, turn changes, phase changes, and victory. Hosted updates no longer require a semantic event to present these public actions. Energy and power pools are compared separately so spending one while gaining another does not disappear into an unchanged total. Existing semantic action cues take precedence to prevent duplicate resource audio. Terminal phase changes use the victory cue rather than introducing a phase cue that would interfere with practice result settlement.

Focused verification: 22 hosted/practice presentation and transfer tests passed; the Riftbound app type check passed. Tests cover an event-free resource conversion and turn/phase transition, silent resync, duplicate delivery, resource-event deduplication, and deferred practice victory. This closes the public-state resource/turn fallback gap; intermediate changes collapsed inside one server snapshot still require semantic events to be observable. No new browser or hosted transport acceptance is claimed by these tests.

### Hosted board fixture browser checkpoint

Added `?fixture=hosted-presentation` to the existing standalone preview. It feeds explicit public snapshot transitions through the production hosted hook and tabletop; it does not execute or certify card rules. Desktop and 390×844 checks exercised concealed opponent draw (4→5 cards, deck 35→34), public Energy gain, unit buff (2→3 Might), two damage contacts followed by removal into Trash, and resync. The pre-damage unit remained visible during impact; the settled board had an empty base and two Trash cards. The decision marker moved from opponent to local player and the pending source ended.

Browser inspection caught the fixture's page-relative pending lane overlapping QA controls; its focus plane is now anchored inside the board area. On mobile, the shared pending lane was lowered from 24% to 34% to leave the opponent decision pointer visible. [Desktop](./concepts/hosted-presentation-desktop.png) and [mobile](./concepts/hosted-presentation-mobile.png) captures show the corrected pending layout. Riftbound app type checking passed. Silent-resync audio behavior remains supported by the hook tests; this browser pass did not capture or measure audio output. Full hosted transport, named-card rules flows, replacement-hand presentation, and the wider acceptance audit remain separate.

### Hosted opening-hand replacement checkpoint

The engine now emits `handReplaced` with only player and count after a successful nonempty opening-hand replacement. No returned card IDs or faces are included. Presentation needs this observation because draw events alone cannot distinguish replacement draws from the turn draw that may follow the second player's decision. Existing action order and rules are unchanged.

Hosted presentation maps the local player's actual changed hand IDs, or the opponent's anonymous hand slots, into the existing return/arrival renderer. Separate departure contact IDs prevent the return sound from consuming the replacement draw's sound when a concealed slot is reused. Kept cards remain stationary. The hosted browser fixture now includes a replacement button for the next visual pass.

Evidence: 31 focused engine setup/resource tests, engine type check/build, three adapter projection/privacy tests, 15 hosted/transfer tests, then eight hosted hook tests including local kept-card coverage passed. App type checking passed. Browser replacement playback remains to be exercised; no visual or audible acceptance is claimed from these unit checks. Engine formatting commands could not load the root Vite+ dependency; the small source change was formatted directly and diff whitespace checked.

### Transfer-arrival feedback checkpoint

Practice and hosted play now share `ArrivalFeedback` for local stat/status feedback on cards handled by card/rune transfers. It reserves the accepted event IDs, waits for the renderer's arrival callback, measures the destination anchor, and lets the shared overlay own the sound. Separate arrivals use separate keyed overlays so one arriving card does not cancel another's feedback. Missing anchors retain a single fallback action cue; cancelled batches remain silent. No-renderer fallbacks do not paint against pre-transition geometry.

Hosted projection is now memoized per accepted viewer state (including the fixture). Overlay state changes therefore do not produce fresh board objects that interrupt unrelated card flights. Unique arrival diagnostic IDs keep these feedback groups distinct in the review log.

Verification: 19 arrival-feedback and hosted/practice hook cases passed, followed by the app type check. Cases cover destination bounds, repeated outcomes, renderer separation, missing anchors, cancellation, and concealed destinations. Browser validation of this new feedback remains pending. Board-to-board motion uses the separate scene-pose renderer and still needs its completion callback connected; its feedback timing is not certified by card-flight tests. Hand-replacement browser verification remains pending as well.

### Board movement and base-palette checkpoint

Board-to-board movement now reports arrival through the same contact contract as card and rune transfers. Feedback follows the destination after pose completion; an unrelated card renderer cannot release it early. A newer accepted feedback batch can join an ongoing pose, while cancellation silences stale contacts. Reduced motion settles immediately. Anchor comparison includes location, controller, orientation, and position rather than zone alone.

Verification: 22 focused arrival and automated/hosted presentation tests passed, and the Riftbound app type check passed. The browser fixture moved Pit Rookie from base to Battlefield I with Might 2→3 and exercised concealed opponent replacement; the replacement remained face down and no console errors were reported. This browser pass establishes rendered movement and final state, not measured audio timing or subjective sound quality.

The release scope remains a fixed shared palette, with action-owned cues regardless of whether a spell, attack, or other action caused the outcome. All card-specific flourishes remain deferred. Shuffle-event coverage, remaining recipe timing, explicit Manual/cross-game regression checks and the broader acceptance cases above are still open.

### Shared-consumer and orientation checkpoint

Ready/exhaust observations now use the contact-owned cue batch. Board pose completion owns their sound rather than the immediate unowned fallback; missing renderers retain the existing once-per-event fallback. The same mapping is consumed by practice and hosted playback. Browser timing for orientation remains to be inspected.

Validation: the shared presentation package passed all 36 tests. Focused shared audio/scheduling, Grand Archive damage feedback, Alpha Clash presentation, and Riftbound Manual card-flight tests passed (24 cases). The orientation mapping and pose lifecycle suites passed (11 cases). Shared presentation and Riftbound app type checks passed, as did diff whitespace validation. The full simulator type check failed with missing linked game dependencies and downstream errors; these focused results do not certify every game or a full application build.

Shuffle audit: current engine call sites are initial setup, opening replacement, recycling, and explicit board correction. Recycling randomizes only the returned non-rune subset; it must retain transfer feedback rather than claim the whole deck shuffled. The common shuffle renderer and audio exist and are independently exercised, but automatic full-deck correction presentation remains outside the verified event path. No shuffle event was invented from a deck-size delta.

### Orientation timing and Manual browser checkpoint

The hosted snapshot fixture now offers ready/exhaust plus a bounded motion/audio trace using production observation callbacks. Browser exhaustion took approximately 261 ms; `card.exhaust` was requested 0.5 ms after board-pose settlement, and the audio-start callback followed about 21 ms later. A ready transition followed immediately by silent resync settled visually with no ready audio request or start in its cleared trace. This verifies cancellation and playback callback timing, not subjective audio quality. [Cancellation trace](./concepts/orientation-cancellation.png).

The Manual practice surface retained free card actions: draw changed deck 25→24 and hand 7→8; whole-deck shuffle returned to the board without exposing faces; discarding the drawn Adaptatron changed hand 8→7 and Trash 3→4. Manual turn controls remained present, with no automated decision-owner or legal-choice controls injected. [Manual board](./concepts/manual-regression.png). This is a desktop smoke check, not exhaustive Manual acceptance.

Hot reload exposed duplicate React-root creation in the standalone preview entry. The entry now unmounts its root on module disposal. An initial 3D-unavailable state recovered after full reload; that recovery alone does not establish the hot-reload cleanup fix or general WebGL-loss recovery.

### Missing board-renderer fallback checkpoint

The board now publishes its actual scene-card IDs to the existing contact batch. Cards excluded from the scene (including compact scrolling bases) cannot promise a pose-completion callback; their cues settle through the once-per-event fallback. Context loss and the unavailable-WebGL fallback release scene contacts rather than leaving them pending. Cancelled batches remain silent, and a late completion cannot replay an already released cue.

Verification: 15 focused arrival/hosted tests passed, followed by a four-case board-contact suite including real `ActionCueBatch` deduplication across unavailable-renderer notification and late contact. Riftbound app type checking passed. These checks establish fallback ownership and cancellation contracts; deliberate browser WebGL-loss injection and recovery have not been validated.

### Named-spell presentation contract checkpoint

Added engine-backed presentation cases for Mobilize's channel and empty-rune-deck draw branches, and Hextech Ray's illegal-target, pending and resolved states. Tests use public engine actions and inspect the resulting shared recipe mapping. Mobilize emits exactly one branch-specific transfer cue and needs no extra resolution choice. Hextech Ray emits no hit for a rejected target or before resolution; accepted damage uses `combat.hit`. Pending-source checks cover caster payment, deck inspection and play-order prompts for both viewers.

All ten named-spell/focus cases passed. The decision-scene selector now includes Mobilize channel, Mobilize draw fallback, and Hextech Ray battlefield targeting for browser acceptance. Those new scenes are not yet browser-verified. This fixture exercises decision controls and pending-card presentation; it does not currently run the automated effect hook, so it cannot certify motion/audio integration by itself. Full visual spell acceptance remains open.

### Integrated engine decision-scene checkpoint

Decision scenes now feed accepted engine transitions into the production hosted presentation hook. The hosted adapter and fixture share `projectAutomatedBoardData`, so viewer-safe events, pending source and effective Might are projected by one implementation. Scene resets and seat changes cancel presentation silently. The fixture still uses local engine commands and is not proof of network transport.

The browser completed Mobilize's channel branch through payment confirmation and both priority windows. Payment exhausted two runes; resolution changed the rune deck 1→0 and board runes 24→25, adding an exhausted Body Rune. Mobilize moved to Trash, its pending preview exited, and decision ownership returned to Player 1 without an extra resolution choice. [Resolved state](./concepts/mobilize-channel-resolved.png). Draw fallback and Hextech Ray browser completion remain open.

The ten spell/focus tests, three adapter privacy/projection tests and Riftbound app type check passed. Adding the package export required restarting this checkout's preview because its resolver cached the old export map. The pre-restart dynamic-import error is recorded separately from the successful run. The temporary canvas fallback during scene/seat mount disappeared after creation; it was not a persistent rendering failure.

### Declared targets and completed spell branches

Browser validation exposed a missing hosted target connection: the pending payload contained the source but omitted declared targets. It now carries only viewer-visible target IDs (including public battlefields). Both automated paths feed those references to the existing shared `TargetingOverlay`. That renderer supports external portal anchors, static history styling and edge endpoints, while its existing consumers retain their defaults. The spell connection stays behind the raised source, has no damage preview, and disappears with the engine-owned pending item.

Mobilize's draw branch completed in the browser: deck 1→0, hand 0→1, no rune added, no extra resolution choice, and the opponent saw only the arriving card back. Hextech Ray offered the battlefield Mega-Mech rather than the base copy, showed its persistent declared-target line, retained it through priority handoff, and resolved with 3 marked damage on that unit. Pending focus then exited. At 390×844 the source and connection remained on the board, and the scrollable decision panel's pass/confirm controls completed the response flow. [Desktop target connection](./concepts/hextech-ray-target-connected.png), [mobile response](./concepts/hextech-ray-response-mobile.png), [concealed draw result](./concepts/mobilize-draw-resolved.png). These are local engine-plus-presentation checks, not hosted transport or subjective audio acceptance.

Validation: four adapter projection/privacy cases passed. The shared UI script ran its complete suite (70 files, 446 cases), including external-anchor rendering without a spotlight and edge endpoints. App and adapter type checks passed after correcting version fields in the privacy test fixture. Mobile landscape and broader named-spell acceptance remain open.

### Counter-family checkpoint — 4 November 2026

The common counter recipe now closes a neutral outline across the public source, with one `effect.counter` cutoff at closure. Its two 120 ms base beats follow the shared speed scale (84 ms each at normal). Reduced motion uses opacity only; instant mode retains the cue without motion. No card-specific asset is introduced. Automated capture prefers the raised pending source, otherwise its public board anchor; an unavailable source retains the existing audio fallback. Counter feedback is excluded from destination-arrival feedback so it cannot incorrectly close over the discard pile after landing.

Focused validation: shared motion timing/cancellation tests, automated source/privacy capture, arrival ownership, and an engine-driven Not So Fast counter of a damage spell. The latter produces exactly one counter recipe and no damage recipe, preserving the target's Might. The action preview was exercised in slow, reduced, and instant modes and settled without damage contacts. [Preview evidence](./concepts/counter-base-verification.png) records the settled instant-mode result, not the animated frames. App Riftbound and shared presentation type checks pass. Native stacked-counter browser positioning and audible output quality remain unverified; this checkpoint does not establish complete hosted acceptance.

### Shuffle-family checkpoint — 4 November 2026

Accepted automated-board shuffle corrections now emit a public `shuffled` observation identifying only the player and main/rune deck. They do not publish card IDs or order, change priority, or fire gameplay triggers. Both viewer projection and the presentation schema retain this pile reference. The action mapper selects the existing shared shuffle recipe, and feedback measures the pile itself instead of requiring a face-up card. A missing pile uses the existing one-cue fallback. Recycle and mulligan subset randomization still do not claim a whole-deck shuffle.

Validation: 34 engine correction tests, six adapter projection cases (including both players and spectator shuffle privacy), and 26 action/capture/presentation-hook cases passed. Engine, adapter and Riftbound app type checks pass; the engine bundle was rebuilt. Stale ignored `.d.ts` files alongside engine source were shadowing current declarations; removing those generated files and rebuilding fixed the consumer type errors. No tracked declaration files were removed.

Browser: the public-snapshot fixture exercised main and rune-deck shuffles, then repeated the main-deck action at 390×844. Each action produced one `deck.shuffle` request and playback start, with measured request-to-start delays of approximately 23–39 ms. This is callback evidence, not captured audible-output certification. [Board trace](./concepts/shuffle-board-verification.png). The native correction-to-event path is covered by engine/adapter tests, while the browser uses controlled viewer snapshots.

**Open layout defect found during this check:** the elevated pending card overlaps the opponent rune-deck anchor on the fixture's desktop and mobile layouts. Feedback is correctly anchored but can be occluded. The pending lane needs reserved clearance from resource piles and targetable cards while retaining its higher scene layer. Do not count rune-deck visual acceptance as complete until that overlap is resolved and checked with actual targets.


### Pending-lane clearance checkpoint — 4 November 2026

Automated table surfaces now reserve a stable right-side lane using the existing shared viewport shell's tabletop class extension. The board, its targetable zones, hands and resource piles lay out inside the remaining width; the raised pending card uses the reserved space. The lane remains allocated between spells, avoiding a board shift when priority changes or a spell resolves. Opponent-controlled sources use the upper portion and local sources the lower portion. Target connections still originate at the actual pending card edge and point into the board. Manual mode does not receive this inset.

Browser validation covered the public-snapshot shuffle fixture at desktop and 390×844, then an engine-driven Hextech Ray play, both priority passes, and resolution. The pending card stayed outside the clipped playfield and disappeared after resolution; response controls remained usable. At 390 px, the board occupies x=0–310 and the pending card x=318–382. At 897 px with the fixture's decision rail, the board ends at x≈478 and the pending card starts at x≈486. Manual mode retained its full 1440 px board width and no reserved-lane class. [Desktop pending target and response](./concepts/pending-lane-desktop.png), [mobile clearance](./concepts/pending-lane-mobile.png). The prior pending/rune-deck overlap is resolved.

This layout uses more horizontal space for a stable, unobstructed pending card. Crowded-board usability, pending-card tap inspection, mobile landscape, and the broader acceptance items are still open. Riftbound type checking and diff whitespace validation pass. This presentation-only change was checked in the browser; no new application test suite was needed.

### Pending-card inspection checkpoint (2026-11-05)

Shared pending resolution cards now accept an optional inspection action. Only the active public card exposes a native button; retained anchors, hidden faces, and exiting cards remain inert. Automated Riftbound uses the existing detail panel in a typed read-only mode without manual action controls. Enter opens details, Escape closes them, and focus returns to the pending card if it remains mounted.

Validation: eight focused shared-component tests and the Riftbound type check passed. The local hosted-presentation fixture verified Hextech Ray keyboard activation, Escape/focus restoration, pointer activation, and desktop layout. This is local presentation evidence, not hosted transport proof. Mobile/touch validation remains pending.

### Inspection rotation recovery (2026-11-05)

The narrow-screen browser pass found that portaled card inspection covered the existing rotate-to-portrait notice. Board and portaled surfaces now share Riftbound's orientation predicate: inspection temporarily hides in unsupported landscape, and the pending-card plane becomes inert. Returning upright restores the open inspection. Its original focus-return target survives rotation, so Escape still returns focus to the pending spell.

Verified in the local public-snapshot fixture at 390×844 and 844×390: pointer opening, close/reopen, rotation suspension, restored details, and Escape focus return. Four decision-panel tests and Riftbound type checking passed. [Rotation clearance](./concepts/inspection-rotation-clearance.png). These are responsive browser checks, not physical touch-device or hosted-transport acceptance. Landscape play itself remains unavailable under the existing game policy.

### Cross-game shared-renderer verification (2026-11-05)

Grand Archive and Alpha Clash already consume `DamageStrikeOverlay` and the shared sound service. A new Grand Archive integration test retains the real shared renderer: confirmed simultaneous damage produces opacity-only feedback in reduced motion and one grouped `combat.hit`; mute suppresses playback, and an unchanged committed snapshot neither replays audio nor leaves an overlay behind. This complements the existing mapper/reset tests, which substitute the renderer.

Validation: two new integration cases, 16 existing Grand Archive/Alpha Clash/shared sound-service cases, and eight shared damage-speed/audio-ownership cases passed. No application runtime or game rules changed in this checkpoint. Alpha Clash and Grand Archive's local presentation preferences currently expose sound and reduced motion, not a speed selector; their legacy damage timing remains unchanged. The new renderer's explicit speed/instant contract is used by automated Riftbound and covered separately.

Current release limits: pending-card inspection and rotation recovery are now implemented and locally verified. Unsupported phone landscape still shows the existing orientation notice, so this is recovery evidence rather than landscape gameplay acceptance. Full hosted transport, audible recording/impact-offset review, crowded-board checks, remaining named-spell/compound scenarios, and the external five-person decision-clarity study remain unproven. The physical-device and user-study gates require evidence beyond local component tests. The draft is not release-certified.

### Compound-spell event coverage and playback ordering gap (2026-11-05)

Twelve engine-backed presentation tests pass, including five new cases: lethal/nonlethal Disintegrate, Get Excited with/without a discardable card, and Progress Day. Disintegrate maps damage then actual destruction, with its conditional draw in a separate resolution. Get Excited has no hit while awaiting its discard decision or when the hand is empty; the accepted choice maps discard before damage. Progress Day retains four unique draw event IDs, each associated with a projected hand arrival. Opponent contacts use concealed slot IDs and never disclose drawn engine card IDs.

**Open playback defect:** `useHostedPresentation` releases every transfer only after its damage overlay completes. That preserves damage-before-destruction, but reverses a compound action whose transfer precedes damage (Get Excited's discard). The engine/mapping tests above prove semantic order, not presentation order. The local automated hook also holds the pre-impact board and needs the same ordering audit. Resolve this with ordered presentation stages shared by both consumers: pre-impact transfers, confirmed impact, then post-impact transfers. Preserve contact-owned audio, hidden-information projection, cancellation/resync behavior, and input availability. Do not count compound visual acceptance as passed until that path is implemented and exercised.

### Pre-impact transfer staging (2026-11-05)

Both automated presentation hooks now stage accepted pre-impact transfers before starting damage. A game-independent `TransferSettlement` waits for each participating renderer's readiness and actual contacts, including early arrivals and unmeasured/instant fallback; cancellation prevents later advancement. A Riftbound cosmetic projection moves the relevant cards while retaining the target's pre-hit state. Opponent discards remove an anonymous hand slot and introduce only the now-public discarded card. Pre-stage contacts own their audio and are excluded from the post-impact batch, preventing duplicate discard sounds.

The Get Excited decision scene now exercises this through native engine actions. Browser observation showed Vengeance travelling out of hand while Mega-Mech had no marked damage, then the settled board showed four damage and two cards in Trash. [Settled result](./concepts/get-excited-sequence-result.png). The screenshot records the final state; intermediate ordering was observed during interaction and is also covered by contact-driven hook assertions. The preview initially retained a stale package export map; exporting the helper through the existing effects entry point restored loading without bypassing checks.

Validation: 32 focused application cases passed, one existing SSR case skipped; three shared settlement tests passed. Riftbound type checking passed. Hosted-hook cases prove discard-before-hit audio and cancellation on resync. Both viewer projections preserve the old board and concealed-hand boundary. This fixes the documented Get Excited ordering path; arbitrary interleaving of multiple impacts and repeated movement of the same card still needs broader staging/acceptance coverage. Local fixture evidence is not hosted transport or audible-recording certification.

### Main synchronization and pre-impact interruption (2026-11-05)

Integrated origin/main at `3283b5676a`, including the newer opening/sideboard flow and anonymous opponent-card back handling. The sole conflict consisted of independently appended card-flight tests; both tests are retained. Updated the page integration test to the new `Confirm deck` label.

Added two local-practice hook cases reached from the native Get Excited discard decision. During the pre-hit transfer, normal decision input remains available. Both reset and a subsequent valid end-turn decision abort the old stage; a late discarded-card contact cannot revive the stale impact. The intermediate board retains the undamaged target until impact and does not mutate the committed state.

Focused validation after sync: 36 passing cases across card flights, preparation flow, pre-impact projections, hosted presentation, and local presentation (one inherited SSR skip). Riftbound type checking passed after explicitly typing the test match fixture. No browser recheck of the newly merged opening/sideboard visuals was performed in this checkpoint; those changes belong to the merged upstream work.

### Corrected spell inventory audit (2026-11-05)

The display-catalog filter concealed seven actual Radiance spells and included Coalesced Energy, a unit. The matrix now covers all 271 canonical spells in the corrected gameplay inventory (222 regular, 49 signature). Added shared-only plans for Rally for War, Consult the Heavens, Command: Attack, Improvised Projectile, Supernova, An Offer You Can't Refuse, and Burn Away; moved Coalesced Energy to the exclusion list. Historical checkpoint counts above describe the older 265-row version.

`bun scripts/check-riftbound-spell-matrix.ts` from this workspace initially reported all eight discrepancies and now passes with zero missing, extra, or duplicate rows and no unknown recipe names. Its source is the corrected gameplay inventory, not the stale display type. This is inventory/recipe-name evidence, not complete event coverage or visual acceptance for each spell. No game rules or catalog data changed.


### Shared audio load-failure isolation

A missing sound-pack recording previously rejected the shared pack readiness promise, preventing otherwise-loaded action sounds from playing. Each failed recording now falls back to its existing generated recipe. A late failure from a superseded pack cannot populate the new pack or replay its queued cues. This change is shared by all consumers of the sound service and introduces no new cue or asset.

Focused sound-service tests cover a failed shuffle recording while a damage cue is queued, continued damage playback afterward, and a pack switch before old loading failures arrive. These are loading, playback-request, and cancellation checks with mocked audio; they do not establish audible quality or recorded impact timing.


### Crowded automated board check

Added a native-engine decision fixture with 24 units (eight per battlefield and four per base), 47 remaining runes, and seven/eight-card hands around a pending Hextech Ray. It uses legal public play and priority actions; opposing units occupy different battlefields so setup does not begin with unresolved combat.

At 1280×720 and 390×844 the pending source remains outside the playfield. On the narrow view, the eight-card battlefield inspection opens a scrollable two-column gallery; both priority passes and confirmations complete, the raised source clears after resolution, and the decision returns to Player 1. The resource breakdown opens with all six domain totals.

This pass found resource badges clipped by the outer board edges. Their layout now anchors the badge edge to the rune-deck edge and grows inward, keeping both ready/total values visible. The fix applies to the common resource widget used by Manual and Automated. [Desktop evidence](./concepts/crowded-spell-desktop.png) and [mobile evidence](./concepts/crowded-spell-mobile.png) show the corrected pending layout. Dense cards still use the existing inspection/gallery path; this is responsive local-fixture evidence, not physical touch-device, target-selection, or hosted transport certification.


### Same-card pre-impact pose correction

The pre-impact stage previously copied moved/oriented cards from the final snapshot, which could display damage or removal before the hit. It now reconstructs accepted movement/recall destinations and ready/exhaust rotation from public events while retaining the previously visible card state. A card that moves and then dies stays at the intermediate destination until impact. Transfer ownership is computed against that intermediate board, so board-to-board motion does not accidentally use the final trash-flight renderer. Orientation preserves existing row order.

Focused projection cases cover movement followed by nonlethal/lethal damage and exhaust → damage → ready. Local and hosted presentation-hook regressions also pass. This is deterministic state/contact evidence; browser playback of these particular combinations, arbitrary interleaving between multiple impacts, and repeated movement stages remain open.


### Hosted movement destination contract

The integration audit found that hosted presentation stripped movement destinations even though local engine events contained them. The viewer contract now retains typed base/battlefield locations for visible moved/recalled cards, and the adapter forwards only bases or battlefields present in the public game view. Concealed movement events remain filtered, unrelated events receive no location, and sequence cursors remain unchanged.

Eight adapter tests and 15 consumer projection/hosted-hook tests pass, alongside adapter and Riftbound application type checks. The same-card movement tests now pass events through the real hosted schema before building the intermediate board. This closes the schema-boundary gap; full hosted transport and rendered same-card sequencing still require separate evidence.


### Rendered move → hit → removal verification

The new public-snapshot fixture action exposed a browser-only ordering failure: the canvas fallback content mounted alongside working WebGL and reported an empty contact list, releasing pre-impact movement immediately. The fallback is now presentation-only; the arena's actual scene/context-loss state owns availability. A regression test renders fallback children as the real canvas does and verifies they cannot release visible board contacts.

At slow speed the corrected browser trace records board movement settling at 21215.4 ms, its cue request at 21215.7 ms, impact beginning at 21241.2 ms, impact settling at 22016.0 ms, and the trash flight starting at 22118.3 ms. The move, hit, and removal each request exactly one cue. Howler start callbacks follow their requests by about 22, 26, and 30 ms respectively; these are playback callbacks, not a captured audible waveform or subjective quality review. The previous trace started impact before board movement had even started.

[Saved trace](./concepts/move-hit-remove-trace.json) and [settled board](./concepts/move-hit-remove-result.png) document the local renderer result. Three arena tests and 19 focused arrival/projection/hosted-hook tests pass, with the Riftbound type check. Normal speed was restored after the browser check. This verifies this same-card sequence through the hosted presentation hook using local public snapshots; it does not certify network transport or arbitrary multi-impact interleaving.


### Browser interruption, animation-off, and mute acceptance

The same move → hit → removal fixture was exercised at slow speed with a resync during active movement. Its trace contains only movement started/released, about 266 ms apart; no impact, trash flight, or sound request followed. The authoritative final snapshot appeared immediately. [Resync trace](./concepts/move-hit-resync-trace.json).

With animation speed Off, the sequence settled without an active movement flight, and move/hit/removal each requested one cue in order over about 49 ms. The pending card cleared and the trash contained the unit. Howler start callbacks were later than the requests (about 45–94 ms), so this instant-mode run does not prove the proposed ≤50 ms audible-offset gate. [Off trace](./concepts/move-hit-off-trace.json).

With volume zero and animation Off, all three cue requests were suppressed as muted, with no playback request or start callback; the board still settled. [Muted trace](./concepts/move-hit-muted-trace.json) and [settled result](./concepts/move-hit-muted-result.png). The original volume 75 and Normal speed were restored and visibly verified. These are real-browser local public-snapshot checks of the production hosted hook, not network reconnect or physical audio capture. No product changes were needed in this checkpoint.


### Audio timing measurement correction

Inspection of the installed Howler 2.2.4 implementation shows WebAudio's buffer source starts before the play notification is scheduled through two zero-delay timers. Therefore request-to-`started` diagnostic time measures callback delivery, not actual audible onset; the instant-mode 45–94 ms trace neither proves nor disproves the audible-offset gate. Physical/output capture remains required for that claim.

The shared diagnostic listener previously subscribed without a playback ID. Concurrent cues using the same cached asset could all receive the first voice's start notification. It now filters by the ID returned by `play()`, removes its listeners after the matching start/error, and labels the measurement `timingSource: howler-callback`. A regression test delivers one voice's notification to both listeners and verifies that the second cue is not reported until its own ID arrives. This improves evidence attribution without changing assets, playback scheduling, or cue semantics.


### Native counter-chain browser acceptance

Added a decision scene reached through public engine actions: Player 1 casts Punch First at Vanguard Sergeant, then Player 2 responds with Not So Fast. In the browser, the raised source remains Not So Fast while priority passes from Player 2 to Player 1. The response list preserves both chain entries in resolution order. Both passes/confirmations resolve the counter, put one spell into each trash, clear pending focus, and retain the ready four-Might target. The browser session observed no damage. Separately, `spell-action-presentation.test.ts` checks the native counter scenario emits a counter cue, no damage recipe, and leaves the target at four Might; the scene inventory test checks construction and executable choices only.

At 390×844, the raised counter stays clear of the playfield and its inspection opens the correct read-only card details. [Priority handoff](./concepts/counter-chain-response.png), [resolved board](./concepts/counter-chain-resolved.png), and [mobile source](./concepts/counter-chain-mobile.png). This closes native two-spell counter-chain source/decision positioning for this case; it does not certify counter-on-counter chains or captured audio output.

### Publication checkpoint: simultaneous damage groups

The automated engine now labels damage applications with a public batch identifier, including split damage and combat. The adapter preserves it and the shared impact renderer presents targets in the same batch together with one impact cue; distinct batches remain sequential. Legacy events without a batch retain their existing sequential behavior. This is shared presentation metadata, with no card-specific motion or sound assets.

Validation: 58 focused engine tests, eight adapter tests, 28 consumer tests, and eight shared damage renderer tests passed. Engine, adapter, shared renderer and Riftbound application type checks cover the changed boundary. The new grouping has not yet received browser or audible-output acceptance; existing browser evidence covers earlier presentation changes. This publication is a review checkpoint, not release certification.

### Native split-damage browser evidence

The existing Split damage decision scene was exercised through Confirm action against the native engine and production hosted-presentation hook. Volibear's two Mega-Mech targets finish with 1 and 4 damage, the raised source clears, and the player receives showdown focus. The browser audio diagnostic log contains exactly one playback request and one start callback for that resolution. Saved evidence: [resolved board](concepts/split-damage-result.png) and [audio log](concepts/split-damage-audio-log.json).

This verifies native multi-target settlement and one playback voice in the browser. The log serializes the payload as Object, so it does not independently identify the cue. Equal visual delays and cue identity remain covered by focused renderer/consumer tests; frame-level synchronization and actual audio-output timing are not established by the screenshot or callback log.

### Stacked Deck private choice and consistent draft initialization

The native inspection scene exposed a difference between standalone decision controls and the automated board: standalone controls cloned the first suggested action, preselecting a card. They now reuse the automated board's initial prompt draft, leaving card choices empty until the player chooses. Confirmation remains disabled for an incomplete required choice. Other editable prompt defaults retain their fallback.

Browser verification: the caster starts with zero selected cards, changes Playful Phantom to Watchful Sentry without committing, and confirms Watchful Sentry into hand. During the pending choice, switching to the opponent shows the public raised Stacked Deck source and waiting owner cue but none of the three inspected names. The source clears after resolution. Saved [selection](concepts/stacked-deck-choice.png), [opponent](concepts/stacked-deck-opponent.png), and [resolved](concepts/stacked-deck-resolved.png) screenshots.

Validation: 30 decision-control/scene tests and Riftbound type check pass. The scene-wide test now correctly expects Player 2 to own the previously added counter-chain response. These checks cover the local native decision fixture, not network transport or a physical touch device.

### Lost to the Sands, Challenge, and complete damage batch boundaries

Added native decision scenes for Lost to the Sands (both damage and gear-removal modes) and Challenge (friendly/enemy targets). Both Sands branches were played through automatic payment and each player's priority window in the browser. Damage mode leaves four damage on Mega-Mech; removal mode puts Orb of Regret into trash without damaging Mega-Mech. The raised public spell remains available through response handoff and clears after resolution. Saved [damage result](concepts/lost-sands-damage.png) and [removal result](concepts/lost-sands-removal.png).

Challenge exposed missing shared batch metadata on the engine's existing fight application. Both fight hits and all groups within damageTogether now receive one batch identifier; their damage calculations and rules remain unchanged. Regression assertions cover Challenge and Crescent Strike through native public actions. The Challenge browser scene displayed both damage numbers together, then removed Vanguard Sergeant and retained Mega-Mech with four damage. Saved [Challenge result](concepts/challenge-resolved.png).

Validation: 32 engine tests, 42 simulator scene/presentation tests, engine and Riftbound application type checks passed. The browser fixture verifies native outcomes, response handoff and shared presentation. It uses the standalone decision panel, so it does not certify every production board gesture or stale-command path; real hosted delivery and output-level audio timing remain open.

### Ordered impacts with intermediate public movement

Native practice and accepted hosted snapshots now share an ordered stage player for public movement/recall/ready/exhaust events between damage applications. Each stage preserves the card's intermediate position and already-applied damage counters. Movement uses the existing contact barrier and action-owned sound; the next impact waits for settlement and remeasures the current board. Stage cancellation prevents delayed callbacks from reviving later impacts. Transfers with no measurable contacts finish without waiting indefinitely.

The local public-snapshot fixture now includes hit → move → hit → return → hit. Browser trace verifies three impact starts/settlements, two completed movements, and the cue request order combat.hit → card.move → combat.hit → card.move → combat.hit. First movement settled at 19977.2 ms before the next impact began at 20012.5 ms; return settled at 20810.5 ms before the final impact began at 20841.4 ms. The card finishes at its original base with three damage. Saved [trace](concepts/interleaved-impact-trace.json) and [result](concepts/interleaved-impact-result.png). This deliberately synthetic public-snapshot case tests presentation ordering, not card legality.

Validation: 29 focused planner, contact, native-hook and hosted-hook tests passed; one pre-existing SSR test remains skipped. Riftbound type check passes. The new stage hook is used by both native and hosted presentation; browser evidence covers the local hosted-snapshot fixture. Other interleaved effect families, private-zone transitions, and re-entering card incarnations remain separate work; neither this trace nor Howler callbacks certify audible-output timing or real network delivery.

### Ordered stat, healing, and status feedback between hits

The stage player now uses the existing shared ActionFeedbackOverlay for buffs/debuffs, healing, stun, empowerment and removal of empowerment between damage applications. Intermediate card counters and Might are projected from accepted events; Buff tokens and the resulting Might delta are reconciled so the total is not counted twice. Stage-owned events are removed from end-of-batch and arrival feedback to prevent duplicate sounds. No per-card assets or additional sound family were added.

The local snapshot fixture exercises hit → buff → hit → heal → stun → hit. Browser evidence contains exactly six cue requests in that order: combat.hit, stat.increase, combat.hit, life.gain, status.apply, combat.hit. Each stage settles before the next begins. Final projection shows one Buff, stun, and two damage. Saved [trace](concepts/interleaved-stat-trace.json) and [result](concepts/interleaved-stat-result.png). The fixture is a deliberate presentation event stream, not a card-rules scenario.

Validation: 31 focused planner/contact/native-hook/hosted-hook tests passed, one existing SSR test skipped, and Riftbound type check passed. Tests additionally cover negative Might deltas and empowerment removal. Private-zone transitions, relation changes and re-entering incarnations remain outside this checkpoint; full hosted and audible-output acceptance remain open.

### Review follow-up: pre-hit stats and controlled-card rows

Synced with origin/main at 239a5b639a (staging infrastructure changes); the merge required no presentation conflict resolution. The ordered planner now also handles stats/status before the first hit and repeated pre-hit movement that returns to the original position. These paths previously used the simpler prefix reconstruction and could show stale Might/status at impact. Native, hosted and intermediate projections now key zone order using actual card location, preserving destination-row order when controller/location differs from ownership.

Browser verification of move → buff → stun → hit found and fixed a duplicate arrival buff cue: the ordered stage now owns both raw Buff/reduction events and their canonical Might-change event. The final trace contains only card.move, stat.increase, status.apply, combat.hit, in order. Saved [trace](concepts/pre-hit-stat-trace.json) and [result](concepts/pre-hit-stat-result.png).

Validation after merge: 37 focused projection, stage and native/hosted-hook tests passed, one existing SSR test skipped, and Riftbound type check passed. The projection test covers both viewers and both native/hosted surfaces for an opponent-owned controlled card. Review items concerning audio fallback profile and genuine WebGL creation failure still require investigation; earlier damage-group and counter-scene findings are already addressed in subsequent commits.

### Continuous spell-inventory gate

`pnpm run check:spell-matrix` now runs first in the workspace `check`, which the agnostic CI checks job invokes. It validates all 271 canonical spell rows, shared recipe names, total/regular/signature counts, and per-set counts. Canonical IDs are read from the row's ID field without imposing the current numeric ID shape. The gameplay inventory import already rejects official printings without a canonical definition.

Validation: the actual matrix passes; seven temporary mutated copies fail for missing rows, duplicate rows, unknown IDs, unknown recipes, incorrect total counts, incorrect regular/signature counts, and incorrect set counts. The CI workflow-to-workspace command path was inspected; the full workspace check was not rerun for this inventory-only change. This gate does not certify rendered spell behavior or audio timing.

### Ordered relation feedback checkpoint

The native/hosted stage planner now retains intermediate controller, attachment, and detachment changes before later hits. It updates row membership using the actual location, retains base placement when control changes, and avoids copying a later final relation backwards. The existing relation pulse uses the prior public anchor before revealing the new pose. Its event ID owns the cue so final feedback does not repeat it.

Local browser evidence (`concepts/interleaved-relation-trace.json` and `concepts/interleaved-relation-result.png`) verifies hit → control change → hit → control restore → hit: three hit cues, two relation cues, three final damage, and the original controller restored. Focused projection tests cover base/battlefield control changes and attach/detach intermediate states; a hook test verifies the old anchor is held until relation feedback settles. Attachment browser transitions, private-zone/re-entry sequences, and real hosted/audio-output acceptance remain open.

### Attachment browser timing defect

The hosted snapshot fixture now includes public gear and a hit → attach → hit → detach → hit control. Browser playback retains three hit cues and two relation cues, with the gear detached and three damage at completion. However, `concepts/interleaved-attachment-trace.json` shows the second impact starting at 11210 ms before gear/unit pose movement begins at 11228 ms and settles at 11507 ms. The third impact has the same overlap after detachment. This is a confirmed sequencing defect, not acceptance: relation feedback needs a board-contact settlement stage before subsequent impact anchors are measured. The final screenshot alone does not prove intermediate impact alignment.

### Attachment timing repair

Relation playback now captures a silent board-contact settlement after its source pulse and before the next impact is measured. All public board cards are eligible contacts because attachment layout can reposition the host and its neighbours; the renderer reports which actually move. Aborting the sequence cancels the barrier and suppresses later impacts. Existing transfer settlement primitives own this wait; no timer or extra sound is introduced.

Thirteen ordered-plan/hook tests and the Riftbound type check pass. The repaired browser trace (`concepts/interleaved-attachment-fixed-trace.json`) shows attachment movement settling at 16710.7 ms before the second impact starts at 16737.1 ms, and detachment settling at 17960.7 ms before the third impact at 17988.7 ms. Exactly three hit and two relation cues remain. This supersedes the preceding timing defect for this local fixture; hosted transport, private-zone/re-entry sequences, and audible-output timing remain unverified.

### Native ordered-sequence integration coverage

The native `useAutomatedPresentation.begin` caller now has a focused hit → move → hit case using two projected engine-state frames. It verifies that the second impact is absent until board contact lands and that trailing final-snapshot contacts do not repeat the staged movement cue. A separate ordered-hook case verifies that unmeasurable relation poses release on an empty renderer-ready response without requiring a landing callback. These cases exercise caller integration and fallback settlement, not hosted transport. The two focused files pass 25 tests, with one existing SSR case skipped; Riftbound type checking passes.

### Destruction deduplication across re-entry

Action mapping now pairs the trash-transfer observation with its subsequent destruction within the same public lifecycle instead of suppressing every discard sharing that card ID anywhere in the batch. A play, return, recycle, banish, or another departure bounds that pairing. This preserves separate discard cues before and after a re-entry while retaining one destruction cue for the redundant discard/killed pair. Twenty focused action-mapping and ordered-plan tests plus Riftbound type checking pass. This fixes semantic cue suppression only; arbitrary intermediate private-zone/re-entry board reconstruction remains open.

### Engine-backed departure correction

Source inspection and lethal Disintegrate verification supersede the previous destruction-deduplication checkpoint: the engine's destruction path emits `killed`, while the separate discard instruction emits `discarded`. There is no redundant discard observation to infer from a shared card ID. The mapper now preserves both accepted instructions when supplied, removing the speculative pairing logic entirely. Existing one-cue-per-event ownership still prevents duplicate playback by multiple consumers. The engine-backed test checks that a lethal target emits only `killed` and maps to exactly one destruction action; constructed departure/re-entry tests retain every separate instruction. Twenty focused action/spell tests and Riftbound type checking pass. Full intermediate re-entry projection remains open.

### Repeated orientation before damage

Repeated ready/exhaust actions before the first hit now activate the same ordered stages as repeated movement. Previously the prefix projection retained only the final orientation and coupled both cues to one landing. The regression case retains 90° then 0° before impact. Fifteen focused ordered-sequence tests and Riftbound type checking pass. Browser evidence (`concepts/pre-hit-orientation-trace.json`) verifies exhaust settlement/cue, then ready settlement/cue, then impact, each exactly once. Full private-zone/re-entry, hosted transport, and audible-output acceptance remain open.

### Stat observation pairing boundaries

Buff/reduction observations are now paired with a resulting Might event only until another event involving that card interrupts the observation sequence. The action mapper and ordered projection share this pairing. Previously any Might event anywhere in a batch suppressed all raw stat cues for that card and could subtract an earlier independent Buff from a later Might delta. New regressions retain both stat cues across a hit and preserve Buff plus the later full Might delta. Focused action/ordered tests pass (23 cases), existing engine-backed spell tests also pass, and Riftbound type checking passes. This new compound path still needs browser acceptance; no new motion or sound recipe was added.

### Independent stat browser verification

The new local snapshot fixture exercises Buff → hit → independent Might gain → hit. `concepts/independent-stat-trace.json` records exactly stat.increase, combat.hit, stat.increase, combat.hit, with each feedback/impact settling before the next begins. The final screenshot shows Might 5 and two damage from the fixture's initial Might 2 plus Buff 1 and independent gain 2. The fixture type check passes. This closes local browser acceptance of the bounded stat-pairing path; hosted transport, full private-zone/re-entry reconstruction, and captured audible-output acceptance remain open.


### Consolidated regression run — 5 November 2026

At commit `84941e28e5`, the entire shared presentation package passes 43 tests across 12 files and its type check. The simulator's nine focused files pass 85 tests with one existing SSR case skipped: action mapping, ordered plans, native and hosted presentation hooks, feedback capture, engine-backed spells, pre-impact transfers, audio fallback, and canvas initialization. The Riftbound app type check also passes. These combined checks cover interactions between the recent sequencing, event ownership, audio fallback, and canvas changes. They do not establish real hosted delivery or captured audible output. PR #4558 is open and mergeable; automated review checks were still in progress when inspected.

### Viewer-aware return/re-entry defect pinned

Two explicit expected-failure cases in `pre-impact-transfers.test.ts` reproduce the remaining atomic-snapshot gap. Given public board → return to hand → later board re-entry with the same final board, the owner's intermediate card incorrectly stays in base and the opponent's intermediate anonymous hand slot is absent. Running these cases as ordinary tests confirmed the intended failures (base instead of hand, public card still present); they were restored to `it.fails` to label the defect explicitly. Seven existing cases pass and these two are expected failures, not acceptance. The transfer planner lacks viewer identity; the next repair must thread the authorized viewer from both callers and reconstruct the hand visit without exposing the opponent's card identity. This is presentation work; authoritative rules remain engine-owned.

### Viewer-aware intermediate return repair

Both native and hosted callers now pass the authorized viewer explicitly through ordered and pre-impact transfer planning. A confirmed non-token return constructs an intermediate hand card instead of copying the later final board pose. The owner sees its own card; the opponent receives an anonymous card back with no card identity or original entity ID. Multiple returns allocate distinct hand slots. Return events between impacts now activate ordered staging too.

The two pinned expected failures are ordinary passing tests, with a third multiple-return privacy case. Across the affected pre-impact, ordered, native-caller and hosted-caller files, 47 tests pass and one existing SSR case remains skipped; Riftbound type checking passes. This proves intermediate projection and caller wiring only. Browser transfer/landing, subsequent re-entry pose/counter reset, and broader private-zone sequences remain open; this checkpoint does not certify full re-entry playback.

### Return landing browser audit

Added local snapshot controls for owner return → hit another unit and opponent return → hit a unit. Owner return passes: its visible transfer settles at 8720.5 ms before impact starts at 8750 ms, with one movement and one hit cue. The final owner hand includes the returned card.

Opponent return remains defective: the anonymous `p2:hand:4` transfer starts at 9641.2 ms, after the next impact has already started at 9640.9 ms, and settles at 9981.4 ms. The contact still refers to the departed public ID, so it releases as unmeasurable instead of waiting for the anonymous arrival. The renderer also needs an explicit public-departure/anonymous-arrival association to retain the actual origin without exposing identity in the resulting hand. Traces/screenshots are `concepts/owner-return-*` and `concepts/opponent-return-*`. Fixture type checking passes. Opponent return landing is a confirmed open defect, not passing browser acceptance.

### Concealed-return contact repair

Intermediate return plans now map each public departure to its anonymous arrival in transient flight hints. The flight renderer uses that source to move/close the publicly visible card into the hand, while the projected hand entity retains no card identity. Contact settlement follows the anonymous destination ID; it no longer releases prematurely on the old public ID. Relation-only synthetic transfer plans provide an empty source map.

A focused contact test verifies the anonymous target, transient source mapping, no projected source entity, and exactly one movement cue only at landing. The repaired local browser trace (`concepts/opponent-return-fixed-trace.json`) records the closing flight settled at 23185.6 ms before impact starts at 23214.4 ms, with one movement and one hit cue. The final screenshot shows five concealed opponent hand cards. This supersedes the preceding concealed-return overlap finding for this fixture. Full later re-entry/reset and real hosted/audio-output acceptance remain open.

### Anonymous-slot consumption on re-entry

Ordered sequences now retain a transient return association and consume its anonymous hand slot when that card is publicly played again. The arrival's flight source is the old hand slot; the association never becomes part of the projected hidden card. Return/play before the first hit activates ordered stages. A regression checks slot removal, one public card, and the transient source mapping.

This closes the duplicate anonymous-slot projection gap only. An explicit expected-failure test shows the next defect: the re-entry arrival still copies later damage from the atomic final snapshot. That is not passing acceptance and needs an arrival-state reconstruction or authoritative intermediate presentation data before full re-entry playback can be certified. Browser re-entry validation remains open. Seventeen ordered tests and Riftbound type checking passed before adding the labelled damage regression.

### Authoritative public arrival values

The engine's public board-entry `played` event now records arrival damage, Buff, orientation, stun, empowerment count, and effective Might before later effects. This adds presentation metadata without changing rule execution. The hosted schema forwards it only for visible played cards and retains their public destination. Intermediate arrival projection uses those recorded values instead of later damage/status values from the final snapshot, while clearing a later attachment reference and retaining entry controller/location.

The previously expected re-entry damage failure is now an ordinary passing test using authoritative arrival metadata. An engine-backed play verifies emitted values; adapter tests verify visible forwarding and concealed/unrelated-event filtering. Thirty-three focused simulator tests and nine adapter tests pass, with engine/adapter/app type checks and an engine build. Browser re-entry validation remains open; older events lacking arrival metadata still cannot certify their full intermediate entry state. Full hosted/audio-output acceptance remains open. An accidental root check attempt stopped at an unavailable platform tool; validation was corrected to the owning packages without starting platform services.

### Return/re-entry browser checkpoint

A local snapshot control now supplies return → public play with authoritative arrival values → damage for the opponent's unit. `concepts/return-reentry-trace.json` shows the concealed return settled at 9023 ms, the re-entry flight starting at 9171 ms and settling at 9520.9 ms, then impact starting at 9548.9 ms. Cue requests are exactly card.move, card.play, combat.hit. The final screenshot has one exhausted re-entered unit with one damage; the DOM reports four opponent hand cards, so the transient fifth slot is consumed. Fixture type checking passes.

This verifies local flight/contact ordering and final state. The zero-damage arrival value is asserted by the projection regression; the final screenshot alone does not verify a transient damage badge. Real hosted event delivery/filtering, older events without arrival metadata, other private-zone/re-entry patterns, and captured audible-output acceptance remain open.

### Public return filtering at the hosted boundary

Final visibility alone dropped a return event as soon as an opponent's board card entered a concealed hand. The engine now marks returns departing board, trash, banished, or chain as public departures. The adapter retains the public departure's entity reference even when final visibility conceals it, without forwarding a card definition/identity or allowing unrelated hidden observations. Returns from private zones without this engine authorization remain omitted.

An actual Rebuke play verifies the target ends hidden in the opponent's hand while its public returned event survives schema projection. A privacy regression rejects a concealed return lacking public-departure authorization. Eleven adapter tests and 21 affected simulator tests pass, plus engine/adapter/app types, engine build, and focused adapter lint. This repairs the local projection contract; real network delivery/recovery and broader hidden-zone origins still need acceptance.

### Cross-game queued-audio guard

Alpha Clash and Grand Archive now share `usePresentationAudio`, which checks current mute preference, document visibility, mounted lifetime, and caller-supplied action validity when a deferred cue actually starts. Alpha Clash also rejects cues from a strike that has already ended or been replaced. Grand Archive retains its reset/active-strike guards while removing duplicated preference/lifetime logic. The same hook is available to other consumers through the shared audio export.

Ten focused audio/Alpha Clash/Grand Archive tests pass, including a settings-object replacement after queuing, mute, hidden page, invalidated action, and unmount. Shared presentation type checking and focused lint pass. Full simulator type checking was attempted but cannot pass in this checkout: linked game dependencies are missing and diagnostics span unrelated game packages. No all-game type or audible-output acceptance is claimed. The cross-game audit also found Lorcana retains its own sound service; broader consumer consolidation remains open.

### Framework-independent audio encoding reuse

Lorcana's Svelte sound service and the shared presentation sound service now import one PCM/WAV encoder from `@tcg/simulator-runtime/audio`, a dependency both already use. This removes two copies of encoding code without moving game cue definitions into the runtime or importing React into the Svelte service. The runtime module has a minimal buffer contract and no UI-framework dependency.

The WAV header/interleaving/clipping test passes; six mono/stereo/sample-rate cases are byte-identical to the original Lorcana encoder. Thirteen shared sound-service tests, runtime types, and presentation types pass. Lorcana's simulator dependencies are not installed in this checkout, so its full simulator type/build and audible-output checks remain unverified. This shares codec maintenance; it does not complete Lorcana's motion/audio lifecycle integration or the broader all-game rollout.

### Lorcana sound-service lifecycle validation

Lorcana now owns a focused `bun run test:audio` command with an explicit no-app-preload configuration. Two lifecycle tests mock Web Audio, the encoder boundary, and Howler: all 22 recipes must finish rendering, mute suppresses playback, disposal unloads generated cues, and render promises completed after disposal cannot populate playback state. This is separate from the earlier real-code WAV byte-equivalence checks.

Both focused lifecycle tests pass from the owning package. The standard app-preloaded runner cannot load in this checkout because Lorcana dependencies (including logging) are absent. Full simulator type/build, browser playback, and audible output remain unverified. No production audio behavior changed in this checkpoint.

### Framework-independent delayed cue scheduler

Cyberpunk's effect-audio wrapper now delegates timers, generation cancellation, disposal, and deferred-asset validity guards to `createAudioCueScheduler` in the shared runtime audio export. Game cue mapping remains local. The scheduler rechecks enabled state at the scheduled beat and provides the playback service a live guard, preventing cancelled or muted cues from starting after an asset finishes loading. It has no React/Svelte or engine dependency.

Three runtime codec/scheduler tests, two Cyberpunk wrapper tests, and two Lorcana focused lifecycle tests pass. Runtime type checking and focused lint pass. This is timer/guard and consumer-boundary evidence with mocked playback; audible output and full simulator checks remain separate acceptance work.

### Equal-version recovery cancellation

The hosted presentation hook now treats an equal-version update as a duplicate only when seats and the presentation cursor also match. Previously its early return bypassed recovery checks and left old transfer audio active after an equal-version seat change or cursor reset. Three regressions compare an ordinary duplicate (continues and sounds once) with seat/cursor changes (abort and suppress the stale landing cue). All 13 hosted-hook tests, Riftbound type checking, and focused lint pass.

The local platform transport path was investigated: its Redis-backed runtime integration and browser/gateway flow require the repository Docker launcher. Docker is absent from the shell and the usual Docker Desktop/Homebrew/local binary paths in this environment. No platform services were started and no hosted network/recovery proof is claimed. Consumer recovery behavior above is tested locally; real transport remains an explicit environment-dependent acceptance gap.

### Explicit public reveal projection

The hosted adapter now retains explicit engine `revealed` events and their public card identity even when the card is concealed in the final snapshot. The event schema accepts `cardId` for that reveal; the adapter does not forward it for private draw/inspection observations. This preserves public reveal evidence without exposing the other cards in an opponent's final hand. No new rule behavior is inferred from the final zone.

Twelve adapter tests, 16 existing engine reveal/inspection tests, and 20 affected simulator tests pass, with adapter/app types and focused lint. The adapter regression covers both opponent and spectator views and verifies the unrelated hand identity remains absent. This is a projection repair, not complete transient-reveal UI acceptance: hidden-origin departure face reconstruction and its browser checks remain open. Real hosted transport is still unavailable locally without Docker, and captured audible output remains unverified.

### Post-merge review corrections

The fix for PR #4558 pairs raw stat observations in either engine emission order and uses canonical observed Might totals for intermediate projection, including clamped baselines. This supersedes the earlier "independent stat gain" interpretation: `mightChanged.amount` is a net delta since the previous engine observation and can include an earlier Buff even across a hit. The corrected browser fixture finishes at Might 4, not 5; [updated screenshot](./concepts/review-followup-might.png).

Mixed draw/return prefixes reserve distinct destinations in event order and retain final hand-slot order. The inventory gate resolves all spell printings and tests correction inconsistencies. Champion/legend returns are public departures, the fixture guards its return source, and six original-encoder golden hashes are now checked in with samples and provenance. Focused validation: 82 simulator tests pass with one existing SSR skip; two engine metadata tests, two inventory regressions, the 271-spell gate, two WAV tests, affected types, engine build, and focused lint pass. Real hosted transport and audible output remain outside this local evidence.
