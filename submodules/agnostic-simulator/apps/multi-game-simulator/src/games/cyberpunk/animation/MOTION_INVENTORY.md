# Cyberpunk simulator motion inventory

This inventory separates authoritative game-action motion from persistent UI feedback. The Three
integration owns the former; the latter remains CSS because it describes interactive state rather
than movement of game objects.

## Authoritative action motion

| Motion                        | Engine source              | Protocol step                    | Previous renderer                     | Current motion                                               |
| ----------------------------- | -------------------------- | -------------------------------- | ------------------------------------- | ------------------------------------------------------------ |
| Card play and zone move       | `cardMove`                 | `entityTransfer`                 | Motion DOM portal                     | Physical lift, arc, continuous size change, settle, shadow   |
| Draw and enter                | `cardEnter`                | `entityTransfer`                 | Motion DOM portal                     | 392 ms flights at normal speed, staggered by up to 350 ms    |
| Defeat, sell, discard, detach | `cardExit`                 | `entityTransfer`                 | Motion DOM portal and legacy sell CSS | Same physical grammar to the resolved destination            |
| Gear attach                   | `cardAttach`               | `entityTransfer`                 | Motion DOM portal                     | Lift and settle onto the host card                           |
| Reveal into a zone            | `cardReveal`               | `entityTransfer`                 | Motion DOM portal flip                | Three-timed travel with a synchronized two-sided card face   |
| Gig gain, return, and steal   | `gigMove`                  | `entityTransfer`                 | Motion DOM portal                     | Physical die lift and settle using the card-transition clock |
| Call Legend flip              | `legendReveal`             | `entityStateChange(face)`        | Motion DOM portal                     | Lift, smooth 3D flip, and settle                             |
| Spend and ready               | `entityStateChange`        | `entityStateChange(orientation)` | Native CSS rotation                   | 200 ms turn at normal speed, parallel with payment/draw      |
| Eddie and Gig value change    | `resourceFloat`            | `valueDelta`                     | Motion DOM text                       | Floating value label without a ring                          |
| Turn handoff                  | `phaseChange(turn)`        | `phaseChange`                    | Motion DOM banner                     | Three sweep with synchronized phase label                    |
| Ability and choice activation | `actionEmphasis`           | `emphasize(pulse)`               | None                                  | Visible pulse at the source card or zone                     |
| Effect targeting              | `effectTarget`             | `effect`                         | None                                  | Source-to-target cue without explanatory text                |
| Attack and blocker choice     | `combat`, `combatRedirect` | `combat`                         | Pending combat line                   | Attack line and blocker redirect cue                         |
| Deck shuffle                  | `randomization`            | `randomization(shuffle)`         | None                                  | Deck motion                                                  |
| Top-deck placement            | `actionEmphasis`           | `emphasize(pulse)`               | None                                  | Deck pulse                                                   |

`cardLand` and `gameResult` are not emitted as separate plan steps. Card movement already covers
the landing beat; the match result has its own UI. The pending combat line remains visible while a
player chooses a target, then the animation plan shows the committed attack or redirect.

## Signature card-effect FX (`CyberpunkCardEffectFxLayer`)

The overlay uses the start times from the compiled plan. Each label lasts at least one
shared feedback interval (560 ms at normal speed). The overlay does not block input.

| Event         | Trigger                                                       | Visual                                              | Cue from the selected sound pack   |
| ------------- | ------------------------------------------------------------- | --------------------------------------------------- | ---------------------------------- |
| Defeat        | An exit with the `card.destroy` cue                           | Red rim, glitch, shards and defeat label            | `card.destroy`                     |
| Cannot attack | A negative `emphasize` step for an entity                     | Target brackets, scan and label                     | `combat.block`                     |
| Go Solo       | A legend moves from `legendArea` to `field`                   | Light pillar, ring, sparks and label                | `card.play`                        |
| Board wipe    | Two or more defeats outside combat attributed to Adam Smasher | Flash, shockwave, caption and board shake at impact | `effect.trigger` then `combat.hit` |

A board wipe replaces the individual defeat sounds with one charge and one impact.
Other mass defeats keep their individual cues. The overlay skips cues that the shared
scheduler already plays. With animations off or reduced motion enabled, the shared
scheduler plays the grouped cues immediately and the overlay stays hidden.

## Persistent interaction and status feedback

These animations remain attached to DOM controls and status surfaces. Replacing them with a WebGL
scene would weaken focus, layout, or accessibility behavior without making game-object motion more
physical.

- Legal drop-zone pulses on deck, field, trash, Eddies, fixer, and Gig choices.
- Priority and pass-ready cues.
- Pending combat line flow and rival-target scan.
- Connection, reconnect, clock-warning, and loading indicators.
- Prompt progress dots, modal entry, and mobile field-scroll hints.
- Hover previews and inspector/result-panel entry.

## Renderer constraints

Card art is served from `cdn.tcg.online` without an `Access-Control-Allow-Origin` response header.
Browsers may display it in `<img>` elements but must reject uploading it into WebGL textures. The
Three layers therefore render depth effects and shadows in WebGL while a synchronized
two-sided DOM face carries the artwork. Both use the same wall clock and pose calculation.

## Reference validation

The [Choombattler Three validation report](../../../../../../docs/choombattler-three-validation.md)
records the live reference observations, simulator browser checks, sound timing, repairs, and remaining limits.
