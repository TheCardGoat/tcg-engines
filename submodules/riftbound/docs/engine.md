# Automated engine

`@tcg/riftbound-engine` is a deterministic, serializable two-player engine. It
accepts player decisions and automatically validates costs, timing, targeting,
zone changes, triggers, combat, and victory. It has no UI, network, filesystem,
clock, or unseeded randomness in its rules execution.

## API

```ts
import {
  createGame,
  applyAction,
  projectGame,
  suggestedActions,
  replayGame,
} from "@tcg/riftbound-engine";

const config = { players: [firstDeck, secondDeck], seed: 17 };
let state = createGame(config);
const result = applyAction(state, state.priority, { type: "mulligan", cards: [] });
if (result.ok) state = result.state;
else console.error(result.error);

// Authoritative state contains both players' secrets. Only send projections.
const firstPlayerView = projectGame(state, "p1");
const spectatorView = projectGame(state);
```

### Move log

`state.moveLog` holds one `MoveLogEntry` per accepted player action, written by
the reducer on each move's success path (`move-log.ts`) — entries are never
derived from the internal event stream, and rejected or suspended executions
append nothing until they complete. Each entry carries two pre-rendered
variants: `private`, projected only to the acting player (card names played
from hidden zones, exact costs, inspected cards), and `public`, shown to the
opponent and every spectator — it never names a card whose instance is still in
a hidden zone (`deck`, `runeDeck`, `hand`, `hidden`, `removed`). Consuming UIs
read `moveLog` off `projectGame(state, viewer)`, which keeps each entry's
`private` variant only for the acting player (`undefined` for everyone else,
including viewerless spectators). Decision actions that complete a play
(target choices, combat damage assignment) get their own entries; a cancelled
play logs `Took back` instead of claiming the card was played.

Battlefield attack/defend abilities are checked once when players gain those
designations, independently of each unit's designation (Core Rules 383.4.e–f).
Fortified Position can give any unit Shield 2 for that combat, with normal target
legality and Deflect costs. Combat-duration keyword grants are separate from
turn-long and permanent grants. They persist through the control/conquer window,
then expire together when combat ends (468.5–468.7), including grants on units
outside the battlefield. Reaver's Row may move one friendly unit there to base;
this preserves readiness and is a move, so movement triggers still apply.

Reckoner's Arena activates the conquer effects of units present at its location
when its hold trigger resolves. These become separate pending abilities with
their normal costs, optional decisions, and mode choices. Their non-conquer
conditions still apply. This does not create a conquer event, award another point,
or activate off-location units, legends, or trash observers (Core Rules 383.4.g).
An already-created draw ability can resolve after its unit leaves the battlefield.

Super Mega Death Rocket deals five damage to a unit. Its recovery ability is
active only in its owner's trash and triggers on that player's actual conquer.
The owner may discard a card as a cost when finalizing the trigger, then return
the same trash incarnation on resolution. The discard can create its own triggers;
a Rocket newly discarded as that cost does not trigger retroactively (385.2).

Movement events retain both origin and destination (Core Rules 449), and pending
triggers preserve that context through responses and serialization (359.3.f.3).
Back-Alley Bar creates a separate +1 Might trigger for each unit leaving it. Its
controller at the event controls that trigger, even if the battlefield loses
control afterward (190.6). The increase lasts through the current turn and follows
the same board incarnation; it does not apply to a returned or replayed card.

Stealthy Pursuer may follow a friendly unit that moved from its location. The
trigger remembers that move's destination, so later movement of the first unit
does not redirect the Pursuer. Following preserves readiness and does not require
Ganking. Movement restrictions still apply. A group completes its move before
trigger conditions are checked (383.2.c), including Flash's selected group. A
Pursuer already in that group does not trigger to follow it. Recalls and zone
changes do not count as moves.

Treasure Trove uses a `leaveBoard` trigger evaluated immediately before its board
incarnation changes zones (Core Rules 383.2.c.3). Killing or returning it creates a
separate draw-and-channel trigger controlled by its departing controller, even
when someone else owns the card. Discarding or recycling it from another zone
does not trigger it. The ability is not a Deathknell, and an empty Rune Deck does
not replace the failed channel with another draw.

Forge of the Future creates a Recruit at base when played. Its activated ability
chooses up to four Main Deck cards across both trashes, then kills itself as a
cost. It cannot target itself before that sacrifice. Resolution rechecks the
chosen incarnations and recycles surviving targets into their owners' decks as
one batch, with the activating player responsible for the recycling.

Target filters can combine shared restrictions with `oneOf` alternatives. Pack of
Wonders uses these to return another friendly unit, gear, or facedown card to its
owner's hand, including token removal and hidden-slot reuse. A facedown card stays
private while targeted, then its owner reveals it before it changes zones. Reveal events include its identity in all public projections.
All remaining facedown cards are also revealed when the game ends (Core Rules
422.4). Fading Memories targets either a unit at a battlefield or a gear. Its Temporary grant
survives turn end and movement, but clears when the card leaves the board. The
kill trigger occurs at the current controller's next Beginning, before scoring.
Targets are revalidated after reactions; a unit recalled before Fading Memories
resolves receives no grant.

Volibear, Furious chooses enemy units at its location when its attack trigger is
finalized, up to its five damage plus applicable bonuses. After reactions, a
`splitDamage` prompt lists the remaining legal targets and damage budget. Its controller submits `assignSplitDamage` with
an `allocations` map from instance IDs to integer damage amounts. The full budget
must be allocated, with at least one damage per remaining target (Core Rules
355.14). Damage bonuses increase the split pool once and can increase the target
limit (715.3). The pool is rechecked on resolution; if it falls below the chosen
target count, the player assigns positive damage to as many targets as possible.
Allocations receive no further bonus. Prevention does not redistribute damage.
All instances are dealt before lethal cleanup. Allocation prompts survive
serialization, and `suggestedActions` enumerates legal splits.

Stormbringer and Siphon Power choose a battlefield, then determine its affected
units when resolving. Those units are not individually targeted and do not add
Deflect costs. Stormbringer reads the chosen friendly base unit's current Might,
deals spell damage to all enemies at the battlefield, then moves the friendly
unit there before lethal cleanup. Prevention or an empty battlefield does not
stop the move; an invalidated friendly target prevents its linked instructions.
Siphon Power applies temporary Might changes to the battlefield's current units,
including the minimum-one snapshot rule for enemy reductions.

Flame Chompers and Ekko track the specific trash incarnation created by their
own discard or death. Chompers pays Fury when its optional trigger is finalized,
then queues its play without the printed base cost. Ekko recycles itself as the
cost of its Deathknell before readying all of its controller's runes on resolution.
Self-recycling also works for a borrowed Ekko, returning it to its owner's deck.
Karthus adds a separate trigger for each explicitly authored Deathknell. Its
presence is checked before simultaneous deaths, so it still applies when it dies
alongside the source. Each duplicated trigger pays its own costs; Ekko cannot
recycle the same trash incarnation twice. Ordinary death abilities such as
Scrapheap's are not Deathknell and are not duplicated.

Possession changes a unit's controller and recalls it to that player's base.
It preserves the card's owner, board incarnation, readiness, damage, buffs, and
other statuses. Recall bypasses movement restrictions and does not trigger move
abilities. Auras and future ability control follow the new controller; subsequent
returns and deaths still send the card to its owner's hand or trash. Deathknell
belongs to its controller immediately before death. Combat participation is
recomputed from the surviving units at the battlefield after recall.

Bandle Tree has two hidden slots; other battlefields retain one. Playing a hidden
card frees only that card's slot, and loss of control removes all hidden cards
there. Swift Scout enables `hide` with `payment: "energy"` for one Energy, while
omitting `payment` keeps the normal one-Power cost. Its activated ability checks
ownership and the Teemo tag across the board and Champion Zone, including owned
units under an opponent's control. Guerilla Warfare returns up to two Hidden
cards from its caster's trash and grants free hiding until the turn ends. Free
hiding changes costs only: the keyword, control, capacity, and timing rules still
apply. `suggestedActions` includes the available Energy payment, and projections
expose the free-hiding permission without revealing facedown card identities.

Bullet Time chooses its battlefield and pays its printed Energy cost before
reactions, then opens a `payPower` prompt during resolution (Core Rules 204.3).
Its controller submits a nonnegative integer `amount` and may specify the Power
resources to spend. Rune abilities and Add reactions can supply resources during
that prompt; the suspended parent resolution and its choices are retained.
Other responses are not allowed during payment. Power restricted to playing
spells cannot pay this cost within instructions. The chosen amount determines
the damage to each enemy currently at the battlefield. Zero payment deals no
damage, including no bonus damage; prevention does not refund a positive payment.

Time Warp inserts an additional turn only when it resolves and banishes itself.
The public `additionalTurns` queue lists upcoming extra turns; `resumeTurn` records
the normal turn deferred while an extra turn is active. Each newly created turn
is inserted directly after the current turn, ahead of older queued extra turns
(Core Rules 734–738). Creating another turn during an extra turn preserves that
normal continuation. Start/end phases, hold scoring, channeling, drawing,
Temporary cleanup, Hidden timing, and resource/history resets run normally.
Countering Time Warp creates no extra turn. A borrowed Time Warp grants its caster
the extra turn and still counts as their played spell, while the card stays owned
by its original owner in banishment.

A deck supplies a legend ID, chosen champion ID, main-deck IDs **excluding** the
chosen champion, twelve rune IDs, and three different battlefield IDs. IDs are
from `gameplayCards` in `@tcg/riftbound-cards/gameplay`. Setup validates the
40-card minimum including the champion, copy limits by full name, domains,
champion tags, signature limits, card types, and implementation coverage. Duel
setup randomly selects one battlefield from each deck. This is structural deck
validation, not a tournament ban-list or sanctioned-format legality service.

`applyAction` returns a new state or an error with the untouched original state.
Player decisions include mulligans, rune use, plays and activations, multi-unit
movement, hiding, passing, trigger order/targets, legal target subsets, effect choices, token locations,
and combat assignment order. Costs are paid from resource pools; rune actions
can exhaust a rune for energy and recycle that same rune for power. Explicit
power selections are supported when preserving a particular domain matters.

Play and activation commands accept `costs`, an array of card-ID arrays matching
the definition's `cardCosts` entries. An empty entry declines an optional cost;
mandatory costs require the exact count. Payments support discarding, recycling
from trash or explicitly from the board, killing, exhausting, and spending buffs. Cost selections are not
targets and do not incur Deflect. Discounts are calculated before payments;
ignoring a base cost still leaves additional costs payable. Countering a spell
does not refund its payments. Invalid payment choices reject the whole command.

A play may include `payAdditional: true` when its definition supplies an optional
resource `additionalCost`. This adds Energy/Power before discounts, including
when an effect ignores the base cost. Clockwork Keeper generates its draw trigger
only when this option was chosen; the unit enters first and opponents can react
to the trigger. Returning and replaying the unit requires a new declaration.

Daughter of the Void adds universal Power to a separate `spellPower` pool. It
can pay spell costs, including Deflect, but cannot pay for units, gear, hiding,
or abilities. Automatic spell payment uses eligible restricted Power first;
explicit `power` selections can choose other available domains. The resource
ability resolves immediately and is available during pending-play finalization.
Unused restricted Power expires with the other resource pools.

Effects that play a card from another zone put it on the chain as a pending
card. The current effect finishes first; pending cards and triggered abilities
then finalize in queue order. A `finalizePlay` prompt accepts a normal `play`
command for its indicated card. Its effect-provided cost and location permissions
apply, while additional costs such as Accelerate and sacrifice remain payable.
Rune and Add reactions can supply resources during this prompt. `cancelPlay`
returns an unfinalizable card to its pre-play zone and position; cancellation is
rejected if legal choices can be paid from the current resource pools. It does
not undo the effect that instructed the play.

Portal Rescue banishes its target before the pending play and requires base as
the destination. The Harrowing and Soulgorger ignore only Energy; Spectral Matron
ignores both base costs and checks its target's printed cost limits. Replayed
units lose old buffs, damage, and zone-bound effects, and generate their play
triggers after entering. Tokens cannot return from banishment.

Triggered abilities with payments or an initial optional clause use a `targets`
prompt even when they have no targets. Submit `chooseTargets` with `targets: []`
and the required `costs`/`power`, or `payCost: false` to decline. Base costs,
Deflect, and exhaustion are paid during finalization, before opponents can react
to the finalized ability. This applies to Wildclaw Shaman, Monastery of Hirana,
Mistfall, and Relentless Storm. Rune and Add actions remain available while
finalizing a trigger to generate the required resources.

`CardInstance.buff` is a counter count. Ordinary units can hold one counter;
Lee Sin, Ascetic can hold several. Each occurrence of a unit ID in a `spendBuff`
payment spends one counter, so repeated IDs are valid up to that unit's count.
Effects such as Albus Ferros that spend buffs during resolution expose a `cards` prompt with reason
`spendBuff`; answer with `chooseCards`, including repeated IDs when spending
several counters from one unit. Declining an optional payment skips its linked
instructions. Stand United's turn-long bonus applies separately to every buff,
including buffs gained later that turn.

Tideturner follows the explicit other-location restriction in Core Rules
383.3.a and 811.1.d.3, which is absent from the cached gallery wording. Its optional
play trigger targets a friendly unit at another location, including when played
from facedown. This explicit restriction exempts that target from Hidden's local
target requirement. The trigger can be declined during finalization.

Its exchange captures both current locations on resolution, then executes the
movement instruction before evaluating movement triggers. Effects do not require
Ganking or change readiness, damage, buffs, ownership, or board incarnation.
Movement restrictions apply independently to each unit: Vilemaw's Lair negates
one forced departure to base while the other unit still moves (Core Rules
358.3.a). The prohibited move generates no movement trigger. Removed or invalidated
targets cannot supply a destination, and a removed Tideturner cannot supply its
origin. Moving either unit in response can change the exchange or invalidate the
other-location target restriction. The engine reproduces the 359.3.e example in
which a Tideturner played from Hidden moves a unit away from Hidden Blade before
that spell resolves.

Movement effects accept `destinations`, indexed by each movement instruction's
`choice`. Destinations are selected during finalization and rechecked when the
effect resolves. They do not require a ready unit or Ganking unless the effect
says so. Movement can stage conflicts; these wait for an open state and for any
current showdown to finish. If several can start, the turn player answers a
`showdown` prompt with `chooseLocation`.

Effects can pause with a `choice` prompt. Its indicated player answers using
`chooseOption`; no unrelated action may interrupt a resolving effect. Udyr's
four modes are exposed as four activation indices, each tracked once per turn.

Overt Operation offers a `cards` prompt with reason `readyBySpendingBuff` during
resolution. `chooseCards` lists the friendly buffed units that will pay, in payment
order, or an empty list to decline all payments. Each listed unit spends one of
its own buffs and is readied before proceeding to the next. A unit can be listed
only once, even if it has multiple buffs. Already-ready units may still pay;
Warden may prevent the ready effect without preventing the payment. Afterwards,
all friendly units are buffed under the usual one-buff limit and card exceptions.
The payments do not target, and no reactions or cleanup interrupt the resolving
spell. Ready and buff triggers wait until it finishes.

Selections exempt from targeting use a `selectCards` prompt during resolution.
Answer with `chooseCards`; no reactions, rune activations, or passing may interrupt
that choice. Options are calculated when the instruction executes, so prior
reactions can change them. Empty candidate sets skip impossible selections.
Cull the Weak and Acceptable Losses perform each player's sacrifice in turn order,
starting with the turn player. Triggered effects wait until the parent finishes.
Whirlwind starts with the caster's opponent and lets each player return any unit
or decline. King's Edict delegates the choice to the opponent in a duel. These
selections do not pay Deflect (Core Rules 355.10.e).

Ava Achiever's optional attack trigger pays one Mind power during finalization.
After reactions, its resolution privately selects one Hidden card from hand.
The selected card is played without its base resource cost; Deflect and other
additional costs still apply. A unit must enter Ava's current location, including
an enemy-controlled battlefield (355.2.b), and receives combat designations on
entry. Warden still restricts it to base. If Ava has left the board, there is no
location for the unit play; the card stays in hand. Spells use normal targeting,
without the local-target restriction of playing a facedown card. Non-unit plays
do not inherit Ava's location, following her Origins errata. Private choices and
pending plays survive state serialization.

Divine Judgment collects each player's choices in turn order before recycling.
Each player chooses up to the available two units, two gear, two runes, and two
cards from their own hand; they must choose two when possible. Public-object
choices are unrestricted by controller and may overlap the other player's choices.
These selections do not target (355.10.e), so Deflect does not apply. All selected
objects are preserved. Remaining board objects and hand cards are recycled by
the spell's controller into their owners' corresponding decks. Legends, champions,
trashes, and facedown cards are outside this instruction; normal cleanup still
removes facedown cards if their battlefield loses control. Tokens cease to exist.
Leave-board and recycle triggers wait until the entire spell finishes.

Effect-driven recycling of multiple runes uses a `recycleOrder` prompt for each
owner in turn order (417.5.a). Respond with `chooseCards`, listing every indicated
rune once in the desired bottom-of-deck order, first to last. The whole recycle
batch waits for these choices, which survive JSON serialization. Main Deck cards
still go to the bottom in seeded random order. Suggestions supply one valid rune
order; other permutations are accepted through the action API.

Sabotage and Mindsplitter reveal the opponent's hand when their effects resolve.
The caster chooses a non-unit to recycle for Sabotage or any card to discard for
Mindsplitter. Reveal events expose the identities to both players, while the
selection prompt belongs only to the caster. Discards count for the card's owner
and fire that player's discard observers. Recycling an opponent's card into their
deck does not trigger either player's Karma: her trigger requires both her
controller as the recycling player and their own Main Deck as the destination.

Conditional entry readiness is evaluated as the unit enters: Vayne checks for an
opponent-controlled battlefield, while Leona uses the current Victory Score.
En Garde and Solari Chief inspect their target's current state during resolution.
Mask of Foresight checks whether a unit is alone when its attack/defend event
occurs; the resulting bonus remains even if it later joins other friendly units.
Nine-Tailed Fox observes enemy attackers at a battlefield its controller controls.

Limited temporary Might changes snapshot their actual adjustment when applied
(Core Rules 479.4.b). They do not reapply their minimum after a later buff change.
`effectiveMight` retains negative arithmetic values; `might` treats them as zero
for ordinary references and combat damage (Core 143.2.c). Increase-to effects
snapshot the difference from the recipient's actual value, so Convergent Mutation
can correctly raise a negative-Might unit to another unit's referenced Might.
They never lower an already stronger recipient. Last Stand adds zero when doubling
negative Might and preserves the existing reductions. Non-board cards use printed
Might without board-only passive bonuses (Core 710–711).

`might-arithmetic.test.ts` verifies these rules through buff enhancement, reduction,
buff spending, subsequent increases, unit damage, combat, lethal cleanup, and
board entry/return. Negative Might alone is not lethal; one marked damage is.

Leona's passive reduction continuously recalculates after fixed modifiers, affects
only stunned enemies at her location, and stops applying when she leaves.
Fiora's Mighty condition is checked without the Shield granted by that same
condition; spending her only buff while defending removes all three conditional
keywords and takes her from 6 Might to 4, as in the rules' 478.4 example.

Adaptatron's optional conquer trigger chooses any gear on the board, friendly or
enemy. Choosing the gear finalizes the ability; the kill occurs during resolution.
Its inline `ifKilled` continuation buffs the source only if that kill succeeds
(Core Rules 359.3.e.14.b). An invalid target supplies no kill and no buff. Two
Adaptatrons choosing the same gear therefore cannot both gain buffs. The buff
remains part of the original ability and finishes before gear departure triggers
resolve. Removing Adaptatron does not stop the kill, but its hand/trash incarnation
cannot receive the buff. Already-buffed Adaptatrons may still kill a gear without
receiving another buff.

Dynamic effect amounts read current Might when the instruction resolves.
Authored `remember` instructions preserve the required information across a
zone change, such as Hidden Blade's victim's controller or Retreat's unit owner.
A missing target skips dependent instructions. A replaced kill still permits
Hidden Blade's linked draw. Persistent keyword grants survive turn end but clear
when a card leaves its zone; Last Stand's Temporary grant uses this duration.

Events distinguish actual state changes from unsuccessful attempts. Readying an
already-ready unit and stunning an already-stunned unit do not trigger abilities.
"One or more" discard/stun abilities trigger once per instruction's affected
batch. Subject filters check card kinds, controller, tags, buffs, and Might at
the event. Implied subjects retain their identity across reactions and become
unavailable after a zone change. Trigger conditions such as Sona's battlefield
requirement are checked at the event; an instruction condition such as Loose
Cannon's hand size is checked when that instruction resolves.

Wraith of Echoes follows the “another friendly unit” wording in Core Rules
383.1.b. Its first-death condition uses actual unit deaths for its controller
throughout the turn, including deaths before it entered or was replayed. If
multiple friendly units die in the first batch, a `triggerSubject` prompt lets
its controller choose one death using `chooseCards` with a single indicated ID.
Each Wraith makes its own choice and triggers once; ordinary per-unit observers
still trigger for each eligible death. The choice is an event instance, not a
new target, and remains valid after the dead card leaves the board.

Wraith must survive the batch to observe another unit's death (383.2.c.2), but
an already-created draw still resolves if Wraith leaves later. Tokens and borrowed
units count for their controller. Gear deaths, returns, and replaced deaths do
not consume the unit-death condition. Both players' histories reset every turn.
The simultaneous-death choice is serializable and exposed in action suggestions.

Discard and unit-death history is tracked per player and resets at the start of
every turn. Raging Soul sees discards made before it entered, including additional
costs. Spoils of War counts enemy token deaths but not replaced deaths or returns
to hand. Miss Fortune, Captain triggers on her first move even if its optional
effect is declined; subsequent moves that turn do not trigger it. Her target can
be any other exhausted unit, gear, rune, or legend.

Recycling is shared by resource actions, additional costs, Vision, burnout, and
card effects. Main-deck cards go to the bottom in a seeded random order; runes
retain the owner's chosen order. Karma triggers once per batch of recycled cards
and ignores runes. Recycling private deck cards does not publish their identities.
Dr. Mundo's Might reads the current trash size, including after recycling.

`victoryScore(state)` includes battlefield modifiers and governs both winning and
the final-conquer restriction. Grand Plaza has its own conditional win trigger.
First-Beginning battlefield effects apply to each player on their first turn.
Hallowed Tomb may return a unit with the same full name as the chosen champion.
It does not require the original chosen-champion instance.

Delayed triggers are serialized independently of their original sources. Noxian
Guillotine consumes its delay on the targeted unit's next damage event and puts
a kill ability on the chain, allowing reactions before that kill resolves.
Imperial Decree repeats for every damaged unit during the turn. Spell, ability,
unit-sourced, and combat damage use the same event path; prevented damage emits
no damage event. Target incarnation tracking prevents a delayed kill from
following a unit through banishment and replay. Delays expire at turn end.

Deck inspection leaves cards in the deck until an instruction changes their zone.
`inspectDeck` prompts show private looked-at cards only to the deciding player;
public reveals record the revealed identities. Stacked Deck puts the selected
card into hand without drawing. Reinforce banishes an optional unit and queues
its play with a five-Energy discount; Power and any remaining additional costs
still apply. Dazzling Aurora reveals through the first unit, banishes it, and
queues a free play. Blind Fury preserves the opponent's ownership while letting
the caster play the revealed card. Promising Future makes each player's private
choice in turn order and queues plays starting with the caster's next player.
Selected cards and remainders have distinct incarnation-bound references, so
recycling and pending plays follow each card's printed instruction order.
Insufficient cards to inspect do not cause a burnout (432.1.c). Cards that cannot
finalize remain in the banishment zone required by the errata.

Candlelit Sanctum lets its controller recycle any subset of the inspected pair
and order the remainder. Answer its `inspectDeck` prompt with `chooseCards`:
`cards` lists the cards to recycle and `order` lists every kept card, top first.
An order may be omitted only when at most one card remains. The untouched deck
stays below the kept cards and above the recycled cards. Invalid selections or
orders reject atomically; only the controller sees the inspected identities.

Teemo, Strategist follows the errata's defend-only trigger. Its target is chosen
before revealing; damage counts the printed Hidden keywords in the revealed
snapshot. Zero Hidden cards cause zero damage even with Bonus Damage. Revealing
and recycling still happen if the chosen enemy has left. Baited Hook captures
the sacrificed unit's Might when its kill resolves, before removing that unit's
auras. A replaced or failed kill supplies no Might, so no unit qualifies for the
Hook selection; the look and recycle still occur, including applicable Nocturne
replacement decisions.

Nocturne's inspection replacement applies during both private looks and public
reveals, including Predict. Its owner chooses whether to leave it, banish it,
or banish it and queue a play for one Power of any domain. Replacement plays
remain pending until the parent effect finishes. Cards removed this way are no
longer available to that inspection's selection or recycling instructions, and
no new cards are inspected to replace them. Dazzling Aurora stops at a revealed
Nocturne regardless of the replacement decision. Multiple copies can be processed
in the owner's chosen order. A declined private replacement does not expose its
card identity or replacement-specific prompt type to other player projections.

Collective target requirements support a shared location and a total Might limit.
Facebreaker requires its friendly and enemy targets to share a battlefield;
Fox-Fire accepts any number of units at one battlefield with combined Might at
most four. Both individual and collective restrictions are checked at finalization.
If reactions break a collective restriction, resolution pauses with a
`targetSubset` prompt. `chooseTargetSubset` must select an inclusion-maximal legal
subset of the original, still-valid targets (Core Rules 355.11). The subset need
not have the largest possible number of units; it must be impossible to add another
original target to that chosen subset. This choice does not open a response window
or refund Deflect payments. Hidden's additional location restriction still applies.

Kill attribution records the player and source that caused the death. Cleanup
kills credit only damage dealt by the immediately preceding resolution; old
damage followed by a Might reduction does not credit that later spell. Combat
and explicit unit damage retain their unit sources. Prevented deaths do not emit
kill events. Disintegrate creates its draw trigger after lethal cleanup, preserving
a response window. Solari Shrine checks the victim's stunned state and controller
before death. Immortal Phoenix observes kills from the trash, including its own
spell-caused death; its paid trigger can play only that same trash incarnation.
Portal Rescue's pending play belongs to the rescued unit's owner and uses that
owner's base, including when the unit was controlled by another player.

Targon's Peak creates an end-of-turn trigger whose rune choices are made at that
time, not when the battlefield is conquered. The trigger persists if its player
loses control of the battlefield. The Core Rules wording in 355.5.b permits up
to two rune targets, including an opponent's runes. Legion checks finalized card identities and excludes the
card whose Legion ability is being evaluated, while retaining other cards that
were countered.

Play and ready permissions are checked against the current board. Mageseeker
Warden restricts enemy unit plays, including tokens, to base and prevents spells
and abilities from readying enemy units or gear. Normal Awakening still readies
them. Noxus Saboteur blocks Hidden reveals at its location. Brynhir's resolved
play trigger blocks opposing card plays for the rest of the turn, including
after Brynhir leaves; activated abilities remain available.

Raging Firebrand and Ravenborn Tome accumulate modifiers for the next finalized
spell. The spell consumes them even if countered, and a later reaction does not
inherit the earlier spell's bonus. Unused modifiers expire at turn end. Floored
discounts from Eager Apprentice and Herald of Scales are applied first so other
discounts can reduce the final Energy cost below their individual floors.

Unyielding Spirit prevents spell/ability damage for the turn, including bonuses,
while explicitly unit-sourced damage and combat damage remain applicable. Kayn's
immunity applies after his second move and is considered during combat damage
assignment: an immune unit ordered first absorbs all remaining assigned damage.
Void Gate adds bonus damage only at its battlefield. Zero-damage instructions
do not receive bonus damage.

`state.prompt.player` is the decision maker while a prompt exists; otherwise use
`state.priority`. Consecutive passes resolve only the top chain item. Units,
gear, and Add abilities resolve immediately. Combat damage assignments are
collected from both players before any damage is dealt. Effects can suspend for
choices and resume without allowing unrelated actions to interleave.

Interactive callers use `applyPriorityActions` for the Auto, Full Control and
one-shot hold policies. See [priority controls](priority-controls.md) for the
window contract and recorded-pass replay boundary.

`suggestedActions` is a lazy stream of validated suggestions for headless callers,
not an exhaustive strategic search. It suggests full movement groups and single
units, plus a default damage/trigger order. Other legal orders, movement groups,
and power allocations can be submitted directly. `replayGame` reconstructs a
constructed duel from its setup and accepted commands. Full replays contain
private information and must not be sent to opponents during live play.

`RiftboundTestEngine` arranges focused fixtures and exposes the same public action
reducer. `createTestGame` skips only constructed sizes and copy limits for small
setup tests; production callers should use `createGame`.

## Rules and coverage

The rule profile is the official **October 9, 2026 Core Rules**, linked by the
[Rules Hub](https://playriftbound.com/en-us/rules-hub/):
[Core Rules PDF](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

Relevant anchors are 103 (decks), 110–118 (setup), 144 (movement), 164–167
(resources), 315–317 (turns), 318–348 (cleanup, chain and showdown), 337 and 349–359
(pending finalization, playing and targeting), 370.1.c.1 (secret-zone replacement timing),
383 (trigger conditions and base costs), 399–407
(abilities and declined trigger costs),
054 (restrictions), 194 (victory), 356.4 (discounts), 390–393 (delayed abilities),
417 (recycling),
418.6 (unit-sourced damage), 420.4 (resolved play triggers versus finalized-card
checks), 429.5 (kill attribution), 427 and 701–705 (buff counters), 431–432 (channel and burnout),
438 (prevention), 461–474 (combat and scoring), 478–482 (conditional arithmetic),
712–715 (bonus damage), and
805–817 (supported keywords).

[Origins errata](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-card-errata/)
is applied to the authored behavior, including Dark Child's optional rune count
Highlander's healing/exhaustion/recall replacement, Disintegrate's separate draw
trigger, Ava placing only units at her location, Teemo triggering only when defending,
Portal Rescue giving the replay
to the unit's owner, and banishment before
effect-driven plays from deck inspection. Imported `rulesText`
retains gallery wording and is never executed. Later official
[Spiritforged](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-errata/),
[Unleashed](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-errata-updates/),
and [Vendetta](https://playriftbound.com/en-us/news/announcements/vendetta-errata-updates/)
errata must also be checked when expanding card coverage.

The reference pool contains **1,406 official printing IDs** from Origins (352),
Proving Grounds (24), Spiritforged (288), Unleashed (286), Vendetta (237), and
Radiance (219). **1,406 official IDs** have executable behavior, including all 664
Origins/Proving Grounds/Spiritforged printings and 742 later-set printings.
Five additional rules-defined token identities (`token:mech`, `token:sand-soldier`,
`token:tentacle`, `token:shadow-clone`, and `token:bomb`)
bring the executable catalog to **1,411 definitions**. All printings in this reference pool have authored executable behavior. Any
newly imported identity without authored behavior remains explicitly unsupported
and rejected at setup; importing metadata alone never implements its rules. Alternate arts and reprints use authored
behavior for the same full name. The default display catalog's authenticated
production gate is unchanged.

Supported mechanics include Action/Reaction timing, Accelerate, Assault, Shield,
Tank and Backline assignment priorities, Deflect, Ganking, Hidden, Vision/Predict, Repeat,
Temporary, death and play triggers, resource restrictions, multiple buff counters
where permitted, temporary Might, chosen champions, conditional
keyword/Might auras and discounts, direct, area, and split damage, duels between units, token
placement, countering, effect-driven movement, expanded play locations, non-resource payments,
discard/movement/ready/stun/buff/recycle triggers, batch and subject filters, paid trigger
finalization, effect choices, current and remembered effect values,
persistent keyword grants, next-spell modifiers, pending plays from effects,
play/ready restrictions, delayed damage and end-of-turn triggers, kill attribution,
trash-zone triggers, linked reflexive abilities, collective target restrictions,
private deck inspection and reordering, public reveals, inspection replacements, alternative
play costs, and discounted pending plays,
damage prevention, turn-history conditions, modified victory thresholds,
chosen-champion recovery, additional-turn scheduling, spell control and choice changes,
and ordered death replacements with optional resource/exhaust/buff costs. Hidden token
placement, Legion entry timing, and conditional target legality are checked
during execution. Sources that move
update their "here" references. Units joining combat receive attack/defend
triggers only once per designation per combat, even if they leave and return.

The Origins/Proving Grounds definition inventory is complete. A completed inventory
and green tests do not prove every interaction in those sets: the broader rules
and command-boundary audit remains open. The engine implements the replacement
families required by this pool, rather than arbitrary replacements of every
game action. Equipment attachments, Equip, Quick-Draw and Weaponmaster are implemented;
general layered/dependent effects, non-unit copy/transform effects, and later-set
mechanics remain open. The Spiritforged definition inventory is complete.
Unleashed, Vendetta, and Radiance have partial executable coverage. Multiplayer and best-of-three match management are not implemented.
UI, shared adapters, matchmaking, persistence, and hosted-flow validation are
outside this engine package and have not been undertaken for this goal.

## Data refresh

The gallery remains the official, keyless source. The gameplay reference generator
checks the original payload checksum, requires all six selected sets, and uses the
catalog parser's completeness checks. Riot's explicit image accessibility text
supplies the card type when structured type metadata is absent. Two reviewed
Unleashed accessory records (`unl-t04` Buff reminder and `unl-t08` XP Tracker) are
excluded with identities and reasons recorded in provenance. Changed accessory
identities or playable types require review; unknown malformed records still fail. It preserves source URL, date, checksum,
and set selection. Equipment Might Bonus, Rules Text, and Effect Text are
preserved separately. Basic rune domains missing from the gallery are filled from
Core Rules 164.1–164.2, not inferred from community data. Champion subtitles are
preserved so distinct versions do not collapse during copy-limit checks.

Reviewed metadata corrections live separately in `corrections.ts` and are
exported as `gameplayMetadataCorrections` with their evidence URLs. Karma,
Channeler uses the Karma/Ionia tags shown on Riot's official card image; the
original gallery JSON's incorrect Vi/Ionia tags remain in the reference export.

From the Riftbound workspace:

```sh
pnpm --dir tools/scraper run scrape:gallery -- --locale en-US
pnpm --dir tools/parser run generate:gameplay -- /absolute/path/to/snapshot.json
```

This regenerates only `packages/cards/src/gameplay/official.ts`. Review changed
text against the authored recipes before using a refreshed pool. New executable
behavior belongs in `behaviors.ts` or the set-specific `spiritforged.ts`; unsupported text must never silently fall
back to a vanilla definition.

## Focused checks

From the Riftbound workspace:

```sh
pnpm install --frozen-lockfile
pnpm --filter @tcg/riftbound-types run build
pnpm --filter @tcg/riftbound-cards run build
pnpm --filter @tcg/riftbound-engine run check-types
pnpm --filter @tcg/riftbound-engine run test
pnpm --filter @tcg/riftbound-engine run build
pnpm --filter @tcg/riftbound-cards run test
pnpm --filter @tcg/riftbound-parser run test
```

Tests load card source directly, preventing stale built card bundles from hiding
regressions. Package builds additionally check the public export and declaration
boundary. The headless suite completes eight constructed duels across six deck
profiles: starter mechanics, movement and choices, paid triggers with buffs,
revival with pending plays, deck inspection, and Neeko registered legends. The revival and inspection
profiles require a pending play to finish successfully, and each completed duel
must replay exactly.
It verifies that each profile exercises its intended mechanics, checks
nonnegative resources, and reproduces final state through replay.
Focused regressions cover failed-payment atomicity, discarded and sacrificed
card triggers, replacement deaths while paying costs, Deflect with ignored base
costs, countered payments, Accelerate discounts, token placement, changing target
legality, auras disappearing, movement during chains and showdowns, effect-driven
movement restrictions, disappearing staged conflicts, changing source locations,
opponent choices, per-turn mode limits, current Might after reactions, linked
instructions after zone changes and replaced deaths, Tank/Backline conflicts,
permanent Temporary grants, multi-counter buff payments, and buff bonuses from
Hidden across locations, simultaneous death observers, trigger-cost timing,
readied/stunned event boundaries, and event-time versus resolution-time conditions.
Additional regressions exercise restriction sources leaving play, normal
Awakening under Warden, forced token locations, zero-damage bonuses, unit versus
spell damage, immunity during assignment, discount floors, and next-spell
modifiers across reactions and counters. Pending-play regressions cover delayed
finalization, optional revival, paid Power and Accelerate, mandatory sacrifice,
failed-finalization restoration, token banishment, and repeated play triggers.
Delayed-trigger regressions cover response windows, repeated and prevented
damage, combat cleanup, incarnation changes, expiration, end-step target choices,
and Legion excluding its own spell. Kill-attribution regressions cover lethal and
nonlethal spell damage, replaced deaths, invalid targets, old damage followed by
Might reduction, spell versus unit/combat sources, Phoenix observing its own death,
paid revival, and multiple triggers referring to a single trash incarnation.
Collective-target regressions cover finalization rejection, legal subsets of
different sizes, zero targets, invalidated targets, Deflect payments, atomic
rejected choices, and Hidden location restrictions. Deck-inspection regressions
cover private projections, partial/empty decks, remaining Power and Energy costs,
Accelerate, declined selections, reveal boundaries, borrowed ownership,
countered pending spells, failed finalization, and recycle-trigger ordering.
Nocturne regressions cover replacement ordering, Predict, public reveals, private
projections, alternative-cost payment, ordinary printed costs, play prohibitions,
and serialized continuation. Inspection follow-up regressions cover private
reordering, partial and empty decks, rejected permutations, reveal-based damage,
zero-damage bonuses, invalidated targets, Hidden play without defending, and
search limits after modified, prevented, or failed sacrifices. Resource-payment
regressions cover optional declarations, separate draw-trigger timing, replayed
units, ignored base costs, domain restrictions, spell-only Power for Deflect,
explicit payment selections, atomic failure, pending-play Add abilities, and
resource expiration. Resolution-selection regressions verify turn order,
non-targeted choices without Deflect, candidate changes after reactions, partial
or empty candidate sets, prevented sacrifices, deferred death triggers, revealed
hand visibility, owner discard attribution, cross-owner recycling, and serialized
continuation. Conditional-unit regressions cover entry thresholds with modified
Victory Scores, optional conquer payments, event-time versus resolution-time
conditions, aura removal, Fiora's self-dependent Shield, and temporary reduction
snapshots across later buff gains and payments. Additional-turn regressions
cover countering, multiple owners, nested insertions, borrowed spells, normal-turn
continuation, start/end phases, Temporary cleanup, Hidden timing, and serialized
scheduling state. Split-damage regressions cover finalization limits, Deflect,
response windows, disappearing targets, invalid allocations, pooled bonuses,
prevention, simultaneous lethal cleanup, suggestions, and serialized continuation.
Chosen-battlefield regressions cover legal targets, resolution-time recipients,
current Might, per-instance spell bonuses, Deflect exclusion, invalidated sources,
empty destinations, prevented damage, movement before lethal cleanup, readiness,
kill attribution, temporary reductions, expiration, and serialized continuation.
Departure regressions cover discard costs and effects, optional domain payments,
post-event source references, pending plays, borrowed self-recycling, all-rune
readiness, Accelerate, replaced deaths, simultaneous Deathknell multipliers,
non-keyword death triggers, duplicate payments, and serialized continuation.
Control-change regressions cover retained statuses and identity, ownership,
Deflect, target invalidation, recall through movement restrictions, aura changes,
ability control, Deathknell responsibility, combat removal, and serialized replay.
Hidden-option regressions cover slot capacity and reuse, control-loss cleanup,
private projections, alternate payments, suggestions, owned champion/board recovery,
illegal targets, Hidden spell/unit recovery, free-hide restrictions, expiration,
and serialized permission. Resolution-payment regressions cover the response
window, counters, changed recipients, rune/Add interruptions, parent continuation,
restricted resources, atomic rejected payments, zero and positive damage bonuses,
prevention without refund, suggestions, and serialized continuation.
Alternative-target regressions cover legal and rejected target categories, token
removal, borrowed ownership, hidden-slot reuse, private projections, serialized
continuation, reaction-time invalidation, Temporary persistence and scoring order,
and grant removal on return/replay.
Facedown-reveal regressions cover pre-departure privacy, play, return, control-loss
cleanup, concession and scoring wins, and prevention of duplicate terminal events.
Split-damage regressions also cover bonus-expanded target limits, lost bonuses
after targeting, Void Gate, and legal allocation suggestions for a reduced pool.
Gear-departure regressions cover kill and return triggers, departing controller,
resource payment, deferred resolution, non-board movement, Deathknell exclusion,
short Rune Decks, Forge entry and sacrifice, mixed-owner recycling, target
invalidation through revival, Karma batching, and serialized continuation.
Movement-origin regressions cover per-unit triggers, battlefield control, mixed
origins, arrival versus departure, effect movement versus recall, turn expiry,
returned incarnations, optional following, readiness, Ganking, recorded
destinations, grouped movement, enemy movement, blocked moves, and serialization.
Conquer-activation regressions cover recipient scope, no synthetic scoring or
global triggers, units leaving before and after activation, optional payments,
ownership, mode choices, serialization, Rocket damage and recovery, illegal
discards, trash-only activation, and discard-trigger ordering.
Battlefield-defense regressions cover player-versus-unit trigger counts, new
combat resets, off-battlefield targets, Deflect, independent grant durations,
expiration after conquer effects, returned targets, optional withdrawal, movement
logs, target-location revalidation, noncombat showdowns, and serialized continuation.
These checks do not prove hosted
integration or behavior of unsupported cards.

`divine-judgment.test.ts` covers all eight preservation choices, overlapping and
enemy selections, private hand choices, compulsory short-category handling,
invalid inputs, rune-owner ordering, off-turn play through Blind Fury, borrowed
objects, tokens, deferred Trove/Karma triggers, facedown cleanup, and deterministic
continuation from every serialized selection/order prompt.

`tideturner.test.ts` covers other-location targeting, optional decline, preserved
statuses, movement logs, source and target removal, updated origins, partial
movement prevention, Back-Alley Bar, Hidden targeting exceptions, suggestions,
serialized finalization, and the official Hidden Blade response example.

`overt-operation.test.ts` covers paid and declined ready choices, per-unit buff
limits, existing readiness, Warden, response-time candidate changes, countering,
deferred triggers, lethal cleanup timing, borrowed ownership, rejected inputs,
action suggestions, and serialized payment continuation.

`wraith-of-echoes.test.ts` covers first and later deaths, simultaneous-instance
choices, multiple Wraiths, per-unit observer preservation, pre-entry history,
return/replay, source death and removal, turn resets, mixed controllers, tokens,
borrowed units, non-death exclusions, cost payments, suggestions, and serialized
instance selection.

`adaptatron.test.ts` covers friendly/enemy gear, optional decline, invalid target
kinds and zones, absent gear, competing kill effects, source removal, the buff
limit, borrowed ownership, Trove departure timing, suggestions, and serialized
linked-effect resolution.

Combat excess is recorded during assignment using current Might and marked damage,
before simultaneous combat damage, deaths, and healing. Tryndamere, Barbarian
uses this record for his attacking conquer trigger; its point gain can be the
final point. Damage-immune units are exempt from mandatory assignment and can be
omitted from the ordered command (Core Rules 467.2.c.10).

Symbol of the Solari replaces the attacker recall when both sides survive at the
combat battlefield after lethal cleanup (Core Rules 468.1 and 740.3). Only units
at that battlefield are recalled, to their controllers' bases, without movement
triggers or changes to readiness. Multiple Symbols apply the same recall once.
The [official Origins clarification](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/e53e7f4dc1c258c5b203e044e538f101df2cb161.pdf)
confirms the battlefield scope; that retired document is used only for this card's
clarification, with timing governed by the current Core Rules.

`combat-outcomes.test.ts` covers excess thresholds, marked damage, grouped armies,
source death and removal, multiple Tryndameres, final-point scoring, noncombat
conquest, defense, tied combat, mutual deaths, Symbol removal and duplicates,
controller-versus-owner recalls, off-battlefield healing, movement restrictions,
assignment suggestions, and serialized continuation. `permissions.test.ts`
also verifies that damage-immune Kayn can be omitted without allowing omission
of another mandatory defender.

Kai'Sa, Evolutionary targets a spell in her controller's trash whose printed
Energy cost is strictly below that player's current points, including the point
just gained from conquering. Both printings share this behavior. Declining happens
when the trigger is finalized; the chosen spell's own targets and costs are
handled by the existing deferred-play queue. Energy is ignored, while Power,
Deflect, and other additional costs still apply. `maxEnergy: { pointsOffset: -1 }`
rechecks eligibility during resolution as well as initial targeting.

`playCard.recycleAfter` installs a delayed replacement only when the spell
successfully finalizes. Under Core Rules 391.3.a, it recycles to its owner's Main
Deck when it resolves or is countered, with recycle events attributed to the
controller of the original effect. A zone departure instructed by the spell's own
execution takes precedence (for example, Time Warp banishes itself). Leaving the
chain clears the replacement, so it cannot affect a later incarnation. Failed
finalization restores the original trash card without recycling it. Pending-play
projection and serialized state preserve the necessary continuation data.

`kaisa-evolutionary.test.ts` verifies both printings, Ganking, strict eligibility,
optional decline, missing resources, cancellation, Power and Deflect payment,
countering, source removal, competing trash targets, self-banish, deferred Karma
triggers, ordinary replay after recycling, suggestions, and serialized execution.

Movement records both the moved unit's controller (`player`) and the player
performing the instruction (`actor`). Standard moves use the acting player;
spell/ability movement uses the resolving item's controller (Core Rules 421 and
451). `MovementContext.actor` also survives on pending triggers and chain items.
Existing friendly-unit movement observers still compare the unit's controller;
`eventPlayer: "movementActor"` explicitly compares the acting player instead.

Volibear, Imposing uses the acting opponent and checks the destination against
his post-move location (Core Rules 383.2.c). A grouped move produces one draw per
Volibear, while separate movement instructions can each trigger it. Moving to his
battlefield or to any base does not qualify; while he is at base, either
battlefield can qualify. Playing a unit and recalling it are not moves. Both
printings also implement Shield 3 and Tank.

`volibear-imposing.test.ts` covers both printings, grouped and separate moves,
base and battlefield scope, Shield/Tank assignment, forced enemy movement,
post-move source location, Tideturner exchanges, multiple observers, source
removal, borrowed ownership, entry and recall exclusions, per-unit Back-Alley Bar
triggers, logged actors, and serialized continuation.

Blitzcrank, Impassive has Tank, an optional battlefield-entry trigger to move an
enemy unit to his current location, and a mandatory hold trigger returning him
to his owner's hand. His text does not grant additional play locations. The
movement destination follows Blitzcrank if he changes locations before resolution;
it is unavailable if he leaves the board. The initial battlefield-entry condition
is checked when he enters, not repeated when the trigger resolves.

`moveToLocation` resolves a destination from another valid recipient. Shared
movement resolution now performs the corrective recall required by Core Rules
449.2.c when a forced destination is invalid, including a base the moved unit
cannot enter. Recalls preserve statuses and use the unit's controller's base;
they do not increment movement history or trigger movement observers (458–460).
Choosing an invalid location for a standard move or an explicitly chosen spell
destination is rejected at finalization. A spell may choose a destination even
when Vilemaw's Lair will negate the movement on resolution; Ride the Wind still
readies its target, matching Core 359.3.e.14.b. Standard moves remain prohibited. A no-op at the existing
location does not create a move or recall. Movement prohibited by Vilemaw's
Lair is negated, as explicitly specified in Core 358.3.a, rather than converted
to a recall; a direct recall still bypasses the restriction.

`blitzcrank.test.ts` covers battlefield and base entry, ordinary play permissions,
optional decline, invalid targets, absent enemies, Deflect, source/target removal,
Hidden Tideturner relocation, corrective recall after Flash, ownership on hold,
Tank, action suggestions, and serialized target finalization. The Tideturner
regressions also cover both sides of a partially negated exchange at Vilemaw's
Lair while preserving the other unit's ordinary movement.

Zenith Blade targets an enemy unit at a battlefield and a friendly unit when
finalized, even if the player plans to decline its optional movement (Core Rules
355.12). It stuns first, then offers the movement decision during resolution;
there is no intervening reaction window or cleanup. Stun-triggered abilities wait
until the spell finishes. Moving uses the enemy target's current battlefield,
so moving that enemy to another battlefield changes the destination, while a
return to hand or move to base invalidates both the stun and the destination.
Loss of the friendly target does not prevent the enemy's stun. Moving an
exhausted unit does not require Ganking or alter its statuses.

`zenith-blade.test.ts` covers required targets, accepted/declined movement,
readiness and incarnation preservation, atomic rejected choices, Action timing,
Deflect, countering, both target-removal paths, Hidden Tideturner relocation,
deferred stun triggers, action suggestions, and serialized optional decisions.

The Dreaming Tree observes spell target choices before costs are paid and queues
its draw above the spell. Failed finalization rolls back the targeting event.
Each player independently uses their first qualifying target at each battlefield
per turn; both histories reset at every turn's start. The choosing player draws,
even when an opponent controls the battlefield and therefore its ability.
Multiple simultaneous qualifying targets supply one instance chosen by the
ability controller (Core 383.1.b). Countering the spell or moving/removing the
unit afterward does not undo the trigger. Only actual targets count: activated
and triggered abilities, automatic area recipients, and non-target choices
made during resolution do not satisfy it (Core 355.10 and 383.4.b).

`dreaming-tree.test.ts` covers first/repeated targets, countering and departures,
location and allegiance filters, contested-battlefield controllers, simultaneous
choices and exact serialized continuation, off-turn resets, borrowed units,
atomic payment failure, optional instructions, zero targets, area effects, and
non-target choices. Targeting history is included in public engine projections.

Dragon's Rage follows the Origins errata: only the moved enemy and its destination
are chosen for the original spell. Its unconditional reflexive ability becomes
pending during resolution and chooses another enemy at that destination after
the original spell finishes (Core 388–389). A linked reference preserves the
first unit's incarnation without targeting it again. The destination is fixed;
the second target must still be an enemy there at resolution. Moving the first
unit again does not break its non-targeted reference, but leaving the board does.
Either missing participant prevents the fight. Both current Mights are read
before either unit deals damage, with the units themselves as damage sources.
Spell bonuses and prevention of spell/ability damage therefore do not modify
this unit-sourced damage.

`dragons-rage.test.ts` verifies the two targeting stages and response windows,
empty destinations, rejection of premature or invalid choices, both departure
paths, current Might, fixed destination revalidation, separate Deflect payments
and declining the child's payment, original-spell countering, unit attribution,
and deterministic serialized continuation. The original spell can still move
when there is no second enemy; the reflexive ability then cannot finalize.

Twisted Fate, Gambler reveals the rune on top when his attack trigger resolves,
recycles it to the bottom in order, and creates a separate reflexive ability for
Fury, Mind, or Order. Other domains and an empty rune deck produce no mode.
Domain information is remembered before recycling. Rune reveals are public,
but the rest of the rune deck remains private. Each attacking copy independently
reveals the next rune. Recycling a rune does not satisfy card-only recycle triggers.

The Fury mode chooses one enemy at Twisted Fate's current location, deals 2 to
it and simultaneously deals 1 to the other enemies there. The engine excludes
the original target from the area group and applies damage bonuses once to each
recipient. Only the chosen unit imposes Deflect. The reflexive ability preserves
its live source reference, so "here" follows the source's current location.
Mind draws separately; Order targets an enemy anywhere and does not require
Twisted Fate to remain on the board. `twisted-fate.test.ts` covers all six rune
domains, empty/single-rune decks, response timing, recycling order, live locations,
primary removal, damage bonuses, Deflect, multiple copies, public projection,
and serialized continuation. The movement suite also verifies the official
Ride the Wind / Vilemaw's Lair example through public actions and suggestions.

Heimerdinger, Inventor gains complete activated abilities with an exhaust cost
from friendly legends, units, and gear. Runes, non-exhaust abilities, and other
passive/triggered text are excluded. Conditions, timing, card costs, and printed
Power symbols remain part of the gained ability; "me," "my Might," and "another"
refer to Heimerdinger as its new source. This follows the
[official Vendetta clarification](https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/).
The donor need not be ready or meet the ability's condition. Once finalized,
the ability is independent of the donor, although references to Heimerdinger's
current characteristics still require his original board incarnation.

`activatedAbilities` evaluates each granting effect once in timestamp order
(Core 478.2 and 482), including abilities gained by earlier Heimerdingers.
Borrowed abilities use stable string identifiers containing the grant path and
incarnations; printed abilities retain numeric indices. Losing a donor cannot
make a stale command select a different ability. Reentry establishes a new
timestamp. Legal-action suggestions, resource-payment activations, and public
engine projections all use the same effective-ability query.

`heimerdinger.test.ts` covers legend/unit/gear donors, exclusions, self-references,
printed domain costs, source conditions and Might, donor/source removal,
normal versus Reaction timing, Add during Deflect payment, additional card
costs, stolen donors, stable identifiers, multiple grant timestamps, reentry,
and exact serialized continuation. It verifies that borrowed Lee Sin and
Treasure Trove abilities do not also grant their unrelated passive/triggered text.

Mystic Reversal transfers control of a spell on the chain without replaying or
re-finalizing it. The new controller may keep its existing choices (even if
those choices are now illegal) or replace the complete target/destination set.
New choices must all be legal; if no complete set exists, the instruction to
make new choices is negated while control still changes (Core 750–755).
The pending decision is serialized as `spellChoices`; `keepChoices` and
`remakeChoices` are engine actions with atomic validation and legal suggestions.

Remaking choices fires targeting events again, including when choosing the same
unit, but charges no play costs, including Deflect. Original Hidden location
restrictions, additional-cost decisions, finalized damage bonuses, and delayed
chain-exit recycling remain attached. Resolution uses the new controller, while
ownership, original finalization history, and the final destination's owner are
preserved. A stolen counterspell may target the currently resolving Reversal;
it will then mistarget after Reversal leaves the chain.

`mystic-reversal.test.ts` covers both decisions, illegal/missing choices, complete
destination replacement, impossible choices, targeting triggers, countering,
nested control changes, Hidden restrictions, optional additional payments,
finalized bonuses, Kai'Sa recycling, history/ownership, legal suggestions, and
exact serialized continuation. These are headless engine checks; no UI or
hosted-service behavior is implied.

Zhonya's Hourglass uses the Origins errata's mandatory replacement: a friendly
unit's death is replaced by killing the Hourglass, then healing, exhausting and
recalling that unit. Competing effects and simultaneous victims use a
`deathReplacement` prompt with `chooseDeathReplacement`. The affected unit's
controller chooses the replacement; simultaneous effects from different
controllers execute in turn order (Core 370–374). Replacement instructions run
before unmodified simultaneous deaths. Replaced deaths do not trigger Deathknell
or spell-kill rewards, but a replaced kill still pays a kill cost (Core 357.2.a).

The same kill path handles spell instructions, lethal damage, combat cleanup,
and costs. A private `suspendedAction` holds the starting checkpoint and accepted
decision journal, allowing synchronous execution to resume deterministically
through each caller without duplicating events, resource payments, or random
operations. The public projection excludes this checkpoint. Invalid decisions
leave the pending state untouched; concession remains possible. This mechanism
handles replacement ordering and optional payments, including resource inputs at
the interrupted payment point. The Boss also uses this path for its combined resource, exhaust, and buff cost.

Highlander's delayed protections are separate, attributed instances rather than
a single boolean. Applying one consumes only that instance; turn expiration and
zone changes clear them. They participate in replacement ordering alongside
Hourglass. A recalled unit keeps its incarnation, counters and other statuses,
with healing and exhaustion applied explicitly. Hidden Hourglass must first be
played; its replacement then protects friendly units anywhere. Cleanup corrects
gear and rune locations to their controller's base (Core 323.6), including an
Hourglass entering from Hidden. This corrective recall is not movement and
preserves readiness.

`zhonyas-hourglass.test.ts` covers single and simultaneous deaths, competing
Hourglasses/Highlanders, cost and prior-prompt interruption, combat, both players'
choices, kill attribution and Deathknell, Hidden play, borrowed ownership,
Lair recalls, invalid commands, concession, legal-action enumeration, projection
privacy, and exact JSON continuation. Guardian Angel adds a focused equipment replacement below. Unit-gear
transformations and general recursive replacement interactions from later sets
remain outside the scope of these Origins tests.

Unlicensed Armory exhausts and discards one card to target a friendly unit. Its
resolved ability creates a delayed replacement that lasts this turn and follows
the unit's current board incarnation independently of the Armory. The first
applicable death offers its original ability controller a `replacementPayment`
decision. `payDeathReplacement` either pays one Fury Power (or universal Power)
to heal, exhaust, and recall the unit, or declines and lets the death proceed.
A selected opportunity is consumed on decline too. Selecting another competing
replacement first can leave the Armory protection available for a later death.

This payment is a cost within instructions, so spell-only resources cannot pay
it. Runes and Reaction Add abilities can supply resources at that precise point
(Core 445.2.c), while normal abilities, reactions without Add, and ordinary
passes cannot interrupt. Add resolution defers cleanup until the interrupted
replacement/kill finishes, including when that kill comes from lethal combat
damage or paying another card's costs. Resource inputs are part of the private
execution journal; rejected payments preserve already accepted inputs, and JSON
continuation does not duplicate payments, discards, or events. A copied Armory
ability retains the printed Fury symbol and identifies its new source.

`unlicensed-armory.test.ts` verifies activation costs and target legality,
accepting/declining payment, wrong-domain and restricted Power, rune and Add
payment windows, source destruction, target departure, turn expiration,
competing Hourglasses and independent Armory effects, Heimerdinger, kill-cost
payment, combat cleanup, action suggestions, projection privacy, and exact
serialized continuation. The executable definition uses the official Origins
errata; imported display text is preserved.

The Boss applies to a buffed unit its controller controls while the legend can
pay its exhaust cost. Its optional replacement requires one unrestricted Power,
exhausting the legend, and spending exactly one buff from that unit. The official
[card image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b132becb843b2cf418cb110ead64758f49f51554-744x1039.png)
and gallery use a rainbow symbol. The Origins errata uses `[C]` for both the old
and new wording; the implementation preserves that printed unrestricted symbol
while applying the corrected replacement and cost structure. All six domains
can pay; spell-only resources cannot pay a replacement cost.

The payment prompt identifies the resource cost, exhausted source, and spent
buff. It validates and pays the complete cost before healing, exhausting, and
recalling the unit, without an intervening cleanup after spending its buff.
Declining leaves the legend ready and the buff unspent, suppressing another
offer for that same unit's current death event. Other simultaneous victims can
still be chosen. Once paid, the exhausted legend cannot protect another victim
until readied. Its friendly-conquer trigger uses the chain and readies the legend
when resolved; it does not trigger on opponents' conquests or holding. Self
recipients include the source's matching legend-zone incarnation.

`the-boss.test.ts` verifies all printings, six Power domains, payment failure and
decline, buff eligibility, exact counter spending, exhausted-source exclusion,
simultaneous victims and order, competing Hourglass, Add during lethal cleanup,
kill costs, borrowed ownership, conquest and reuse, hold/opponent exclusions,
public cost projection, legal suggestions, and JSON replay. Catalog checks now
require executable definitions for the complete 376-printing Origins/Proving Grounds pool.

## Spiritforged equipment

Doran's Blade, B.F. Sword, Long Sword, Sterak's Gage, and Blade of the Ruined King
have executable definitions. Equip uses the chain, friendly targets, printed
Power, and any sacrifice cost. Quick-Draw gives Reaction timing and a separate
play trigger that attaches without paying Equip. Attached gear's printed
abilities are inactive. These five cards have no appended Effect Text.

Attachment links preserve board incarnations and add printed Might Bonuses.
Attached gear follows its unit's location while retaining its own controller,
readiness and statuses. This is not movement. Departure of either object breaks
the link; surviving gear detaches at the unit's old location and cleanup recalls
it if necessary. Control changes do not transfer the gear. Equip emits an
`equipped` event in addition to attachment; Quick-Draw only attaches. See Core
435–436, 716–725, and 818–819 in the linked rules profile.

`equipment.test.ts` covers five definitions, costs, target validity, stacking,
Quick-Draw reactions, movement and combat recall, control changes, death and
return, lethal damage after losing equipment, suggestions, public projection,
and serialized continuation. The import checks preserve all 288 Spiritforged
printings without relaxing completeness or allowing unsupported deck entries.

Serrated Dirk, Doran's Shield, Cloth Armor, Hexdrinker, and Boots of Swiftness
append Assault, Tank, Shield, Deflect, and Ganking respectively to their attached
unit. These grants are queried from the current attachment rather than copied
into permanent unit modifiers. Multiple equipment and native keywords combine;
leaving the unit removes only that equipment's contribution. The gear's own
Effect Text does not make the gear apply those abilities to itself. The unit
keeps the grants if its controller changes while the gear's controller does not.

Brutalizer adds its printed +1 Might Bonus and an additional +2 while its current
attachment was established during this turn. The attachment link records that
turn alongside the target's incarnation. Movement preserves it, turn changes
end the extra bonus, and a later successful attachment records its new turn.

`equipment-keywords.test.ts` exercises all six definitions through public actions:
combat-only Might bonuses, stacked Assault, Tank assignment order, additional
Deflect payments, Ganking permissions, removal and return, control changes,
Brutalizer expiration and reuse, and JSON continuation.

Recurve Bow, Warmog's Armor, Trinity Force, Boneshiver, Doran's Ring, Eye of the
Herald, and Sacred Shears append triggered abilities to their top-most unit.
`triggeredAbilities` combines native and attached triggers with separate stable
identities. Trigger source, controller, self-reference and location belong to the
unit. Multiple equipment produce separate triggers; equipment controller changes
are independent. Arena's explicit activation of conquer effects uses the same
query, so it includes appended conquer abilities.

Death processing captures the unit's effective triggers before detachment. Sacred
Shears therefore supplies its Deathknell when the unit dies, including sacrifice
costs and Karthus duplication. Killing the gear, returning the unit, or replacing
the death does not trigger that granted Deathknell. The existing serialized chain
retains each captured ability after the source leaves.

`equipment-triggers.test.ts` covers all seven definitions, attack/defend targets,
stacked triggers and ordering, self/controller attribution, hold scoring and
victory, resource and discard sequencing, token placement, native and granted
Deathknells, control changes, replacement and cost boundaries, and JSON replay.

## Spiritforged Gold

Gold is a gear token with a Reaction Add ability. Activation exhausts and kills
the selected Gold as costs, then immediately adds unrestricted universal Power
without adding a chain item. Normal payment rules allow that Power to pay a
printed domain cost. Tokens leaving the board cease to exist rather than staying
in the trash. Gold can supply resources during a pending replacement payment;
its sacrifice participates in the same deterministic execution journal.

Trove Golem, Chemtech Cask, Black Market Broker, Wages of Pain, Plundering Poro,
Treasure Hunter, Eminent Benefactor, Honest Broker, World Atlas and Cull create
exhausted Gold at base. Token instructions explicitly carry entry exhaustion,
which is applied before play triggers. Unit-specific ready permissions are not
consumed by gear. Hidden's unit-placement restriction does not redirect gear
tokens to the Hidden battlefield (Core 811.1.d.5).

`gold-tokens.test.ts` covers all eleven definitions, entry and ready timing,
resource activation during chains and replacement payments, universal Power,
hold/conquer/move/death/play triggers, attached abilities, optional Cask costs,
Hidden plays, token removal, and serialized replacement continuation.

## Weaponmaster

Weaponmaster adds a separate optional play trigger per instance of the keyword.
It targets a friendly Equipment, including an attached card with inactive Rules
Text. On resolution, `equipPayment` offers that card's Equip costs with one less
Power. `payEquip` accepts or declines the payment. The remaining Energy and
non-resource costs still apply, with normal rune and Reaction Add permissions
inside the payment. Spell-only resources cannot pay this ability's cost.

This process references Equip without activating it (Core 725.3 and 821). It
creates no additional Equip chain item and does not choose the Weaponmaster unit
as a target. Successful payment attaches to the same surviving unit incarnation.
Sacrificing that unit can leave the Equipment unattached; replacing its death
can preserve the unit and allow attachment. Source departure before resolution
prevents the attachment and payment. Attached Equipment may transfer without
changing its controller or readiness. General passive Equip-cost modifiers await
the definitions that require them.

Armed Assailant, Sentinel Adept, Combat Chef, Veteran Poro, Master Bingwen and both
Ornn, Forge God printings now have executable definitions. Armed Assailant retains
its separate Accelerate payment. Ornn has Deflect 2 and gains Might from all
friendly gear, including Gold and attached gear, in addition to equipment bonuses.

`weaponmaster.test.ts` covers all six definitions, optional decisions, target
legality, inactive Equip transfer across locations, resource and sacrifice costs,
source departure, Add during payment, nested death replacements, public decision
projections, legal suggestions, Ornn's live Might, and exact JSON continuation.

## Attachment actions and triggers

Successful Equipment attachments emit an ability event for the top-most unit
and retain the player performing the attachment. Jax, Unrelenting uses this
event for its optional one-Energy draw, alongside Weaponmaster. Equip,
Quick-Draw, Weaponmaster and other attachment instructions can all trigger it.
An opponent attaching gear to Jax does not satisfy “you attach.” Reattaching
the same pair, detaching, or following a unit's movement creates no new
attachment event (Core 435.1.g–i). A finalized draw survives Jax's departure.

Grandmaster at Arms distinguishes detached Equipment, costing one Energy and
exhaust, from attached Equipment, costing exhaust only. Both targets must be
friendly and keep their required attachment state through resolution. Angle
Shot chooses a unit and Equipment with the same controller; ownership need
not match. It chooses whether to attach or detach during resolution, then
draws even if that instruction cannot act. Detach affects only the specified
pair. Removing gear can cause lethal cleanup and corrective recall at a
battlefield. Collective target validation now supports shared control.

Gearhead doubles each attached Equipment's printed Might Bonus. It does not
double appended abilities such as Brutalizer's attachment-turn +2. Accelerate
retains its normal Energy and Mind cost.

`attachment-actions.test.ts` verifies all four definitions and their alternate
printings, event actor and no-op boundaries, paid and declined triggers,
attachment transfer, target restrictions and revalidation, death and recall
after detachment, additive versus doubled Might, source departure, action
suggestions, and exact serialized continuation.

## Granted Quick-Draw and Hidden equipment

Quick-Draw is an effective keyword used for both Reaction timing and its play
trigger. Jax, Unmatched grants it to friendly Equipment everywhere, following
the [Spiritforged errata](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-errata/).
The grant applies after entering the board as well as in hand and other zones.
Native Quick-Draw and multiple grants still produce one attachment trigger.
Losing Jax removes future play permission; a finalized trigger remains
independent of the granting source.

Spinning Axe has native Quick-Draw, an unrestricted one-Power Equip cost, and
Temporary. Its printed Temporary ability is inactive while attached and resumes
when detached, killing the gear at its controller's next Beginning.

Edge of Night's corrected Hidden play trigger uses the battlefield where it was
played, even though cleanup recalls the gear before its attachment resolves.
The implicit Hidden restriction is represented separately from an explicit live
“here.” Targets must remain at the original battlefield, and Hidden permanent
play effects still require their source's board incarnation to exist (Core
811.1.d.3.a). Moving the source within the board does not change that original
play location. Playing Edge of Night from hand supplies no inherent attachment
trigger. The [official FAQ](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-faq/)
explains both Jax's everywhere grant and Edge of Night's corrective recall.

`quick-draw-hidden.test.ts` covers these three definitions and Jax's alternate
printing, closed-chain timing, redundant grants, source departure, Temporary
activation boundaries, unrestricted Equip payments, Hidden target validity,
Blastcone Fae source movement versus departure, suggestions, and JSON replay.

## Guardian Angel

Guardian Angel appends a death replacement to its attached unit. The unit is the
ability's source and its controller controls the replacement; the named gear is
the object sacrificed (Core 136.2.d, 374). This remains true when the unit changes
controller while the gear does not. The gear goes to its owner's trash, and kill
attribution identifies the protected unit and that unit's controller.

The replacement is available only while that specific Equipment remains attached
to the same unit incarnation. It heals, exhausts, and recalls the unit after
killing the Angel, preserving the unit's other statuses and preventing its
Deathknell. Detaching, transferring, or destroying the gear updates protection
immediately. Multiple Angels have distinct replacement identities and compete
with Hourglass and other protections through the existing decision mechanism.
The prompt identifies the unit source and the named `sacrifice` separately.

`guardian-angel.test.ts` covers attachment scope, detachment and transfer, lethal
cleanup after gear destruction, borrowed ownership and control, replacement
ordering, simultaneous deaths, sacrifice costs, combat, event attribution,
suggestions, projections, and exact serialized continuation.

## Mech tags and keyword grants

Experimental Hexplate appends the Mech tag to its attached unit while preserving
printed tags. The exported `tags(state, card)` query resolves these additions for
the current board incarnation; detachment and zone changes remove them. Target
filters and tag-dependent conditions use this effective query. Multiple copies
of the same granted tag do not duplicate it.

Bubble Bot can ready another friendly Mech, including a Hexplate bearer. Its
target is checked again on resolution. Forecaster grants friendly Mechs Vision,
including itself; separate copies supply separate play triggers. Gaining the tag
after entry does not create a retroactive trigger. Breakneck Mech enters ready
only with another friendly Mech and grants friendly Mechs Deflect and Ganking.
Mechanized Menace grants them Shield. These grants follow the unit's current
controller, even when its attached Equipment has a different controller.

`mech-tags.test.ts` exercises these interactions through public actions, including
response-time detachment, actual Ganking movement, Deflect payment, defending
Might, control changes, and exact JSON continuation. General characteristic layering and tag-sensitive last-known information remain
incomplete. The rules-defined Mech token is supported as described below.

## Rules-defined Mech and Sand Soldier tokens

The imported gallery snapshot omits these two tokens. `rule-tokens.ts` defines
their internal identities from Core 187.3–187.4 and exports separate
`ruleTokenProvenance`: Sand Soldiers are domainless 2-Might Shurima units, and
Mechs are domainless 3-Might Mech units. Their cost is treated as zero
(Core 185.3), and neither can be included in a deck. The original gallery
snapshot, generated printings, and gallery provenance remain unchanged.

Assembly Rig pays Energy, Fury Power, exhaustion, and recycling a unit from trash
before its ability creates a Mech. Ferrous Forerunner's Deathknell plays two
Mechs at its controller's base. Production Surge creates one and draws, with a
two-Energy discount when its controller already controls a Mech at finalization.
Experimental Hexplate's effective Mech tag qualifies for this discount.

Rumble, Scrapper grants +1 Might to all friendly Mechs, including itself, and
plays a Mech at base when it holds. Its `taggedMight` grant is additive and follows
current tags, controller, and board presence. Losing that bonus can make damage
lethal during cleanup. Royal Guard's play trigger creates a Sand Soldier at its
current location; it cannot use a stale location after leaving the board.

`rule-tokens.test.ts` checks these behaviors through public actions, including
invalid payments, stolen Forerunners, extra Deathknells, separate Vision timing,
token cessation on zone changes, deck rejection, and serialized continuation.
Desert's Call now uses Repeat as described below; additional producers with reflexive targeting remain unsupported.

## Repeat and bulleted modes

Repeat is an optional additional cost paid during finalization. Each selected
instance can be paid once and adds one ordered execution of the instructions to
the same chain item (Core 820). It does not create another spell, another
finalization, or another play. Countering that item prevents every execution.
Bulleted modes are selected before payment, separately for each execution
(Core 355.3, 820.2). Unbulleted resolution-time choices retain their existing
`chooseOption` prompts.

`play`, `activate`, and `chooseTargets` accept `repeat`, an array of paid instance
indices, and `modes`, one bulleted mode index per execution when the ability is
modal. Targets and movement destinations are submitted in execution order.
`finalization.ts` compiles the choices into independent target slots and effect
references, preserving per-execution restrictions, relative destinations, and
separate remembered and inspected-card keys. Nested reflexive abilities retain
their own target scopes. Deflect is charged for every target occurrence.
Resource payment preserves the domain requirement of each Repeat cost, including
ANY Power, separately from the base cost and Deflect. Non-resource Repeat costs
use the existing card-cost pipeline.

Temporal Portal supplies an additional independently payable instance for each
resolved grant. It uses the next spell's printed cost, before reductions, and
its grants are consumed at successful spell finalization even when declined.
They expire at turn end and are visible in the public projection. Marai Spire
reduces each paid Repeat instance's Energy cost by one for its controller,
floored at zero. General spell discounts apply once to the finalized total;
they are not copied as instructions. This follows the official
[Spiritforged FAQ's Temporal Portal example](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-faq/).

Mystic Reversal retains the paid Repeat instances while permitting new modes,
targets, and movement destinations. Choice generation covers normal plays,
pending effect-driven plays, activated and triggered abilities, and stolen
spells. JSON state retains both finalized instructions and the original choice
template when needed.

Authored definitions now include Blood Rush (using its turn-duration erratum),
Piercing Light, Desert's Call, Feral Strength, Frigid Touch, Rocket Barrage,
Temporal Portal, Bellows Breath, Marching Orders, Called Shot, Bonds of Strength,
Danger Zone, and Marai Spire. `repeat.test.ts` verifies their public commands,
atomic rejection, per-occurrence Deflect, independent targets and modes,
repeated inspection, token placement, movement choices, Hidden costs,
spell control, printed-cost reductions, stacked grants, and serialization.
Further Repeat-related cards, cost modifiers, and later-set abilities still
require authored behavior and focused tests.

## Costs within instructions and the remaining printed Repeat spells

Hard Bargain, Temptation, and Thwonk complete authored behavior for the imported
Spiritforged spells bearing printed Repeat. This does not complete Spiritforged
or the broader audit of every interaction.

Hard Bargain targets a finalized spell. On each execution, its current controller
receives an `effectPayment` prompt and answers `payEffect` to pay the exact cost
or decline. Declining counters that target. A repeated choice of the same spell
requires separate payments while it remains on the chain; an earlier counter
removes the target and prevents a later payment request for it. Different targets
may ask different players to pay.

The generic `payCost` effect suspends resolution with separate paid/unpaid
continuations. Runes and eligible Reaction Add abilities are available during
payment (Core 445.2.c); ordinary plays, passing, and non-Reaction activations
are not. Spell-only resources cannot pay a cost within instructions. Nested Add
abilities restore the parent payment prompt, and cleanup waits for the parent
resolution. A zero resource cost proceeds without offering a decline
(Core 445.1.a). Accepted/declined payments and their costs appear in the public
event log.

Temptation chooses each movement destination at finalization. That destination
must contain a unit controlled by the moved unit's controller, including when
the destination is a base. The `friendlyOccupied` movement restriction is
rechecked on resolution; losing the required occupant negates the move.
Repeated executions have independent destinations and preserve readiness.
Thwonk's `attacking` target filter requires the unit to be at the current combat
and controlled by its attacker. Defenders, units elsewhere, and former attackers
that have left combat fail that filter. It may choose the caster's own attackers.

`repeat-interactions.test.ts` covers these public actions, invalid payment
commands, resource restrictions, repeated payment routing, destination changes
in response, combat target revalidation, suggestions, projections, and exact
serialized continuation.

## Sand Soldier spells and linked token instructions

Guards! and Arise! use their current official errata: a token-playing instruction
followed by a separate reflexive trigger. See the
[Guards! erratum](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-errata-updates/)
and [Arise! erratum](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-errata/).
The spells finish resolving before those triggers finalize; each trigger uses
the chain and provides a response window (Core 388–389).

Token effects accept an `Amount`, evaluated when the instruction resolves, and
an optional `remember` key that saves each created object's ID and incarnation.
A `reflexive.selection` links that saved group to the child source and makes its
first object the child subject. `linkedCards` filters restrict child targets to
that exact group. Losing an object to a zone change invalidates its reference;
moving it on the board does not. Repeat finalization namespaces both the saved
group and its link independently for every execution.

Guards! plays one Sand Soldier at a legal chosen location, or at its original
battlefield when played from Hidden. Its optional reflexive trigger charges one
Order Power during finalization (Core 388.4), then readies the linked token on
resolution without targeting it. Declining does not change readiness; a token
that has left the board cannot be readied. The original spell's Hidden discount
does not waive the trigger's cost.

Arise! counts currently controlled Equipment, including attached Equipment, as
its token instruction resolves. It plays that many Sand Soldiers, then its
reflexive trigger chooses zero, one, or two from that execution's created group.
Older Sand Soldiers and tokens made by another Repeat execution are not eligible.
Other friendly gear and opposing Equipment do not contribute to its count.

`sand-soldiers.test.ts` covers those behaviors through public commands, including
responses, optional payment, independent Repeat links, legal-action suggestions,
and serialized continuation during placement and trigger finalization.

## Emperor of the Sands and Azir, Sovereign

Emperor of the Sands grants Weaponmaster to friendly units named Sand Soldier.
The `namedKeywords` field models the continuous name-based grant; existing
Weaponmaster handling supplies its separate play trigger and discounted Equip
payment. Mechs, Recruits, enemy Sand Soldiers, and other Shurima units do not
receive the grant. Both imported legend printings use this executable definition.

`playedTags` records the effective tags of successfully played objects for each
player. It is updated by permanent/token entry and completed spell resolution,
and reset for both players at the start of every turn. The `{ playedTag }`
condition reads that history. Emperor's activation costs one Energy and exhausts
the legend, and is available only after its controller has played Equipment in
that turn. Having, attaching, or hiding Equipment does not count. Equipment that
has subsequently left the board still counts; playing it from Hidden counts.
The public projection includes this public history without exposing hidden cards.

Azir, Sovereign has Accelerate and an optional attack trigger that chooses any
number of friendly token units. The `token` filter excludes ordinary units and
gear tokens. `eventLocation` preserves the triggering battlefield, and
`moveToEventLocation` moves the selected units there together, keeping their
readiness and applying ordinary effect-movement restrictions. The destination
comes from the attack event, independently of Azir's live position or subsequent
departure (Core 359.3.f.3); leaving or changing the source does not erase the
trigger. Empty-field conquest and defending do not generate his attack ability.
Both unit printings share the behavior.

`azir.test.ts` checks activation gating, turn history, Hidden plays, the named
grant, Weaponmaster interaction with Guards!, Accelerate, token target legality,
optional selection, response windows, snapshot destinations, and serialized
continuation through public commands.

## Movement, linked Equipment targets, and granted abilities

Azir, Ascendant and Relentless Pursuit choose their Equipment targets before
resolution (Core 355.5, 355.8, 355.12). The later decision whether to perform the
optional attachment is a `chooseOption` instruction during resolution. Relentless
Pursuit uses the [current erratum's](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-errata-updates/)
“up to one” wording, so it permits no Equipment target. Azir's current wording
instead requires choosing one of the chosen unit's Equipment, even if the
attachment will be declined. Its ability therefore needs an equipped friendly
unit at finalization under the current target rules.

`TargetSpec.attachedToTarget` requires an exact attachment to the unit in another
target slot. The engine checks this at finalization and when each instruction
references that target. It also checks the referenced unit's current eligibility
and original incarnation. Detachment or a unit zone change cannot make a
previously chosen Equipment valid for a different unit. Suggestions filter the
linked targets and Repeat compilation rebases the target indices.

Azir exchanges his and the chosen unit's current locations together, keeping
readiness and moving their attachments with them. He then offers the optional
transfer only while the chosen unit remains equipped. Attachment is not an Equip
activation and creates no Equip event. His Action costs one Calm Power and may
be used only once per turn; the alternate printing shares the definition.

Relentless Pursuit moves its friendly target, optionally attaches the selected
Equipment with the same controller, and grants that unit a conquer ability for
the rest of the turn. `grantTrigger` stores a real triggered ability on the unit
instead of a delayed observer controlled by the spell's caster. Subsequent
triggers have the unit as their source and its current controller as their
controller. Thus the ability persists through movement and control changes,
can trigger on later conquests, and is removed at turn expiration or on leaving
the board. Each Repeat execution can grant a separate instance.

`movement-equipment.test.ts` verifies target restrictions, optional attachment,
response invalidation, exchanges, once-per-turn limits, optional conquer return,
grant expiry and zone changes, control changes, Repeat, and serialized choices
through public engine actions.

## Strike Down, Deathgrip, and remaining basic spell effects

Strike Down uses the new `equipped` target filter and the existing attachment
relationship filter. It chooses an equipped friendly unit, an enemy unit, and
an Equipment attached to the first unit. On resolution the first unit deals
its current Might as damage, then the chosen Equipment detaches. Equipment
bonuses count before detachment, and damage attribution belongs to the unit.
Losing the last Equipment in response invalidates the unit target and its Might
reference, matching the Core 359.3.e.12 Strike Down example. If another Equipment
remains attached, the damage instruction can still resolve even if the chosen
Equipment has become invalid. If only the enemy target disappears, detachment
still occurs.

Deathgrip follows its [official erratum](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-errata/).
The first friendly unit is a target killed on resolution, not a cost. The second
friendly unit must be different. Its Might gain requires an actual kill and
uses the victim's last known Might, including Equipment and other modifiers.
The draw is an independent instruction. Replaced or invalidated kills therefore
do not grant Might but still draw. Repeat keeps each execution's remembered
values separate and cannot reuse the Might of an already absent victim.

Detonate remembers the target gear's controller before killing it, then makes
that controller draw two. Ownership does not determine who draws. A target that
leaves in response prevents the linked draw. Factory Recall returns a gear to
its owner's hand, clearing attachment and control as it leaves; gear tokens
cease to exist instead of entering a hand.

Premonition draws three as a Reaction. Punch First gives five Might for the turn.
Show of Strength counts current friendly Mighty units on resolution, including
continuous Equipment bonuses. Defiant Dance gives two distinct units +2 and -2
Might for the turn without a minimum-Might floor. On the Hunt readies all friendly
units, excluding gear and enemy units.

`spiritforged-spells.test.ts` verifies these nine definitions with public actions,
response windows, replacement and target invalidation, stolen ownership,
attachment changes, Repeat, and serialized continuation.

### Battlefield and turn-wide Spiritforged spells

Against the Odds counts enemy units at its friendly target's current battlefield
when it resolves, granting twice that count as a fixed Might modifier for the
turn. Sudden Storm checks whether its target is currently attacking and deals
four damage instead of two in that case. Both reject base units. Emperor's
Divide moves any selected friendly units from one battlefield to base, preserving
readiness; Hidden limits its targets to the original hiding location.

Blood Money snapshots the legal target's controller before attempting its kill,
then plays one exhausted Gold for an enemy or two for a friendly victim.
Following Core Rules 359.3.e.13–14, a death replacement still permits this linked
instruction, while a target that left or exceeds two Might makes both instructions
inapplicable. Repeat namespaces the remembered controller independently.

Bushwhack establishes a turn-wide entry modifier for every later friendly unit,
including played tokens, and plays one exhausted Gold. This modifier is separate
from next-unit readiness and does not override an explicit exhausted instruction.
Rally the Troops draws one and creates a turn-long play observer. Each subsequent
friendly unit play generates its own responseable buff trigger referring to that
unit's incarnation. Existing units, enemy units, and gear do not trigger it;
ordinary buffs do not stack. Both effects expire during turn cleanup.

`turn-spells.test.ts` exercises these six definitions through public actions,
including changing battlefield counts, attacking versus defending units, target
invalidation, death replacement, token plays, Hidden, Repeat, trigger responses,
turn expiry, and JSON continuation. The `Amount` count expression now supports a
referenced location and multiplier; delayed abilities support filtered play
observation, and remembered snapshots support controller-dependent branches.

### Chain counters and Void Rush

Not So Fast chooses a specific enemy chain item, including activated and
triggered abilities, provided it chooses a friendly unit or gear. The engine's
`chain` target kind binds the unique chain-item ID, independently of its source
card's incarnation. Candidate generation, finalization, and resolution all check
the item's current controller and chosen objects. Moving a chosen unit on the
board preserves the choice; leaving the board invalidates its incarnation.
Countering an ability removes the ability rather than its source, and does not
refund its costs, following Core Rules 359.3.e.9.a and 426.

Riposte instead chooses a friendly unit and a spell. It snapshots the spell's
printed Energy cost before countering it, then grants that much Might for the
turn. The friendly unit can become invalid without preventing the counter;
an invalid spell prevents the linked Might grant. Downwell returns all units
and gear to their owners' hands, clearing attachments and temporary statuses.
Tokens leave play, while runes and legends remain.

Void Rush follows its [official erratum](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-errata/):
reveal two, optionally banish one and queue its discounted play, then draw the
unselected cards. The selected card finalizes after Void Rush finishes. If its
play is cancelled, it remains banished rather than being drawn. Drawing a saved
selection emits draw events without attempting additional draws from a short
or empty deck. Repeat keeps each selection and remainder independent.

Drag Under discounts Energy by two outside the controller's hand. Pending plays
check their saved origin rather than their temporary chain zone. Its discount
stacks with Void Rush's two-Energy reduction while preserving the printed Power
requirement and battlefield target restriction.

`counter-chain.test.ts` and `void-rush.test.ts` exercise these five definitions
through public actions, including legal suggestions, responses, source departure,
changes of control, target invalidation, Repeat, payment boundaries, public
reveal events, cancellation, and JSON continuation.

### Counter Strike and Switcheroo

Counter Strike installs an attributed, one-use damage prevention on a unit's
current incarnation, then draws one. It handles spell, ability, unit, and combat
damage, including bonuses. Zero damage does not consume it. When prevention
effects overlap, the unit's controller chooses which applies; unused instances
remain. The replacement journal preserves these choices across serialization.
Combat assignment considers the protection without exempting the unit from Tank
or other assignment requirements. Prevented damage emits no damage trigger.

Switcheroo snapshots both units' signed effective Might and applies equal,
opposite modifiers for the turn (Core Rules 143.2.c.1 and 434). Later Equipment,
Shield, and other changes still apply. Both targets must remain legal units at
the same battlefield. Hidden and Repeat retain their targeting restrictions.

`swap-prevention.test.ts` covers replacement choices, combat assignment, expiry,
zone changes, damage sources, existing damage becoming lethal, reactions,
Equipment, Hidden, Repeat, and JSON continuation.

### Here to Help and Arcane Shift

Here to Help privately selects an optional unit from hand, reduces its Energy
cost by three, and requires a controlled battlefield when that unit finalizes.
Power and additional costs remain payable. Pending plays retain mandatory
location requirements, including Hidden's battlefield. Compatible requirements
all apply; mutually contradictory requirements allow an inclusion-maximal
compatible set (Core Rules 355.17 and 811.1.d.5). Warden still restricts the play.
This follows the timing clarified in the official
[Vendetta patch notes](https://playriftbound.com/en-us/news/announcements/core-rules-vendetta-patch-notes/).

Arcane Shift banishes its friendly target, queues its owner's free play, deals
three damage to an enemy unit at a battlefield, and banishes itself. The pending
play preserves battlefield control until finalized or cancelled, as clarified
in the official [Unleashed FAQ](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/).
Tokens cannot return from banishment. Invalid targets do not prevent independent
instructions. A spell leaving the chain stops its remaining instructions,
including later Repeat executions (Core Rules 359.3.e.15).

`spell-unit-plays.test.ts` covers private selection, payment, location legality,
Hidden, changed control, Warden, cancellation, invalid targets, tokens, Repeat,
and JSON continuation through public actions.

### Hostile Takeover and control-effect lifetimes

Hostile Takeover has normal timing from hand and Reaction timing when played
from Hidden. It gains control of an enemy battlefield unit and readies that
same incarnation, subject to ready restrictions. Its delayed end-of-turn
ability removes the specific control effect and recalls the unit. Control
effects retain their timestamp order and the controller before the first
change (Core Rules 479.2 and 482), so returning control does not overwrite a
later effect or assume that the previous controller was the owner. Zone changes
clear the effects, and delayed abilities cannot affect a new incarnation.
Attached Equipment retains its controller while following the unit's location.

The return uses the chain and can be responded to. If the spell resolves in the
Ending Phase, it creates no return trigger (the explicit Hostile Takeover example
in Core Rules 359.3.e.16). The phase scheduler pauses phase progression while a
newly staged showdown or combat resolves, including when an end-of-turn effect
plays a unit to an enemy battlefield. Gaining the last enemy unit opens a
noncombat showdown before conquering; see the official
[Spiritforged FAQ](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-faq/).

`hostile-takeover.test.ts` covers timing, Hidden, targeting and Deflect, readiness,
combat staging, response invalidation, movement versus recall, multiple control
effects, Repeat, Equipment, delayed responses, zone changes, and JSON continuation.

### Play-location restrictions and movement prohibitions

Rockfall Path rejects unit plays, including Hidden units and tokens played by
other effects. Units can still move there. A shared restriction check applies
after ordinary play permissions and after effect-driven mandatory locations;
there is no fallback to base when a required token play is prohibited.

Perched Grimwyrm requires a battlefield conquered during the current turn.
Players retain separate public conquest history, reset for everyone at the next
turn. Holding does not qualify; conquering with the final point replaced by a
draw does. Warden and other restrictions still apply, including to pending
plays from Here to Help (Core Rules 355.17.b's explicit Grimwyrm example).
Rengar, Pouncing grants an additional play permission at the battlefield where
its controller has the attacker designation. Its Reaction timing, exhausted
entry, and Assault 2 apply normally; a noncombat showdown grants no attacker
designation, and prohibitions override this permission.

Minotaur Reckoner prevents either player's units from moving to base while it
remains on the board. Standard moves are rejected without exhausting units.
Spells may still choose the destination, but the move is negated on resolution;
other instructions still execute (Core Rules 358.3.a). Removing Reckoner before
resolution permits the move. Recalls from combat or card effects remain legal
because recalls are not movement (456–458).

`location-restrictions.test.ts` covers these definitions through normal moves,
combat, plays, Hidden, pending plays, tokens, reactions, suggested actions,
resource rollback, and serialized continuation. Rules references use the
[official Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Spiritforged unit entry, movement, and removal

Dunebreaker checks its controller's remaining hand size when entering the board;
its own card has already left hand. The structured `handSizeAtMost` condition
supports this threshold without a card-specific engine branch. Its hold ability
draws two cards independently of the normal turn draw. Eager Drakehound enters
ready, Void Drone discounts plays outside hand, and Dauntless Vanguard grants
play permission at occupied enemy battlefields.

Blast Corps Cadet, Frostcoat Cub, and Sea Monkey pay their optional costs during
play finalization and create respondable play triggers only when paid. Gem
Jammer grants temporary Ganking; Ribbon Dancer boosts another friendly unit
only after moving to a battlefield. Stellacorn Herder draws after any move, and
Simian Ancestor readies when its controller actually places a new buff.

Guardian of the Passage and Aspiring Engineer recover eligible cards from their
controller's trash. Disarming Rake and Pickpocket may kill either player's gear;
Pickpocket creates exhausted Gold only after a successful kill. Gold tokens have
zero Energy cost and are legal Pickpocket targets, as explicitly confirmed in the
[Spiritforged FAQ](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-faq/).
Beast Below returns its two targets independently. Windsinger and Sandshifter
recheck Might on resolution, and Windsinger's Hidden play trigger remains
restricted to its battlefield. Navori Scout, Laurent Bladekeeper, and Laurent
Duelist use the existing Deflect, Ganking, and Assault implementations.

`spiritforged-units.test.ts` verifies all 21 definitions through public actions,
including payment failures, hand-size boundaries, movement direction, expiry,
trash ownership, tokens, response invalidation, Hidden, and JSON continuation.

### Untargetability

Ruin Runner cannot be targeted by enemy spells or abilities. Target candidates,
manual finalization, linked-target validation, and resolution all enforce this
restriction using the spell or ability's current controller. A spell that
changes controllers may mistarget Ruin Runner, or regain a legal target if its
controller changes back (Core Rules 757–758 and 355.9.b). Independent instructions
still execute when a target becomes illegal.

Ordinary card filters remain separate from targeting eligibility. Area effects,
combat damage, additional costs, and selections made during resolution can still
affect Ruin Runner. Trigger prompts exclude protected targets and mandatory
triggers without legal choices are removed. Spell-choice replacement and
suggested actions use the same eligibility check.

`untargetability.test.ts` covers enemy spells and activated/triggered abilities,
controller versus owner, rejected-action rollback, area and combat damage,
non-targeted selections, costs, trash recovery, spell control changes, and
serialized continuation. This follows the explicit Ruin Runner example in the
[official Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Conditional Deathknells

Lonely Poro checks whether it was alone, and Unsung Hero checks whether it was
Mighty, immediately before death. After death replacements finish, the engine
evaluates each dying object's own death-trigger conditions before any objects
in the remaining simultaneous death batch leave the board. This retains
Equipment bonuses, simultaneous aura sources, temporary Might, and the complete
set of nearby friendly units. The qualifying abilities survive zone changes and
remain fixed while awaiting finalization or resolution.

Other objects' death-observer abilities still evaluate after the event. A unit
that dies alongside another unit cannot observe that other death with a
board-only trigger. Death replacements suppress the replaced Deathknell;
changes caused by replacements are visible to the deaths that actually occur.
These timings follow Core Rules 383.2.c.2–3 in the
[official Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

`death-conditions.test.ts` covers alone and Mighty boundaries, combat, sequential
and simultaneous deaths, Equipment detachment, dying auras and Karthus,
replacements, sacrifice costs, reaction modifiers, ownership versus control,
non-death departures, and JSON continuation.

### Legend choices and Spiritforged utility cards

Legend filters select legends in the Legend Zone by default (Core Rules
355.9.a.4). Royal Entourage targets either player's legend during finalization,
then chooses ready or exhaust on resolution. Hall of Legends instead pays its
optional conquest cost during finalization and selects its controller's legend
during resolution, without targeting it (355.10.g). Neither choice is a
bulleted mode under 355.3. These distinctions follow the
[official Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

Buhru Captain can decline its play trigger or choose draw versus buff when it
resolves. Poro Snax draws on play and has a normal-timing draw ability requiring
Energy, Calm Power, exhaustion, and self-sacrifice. Heart of Dark Ice exhausts
to grant temporary Might to any targetable unit; Vanguard Armory exhausts to
play three Recruits with separate legal placement choices. Power Nexus offers
an additional point for four unrestricted Power after holding. Treasure Hoard
offers an exhausted Gold token for one Energy after conquering.

`spiritforged-utility.test.ts` covers all eight definitions through legend
selection, optional choices, response timing, countering, payment failures,
source/target departures, modifier expiry, token placement, event distinctions,
suggested actions, and JSON continuation.

### Conditional units and variable discounts

A structured `controlledCount` condition counts controlled board objects by
kind, tag, exclusion of the source, and presence in the controller's base.
Dropboarder checks for two gear when its play trigger occurs; the trigger can
be answered and still readies it if the gear count later falls. Direwing and
Xin Zhao, Vigilant instead use entry conditions and do not create ready
triggers. Direwing excludes itself from its Dragon count; Xin Zhao counts two
other units in base even when entering a controlled battlefield. Trusty
Ramhound continuously gains one Might while another friendly unit is here.

Battering Ram reduces Energy by the number of cards its controller has already
played this turn, with a one-Energy floor for that discount alone. Tokens,
activated abilities, and countered spells do not count. Later discounts can
reduce below the floor, and an explicitly free play stays free. Jaull-Fish
reduces Energy by two per currently Mighty friendly unit, including Might from
Equipment and other modifiers. Its discount can cover Accelerate Energy,
while its printed and additional Power costs remain due. The calculation
follows Core Rules 356.4.e–g in the
[official Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

`spiritforged-conditional-units.test.ts` covers all six cards through cost and count
boundaries, entry timing, responses, attachments, friendly/enemy counts,
field/base distinctions, movement, tokens, turn reset, pending plays, and JSON
continuation.

### Point prevention and hold discounts

Tianna Crownguard prevents opponents from gaining points while she is at a
battlefield, using her corrected text in the
[Spiritforged FAQ](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-faq/).
Holding and conquering still occur, record their history, and trigger abilities;
the final-point conquer draw also still occurs. Point effects and the first
burnout point are prevented. Further consecutive burnout points cannot be
prevented and retain their immediate victory check (Core Rules 432.3).
Prevention checks current control and location when each point gain occurs.

Forgotten Monument instead prevents holding and conquering there before each
player's own third turn. Control can change, but scoring history, point gains,
final-point draws, and hold/conquer triggers do not occur. Unrelated point
effects remain possible, as clarified in the same official FAQ.

Needlessly Large Yordle discounts two Energy and one Calm Power per actual
point gained directly from holding this turn. Prevented points and additional
points from triggered abilities do not count: scoring and other point gains
are distinct under Core Rules 470. The public `holdPointsThisTurn` counter
survives serialization and resets for both players at each turn boundary.
The Yordle also retains Shield 5 and Tank.

`spiritforged-scoring.test.ts` verifies these distinctions through public moves,
turn transitions, spell responses, resource payments, burnout, combat assignment,
control versus ownership, and JSON continuation.

### Spiritforged battlefield effects

Minefield puts two top deck cards into trash. This is neither discarding nor
killing and does not invoke inspection replacements. If the deck runs short,
it burns out, recycles the trash (including cards just transferred), awards an
opponent a point, and completes the remaining transfer. Direct deck transfers
share burnout handling with draws; look/reveal instructions remain exempt
(Core Rules 432.1.b–c). Each transferred card becomes public through the `trashed`
event. Ravenbloom Conservatory reveals the top card when its controller first
becomes the defender in a combat, once per player designation rather than once
per defending unit (Core Rules 383.4.f). A spell goes to hand without a draw
event; a non-spell is recycled. Shaco's inspection replacement can interrupt
this reveal before its remaining instructions.

Seat of Power draws for other battlefields currently controlled by the ability's
controller. Sunken Temple checks for one or more friendly Mighty units at its
battlefield when conquest occurs, using current Might including Equipment.
Its optional Energy payment is made during finalization. The qualified trigger
remains even if the Mighty unit leaves before resolution. The Papertree channels
one exhausted rune for each player when held; an empty rune deck does not
prevent the other player's channel.

Veiled Temple targets friendly gear during finalization. It optionally readies
that gear and, if it is Equipment, offers a detachment choice on resolution.
Detachment uses its current attachment, including a host changed in response;
a departed target is ignored. Detached gear at a battlefield is recalled by
ordinary cleanup. Targeting and conditional checks follow Core Rules 355.9–12,
359.3, and 383 in the
[official Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

`spiritforged-battlefields.test.ts` covers all six definitions through public
movement, combat, responses, optional payments, inspection replacements,
attachment changes, short/empty decks, player ownership, and JSON continuation.
These definitions use the engine's two-player model; allied multiplayer remains
outside its implemented scope.

### Returning cards as costs

Legion Quartermaster returns one controlled gear as a mandatory additional cost.
Emperor's Dais pays one Energy and returns one controlled unit at that battlefield
as the base cost of its optional conquest trigger, following the corrected text
in the [Vendetta errata](https://playriftbound.com/en-us/news/announcements/vendetta-errata-updates/).
Both payments occur during finalization, before players can respond. The Dais
plays its Sand Soldier at that battlefield only when the ability resolves.

Shared card-cost validation now supports returning units and gear and restricting
payments to the source's location. Choices are non-targeting, use control for
eligibility, and return actual cards to their owners' hands. Tokens may pay and
then cease to exist outside the board. Attached Equipment detaches, and returning
an equipped unit leaves its Equipment behind for ordinary cleanup. Leave-board
triggers from payments are queued normally. Ignoring a card's base cost does not
waive its additional return cost, and an impossible subsequent effect does not
refund payment (Core Rules 203–204 and 383.3).

`return-costs.test.ts` covers valid and invalid payments, atomic rejection,
attached Equipment, tokens, ownership, Treasure Trove's leave-board trigger,
Arcane Shift's pending play, a Warden preventing Dais token placement, suggested
actions, and serialized continuation. Equip payment suggestions use the current
Equipment source so location-sensitive costs retain the same context as manual
finalization.

### Forge battlefield passives

Forge of the Fluft grants each friendly legend a normal-timing activated ability
while its controller controls the battlefield. The legend exhausts to target a
controlled Equipment and a controlled unit, then attaches the Equipment on
resolution without activating Equip or paying an Equip cost. Native legend
abilities retain their IDs, multiple battlefield copies grant distinct abilities,
and losing control removes the grant. Heimerdinger sees the legend's granted
exhaust ability when deriving his borrowed abilities, following the dependency
order in Core Rules 478–482.

Ornn's Forge reduces the Energy cost of its controller's first non-token gear
play each turn by one. The engine records non-token gear plays regardless of
whether a Forge was controlled at the time. Gaining control does not reset that
history, nor does returning and replaying a gear. Hiding, playing units or
spells, and playing Gold tokens do not consume the discount. A zero-cost gear or
free face-up Hidden gear does. Multiple controlled Forges stack, Power costs
remain unchanged, and the public `nonTokenGearPlayedThisTurn` counter resets
for both players on each turn boundary. Cost calculation follows Core Rules
356.4–356.6 in the
[official Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

`forge-battlefields.test.ts` covers granting/removing abilities, ownership versus
control, normal timing, target legality and departures, reattachment, Heimerdinger,
multiple copies, discounts, zero-cost plays, Hidden, Gold tokens, replaying a
returned gear, turn reset, public projection, and JSON continuation.

### Spiritforged gear inspection and reveal-to-play triggers

Apprentice Smith reveals the top card on each move, draws a gear, and recycles a
non-gear. Ornn, Blacksmith privately looks at four on play or hold; only the
optional selected gear is publicly revealed and drawn. The rest are recycled.
Inspection selections now distinguish drawing from simply putting a card into
hand, so Ravenbloom Conservatory keeps its existing non-draw behavior. Drawing
from a bounded inspected set does not cause burnout when that set is short or
empty (Core Rules 414.1 and 432.1.c).

Rek'Sai, Swarm Queen and Void Burrower follow the
[Spiritforged FAQ errata](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-faq/):
reveal two, optionally banish one before its pending play, and recycle the rest.
Normal play costs remain payable; an unplayable selection stays banished.
Rek'Sai's attack trigger optionally permits units to enter her location when the
instruction resolves, in addition to normally legal locations (Core Rules 355.17
and 420.3.b.2). Warden's restriction still applies. If Rek'Sai has left the board,
normal play locations remain available without the extra permission. Void Burrower's friendly conquer trigger pays its optional exhaust
cost at finalization, before revealing cards on resolution.

`spiritforged-inspection.test.ts` covers response timing, private choices and
public reveals, wrong-kind and excess selections, short decks, Shaco's replacement,
play/hold/move/attack/conquer triggers, both players, declining either optional
step, full play costs, unit versus gear placement, departed sources, exhaust-cost
reuse rejection, and exact JSON continuation. Alternate printings share these
four authored behaviors.

### Combat results and win triggers

Combat now has a distinct result task after damage, lethal cleanup, healing,
attacker recalls, and their triggered abilities and responses. It precedes the
control/conquest task. A single surviving side wins; a recalled-attacker tie or
an empty battlefield has no result. If responses to cleanup or win triggers leave both sides at
the battlefield, another combat is staged before control changes. An already
determined result is retained when a unit joins in response to its win trigger. This follows
Core Rules 468.1–468.7 and the
[Spiritforged FAQ's combat-result clarification](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-faq/).

Draven, Vanquisher creates exhausted Gold for winning and has separately paid
Fury attack/defend Might triggers. Corrupt Enforcer discards on moving to a
battlefield and draws on winning. Glorious Executioner observes its player's
win once regardless of the number of surviving units. Draven, Audacious gains
one point for his first combat win each turn, before conquest; dying while in
combat gives the opponent one point, including death to a spell. Self win
triggers require their unit to remain at that battlefield when the result is
determined. First-per-turn trigger history is per ability and incarnation,
resets on both players' turn boundaries, and survives serialization.

`combat-win-triggers.test.ts` covers attacker and defender wins, no-damage wins,
mutual destruction, attacker-recall ties, distant observers, responses that
remove the surviving army, Hidden re-entry and restaged combat, death-before-win
and win-before-conquest ordering, Draven's final-point interaction, optional
Fury costs, repeated wins and next-turn reset, and JSON continuation.

### Dynamic Assault and Lucian conquest

Lucian, Gunslinger references his current total Assault when his attack trigger
resolves, independently of his Might. Printed Assault, temporary grants, and
Equipment grants add together under Core Rules 807.2. Changing attachments while
the trigger is pending changes its damage; a missing source or departed target
does not supply a stale value. Keyword-valued amounts use the same recipient
binding and Repeat target-offset handling as other dynamic amounts.

Ancient Warmonger dynamically gains Assault for enemy units at its location.
That keyword is referenceable while defending, but grants Might only while
attacking. Changes in enemy count immediately affect Might and lethal cleanup.
Its Accelerate remains a separate optional Energy/Chaos Power payment.

Purifier adds Assault to the Effect Text of each Equipment its controller
controls. Only attached Equipment grant it to their top-most unit; the grant
follows Equipment control rather than ownership or the unit's controller,
consistent with Core Rules 718.5 and 719. Multiple Equipment and their printed
keyword grants stack. Lucian, Merciless retains Weaponmaster and readies on his
first conquest each turn, including conquest of an open battlefield.

`spiritforged-assault.test.ts` covers summed grants, live attachment responses,
source/target departures, keyword references versus Might, defending and open
battlefields, enemy counts, lethal cleanup, Accelerate, Equipment ownership and
control changes, first-conquest limits, Weaponmaster payment, and serialized
keyword-damage resolution.

### Spiritforged graveyard plays

Fizz, Trickster targets an owned spell in trash with printed Energy cost at most
three. Its pending play ignores base Energy while retaining Power and additional
costs. The existing delayed recycling mechanism handles resolution and counters,
restores failed finalization to the original trash incarnation, and preserves
explicit self-banish instructions during resolution. Glasc Mixologist's optional
Deathknell targets an owned unit with printed Energy at most three and Power at
most one, ignoring both base costs without waiving mandatory additional costs.
These public-trash choices are targets under Core Rules 355.7–355.10; pending
plays follow rules 354 and 420.

Last Rites pays one Chaos Power and recycles exactly two distinct owned trash
cards to Equip. That non-resource cost still applies through Weaponmaster, even
when the Power cost is discounted to zero. Its attached unit receives optional
conquer and hold triggers that target a unit in that unit controller's trash and
play it at full cost. A change in the unit's controller changes whose trash is
used without changing control of the Equipment.

`spiritforged-revival.test.ts` exercises target boundaries and zones, optional
triggers, retained Power and mandatory costs, failed plays, counters, self-banish,
source departure, Karthus duplication and incarnation checks, paid Equip before
resolution, attachment failure, hold/conquer triggers, Weaponmaster, control
changes, and exact JSON continuation. These definitions reuse the existing
engine machinery without introducing a separate revival path.

### Spiritforged passive grants and Renata abilities

Renata Glasc, Mastermind can use either normal-timing activated ability only at
a battlefield. Drawing costs one Energy and one Mind Power without exhaustion;
scoring costs four Energy, four Mind Power, and exhaustion. The point effect
uses the existing gain-point path, so Tianna prevents the gain without refunding
costs, while Forgotten Monument's battlefield-scoring restriction does not
prevent it (Spiritforged FAQ). A finalized ability resolves independently of
Renata's continued presence.

Petricite Monument grants a separate Deflect instance to each friendly unit,
including units at other locations. Copies and printed or attached Deflect
stack. Spirit's Refuge's conditional “if they didn't already” grant is evaluated
after other grants, including Mighty Fiora, so insertion order cannot change
the result. Monument's Temporary ability uses the existing Beginning Phase
cleanup before scoring; its passive remains active until it actually leaves.

Renata Glasc, Industrialist replaces token entry with ready entry in the shared
permanent-entry path. This covers unit tokens, separately chosen token locations,
and Gold explicitly played exhausted. It follows current control and checks the
active aura at entry, leaving existing tokens and non-token units unaffected.
Entry does not emit a ready event (Core 369.3 and 805.6a).

`spiritforged-passives.test.ts` checks manual legality and suggestions, repeated
draw payments, normal timing, resource atomicity, source departure, scoring
prevention and final points, Deflect stacking and conditional dependencies,
Temporary cleanup, token entry, immediate Gold spending, ownership versus control,
aura removal in response, and exact JSON continuation.

### Spiritforged resource and ability event triggers

Prize of Progress observes resolved activated abilities whose source is gear.
The activation stores its source before costs can remove it, and resolution
emits the event after all instructions complete, including paused choices and
immediate Add abilities. Countered abilities do not emit it (Core 377.2.a).
Borrowed gear text used by Heimerdinger remains a unit ability. Weaponmaster
pays an Equip cost without activating Equip (821.1.c), so it does not trigger
Prize. Triggers caused by Add during a pending payment wait for that payment.

Yordle Explorer observes successful friendly card plays with printed Power cost
at least two. Discounts do not reduce that reference value, and additional
payments such as Deflect do not increase it (206). It uses existing play events:
permanent entry or completed spell resolution, never a countered spell.

Fae Dragon buffs up to four distinct friendly units on play, including itself.
Each actual buff spent produces a separate exhausted Gold token. The shared
spending helper covers card and ability costs, resolving instructions, and
replacement payments. Multiple counters can be spent from a unit permitted to
hold them, and each is observed. Clearing counters during a zone change is not
spending. Counter removal completes before observers evaluate the batch.

`spiritforged-event-triggers.test.ts` verifies resolution timing, counters,
source and target departure, sacrificed resource sources, normal Equip versus
Weaponmaster, borrowed abilities, repeated observers, payment suspension, exact
JSON continuation, printed-cost boundaries, multi-counter spending, failed-cost
atomicity, replacement execution, and the Fae Dragon / Industrialist / Gold /
Prize interaction. These changes remain within the engine and card definitions.

### Spiritforged movement triggers and Janna

Janna, Savior uses the Spiritforged FAQ's revised optional enemy target. Her
Reaction play can heal friendly units here even when no enemy is chosen; healing
clears damage before the optional enemy move. Movement prohibitions remain in
force. The generic `heal` effect emits the amount of damage cleared. Both the
friendly group and any remaining target are checked against her live location.

Fae Porter pays one Chaos Power and moves its chosen friendly unit to the
recorded movement destination, even if Porter subsequently moves or leaves.
Corinna Veraza instead creates three Recruits at her live “here” on resolution;
no tokens are created if she has left the board. Her Accelerate is paid normally.
Harpoon Squad's trigger checks the recorded origin and grants temporary Might
only for actual moves from battlefields, excluding recalls and zone changes.

Loyal Pup observes a new player-defend event, emitted once when the defending
player is designated for a combat (Core 383.4.f and 466.2.c.3). It does not fire
once per defender or again when a unit joins. Its optional movement uses the
combat's recorded location. Overzealous Fan chooses an attacker and pays its
own death as a cost before that attacker's movement resolves. A replaced death
still pays the cost; a later movement prohibition does not refund it.

`spiritforged-movement.test.ts` covers Reaction entry, optional healing targets,
response departures, movement prohibitions, destination versus live-location
semantics, resource payments, player-versus-unit defense events, sacrifice and
replacement costs, movement versus recall, Accelerate, token placement, and
exact serialized continuation of a movement trigger.

### Spiritforged combat references and durations

Ezreal, Dashing deals his current Might as effect damage when he attacks or
defends, while contributing zero combat damage. The shared combat contribution
query governs both assignment totals and source attribution without changing
his actual Might. His Mind-powered move to base uses Action timing and does not
require exhaustion.

Fiora, Peerless checks one-on-one status when gaining her combat designation.
The triggered effect doubles her current Might at resolution by adding a fixed
nonnegative amount (Core 433 and 479.4.c). Later bonuses are not doubled. The
new combat duration on numeric modifiers expires at combat end, including for
units that moved elsewhere, while turn-duration modifiers remain. Joining or
leaving units do not retroactively change whether the trigger occurred.

Yone, Blademaster uses the Spiritforged FAQ's revised condition: the conquered
battlefield was uncontrolled immediately before control was established. The
showdown saves that fact for the conquer trigger, including surprise-defense
conquests. The trigger targets only enemy units in bases and reads Yone's Might
on resolution. Weaponmaster uses the existing discounted Equip payment path.

Sivir, Ambitious retains Deflect 2 and checks the existing attack/excess-damage
condition. Her optional conquer trigger uses the attacking player's recorded
excess damage, including all participating attackers and the lethal requirement
at assignment. Later Might changes cannot change that recorded amount.

`spiritforged-combat.test.ts` checks attack and defense, zero combat contributions,
Might references after responses, Action timing, conditional trigger timing,
negative doubling, numeric modifier duration, source departure, prior battlefield
control, surprise defense, Weaponmaster, excess thresholds and wounded units,
optional damage, army totals, and exact JSON continuation.

### Gear-restricted Power

Fire Below the Mountain and its alternate printing add universal Power immediately
into a separate public `gearPower` pool. It can pay for playing gear or using gear
abilities, including Equip, Deflect, triggered costs, and Unlicensed Armory's delayed
replacement payment. Default payment spends eligible restricted Power first;
explicit ordinary domain selections can preserve it. Both pools survive JSON saves.

The restriction follows the ability's actual source: gear text borrowed by
Heimerdinger is a unit ability. Unit and spell costs, hiding gear, and costs within
spell instructions cannot spend this pool. Weaponmaster pays an Equip cost without
activating a gear ability and does not receive this permission. Unused restricted
Power empties with other resources at the turn boundary and on entering Main Phase.
Focused public-action tests cover successful payment, atomic rejection, prompt
continuation, public projection, alternate-printing behavior, and expiry.

### Ornn's Unique equipment

Forgefire Cape, Rabadon's Deathcrown, and Shurelya's Requiem have executable
play and Equip abilities. Constructed-deck validation enforces Unique once per
full card name while retaining the three-signature total and champion/domain
checks. Unique does not impose an in-game board limit (Core 825); multiple copies
obtained during play can coexist and their abilities stack.

The Cape appends an attack/defend ability to its holder, dealing 2 to every enemy
unit at the holder's current location without choosing targets. Deathcrown adds
3 Bonus Damage to its holder's controller's spells and abilities, once per split
pool or per unsplit recipient; zero damage and combat damage receive no bonus.
Requiem readies friendly units when played and, while attached, gives its holder
and friendly units at that location Ganking. The aura updates immediately when
units move, control changes, or the attachment ends. Both passive effects belong
to the top-most unit even when the gear retains a different controller (Core 136,
718–719). Existing Warden restrictions still prevent ready effects.

`ornn-equipment.test.ts` exercises constructed setup and rejection, actual gear
play and Equip payment, combat triggers, responses and detach, JSON continuation,
split damage, group movement, and an opposing player stealing the equipped unit.
Rules source: [October 9, 2026 Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Resource conversion and Power spent

Hextech Anomaly exchanges any chosen amount of eligible Power for that much
unrestricted Energy. Ancient Henge exchanges any chosen amount of ordinary Energy
for universal Power. Both exhaust and resolve immediately as Add Reactions (Core
430.2–430.3). Their variable-payment prompts accept zero, permit runes and nested
Add Reactions, preserve priority and the interrupted parent prompt, and reject
invalid or unaffordable payments atomically. Spell-only resources cannot fund
these resolving costs; Ornn's gear-only Power can fund Anomaly, but not the same
text borrowed by Heimerdinger. Conversion output has no spending restriction.

The execution journal now retains nested Add payment prompts while a death
replacement is suspended. Accepted conversion inputs are replayed exactly once
before the original replacement continues, including after a JSON save/load.

All successful Power payments contribute to the public `powerSpentThisTurn`
counter: play costs, additional costs, Deflect, hiding, activated/triggered costs,
and payments within instructions or replacements. Generating Power and clearing
unused resources do not count. The counter resets for both players at the start
of each turn. Sivir, Mercenary and its alternate printing gain +2 Might and Ganking
while their controller has spent at least two Power in the current turn. Their
own base and Accelerate payments can satisfy that threshold before entry.

`resource-conversion.test.ts` verifies conversions, restrictions, nested and
journaled payments, suggestions, JSON continuation, trigger timing, and Sivir's
threshold through public actions. Rules source: [Core Rules 430](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Targeting events and chosen-enemy history

Irelia, Fervent; Jae Medarda; Spirit Wheel; Blade Dancer; and Prodigal Explorer
have executable behavior, including all ten printings of those full names.
Target choices emit one event per occurrence while finalizing a spell or ability,
before paying its costs. Failed finalization rolls the events and triggers back;
a countered spell retains choices it already made. Repeat can choose the same
unit twice and create two targeting events. Remaking choices after taking control
of a spell emits new choices; retaining the previous choices does not.

Targeting triggers use the choosing player, not the targeted unit's controller.
Irelia responds to her controller choosing or actually readying her; Jae requires
an actual spell controlled by his controller. Spirit Wheel optionally pays Energy
and exhausts to draw for each friendly board unit chosen. Blade Dancer optionally
exhausts and pays Power to ready the triggering unit, without choosing that unit
again; its separate conquer trigger can pay Energy to ready the legend.

Prodigal Explorer checks `enemyTargetsThisTurn`, a public per-player count of enemy
board units or gear chosen by spells or unit abilities. Multiple targets and
repeated choices count individually. Gear and legend abilities do not qualify;
equipment triggers appended to units and gear text borrowed by a unit do. Both
players' counters reset each turn. Costs, private-zone picks, automatic area
effects, and declining a triggered ability do not generate targeting events.
The Dreaming Tree retains its separate first-friendly-spell-per-battlefield
semantics, including its choice among simultaneous first targets.

`targeting-events.test.ts` verifies actor/source distinctions, play and activated
abilities, triggered target prompts, repeated targets, counters, remade choices,
optional payments, atomic failures, turn resets, public projection, and JSON
continuation. Sources: [Core Rules 355, 383.4.b, and 750–753](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Shared hold and conquer effects

Skyfall of Areion appends its printed +2 Might and makes the equipped unit's hold
abilities also conquer abilities, and vice versa. This includes abilities granted
by other attached Equipment. Each ability retains its identity, conditions, and
once-per-turn limit; multiple Skyfalls do not multiply abilities. Last Rites'
“conquer or hold” text is represented as one ability matching both events.
Reckoner's Arena can explicitly activate the newly shared conquer abilities under
Core Rules 383.4.g without emitting a conquer event. Detachment removes sharing
for future events.

`skyfall.test.ts` covers printed costs, Might, both directions of sharing, multiple
attachments, appended effects, battlefield isolation, once-per-turn limits,
conquer-specific conditions, detachment, and JSON continuation through public actions.

### Undertitan and reveal-time resources

Undertitan grants its controller's other units +2 Might for the turn when played.
Its reveal replacement adds two unrestricted Energy to its owner as it is revealed
from the Main Deck, before selection, recycling, or a pending play continues.
Core Rules 369.1 and 370.1.b.1 explicitly use Undertitan to illustrate this
replacement timing; no separate chain item or response window is created.
An opponent causing the reveal does not receive the Energy. Private inspections,
Vision, ordinary draws, and reveals from a hand do not apply this replacement.

`undertitan.test.ts` verifies temporary non-targeting Might, source departure,
multiple reveals, immediate resource availability for Void Rush, opponent reveals
and subsequent control, privacy, optional reveal refusal, recycling, Nocturne
inspection continuation, countering, rejected actions, and JSON continuation.

### Void Hatchling's pre-reveal inspection

Void Hatchling replaces its controller's Main Deck reveal instruction with a
private look at that deck's top card and an optional recycle, then resumes the
original reveal. Each copy applies once to the instruction (Core Rules 370.2).
Top-card batches and reveal-until-unit instructions use the resulting deck; an
explicitly selected card, such as Ornn's selected gear, remains that specific card.
Private looks, hand reveals, and rune reveals do not qualify; “cards” means Main
Deck cards under Core Rules 052.

The existing action journal now suspends these inspection and Predict choices.
Nocturne can replace the private look before the original reveal, and its queued
play survives the parent's remaining instructions. A kept Nocturne can subsequently
replace the separate reveal. These decisions and earlier replacements replay
exactly once across JSON saves, without exposing looked-at card identities to
opponents or spectators.

`void-hatchling.test.ts` covers printed play cost, optional recycling, multiple
copies, empty and one-card decks, Undertitan resources, opponent-forced reveals,
reveal-until-unit, selected gear, Nocturne sequencing, rune exclusions, legal
suggestions, invalid actions, privacy, and nested JSON continuation.

### Rell, Magnetic and successful-play continuations

Rell has Tank. Her controller accepts or declines the opening “you may” during
trigger finalization, before opponents can respond (Core Rules 383.3.a). On
resolution of an accepted trigger, its controller selects an Equipment from hand
with printed Energy cost at most two and queues its play with base Energy and
Power ignored. The later selection is mandatory if eligible Equipment is available. Following the official Spiritforged errata, only
a successful play creates the separate reflexive attachment ability. The played
Equipment and original Rell incarnation are linked references, not new targets;
players may respond before attachment. Quick-Draw and Rell's attachment remain
independent abilities with normal trigger ordering.

Pending plays can now carry a successful-play continuation. Permanents create
it upon entry; spells carry it until successful resolution. Skipped, cancelled,
or countered plays do not create it. Hand selections support explicit tag and
printed Energy filters without exposing their contents to other players.

`rell.test.ts` covers costs, Tank, attack versus defend, eligible hand cards,
optional refusal, privacy, resource-free Equipment play, source departure,
response windows, reattachment, Quick-Draw ordering, non-targeting attachment,
forced-play cancellation rejection, suggested actions, and JSON continuation.

### Battle Mistress

Battle Mistress's controller may exhaust her when they recycle a rune to play an
exhausted Gold token at their base. Producing Energy without recycling, recycling
Main Deck cards, and an opponent's recycling do not qualify. Each enemy-unit death
batch creates one separate ready ability, including token units and units owned
by the legend's controller but controlled by an opponent. Replaced deaths and
gear deaths do not qualify. Once readied, she can fund another Gold from a later
rune recycle in the same turn. Both official printings share this behavior.

`battle-mistress.test.ts` exercises resource and battlefield recycling, optional
exhaust payment, repeated use after readying, simultaneous deaths, ownership
versus control, death replacement, token filtering, and JSON continuation.

### Card Sharp and player-specific token plays

Card Sharp gives each player a separate optional Gold play during resolution,
with the turn player acting first. Declining the controller's offer does not
cancel the opponent's offer. After both offers, the controller plays one bonus
Gold if the opponent actually played theirs, even if the controller declined
initially. Each token enters its recipient's base exhausted, subject to that
player's entry replacements such as Industrialist. Removing Card Sharp in
response does not remove the already-created trigger.

Token effects can specify their receiving player. A saved-result count records
successful token plays for the later bonus independently of current zones;
it is scoped to the resolving ability. `card-sharp.test.ts` covers all four
choices, opponent-turn revival, source departure, separate copies, entry
replacements, invalid actions, played-event attribution, and JSON continuation.

### Bard and Zaun Punk: optional card costs

Bard, Mercurial may exhaust the controller's ready legend as an additional cost.
Its resulting play trigger chooses any number of friendly units and one open
battlefield. The destination must be unoccupied and uncontrolled (Core 170.11.c)
and is chosen before responses (355.4). The group moves together, preserving
readiness; a unit that leaves the board in response is no longer moved.

Zaun Punk may kill a friendly gear as an additional cost. That payment happens
before entry, then its play trigger chooses a gear to kill. The payment can be
an exhausted gear, attached Equipment, or Gold; it uses control rather than
ownership. Paying is allowed even when no gear remains for the later trigger.
Sacrificed cards' leave-board abilities are queued normally. Neither card
requires its payment, and declining produces no conditional play trigger.

Optional card payments now set the same play-event flag used by optional
resource costs. Replacements still count as paying a cost (Core 357.2.a), and
Repeat payments do not count as paying a separate printed optional card cost.
Exhaust payments can include legends, with kind and control restrictions checked
before payment. `optional-card-costs.test.ts` covers legal and illegal payments,
rollback, target/destination selection, source departure, token and attachment
costs, suggestions, and serialized continuation.

### Rek'Sai, Breacher and non-hand Accelerate

Breacher has printed Accelerate and Assault and grants Accelerate to friendly
units being played from outside any player's hand. Finalization and action
suggestions use a pending play's saved origin, so moving a hand card onto the
chain does not make it eligible. Chosen champions, Hidden units, and units
played from trash or banishment qualify. Multiple Breachers do not multiply
the optional cost. A paid Accelerate replacement still applies if Breacher is
sacrificed during the unit's finalization (Core 805.2.b).

Unit tokens with this grant are queued on the chain and finalize after the
creating effect finishes (185.2.a, 354.3). Each can independently pay one Energy
and one Power of any domain, choose a permitted location, or decline Accelerate.
Entry instructions and links to Guards/Arise reflexive abilities survive this
pending step. Tokens may exist on the chain (186.1); their plays do not increment
card-play counters and are not stopped by Brynhir's restriction on cards.

Accelerate's Power uses the unit's domains, independently of an alternative
base cost. Nocturne's one-Power-of-any-domain play therefore needs an additional
Chaos Power when accelerated. Automatic payment allocation searches for a
complete legal allocation rather than spending a scarce domain on an earlier
flexible requirement. Explicit resource choices remain validated in cost order.

`breacher.test.ts` covers hand exclusions, champion/Hidden/deck/trash origins,
base-cost waivers, alternative costs, source departure during payment, redundant
copies, token sequencing/readiness/counts, Brynhir, linked reflexive abilities,
suggestions, and JSON continuation.

### Soraka, Wanderer and simultaneous replacement sequences

Soraka has Backline and replaces the death of another controlled unit at her
location only when its current Might is lower than hers. Replacement heals,
exhausts, and recalls the unit without moving it, changing its incarnation,
or firing Deathknell. This works at base, does not require Soraka to be ready,
and can save multiple units while Soraka herself dies simultaneously (Core 370.4).
Equipment and other current Might modifiers participate in the comparison.

Death replacements now track uninterrupted application sequences within each
simultaneous death batch (373.2). After a source finishes its sequence, a later
replacement cannot let it resume elsewhere in the same batch. In the official
Soraka/Guardian Angel example, applying Soraka first saves the smaller units at
her battlefield; applying Guardian Angel first recalls Soraka and instead lets
her save the smaller units at base. Replacement choices and their sequence
continue deterministically through the execution journal, including JSON reloads.

`soraka.test.ts` covers location/control/Might boundaries, source departure,
multiple simultaneous deaths, both official replacement orders, mid-sequence
serialization, token survival, sacrifice payment, Deathknell suppression, and
Backline combat assignment. The existing Hourglass, Guardian Angel, The Boss,
and Armory suites cover the other replacement families sharing this procedure.

### Kato the Arm: current-characteristic snapshot

Kato follows the [Spiritforged FAQ erratum](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-faq/):
when he moves to a battlefield, choose another friendly unit and grant his current
Might and keywords until the end of the turn. The engine snapshots both together
at resolution, including Equipment bonuses, temporary Might, and numeric keyword
values. Later changes to Kato do not change these grants. Existing recipient
keywords add normally, and separate moves produce separate grants.

Movement triggers resolve before a newly staged combat opens. Assault is copied
in that case but is not yet part of Kato's Might snapshot. If he joins an ongoing
combat as an attacker, active Assault contributes to that snapshot as well as
being granted separately. Moving to base does not trigger the ability; playing
him onto a battlefield is not movement. If Kato leaves the board in response,
his unavailable current characteristics do not fall back to printed values
(Core 359.3.e.12). Moving him to base in response still leaves them available.

Public-action tests cover these timing boundaries, the erratum's target exclusion,
Equipment detachment, additive keywords, repeated moves, turn expiry, source and
target departure, and JSON continuation through targeting and resolution.

### Altar of Memories and private deck placement

Altar of Memories uses the official gallery text: each friendly unit death offers
an optional exhaust payment, then draws one card and privately selects exactly one
card from the controller's hand to place on top or bottom of their Main Deck.
The selection happens after drawing, so the drawn card can be returned. This is
one resolving ability; neither player receives priority between its choices.

Each simultaneous death creates its own trigger. Declining one does not consume
another, but an exhausted Altar cannot pay again. Multiple Altars resolve
independently. Friendly means controlled at death, including sacrifices at base;
an owned unit under enemy control does not qualify. Replaced deaths and destroyed
gear do not qualify.

The `putOnDeck` effect preserves the remaining deck's order and does not perform
Recycle, Discard, or Reveal. Its public event reports placement and count without
a card identity. Selection options and identities remain private to the choosing
player. Tests exercise both deck positions, payment boundaries, multiple copies,
control, replacement, privacy, illegal actions, and JSON continuation.

### Chem-Baroness: hold and additional Gold resources

Chem-Baroness offers an optional exhaust payment for each friendly hold, producing
an exhausted Gold in base. Separate holds produce separate choices; declining one
does not prevent paying another, and an exhausted legend cannot pay again.
Industrialist's entry replacement can make the new Gold ready.

At a score within three points of the current Victory Score, each controlled Gold
Add produces one additional unrestricted Energy alongside its universal Power.
The named Add bonus uses the ability's saved source identity, so sacrificing Gold
as its activation cost does not lose the bonus. It uses control, not ownership,
and remains active while Chem-Baroness is exhausted. An increased Victory Score
moves the threshold accordingly. Other resource sources, including Heimerdinger
borrowing Gold's ability, do not become Gold and receive no bonus.

The bonus resolves immediately with Add, including nested payment windows, without
creating a chain item or giving an opponent a response window. Tests cover the
thresholds, control, simultaneous holds, entry replacement, legal spending,
interrupted resolution, suggested actions, and JSON continuation. Ally holds
require a future team/multiplayer model; the current engine supports two-player
opponent games only.

### Rumble, Hotheaded and Might captured from cost payments

Rumble grants Assault to friendly Mechs, including himself. His conquer trigger
chooses a Mech unit in his controller's trash during finalization, then recycles
another friendly unit as its base cost (Core 383.3.b). On resolution it offers the
chosen Mech's play with an Energy discount equal to the recycled unit's Might.
The recycled unit is a payment, not a target; the Mech in public trash is a target
(Core 355.10). Without a legal Mech target, the trigger cannot finalize or pay its
cost. Invalid cost choices reject the whole action. Power costs remain payable,
and the Energy cost cannot fall below zero.

`CardCost` supports explicit board recycling, source exclusion, and a named Might
snapshot taken immediately before that payment changes the board. The chain item
preserves that value through JSON serialization; dynamic play discounts read it
when queuing the later play. Equipment bonuses and buffs count before detachment.
The [Spiritforged FAQ](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-faq/)
explicitly permits a recycled token to supply Might even though the token vanishes.
Recycling an enemy-owned controlled unit returns it to its owner's deck. Neither
case is a death, so Deathknell does not trigger.

The trash target is public and restricted by kind and tag. Playing into base
or a controlled battlefield follows normal unit placement. A failed offered play
returns its card to trash without refunding the recycle cost. The paid discount
survives Rumble leaving in response. Tests cover these paths, zero Might, modified
Might, tokens, control, Assault stacking and expiration, illegal selections,
suggested payments, and serialization at each decision boundary.

### Vex, Cheerless and complete spell-cost arithmetic

While Vex is at the battlefield of an ongoing combat, friendly spells receive an
Energy and Power discount and enemy spells receive an Energy and any-Power increase.
This applies to attackers and defenders, including spells affecting cards elsewhere.
A Vex in base, at another battlefield, or in a noncombat showdown does not modify
costs. Multiple copies contribute independently. Activated abilities are unaffected.

Cost increases apply before discounts (Core 356.3–356.4). Vex's minimum applies only
to her Energy discount; other unfloored discounts can subsequently reduce the cost
to zero. A spell's Repeat executions do not multiply Vex's increase or discount.
The payment calculation now carries excess total Power discounts through the base
cost, Accelerate, Repeat, other increases, and Deflect, preserving each remaining
Power requirement's domains. This implements Core 356.4.f rather than dropping an
unused discount after the base cost. Vex's enemy increase accepts any Power and
does not change the domain requirements of printed or Repeat costs.

Tests cover normal and zero-Energy costs, Repeat, Deflect, stacked and opposing
copies, further discounts, ignored base costs, combat location and role, source
departure, ability exclusion, legal payment suggestions, and JSON continuation.

### Irelia, Graceful and Energy-or-Power discount allocation

Each friendly Irelia chosen by a spell gives one discount, allocated to Energy or
Power. The play action's `discountPower` is the number assigned to Power; remaining
discounts reduce Energy. Omitting it selects Energy for each applicable discount.
The engine rejects negative, fractional, non-finite, or excessive allocations
atomically. Each distinct chosen Irelia contributes once, including on repeated
spells that choose the same unit several times. Separate chosen copies contribute
independently, and allocations can be split between the resources.

The passive uses current control, requires Irelia on the board, and does not apply
to area effects or spells choosing only other units. Energy discounts apply after
floored reductions; Power discounts apply across the combined cost including
Repeat and Deflect. Costs remain paid if Irelia leaves in response.

Normal and effect-driven play suggestions enumerate every available allocation.
Pending-play cancellation checks these allocations too, so an otherwise payable
spell cannot be canceled just because the default allocation lacks resources.
Tests cover resource choices, multiple copies, repeated choices, control, area
effects, response timing, Vex and Deflect interactions, pending plays, invalid
allocations, suggestions, and JSON continuation.

### Ezreal, Prodigy and optional-cost components

Ezreal's play trigger discards one card before drawing two. The discard is an
instruction during resolution, so an empty hand does not prevent the draw and a
card drawn by the trigger cannot be the discard. The trigger survives its source
leaving the board.

Each controlled, unattached Ezreal discounts each declared optional additional
resource cost by one Energy or one Power. This includes printed additional costs,
Accelerate, and each chosen Repeat instance. It excludes the base cost, Equip
activation costs, mandatory Deflect, and non-resource payments. These boundaries
follow the official [Spiritforged FAQ's Ezreal clarification](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-faq/).

The play action accepts `optionalCostPower`, an array giving the number of Ezreal
discounts assigned to Power for each declared component. Entries follow this
order: Accelerate if chosen, the printed additional resource cost if chosen,
then chosen Repeat instances in execution order. Omitting the array assigns all
discounts to Energy. Provided arrays must have exactly the component count, with
integer entries between zero and the number of applicable Ezreals.

Component reductions, including Marai Spire's Repeat discount, floor each
component at zero before it joins the total cost (Core 356.4.c). Excess reduction
cannot spill into another component or the base cost. Total discounts such as
Irelia's then apply to the combined cost. Declaring an optional cost counts as
paying it even when reduced to zero (356.4.f), preserving additional-cost triggers
and Accelerate's ready entry. An entering Ezreal cannot reduce his own cost.

Normal and effect-driven play suggestions enumerate each component's allocation
independently. Tests cover discard/draw ordering, an empty hand, source departure,
control, exhausted sources, both resources, multiple sources and Repeat instances,
combined Accelerate and printed costs, zero-cost optional payments, Marai Spire,
Irelia, Equip and Deflect exclusion, invalid allocations, and serialized pending
plays. Current authored optional additional resource costs occur on card plays;
ordinary optional payments during ability resolution are not additional costs.

### Mighty transitions, Fiora, Worthy, and Grand Duelist

The engine detects an existing board incarnation changing from less than five
Might to at least five (Core 709–710). A unit entering the board with five or more
Might does not represent that transition. Further increases while already Mighty
do not retrigger; falling below five and subsequently reaching five can trigger
again, including between instructions of one resolving spell.

Observations use current Might, including buffs, Equipment, auras, locations,
combat bonuses, resource-dependent passives, points, and temporary modifiers.
They run at instruction/event boundaries, payments, and cleanup. The complete
board snapshot is recorded before emitting simultaneous transitions. Leave-board
hooks do not observe partially processed departure batches. Every public action,
including a suspended-action replay, starts from its checkpoint's actual board;
no derived Might cache is stored in serialized match state. Versioned identities
prevent a departing unit and a later incarnation from forming a false transition.
The public log records `becameMighty` with the affected unit and its controller.

Fiora, Worthy offers a one-Order payment to ready the triggering unit, including
herself. That unit is a referent, not a newly chosen target. The ability still
resolves if Fiora leaves or the unit ceases to be Mighty, but cannot affect a
subject that left the board. Grand Duelist offers to exhaust the legend to
channel one rune exhausted. Each crossing generates its own offer; declining one
does not consume the legend, while an exhausted legend cannot pay another offer.
The two cards trigger independently when controlled together.

Tests cover buffs, self and friendly control, payment domains, repeated crossings,
intermediate Repeat instructions, response timing, entering units and auras,
Equipment attachment/detachment, movement, Assault at combat start, modifier
expiry, Power spending, scoring, simultaneous offers, both observers together,
empty rune decks, and serialized trigger continuation.

### Jayce, Man of Progress and single-use turn permissions

Jayce's optional play trigger chooses a friendly gear during finalization and
kills it on resolution. It is a target, not a cost payment: the text does not use
the `[do X] to [do Y]` costs-within-instructions construction (Core 204.3,
355.10, 383.3). If the chosen incarnation leaves before resolution, no permission
is granted. Killing a Gold token qualifies, attached Equipment may be chosen,
and normal leave-board triggers such as Treasure Trove's still occur.

A successful kill grants one optional play of a gear from hand with printed
Energy cost at most seven, ignoring its base Energy cost. `allowPlayFromHand`
creates a player-owned permission with an ID, source incarnation, turn, card-kind
restriction, printed-Energy ceiling, and ignored-cost component. The public play
action may name its `allowance` ID. Eligibility is checked at use, so cards drawn
later qualify, and the source need not remain on the board. A player may instead
pay normally and preserve the permission. Multiple grants remain independently
selectable; a successful finalization consumes only the selected permission.
Invalid choices or failed payments roll back without consuming it.

The permission preserves Power requirements, normal play restrictions, and timing:
ordinary gear cannot be played as Reactions, while Quick-Draw still supplies its
own Reaction timing and attachment trigger. It does not authorize playing from
trash, Hidden, the champion zone, or another player's hand. The permission expires
with the turn and cannot be used by the opponent. It is separate from an immediate
effect-driven pending play and never bypasses that play's specified conditions.

Legal-action suggestions include available permission IDs alongside ordinary
payment choices. Public projection exposes the permission and its public source,
without revealing any hand identities. Tests cover timing of the kill and grant,
source/target departure, Power domains, the printed cost ceiling, token and
attached-gear sacrifices, Treasure Trove, one-use consumption, multiple grants,
turn expiry, ordinary and Quick-Draw plays, later draws, controller/owner
separation, opponent isolation, JSON continuation, and private-hand projection.

### Akshan, Mischievous and control tied to a source incarnation

Akshan retains Weaponmaster and may pay two Body Power as an additional play cost.
Paying it enables a separate play trigger that chooses enemy gear. On resolution,
it moves that gear to the ability controller's base, creates a control effect
lasting until this Akshan leaves the board, and attaches the gear to Akshan if it
is Equipment. The cost can be discounted by Ezreal; a declared zero-cost payment
still enables the trigger. Weaponmaster remains independent of the theft payment.

Movement names the receiving player explicitly, rather than moving the gear to
its current controller's base. This permission applies only to that instruction;
ordinary forced movement to an opponent's base still recalls the unit, including
Blitzcrank's movement effect when Blitzcrank has returned to its own base.
Attached gear cannot move independently (Core
718.5.c), so that instruction is ignored for attached gear; later control and
attachment instructions still execute. Reattachment detaches it from its old
unit. Attachment does not ready the gear or change its incarnation.

Each control effect stores the source's ID and board version. The effect is
created only if that incarnation remains on the board. Core 359.3.e.16 explicitly
uses Akshan leaving in response as its example: control is never gained, even
briefly. The other instructions still execute where possible; an unattached gear
moved to the wrong player's base is recalled by normal cleanup.

Control windows expire at instruction/event/cleanup boundaries, without a release
trigger or a new chain item. Removing one effect recomputes control from the newest
surviving effect, then the controller preceding all those effects. It does not
simply assign ownership. Source movement, a new turn, or source control changes do
not end the window. Returning/replaying the source does, and moving the gear off
the board clears its incarnation's control history. A gear attached to a different
unit can change controller without detaching (718.5.e–f). Only units' control
changes can stage a battlefield contest.

Tests cover resource payment and discounts, Weaponmaster, target legality, attached
and unattached Equipment, non-Equipment gear, source/target departure, independent
movement restrictions, source control changes, older/newer overlapping effects,
turn persistence, zone resets, previous-controller versus owner restoration,
activation of stolen Gold, legal suggestions, and serialized continuation.

### The Zero Drive and linked banishments

The Zero Drive equips for one Energy and one Mind Power, adds two Might, and
appends a Deathknell that banishes the unit from the trash. Its unattached
activation costs three Energy, one Mind Power, and banishing the gear itself.
It then plays the units banished by that gear's linked ability, ignoring their
base costs. [Core 396–398](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf)
explicitly uses The Zero Drive to distinguish these units from unrelated banishments.

Attachment trigger options retain the granting gear's ID and board version.
The resulting source carries that link origin independently of the unit that
actually owns the Deathknell. Named banishment records pair that origin with the
banished cards' exact versions. This survives detachment, controller changes,
and paying the gear's banishment cost, while a replayed gear has a new identity.
Multiple attached copies can trigger on one death, but only the first resolving
Deathknell can banish the unit from that death's trash incarnation. Tokens cease
existing and cannot be stored. Other native Deathknells still resolve normally.

The activation resolves through the ordinary pending-play system. A multi-card
`playCard` instruction first offers a `playOrder` prompt, answered with
`chooseCards` containing every offered card exactly once. The selected order is
the order the cards are appended to the chain; finalization then follows that
order (337.1.b). A returned unit may therefore pay another returned unit's mandatory
sacrifice cost. Players still choose legal entry locations and pay mandatory card
costs or optional Accelerate costs. An impossible play returns to its prior
banishment incarnation; a legal play cannot be cancelled.

Links and the play-order continuation are serializable. Public projections show
only linked card references still in the matching banishment incarnation, so a
later zone change does not expose hidden card state. Twenty-one public-action tests
cover Equip, payment legality, ignored base costs, additional costs, play and
death triggers, several stored hosts, separate gear copies, duplicate granted
Deathknells, replayed gear, tokens, owner/controller separation, Akshan stealing a populated gear, controlled
battlefield entry, play ordering, cancellation, and JSON continuation.

### Aphelios, Exalted and mode choices limited by ability instance

All three Aphelios, Exalted printings use the same authored behavior. An Equipment
attachment performed by his controller triggers a mandatory choice: ready two
runes, channel one rune exhausted, or buff a friendly unit. The rune mode targets
two distinct runes at finalization; the buff mode targets one friendly unit.
Channeling has no target. A redundant attach to the same host is not a new event,
and an attachment performed by an opponent does not satisfy “you attach.”

`modesOncePerTurn` and a pending trigger's original `abilityId` preserve the
identity of each limited modal ability. Successfully finalized choices are stored
with the source's board version and current turn. Invalid finalization does not
consume a mode; resolving a chosen mode without a change, such as channeling from
an empty Rune Deck or buffing an already buffed unit, still consumes it. Mode
limits survive source departure for any other pending triggers from that same
ability. A new turn clears them, and replaying the source creates a fresh version.
Control changes do not change the ability identity. When no remaining mode has
legal finalization choices, the pending trigger is removed rather than leaving
an impossible prompt. Legal action suggestions exclude modes already chosen.

The [Spiritforged FAQ](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-faq/)
clarifies that these limits belong to each instance of Aphelios's ability. Its
older claim that Svellsongur immediately triggers a copied instance on its own
attachment is superseded by the
[Vendetta FAQ](https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/):
attachment happens before the text copy, and detaching/reapplying a copy creates a
new ability instance. Svellsongur follows those updated rulings as described below.

Twenty-three public-action tests cover all modes, exact target requirements,
controller attribution, partial resolution after a rune departs, source departure,
multiple copies, two triggers from one repeated spell, reattachment, replay, turn resets, unavailable modes, no-effect
resolutions, mandatory choices, alternate printings, suggestions, and JSON
continuation. Copied-text interactions have additional coverage below.

### Svellsongur and independent copies of printed text

Svellsongur equips for one Energy and one Calm Power. After the attachment event,
it snapshots the host's printed definition into a new Effect Text instance. The
[Vendetta FAQ](https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/)
explicitly orders attachment before copying: the newly copied Aphelios ability
does not trigger from the attachment that created it. Existing copied abilities
can observe later attachments. The
[Spiritforged FAQ](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-faq/)
limits the copy to printed text: three attached Svellsongurs give four instances,
without recursively copying one another, buffs, temporary grants, or other
Equipment's Effect Text.

`rulesTextInstances` supplies native and copied abilities to activation, trigger,
keyword, aura, Might, cost, and replacement evaluation. Each copy has a serializable
identity tied to its originating gear and attachment instance. Copied once-per-turn
limits and Aphelios modes are independent; detaching removes the text and reattaching
creates a fresh instance. Copied Deathknells are captured before departure. Numeric
passives apply per instance, including Equipment Might doubling, spell discounts,
Karthus's extra Deathknells, and Void Hatchling's pre-reveal replacement. Heimerdinger
ability grants use each instance's timestamp. Reattaching to a different host copies
that host's printed text.

Twenty-three public-action tests cover attachment timing, three simultaneous copies,
fresh limits, copied keywords and Deathknells, auras, numeric Might, cost changes,
death and reveal replacements, ability-grant ordering, text removal, switching hosts,
and JSON continuation. This implements Svellsongur's append operation; it does not
provide arbitrary card transformations or claim complete later-set coverage.

### Limited triggers and successful finalization

Once-per-turn trigger usage is recorded when the ability successfully finalizes,
not when its event first creates a pending trigger. Declining a leading optional
instruction, failing payment, or submitting invalid targets does not consume the
use. Accepting an ability consumes it even if it is later countered or its effects
make no change. This follows Core Rules 383.3.a and 383.3.e in the
[October 9 Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

The turn-scoped `performedTriggers` history keys usage by source incarnation and
ability identity, including copied abilities. It survives source departure so
paying a self-sacrifice cost cannot reopen another pending occurrence. Pending
occurrences are filtered against that history before further ordering or
finalization. A new turn clears the history; separate sources and fresh board or
attachment incarnations retain independent uses.

Reckoner's Arena now uses the same ability identities and limit checks when it
activates conquer effects under Core 383.4.g. Activating Lucian, Merciless's effect
while holding consumes that instance's use, so a later conquest that turn cannot
ready him again. Svellsongur copies remain separate instances.

Thirteen public-action regression tests cover optional declines, invalid targets,
unaffordable costs, multiple pending occurrences, no-effect resolution,
self-sacrifice, independent sources, countering, JSON continuation, Lucian with
zero through two Equipment copies, and next-turn resets. The generic optional
cases arrange granted rules-level abilities; they do not claim additional card
coverage beyond the authored reference pool.

### Rune-readying targets and Origins errata

Sona, Harmonious chooses up to four friendly runes when her end-of-turn trigger
finalizes. Dark Child, Starter chooses up to two runes at finalization, and those
runes may belong to either player. Targon's Peak likewise allows either player's
runes, but chooses them when its delayed end-of-turn trigger finalizes, not when
its conquer effect creates that delayed trigger. These counts and restrictions
follow the [Origins errata](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-card-errata/);
finalization timing follows Core 355.5.b and 355.6–355.9 in the
[October 9 Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

The definitions use normal rune targets and `ready` effects. The former
resolution-time `readyRunes` instruction and choice prompt have been removed.
Targets are public before responses, may include already ready runes, and preserve
their selected incarnations. A rune recycled in response is not replaced with
another rune; surviving targets still ready. Selecting zero runes remains legal.
Sona's battlefield condition is checked when her ability triggers; returning her
in response does not remove the finalized effect or change its targets.

Twenty-six new public-action tests cover target counts, ownership, duplicates,
invalid targets, response-time exhaustion and recycling, newly channeled runes,
empty boards, source location, suggestions, projections, and JSON continuation.
Existing Sona, Dark Child, and Targon's Peak regression tests now assert the
correct targeting phase and restrictions. Aphelios's separate exact-two-rune mode
is unchanged, and Ekko's instruction to ready all friendly runes remains untargeted.

### Ordering non-resource cost payments

Play, activation, trigger finalization, and Equip-payment actions accept an
optional `costOrder`. Numeric entries refer to the corresponding `costs` slots;
`"exhaust"` denotes exhausting the ability's source. An explicit order must include
each card-cost slot exactly once, including a declined optional slot, and must
include source exhaustion exactly once when required. Omitting the order preserves
the default sequence of source exhaustion followed by the authored card costs.
This implements the choice of non-standard payment order in Core 357.2 of the
[October 9 Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

Cost amounts and discounts are determined before payment. Card eligibility and
available buffs are checked immediately before each selected payment, so an
ordered sequence may return a unit and then discard it, or kill a unit and then
recycle it. An ability can return its own source and discard the new hand
incarnation; a card cannot discard its own pending incarnation to pay for itself.
Saved Might is measured at the corresponding payment step. Replacement effects
still count as paying the replaced cost. Source exhaustion requires the original
source incarnation to remain controlled, on the board or in the legend zone, and
ready at that step. An invalid sequence rolls back the action.

Suggestions include payment permutations and candidate cards that may become
eligible through an earlier payment. They are validated by the same public reducer;
opposing private hands and deck order are not used. Replacement decision journals
preserve the outer payment order across prompts and JSON continuation. Sixteen
public-action tests cover payment order, zone-changing sequences, independent
costs, saved Might, repeated buff spending, optional slots, invalid permutations,
replacement choices, source exhaustion, normal card plays, and Malzahar sacrificing
himself. Generic multi-cost cases use granted rules-level abilities rather than
altering printed card definitions.

### Repeat execution scopes and nested movement

Repeat finalization now remaps every supported execution-local saved reference
used by Add effects, selection counts, dynamic play discounts, and the donor of
a Might/keyword grant. Each repeated execution uses its own payments, selections,
remembered values, and target slots. Cost-time saved Might remains shared because
Repeat duplicates resolution instructions rather than paying the original costs
again. This follows Core 820.1.d–820.3 in the
[October 9 Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

A shared instruction walker finds movement inside conditional branches, choices,
resolving payments, buff spending, and successful-kill branches. Destination
validation, suggestions, target prompts, and Repeat's destination offsets use this
same traversal. Destinations for a later repeated execution no longer reuse those
of the first. The walker stops at separately created delayed, reflexive, granted,
or post-play abilities: those abilities make their own choices when finalized,
consistent with Core 355.4–355.5.b.

Thirteen rules-level public-action tests cover nested movement, independent
repeated destinations, successful-kill movement, destination suggestions,
movement without targets, independent reflexive choices, Energy and Power
conversions, selection counts, separate Might donors, dynamic play discounts, and
JSON continuation. These tests arrange granted abilities to exercise the general
engine contract without modifying printed card definitions. Existing Repeat card
and interaction tests also pass through the updated compilation path.

### Later-set ingestion and initial Unleashed behavior

The six-set reference uses the same checksum-verified October 26 official gallery
snapshot. This expansion preserves base-number completeness, printed statistics,
subtitles, Rules Text and Effect Text. It adds 39 executable reprints/basic runes
through existing definitions, plus nine printings from seven new authored entries:
Arena Kingpin, Clash of Giants, Angler Beast, Black Rose Dignitary, Carrion Dredger,
Bloodharbor Ripper (three printings), and Bird. The two accessories excluded from
gameplay remain part of the original source payload and checksum.

These recipes use existing engine actions: Kingpin enters ready and grants temporary
Might; Clash makes two distinct units deal their current Might to each other;
Angler returns every small unit without targeting; Dignitary channels on death;
Dredger plays a Bird with Deflect; Ripper returns a friendly battlefield unit and
plays exhausted Gold. Ripper's Gold instruction remains independent if its chosen
unit leaves before resolution. Unleashed wording was checked against Riot's
[errata](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-errata-updates/)
and [rules clarifications](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/).

`unleashed-foundations.test.ts` exercises public commands, response timing, both
players' targets, illegal-choice rollback, source departures, controller/owner
separation, token removal, exhausted entry, exhausted rune decks, suggestions and
serialized continuation. Parser regressions cover explicit accessory exclusions,
changed accessory identities, missing types, and authoritative accessibility types.

### XP, Hunt, and initial Level support

XP is a persistent public per-player value (Core 728–733); new games start at zero,
and older states without the field read as zero. XP gains and expenditures produce
public events. The per-turn gain counter resets separately from the persistent XP
balance. XP is neither an energy/power pool nor a targetable game object.

Hunt (823) creates one conquer/hold trigger with its summed current value, including
copied Rules Text. The pending trigger keeps its value when its source leaves.
Level (824) uses current controller XP: conditional Might/keyword bonuses change
immediately as XP or control changes. Entry readiness, triggered-ability eligibility,
and resolving conditional instructions evaluate at their respective timings.

Activated and triggered abilities support fixed mandatory `xpCost` payments.
`costOrder` may include `"xp"` alongside `"exhaust"` and numbered card-cost slots.
The complete action rejects atomically if payment is unaffordable. XP is spent at
finalization, is not refunded if the ability is countered, and is also paid when
Weaponmaster references an Equip cost. Weaponmaster's Power discount never reduces
XP. Resolving XP payments now use the payment prompt described below.

This adds 27 executable printings covering Demacian Diplomat, Herald of Spring,
Voracious Gromp, Bandle Soldier, Scorchclaw, Mosstomper, Gustwalker, Gemhand Hunter,
Master Yi, Tempered, Targonian Visionary, Wuju Apprentice, Combat Experience,
Crowd Favorite, Enthralling Protector, Keeper of the Hammer, Blood Rose,
Shepherd's Heirloom, Kha'Zix, Evolving Hunter, Mister Root, Nilah, Joyful Ascetic,
Vicious Snapjaws, and Scrutinizing Sergeant. It does not yet cover every Level
clause shape, XP discount, or XP-spending card.

`xp-level.test.ts` verifies public play/activate/move/response commands, threshold
boundaries, source departures, copied Hunt, controller changes, cost ordering and
rollback, Equip and Weaponmaster, trigger timing, public projection, suggestions,
and JSON continuation. No simulator or platform runtime is needed.

### Level discounts, auras, and resource abilities

Master Yi, Unstoppable and Concentrate use the highest applicable replacing Level
discount tier. Lower tiers do not stack with the replacement tier. The discount is
evaluated during finalization (Core 356.4), while Yi's Level 16 enemy untargetability
is live, including revalidation of earlier targets when a response gains enough XP
(Core 757–758). Friendly choices, untargeted area effects and non-targeting costs
remain unaffected by that protection.

Wuju Master's Level 6 Might aura and Level 11 unit-entry replacement track its
controller's current XP. Losing the aura can cause lethal marked damage during
cleanup. Existing ready units stay ready when Level 11 turns off, but subsequent
entries no longer get that replacement. Unit entry replacements now correctly
supersede an explicit exhausted-entry instruction (Core 369.3, 370.1); this does
not make Wuju Master ready gear. Honeyfruit enters exhausted and has two independent
Add abilities, with the improved one available only at Level 6. Both produce
resources immediately without a response window. Wily Newtfish checks actual XP
gain history for the current turn; having saved XP is insufficient, and spending
the gained XP does not erase the history.

`level-abilities.test.ts` covers threshold boundaries, replacing discounts, spending
XP before another play, suggestions/JSON, live targeting protection, area damage,
friendly targets, Level changes during responses, unit-only auras, lethal cleanup,
entry replacements, immediate Add abilities, gain-history expiration and copied
Rules Text. These five definitions cover eight official printing IDs.

### Optional XP payments and paid play instructions

Printed optional XP play costs use the same `payAdditional` declaration as printed
optional Energy/Power costs, but are paid through the non-resource `"xp"` cost step.
Resource-component discounts never reduce XP. Declaration precedes target selection;
XP is spent during finalization and a failed play rolls back resources, XP, events,
and card movement together (Core 355–358). Repeat repeats the instructions without
paying the original XP cost again.

Conscription's paid ability selects any enemy battlefield unit; its unpaid ability
retains the printed maximum of 3 Might. This selected target restriction persists
through responses, Repeat, effect-driven pending plays, and spell-control changes.
After taking control, linked recipients carry the affected board incarnation
through exhaustion and recall; recalling it does not count as moving it.

Safety Inspector records whether its optional cost was paid when its play triggers
are created. The unpaid trigger makes both players sacrifice in turn order; the
paid trigger makes only its opponent sacrifice. Players choose their own units
on resolution, and the trigger continues if the Inspector is sacrificed or leaves.
`requiresAdditionalCost: false` explicitly selects the unpaid own-play variant;
omitting that field remains unrestricted.

`additional-xp.test.ts` verifies public commands for both payment branches, threshold
boundaries, response-time target changes, atomic rejection, control/ownership,
non-movement recall, Repeat, optional-cost discounts, pending plays, source departures,
each player’s sacrifice choice, spell theft, suggestions and JSON continuation.

### Ambush and Poppy's XP discount

Ambush grants Reaction timing only for a play to a battlefield with a friendly
unit. Its location permission includes enemy-controlled contested battlefields.
Ordinary base plays retain normal timing, units still enter exhausted, and Warden
and Rockfall Path restrictions still apply. Location legality is rechecked after
non-resource costs, before the new unit enters; independent location permissions
remain available. Rengar, Trophy Hunter uses the errata extending both Ambush
permissions to battlefields containing enemy units.

Nine base cards (15 printings) are now executable: Inferna, Lord Broadmane, Grim
Apothecary, Chakram Dancer, Nidalee, Cat Form, Rengar, Trophy Hunter, Diana, No
Longer Human, Vi, Peacekeeper, and Poppy, Defender of the Meek. Poppy can optionally
spend three XP to reduce her Energy cost by three; the choice retains her normal
Power cost and composes with effect-driven play discounts. The payment uses the
existing non-resource cost ordering and atomic rejection path.

Public-action coverage checks contested and opponent-turn plays, champion-zone
plays, serialization and suggested actions, forbidden locations, control versus
ownership, optional XP affordability, pending plays, temporary grants, and the
cards' play, spell-play, attack, and combat-win triggers. The remaining Unleashed
Ambush cards are covered below.

Sources: [Core Rules 822](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf)
and [Unleashed errata](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-errata-updates/).

### Stalking Wolf, Vilemaw, and Kha'Zix

Stalking Wolf requires a controlled unit with the Bird, Cat, Dog, or Poro tag as
an additional kill cost. Non-resource payments can now retain the paid object's
battlefield, measured immediately before payment, as an independent play permission.
This permits Wolf to replace the last friendly unit in a contested battlefield.
The permission also survives a replacement that recalls the victim instead of
killing it; ordinary prohibitions and mandatory effect-play locations still apply.
The cost result keeps saved Might and saved play locations separate.

Vilemaw prevents weaker enemy units at its location from contributing combat
damage, without changing their Might or preventing noncombat damage. The comparison
uses current Might, including changes during the showdown. Stunning Vilemaw does
not disable its passive; leaving the battlefield does. Its Hold trigger draws one.

Kha'Zix, Mutating Horror checks whether exactly one enemy is here when it first
becomes an attacker or defender, regardless of the number of friendly units. On
resolution it gains two Might for the turn and its controller gains two XP.
Changing enemy occupancy afterward does not cancel an already-created trigger or
create one that failed its initial condition. Ambushing into an ongoing combat
can trigger the ability when the unit gains its designation at cleanup.

All twelve Unleashed cards with printed Ambush are now authored, including their
alternate printings. Focused tests exercise costs and invalid payments, replacement
continuation through JSON, pending plays, strict Might boundaries, changing combat
state, Hold, and attack/defend timing through public actions.

Rules source: [Core 357, 383.4, 466.2.c.3, and 822](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Resolving XP payments and battlefield ability grants

Resolving `payCost` instructions can include an XP cost. The player may pay or
decline after preceding instructions have executed; payment checks the current
XP balance and rejects unaffordable choices atomically. Insightful Investigator
reveals the opposing hand before this decision, then lets its controller choose a
card after paying. That chosen card is discarded and replaced with a draw. An
empty selection produces no replacement draw. The already-revealed hand remains
a public choice without generating another reveal event. Payment prompts and
public XP-payment events survive serialization.

Battlefields can grant activated abilities to units at their location, independent
of which player controls the battlefield. Gardens of Becoming grants its exhaust
ability to each unit there. Leaving the location removes the ability from available
choices; an already-finalized ability still resolves. Heimerdinger's existing
ability-sharing mechanism includes these granted exhaust abilities.

Delayed combat-win triggers retain the creating spell's controller and track the
chosen unit incarnation. Grim Resolve grants three Might for the turn and gains
two XP whenever that unit wins combat during the turn, including after a control
change. A different survivor or a replayed incarnation does not qualify. Delayed
rewards expire at the end of the turn.

Also authored: Poppy, Paragon's score-conditional play trigger; Megatusk's XP-funded
Ganking grant; Scryer's Bloom's ordered exhaust/sacrifice cost, Predict 2, draw,
and XP gain; Voidreaver's combat reward and two activated XP costs; and Arachnoid
Horror's self and friendly-unit play permission where exactly one enemy is present.
That permission grants no Action or Reaction timing and obeys location prohibitions.
These eight base cards add eleven executable printings.

Thirty-eight public-action tests cover payment/decline, insufficient XP, JSON
continuation, visibility, empty hands, ability-source departure, shared grants,
multiple combat rewards, control changes, zone changes, turn expiration, prediction
ordering/recycling, payment order, movement, and battlefield restrictions.

Rules source: [Core Rules 204.3, 359.3, 728–733](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Scuttle Crab visibility and Stare Down comparisons

Scuttle Crab draws on play. Its Deathknell reveals the opponent's current hand,
grants its controller permission to inspect that opponent's facedown cards for
the rest of the turn, and gains one XP. The permission survives the Crab leaving
play, covers cards hidden later that turn, survives JSON serialization, and expires
at turn end. It does not expose hands or decks continuously or publish facedown
identities to spectators. Ordinary facedown visibility follows control rather
than ownership (Core Rules 128.4, 129.4).

Stare Down chooses a friendly unit and a battlefield. At resolution it compares
the current Might of each enemy unit there with that of the chosen unit and moves
only strictly smaller enemies to their base. A mistargeted comparison unit prevents
movement but does not prevent the independent XP gain. Movement restrictions and
move triggers still apply. The affected enemy units are not targeted individually;
Deflect does not add a cost for them. Repeat keeps each battlefield and comparison
unit paired independently.

`scuttle-stare.test.ts` covers these behaviors through public actions, including
zero-Might conquest/holding, visibility expiry and serialization, live Might
changes, mistargeting, Vilemaw's Lair, Nilah's move trigger, and Repeat.

### Unit-sourced split damage and conditional spell targets

Alpha Strike chooses a friendly unit and up to its current Might in enemy units
at battlefields. It allocates that unit's live Might on resolution. Damage belongs
to the unit, so spell/ability bonus damage and Unyielding Spirit do not apply.
When Might falls below the number of remaining targets, the allocation must still
cover as many targets as the available damage permits (Core 355.14). Each actual
kill produces a separate reflexive XP trigger; surviving units and replaced deaths
do not award XP. Repeat remaps each execution's source, target limit, and recipients.
The pending damage source survives JSON serialization.

Target specifications can now have an `activeIf` condition. An inactive instruction
has an empty target slot, requires no targets, and contributes no targeting costs.
Skyward Strike uses this for its Level 6 stun, independently of its unconditional
movement instruction. Level checks current controller XP at finalization and
resolution. Gaining XP in response does not add targets that were never chosen;
spending XP below the threshold disables the stun. Mystic Reversal's replacement
choices use the new controller's XP. The spell's movement and stun can select the
same enemy or different enemies, and each instruction handles mistargets independently.

`alpha-strike.test.ts` and `skyward-strike.test.ts` cover these rules using public
actions, including live Might, Deflect, damage attribution, death replacement,
XP changes on the chain, independently remapped Repeat choices, and serialization.
Rules source: [Core Rules 355.14, 418.6, 429.5, 727, 824](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Unleashed combat and utility cards

The Unleashed catalog now includes 37 more authored names covering Repeat costs,
combat keywords, token creation, inspection, death triggers, movement, and temporary
changes. Examples include Double Trouble (private top-three inspection, reveal and
draw the selected unit, recycle the rest), Flurry of Feathers (counter or four Birds),
Tricksy Tentacles (one enemy controller, combined Might at most eight), and Galio,
Indefatigable (takes combat damage but deals none). Turn to Dust grants Temporary
until its target leaves play, so the gear dies at its controller's next Beginning
Phase. Tactical Retreat replaces one death this turn with healing, exhaustion, and
recall. Frisky Hunter checks its current location when its play trigger resolves;
returning it to hand first leaves no location for the Bird.

Jhin, Murderous Artist exposes a shared timing requirement: triggered Add abilities,
like activated Add abilities, resolve immediately when finalized (Core 430.2).
They do not open a response window or take focus. Simultaneous triggers still require
ordering, and abilities with choices or costs still require those choices and
payments before their immediate resolution. Spells retain ordinary chain timing.

`unleashed-combat-utility.test.ts` covers these definitions through public actions,
including paid and unpaid optional costs, Repeat, independent targets, live Might,
hidden-card plays, token expiry, death replacements, private inspection, and JSON
continuation. Its Jhin cases cover ordinary movement, simultaneous triggers,
movement above an unresolved spell, and recall not counting as movement.
`cost-order.test.ts` also verifies immediate Add after a trigger's non-resource
payments. Gloomist is implemented for the engine's two-player format; allied-player
choices in multiplayer remain outside current engine support.
Rules source: [Core Rules 359.3.f and 430.2](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Actual spell payments and conditional alternate costs

Prepared Neophyte, Revna the Lorekeeper, Jhin, Meticulous Killer, and Forgotten
Library now use actual spell-payment records. `maximumSpellEnergySpentThisTurn`
is the largest Energy payment for a single finalized spell, including its paid
Repeat costs and cost increases, after discounts. Separate smaller payments do
not accumulate toward this threshold. Restricted spell Energy counts; Power does
not. This history is public, belongs to the paying player, survives a counter,
and expires for both players at the next turn. Neophyte checks its current
controller's history dynamically, including when it enters after the spell.

Each spell chain item also saves its original payer and Energy payment.
Revna and Forgotten Library check that particular payment when the spell resolves,
not the largest payment earlier in the turn. They do not trigger for countered
spells, and a stolen spell does not assign its original payment to the new
controller. Library also requires its controller to be the spell's controller.
Repeat is one spell and produces one such play trigger.

`play` accepts `alternateCost: true` for a card with an available authored
`alternateCost`. Jhin can optionally replace its base cost with one Mind Power
after a qualifying spell payment. Choosing the normal four-Energy cost remains
legal. Base-cost replacement precedes additional costs and discounts. Ordinary
and effect-driven action suggestions include the available alternative; illegal
or unaffordable choices roll back atomically. Vision still triggers with either
payment. This adds a conditional base-cost mechanism without changing imported
printed cost metadata.

`spell-energy-history.test.ts` covers 32 public-action scenarios, including
countering, Repeat, discounts to three or zero, restricted resources, facedown
plays, failed payments, turn expiry, control changes, serialization, public
projection, and Jhin's effect-driven plays. Rules source:
[Core Rules 356.1–356.4 and 420.4](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Smite, Lotus Trap, and delayed death rewards

Smite installs a turn-long banishment replacement after dealing damage. It applies
to that damage's lethal cleanup and later kills. Banishment produces neither a
death nor Deathknell. The affected unit's controller orders competing replacements;
a recall can save the unit without removing Smite. Replaced kills still pay kill
costs.

Lotus Trap doubles each damage event after bonuses, preserving its original source.
Separate Traps apply once each per event. The victim's controller orders doubling
and prevention. Combat assigns the minimum raw damage needed after doubling;
it applies the replacement during assignment, without doubling again when dealing
damage. Split effects double each allocated share without enlarging the allocation
pool. Turn expiry and zone changes remove these delayed replacements.

Deadly Flourish now uses a delayed death trigger tied to its target's incarnation.
It rewards any actual death that turn with exhausted Gold, including its own lethal
damage. Banishment and replaced deaths do not qualify; a subsequent death after
recall does. Each Flourish creates an independent trigger.

`smite-lotus.test.ts` covers 39 public-action cases, including replacement ordering,
serialization, costs, combat, prevention, expiry, and new incarnations.
[Core Rules 370–373, 391, 433.1.b, and 467.2.c](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Beginning Phase deaths and three-excess-damage triggers

Turn-start state now distinguishes Awaken, Beginning (including scoring), Channel,
and Draw. Actual friendly unit deaths during the controller's own Beginning Phase
are recorded separately from all-turn death history, reset each turn, and exposed
in the public projection. Replaced deaths and gear deaths do not populate these
unit histories. Shard of Undoing observes the first qualifying death even if a unit
already died during Awaken; simultaneous first deaths produce one chosen instance
per Shard, using the existing first-event machinery.

Towering Pairofant enters ready after any player's unit death this turn. Shadow
Watcher uses only its controller's Beginning Phase history. Loyal Poro checks
other friendly units at its location before simultaneous departures. LeBlanc,
Fragmented draws two during her controller's Beginning Phase and one otherwise.

Yeti Brawler, Piltover Enforcer, and Trapping Grounds share a parameterized excess
combat damage condition. It checks the attacking player's assignment at the
conquered battlefield; uncontested conquers and holds do not qualify. Enforcer's
optional exhaust payment and unit target are finalized before its ready effect
resolves, following the official Unleashed FAQ. Gold enters exhausted at base;
Trapping Grounds' Bird uses the controller's normal legal unit play locations,
including the battlefield just conquered.

`beginning-death-excess.test.ts` covers these eight names, including token and
replaced deaths, simultaneous deaths, multiple Shards, departure of an observer,
current controller versus owner, Awakening and scoring responses, exact excess
thresholds, grouped attacks, optional trigger payments, opponent selections, and
JSON continuation. These are local engine checks; no hosted or UI flow is claimed.

### Reflection unit copies

Mirror Image, Keeper of Masks, Deceiver, and the Reflection token now have authored
behavior. The [Unleashed errata](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-errata-updates/)
creates a reflexive copy ability after playing the token(s), preserving a response
window and linking only the tokens from that execution. Deceiver pays discard and
exhaust on its scoring trigger, plays its token at the scored battlefield, and
chooses another unit there when the reflexive ability finalizes. Keeper's Hidden
play creates both tokens at its battlefield.

`copiedCard` stores the source's copy-layer identity and an independent ability
instance timestamp. Definition queries use that snapshot for name, cost, domains,
tags, Might, and abilities while retaining intrinsic token nature, ownership, and
board incarnation (Core 185.1.a, 446, 479.1). Copying a copy uses its already-copied
traits; buffs, damage, readiness, controller, Equipment, and later-layer grants
are not inherited. Existing effects on the recipient remain. Copied play effects
do not fire retroactively; activated abilities, passive auras, keywords, and
Deathknells operate normally afterward. Missing original incarnations cannot be
copied (359.3.e.12). A removed Reflection ceases to exist, and its pending own
Deathknell retains the pre-death copied text.

Svellsongur snapshots the attached unit's current copy-layer text. Appended
Equipment text is distinguished from a unit's native copied text so keywords are
not counted twice. Repeat uses distinct linked token groups, and optional token
Accelerate finalization preserves the subsequent copy references.

`reflection-copies.test.ts` checks response windows, stale references, copied
traits and ability behavior, Equipment, token lifecycle, controller changes,
Temporary expiration, Repeat, Hidden, pending token plays, scoring costs,
legal-action suggestions, public projection, and JSON continuation. Arbitrary
non-unit transformations and the remaining later-set mechanics are still open.

### Main Phase delays and scoring-trigger bonuses

Iascylla schedules its optional enemy movement for the controller's next Main
Phase and retains the held battlefield independently of its source. Blue Sentinel
schedules universal Power for that same boundary. Main Phase events occur after
both resource pools empty; delayed Add abilities then resolve immediately on
finalization. These one-shot Main Phase delays survive turn expiration until the
correct controller's next Main Phase, unlike existing this-turn delays.

Red Brambleback adds one trigger to each friendly conquer effect from conquering
its battlefield; Blue Sentinel does the same for holding. Multiple copies and
appended rules text stack additively, including the source's own scoring trigger
and the battlefield's effect. They do not multiply points, enemy observations, or
conquer effects merely activated by Reckoner's Arena (Core 383.4.g.2). Bonuses are
checked at the scoring event, after combat casualties have left.

Sprite Queen creates ready Sprites on play and at Beginning. Newly created Sprites
wait until the next Beginning to trigger Temporary. LeBlanc, Everywhere at Once
suppresses friendly Temporary triggers at her battlefield without removing the
keyword; moving or removing her afterward does not retroactively trigger them.
Fresh Beans observes friendly unit plays during showdowns and pays its optional
exhaust cost before drawing. Sumpworks Map observes opponent conquer and hold
events, and retains Reaction timing and its own Temporary expiration.

`scoring-main-phase.test.ts` exercises phase ordering, independent choices, source
departure, stacked and copied bonuses, combat casualties, battlefield triggers,
Temporary suppression, optional payments, opponent events, and JSON continuation.
Validation remains confined to the local card and engine packages.

### Hide and individual draw events

Katarina, Reckless observes a successful hide and readies through a normal triggered
ability. Her separate face-down play ability deals 2 to an enemy unit after the
hidden card successfully resolves; countered plays do not trigger it. The ability
may choose an enemy anywhere, independently of the hidden card's target locality.
Hide notifications carry only the player and battlefield, preserving card privacy.

Frigid Jewel observes the second actual card drawn by its controller each turn.
The public `cardsDrawnThisTurn` history increments per card, including individual
cards within Draw 3, inspection selections explicitly drawn, and Void Rush's
remaining cards. The trigger is queued when the second card is drawn and resolves
after the current instruction finishes. Both players' histories reset each turn;
ordinary turn draws count, while cards returned to hand, inspected without drawing,
or recycled do not. Entering after the second draw does not trigger retroactively.
Draw events omit the drawn card's identity. Core Rules 414 and 422 govern these
actions; the official gallery supplies both executable definitions.

`hide-draw-triggers.test.ts` covers 22 public-action scenarios, including opponent
turns, independent copies, burnout, inspection draws, countered spells, temporary
Might expiration, JSON serialization, and opponent-view privacy.

Validation: all 22 focused scenarios and 16 catalog tests pass, as do types, cards,
and engine type checks and builds. The 2,769-test engine run encountered only
synchronized host-pause timeouts (no assertion failures); all affected files passed
in bounded reruns, including all nine headless match/replay tests. No UI, services,
or hosted flows were exercised.

### Token and tribe auras

The executable Unleashed catalog now includes Allay, Eager Admirer; Friendship;
Lillia, Protector of Dreams; Petal Pixie; Soul Shepherd; Kinkou Initiate; Gentle
Gemdragon; and Crimson Pigeons, including Lillia's alternate printing.

`unitAura` grants continuous Might and keywords to friendly units, with optional
token, location, battlefield, and other-unit restrictions. Auras use current
control, include copied Rules Text, stack independently, and disappear when their
source leaves. Lillia grants Tank to token units and gains temporary Might for
each friendly token unit actually played. Soul Shepherd grants those tokens
Might. Token gear and ordinary unit cards receive neither token-unit bonus;
Reflection copies retain their token status under Core 185.1.

Allay grants other friendly units Deflect only at its battlefield. Petal Pixie
counts friendly Temporary units at its battlefield, including itself if it gains
the keyword and non-token units such as Keeper of Masks. Suppressing Temporary's
death instruction does not remove the keyword. Friendship counts distinct Bird,
Cat, Dog, and Poro tags among currently controlled units on resolution, and may
choose any unit. Kinkou Initiate checks the other friendly units' total current
Might when its play ability resolves. Gentle Gemdragon chooses up to two runes
on its own play or another friendly Dragon's play. Crimson Pigeons gains Might
only while attacking alongside another unit.

`token-tribe-auras.test.ts` exercises 40 public-action scenarios, including combat
Tank ordering, Deflect payments, copied text, Reflection identity, aura removal
causing lethal damage, current control, negative Might, response timing, JSON
serialization, and effects expiring at the turn boundary.

Validation: 40 focused tests and 16 catalog tests pass; types, cards, and engine
checks and builds pass. The full engine run passed 2,808 of 2,809 tests, with one
host-pause timeout in headless replay. All nine headless tests subsequently passed
in a standalone 14-second run. Validation remains local to the engine and cards.

### Token placement and opponent-controlled plays

Flurry of Feathers, Sprite Burst, Ultrasoft Poro, and Trapping Grounds now request
a legal location for each unit token instead of forcing base. These instructions
have no printed location restriction; ordinary unit play permissions apply,
including controlled battlefields. Each token's location is independent. Effects
that explicitly name base, including Sprite Queen, Sprite Fountain, Carrion
Dredger, and Mirror Image, retain that restriction. An audit of all remaining
base-only unit-token definitions found explicit base instructions in their text.

Walking Roost is executable: its play ability instructs the opponent to play an
exhausted Bird with Deflect. The opponent selects the legal location and applies
their own play permissions and triggered abilities. Existing Breacher support also
lets that player pay Accelerate and choose the token's location during finalization.
The ordinary placement rules and restrictions follow Core 185.2.a and 355.17.

`token-locations.test.ts` adds 11 scenarios covering independent locations, the
newly conquered battlefield, rejected locations and actors, Rockfall Path and
Mageseeker Warden restrictions, explicit base text, opponent ownership/control,
Lillia triggers, Accelerate, suggested actions, and JSON continuation. Together
with the three affected regression files, 160 focused engine tests pass. No shared
engine runtime change or UI change was needed.

### Draw, discard, recovery, and Mighty payments

Monster Harpoon, Right of Conquest, Disposal Order, Evershade Stalker, Lunar Boon,
Shadow's Call, Starhound, and Sacrifice now have executable definitions. Harpoon
checks current friendly face-down presence on resolution and can only choose a
battlefield unit. Right of Conquest draws one plus the controller's battlefields
in the supported duel mode. Disposal Order chooses its mode and trash targets
before responses; the targeted opponent performs the recycling. Stalker and Lunar
Boon discard during resolution and draw even when the hand is empty (Core 423.4).
Spell control changes also change the player performing Lunar Boon's instructions.

Starhound targets an eligible Bird, Cat, Dog, or Poro in its controller's trash
and returns it to hand without drawing or playing it. Shadow's Call uses the new
`withoutKeyword` target filter to exclude Temporary units, then grants that
keyword permanently and draws two. Sacrifice uses `CardCost.minMight` to require
five current Might when its kill payment occurs. Suggestions and reducer payment
validation share the same candidate filter. Mighty may come from buffs or temporary
bonuses, and reduced printed-Mighty units may become ineligible (Core 708–710).
A replaced kill still pays the cost under Core 203.2; countering the spell does not
refund the payment.

`unleashed-draw-recovery.test.ts` covers 35 public-action scenarios, including
mandatory and empty-hand discards, privacy, JSON continuation, stolen spells,
all four recovery tribes, foreign trash and invalid target rejection, variable
battlefield draws, resolution-time conditions, Mighty thresholds, token payments,
replacement costs, and countered spells.

Validation: all 2,855 engine tests across 146 files pass, including the 35 new
scenarios. All 16 catalog tests, types/cards/engine type checks, package builds,
and diff checks pass. No application services, hosted flows, or UI were involved.

### Unit protection, movement restrictions, and linked targets

Vi, Hotheaded; Monch; Alpha Wildclaw; Fate Weaver; Hunter's Machete; Towering
Combatant; Determined Sentry; and Heroic Charge now have executable definitions.
Alpha protects strictly weaker friendly units at its current location from enemy
targeting. Protection uses current Might and is checked again on resolution;
friendly payments and untargeted effects remain legal. Sentry's own movement
restriction negates moves to base without preventing recall or return to hand.
Copied text retains both restrictions.

Monch's conditional Energy discount and readiness check for a currently stunned
enemy. Fate Weaver inspects four cards privately, optionally reveals and draws a
spell with printed Energy cost at least four, and recycles the rest. Vi doubles
current Might on resolution until turn end. Machete grants its attached host Hunt
and the printed Might bonus; Towering Combatant uses Shield and Tank in combat.

`TargetSpec.atTargetLocation` links Heroic Charge's enemy to its chosen friendly
unit. Both the referenced target and their shared location must remain legal on
resolution (Core 355.10 and 359.3.e). Returning the friendly unit prevents the stun;
moving it away still permits its own Might bonus. Repeat offsets the reference
independently for each execution, so invalidating one link does not affect another.
Target selection, suggestions, and resolution use the same validation.

Validation: all 2,884 engine tests across 147 files pass, including 29 new
public-action scenarios for costs, targeting, responses, copied restrictions,
inspection privacy, Equipment, combat, Repeat, suggestions, and serialization.
All 16 catalog tests and types/cards/engine type checks pass. Validation covers
the local engine and card definitions; no UI or hosted services were exercised.

### Unleashed battlefields and Beginning ability control

Amateur Recital, Black Flame Altar, Forbidding Waste, and Frozen Fortress now have
executable definitions. Recital's optional hold ability may move either player's
unit from any battlefield to its controller's base, preserving readiness and
respecting movement restrictions. Black Flame Altar grants Shield to all Temporary
units here, including attackers; the keyword increases Might only while defending.
Existing Shield stacks with this grant, and suppressing a Temporary death trigger
does not remove Temporary or the Shield grant. Forbidding Waste applies its penalty
only to a lone defender, recalculating when friendly units enter or leave.

Frozen Fortress deals untargeted damage at each player's Beginning Phase before
scoring. Its ability belongs to the battlefield's controller; the turn player
handles an uncontrolled battlefield's ability (Core 190.6 and 315.2). The shared
Beginning trigger path now preserves that distinction. Obelisk of Power and The
Arena's Greatest explicitly use the captured event player for their benefits,
so controlling those fields does not redirect another player's first-turn bonus.
Their first-Beginning condition also checks the player whose turn is starting.

Twenty new battlefield scenarios and two first-turn regressions cover either
controller, uncontrolled fields, Temporary grants and suppression, combat-only
Might, changing unit counts, optional targets, movement restrictions, damage
before holding, responses, suggestions, and serialized continuation. All 2,906
engine tests across 148 files and all 16 catalog tests pass. Types/cards/engine
checks and builds pass. Coverage remains local to the engine and card definitions.

### Energy restricted to showdowns

Scorn of the Moon and its alternate printings now Add one Energy that can only
be spent during showdowns. `Effect.showdownEnergy` and `PlayerState.showdownEnergy`
retain this restriction separately from ordinary and spell-only Energy. Adding
it is immediate and does not pass Priority or Focus (Core 430.2). It can be added
outside a showdown, retained between showdowns during the same turn, and used
for spells, abilities, or costs within instructions while the window is open.
It empties with all Rune Pools at the start of Main Phase and end of turn (167).

`Showdown.closed` distinguishes the closed opportunity window from the remaining
combat damage and result tasks. Conquer triggers can still resolve while the
combat object exists, but cannot spend showdown-only Energy after the window
closes (348 and 468). The existing `inShowdown` condition uses this distinction.

Payment actions accept optional `energyPayment: { spell, showdown }` amounts;
ordinary Energy pays the remainder. Supplying an empty allocation uses only
ordinary Energy. Omission preserves automatic payment, spending eligible
spell-only Energy, then showdown Energy, then ordinary Energy. All selections
must be nonnegative integers within the eligible pools and total cost. This
applies to card and ability costs, triggered costs, resolving payments, Equip
payments, and death replacements. Suggestions for variable Energy payments
include the currently eligible showdown pool. Projection exposes the pool as
public information, and Repeat remaps dynamic Add amounts per execution.

`showdown-energy.test.ts` adds 23 public-action scenarios for immediate Add,
exhaustion, ordinary chains, combat and noncombat showdowns, closed-window costs,
restricted-pool choices, invalid payments, Repeat, effect-payment prompts,
resource expiration, suggestions, and serialization. The full regression run
passed 2,929 tests across 149 files. After adding the dynamic Repeat amount
mapping, all 37 focused payment/Repeat tests pass, including the additional
Repeat scenario. All 16 catalog tests, package type checks, and builds pass.
No application services or UI were involved.

### Hand-play instructions, stuns, and paired returns

Back Off, Icevale Archer, Star-Crossed, Existential Dread, and Shadow now have
executable definitions. `CardBehavior.handPlayEffects` appends instructions when
the original play zone is hand. Finalization uses a pending play's saved origin,
so Ava Achiever's free play still draws while Ahri's trash play does not. Back
Off's finalized instructions retain this fact through spell-control changes and
Repeat, matching the explicit Back Off example in Core 135.2.b.7. Hidden plays
keep their local target restriction and do not receive the hand-play draw.

Star-Crossed uses a combined target recipient for its single return instruction.
Each target is independently checked before that instruction starts; remaining
legal targets still return if another becomes invalid. Repeat remaps every
referenced target slot. Cards return to their owners' hands even when another
player controlled them. Icevale Archer pays its optional attack cost before
responses and can reduce either player's unit here. Existential Dread checks
stun on resolution; repeating against one attacker can stun and then return it.
Shadow enters ready only when played to a battlefield and pays one Energy plus
any-domain Power and exhaustion to stun an enemy attacking at its location.

`unleashed-stun-return.test.ts` adds 24 public-action scenarios covering direct,
Hidden, and pending plays; spell theft; Repeat; departed targets and sources;
ownership; optional costs; attack restrictions; entry readiness; suggestions;
and serialization. All 2,954 engine tests across 150 files and all 16 catalog
tests pass. Types/cards/engine checks and builds pass; validation remains local
to the engine and definitions, with no UI or hosted services exercised.

### Spell locks and player-specific movement prohibitions

Lilting Lullaby counters a spell and prevents its controller from playing spells
for the rest of the turn. Its controller is remembered at resolution before the
counter moves the card to its owner's trash. Invalidated targets impose no lock.
The restriction covers ordinary and effect-granted plays, while units, gear,
abilities, and previously played spells remain unaffected.

Vex, Apathetic observes enemy unit plays while at a battlefield, including token
plays, then stuns the played incarnation and prohibits that opponent from moving
it for the rest of the turn. The prohibition follows the affected player, so
another player's movement effect can still move the unit. Movement choices remain
legal to finalize, with prohibited moves negated during resolution (Core 358.3.a).
Recall and return to hand are separate actions. Leaving the board clears the
restriction; a recall retains it until the turn ends.

`unleashed-prohibitions.test.ts` verifies 17 public-action scenarios, including
counterspell responses, stolen spells, free pending plays, source and subject
removal, mixed movement groups, token ownership, expiry, duplicate triggers,
serialized continuation, and public action suggestions.

All 2,971 engine tests across 151 files and all 16 catalog tests pass. The
three packages' type checks and engine/cards builds pass. Validation remains
local and headless; no UI or hosted-service behavior was exercised.

### Counter destinations and owner-selected deck placement

Abandon counters directly to the spell owner's hand, then Predicts for Abandon's
controller. A missing counter target does not prevent Predict. Countering Abandon
prevents both instructions, and stealing either spell preserves ownership while
updating control. The counter effect's optional destination retains the existing
chain-exit handling, including Kai'Sa Evolutionary's delayed recycling.

Keeper's Verdict targets an enemy unit at a battlefield and, at resolution, lets
that unit's owner choose the top or bottom of their Main Deck. A missing or invalid
target creates no choice. Moving between battlefields preserves target legality;
moving to base or returning to hand does not. Placement is neither killing nor
recycling, and tokens are removed instead of entering a deck. Repeat remaps both
the remembered owner and the recipient of each independently chosen placement.
`unleashed-counter-deck.test.ts` covers these interactions in 18 public-action tests.

### Battlefield choices assigned to the event player

Core 190.6.c explicitly identifies Abandoned Hall as an ability controlled by the
player who cast the triggering spell, irrespective of battlefield control. The
new `Trigger.battlefieldController` assignment applies this rule to battlefield
play triggers while preserving ordinary controller-owned triggers such as Forgotten
Library. Subject-location filters ensure Valley of Idols observes unit plays only
at its own battlefield, including an opponent's token play. The triggering player
pays its optional Energy cost during finalization, and the buff does not target.

Dusk Rose Lab triggers only on its controller's Beginning Phase. Killing a friendly
unit here is an optional cost paid before responses and scoring. A replacement of
that kill still pays the cost; sacrificing the last unit prevents a hold unless
another effect restores control before scoring. An uncontrolled Lab does not trigger.
`unleashed-battlefield-choices.test.ts` adds 16 public-action scenarios covering
controller assignment, payments, decline, responses, local costs, token plays,
replacements, scoring order, serialization, and action suggestions.

All 3,005 engine tests across 153 files and all 16 catalog tests pass. Types,
cards, and engine checks and builds pass. This validation is local and headless;
no UI, platform services, or hosted flows were exercised.

### First unit plays and holding-based play costs

Star Spring records the first non-token unit play separately for each player and
location each turn. A declined trigger or first play with no other legal unit
still consumes that event; tokens do not. Its target must be another friendly
unit here, and movement prohibitions apply normally. The play history resets
for both players at every turn boundary and is retained in serialized state
and public projection. Core 383.1 distinguishes this event count from a
once-per-turn optional ability that can be deferred by declining.

The Academy grants one additional Repeat instance to the next spell finalized
that turn, with the spell's printed base cost. Unit and gear plays do not consume
it, but a spell consumes it even when Repeat is declined or the spell is later
countered. Multiple grants stack, and unused grants expire at turn end.

Vaults of Helia adds a temporary non-token-unit Energy surcharge when its hold
trigger resolves. Cost increases are added before total-cost discounts (Core
356.3–356.4), including when Hidden or a pending play ignores the base cost
(356.1.b.3). Repeated hold triggers accumulate the surcharge, which persists
through loss of battlefield control and expires at turn end. Spells, gear, and
unit tokens are unaffected.

`unleashed-battlefield-limits.test.ts` verifies 19 public-action scenarios covering
first-event consumption, both players in one turn, next-turn reactions, local
and token exclusions, movement prohibitions, Repeat payment and consumption,
stacked grants, duplicated holds, discounts, Hidden/pending plays, serialization,
public state, and suggested actions. Existing gear-permission and cost tests now
use Ravenborn Tome where a unit identity had incorrectly stood in for a gear.

All 3,024 engine tests across 154 files and all 16 catalog tests pass. Types,
cards, and engine checks and builds pass. Validation remains local and headless;
no UI, platform services, or hosted flows were exercised.

### Elder Dragon and damage attribution

Each unit now retains the amount of its marked damage dealt by each player.
Spell/ability damage records its controller, unit-sourced damage records the
source unit's controller, and combat damage records the assigning player.
Prevented damage creates no mark. Healing, board departures, end-of-turn expiry,
and post-combat healing clear both damage and its attribution.

Elder Dragon changes the lethal threshold to one for enemy units with damage
marked by its controller, including damage dealt before it entered. Combat
assignment accounts for prospective damage from that player, prevention, doubling,
and excess damage. Ordinary damage thresholds still apply to friendly units and
damage marked only by other players. Copied text and control changes use the
current passive controller; damage marks retain the player who originally dealt
them. This implements Core 142.3–142.4 and the
[official Elder Dragon clarifications](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/).

The play trigger has one optional enemy target per location. Each target retains
that location restriction on resolution, so Flash invalidates the moved targets
while an unmoved base target remains legal. Legal recipients take one simultaneous
damage instruction. `UnitFilter.location` represents explicit bases and battlefield
indices without tying them to the source's current position.

`elder-dragon.test.ts` adds 22 public-action scenarios covering selection limits,
Deflect, location changes, Counter Strike, source removal, earlier and mixed-player
damage, self-inflicted damage, copying, control changes, fighting, healing, death
replacements, serialized continuation, combat assignment, prevention, doubling,
excess damage, and simultaneous deaths.

All 3,046 engine tests across 155 files and all 16 catalog tests pass. Types,
cards, and engine checks and builds pass. No UI or hosted services were involved.

### Linked locations and simultaneous split damage

Smoke and Mirrors chooses friendly units at different locations, checks live
Temporary on resolution, moves each to the other's location when applicable,
and draws even if either target becomes invalid. Each move independently obeys
movement prohibitions. Its Hidden version requires the first target at the
hidden battlefield and the second elsewhere, following the explicit example in
Core 811.1.d.4. Repeat preserves each pair's independent target references.

Crescent Strike binds its chosen enemy unit to the chosen battlefield and deals
four to it and one to every other enemy there in one simultaneous instruction.
A moved or returned primary target becomes invalid without preventing damage to
the remaining enemies at that battlefield. Those other units are not chosen, so
their Deflect and enemy-targeting prohibitions do not apply. Repeat remaps both
the battlefield reference and the primary-unit exclusion.

`unleashed-linked-locations.test.ts` adds 15 public-action scenarios for these
cards, including invalid selections, conditional movement, target changes,
Hidden, Repeat, Deflect, untargetable units, serialized continuation, and suggested
actions. The shared target schema now supports different-location and explicit
battlefield references, and conditional effects can inspect live keywords.

### Movement origins and conditional ready entry

Lillia's movement trigger plays a ready Temporary Sprite at the actual origin
of each movement. The trigger retains that origin independently of Lillia's live
location, including repeated movements, an enemy's movement effect, or her
return to hand before resolution. Returning to hand is not movement.

Crescent Guardian permits its optional Chaos Power payment only after its
controller has finalized a spell that turn. Declaring and paying it makes
the unit enter ready without a separate ready event. A cost discounted to zero
still qualifies as paid (Core 356.4.f.1). Countered spells satisfy this condition;
an opponent's spell and unit/gear plays do not. The engine records finalized
card kinds separately from resolved-play
tags, resets both players' history each turn, and
includes it in serialized and public state.

`unleashed-entry-movement.test.ts` covers 19 public-action scenarios, including
movement snapshots, source departure, Temporary expiry, Accelerate, conditional
payment, domains, discounts, counters, turn boundaries, serialized continuation,
and suggested actions. Card text is sourced from the official gallery snapshot;
conditional play-history timing follows Core 420.4.b.

All 3,079 engine tests across 157 files and all 16 catalog tests pass. Types,
cards, and engine checks and builds pass. Validation is local and headless;
no UI or hosted flows were exercised. The catalog now has 924 executable
definitions (922 official printing IDs and two internal tokens), with 484
official printings still explicitly unsupported.

### Private choices, revealed traits, and reflexive branches

Hwei draws and discards during his movement trigger, snapshots the discarded
card's kind, and then creates the applicable separate reflexive trigger. Spell
cards draw another card, gear cards allow choosing up to two runes, and unit
cards grant Hwei three Might for the turn. Rune choices occur only after a gear
is discarded, and opponents can respond before the resulting effect resolves.
This follows Core 388.1.b, which includes “do the following” among reflexive
trigger templates. Source departure prevents the self modifier from affecting
a new incarnation but does not prevent drawing or readying chosen runes.

Ivern's play and hold trigger privately inspects three cards, optionally reveals
and draws a unit, and recycles the rest. Only a selected Bird, Cat, Dog, or Poro
creates the separate friendly-unit buff trigger. Remembered card information
now includes kind and tags as well as owner, controller, costs, and Might.
The conditional effect can check these saved traits after zone changes.

Rift Herald uses the same inspection on movement to a battlefield. Its Deathknell
allows selection of a unit from hand to play at base with Energy ignored while
preserving Power and optional costs. Players may decline a selection restricted
by private card characteristics, as specified in the
[official Rift Herald clarification](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/).

Crescent Guardian's history check was corrected during this rules review:
Core 420.4.b explicitly checks finalization for conditional play-history clauses.
A spell later countered still qualifies. The engine now snapshots finalized card
kinds at successful finalization rather than deriving this condition from
resolved-play history. It resets each turn and remains in serialized/public state.

`unleashed-private-choices.test.ts` covers 25 public-action scenarios for the new
cards, and the entry/movement tests now cover 19, including the corrected
countered-spell condition and rejection of another player's spell history.
All 3,105 engine tests across 158 files and all 16 catalog tests pass. Types,
cards, and engine checks and builds pass. The executable catalog has 929
definitions (927 official IDs and two internal tokens); 479 official printings
remain explicitly unsupported. Validation remains local and headless.

### Player targeting and remembered locations

The target schema now supports players as explicit targets, with self/enemy
relations, validation, legal-action enumeration, retained target references,
public target events, and effect-player references that remap under Repeat.
Choosing a player is targeting under Core 355.7. Hidden location restrictions
exclude player targets because players cannot occupy a battlefield. Discard
instructions now support an explicit affected player, who chooses from their
own private hand when the instruction resolves.

Bewitching Spirit chooses either player for its play-trigger discard. Empty
hands remain legal targets, source removal does not erase the choice, and
responses can change the selected player's available cards before resolution.
Blade Twirler chooses a player to Burn one card on its first actual movement
each turn. The trigger's controller remains the unit's controller when an enemy
causes movement. Separate units retain independent first-move histories and
player choices, and the selected player's deck handles Burnout normally.

Isolate snapshots its valid target's current battlefield before moving that
unit to base, then checks for exactly one enemy unit remaining at the saved
location. Gear and units elsewhere do not count. A prohibited move does not
prevent the later check; an invalidated target supplies no location. Repeat
uses separate saved locations. This follows Core 740.2.a's definition of alone
as having no other friendly units at the same location.

`player-targets.test.ts` covers 16 public-action scenarios, and `isolate.test.ts`
covers nine. They verify selection limits, private discard ownership, serialized
continuation, suggested actions, empty hands, reactions, source departure,
simultaneous movement triggers, first-move reset, Burnout, movement prohibitions,
location conditions, and Repeat.

All 3,130 engine tests across 160 files pass with `vp test run --maxWorkers=2`,
and all 16 catalog tests pass. The default parallel run had two existing
action-enumeration tests exceed the unchanged five-second timeout; limiting
concurrency resolved both without changing assertions or timeout settings.
Types, cards, and engine checks and builds pass. The executable catalog now
contains 932 definitions (930 official IDs and two internal tokens), with 476
official printings still unsupported. No UI or hosted services were involved.

## Repulse and Soul Sword

Repulse chooses a friendly battlefield unit and a linked enemy spell or ability
that chooses exactly one distinct friendly unit. The authored `choosesCount` and
`choosesTarget` restrictions are enforced when binding targets, enumerating legal
actions, and resolving the counter. Repeated choices of the same unit count once.
A chosen unit that moves to base still counts even if the original spell now
mistargets it; a unit that leaves the board no longer counts. Repulse also
rechecks that its separately chosen unit remains a legal battlefield target.
Repeat remaps the linked target index for each repetition. Countering an ability
does not undo its paid costs or require its source to remain on the board.

Soul Sword equips for one Calm Power and grants its printed +1 Might Bonus.
Its attached Level 3 Effect Text adds another +1 Might according to the holder's
current controller's XP, including after control changes or XP is gained or
spent. Conditional attachment Might is separate from printed Might Bonus, so
Gearhead doubles only the latter. Detachment removes both bonuses and the
appended Level keyword; multiple attached copies contribute independently.

Rules basis: Core 359.3.e.9.a and the official
[Unleashed FAQ](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/)
explicitly describe Repulse's distinction between board movement and leaving
the board. Core 136.2.c, 435.1.c, and 718.5 govern appended Equipment Effect Text
and its independence from gear control; the official Soul Sword and Gearhead
catalog records distinguish Effect Text Might from base Might Bonus.

Public-action coverage in `repulse.test.ts` and `soul-sword.test.ts` includes
linked target legality, live response changes, activated and triggered counters,
distinct target counting, Repeat, XP threshold changes, control changes, stacked
attachments, Gearhead, detachment, resource legality, suggested actions, and JSON
continuation. These two cards bring executable coverage to 934 definitions
(932 official IDs and two internal tokens), leaving 474 official printings
explicitly unsupported. Validation uses engine and catalog checks only; no UI,
services, or hosted flow is exercised.

Validation: 3,155 engine tests across 162 files passed with two workers, as did
all 16 catalog tests, the types/cards/engine type checks, and package builds.

## Unleashed forced movement

Moonfall chooses a battlefield occupied by friendly units, optionally moves one
enemy unit there, then weakens all enemies there by two Might for the turn.
The new `occupiedBy` battlefield filter is checked when binding targets,
suggesting actions, and resolving battlefield recipients or linked targets. If
the last friendly unit leaves in response, that battlefield is no longer legal;
if only the chosen enemy leaves, Moonfall still weakens the other enemies there.
Occupancy does not require control, and area weakening can affect untargetable
units. Repeat independently remaps its battlefield and optional unit choices.

Irresistible Faefolk offers its optional enemy movement trigger only for moves
to battlefields. The trigger retains the event's original destination even if
Faefolk later moves or leaves the board. A unit already at that destination can
be chosen but does not perform another move. Its targets remain enemy units and
must retain their board incarnation when the trigger resolves.

Void Assault has normal spell timing and finalizes both unit targets and both
movement destinations. It moves the friendly unit first and the enemy second;
when both arrive at a previously uncontested battlefield, the first arrival
establishes the attacker. One mistargeted move does not cancel the other, and
movement triggers wait until the spell's instructions finish. Repeat remaps both
destination pairs independently.

Rules basis: the imported official Unleashed card records, Core 355 and 359 for
choices and revalidation, and Core 448–455 for movement and contesting. The
[Unleashed FAQ](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/)
explains the optional-trigger template and staged showdown timing.

`unleashed-forced-movement.test.ts` covers these behaviors through public actions,
including responses, optional choices, illegal targets and destinations,
serialization, suggestions, Repeat, and attacker identity. Coverage is now 937
executable definitions (935 official printing IDs and two internal tokens), with
471 official printings still explicitly unsupported. No UI or hosted flow is
part of this validation.

Validation: all 3,178 engine tests across 163 files passed with two workers;
all 16 catalog tests and the types/cards/engine type checks also passed.

## Variable activation costs: Hextech Gauntlets and Bashful Bloom

Activated abilities can now calculate an Energy discount from the Might of a
chosen target or the count of objects matching an authored filter. The reducer
calculates the discount before paying costs and floors the resulting Energy
cost at zero. Response changes do not recalculate an already paid cost.
Weaponmaster uses the same calculation with the receiving unit as the hypothetical
Equip target, including when transferring already attached Equipment.

Hextech Gauntlets equips for three Energy minus the chosen friendly unit's
current Might, plus one Power of any domain. Buffs and existing Equipment bonuses
count toward that Might. Its +3 Might Bonus and appended conquer trigger apply
to its holder; each attached copy draws one card when its holder conquers after
its controller assigned at least three excess combat damage. It does not draw
for an unrelated unit's conquest or for conquering an empty battlefield.

Bashful Bloom exhausts and pays four Energy minus the number of friendly units
with Temporary to play a ready 3-Might Temporary Sprite in base. Non-token
Temporary units count, but enemy units and ordinary tokens do not. LeBlanc's
prevention of Temporary triggers does not remove the keyword, so those units
still count. The created token follows the existing Beginning-phase Temporary
cleanup, and Bloom cannot activate again while exhausted even at zero Energy.

Rules basis: official catalog Rules Text and Effect Text; Core 356.4.g and 356.6
for variable discounts and the cost floor; Core 821.1.c.2 for determining
Weaponmaster's cost as though choosing its receiving unit; and Core 435.1.c for
appending Equipment Effect Text. The official Unleashed errata does not alter
these cards.

`unleashed-activation-costs.test.ts` covers exact payment boundaries, live Might,
free Energy costs with mandatory Power/exhaustion, responses after payment,
conquer thresholds, multiple attachments, Weaponmaster, Temporary distinctions,
suggested actions, and JSON continuation. These definitions and matching alternate
printings bring coverage to 941 executable definitions (939 official IDs and two
internal tokens), leaving 467 official printings unsupported. Validation remains
inside the engine and catalog packages; no UI or hosted services are involved.

Validation: all 3,204 engine tests across 164 files passed with two workers,
along with all 16 catalog tests and types/cards/engine type checks.

## Imposing Challenger, Vex, and Blast Cone

Imposing Challenger offers an optional movement trigger that chooses an enemy
unit here with strictly less current Might than itself and a different
battlefield destination. The `lessMightThanSource` filter checks the source's
current board incarnation and Might when choosing and resolving targets. Changes
to either unit's Might or the source's location can cause the ability to
mistarget; leaving the board also invalidates the source comparison.

Vex (Unleashed 055) has Shield and Tank and can move to the battlefield where
its controller stunned an enemy unit. The new battlefield restriction on trigger
subjects excludes base stuns; existing event-actor and relation restrictions
exclude friendly stuns and opponents' stuns. The trigger retains the stun event's
location if the stunned enemy subsequently moves. Declining is supported, and
attempting to stun an already stunned unit does not produce another stun event.

Blast Cone optionally moves an enemy unit when played. Whenever its controller
moves an enemy, its separate optional trigger pays exhaustion during finalization
and stuns that moved incarnation on resolution. Opponent-performed moves and
friendly-unit moves do not trigger it. Declining either stage is independent;
an exhausted Cone cannot pay again, and a unit that leaves the board before
resolution is not stunned. Its stun can trigger Vex normally.

Rules basis: official Unleashed card text, Core 359.3.f.2 for live referents such
as Might and 'here', Core 448–455 for movement, and the official Unleashed FAQ's
optional-trigger and cost-before-finalization clarification. The implementation
reuses movement actor attribution and saved event locations rather than deriving
them from the subject's later state.

`unleashed-movement-triggers.test.ts` exercises legal and illegal targets,
destinations, optional decisions, responses, actor identity, payment, chained
triggers, suggested actions, and JSON continuation. The reviewed definitions and
matching printings bring coverage to 945 executable definitions (943 official
IDs plus two internal tokens), with 463 official printings explicitly unsupported.
No UI or hosted integration is part of this verification.

Validation: 3,222 engine tests across 165 files and all 16 catalog tests pass.
Types, cards, and engine type checks and package builds pass as well.

## Evelynn and Pyke Hidden champions

Evelynn (Unleashed 141) has Hidden and Backline. Her optional play trigger is
available only when played from facedown on her controller's turn, using the
new `yourTurn` condition with the existing play-origin filter. It chooses an
enemy at another location, an explicit exception to Hidden's usual local target
restriction. On resolution it moves that unit to Evelynn's current battlefield.
The `battlefieldOnly` movement option prevents substituting a base when she
leaves her battlefield; leaving the board also prevents that movement. The
chosen unit's current location and board incarnation are revalidated.

Pyke (Unleashed 145) has Hidden and Backline. While at a battlefield, the first
qualifying enemy-unit death each turn produces an exhausted Gold token in its
controller's base. The dead unit can be anywhere, and its death need not be
caused by Pyke's controller. Simultaneous deaths trigger once per Pyke, each copy
has an independent allowance, and the allowance resets on either player's next
turn. Changing control preserves already-used allowance for the same ability
instance. A death observed while Pyke is at base does not consume it. Once the
trigger is finalized, moving or returning Pyke does not cancel the Gold; a Pyke
that dies in the same batch as enemy units does not observe those deaths.

Rules basis: official Unleashed card text, Core 811.1.d.3 for Hidden play effects
and explicit remote targeting, Core 359.3.f for live referents, and the existing
once-per-turn ability-instance and simultaneous-departure rules. No imported
text is executed dynamically.

`unleashed-hidden-champions.test.ts` covers origin and turn restrictions,
optional moves, invalid targets, responses, simultaneous deaths, control
changes, per-copy allowances, turn resets, actual Hidden plays, suggested
actions, and JSON continuation. Coverage is now 948 executable definitions
(946 official printing IDs and two internal tokens), with 460 official
printings explicitly unsupported. This validation does not exercise UI or
hosted flows.

Validation: all 3,241 engine tests across 166 files and all 16 catalog tests
pass, along with the types/cards/engine type checks and package builds.

### Undying Legion and Undying Loyalty

Undying Legion (Unleashed 025) can be played directly from its owner's trash
for three Energy and one Fury Power while Legion is satisfied. The permission
retains normal play timing and additional costs. Another finalized card is
required this turn: a countered spell qualifies, but Legion's own previous play
does not. The same permission and cost query feeds action suggestions and the
reducer; unrelated trash cards remain unplayable.

Undying Loyalty (Unleashed 168) chooses an owned unit in trash with printed
Energy at most two and Power at most one, then plays it at a normal legal unit-play location ignoring its
base cost. Choosing a Bird, Cat, Dog, or Poro reduces the spell's total Energy
cost by two, once even when Repeat chooses multiple pets. The spell's Order
Power remains payable, and the resurrected unit's optional additional costs
remain independent of its ignored base cost.

Rules basis: official Unleashed card text, Core 812.1.c for Legion's other-card
requirement, and the existing cost-determination, Repeat, and effect-play rules.
`undying-trash-plays.test.ts` verifies timing, ownership, card history, turn
resets, domain payment, all four pet tags, printed-cost limits, additional
Accelerate costs, Repeat, action suggestions, and serialized continuation.
Coverage is now 950 executable definitions (948 official printing IDs and two
internal tokens), with 458 official printings explicitly unsupported.

Validation: all 3,258 engine tests across 167 files and all 16 catalog tests
pass, along with the types/cards/engine type checks and package builds.
Validation covers local engine behavior, not UI or hosted flows.

### Heedless Resurrection and Atakhan sacrifice costs

Heedless Resurrection (Unleashed 142) is a Reaction with a mandatory friendly-unit
sacrifice. Its chosen unit must already be in its controller's trash, with
printed Energy and Power each no greater than the payment unit's corresponding
cost. Finalization binds those limits before payment. They remain with the
spell's template through Repeat, serialization, control changes, and remade
choices. Countering the spell does not refund the sacrifice, and a changed
trash incarnation is no longer a legal target. A replaced sacrifice still pays
the cost. The returned unit ignores base costs but retains additional costs and
normal play-location rules. Undying Loyalty's unnecessary base-only restriction
has also been removed.

Atakhan (Unleashed 170) optionally sacrifices one friendly unit, reducing each
resource component by that unit's corresponding printed cost. The reduction is
fixed before payment and is independent of the unit's Might, domain, or amount
previously spent to play it. Ganking allows battlefield-to-battlefield movement.
On attack, the defender chooses one of their units at Atakhan's current location
to kill when the trigger resolves. The choice is made by the defender and does
not target a unit during finalization. No unit is selected when the source has
left the board or no eligible defenders remain.

Rules basis: official card text and [Core Rules 355–357, 359.3.e.13, 359.3.f,
and 750–755](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
The [Unleashed FAQ](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/)
also confirms that sacrificing Rek'Sai, Breacher after declaring Accelerate does
not remove Atakhan's ready-entry replacement. The new tests exercise that
interaction through a non-hand resurrection play.

`heedless-resurrection.test.ts` and `atakhan-unleashed.test.ts` cover payment
legality, independent Energy/Power bounds, prior discounts, replacement and
countering, normal play locations, response timing, repeated/stolen spells,
additional costs, Ganking, defender choice, action suggestions, and serialized
continuation. Coverage is now 952 executable definitions (950 official printing
IDs and two internal tokens), with 456 official printings explicitly unsupported.

Validation: all 3,287 engine tests across 169 files and all 16 catalog tests
pass, along with the types/cards/engine type checks and package builds.
No UI, service, or hosted-flow validation was performed.

### Forgotten Signpost and Nami

Forgotten Signpost (Unleashed 045) has an Action-speed activation that exhausts
itself and a controlled unit, then moves a different controlled unit to the
payment unit's current location. Non-resource payments now retain versioned
card references on the chain. These references are separate from targets and
survive serialization. Payment constraints reject using the targeted unit to
pay this ability. Both payment orders are accepted; exhausted units cannot pay,
while an exhausted target can still move without being readied. Moving the
payment unit changes the destination; leaving the board makes that reference
unavailable. Returning the target prevents movement of that departed incarnation.

Nami (Unleashed 052) optionally pays Calm Power to stun an enemy unit through
her play trigger. Her hold ability creates a delayed, once-only trigger for the
next friendly unit played that turn, readying and buffing it. Unit tokens count;
spells, gear, and opposing plays do not. Multiple Namis apply their benefits to
the same next unit. Already-created benefits survive Nami leaving the board,
expire at turn end, and are consumed even if the chosen unit leaves before the
delayed effect resolves.

Rules basis: official card text and [Core Rules 355.10.c, 357, 359.3.e.12,
359.3.f, and delayed-trigger rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
`forgotten-signpost.test.ts` and `nami-unleashed.test.ts` add 26 public-action
tests for costs, timing, response windows, incarnation changes, delayed benefits,
stacked holds, action suggestions, and serialized continuation. Coverage is now
954 executable definitions (952 official printing IDs and two internal tokens),
with 454 official printings explicitly unsupported.

Validation: all 3,313 engine tests across 171 files and all 16 catalog tests
pass, along with the types/cards/engine type checks and package builds.
Validation remains local to the engine and catalog; no UI or hosted flow was exercised.

### Blighted Battleaxe and unit conquest history

Blighted Battleaxe (Unleashed 019) grants its printed four Might while attached.
Its holder gains an end-of-own-turn trigger when that unit has not conquered
this turn. The trigger detaches the particular Battleaxe that granted it, then
deals four damage to the holder. Other Equipment remains attached; multiple
Battleaxes retain independent granting identities and triggers. A departed
holder cannot receive the damage, and preventing the damage does not prevent
the detach instruction.

The engine records conquest on every friendly unit present when its controller
conquers a battlefield. This history belongs to the board incarnation, survives
movement and control changes, and resets on zone departure or the next turn.
A conquest before attachment qualifies; a later unit joining an already-scored
battlefield does not. Holding does not qualify. The Equipment's controller does
not determine the appended ability's controller or end-turn timing.

Rules basis: official card and Equipment Effect Text, [Core Rules 136.2.c,
391, 469–473, and 716–718](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
`blighted-battleaxe.test.ts` adds 15 public-action tests covering Equip payment,
printed Might, detachment order, conquest timing, group conquest, incarnation
reset, multiple Equipment, responses, control changes, and JSON continuation.
Coverage is now 955 executable definitions (953 official printing IDs and two
internal tokens), with 453 official printings explicitly unsupported.

Validation: all 3,328 engine tests across 172 files and all 16 catalog tests
pass, along with the types/cards/engine type checks and package builds.
No UI or hosted-flow validation was performed.

### Ripper’s Bay and return events

Ripper’s Bay (Unleashed 214) offers the recipient of each returned unit an
optional one-Energy payment to channel one rune exhausted. The engine records
the unit’s original battlefield and owner before returning a batch, and offers
independent triggers after the whole batch has moved. This works when the last
unit leaves, when ownership and control differ, and when the same unit returns
more than once in a turn. Return costs use the same event path.

Returned tokens enter the destination before ceasing to exist, so they trigger
the Bay. Recall, drawing, returned Equipment, and units returned from another
location do not. Retreat retains its own separate channel effect. Optional
payment, an empty rune deck, action suggestions, and serialized continuation
are supported.

Rules basis: official card text and [Core Rules 186.1 and 190.6.c](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
`rippers-bay.test.ts` adds 15 public-action tests. Coverage is now 956 executable
definitions (954 official printing IDs and two internal tokens), with 452
official printings explicitly unsupported.

Validation: all 3,343 engine tests across 173 files and all 16 catalog tests
pass, along with the types/cards/engine type checks and package builds.
No UI or hosted-flow validation was performed.

### Diana, Lunari and showdown-begin triggers

Diana (Unleashed 079 and its alternate printing) now offers her controller an
optional one-Energy payment whenever a showdown begins at her location. The
ability Predicts, reveals the resulting top card, and draws it if it is a spell.
The private look and public reveal remain separate; an empty deck does not burn
out, and a revealed non-spell stays on top. Existing Nocturne and Hatchling
inspection/reveal replacements apply in their proper sequence.

The new showdown event fires once when a staged showdown opens, before combat
designation cleanup. It observes both players' units at that battlefield,
including a defending Diana on the opponent's turn. Converting an existing
showdown into combat or moving Diana into an ongoing showdown does not fire it
again. A later new showdown can trigger her again in the same turn. Paid
abilities survive Diana leaving the board; multiple Dianas have independent
choices, and control rather than ownership determines the player who pays and
draws. Trigger resolution preserves the showdown's existing Focus.

Rules basis: official card text and [Core Rules 344–346, 437, and 466.2](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
`diana-unleashed.test.ts` adds 20 public-action tests, including response timing,
resource payment, inspection replacements, projection privacy, suggested
actions, and serialized continuation. Coverage is now 958 executable
definitions (956 official printing IDs and two internal tokens), with 450
official printings explicitly unsupported.

Validation: all 3,363 engine tests across 174 files and all 16 catalog tests
pass, along with the types/cards/engine type checks and package builds.
Validation remains local to the engine and catalog; no UI or hosted flow was exercised.

### Syndra, Transcendent and continuous spell Repeat grants

Syndra (Unleashed 146) grants her controller’s spells an independently payable
Repeat cost of two Energy and one Chaos Power while she is at the active
showdown. The engine evaluates this continuous grant as spells are finalized,
including defending on the opponent’s turn. Being at base, at another
battlefield, or outside an open showdown does not qualify. The grant follows
control rather than ownership and does not apply to enemy spells.

Each Syndra and each copied Rules Text instance contributes a separate Repeat.
These combine with printed Repeat and Portal’s next-spell grant, retain their
individual costs, and use existing Repeat discounts and target validation.
The finalized executions persist if Syndra leaves in response; new spells lose
the grant when its condition is no longer true. Suggested actions and JSON
continuation include the additional choices.

Rules basis: official card text and [Core Rules 820.1–820.4](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
`syndra-unleashed.test.ts` adds 17 public-action tests. Coverage is now 959
executable definitions (957 official printing IDs and two internal tokens),
with 449 official printings explicitly unsupported.

Validation: all 3,380 engine tests across 175 files and all 16 catalog tests
pass, along with the types/cards/engine type checks and package builds.
No UI or hosted-flow validation was performed.

### Altar of Blood and battlefield death replacements

Altar of Blood (Unleashed 206) lets the controller of a unit dying there during
combat pay three Power of any domains to heal, exhaust, and recall that unit
instead. This includes spell damage, direct kills, and deaths paid as costs,
as well as lethal combat damage after the showdown closes. The rule is active
during combat even if that combat is at the other battlefield. A noncombat
showdown does not qualify.

Battlefields now supply death-replacement options without requiring a card
instance as their source. Each affected unit’s controller chooses and pays,
regardless of the battlefield’s controller or unit’s owner. Simultaneous
victims have separate choices and costs; declining one does not suppress the
others or repeat the declined offer. Existing replacement ordering supports
choosing Altar or Hourglass. Recalled units and tokens retain their incarnation
and buffs, and a replaced death creates neither death history nor kill rewards.

Rules basis: official card text and [Core Rules 190.6.c, 370–373, and 468](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
`altar-of-blood.test.ts` adds 20 public-action tests, including resource errors,
replacement competition, suspended cost payment, combat damage, projection,
suggestions, and serialized continuation. Coverage is now 960 executable
definitions (958 official printing IDs and two internal tokens), with 448
official printings explicitly unsupported.

Validation: all 3,400 engine tests across 176 files and all 16 catalog tests
pass, along with the types/cards/engine type checks and package builds.
No UI or hosted-flow validation was performed.

### Call to Battle and opponent-controlled movement choices

Call to Battle (Unleashed 101) chooses a friendly unit, a controlled battlefield
as destination, and an opponent while finalizing. It moves the friendly unit
first, then lets the chosen opponent select a unit they control during
resolution and move it to the same saved destination. The two moves are
attributed to their respective players. Combat starts only after resolution
finishes. Exhausted units can move without being readied or paying Standard
Move costs.

The destination must differ from the friendly unit’s current location and be
a battlefield its controller controls. The opponent’s resolution choice only
offers units that can move to the saved destination; if none exist, that part
is skipped. This selection does not target or incur Deflect. It follows
control, not ownership. Losing the friendly target does not erase the saved
destination or the remaining instruction.

Repeat shifts both the destination reference and selection identity for each
execution. The opponent chooses separately on each execution, and cannot
choose a unit already at that execution’s destination. Public choices, action
suggestions, and serialized continuation use the existing selection interface.

Rules basis: official card text and [Core Rules 355.4, 355.10.e, 355.18, and 447–449](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
`call-to-battle.test.ts` adds 17 public-action tests. Coverage is now 961
executable definitions (959 official printing IDs and two internal tokens),
with 447 official printings explicitly unsupported.

Validation: all 3,417 engine tests across 177 files and all 16 catalog tests
pass, along with the types/cards/engine type checks and package builds.
No UI or hosted-flow validation was performed.

### Gutter Palace and exact-count victory conditions

Gutter Palace (Unleashed 088) triggers at the start of its controller’s
Beginning Phase when that player has exactly four cards in hand and controls
exactly four units across battlefields. Its ability wins the game on resolution,
before holding, channeling, or drawing. Base units and opponents’ units do not
count; controlled tokens do. The condition is checked when the ability triggers,
so later hand changes, unit movement, or simultaneous Temporary deaths do not
cancel a queued win. Reaching four cards during the ordinary Draw Phase does
not retroactively trigger it.

Its normal-timing activated ability discards one card and exhausts the Palace
as costs, then plays an exhausted 1-Might Bird token with Deflect at a legal
chosen location. The controller may use it again after readying the Palace.
Both abilities follow control rather than ownership.

The condition model now supports conjunctions, exact hand sizes, and upper
bounds and battlefield restrictions on controlled-object counts.
Rules basis: official card text and [Core Rules 315.2, 383.2, and 816](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
`gutter-palace.test.ts` adds 20 public-action tests. Coverage is now 962
executable definitions (960 official printing IDs and two internal tokens),
with 446 official printings explicitly unsupported.

Validation: all 3,437 engine tests across 178 files and all 16 catalog tests
pass, along with the types/cards/engine type checks and package builds.
No UI or hosted-flow validation was performed.

### Maduli the Gatekeeper and ready-action prohibitions

Maduli (Unleashed 144) cannot be readied by the Awaken Phase or by effects.
Prevented ready actions do not emit ready events. Entering ready remains a
distinct operation, so Magma Wurm can make Maduli enter ready. Copied Maduli
rules also prohibit later ready actions.

Its normal-timing activated ability costs one Chaos Power without exhausting
it. The chosen destination must be an occupied enemy-controlled battlefield.
On resolution, Maduli moves only if its current Might is strictly greater
than the summed current Might of enemy units there. Responses can raise or
lower those values; equality does not qualify. Losing the source incarnation,
occupancy, or the destination restriction prevents movement. The cost remains
paid when the conditional move fails. Exhausted Maduli can use the ability,
and a ready Maduli remains ready after the effect-driven move.

Rules basis: official card text and [Core Rules 054, 315.1, 355.4, 416, and 447–449](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
`maduli.test.ts` adds 19 public-action tests covering thresholds, summed Might,
responses, destinations, timing, entry replacements, copied rules, suggested
actions, and serialized continuation. Coverage is now 963 executable
definitions (961 official printing IDs and two internal tokens), with 445
official printings explicitly unsupported.

Validation: all 3,456 engine tests across 179 files and all 16 catalog tests
pass, along with the types/cards/engine type checks and package builds.
No UI or hosted-flow validation was performed.

### Death from Below: reflexive replay from trash

Authored `unl-186-219` from the official
[Unleashed errata](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-errata-updates/).
It kills a battlefield unit and checks its remembered current Might. A victim
with at most three Might creates a separate reflexive ability offering another
play from the controller's own trash for one Power of any domain. The kill and
replay are not one uninterrupted spell resolution.

Remembered-card conditions now support a maximum Might, and effect-created
plays can replace the printed base cost while retaining additional costs and
modifiers. Spell completion records its resulting trash incarnation on pending
abilities from that spell; references cannot find a later incarnation simply
because it returned to trash. The optional play uses the existing finalization,
payment, target selection, and impossible-play cancellation paths.

`death-from-below.test.ts` adds 12 public-action tests covering current Might,
responses that return or strengthen the victim, separate trigger timing,
declining, off-domain Power, repeated casts, missing payment, impossible targets,
and serialized continuation. Coverage is now 964 executable definitions (962
official printing IDs and two internal tokens), with 444 official printings
explicitly unsupported.

Validation: all 3,468 engine tests across 180 files and all 16 catalog tests
pass. Types, cards, and engine type checks and builds pass. No UI, services,
or hosted-flow validation was needed for this engine/card milestone.

### Cursed Sarcophagus: selecting linked banished units

Authored `unl-148-219` from the official gallery. Its play trigger banishes all
units in its controller's trash, leaving other card types and opposing trashes
alone. Its normal activated ability exhausts the gear and targets one unit
banished by that gear's linked ability. Playing that unit retains normal costs,
mandatory additional costs, and location restrictions.

`UnitFilter` now supports the banished zone and a named linked-banishment
restriction. Selection checks both the source incarnation and the banished
card incarnation using the existing link records. Distinct copies and returned,
replayed gears cannot use each other's links. This follows Core 108.6.e (public
banishment), 355.10 (targets), 394–398 (linked abilities), and 428.3 (distinct
banishment sources).

`cursed-sarcophagus.test.ts` adds 11 public-action tests for mass banishment,
copy and incarnation isolation, target legality, costs, exhausted activation,
impossible-play cancellation, suggestions, and serialized continuation.
Coverage is now 965 executable definitions (963 official printing IDs and two
internal tokens), with 443 official printings explicitly unsupported.

Validation: all 3,479 engine tests across 181 files and all 16 catalog tests
pass. Types, cards, and engine type checks and builds pass. Validation remained
within the engine and card packages; no UI or hosted services were involved.

### The List and Ivern: choices made as cards are played

Authored The List (`unl-138-219`) and Ivern (`unl-177-219` and its alternate
printing) from the official gallery. Plays now carry a validated tag choice:
The List accepts tags present in the official catalog, while Ivern requires
Bird, Cat, Dog, or Poro. Choice generation includes these options for ordinary
and effect-instructed plays. This follows Core 355.1 and 763.

The choice is retained for the board incarnation and exposed in public state.
Ivern gains the chosen tag before entry records played tags and emits play
triggers; its existing printed tags remain. Departure clears both the choice
and gained tags. The List's activated ability targets units with its named
tag and gives -2 Might for the turn. Ivern's conquer and hold abilities inspect
its controller's current units across the board on resolution and score one
point if all four required tags are represented.

`chosen-tags.test.ts` adds 21 public-action tests covering allowed and invalid
choices, printed and gained tags, matching friendly and enemy targets, independent
copies, departures and replays, temporary Might reductions, action suggestions,
public projection, JSON continuation, conquer/hold points, and a response that
removes a needed tag before resolution. Coverage is now 968 executable definitions
(966 official printing IDs and two internal tokens), with 440 official printings
explicitly unsupported.

Validation: all 3,500 engine tests across 182 files and all 16 catalog tests
pass. Types, cards, and engine type checks and builds pass. No application
runtime or UI validation was required for these engine and card changes.

### Daisy! and Curtain Call

Authored `unl-196-219` Daisy! and `unl-182-219` Curtain Call from the official
gallery. Daisy enters ready and discounts Energy once for each represented
Bird, Cat, Dog, and Poro tag among controlled units, including gained tags.
Its attack trigger requires all four tags when it triggers and stuns an enemy
unit at its location. That trigger condition is not rechecked on resolution.

Curtain Call exposes its three independently payable Repeat costs and four
modes. `Ability.distinctModes` enforces different choices within one play and
prunes duplicate-mode suggestions. Each execution retains its own target slot;
separate copies can reuse modes. Existing Repeat payment, ordering, and
single-play accounting remain in effect (Core 820).

`daisy-curtain-call.test.ts` adds 24 public-action tests: zero through four tag
discounts, duplicate/opposing tags, Ivern's gained tag, payment boundaries,
ready entry, attack targeting and response timing, all eight Repeat-payment
subsets, mode uniqueness, location restrictions, separate plays, all 24
four-mode orderings in suggestions, and serialized finalization. Coverage is
now 970 executable definitions (968 official printing IDs and two internal
tokens), with 438 official printings explicitly unsupported.

Validation: all 3,524 engine tests across 183 files and all 16 catalog tests
pass. Types, cards, and engine type checks and builds pass. A test-only action
filter was split to preserve TypeScript narrowing and its focused tests were
rerun successfully. No UI or service runtime was involved.

### Thrill of the Hunt: owner-controlled battlefield replay

Authored `unl-184-219` from the official gallery. This Reaction banishes a
friendly unit, then its owner plays it to a battlefield ignoring its base
costs. Ownership is distinct from the spell's controller: a stolen unit is
replayed by its owner, who makes the play choices. Mandatory additional costs
still apply, and a token ceases to exist after banishment.

Effect-created plays now support a battlefield location requirement alongside
the existing specific-location and controlled-battlefield requirements. This
permits neutral and enemy battlefields without permitting base, while preserving
entry restrictions and the existing compatible-requirements handling (Core
355.17). An impossible play can be cancelled, leaving the unit banished.

`thrill-of-the-hunt.test.ts` adds 12 public-action tests for both battlefield
choices, enemy occupancy, stolen ownership, friendly targeting, new-incarnation
state, token removal, mandatory costs, Warden restrictions, response mistargeting,
suggestions, and serialized continuation. Coverage is now 971 executable
definitions (969 official printing IDs and two internal tokens), with 437
official printings explicitly unsupported.

Validation: all 3,536 engine tests across 184 files and all 16 catalog tests
pass. Types, cards, and engine type checks and builds pass. No UI or hosted
service validation was required for this engine/card change.

### Vendetta Fury: attack and movement triggers

Authored Baccai Reaper (`ven-009-166`), Eclipse Dragon (`ven-016-166`),
Renekton, Rage Fueled (`ven-019-166` and its alternate printing), and Twilight
Reveler (`ven-020-166`) from the official gallery, checked against Vendetta
errata. These definitions reuse existing rules primitives; no shared engine
implementation changed.

Baccai Reaper may pay Fury when attacking for Assault 2 this turn. Eclipse
Dragon draws when moving while its controller has at most four runes.
Renekton damages all enemies at its battlefield on attack under the same rune
condition. Both retain Accelerate. Twilight Reveler readies another friendly
unit on attack, with no same-location restriction.

`vendetta-fury-triggers.test.ts` adds 14 public-action tests for zero/four/five
rune boundaries, friendly and remote-unit exclusions, trigger timing,
Accelerate payment, optional Fury payment and rejection of the wrong domain,
ready targets, and serialized continuation. Coverage is now 976 executable
definitions (974 official printing IDs and two internal tokens), with 432
official printings explicitly unsupported.

Validation: all 14 focused tests and all 16 catalog tests pass. Cards and engine
type checks and the cards build pass. The full engine suite was not rerun for
this definition-only batch; its previous verified result was 3,536 tests across
184 files. No UI or service runtime was involved.

### Initial printed Flow spells

Added the Flow keyword characteristic and a trash-play departure replacement
for Brittle Steel (`ven-003-166`), Perfect Execution (`ven-012-166`), Dredge Up
(`ven-049-166`), Iterative Design (`ven-051-166`), and Onslaught (`ven-081-166`).
Their printed Flow costs replace base costs when played through their trash
permission. Hand plays retain printed costs and normal trash departure.

Following Core 829, Flow preserves normal timing. Its finalized spell is
banished when it leaves the chain, including when countered, except when its
own execution instructs the departure. This reuses the existing departure
context and preserves the original controller for the banishment event.
Pending effect-instructed plays do not automatically invoke the native Flow
permission. Granted Flow and multiple distinct Flow-cost choices remain future
work; cards requiring those interactions remain unsupported.

`flow.test.ts` adds 13 public-action tests covering all five hand-to-trash-to-
banishment sequences, alternate-cost boundaries, printed spell results,
countering, timing, suggestions, and serialized continuation. Coverage is now
981 executable definitions (979 official printing IDs and two internal tokens),
with 427 official printings explicitly unsupported.

Validation: all 3,563 engine tests across 186 files and all 16 catalog tests
pass. Types, cards, and engine type checks and builds pass. This full regression
run also includes the preceding Vendetta Fury definition batch. No UI or hosted
service validation was required.

### Kennen and temporary Flow cost choices

Authored Kennen, Storm of Shuriken (`ven-113-166` and its alternate printing).
Its play trigger Burns two cards, and its conquer trigger grants a spell in
its controller's trash Flow equal to that spell's printed resource cost for
the turn. This extends the preceding initial-Flow milestone.

Granted costs are stored on the affected card incarnation. Trash play can
select among its printed permission and granted Flow costs through
`trashOption`; action suggestions enumerate each option. The selected
permission supplies both the base cost and the banishment replacement.
Temporary grants expire across all zones at turn end and clear on zone change,
while a printed Flow ability remains. This implements the resource-cost choice
case of Core 829.1.c.3; non-resource Flow costs remain outside the current
authored definitions.

`kennen-flow.test.ts` adds 12 public-action tests for Burn, granting Flow to a
spell without it, choosing between printed and granted costs, rejecting invalid
options, preserving the default cost, expiry, target ownership/type, suggestions,
and serialized selection. Both Flow files pass together (25 tests). Coverage
is now 983 executable definitions (981 official printing IDs and two internal
tokens), with 425 official printings explicitly unsupported.

Validation: all 3,575 engine tests across 187 files and all 16 catalog tests
pass. Types, cards, and engine type checks and builds pass. No UI or service
runtime was required for this engine and card milestone.

### Stargazer and Twilight Step

Authored Stargazer (`ven-098-166`) and Twilight Step (`ven-105-166`) from the
official gallery. Stargazer reduces the Energy cost of spells with Flow played
from its controller's trash by two, to a minimum of one. Eligibility uses the
saved play origin and recognizes both printed and granted Flow. Its discount
uses the existing floored-discount ordering, allowing subsequent independent
discounts to apply normally (Core 356.4.e).

Twilight Step moves a unit with at most three current Might and provides its
printed four-Energy, one-Chaos Flow cost. It can choose friendly or enemy units;
movement permissions and target rechecks use the existing engine rules.

`stargazer-twilight-step.test.ts` adds 14 public-action tests covering one through
three Stargazers, the Energy floor, hand versus trash, opposing sources,
granted Flow, retained Power costs, friendly/enemy movement, the three/four-Might
boundary, Flow departure, a response that invalidates the target, and JSON
continuation. Coverage is now 985 executable definitions (983 official printing
IDs and two internal tokens), with 423 official printings explicitly unsupported.

Validation: all 3,589 engine tests across 188 files and all 16 catalog tests
pass. Types, cards, and engine type checks and builds pass. No UI or service
runtime was required for this milestone.

### Vendetta Calm support definitions

Authored Field Musicians (`ven-026-166`), Hand Hammer (`ven-027-166`), and Shen,
Scourge of Shadows (`ven-042-166`), including matching alternate printings.
Field Musicians grants a chosen unit +3 Might for the turn. Hand Hammer retains
its printed +1 Might Bonus and adds +2 through Effect Text only while its
holder is at a battlefield with exactly one other controlled unit. Shen draws
on hold only when exactly one other controlled unit is present there.

These definitions reuse existing play triggers, Equip, conditional Effect Text,
and bounded controlled-unit conditions. No shared engine implementation changed.
`vendetta-calm-support.test.ts` adds 15 public-action tests for self/friendly/enemy
play targets, temporary expiry, Equip legality, zero/one/two allies, base versus
battlefield, changes in local unit count, hold drawing, and serialization.
Coverage is now 990 executable definitions (988 official printing IDs and two
internal tokens), with 418 official printings explicitly unsupported.

Validation: all 15 focused tests and all 16 catalog tests pass. Cards and engine
type checks and the cards build pass. The full engine suite was not rerun for
this definition-only batch; its previous verified result was 3,589 tests across
188 files. No UI or service runtime was involved.

### Empower foundations and four Vendetta units

Punching Poro, Shadow Fiend, Serene Ascetic, and Steel Paws now have executable
Empower abilities. Activation uses ordinary timing and the existing resource and
discard cost pipeline, without targeting the source. Resolution empowers the
same board incarnation; already Empowered sources cannot activate again.
Continuous Might, Assault, Shield, and Deflect bonuses follow the status, which
survives movement and turn changes and clears on zone changes.

The first implementation covers binary Empower and these four cards. Stacking
Empower, Disempower, Empower event triggers, and other dependent abilities remain
unsupported with the cards that need them.

Sources: [Core Rules 442, 827–828](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf),
[Vendetta FAQ (Empower resolution)](https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/),
and the imported official Card Gallery definitions. Nine focused public-action
tests cover costs, bonuses, repeat-activation rejection, source departure in
response, movement, turn persistence, new incarnations, suggestions and JSON.
Coverage is 994 executable definitions (992 official printing IDs and two
internal tokens), with 414 official printings explicitly unsupported.

Validation: all 3,613 engine tests across 190 files pass with two workers,
including the nine Empower tests; all 16 catalog tests pass. Types, cards and
engine type checks and builds pass. No UI or hosted services were run.

### Empower activation discounts

Baccai Sandspinner and Frostcoat Mother now have executable definitions.
Sandspinner reduces its five-Energy Empower cost by three while controlling
four or fewer runes; Mother reduces its twelve-Energy cost by each controlled
rune, with the existing zero floor. Activated abilities can now express a
conditional Energy reduction alongside the existing count and target-Might
reductions. The cost is calculated before payment; exhausted friendly runes
count, enemy runes do not, and recycling before activation changes the cost.

Source: [Core Rules 827.1.c.3](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf)
and the imported official Card Gallery definitions. Twelve public-action tests
cover rune-count boundaries, exact payments, insufficient payments, opponent
runes, keyword/Might results, action suggestions and JSON serialization.
Coverage is 996 executable definitions (994 official printing IDs and two
internal tokens), with 412 official printings explicitly unsupported.

Validation: all 3,625 engine tests across 191 files pass with two workers,
including 12 rune-discount tests; all 16 catalog tests pass. Types, cards and
engine type checks and builds pass. No UI or hosted services were run.

### Empower events and dependent triggers

Apprentice Mage, Covert Informant, Nasus, Ascended (including its alternate
printing), Grumpy Rockbear and Hextech Formula now have executable definitions.
Empower emits an event only when a board incarnation gains the status. Cards
can supply separate Empowered triggered abilities; these are active when the
event occurs, retain distinct identities across copied Rules Text, and keep
queued instructions when the source later leaves. Mage uses the existing
private two-card inspection and recycle/order pipeline for Predict 2.

Sources: [Core Rules 442, 827–828](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf)
and imported official Card Gallery definitions. Fourteen public-action tests
cover prediction and privacy, source departure, self-only events, conditional
movement/conquer triggers, Rockbear's rune discount, Formula target legality
and exhaustion, repeated empowerment and JSON serialization.
Coverage is 1,002 executable definitions (1,000 official printing IDs and two
internal tokens), with 406 official printings explicitly unsupported.

Validation: all 3,639 engine tests across 192 files pass with two workers,
including 14 Empower trigger tests; all 16 catalog tests pass. Types, cards and
engine type checks and builds pass. No UI or hosted services were run.

### Disempower effects and nonresource costs

Questionable Tome and Tomb-Raider Barbara now have executable definitions.
Disempower removes the binary status through a common operation used by effects
and card costs. Costs require a currently Empowered controlled board object,
respect source restrictions and payment order, and roll back atomically if any
remaining payment is impossible. Tome pays Disempower, Energy and exhaust before
its draw resolves; after readying it can Empower again. Barbara requires seven
controlled runes at her play event, then disempowers the chosen enemy gear if
currently Empowered, or kills it otherwise.

Source: [Core Rules 443 and cost payment rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf)
and imported official Card Gallery definitions. Twelve public-action tests cover
payment orders, rejected costs, source restrictions, next-turn reuse, suggested
actions, JSON serialization, rune thresholds, enemy targeting and both branches.
Stacked Empower remains unsupported with the cards that require it.
Coverage is 1,004 executable definitions (1,002 official printing IDs and two
internal tokens), with 404 official printings explicitly unsupported.

Validation: all 3,651 engine tests across 193 files pass with two workers,
including 12 Disempower tests; all 16 catalog tests pass. Types, cards and engine
type checks and builds pass. No UI or hosted services were run.

### Sanction and delayed status reversal

Sanction now implements both Reaction modes: Empower a unit followed by delayed
Disempower, or Disempower an Empowered unit followed by delayed Empower.
Unit filters can require Empowered status. The explicit remember instruction
now stores incarnation references alongside its characteristic snapshots, so
subsequent instructions can continue referring to a legal choice after changing
the characteristic used to select it. Subject-bound end triggers find the bound
board incarnation; departure and replay do not transfer the delayed effect.

Sources: [Core Rules 390–392, 442–443](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf)
and the imported official Card Gallery definition. Nine public-action tests cover
friendly/enemy targets, both reversals, already Empowered targets, rejection,
response-based mistargeting, replayed incarnations, suggestions and JSON.
Coverage is 1,005 executable definitions (1,003 official printing IDs and two
internal tokens), with 403 official printings explicitly unsupported.

Validation: all 3,660 engine tests across 194 files pass with two workers,
including nine Sanction tests; all 16 catalog tests pass. Types, cards and engine
type checks and builds pass. No UI or hosted services were run.

### Empower-dependent auras and play discounts

Rage Amplifier and Shock Blast now have executable definitions. Unit auras can
add conditional Might using their source's state; Amplifier grants +1 normally
and +2 while Empowered, recomputed on Disempower or departure. Controlled-object
counts can filter Empowered status, so Shock Blast reduces Energy by two when
its controller has an Empowered object, without reducing its Mind Power cost.

Source: [Core Rules 442 and 828](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf)
and imported official Card Gallery definitions. Eleven public-action tests cover
continuous bonuses across locations, multiple copies, Disempower, departure,
unit/gear qualification, enemy exclusion, payment, target legality and JSON.
Coverage is 1,007 executable definitions (1,005 official printing IDs and two
internal tokens), with 401 official printings explicitly unsupported.

Validation: all 3,671 engine tests across 195 files pass with two workers,
including 11 Empowered passive tests; all 16 catalog tests pass. Types, cards
and engine type checks and builds pass. No UI or hosted services were run.

### Akali, Deadly Weapon

Both printings of Akali, Deadly Weapon now implement Empower, the continuous
+1 Might bonus, and optional movement-triggered damage. Trigger sources retain
the movement's fixed origin and destination; a target filter allows units at
either endpoint while excluding bases. Damage evaluates the source incarnation's
current Empowered status during resolution. Conditional effects no longer borrow
source state from a different incarnation after departure and replay.

Sources: the imported official Card Gallery definition and
[Core Rules 359, 421, 442 and 828](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
Eleven public-action tests cover both endpoints, friendly/enemy/self targets,
base and remote rejection, declining, changing Empowered in response, source
departure, Might and serialized target prompts.
Coverage is 1,009 executable definitions (1,007 official printing IDs and two
internal tokens), with 399 official printings explicitly unsupported.

Validation: all 3,682 engine tests across 196 files pass with two workers,
including 11 Akali tests; all 16 catalog tests pass. Types, cards and engine
type checks and builds pass. No UI or hosted services were run.

### Empower-dependent spell cost modifiers

Applied Researchers and Helm of Suppression now have executable definitions.
Authored spell-cost modifiers can apply from friendly or opposing board sources
and depend on the source's status. Researchers reduces total spell Energy and
Power by one while Empowered, retaining the one-Energy floor. Helm adds one
Energy to opposing spells and adds one any-domain Power while Empowered.
Increases precede reductions; Power discounts use the existing total-cost
payment path, including additional Power costs and Deflect. Copies contribute
independently and attached sources do not apply these Rules Text modifiers.

Sources: imported official Card Gallery definitions and
[Core Rules 356 and 828](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
Thirteen public-action tests cover Empower costs, active/inactive clauses,
Energy floors, Power, Repeat, Deflect, controller scope, multiple copies, opposing
increases versus reductions, non-spell exclusion and JSON serialization.
Coverage is 1,011 executable definitions (1,009 official printing IDs and two
internal tokens), with 397 official printings explicitly unsupported.

Validation: all 3,695 engine tests across 197 files pass with two workers,
including 13 Empowered spell-cost tests; all 16 catalog tests pass. Types, cards
and engine type checks and builds pass. No UI or hosted services were run.

### Combat-end participation and Mournful Witness

Mournful Witness now empowers when a combat it participated in ends. Combat-end
events use the existing attack/defend incarnation history, so a surviving unit
that moved away still qualifies while dead or replayed incarnations do not.
These events occur after designation removal and before combat-duration effects
expire, and queue ordinary respondable triggers. Uncontested showdowns do not
emit combat-end participation events.

Sources: imported official Card Gallery definition and
[Core Rules 468.7](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
Seven public-action tests cover surviving attackers/defenders, death, withdrawal
to base, nonparticipants, uncontested showdowns, response departure and JSON.
Coverage is 1,012 executable definitions (1,010 official printing IDs and two
internal tokens), with 396 official printings explicitly unsupported.

Validation: all 3,702 engine tests across 198 files pass with two workers,
including seven Mournful Witness tests; all 16 catalog tests pass. Types, cards
and engine type checks and builds pass. No UI or hosted services were run.

### Nine additional Vendetta Empower definitions

Brutal Hunter, Kinkou Lifeblade, Solari Sunhawk, Legion Marauder, Guttural Roar,
Tools of Empire, Baccai Witherclaw, Noxian Emissary and Hextech Disc now have
executable definitions using the existing engine. A shared definition helper
authors resource-only Empower abilities. Marauder exposes its two alternative
payments as separate legal activations. Witherclaw and Emissary use Empowered
Deathknell abilities captured before death; Disc spends its status as a cost.

Sources: the imported official Card Gallery definitions and the previously
verified Empower, keyword, cost and Deathknell rules linked above. Sixteen
public-action tests cover Might/keywords and battlefield movement, alternative
payments, wrong-domain rejection, temporary bonuses and enemy targets, active
and inactive Deathknells, exhausted channeling, token results, Disempower costs,
exhaustion and JSON serialization.
Coverage is 1,021 executable definitions (1,019 official printing IDs and two
internal tokens), with 387 official printings explicitly unsupported.

Validation: all 16 focused batch tests and 16 catalog tests pass; cards and engine
type checks and builds pass. This batch changes definitions only; no shared
engine changes or full-suite rerun were needed. No UI or services were run.

### Targeted Empower triggers and restricted payments

Tail-Cloaked Matriarch, Mel, Defiant Soul, Escaped Grayback and Ambessa, Respected
and Feared now have executable definitions, including their alternate printings.
Matriarch replays an eligible unit from its controller’s trash to base without
its base cost. Mel discards a spell to Empower and banishes an enemy battlefield
unit with at most 3 Might. Grayback kills a friendly unit as its Empower cost
(including itself). Empowered Ambessa gains Assault 2 and kills an enemy unit
here with less Might when she attacks.

Source: imported official Card Gallery definitions. Fourteen public-action tests
cover replay Energy/Power limits and destination, optional decline, restricted
discard/kill payments, self-payment, target ownership/location, current Might
checks, response-driven invalidation and JSON serialization.
Coverage is 1,029 executable definitions (1,027 official printing IDs and two
internal tokens), with 379 official printings explicitly unsupported.

Validation: all 14 focused tests and 16 catalog tests pass; cards and engine
type checks and builds pass. This batch changes definitions only; no shared
engine changes or full-suite rerun were needed. No UI or services were run.

### Dame the Despoiler

Dame the Despoiler now has her resource-paid Empower ability and conditional
attack/defend triggers. The chosen unit can be friendly, enemy or Dame herself,
but must be at her battlefield. Her Might increases to the target’s current
Might without decreasing, then gains an additional +1; both adjustments expire
at turn end while Empower remains. This uses existing engine primitives.

Source: imported official Card Gallery definition. Seven public-action tests
cover both designations, all three target relations, remote-target rejection,
inactive behavior, turn-end expiration and serialized target selection.
Coverage is 1,030 executable definitions (1,028 official printing IDs and two
internal tokens), with 378 official printings explicitly unsupported.

Validation: seven focused tests and all 16 catalog tests pass; cards and engine
type checks and builds pass. No shared engine changes, full-suite rerun, UI or
services were needed for this definition-only addition.

### Rogue Assassin and showdown targeting

Rogue Assassin and its alternate printings now support Empower and the Action
withdrawal ability. A new unit filter distinguishes the active showdown from
combat, allowing the ability in uncontested showdowns too. On its controller’s
turn it moves the chosen friendly unit to base, then readies that same
incarnation if the legend is Empowered. On another player’s turn the ability
can resolve but does not move or ready the unit.

Source: imported official Card Gallery definition. Seven public-action tests
cover contested/uncontested showdowns with and without Empower, enemy and base
target rejection, opponent-turn resolution, exhaustion, preserved incarnation
and JSON serialization. Coverage is 1,033 executable definitions (1,031 official
printing IDs and two internal tokens), with 375 official printings unsupported.

Validation: all 3,746 engine tests across 202 files pass with two workers,
including the seven Rogue Assassin tests. All 16 catalog tests and types,
cards and engine type checks/builds pass. No UI or services were run.

### Aurok General and recipient status restrictions

Aurok General now has its Empower activation and continuous +2 Might bonus to
friendly Empowered units, including itself, while it is Empowered. Unit auras
can restrict recipients by Empowered status, independently of source conditions.
The shared aura predicate applies this restriction without changing other auras.

Sources: imported official Card Gallery definition and
[Core Rules 828](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
Nine public-action tests cover both status requirements, multiple Generals,
remote allies, enemy exclusion, source/recipient Disempower, source departure
and serialized actions. Coverage is 1,034 executable definitions (1,032 official
printing IDs and two internal tokens), with 374 official printings unsupported.

Validation: all 3,754 engine tests across 203 files pass with two workers,
including eight Aurok General tests. All 16 catalog tests and types, cards and
engine type checks/builds pass. No UI or services were run.

### Platewyrm Egg and conditional Add abilities

Platewyrm Egg enters exhausted, pays 1 Energy plus exhaustion to Empower, and
exhausts as a Reaction to Add 1 Energy (2 instead while Empowered). Add ability
recognition now examines nested immediate instructions in both execution and
action suggestions. Conditional Add abilities resolve immediately, retain
priority and can supply resources while another ability is awaiting payment;
the suspended payment and its parent resolution are preserved.

Sources: imported official Card Gallery definition and
[Core Rules 430.2–430.3](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
Six public-action tests cover entry exhaustion, Empower payment/timing, both
resource amounts, repeat-use rejection, JSON, suggested activations and resumed
payment in both status states. Coverage is 1,035 executable definitions (1,033
official printing IDs and two internal tokens), with 373 official printings
explicitly unsupported.

Validation: all 3,760 engine tests across 204 files pass with two workers,
including six Platewyrm Egg tests. All 16 catalog tests and cards/engine type
checks and builds pass. No UI or services were run.

### Ambessa, The Wolf and conditional damage immunity

Ambessa, The Wolf and her alternate printing now support Empower, +3 Might
while Empowered, and immunity to damage outside combat while Empowered.
Damage immunity can be authored as a condition, with negation supported by
the condition evaluator. Damage resolution, combat assignment and suggested
assignments use the same state-aware query; the existing movement immunity
remains supported.

Sources: imported official Card Gallery definition and
[Core Rules 740.2.c](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
Seven public-action tests cover Empowered/unempowered damage, uncontested
showdowns, spell and combat damage while attacking, lethal damage while
defending, combat at another battlefield, Disempower and serialized assignment.
Coverage is 1,037 executable definitions (1,035 official printing IDs and two
internal tokens), with 371 official printings explicitly unsupported.

Validation: the full engine run passed 3,765 of 3,767 tests; two tests in Azir
and battlefield limits timed out during an approximately 15-minute delay shared
by both workers. A focused rerun of those two files passed all 38 tests in
3.47 seconds without changes. The seven Ambessa tests passed in the full run.
All 16 catalog tests and types/cards/engine type checks and builds pass.
No UI or services were run.

### Lacerate and sequential Might checks

Lacerate now disempowers its chosen unit, then kills it only if its current
Might is at most 3. The conditional card-effect instruction supports a current
Might ceiling, so lost Empowered bonuses and remaining buffs are evaluated
after Disempower. Friendly and enemy units at base or battlefields are legal.
The card can also be played from trash for its Flow cost and is then banished.

Source: imported official Card Gallery definition. Eight public-action tests
cover removed bonuses (including Steel Paws with Deflect), the exact 3-Might
boundary, larger survivors, buffs, friendly/enemy targets, response changes,
Flow cost enforcement and JSON serialization. Coverage is 1,038 executable
definitions (1,036 official printing IDs and two internal tokens), with 370
official printings explicitly unsupported.

Validation: all 63 focused tests across Lacerate, Flow, Disempower, targeted
Empower triggers and the Empower batch pass, including eight Lacerate tests.
All 16 catalog tests and types/cards/engine type checks and builds pass. This
bounded regression scope covers the new conditional branch and its neighboring
mechanics; the full engine suite was not rerun. No UI or services were run.

### Master of Shadows and banish events

Master of Shadows and its alternate printings now Empower when their controller
banishes a card they own. Banish events carry the acting player independently
of ownership and control, covering effects, activation costs, death replacements,
deck inspection and Flow departure. Temporary setup staging and generated-card
creation do not emit gameplay banish events. The legend spends Empowered status
and exhausts to discard then draw; an empty hand does not prevent the draw.

Sources: imported official Card Gallery definition and
[Core Rules 428](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
Nine public-action tests cover Flow, activation costs, stolen owned cards,
opponent-owned cards, token exclusion, activation requirements, empty-hand
resolution, discard order and JSON. Coverage is 1,041 executable definitions
(1,039 official printing IDs and two internal tokens), with 367 unsupported.

Validation: all 3,783 engine tests across 207 files pass with two workers,
including eight Master of Shadows tests. All 16 catalog tests and types/cards/
engine type checks and builds pass. No UI or services were run.

### Soul’s Reflection and Matriarch of War

Both legends and their alternate printings now Empower when their controller
empowers something else. Empower events now identify the acting player, rather
than the recipient’s controller. This correctly observes empowering enemy gear
without triggering the enemy’s legend; self-observing Empower triggers continue
to use the event subject. Both legends exclude themselves and do not loop.
Soul’s Reflection spends status and exhaustion to give any battlefield unit
-2 Might this turn. Matriarch additionally spends one Power of any domain to
ready any unit. Their abilities retain normal timing as printed.

Source: imported official Card Gallery definitions. Eleven new public-action
tests cover actor attribution, friendly/enemy recipients, absent status, target
restrictions, atomic rejection, temporary duration, readiness, resource payment
and JSON serialization. Coverage is 1,047 executable definitions (1,045 official
printing IDs and two internal tokens), with 361 official printings unsupported.

Validation: all 46 tests across Empower legends, Empower triggers, Disempower
and Sanction pass; all 16 catalog tests and cards/engine type checks and builds
pass. The focused regression scope covers the changed event attribution and
status-cost consumers; the full suite was not rerun. No UI or services were run.

### Defender of Tomorrow and Empowered activated abilities

Defender of Tomorrow and its alternate printings now support Empower and both
gear-readying abilities. Card behaviors can grant additional activated abilities
while their source is Empowered, using stable IDs alongside the ordinary
abilities. Defender retains its original one-gear ability after Empowering and
gains a separate ability that requires exactly two distinct gear. Both may
target gear controlled by either player and cost 1 Energy plus exhaustion.

Sources: imported official Card Gallery definition and the Empowered rules
linked above. Seven public-action tests cover activation availability after
resolution, both status states, distinct targets, enemy gear, Energy and
exhaustion requirements, atomic rejection, suggestions and JSON. Coverage is
1,050 executable definitions (1,048 official printing IDs and two internal
tokens), with 358 official printings explicitly unsupported.

Validation: all 113 tests across Defender, Heimerdinger, Chem-Baroness,
Svellsongur, gear resources and Reflection copies pass, covering the modified
activated-ability enumeration and its grant/copy consumers. All 16 catalog
tests and types/cards/engine type checks and builds pass. The full suite was
not rerun. No UI or services were run.

### Glowstone and player-directed control changes

Glowstone now Empowers for two Power of any domain, then can spend its status
and exhaust to transfer control to a chosen player and recall to that player’s
base. The control effect supports an explicit receiving player while preserving
the original owner and board incarnation. At the end of its current controller’s
turn, Glowstone kills itself and deals 5 to all units that player controls,
including units at base and other battlefields, whether or not it is Empowered.

Source: imported official Card Gallery definition. Six public-action tests
cover either player as recipient, status payment, self-destruction and damage,
turn ownership, passing the gear back, preserved incarnation and JSON. Coverage
is 1,051 executable definitions (1,049 official printing IDs and two internal
tokens), with 357 official printings explicitly unsupported.

Validation: all 58 tests across Glowstone, Hostile Takeover, Akshan and
Disempower pass, covering the extended control effect and its existing consumers.
All 16 catalog tests and types/cards/engine type checks and builds pass. The
full engine suite was not rerun. No UI or services were run.

### Kharox

Kharox now Empowers for 6 Energy and two Chaos Power. Its Empower trigger
chooses an opponent, Burns three cards, then creates a separate optional
reflexive ability to play a unit from that opponent’s trash without its base
cost. The replay is controlled by Kharox’s controller while ownership stays
with the opponent. Previously trashed units are eligible alongside newly
burned units. This uses existing engine primitives in the two-player engine.

Source: imported official Card Gallery definition. Six public-action tests
cover sequencing, both sources of replay candidates, free play and control,
declining, invalid opponent and card choices, no eligible units and JSON.
Coverage is 1,052 executable definitions (1,050 official printing IDs and two
internal tokens), with 356 official printings explicitly unsupported.

Validation: all six Kharox tests and all 16 catalog tests pass; cards/engine
type checks and builds pass. This definition-only addition required no engine
changes or full-suite rerun. No UI or services were run.

### Wild Claw and optional play continuations

Wild Claw inspects five cards, optionally banishes a unit or gear and offers
its play with a five-Energy discount, then recycles the rest. After a successful
play it creates a separate optional Empower ability linked to that exact board
incarnation. The remainder is recycled before the optional trigger is offered.
Deck inspection selections now support multiple card kinds, and successful-play
continuations may be optional. Printed Power costs remain payable.

Source: imported official Card Gallery definition. Nine public-action tests
cover units and gear, both optional decisions, ineligible cards, the fifth-card
limit, discounts and Power, unsuccessful replay, response departure, ordering
and JSON. Coverage is 1,053 executable definitions (1,051 official printing IDs
and two internal tokens), with 355 official printings unsupported.

Validation: all 85 focused tests across Wild Claw, inspection effects,
inspection replacements, Spiritforged combat and Rell pass, covering both the
selection extension and the existing successful-play continuation consumer.
All 16 catalog tests and types/cards/engine type checks and builds pass. The
full engine suite was not rerun. No UI or services were run.

### Renekton, Brute and numeric Might thresholds

Renekton, Brute and its alternate printings now support the repeatable 1-Energy
Might increase, the trigger when Might crosses from below 10 to at least 10,
and Empowered Deflect/Ganking. The existing action-checkpoint tracker now
records numeric Might while preserving Mighty’s five-point crossing event.
Numeric threshold triggers use the before/after values and current incarnation;
remaining above a threshold does not retrigger. A queued trigger still resolves
if the unit’s Might subsequently drops, and Empower persists after temporary
Might expires.

Sources: imported official Card Gallery definition, Core Rules 709, and the
[Vendetta FAQ’s Renekton ruling](https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/).
Six public-action tests cover the exact boundary, both keywords, staying above
10 while Disempowered, recrossing, response changes, turn expiry and JSON.
Coverage is 1,056 executable definitions (1,054 official printing IDs and two
internal tokens), with 352 official printings explicitly unsupported.

Validation: all 3,828 engine tests across 213 files pass with two workers,
including the six Renekton tests and existing Mighty consumers. All 16 catalog
tests and types/cards/engine type checks and builds pass. No UI or services ran.

### Vendetta: Cloud Drake, Mesmerize, and Acceleration Gate

Authored three executable definitions from the imported official Riot Card Gallery
text. Cloud Drake queues its draw on play; Mesmerize uses two Reaction modes with
opposite allegiance restrictions and a turn-limited Might modifier; Acceleration
Gate readies up to four distinct units, gear, and/or runes belonging to either player.
These definitions reuse existing engine effects without changing runtime behavior.

Seven focused public-action tests cover the queued draw, returning a friendly unit,
modifier expiry, invalid allegiance and card kinds, four mixed choices, zero choices,
duplicate/over-limit rejection, and JSON round-trip action execution.
Coverage is 1,059 executable definitions (1,057 official printing IDs and two
internal tokens), with 349 official printings explicitly unsupported.

### Vendetta: Clairvoyance and Lightning Rush

Clairvoyance privately inspects five cards, recycles any selection, orders the
remainder, and then draws two. Lightning Rush privately inspects three, optionally
draws one, and puts the inspected remainder into the trash. Its Flow play costs
2 Energy and 1 Power and banishes the spell afterward.

The new trashCards effect transfers selected cards still in the Main Deck to the
trash, emitting trashed events without discard triggers or empty-deck Burn behavior.
Both definitions follow the imported official Riot Card Gallery text.
Nine public-action tests cover ordering before drawing, recycling all five,
ordinary and Flow play, declining the draw, empty and short decks, private choices,
illegal selections, and serialized resolution.
Coverage is 1,061 executable definitions (1,059 official printing IDs and two
internal tokens), with 347 official printings explicitly unsupported.

### Vendetta: Decree of Unity and Eye of Twilight

Added a printed-domain filter for card choices, including multidomain cards.
Decree of Unity kills an enemy Chaos unit or gear using this filter. Eye of Twilight
exhausts at Action timing to grant a friendly unit Tank until end of turn. Both
follow the imported official Riot Card Gallery text.

Six focused public-action tests cover enemy Chaos units and gear, multidomain
eligibility, invalid allegiance/domain/kind, suggested choices, serialized actions,
exhaustion, keyword expiry, showdown activation, and Tank-first damage assignment.
Coverage is 1,065 executable definitions (1,063 official printing IDs and two
internal tokens), with 343 official printings explicitly unsupported.

### Vendetta: Dominus and temporary activated abilities

Added grantActivated effects and serializable per-incarnation activated grants.
The normal ability enumeration exposes stable temporary IDs; zone changes and
end-of-turn expiry remove the grants. Dominus doubles the chosen unit's current
Might at resolution and grants its controller a two-any-Power ready ability for
the turn, following the imported official Riot Card Gallery text.

Seven public-action tests cover payment with mixed domains, chain resolution,
serialization, response-adjusted Might, later additive modifiers, enemy ownership,
expiry, departure, and independent stacked grants.
Coverage is 1,066 executable definitions (1,064 official printing IDs and two
internal tokens), with 342 official printings explicitly unsupported.

### Vendetta: Public Execution and dependent Might targets

Public Execution chooses a friendly unit and kills an enemy with strictly less
current Might; Flow costs 5 Energy and 2 any-domain Power. The reusable
lessMightThanTarget restriction participates in target binding, suggested choices,
resolution revalidation, and modal/repeated target-index offsets. A missing or
illegal comparison unit cannot provide the required current Might.

Five focused public-action tests cover normal/Flow payment and destinations,
serialized play, equal-Might and allegiance rejection, legal suggestions, a
response raising enemy Might, and a response removing the comparison unit.
The definition follows the imported official Riot Card Gallery text.
Coverage is 1,067 executable definitions (1,065 official printing IDs and two
internal tokens), with 341 official printings explicitly unsupported.

### Vendetta: Kinkou Temple and Shadow Temple

Kinkou Temple grants +1 Might to units here with Tank regardless of controller,
including temporary and attached keyword grants. The location bonus updates as
units move or their keywords change. Shadow Temple queues Burn 3 on its controller's
hold event using the existing Burn implementation. Definitions follow the imported
official Riot Card Gallery text.

Five public-action tests cover both players' Tanks, non-Tanks, temporary Tank and
expiry, movement to base, and hold versus conquest/opponent-turn timing.
Coverage is 1,069 executable definitions (1,067 official printing IDs and two
internal tokens), with 339 official printings explicitly unsupported.

### Vendetta: Sky Crusier and Fretful Feline

Sky Crusier pays a gear discard, 1 Energy, and exhaustion to deal 4 damage to any
unit at a battlefield. Fretful Feline gains +2 Might for the turn when it becomes
ready, including during its controller's ready step, but not when an effect readies
an already-ready unit. Both reuse existing runtime behavior and follow the imported
official Riot Card Gallery text (including Sky Crusier's printed name).

Six public-action tests cover friendly/enemy battlefield damage, upfront costs,
serialization, invalid payments and locations, missing Energy, ready transitions,
turn expiry, and start-of-turn triggers.
Coverage is 1,071 executable definitions (1,069 official printing IDs and two
internal tokens), with 337 official printings explicitly unsupported.

### Vendetta: Noxian Demolitionist

Added a source-Might variant of the maximum Energy target restriction. It checks
current Might on the exact board incarnation both when choosing and resolving.
Noxian Demolitionist optionally kills any gear at or below this limit on conquest,
following the imported official Riot Card Gallery text.

Seven public-action tests cover either player's gear, exact and exceeded limits,
declining, increased Might, a response reducing Might, source departure, and
serialized choices.
Coverage is 1,072 executable definitions (1,070 official printing IDs and two
internal tokens), with 336 official printings explicitly unsupported.

### Vendetta: Pendulum Blade

Pendulum Blade uses the existing Fury Equip cost, printed +1 Might Bonus, and
attached movement trigger to give its bearer +2 Might until end of turn when it
moves to a battlefield. Its authored behavior follows both the rules text and
separate Effect Text in the official imported Riot Card Gallery record.
Four public-action tests cover attachment, serialized movement, unattached behavior,
movement to base, expiry, and reattachment preserving the old bearer's resolved bonus.
Coverage is 1,073 executable definitions (1,071 official printing IDs and two
internal tokens), with 335 official printings explicitly unsupported.

### Vendetta: Jagged Cutlass

Added continuous protection against enemy effect movement for native/copied unit
text and attached Equipment. The check occurs at resolution using the current
bearer's controller; it does not prohibit choosing the unit. Jagged Cutlass uses
Body Equip, its printed +2 Might Bonus, and this attached protection, following the
official imported Riot Card Gallery rules and separate Effect Text.
Six public-action tests cover hostile spells and triggered abilities, legal
serialized targeting, friendly spell movement, normal movement, unattached gear,
and protection removal after reattachment.
Coverage is 1,074 executable definitions (1,072 official printing IDs and two
internal tokens), with 334 official printings explicitly unsupported.

### Vendetta: Plaza Guardian and Repair Specialist

Plaza Guardian discounts its Energy cost by the number of controlled gear and
retains Deflect. Repair Specialist continuously gains that many instances of
Assault. Attached gear remains controlled gear; enemy gear contributes to neither.
Definitions follow the imported official Riot Card Gallery text.
Five public-action tests cover zero/two/eleven gear, insufficient Energy and the
zero-cost floor, serialized play, Deflect, Assault during attacking versus outside
combat, and attached Equipment contributing to both calculations.
Coverage is 1,076 executable definitions (1,074 official printing IDs and two
internal tokens), with 332 official printings explicitly unsupported.

### Regression checkpoint after Vendetta gear-count cards

The complete engine run exercised 3,894 tests across 224 files with two workers:
3,892 passed and two hit the existing 5-second timeout (Kadregrin's current-Mighty
count in linked-effects and Hextech Gauntlets' current-Might calculation in
unleashed-activation-costs). There were no assertion failures. Rerunning both
complete files with one worker passed all 42 tests in 2.30 seconds. This is evidence
of passing behavior across the suite plus focused reruns, not a single entirely
green full-suite run. No timeout configuration was changed.

This checkpoint covers the accumulated temporary activated grants, dependent Might
targets, domain filters, selected-deck trashing, equipment movement protection,
field keyword Might bonuses, and controlled-gear costs/Assault calculations. It
verifies the local engine only; hosted flows and UI remain outside this task.

### Vendetta: Decree of Rage and uncounterable spells

Counter instructions now honor a spell's cannotBeCountered behavior for both spell
and chain-item targets. Counter-related zone changes also fail, while subsequent
instructions still execute. Decree of Rage uses this behavior, Action timing, and
an enemy-Calm target restriction for its 4 damage, matching the official catalog.
Five public-action tests cover domain/allegiance, damage, Wind Wall, chain-item
countering, serialized targeting, and Abandon's failed return followed by Predict.
The Abandon behavior also follows the official Vendetta FAQ's uncounterable-spell
clarification: https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
Coverage is 1,077 executable definitions (1,075 official printing IDs and two
internal tokens), with 331 official printings explicitly unsupported.

### Vendetta: Decree of Insight

Added a card-specific Deflect waiver in play-cost calculation. It leaves target
keywords, printed costs, and other spells' and abilities' costs unchanged.
Decree of Insight uses Reaction timing, chooses an enemy Body unit, and applies
-5 Might until end of turn, following the imported official Riot Card Gallery text.
Four public-action tests cover zero-Power payment through Deflect, serialized and
suggested actions, Energy requirements, the unchanged surcharge for a later spell,
domain/allegiance restrictions, and modifier expiry.
Coverage is 1,078 executable definitions (1,076 official printing IDs and two
internal tokens), with 330 official printings explicitly unsupported.

### Vendetta: Ruthless Strike

Added a dynamic amount that selects between paid/unpaid values from the finalized
chain item's optional-cost record. Ruthless Strike pays an optional discard during
finalization and deals a single instance of 5 damage if paid, otherwise 3, to any
battlefield unit. This follows the imported official Riot Card Gallery text.
Five public-action tests cover both payment branches and single damage events,
serialized play, friendly targets, invalid locations/discards, atomic payment
rejection, and a countered spell retaining its paid discard.
Coverage is 1,079 executable definitions (1,077 official printing IDs and two
internal tokens), with 329 official printings explicitly unsupported.

### Vendetta: Rampage

Rampage uses the existing optional resource cost and alternate instructions:
optionally pay Body Power, give the friendly chosen unit +2 Might for the turn,
then have the friendly and enemy units fight. Both targets may be at bases or
battlefields. No runtime changes were needed; the definition follows the imported
official Riot Card Gallery text.
Five public-action tests cover unpaid fighting, the bonus preceding damage,
serialized play, bonus expiry, domain-specific payment, allegiance restrictions,
and an enemy leaving before resolution while the friendly bonus still applies.
Coverage is 1,080 executable definitions (1,078 official printing IDs and two
internal tokens), with 328 official printings explicitly unsupported.

### Vendetta: Shadow Assassin

Added a same-name-in-trash condition comparing full card names in the current
controller's trash. Shadow Assassin evaluates it on entry and enters ready when
it succeeds, following the imported official Riot Card Gallery text.
Four public-action scenarios cover absent/unrelated cards, copies in the opponent's
trash, one or multiple own-trash copies, irrelevant hand copies, serialized play,
no queued ready trigger, unchanged trash, and immediate movement legality.
Coverage is 1,081 executable definitions (1,079 official printing IDs and two
internal tokens), with 327 official printings explicitly unsupported.

### Vendetta: Consuming Curse

Damage instructions can now specify a dynamic Bonus Damage amount, added through
the existing spell damage bonus path. Consuming Curse deals 2 plus one Bonus Damage
per same-name card in its controller's trash at resolution, following the imported
official Riot Card Gallery text. The resolving card remains on the chain and does
not count itself; opponent trash is excluded.
Six public-action tests cover zero/one/three copies, serialized play, stacking with
Annie's bonus, sequential copies increasing damage, and base-target rejection.
Coverage is 1,082 executable definitions (1,080 official printing IDs and two
internal tokens), with 326 official printings explicitly unsupported.

### Vendetta: Morgana

Added marked-damage amounts evaluated from the legal target at resolution.
Morgana has Ambush and a play trigger dealing that amount to any chosen unit,
following the imported official Riot Card Gallery text. Finalization preserves
recipient offsets for marked-damage amounts and dynamic Bonus Damage amounts.
Six public-action tests cover undamaged/damaged/lethal targets, friendly units,
serialized choices, a response adding damage before resolution, and Ambush entry.
Coverage is 1,084 executable definitions (1,082 official printing IDs and two
internal tokens), with 324 official printings explicitly unsupported.

### Vendetta: Shen hold scoring

Shen has Shield and scores an additional point when holding with exactly one other
friendly unit at his battlefield. The definition reuses the conditional hold and
point effects and covers both official printings, following imported Riot text.
Five public-action tests cover zero/one/two companions, serialized trigger passing,
remote allies and gear exclusion, and Shield's defending-only Might bonus.
Coverage is 1,086 executable definitions (1,084 official printing IDs and two
internal tokens), with 322 official printings explicitly unsupported.

### Multitype foundation: Patched Porobot

Inspection of Riot's official Patched Porobot image and accessibility text confirms
Unit Gear, despite the structured gallery record listing only Unit. The importer
now supplements structured types from an explicit multi-type accessibility label;
conflicting single-type labels do not add a type. Gameplay references preserve
multiple printed types in kinds while retaining the primary kind for existing
consumers. Regenerating the official gameplay reference changes only Patched
Porobot's metadata. The older bundled display catalog has not been regenerated.

Parser tests cover the dual-type case and conflicting single-type labels.
The initial metadata import kept Patched Porobot unsupported until the engine
work below was completed.
Official image: https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7667d7e0c902782c38221e9326d1bb98181ec17f-744x1039.png

### Patched Porobot and Unit Gear execution

Patched Porobot now has an authored play trigger: draw one if its controller has
at least three other gear. Shared type-membership checks support gear targeting,
controlled counts, card-cost payments and suggestions, deck selection, trigger
subjects, remembered cards, and timed play permissions. Gear-based discounts and
restricted resource spending recognize the secondary Gear type. Finalization
records both types while counting the play only once. Unit remains the primary
type, preserving unit entry, movement, combat, and the prohibition on attaching
units as Equipment; future dynamically animated Equipment still needs its own
implementation.

Nine public-action tests cover the two/three-other-gear boundary, opponent gear
exclusion, exhausted entry, serialized gear targeting, readying and battlefield
movement, gear-only destruction, discard payment suggestions, gear-count bonuses
and discounts, deck inspection, gear-play listeners, and combat damage. The official
[Vendetta FAQ](https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/)
confirms that Patched Porobot satisfies both type checks, including play history.
Coverage is 1,087 executable definitions (1,085 official printing IDs and two
internal tokens), with 321 official printings explicitly unsupported.

Validation: catalog tests (16) and card/engine type checks passed, as did card and
engine builds. The full two-worker engine run covered 3,942 tests: 3,940 passed
and two timed out (one each in death-conditions and zenith-blade). Both complete
files passed on a single-worker rerun together with the final nine Porobot tests:
45 tests passed in 2.55 seconds. No timeout settings were changed. This was not
a single all-green full-suite run; no hosted flow or UI was exercised.

### Swain, Visionary

Both official Swain, Visionary printings now execute Vision and the conquer
trigger. The trigger checks current-turn finalized non-token unit, non-token gear,
and spell types. The type list supports the official Vendetta FAQ example in
which Patched Porobot and Stupefy satisfy all three requirements. Gold token plays
and previous-turn plays cannot satisfy the non-token and current-turn conditions.
Eight public-action tests cover separate cards, dual-type cards, each missing
type, Gold exclusion, turn reset, serialized scoring resolution, and Vision.
Coverage is 1,089 executable definitions (1,087 official printing IDs and two
internal tokens), with 319 official printings explicitly unsupported.

### Crumbling Sands

Crumbling Sands now counters its chosen spell only if an opponent finalized a
different spell this turn. Player history stores spell identity and incarnation
at finalization and resets each turn; countering, resolution, and zone changes
do not erase that history. The condition is checked when the counter resolves,
not as a restriction on choosing the spell. It excludes the chosen incarnation
and checks the opponent's history, even when the chosen spell is friendly.
This implements the first-spell-after-second-spell ruling in the official
[Vendetta FAQ](https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/).

Nine public-action tests cover a lone spell, either of two pending spells,
resolved and countered history, friendly targets, controller history exclusion,
turn reset, responses that make the condition true, and serialized actions.
Coverage is 1,090 executable definitions (1,088 official printing IDs and two
internal tokens), with 318 official printings explicitly unsupported.

### Forsaken Baccai and Oasis Raider

The shared fewerRunesThanOpponent condition counts controlled board runes,
including exhausted runes. Both cards check it at their controller's Beginning
Phase, before Channel: Baccai gains +1 Might, while Raider gains +2 Might and
Ganking for the turn. The condition is evaluated when the trigger is generated;
channeling enough runes afterward does not remove the resolved bonus.
Five public-action tests cover fewer/equal/more runes, opponent-turn exclusion,
serialized trigger resolution, pre-Channel timing, actual battlefield-to-battlefield
movement, and both bonuses expiring. The movement fixture uses battlefields
without Ganking grants so it cannot mistake a battlefield's ability for the card's
expired temporary keyword. Definitions follow imported official Riot gallery text.
Coverage is 1,092 executable definitions (1,090 official printing IDs and two
internal tokens), with 316 official printings explicitly unsupported.

### Ol' Poro

Ol' Poro's authored firstThreeOwnTurns restriction uses the acting player's
personal turn counter and only applies during that player's turn. The shared
unit-play legality check covers ordinary plays, suggestions, and effect-driven
pending plays. Here to Help cannot bypass it during an early own turn, but can
play the card during an opponent's showdown. This distinction follows the
imported official text's “on your first, second, or third turns” wording.
Six public-action tests cover each restricted turn, the fourth-turn boundary,
serialized play, effect cancellation/restoration, and an opponent-turn play.
Coverage is 1,093 executable definitions (1,091 official printing IDs and two
internal tokens), with 315 official printings explicitly unsupported.

### Riven, Shattered

Both printings now execute Weaponmaster and the attack trigger, dealing two damage
per Equipment attached to Riven. The new attachedToSource filter matches the exact
source incarnation, and the existing dynamic count evaluates Equipment at resolution.
The trigger chooses an enemy unit here; loose gear cannot contribute. Six
public-action tests cover zero/one/two Equipment, invalid allegiance/location,
serialized target choices, response detachment, and Weaponmaster's discounted
Equip payment. Definitions follow the imported official Riot gallery text.
Coverage is 1,095 executable definitions (1,093 official printing IDs and two
internal tokens), with 313 official printings explicitly unsupported.

### Threshold of the Gray

The battlefield now observes combat starting once per combat, independently of
how many units receive attacker/defender designations. It uses the existing
resource-ability resolution path to add one ordinary Energy to each player.
The Add instruction now supports an explicit recipient player. This also covers
a defender joining an initially uncontested showdown; an uncontested showdown
alone does not trigger it. The battlefield ability is controlled by its controller,
or the turn player while uncontrolled, following the existing battlefield convention.
Six public-action tests cover one/multiple units, uncontested and remote showdowns,
serialized state, both players spending the granted Energy, and a later defender.
Definitions follow imported official Riot gallery text. Coverage is 1,096 executable
definitions (1,094 official printing IDs and two internal tokens), with 312 official
printings explicitly unsupported.

### Protective Sands

Protective Sands now checks its conquering controller's rune count and offers an
optional one-Energy payment to draw one when that count is at most four. It reuses
controlled-count conditions and optional trigger costs without new engine primitives.
Seven public-action tests cover the four/five boundary, exhausted runes, opponent
rune exclusion, insufficient Energy, decline with no resources, serialized payment,
other battlefields, hold exclusion, and a conquering player who does not own the
battlefield. The definition follows imported official Riot gallery text.
Coverage is 1,097 executable definitions (1,095 official printing IDs and two
internal tokens), with 311 official printings explicitly unsupported.

### Decree of Strength

The hand-selection primitive now supports printed-domain filtering. Decree of
Strength chooses an opponent, reveals their full hand, lets its controller choose
one Mind card (including multidomain cards), then has that opponent recycle it.
It is mandatory when a qualifying card exists and resolves without a choice when
none exists. Five public-action tests verify full-hand reveal, both domain cases,
invalid/self/opponent choices, serialized selection, recycling to the owner's deck
with the correct acting player, and empty/non-Mind hands. This follows the imported
official Riot gallery text; the effect recycles rather than discards.
Coverage is 1,098 executable definitions (1,096 official printing IDs and two
internal tokens), with 310 official printings explicitly unsupported.

### Profiteer and correction to Protective Sands payment timing

Profiteer now optionally disempowers a controlled object as the cost of its play
trigger, then empowers the chosen legend, unit, or gear on resolution. Targets may
be enemy objects, and the payment object may also be the target. Six public-action
tests cover all three target types, same-object reuse, decline, illegal payment
and rune targets, serialized finalization, and the status change before resolution.

Core 383.3.a–b specifies that an opening “you may” is decided at trigger finalization
and its immediately following cost is paid then. Reviewing this rule also corrected
Protective Sands: its one-Energy payment is now a trigger cost, rather than a
resolving payCost instruction. Its seven tests now assert that Energy is paid
before the draw ability resolves. Source: the October 9, 2026 official Core Rules
PDF linked above, page 68. Coverage is 1,099 executable definitions (1,097 official
printing IDs and two internal tokens), with 309 official printings unsupported.

### Bottled Constellation

Bottled Constellation now offers its trigger at the start of its controller's Main
Phase. Accepting it kills exactly three other friendly units and/or gear during
finalization, then the ability grants one point on resolution. It reuses the shared
optional-trigger and card-cost paths. Five public-action tests cover all-unit,
all-gear, and mixed/token payments, serialized actions, opponent-turn exclusion,
decline, and atomic rejection of insufficient, duplicate, self, enemy, hand, and
rune payments. The authored definition follows imported official Riot text and
Core 383.3.b's opening triggered-cost timing.
Coverage is 1,100 executable definitions (1,098 official printing IDs and two
internal tokens), with 308 official printings explicitly unsupported.

### Sandstone Chimera

Sandstone Chimera now sets the turn's Channel Phase allotment to one while at a
battlefield. The phase task consults active passive text, including copied text,
and multiple sources do not reduce the allotment further. Effects that channel
runes remain unaffected. Five public-action tests cover both players, multiple
copies, the base exclusion, a two-rune spell, serialized turn advancement, and
removal before the next Channel Phase. The definition follows imported official
Riot gallery text.
Coverage is 1,101 executable definitions (1,099 official printing IDs and two
internal tokens), with 307 official printings explicitly unsupported.

### Sacred Protector

Sacred Protector now contributes combat damage only at a battlefield with exactly
one other controlled unit there. A combatDamageCondition on authored/copied text
is checked by combatDamageContribution; it does not alter actual Might or incoming
damage. Five public-action tests cover zero/one/two companions, remote-unit and
gear exclusion, actual combat casualties, serialized assignment, and response
removal that either disables or enables the six-Might contribution. The definition
follows imported official Riot gallery text. Coverage is 1,102 executable definitions
(1,100 official printing IDs and two internal tokens), with 306 official printings
explicitly unsupported.

### Dune Surfer

Combat assignment ranks now take the assigning player explicitly. An active Dune
Surfer at the same battlefield lets that player ignore Tank; the keyword itself
remains present for other effects, and Backline still applies. The validator and
suggested assignments use the same rank query. Five public-action tests cover
non-Tank-first assignment, serialized execution, remote/base exclusion, Backline,
and the opponent retaining Tank-first restrictions. The definition follows imported
official Riot gallery text. Coverage is 1,103 executable definitions (1,101 official
printing IDs and two internal tokens), with 305 official printings unsupported.

### Pakaa Protector: reveal after moving

Pakaa Protector (VEN 033) reveals the top card after moving. A revealed unit is
drawn, including Patched Porobot with both Unit and Gear types. A non-unit goes
to the trash without being discarded, and Pakaa gains +2 Might this turn.
Repeated moves stack the temporary bonus. With no revealed card, neither branch
executes and revealing does not cause Burnout.

Six focused public-action tests cover both card-type branches, dual-type units,
movement back to base, stacked bonuses, expiration, empty decks, and JSON
continuation. The shared inspection regression file also passes (22 tests total).
Behavior follows the imported official Riot gallery text. Coverage is 1,104
executable definitions (1,102 official printing IDs and two internal tokens),
with 304 official printings unsupported.

### Heisho: Deflect payment for spells and abilities

Heisho, Shell of the World (VEN 158) removes Deflect's payment contribution for
all chosen objects when any chosen unit is at its battlefield. The shared cost
calculation applies to spells and abilities for either player, without changing
the chosen cards’ keywords. The local unit can be friendly and need not have
Deflect itself. Remote targets still charge Deflect when no unit at Heisho is
chosen. This follows the [official Vendetta FAQ](https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/).

Eight public-action tests cover spell and activated-ability payment, either
player, remote targets, mixed-location choices, and JSON continuation. The
Decree of Insight and Vendetta discard-ability regressions remain covered.
Rules basis: the imported official Riot gallery text. Coverage is 1,105
executable definitions (1,103 official printing IDs and two internal tokens),
with 303 official printings unsupported.

### Twilight Shroud: temporary enemy-targeting protection

Twilight Shroud (VEN 031) grants a friendly unit +1 Might and protection from
being chosen by enemy spells and abilities until turn end. The reusable grant
is stored on the current card incarnation, checked by the normal targeting
queries, and cleared both at expiration and when that incarnation leaves play.
Friendly choices remain legal. Its two-Energy Flow play stacks the Might bonus
and banishes the spell after resolution.

Five public-action tests cover enemy-choice rejection, friendly targeting,
expiration, return-to-hand and replay, Flow payment and banishment, invalid
enemy targets, and JSON continuation. Flow and Mesmerize regressions also pass
(25 tests across three files). Rules basis: imported official Riot gallery text.
Coverage is 1,106 executable definitions (1,104 official printing IDs and two
internal tokens), with 302 official printings unsupported.

### Akali, Silent: protection outside her combat

Akali, Silent (VEN 038 and alternate printing) prevents enemy spells and
abilities from choosing her unless she is at the active combat's battlefield.
An uncontested showdown or a combat elsewhere does not remove the restriction.
The protection uses the shared targeting query and respects copied rules text.
Her move trigger grants +2 Might this turn only when moving to a battlefield;
moving back to base does not grant another bonus.

Five public-action tests cover friendly versus enemy choices, uncontested
showdowns, her own combat, remote combat, moving back to base, expiration, and
JSON continuation. Together with Twilight Shroud, ten focused tests pass.
Rules basis: imported official Riot gallery text. Coverage is 1,108 executable
definitions (1,106 official printing IDs and two internal tokens), with 300
official printings unsupported.

### Esteemed Hierophant: conditional enemy damage prevention

Esteemed Hierophant (VEN 025) prevents damage from enemy spells and abilities
while its controller has seven or more runes. The reusable conditional prevention
participates in the existing damage-replacement selection. The threshold is
checked when damage is dealt, counts exhausted runes, and does not prevent
friendly-source damage or combat damage. Damage payment and targeting remain
legal even when the damage will be prevented.

Seven public-action tests cover six/seven/eight runes, enemy spells, activated
abilities, friendly damage, combat assignment, recycling the seventh rune in
response, prevention events, and JSON continuation. Existing prevention and
Smite/Lotus regressions pass alongside these cases (70 tests across three files).
Rules basis: imported official Riot gallery text. Coverage is 1,109 executable
definitions (1,107 official printing IDs and two internal tokens), with 299
official printings unsupported.

### Jayce, Hammer in Hand: modal ready triggers

Jayce, Hammer in Hand (VEN 088 and alternate printing) chooses Assault 2,
Deflect 2, or Ganking each time he becomes ready. The choice is made while
finalizing the triggered ability. Bonuses last until turn end, and a later ready
event may choose the same mode again. Readying an already-ready Jayce or another
unit does not trigger his ability.

Eight public-action tests cover all modes, expiration, repeated ready events,
Ready Phase timing, invalid mode selections, and JSON continuation. Existing
Svellsongur modal-trigger and Vendetta ready/discard regressions also pass.
Rules basis: imported official Riot gallery text. Coverage is 1,111 executable
definitions (1,109 official printing IDs and two internal tokens), with 297
official printings unsupported.

### Shadowblade Lurker: same-name trash discount

Shadowblade Lurker (VEN 096) costs two less Energy per card with its name in
its controller's trash. A reusable discount amount is evaluated before payment,
using card names rather than printing IDs. Enemy trash, other names, cards in
hand, and cards on the board do not contribute. Normal payment flooring prevents
excess discount from creating Energy.

Six public-action tests cover zero through four matching cards, insufficient
payment rejection without mutation, correct resource consumption, excluded
zones and opponents, action suggestions, and JSON continuation. The focused
Shadow Assassin and Empower discount regressions also pass (22 tests total).
Rules basis: imported official Riot gallery text. Coverage is 1,112 executable
definitions (1,110 official printing IDs and two internal tokens), with 296
official printings unsupported.

### Kennen, Keeper of Balance: paid stun and local enemy condition

Kennen, Keeper of Balance (VEN 135 and alternate printing) has Hidden and offers
an optional two-Energy stun on play or attack. Payment and target selection occur
when finalizing the trigger, before its response window. Any unit may be chosen,
including Kennen himself or a unit elsewhere. His +2 Might applies only while an
enemy unit at his own location is stunned, and disappears immediately when that
unit leaves play.

Six public-action tests cover hand and face-down play, attack, paid/declined
triggers, insufficient payment, friendly and remote targets, combat casualties,
Might updates, and JSON continuation. Protective Sands payment regressions also
pass (13 focused tests in total). Rules basis: imported official Riot gallery
text and the existing opening optional-cost timing rule. Coverage is 1,114
executable definitions (1,112 official printing IDs and two internal tokens),
with 294 official printings unsupported.

### Nasus, Guardian of Knowledge: local enemy death limit

Nasus, Guardian of Knowledge (VEN 063 and two alternate printings) channels one
rune exhausted on the first enemy unit death at his location each turn. Friendly
and remote deaths do not consume the trigger. It resets on the opponent's turn
and does not require Nasus's controller to cause the death.

Nasus must remain on the board after the death event: he does not trigger if he
and the enemy die simultaneously. This follows Core Rules 383.2.c.2, rather than
the exception for a source's own departure trigger in 383.2.c.3. Rules source:
[official Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

Four public-action tests cover exhausted channeling, repeated deaths, remote and
friendly deaths, opponent-turn reset, simultaneous combat casualties, and JSON
continuation. The 24 existing death-condition regressions also pass. Coverage is
1,117 executable definitions (1,115 official printing IDs and two internal
tokens), with 291 official printings unsupported.

### Resonating Strike: linked battlefield and unit choices

Resonating Strike (VEN 034) chooses a controlled battlefield and a friendly unit
at another location, moves the unit there, and grants +2 Might this turn. Linked
location checks now support battlefield targets. Battlefield targeting respects
controller restrictions and the original Hidden location. Hidden's existing
exception for a linked unit at another location remains available.

Movement and the Might grant are executed together using the same validated
recipient, so arriving at the destination does not invalidate the subsequent
bonus. Four public-action tests cover hand and Hidden play, invalid control and
location choices, the Hidden battlefield limit, expiration, and JSON
continuation. Existing forced-movement and linked-location regressions also
pass (42 tests total). Behavior follows imported official Riot gallery text.
Coverage is 1,118 executable definitions (1,116 official printing IDs and two
internal tokens), with 290 official printings unsupported.

### Mask Mother: optional paid discard trigger

Mask Mother (VEN 094) offers a one-Energy payment when discarded to give a
friendly unit +2 Might this turn. Payment and target selection occur during
trigger finalization, and the bonus resolves afterward. Its own discard is the
trigger: playing it, killing it, or discarding a different card does not qualify.

Five public-action tests cover payment timing, insufficient Energy, declining,
enemy-target rejection, expiration, non-discard events, and JSON continuation.
The Ruthless Strike discard-cost regression file also passes (10 focused tests
total). Behavior follows imported official Riot gallery text and the existing
opening optional-cost timing rule. Coverage is 1,119 executable definitions
(1,117 official printing IDs and two internal tokens), with 289 official
printings unsupported.

### Shadow Order Disciple: automatic Burn payment

Shadow Order Disciple (VEN 095) may Burn 1 when moving to gain +1 Might this turn.
The reusable Burn card cost automatically takes the current top card, supplies
no card-selection choices, and participates in non-resource payment ordering.
The card enters trash during trigger finalization, before the Might effect
resolves. Empty-deck payment is rejected without mutation or Burnout; declining
also leaves the deck unchanged. A move back to base can trigger another payment
and stack the temporary bonus.

Rules basis: imported official card text and Core Rules 203.3, 383.3.b, and
441.3–441.4. Burnout for an insufficient Burn effect is distinct from being
unable to pay a Burn cost. See the [official Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
Five card tests cover timing, decline, empty-deck rejection, forbidden card
selection, stacking, expiration, suggestions, and JSON continuation. Shared
cost, payment ordering, optional card cost, Mask Mother, and Profiteer regressions
also pass (62 tests in total).
Coverage is 1,120 executable definitions (1,118 official printing IDs and two
internal tokens), with 288 official printings unsupported.

### Siphoning Strike: damage threshold and delayed channel

Siphoning Strike (VEN 146) deals 4 to a chosen battlefield unit, or 7 when its
controller has at least seven runes at resolution. It installs a delayed trigger
on that unit's current incarnation: if the unit dies that turn, the spell's
controller channels one rune exhausted. The delayed trigger is installed before
lethal-damage cleanup, so a unit killed by the spell itself also qualifies.
Friendly targets are legal; base targets are not.

Eight public-action tests cover both damage amounts, exhausted runes, changing
the rune count in response, immediate and later deaths, friendly targets,
expiration, invalid locations, and JSON continuation. Nasus death-trigger
regressions also pass (12 focused tests total). Behavior follows imported
official Riot gallery text. Coverage is 1,121 executable definitions (1,119
official printing IDs and two internal tokens), with 287 official printings
unsupported.

### Rebuttal: counter or take control during resolution

Rebuttal (VEN 152) chooses a spell with printed Energy cost at most four. During
resolution its controller may pay one additional Power of any domain to take
control of that spell and optionally remake its choices. Declining counters the
chosen spell instead. The taken spell's effects use its new controller, while
its eventual departure still uses its owner's zone.

Five public-action tests cover both branches, keeping and remaking choices,
insufficient optional payment, the four/five-Energy boundary, controller-dependent
draws, ownership on departure, and JSON continuation. Mystic Reversal and
counter-chain regressions also pass (37 focused tests total). Behavior follows
imported official Riot gallery text. Coverage is 1,122 executable definitions
(1,120 official printing IDs and two internal tokens), with 286 official
printings unsupported.

Ravenbloom Prefect now observes opposing gear plays, including dual-type unit/gear
cards. Its optional self-banish cost is paid on trigger finalization, before the
played gear is banished on resolution. Public-action tests cover paying, declining,
invalid substituted costs, friendly gear, ordinary enemy units, and serialized state.

Shadows of the Past returns up to two chosen units from either trash to their
owners’ hands. Wind and Ghosts checks current Might on resolution to banish a
unit at a battlefield with three Might or less, or return a larger unit to hand.
Focused public-action tests cover zero through two returns, ownership, invalid
choices, serialization, both removal outcomes, a Might-changing response, and
friendly units during a showdown.

Dragon Form (VEN 116) sets base Might to five through a temporary trait-layer
replacement, before arithmetic modifiers. Buffs and penalties continue applying;
copy effects do not inherit this later-layer alteration. Turn expiration and
leaving play clear it. Its Flow cost allows another play from trash for three
Energy, then banishes it. Focused tests cover increases and decreases to base
Might, both cleanup paths, repeated Flow, opposing units, copy behavior, JSON
continuation, and Mighty keywords after applying negative modifiers.
Rules basis: Core 479.1–479.4 and the Dragon Form entry in the
[Vendetta FAQ](https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/).

Disciple of Shen (VEN 117) uses reusable conditional keyword grants for Shield 3
while at a battlefield with exactly one other friendly unit. The grant updates
when companions leave, counts only units at that battlefield, and preserves the
normal Shield restriction to defending. Seven focused public-action tests cover
zero through two companions, base exclusion, both directions of the count change,
serialized actions, and zero-cost Hidden play during defense.

Reluctant Leader (VEN 121) observes other friendly unit plays and gains +2 Might
until turn end for each. Public-action tests cover repeated ordinary and dual-type
unit plays, token plays, self exclusion, another Leader entering play, friendly
gear and opposing-unit exclusions, expiration, and serialized actions.

Soulspinner (VEN 123) now uses the existing Ambush engine. Four focused tests
verify reaction play to a friendly occupied battlefield while a spell remains
on the chain, illegal reaction destinations without state mutation, ordinary
base play, suggested actions, serialized state, and printed payment. The shared
Ambush timing, cost, combat, and restriction regressions also pass.

Horns of the Dragon (VEN 118) now has executable Tank behavior. Public-action
tests enforce six damage assigned to it before a companion, reject reversed
ordering without mutation, check serialized assignment, and verify its six-Energy
play cost and exhausted entry. Dune Surfer’s Tank exceptions remain covered.

Masa, Crashing Thunder (VEN 120) offers an additional Order Power payment on
play. Only paying it creates the triggered stun, restricted to an enemy unit
at a battlefield. Public-action tests verify domain-specific payment, declining,
illegal friendly/base choices without mutation, serialized target selection,
and stun expiration. The related Nami additional-cost regressions pass.

Keeper of Law (VEN 119) uses conditional Energy and printed-domain Power discounts.
Its condition checks for a controlled battlefield containing exactly two units;
the discount applies once regardless of how many battlefields qualify. Seven
public-action tests cover zero through three units, opposing control, two eligible
battlefields, count changes after return, payment, and serialized play.

Hungry Wolf (VEN 125) requires an enemy-unit choice earlier this turn to activate
its once-per-turn Order Power ability: ready itself and gain +1 Might this turn.
A separate public enemy-unit choice counter includes gear abilities and excludes
friendly units and enemy gear, preserving the older targeting statistic’s meaning.
Focused tests cover legality, readiness, Might, repeat activation rejection,
turn cleanup, serialized actions, and gear-origin choices; targeting regressions pass.

Ocean Drake (VEN 115) may enter an open battlefield and optionally return any
non-Dragon unit to its owner’s hand. The shared target filter now supports excluding
a tag using current tags. Six tests cover base/open-field entry, enemy-occupied
field rejection, declining, either owner’s return, Dragon/self/gear exclusions,
and serialized target selection.

Ki Barrier (VEN 126) adds bounded next-damage prevention: seven damage across
successive events this turn. Each allowance retains its own remaining amount and
participates in affected-player replacement ordering. Existing incarnation and
turn cleanup remove it. Combat assignment includes remaining finite prevention
when assigning lethal damage, allowing excess to reach later units. Focused tests
cover multiple hits, partial consumption, stacked allowances, turn expiry,
serialized replacement choices, and lethal combat over-assignment.

Decree of Discord (VEN 107) returns any number of enemy Order units totaling no
more than five Might, including units at different locations. It uses the shared
target-group validator and maximal-subset resolution prompt when a response raises
the total Might. Tests cover the five-Might boundary, zero choices, allegiance and
domain exclusions, serialized play, and response-time subset selection.

Minah Swiftfoot (VEN 111) chooses one mode on moving to a battlefield: each player
discards one or each draws one. New effect-player selectors preserve turn-player-first
execution under Core 303.2.a, including an opponent-controlled Minah moved during
the caster’s turn. Tests cover both modes, separate discard decisions, invalid mode
counts, serialized finalization, and moving to base without triggering.

Shuriken Flip (VEN 140) optionally deals two damage to an enemy at a battlefield,
then moves a required friendly unit. Its Flow cost is three Energy and one
universal Power, followed by banishment. Tests cover omitting damage, selected
damage before movement, target allegiance/location restrictions, required movement,
Flow payment and banishment, and serialized play.

Tornado Warrior (VEN 099) optionally empowers a permanent at its battlefield only
when played from face down, then creates a delayed end-of-turn disempower for that
incarnation. Tests cover normal-play exclusion, declining, self and enemy choices,
other-battlefield exclusion, serialized choices, and end-of-opponent-turn cleanup.

Corrupted Dragon (VEN 091) enters ready when its controller is more than three
points below the current victory threshold. Its optional attack trigger moves
any chosen enemies here with at most five Might to their controller’s base.
Seven tests cover scores zero/four/five/seven, the opponent’s irrelevant score,
multiple eligible targets, five-Might inclusion, invalid allegiance/location/Might,
declining, and serialized target choices. Forced-movement regressions also pass.

Heart of the Tempest (VEN 155 and matching printings) empowers when its controller
plays a non-token main-deck card from outside hand. Play-origin zones are preserved
through finalization and entry so Flow and champion-zone plays are distinguishable
from hand plays. Its Action ability pays disempower plus exhaust to grant any unit
Assault 2 this turn. Tests cover Flow/hand/opponent distinctions, champion play,
atomic cost payment, serialization, and keyword expiry; Flow and Hidden regressions pass.

Up from the Deep (VEN 100) plays two exhausted Tentacle tokens at base and supports
Flow for three Energy. The internal Tentacle definition follows Core Rule 187.10:
a domainless one-Might Bilgewater unit. Tests cover normal and Flow play, unique
token identities, unit-play triggers, exclusion from card-play triggers, insufficient
payment, serialization, and removal when a token leaves the board for hand.

Illaoi, Prophet of the Great Kraken (VEN 109 and matching printing) plays a Tentacle
at base on play, conquer, or hold. A continuous Might bonus counts friendly token
units anywhere on the board through the rules-text layer. Tests cover exhausted
token entry, scoring by Illaoi versus another unit, both scoring methods, location
independence, exclusion of enemy tokens/Gold/non-token units, immediate loss of
the bonus when a token leaves, and serialized action execution.

Gust Monk (VEN 101) offers a one-Energy additional play cost. When paid, its play
trigger banishes one card from either trash as a cost to grant any unit Assault 2
this turn (Core Rule 383.3.b). Card-cost selection supports explicit trash ownership
and trash banishment without changing the default board-banish cost. Tests cover
optional Energy payment, unit/spell/gear payments from both trashes, friendly/enemy
recipients, payment before resolution, invalid and empty payments, expiry, and
serialized choices. Existing self-banish and additional-cost triggers remain covered.

Forgotten Relic (VEN 108) burns one on play and at its controller’s Beginning Phase.
Burn can save the actual transferred card, including a card reached after Burnout;
its unit-only reflexive trigger inherits a snapshot and grants the burned Might to
a friendly unit this turn. Tests cover unit and dual-type cards, non-unit exclusion,
owner-only Beginning timing, target allegiance, expiry, Burnout, and complete
serialized child-trigger resolution. Repeat-scope and Burn-cost regressions pass.

Affectionate Poro (VEN 024) draws after a combat it participated in ends if it has
not been dealt damage this turn. Actual positive damage records turn history
independently of damage marks; healing/cleanup preserve it, while turn expiry and
a new zone incarnation reset it. Tests cover companion damage allocation, survival
after damage and cleanup, fully prevented damage, uncontested-showdown exclusion,
return to base during combat, serialization, and turn reset.

Spiderling (VEN 097) supports Hidden, a continuous Might bonus for each other
friendly unit here with its current name, and unlimited deck copies. Deck validation
still enforces other names’ copy limits and domain identity. Tests cover a constructed
39-Spiderling main deck, normal limits, counts one/two/three/five, movement changing
local counts, exclusion of other names/locations, serialized movement, and zero-Energy
Hidden play joining the local bonus.

Shadow Clone is a rules-defined internal token (Core Rule 187.11), with zero Might
and an optional attack cost that banishes a unit from its controller’s trash to
gain Assault 4 this turn. Zed, From the Shadows (VEN 023 and matching printings)
creates one after paying an optional discard, and Death Mark (VEN 144) burns three
then creates one, with one-Energy/two-universal-Power Flow. Tests cover payment
boundaries and timing, declining, exhausted creation, zero-Might survival, attacking
versus non-attacking Might, expiry, Burn order/results, Flow, and serialized actions.

Zed, Without a Sound (VEN 112 and matching printing) creates a Shadow Clone at
base on conquer and has a one-Energy/one-Chaos-Power Action ability exchanging
locations with a friendly Shadow Clone. Target filters can match a current full
name. Tests cover conquer versus hold, exhausted token entry, friendly/name
restrictions, exact payment, preserved ready states, same-location no-op, and
serialized activation; movement and Shadow Clone regressions pass.

Otterpus (VEN 053) replaces either player’s conquer/hold point with a draw during
their first two own turns. The replacement checks active rules text, does not
stack across multiple copies, and leaves ordinary point gains separate. Tests
cover turns one/two/three, both players, multiple copies, hold, preserved scoring
records/control, a separate hold-trigger point, Burnout points, and serialization.

Shadow Dash (VEN 148) moves an enemy to a battlefield occupied by friendly units,
then gives those units +1 Might this turn only if exactly two remain there. The
engine can branch on a live recipient count, with target-index handling for Repeat.
Tests cover counts one/two/three, enemy-only movement, occupied destinations, a
responding Flash changing the count, serialized play, Flow’s five Energy and two
universal Power, banishment, and bonus expiry.

Decree of Focus (VEN 040) gives a friendly unit +4 Might this turn only while it
is in combat with an enemy Fury unit or is chosen by an enemy Fury spell on the
chain. Target filters support a matching combat participant and a choosing spell,
including exact incarnation checks. Tests cover both alternatives, other domains,
other targets, friendly spells, units outside combat, serialization, and expiry.

Cataclysmic Duel (VEN 090) has each player select one controlled unit in turn
order, then kills all other units in one instruction. Recipient groups can exclude
saved selections with incarnation checks and Repeat key scoping. Tests cover
choices by both players, required counts and ownership, no deaths before both
choices, units across locations, untouched gear/runes, either or both empty boards,
and serialized selection. Death-condition and Repeat regressions pass.

Mystic Vortex (VEN 160) adds one universal Power to Reaction cards during its
showdowns. Play timing includes Hidden, native or granted Quick-Draw, and eligible
Ambush, matching Core Rules 819.1.b and 822.1.b. The increase enters total-cost
calculation after base-cost overrides. Tests cover remote targets, Hidden zero-base
cost, Ambush, Quick-Draw, Action exemption, outside/other-showdown exclusion, atomic
insufficient payment, and serialization; existing timing regressions pass.

Sandswept Tomb (VEN 164) discounts one universal Power from each spell choosing
one or more friendly units there. It checks current target incarnations and applies
once per battlefield, independent of battlefield control. Tests cover zero-Power
payment after discount, two targets without double discount, remote/enemy target
exclusion, opposing-player use in a contested showdown, and serialized play.

Full engine regression checkpoint (2026-10-29, through Sandswept Tomb):
`pnpm --filter @tcg/riftbound-engine exec vp test run --maxWorkers=1` passed all
4,273 tests across 292 files in 278 seconds. This covers the combined targeting,
cost, token, damage-history, scoring, and reflexive-trigger changes at this checkpoint.
It is local engine evidence, not hosted-platform or UI validation. The catalog still
explicitly rejects 246 unsupported official printings; the overall engine goal is
not complete.

Jayce, Brilliant Inventor (VEN 068 and matching printing) optionally readies any
other exhausted permanent on entry or the first friendly non-token gear play each
turn. The trigger uses the global gear-play occurrence, not a per-Jayce use counter.
Tests cover units, gear and runes, enemy choices, self/ready exclusions, declining,
turn reset, gear played before Jayce entered, dual-type gear, token exclusion, and
serialized target choices.

### Astral Heron

Implemented Astral Heron using the [official Vendetta FAQ erratum](https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/): after its first-card trigger resolves, the next card played this turn costs two Energy and two universal Power less. The engine tracks this separately from next-spell discounts, consumes it at successful non-token card finalization, and clears unused grants at turn end. Multiple Herons stack, while token plays neither qualify for the first-card trigger nor consume discounts. Focused public-action tests cover unit and spell payments, failed-payment preservation, token-producing spells, base exclusion, stacking, expiry, and JSON state round trips.

### Piltovan Forge

Implemented the controlled battlefield's first-friendly-gear-activation Energy discount. Successful gear activations are recorded independently for each player, including zero-cost token gear abilities and activations before gaining control of the Forge. Failed attempts do not consume the occurrence, and both players' histories reset each turn. Cost determination applies the discount before payment and preserves other activation discounts. Weaponmaster's Equip payment neither receives nor consumes this play-dependent discount (Core 821.1.c.2.a). Public-action coverage checks control, later control acquisition, Gold, turn reset, Equip versus Weaponmaster, and serialized state.

### Curator of the Sands

Implemented all three printings of Curator of the Sands. Unit and gear plays check printed/copied Energy, while activated abilities carry their base Energy through resolution independently of discounts (Core 206 and 206.1). The optional trigger exhausts the legend as a finalization cost and readies up to two friendly runes on resolution. Tests cover discounted Empower, seven-Energy unit and gear plays, declining, zero through two rune choices, invalid targets, spell exclusion, cheap abilities on expensive gear, and serialized continuation.

### Butcher of the Sands

Implemented all three printings of Butcher of the Sands. Its Reaction Add ability pays two universal Power and exhausts the legend, immediately granting two Energy restricted to unit plays and activated abilities of units. The new unit Energy pool supports automatic spending and explicit allocation, remains distinct from ordinary/spell/showdown Energy, is publicly projected, serializes normally, and expires with other resources. Eligibility uses unit type membership so Unit Gear can use both applicable resource restrictions. Triggered abilities and costs paid during resolution do not qualify. Focused tests cover unit and activation payments, rejection for spells/gear/gear abilities, preserving the pool, expiry, readiness and Power costs, and JSON continuation.

### Full engine regression checkpoint — 2026-10-29

After Astral Heron, Piltovan Forge, Curator of the Sands, and Butcher of the Sands, the complete engine suite passed: **4,302 tests across 297 files**, in 276.23 seconds (run started at 10:25:46). Command from the Riftbound workspace: `pnpm --filter @tcg/riftbound-engine exec vp test run --maxWorkers=1`. This checkpoint covers the current 1,174 executable definitions, including 1,170 official printings; 236 official printings remain explicitly unsupported. It verifies local engine behavior and does not establish hosted service or UI integration.

### Kayle, Justified

Implemented both Kayle printings with stacking Empower statuses, following the [Vendetta FAQ](https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/). Kayle gains two Might per status and Deflect 3/Ganking at three; further paid Empower activations remain legal but add no status beyond three. Disempower removes one status, immediately updating Might and keywords, and leaving the board clears all statuses. Existing cards retain binary Empower behavior. Public-action tests cover every stack threshold, the cap, Disempower followed by a Might-dependent kill, re-empowering, zone reset, and serialized state.

### Risen Altar

Implemented the controlled battlefield's local Empower discount. Activations can allocate the reduction to Energy (default) or universal Power using `discountPower`; legal-action generation enumerates both allocations. Eligibility requires an Empower activated ability of a unit at the controlled Altar, and the reduction applies to each qualifying activation. Focused tests cover repeated Kayle activations, Power payment and action discovery, base/other-battlefield exclusion, invalid allocations, and serialized execution.

### Fallen Feline

Implemented Fallen Feline's spell naming and location-dependent prohibition, following the Vendetta FAQ. Its play trigger names a published spell on resolution, offering unique names from the complete imported catalog. The named spell is forbidden to opponents while Feline is at a battlefield; controller spells remain legal, and previously finalized spells are unaffected. Names persist during board movement and clear on zone changes. Focused tests cover naming legality, response timing, owner/opponent distinction, movement from base, and serialized restriction enforcement.

### Mel, Newly Awakened

Implemented both Mel printings: draw on play, Empower, and empowered protection for controlled spells/abilities against counter effects. Protection is checked at counter resolution using the current chain controller. Empowered Mel also adds one to negative Might effects on chosen units; unchosen area recipients are excluded, minimum-Might limits remain enforced, and Switcheroo's negative half uses the same replacement. Tests cover active/inactive protection through spell and chain targets, Stupefy's minimum, Moonfall's chosen/unchosen recipients, Switcheroo, and the entry draw, following the official Vendetta FAQ.

### Gangplank, Naval

Implemented both Gangplank printings, including Empower and the chosen-harm replacement. While empowered, actual stun, negative Might, and return-to-hand instructions from a choosing spell or ability become +3 Might for the turn. Already-stunned and minimum-limited zero reductions generate no replacement; separate unchosen triggers remain unaffected. Switcheroo snapshots both halves before replacing the negative half. Tests cover all three instruction types, expiry, zero-action cases, the official Blast Cone exception, Switcheroo, and serialized execution.

### Temporal Breach

Implemented Hidden and banish-then-replay under the unit owner's control. Forced-play effects can now preserve the target's original location before banishment. The new incarnation loses old buffs/damage and resolves its entry triggers, while tokens disappear and cannot be replayed. A stolen unit in another player's base remains banished after its owner cancels the impossible forced play, matching the Vendetta FAQ. Focused tests cover base/battlefield locations, owner change, wrong-location rejection, failed replay, token removal, entry triggers, Hidden, and JSON continuation.

### Dragon Roost

Implemented the optional two-universal-Power payment for either player's Dragon plays. The payment requires entry at the selected Roost and works without control or ownership of the battlefield. Forced plays add this to their mandatory location instructions, so Temporal Breach can choose its original location or the paid Roost, matching the Vendetta FAQ. Existing negative play restrictions still win. Legal-action generation includes payment/location choices for ordinary and forced plays. Tests cover payment, base play without payment, opponent access, non-Dragons, Perched Grimwyrm's restriction, both Temporal Breach destinations, and serialization.

### Endless Riches

Implemented the entry hand/trash banishment followed by Burn 7, skipping the controller's phase draw, printed-cost trash-play permission, and non-deck trash-entry replacement. Deck transfers still enter trash normally. The replacement participates in death replacement choices and uninterrupted simultaneous replacement sequences, including its own departure; replaced kills and discards do not emit their original action events. Effect draws remain normal, and permission ends when the gear leaves. Focused tests cover entry ordering, unit/spell plays from trash, resolved spell banishment, phase draws, discard replacement, unit deaths, simultaneous gear deaths, and serialization.

### Shady Spectacles — Vendetta coverage complete

Implemented Shady Spectacles, completing executable coverage for all 237 imported Vendetta printings. Following the official FAQ, attachment occurs first, then its controller chooses another friendly unit and the host receives that unit's copy-layer traits. Buffs/statuses are not copied. Copy effects now retain ordered layers so detaching or destroying one Equipment removes only its layer and exposes any earlier remaining copy. The decision uses the resumable action journal, including Weaponmaster attachment and serialized continuation. Tests cover valid/invalid choices, non-copyable buffs, reattachment ordering, overlapping Equipment copies, and attachment with no eligible copy source.

### Full engine regression checkpoint — Vendetta complete

On 2026-10-29, after Shady Spectacles, the complete engine suite passed: **4,353 tests across 306 files**, in 300.89 seconds (run started at 10:57:02). Command from the Riftbound workspace: `pnpm --filter @tcg/riftbound-engine exec vp test run --maxWorkers=1`. This checkpoint covers 1,186 executable definitions, including 1,182 official printings and four internal tokens. All imported Origins, Proving Grounds, Spiritforged, and Vendetta printings have executable definitions. The remaining 224 unsupported official printings comprise 16 Unleashed and 208 Radiance printings. This verifies local engine regressions, including the recent copy-layer, Empower, replacement, and forced-play changes; it does not establish hosted service or UI integration.

### Radiance damage cards

Implemented Bilgewater Tracker, Scorched Earth, and Lost to the Sands from the imported official Card Gallery text. Tracker chooses zero to two units, including friendly units and units at base. Scorched Earth restricts its split-damage recipients to one battlefield and uses the existing allocation prompt. Lost to the Sands validates the chosen mode independently: four damage to a battlefield unit or kill a gear. Public-action tests cover target limits, invalid targets, damage allocation, both modes, and serialized continuation.

### Radiance entry effects

Implemented Lingering Animus, War Scout, and Antagonistic Apparatus from the imported official gallery text. Confirmed deaths now track friendly unit-or-gear deaths once per permanent, resetting each turn and excluding replaced kills. Animus checks this history on entry. War Scout uses Accelerate and a chosen temporary Might bonus; Apparatus enters ready and plays a ready Mech at its location. Public-action tests cover friendly/enemy unit and gear deaths, replacement exclusion, turn reset, serialization, optional Accelerate, bonus expiry, and ready token entry.

### Brawl

Implemented Brawl from the imported official gallery text. Keyword-grant effects now accept the existing dynamic Amount expressions and snapshot their value before granting keywords; finalization remaps their target references consistently with other dynamic amounts. Brawl grants Assault equal to the chosen unit’s Might at resolution, including buffs and earlier reactions, without continuously recalculating the grant. Public-action tests verify stacking, attack-only Might, resolution timing, later Might changes, end-of-turn expiry, enemy targets, invalid gear targets, and serialized chain continuation.

### Radiance printed-metadata correction audit

Direct inspection of official gallery card images found mismatches in the imported Radiance JSON. Authored corrections now support card kind, domains, costs, and tags while retaining the raw generated evidence. Bilgewater Tracker, Brawl, Scorched Earth, and Antagonistic Apparatus use printed Fury identity/costs; missing printed unit tags are restored for Tracker, Lingering Animus, War Scout, and Apparatus. Runeblade Anvil is corrected to Fury gear, and Coalesced Energy to a Fury Shurima unit; both remain unsupported until their effects are authored. Lost to the Sands matched its printed traits. Each correction links its inspected official image. Future Radiance additions must verify printed traits against their images before relying on gallery metadata. Catalog tests preserve the raw disagreements and assert the corrected playable traits; affected public-action tests use the corrected costs.

### Coalesced Energy

Implemented the verified printed Fury unit. At its controller’s Ending Phase, it recycles all friendly board runes, including exhausted ones, then channels four exhausted. Existing rune ordering and serialized resolution preserve the instruction order; a short rune deck channels only available runes without an extra draw. Public-action tests cover mixed readiness, opponent exclusion, existing rune-deck order, no board runes, a shortfall, serialized ordering, and the absence of a trigger on the opponent’s turn.

### Incorrigible Construct and Show Off entry

Implemented Construct’s optional Show Off selection and ready entry, following the [Radiance rules update](https://playriftbound.com/en-us/news/announcements/core-rules-radiance-patch-notes-effective-october-16-2026/). The play action can reveal another qualifying card from the controller’s hand or pick a friendly face-up board object, including a token; this is not targeting or a payment. Legal-action generation enumerates both declining and valid selections, including forced-play finalization. Printed Piltover/Mech tags are restored with an official-image correction. Public-action tests cover declining, another Construct from hand, board Mechs and tokens, invalid zones/ownership/types, serialization, and action discovery. Other Show Off cards that reference stored characteristics remain unsupported pending that extension.

### Shimmering Swimmer

Implemented its optional friendly unit-or-gear kill cost and conditional two-damage play trigger. The cost uses existing payment semantics: a replaced kill still pays the cost, while declining produces no damage trigger. Targets are chosen for the trigger after entry, allowing Swimmer itself and units at base. Its missing Bilgewater tag is corrected against the official image. Public-action tests cover both sacrifice kinds, declining, invalid costs and targets, self-damage, replaced payment, and serialized finalization.

### Deploy and Banner of Conquest

Implemented Deploy as a keyword: these cards can be played to any battlefield, cannot be played to base, and remain on the battlefield instead of undergoing ordinary gear recall. An opponent holding their current battlefield queues a normal kill trigger. Location validation and legal-action generation include ordinary and forced plays. Banner of Conquest grants Assault to friendly units at its location; its erroneous imported Device tag is removed using the printed official image. Public-action tests cover enemy-occupied/open entry, base rejection, action discovery, local allegiance-sensitive Aura behavior, friendly holds, enemy holds elsewhere, destruction timing, and serialized continuation.

### Rally for War

Corrected its imported gear type to the spell type printed on the official image and implemented three exhausted Recruit tokens at the chosen occupied enemy battlefield. Token effects can now bind their location to a battlefield target, including finalization target-offset remapping and resolution-time target validation. Public-action tests cover token count, Might, readiness, resulting showdown, invalid friendly/empty/base choices, loss of the last enemy before resolution, and serialized continuation.

### Detonation Amplifier

Implemented Deploy, its optional entry sacrifice for a draw, and the local friendly Deathknell repetition bonus. Bonuses are snapshotted before simultaneous deaths depart, alongside existing global Deathknell bonuses; multiple local sources stack. Corrected the imported domain/cost to Fury and removed the non-printed Device tag using its official image. Tests cover local versus distant and enemy Deathknells, stacking, simultaneous departure of Amplifier and a Deathknell gear, entry payment/decline, self-sacrifice rejection, and serialization.

### Full engine regression checkpoint — initial Radiance mechanics

On 2026-10-29, through Detonation Amplifier, the complete engine suite passed: **4,408 tests across 315 files**, in 327.92 seconds (run started at 11:29:14). Command from the Riftbound workspace: `pnpm --filter @tcg/riftbound-engine exec vp test run --maxWorkers=1`. This covers 1,199 executable definitions, including 1,195 official printings and four internal tokens; 211 official printings remain unsupported. The run verifies the accumulated Deploy, Show Off entry, dynamic keyword grants, targeted token placement, death history, and local Deathknell changes together. No hosted-service or UI integration is claimed.

Next implementation research: Core Rule 187.12 defines Bomb as a domainless gear token with Deploy and a Deathknell that deals two damage to an enemy unit here and kills all other friendly Bombs here. Rule 403.4 removes a triggered ability when legal finalization choices are unavailable, so no legal enemy unit means this Deathknell does not resolve either instruction. The engine's existing mandatory-target handling matches this rule. The official Amateur Demolitionist image (https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/3dca5e04ff8dff983993f87d5a82a7fd56d7bc9c-744x1039.png) confirms Fury identity, Bandle City/Yordle tags, cost 2, and Might 1; its imported Chaos identity and missing tags need authored corrections when implementing it. Bomb and Amateur Demolitionist are not yet implemented.

### Bomb and Amateur Demolitionist

Implemented the internal Bomb gear token from Core Rule 187.12 with Deploy and its targeted Deathknell, plus Amateur Demolitionist’s battlefield token placement. Bomb chains kill other friendly Bombs only at the source’s saved death location. A Deathknell with no legal enemy unit target cannot finalize (403.4), leaving the other Bombs intact. The Demolitionist’s printed Fury identity and Bandle City/Yordle tags are restored with an official-image correction. Public-action tests cover both placement locations, base rejection, readiness, serialization, chained damage, local/friendly exclusions, invalid targets, and no-target handling. The catalog now includes five internal rules tokens.

### Ziggs, Short-Fused

Implemented both printings with entry Bomb placement and one Bonus Damage for abilities of friendly gear. Damage bonus queries now accept the ability source, using the saved source identity for departed gear and the current source when available. The same bonus calculation applies to direct damage and split-damage pools/target limits; explicit unit-sourced damage remains excluded. Tests cover departed Bomb sources, stacking, enemy Ziggs exclusion, spell exclusion, losing the aura before resolution, both printing entry effects, and serialized continuation. Printed Ziggs/Zaun/Yordle tags are corrected against both official images.

### Whirling Twirligig

Implemented all three activated abilities: exhaust for exhausted Gold, sacrifice a friendly gear and exhaust for a Recruit, or sacrifice a friendly unit and exhaust for a Mech. Unit tokens use ordinary legal placement choices. The gear may exhaust before sacrificing itself for its Recruit ability, using the existing ordered-cost machinery. Corrected its domain and printed Power requirement to Fury from the official image. Tests cover each token, readiness, controlled-battlefield placement, repeated-activation rejection, wrong/enemy sacrifices, self-sacrifice, and serialized activation.

### Ekko, Revolutionary

Implemented all three printings with ready entry, Assault, and the Action ability costing one discarded card, one Energy, and one Fury Power. The existing forced-play machinery banishes Ekko and replays it only to its controller’s base without paying its base cost. Public-action tests cover all printings, resource and discard validation, base-only placement, mandatory continuation, serialized replay, and resetting damage and buffs while returning ready. All three official card images match the imported identity, stats, and tags.

### Radiance Calm spells: Consult the Heavens, Ki Burst, Life from Stone

Implemented Consult the Heavens as a Reaction granting Shield 2 for the turn followed by Predict, with its imported unit type corrected to spell against the official image. Ki Burst requires exhausting a friendly unit to stun any unit; the exhausted payment can also be the target. Life from Stone uses the same mandatory additional cost, then draws one and channels one rune exhausted. Seven public-action tests cover Predict keep/recycle choices, Shield expiry, friendly/enemy stun targets, draw/channel results, invalid payments without mutation, and serialized continuation. All three printed images were checked; the latter two match the imported metadata. Focused engine tests, 17 catalog tests, and cards/engine type checks pass.

### Blossoming Dreamroot and Sanctum Conservator

Implemented Dreamroot with Deploy and a draw trigger restricted to friendly combat wins at its own battlefield. Corrected its imported Chaos identity and Device tag to printed Calm identity and no tags. Conservator uses a new trigger subject minimum printed Energy filter, so a seven-cost card still triggers its ready ability when its base cost is ignored. Its printed Shurima tag is restored. Tests cover local/distant and friendly/enemy combat outcomes, the seven-cost threshold, free forced replay, and serialized continuations. The focused observer, combat-win, and Deploy suites pass (34 tests).

Research for the next card: Iridescent Avian (RAD-027) has printed Ixtal/Bird tags, missing from imported metadata. Its activated exhaust ability buffs a unit, or instead grants +2 Might this turn if it was already buffed when resolving. Official image: https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/73fde9189b222313dcf8c2abe79b38082c76961e-744x1039.png. This card remains unsupported.

### Iridescent Avian

Implemented its exhaust ability with a resolution-time alternative on the buff effect: an already-buffed target receives +2 Might for the turn instead, without a new buff event. This alternative also applies to units that can normally accumulate multiple buffs. Restored printed Ixtal/Bird tags from the verified image. Six public-action tests cover friendly/enemy targets, source exhaustion, self-targeting, temporary expiry, multi-buff units, serialization, and a Reaction spending the target’s buff before resolution. Catalog tests and all affected package type checks pass.

### Stoic Ferryman

Implemented Shield 3 and its optional battlefield-entry movement of another local friendly unit to the controller’s base. The existing fixed move-to-base effect uses ordinary movement resolution, including prohibitions and movement events, without requiring a destination choice when declining. Corrected its printed Bilgewater/Sentinel tags. Five card tests plus 15 movement tests pass, covering exhausted movement without readying, decline, base-entry exclusion, invalid targets, movement prohibition, and JSON continuation. Catalog tests and affected type checks also pass.

### Battle Preparations and Show Off spell instructions

Added Show Off-dependent play instructions selected before target finalization. The compiled spell retains that choice through resolution even when the shown gear leaves play. Ordinary and pending-play action enumeration now chooses Show Off before enumerating the corresponding target groups. Battle Preparations grants temporary +2 Might and, when showing a gear, readies zero to two chosen runes. Its official image matches imported metadata: https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/9422caf2fcd4cfb346cf0dce48245ef13a77180f-744x1039.png.

Six card tests cover declining, all rune counts, hand reveal, sacrificing shown Gold in response, invalid choices, suggested actions, and serialization. Together with existing Show Off and repeat-scope tests, 26 focused tests pass. This supports the binary Show Off condition; cards that reference shown characteristics still require a characteristics snapshot and remain unsupported.

### Hunker Down, Invigorating Bloom, and Storm Raptor

Implemented Hunker Down’s friendly ready, draw, and turn-long movement prohibition for both players using existing movement restrictions. Bloom is corrected from imported unit to printed gear; its entry grants temporary +3 Might, and its activated draw exhausts itself and a friendly unit with current Might at least five. Raptor has Deflect and draws only for local stunned enemy unit deaths; its printed Freljord/Bird tags are restored. All images were verified against the official gallery.

Seven public-action tests pass, covering movement prevention/expiry, Mighty payment eligibility and exhaustion, invalid payments, temporary Might expiry, serialization, and Raptor’s location/controller/stun filters. Stuns and contested positions are reached through legal spell and movement actions. The 17 catalog tests and cards/engine type checks pass.

### Watchful Curator

Implemented a friendly-gear keyword aura and Curator’s Deflect grant, evaluated before the keyword query’s unit-only branch so pure gear and gear tokens receive it. Existing unit/gear kind matching is reused. Multiple Curators stack; only enemy targeting incurs the resulting Power cost, and the aura disappears when its source leaves the board. Restored the printed Piltover tag from the official image. Four focused card tests, 17 catalog tests, and all affected package type checks pass.

### Ephemeral Ward

Corrected the imported unit type to printed gear and implemented its friendly +2 Might aura and self-kill trigger on friendly unit plays. The bonus persists until the trigger resolves; losing it rechecks lethal marked damage. Unit tokens also trigger the Ward, while friendly gear and enemy unit plays do not. Five focused public-action tests cover these cases, aura stacking, distant friendly units, enemy exclusion, and serialized trigger continuation. The 17 catalog tests and cards/engine type checks pass.

### Heartening Soul

Implemented entry readiness for a friendly legend and continuous exhaust-to-grant-3-Might abilities on friendly legends. Each granting rules-text instance has a stable ability identity incorporating its source incarnation; leaving play removes future access while already-finalized activations remain on the chain. Multiple sources grant separate abilities. Restored printed Shadow Isles/Spirit tags. Four public-action tests cover entry readiness, friendly-only grants with either-player unit targets, exhaustion, temporary expiry, grant removal after a Reaction returns the source, multiple sources, and JSON continuation. Catalog tests and all affected type checks pass.

### Hush and Orianna, Exquisite

Implemented Hush with a minimum printed Power-cost target filter and corrected its imported domainless identity/cost to printed Calm. Both Orianna printings have Shield and a combat-damage condition requiring a friendly gear at their current location. All three official images were verified. Seven public-action tests cover successful countering at Power two, rejection at Power one, serialized counter play, both Orianna printings, and friendly/local versus absent/distant/enemy gear during combat. Catalog tests and affected type checks pass.

### Hunting Blind

Corrected the imported unit/Device metadata to printed gear with no tags. Implemented Deploy, optional movement of an enemy unit to the saved entry battlefield, and local friendly Shield 2. Existing movement handling preserves exhaustion and creates the appropriate showdown. Four card tests cover base-entry rejection, moving from base or another battlefield, decline, friendly-target rejection, local/friendly aura scope, aura removal, and serialization; the six Deploy tests also pass. Catalog tests and cards/engine type checks pass.

### K’Sante, Dauntless

Implemented both printings with Shield and a shared attack/defend trigger that adds the chosen local friendly unit’s current Shield amount for the turn. The existing dynamic keyword amount evaluator snapshots the bonus when resolving, including aura-granted Shield; zero Shield remains zero. Both official images match imported metadata. Six public-action tests cover both printings, attack versus defense, aura-inclusive doubling, other local allies, zero Shield, target restrictions, turn expiry, and serialized finalization. Catalog tests and cards/engine type checks pass.

### Resplendent Rostrum and exhaustion events

Added a shared exhaustion transition operation for activation and card costs, rune Energy use, basic movement, effect instructions, and death-replacement exhaustion. It updates all affected objects before emitting events and triggers, skips already-exhausted objects, and does not run for exhausted entry or fixture setup. Implemented Rostrum’s exhaust-to-draw/channel ability and separate exhaustion trigger for temporary +3 Might. Corrected its imported spell type to printed gear from the official image.

Four Rostrum/transition tests plus focused movement, resource, and Calm-support tests pass (45 total), as do 17 catalog tests and all affected package type checks.

Full regression run on 2026-10-29 starting 12:55:53 finished in 842.04 seconds: 4,492 tests passed, two timed out (one each in Akshan, Mischievous and Azir), and the worker for radiance-observers.test.ts failed to start. No assertion failures occurred. An unchanged rerun of those three files at 13:10:53 passed all 47 tests in 4.25 seconds. The combined runs exercise all 4,500 tests across 332 files, but the full invocation itself was not clean. Log: /tmp/riftbound-rostrum-full-suite.log. No UI or hosted flows were tested.

### Riven, Broken Blade

Implemented both printings with exhaustion-triggered modal choices, each selectable once per turn for that source incarnation. The existing buff-spending instruction now optionally restricts its candidate objects, allowing Riven to spend only her own buff before stunning an enemy or readying herself. Without her buff, the dependent instruction does not happen. Restored the printed Noxus tag on both printings. Six public-action tests cover both arts, all modes, own-buff restriction, absent buff, repeated-mode rejection, turn reset, exhaustion from costs/basic movement, and serialization.

### Fanfare and bounded delayed triggers

Implemented Fanfare using a serializable occurrence counter on delayed triggers. Each matching unit play consumes one of three occurrences when its draw trigger is created; independent copies keep separate counters, and unused occurrences expire at turn end. Unit tokens count as plays. Corrected the imported domainless identity to printed Mind using the official card image recorded in corrections.

Four Fanfare tests and 105 existing delayed-effect, turn-spell, death-trigger, and main-phase tests pass. All 17 catalog tests and types, cards, and engine type checks pass. No UI or hosted flows were tested.

### High Note and Industrious Mechsmith

High Note uses the existing dynamic count expression to reduce any chosen unit’s Might for the turn by the friendly exhausted-unit count at resolution. Industrious Mechsmith uses the existing local token-play instruction to play an exhausted 3 Might Mech. Its official image corrects the missing Mind identity and Zaun tag; High Note’s imported metadata matches its image.

Four public-action tests cover friendly/enemy targeting, exclusion of ready units and exhausted gear/runes/enemy units, turn expiry, a Reaction changing the count before resolution, serialization, and Mech entry. All 17 catalog tests and cards/engine type checks pass.

### Disarm and Mysterious Chronomancer

Added Disarm to the keyword model and shared triggered-ability generation: one attack trigger uses the summed keyword value and targets an enemy unit here for a temporary Might reduction. Existing combat designation tracking prevents repeat attack events for the same incarnation in a combat. Grounded in [Core Rules 831](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

Predict now accepts a count. Counts above one reuse private deck inspection, optional recycling, remainder ordering, and inspection replacements. Mysterious Chronomancer implements Predict 2 and Disarm 2, with its missing printed Shurima tag restored from its official image. Five new tests cover attack versus defense/uncontested movement, local enemy targeting, reduction, serialization, private Predict 2, recycling zero/one/two cards, and remainder order. The 39 related inspection, Calm spell, and combat-trigger tests, 17 catalog tests, and all affected package type checks pass. Further Disarm cards will exercise granted-keyword stacking through public actions.

### Clanging Sentry and Disarm stacking

Clanging Sentry grants Disarm to friendly Mechs through the existing tag-based keyword aura. Restored its printed Piltover and Mech tags from the official image. Four public-action cases verify one/two Sentries give one combined trigger, tokens and Sentries receive the aura, non-Mechs and enemy Mechs do not, and leaving removes the aura. Departing before resolution invalidates the attack trigger’s live “here” target; departing after resolution preserves the reduction until turn end (Core Rules 359.3.f and 831).

All nine Sentry/Disarm tests, 17 catalog tests, and cards/engine type checks pass. This supplies the previously pending public-action coverage of granted Disarm stacking.

### Radiance Mind support: Parallel Convergence through Trinket Peddler

Parallel Convergence returns a friendly unit as a mandatory cost and deals five to a battlefield unit. Resource Extractor has Deploy and plays exhausted Gold at the end of its controller’s turn when that player controls its battlefield. A new sourceAtControlledBattlefield condition explicitly checks the source’s board location rather than an event location. Strigian Oracle predicts on exhaustion transitions, and Trinket Peddler has Disarm 1. Official images verify costs/text and correct Extractor’s spurious Device tag and the missing Freljord/Bird and Bandle City/Yordle tags.

Five new card tests cover return-payment eligibility/timing, battlefield targeting, JSON continuation, controlled versus unrelated battlefields, opponent-turn exclusion, exhausted Gold entry, Oracle’s exhausted entry versus movement, and Peddler’s attack reduction. Together with Deploy, exhaustion, and Disarm regressions, all 20 focused engine tests pass. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted flows were tested.

### Improvised Projectile, Piltovan Guidebot, Riptide Mage, and Supernova

Implemented these four Radiance cards and verified all official images. Corrected Projectile to spell, Supernova to Mind spell, and restored Guidebot’s Piltover/Mech and Mage’s Bilgewater tags. Base-Might setting now accepts a calculated Amount. Triggered abilities can capture the triggering object’s printed Energy: Guidebot uses this event value even after a resolving spell leaves the chain. Its base-Might change preserves buffs and expires at turn end.

Eight card tests cover gear-based damage without sacrifice and friendly selection, Guidebot accept/decline, successive base replacement, buffs/expiry, its own play and resolved spell references, Mage Accelerate and temporary enemy reduction, and Supernova damage/draw. The 34 Might arithmetic/transition tests, nine Dragon Form tests, and 28 Reflection tests passed during this change. All 17 catalog tests and all affected package type checks pass. No UI or hosted flows were tested.

### The Empyrean and Show Off Power snapshots

Show Off now captures the shown card’s printed Power cost during play finalization. The snapshot is carried into the entering object and ability source, serialized with the game, and cleared on zone changes; pending abilities retain their independent source snapshot. Predict accepts a calculated amount and skips inspection for zero before continuing subsequent instructions. The Empyrean’s play trigger uses this snapshot to Predict then draw two only if Show Off was performed. Restored its missing printed Ionia tag. This follows the previously verified Core Rules 832.1.d.1 rule that shown characteristics are locked when Show Off occurs.

Six new public-action tests verify declining Show Off, zero/one/two Power, ordering before drawing, serialized continuation, and responses returning either the shown object or The Empyrean. These plus Battle Preparations and Disarm/Predict regressions total 17 passing engine tests. All 17 catalog tests and types/cards/engine type checks pass. Show Off characteristic support includes Power and, following the Primordial Roar implementation below, Might. Other characteristic-dependent cards remain explicitly unsupported until implemented.

### Ekko, Ingenious and Kai’Sa, Rebel

Both Ekko printings now implement their mandatory friendly-unit return cost and Ganking. Both Kai’Sa printings implement Disarm and grant Reaction to friendly spells while the source is at the active showdown. Conditional timing grants live in playAbility alongside conditional Repeat grants, so legality and suggested actions share them. Source departure or presence at a different location removes the permission immediately. Verified all four official images; the alternate Kai’Sa’s imported Might was corrected from four to printed five, extending metadata corrections to numeric Might.

Six public-action cases cover both Ekko costs and Ganking, both Kai’Sa printings including serialized Reaction plays and suggestions, other-location exclusion, and departure. Cards/types/engine type checks and catalog tests pass.

### Gravity Field and movement payments

Gravity Field implements Deploy, a once-per-group opposing movement payment into its battlefield, and Deathknell draw one. The official image corrects its imported Calm identity and Device tag to Mind gear with no tags. Basic movement pays before exhaustion; effect movement pauses with a serializable payment continuation and can be declined. Multiple Fields stack, and multiple destinations are handled independently so refusing a taxed move does not suppress an untaxed move from the same instruction. The movement actor pays, including when moving another player’s unit. Movement costs do not use resource pools restricted to gear abilities.

Seven public-action tests cover group/stacked payments, friendly and unrelated field scope, effect payments with resource generation and JSON continuation, declining, mixed taxed/untaxed destinations, and Deploy death/draw. The six-file movement regression run passed 70 tests before the final additional mixed-destination case, which also passes. Types/cards/engine checks and 17 catalog tests pass. No UI or hosted flows were tested.

### Scrutinizing Scope

Corrected its imported spell type to printed gear. The activated ability pays one Energy and exhausts, targets an opponent, and gives that opponent a unit/gear/spell choice before revealing the top card. Existing inspection, remembered-card type matching, recycle, and exact-card drawing implement the result without a new engine branch.

Six public-action tests verify all correct type guesses, wrong-guess draw, public reveal after the guess, opponent-only choice/targeting, resource/exhaustion requirements, empty deck, and serialized continuation. All 17 catalog tests and cards/engine type checks pass. No UI or hosted flows were tested.

### Seraphine, Inspiring and simultaneous exhaustion

Both printings implement Disarm 2 and the optional once-per-turn draw for exhausting three or more friendly units simultaneously. Exhaustion events carry friendly-unit counts from the completed transition batch; a new trigger threshold and existing per-event deduplication create exactly one offer. Sequential exhaustions, already-exhausted units, and non-unit resource exhaustions do not satisfy the threshold. Verified both printed images; metadata matches.

Seven new card cases cover both printings, basic movement and spell-generated batches, separate moves, already-exhausted exclusions, declining then accepting later, once-per-turn/reset, serialized continuation, and Disarm. Together with exhaustion and limited-trigger regressions, all 24 focused engine tests pass. Types/cards/engine checks and all 17 catalog tests pass. No UI or hosted flows were tested.

### Spirit of the Forge and paid-card Energy snapshots

Non-resource costs can now capture the printed Energy of their selected cards before payment changes their zones. The snapshot follows the played source and its independent play trigger, supports conditions and calculated amounts, and clears on source zone changes. Spirit of the Forge uses an optional gear return and, when paid, a separate ready/temporary Might trigger. Its missing Freljord and Spirit tags are restored from the official image.

Six new public-action cases cover decline, invalid payments, gear worth zero/one/eight Energy, borrowed gear returning to its owner, a response removing Spirit, expiry, and JSON continuation. Cost-order and buff regressions bring focused verification to 34 passing engine tests. All 17 catalog tests and affected package type checks pass. No UI or hosted flows were tested.

### Clocktower Guardian and direct top-card banishing

Implemented Predict 3 on play/hold and Deathknell banishing the top card, with an optional play that ignores only Energy. The new banishTop instruction moves directly from deck to banishment and saves the resulting incarnation; it performs no look/reveal. Direct top-card transfers cause burnout when required by Core Rules 432.1.b. Existing play finalization retains Power and additional costs. Corrected imported Fury/Mech metadata to printed Mind/Shurima.

Six public-action card cases cover play/hold Predict, recycling and remainder order, direct banish without inspection, decline, free Energy play, retained Power, serialization, and empty-deck burnout. Predict/replay regressions bring the focused run to 18 passing engine tests. All 17 catalog tests and affected package type checks pass. No UI or hosted flows were tested.

### Orianna, Mechanical Marvel and optional play discounts

Both printings grant an optional once-per-turn reduction of one Energy and one universal Power to a gear play while Orianna is at a battlefield. A new optionalPlayDiscount behavior and explicit playDiscounts action selection preserve the option for a later play when declined. Identity includes the source incarnation and Rules Text instance; separate copies can stack or be used independently. Payment finalization and suggested/pending-play choices share the same available sources. Both official images match imported metadata.

Five card cases cover both arts, declining before a later use, Energy/Power reductions, turn reset, base and non-gear exclusions, duplicate rejection, source stacking and independent use, serialized finalization, and suggested actions. Together with focused payment regressions, all 53 engine tests pass. All 17 catalog tests and affected package type checks pass. No UI or hosted flows were tested.

### Direct banishing burnout correction

An official-rules audit found that Clocktower Guardian’s initial banishTop implementation incorrectly skipped burnout on an empty deck. Core Rules 432.1.b requires burnout for transfers from deck to any other zone; 432.1.c exempts look/reveal instructions only. BanishTop now shares the existing draw/burn deck-transfer loop, retains banish attribution, recycles the trash, grants the burnout point, and continues the required transfer. The corrected public-action test verifies the point, banished card, and subsequent play choice. Existing engine/battlefield burnout regressions (49 tests) pass, as do the six Guardian tests and engine type checking. Card coverage remains unchanged.

### Hold ’Em and battlefield play history

Added turn-scoped history for playing a unit or gear to a battlefield, including unit tokens. It is independent of movement and the existing non-token unit history. Hold ’Em uses that condition for its two-Energy reduction and grants temporary +3 Might to any unit with Action timing. Verified its official image; imported metadata matches. Four card tests and 16 related cost/Mind-support tests pass, as do 17 catalog tests and all affected type checks.

Zero Point Inflection remains explicitly unsupported pending a stronger official basis for how its “draw 1 or more” condition groups a multi-card draw and counts “other” hand cards. Its official image identifies it as gear, whereas imported metadata says spell. A typed gameplay metadata correction now preserves the official gear type independently of the still-unsupported executable behavior. Core Rules 414.1 and 383.2.c were checked, along with the [2026-10-26 Radiance FAQ](https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/). The FAQ supplies additional confirmed Gravity Field actor/payment rulings and matches the movement implementation.

### Nazuman Ntofo through Raving Witness

Implemented Ntofo’s one-Energy Equip and attached Shield 2, Traveler’s conditional +1 Might from local friendly Deploy gear, Armory’s play/local-conquer buff triggers, and Witness’s move reveal followed by Mighty-unit draw or recycling. Counted-object conditions accept a keyword, and remembered-card conditions accept minimum Might. Corrected all four cards’ imported metadata against official images: Body/Equipment for Ntofo, unit/Bandle City/Yordle for Traveler, Body/no tags for Armory, and Freljord for Witness.

Eight new public-action cases verify equipment/defending Might, friendly/local scope without stacking Traveler’s binary bonus, Armory targets and conquest location, serialization, and Witness’s five-Might boundary versus four-Might units and gear. Related equipment, Deploy, and inspection checks pass; affected package type checks and all 17 catalog tests pass. No UI or hosted flows were tested.

### Skystrike Squadron through Armored Tusker

Implemented Squadron’s optional gear return for two less Energy and Deflect, Zeebles’ immediate conquest universal Power, Wrath’s ready entry/Shield 3, and Tusker’s Shield 3, Tank, and optional move damage using current Shield. All four official images restore missing printed tags. Existing operations cover these effects without new engine branches.

Seven new public-action cases verify decline/payment, serialized play, resource timing and turn expiry versus hold, ready entry and defensive Might, aura-inclusive Shield damage or decline, and Tank assignment legality. Together with optional-cost and Shield regressions, all 32 focused engine tests pass. Cards/engine type checks and all 17 catalog tests pass. No UI or hosted flows were tested.

### Avalanche, Bloodscent Swarm, and Elnuk Herd

Avalanche deals three to every unit in either base. Swarm reduces its Energy by two per distinct battlefield conquered this turn, using conquest history independently of current control. Herd grants another friendly unit temporary +3 Might, then recycles itself if played from Hidden. Added a historical-conquest discount expression and a playedFromHidden condition. Official images restore Swarm’s Shurima tag and correct Herd to Body/Freljord; Avalanche’s metadata matches.

Seven new card tests verify both bases versus battlefield units/gear, lethal token cleanup, zero/one/two conquest costs with Power retained, control without conquest, normal versus Hidden Herd, other-unit targeting, recycling timing, expiry, and JSON continuation. Related Hidden/cost/history regressions and all affected package checks pass; 17 catalog tests pass. No UI or hosted flows were tested.

### Primordial Roar and Show Off Might snapshots

Show Off now captures current Might alongside printed Power at finalization. Primordial Roar uses the snapshot for damage only when Show Off was performed; the chosen play template adds its required unit target in that case. Board Might includes buffs and live bonuses, hand Might uses the printed characteristic, and the source snapshot survives later changes and departures. This implements the explicit example in Core Rules 832.1.d.1. Its official image matches imported metadata.

Seven new public-action cases cover declining, hand/board/token choices, revealing hand only, suggested actions, serialized play, enemy/unused-target rejection, and responses increasing Might or returning the shown unit. Alongside Empyrean and Battle Preparations, all 19 focused engine tests pass. All 17 catalog tests and affected package type checks pass. No UI or hosted flows were tested.

### Stalwart Goatherd, Cataclysm, and Graves, Blasting Through

Goatherd implements Shield 2 and optional gear destruction capped at printed Energy four. Cataclysm prevents enemy spell plays for the turn and moves a friendly unit to an occupied enemy battlefield. Graves uses current Might for attack/defend damage to every enemy unit here while contributing no combat damage. Existing engine operations cover all three; official images restore Goatherd’s Mount Targon tag and verify the other metadata.

Five new public-action cases cover the gear boundary/decline, legal destinations, serialized Cataclysm, spell restriction/expiry, live Might through a response, local enemy scope, defensive triggering, and zero combat damage. Permission/targeting regressions and 17 catalog tests pass, with cards/engine type checks passing. No UI or hosted flows were tested.

### K’Sante, Courageous and Portable Portal

Implemented all three K’Sante printings with Accelerate, Shield 2, and ready-rune channeling on hold. Portal implements Deploy, optional Body-Power payment to ready any local unit, and local friendly Ganking. Corrected Portal’s imported unit/Device metadata to printed gear/no tags. Verified all three K’Sante images against their imported metadata.

Eight card cases verify Accelerate, all three hold printings with the extra channel before normal channeling, local friendly/enemy ready targets, required Power, distant-target rejection, decline, JSON continuation, and Ganking scope/movement. Deploy and Shield regressions pass, as do 17 catalog tests and cards/engine type checks. No UI or hosted flows were tested.

### Staunch Survivor and Titanic Shrine

Staunch Survivor implements Assault 2 and Shield 2. Titanic Shrine exhausts to draw when a friendly unit is played with strictly greater current Might than every other unit on the board. Its new trigger-subject predicate checks both players’ units at the play event, excludes the entering unit, and rejects ties. Official images restore Survivor’s Freljord tag and remove Shrine’s imported Device tag.

Eight new public-action cases cover both combat roles, an otherwise empty board, smaller friendly/enemy units, equal or greater Might, serialized trigger payment, and an already exhausted Shrine. Together with Seraphine’s exhaust-trigger regressions, all 15 focused engine tests pass. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted flows were tested.

### Evelynn, Consuming and Jarvan IV, Martial Paragon

Both Evelynn printings implement Ambush and ready themselves with temporary +1 Might when their controller plays a card from face down. Both Jarvan printings grant Action timing continuously to friendly Deploy gear and channel one exhausted rune on conquest if friendly Deploy gear is here. A typed gear timing grant is evaluated in the same play-ability query used for legality and suggested actions; it disappears when Jarvan leaves. It preserves printed Reaction timing where applicable. Official card images restore Evelynn’s missing Demon tag and verify Jarvan’s metadata.

Twelve new public-action cases cover both printings, Ambush location/Reaction permissions, face-down versus hand plays, readying and Might expiry, serialized actions and suggestions, Deploy-only grants, Action versus Reaction timing, source departure, and local/friendly/Deploy conquest requirements. Alongside Ambush, Hidden champion, and Kai’Sa timing regressions, all 68 focused engine tests pass; all 17 catalog tests and affected types/cards/engine type checks pass. No UI or hosted flows were tested.

### Seraphic Wyvern

Implemented a continuous channel replacement that adds one exhausted rune per active Wyvern Rules Text instance. The shared channel operation handles normal turn channeling and card effects, preserves the original runes’ ready/exhausted instructions, and returns only the original instruction’s result. This follows the [official Radiance FAQ](https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/): Mobilize with one remaining rune and Catalyst of Aeons with two remaining runes do not draw merely because Wyvern’s bonus rune cannot be channeled. The official image restores the missing Mount Targon tag.

Ten new public-action cases verify one/two copies, normal phase readiness, opponent exclusion, Mobilize/Catalyst shortages and exact availability, serialized play, and removal before resolution. Alongside rune comparison and K’Sante channel regressions, all 23 focused engine tests pass. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted flows were tested.

### Disposal Expert through Satchel Charge

Disposal Expert enters ready without other friendly units and has Disarm 2. Explosimian’s hold plays three Bombs together at one chosen battlefield; the token location prompt now carries an optional group amount for that placement, while ordinary token instructions retain independent choices. Momentary Companion gains permanent Temporary only when played on the opponent’s turn, with existing Beginning cleanup killing it. Satchel Charge moves a friendly unit, then chooses a battlefield for one Bomb. Official images correct Expert from Fury to Chaos and restore its Bandle City/Yordle tags, Simian’s Zaun tag, and Companion’s Shadow Isles/Demon tags; Satchel’s metadata matches.

Eleven new public-action cases cover empty/friendly unit/gear/enemy entry conditions, local Disarm, both Bomb locations and serialized group placement, own-turn hand/Hidden versus off-turn Hidden play, Temporary cleanup, friendly movement and independent Bomb placement. All 21 focused engine tests pass with Bomb/Disarm regressions. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted flows were tested.

### Siren of the Shallows through The Waters’ Wage

Siren implements Disarm and Ganking, with its imported spell kind corrected to the printed Bilgewater unit. Siren’s Song uses a new current-incarnation movement-history target filter and Reaction timing. Suave Negotiator chooses an opponent and draws one for each player; its missing Bilgewater/Demon tags are restored. The Waters’ Wage plays one exhausted Gold normally, or three ready Gold when played from Hidden on its controller’s turn. It uses existing serialized play-origin and turn conditions; the other two spell images match imported metadata.

Six new public-action cases verify unit entry, Ganking/Disarm, moved versus stationary enemies, Reaction movement without changing exhaustion, movement-history reset, opponent-only choice and exact draws, and all three Wage origins with immediate Gold resource use. All 38 focused engine tests pass across the new cases and Hidden, Disarm, and Gold regressions. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted flows were tested.

### An Offer You Can’t Refuse through Pitiless Stalker

Offer remembers the chosen gear’s controller before destroying it, then that player plays an exhausted Gold at base. Demon Shade’s two modes move a friendly unit to an open battlefield or conditionally grant temporary Ganking when no battlefield is open; the new condition uses the same uncontrolled/empty definition as movement legality. Gutter Guardian has Hidden, optional Show Off of another friendly Hidden card, and conditional universal Power on play. Pitiless Stalker exhausts to stun an enemy. Official images correct Offer to spell, Shade to Chaos, Guardian’s Zaun tag, and Stalker’s Chaos/Shadow Isles/Cat metadata.

Eleven new public-action cases cover own/enemy/borrowed gear compensation, departure before resolution, mode destinations/conditions and expiry, hand/board/declined Show Off with invalid choices and suggestions, serialized actions, and stun cost/targeting/expiry. Related Show Off, Gold, and stun regressions pass, as do all 17 catalog tests and types/cards/engine type checks. No UI or hosted flows were tested.

### Reckless Innovator, The Good Stuff, and Bedeviling Stranger

Innovator implements Accelerate and an exhaust trigger choosing an exhausted Gold or a Chaos-Power payment to draw on resolution. The Good Stuff implements Deploy, discard then draw three on play, and returning to its owner on friendly hold here. Stranger implements Hidden, choosing its battlefield and optional local enemy return target during finalization, then checking at resolution for at least four units of either player before returning the target (Core 355.12). Added an at-least count comparison; the temporary late board-selection extension was removed after rules review. Official images restore Innovator’s Piltover tag, Good Stuff’s Chaos domain/no tags, and Stranger’s Shadow Isles/Demon tags.

Fourteen public-action cases verify Accelerate versus actual exhaust events, both modes and resolution payment/decline, serialized continuations, Deploy locations, discard-before-draw and empty-hand behavior, friendly/opponent holds, three/four/five-unit thresholds, mixed-controller combat from Hidden, local return restrictions, and optional decline. The corrected cases also verify a response reducing the unit count below four after target finalization. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted flows were tested.

### Bushwhack Trap, Evelynn, In Control, and Lulu, Whimsical

Trap has Deploy and adds one local Hidden slot per active Rules Text instance while its controller controls that battlefield. Capacity stacks with other Traps and Bandle Tree. All three Evelynn printings implement Disarm and a hold-trigger condition requiring a friendly facedown card here; the additional point uses the existing card point-gain operation. Lulu optionally sets another unit’s base Might to four on movement, preserving buffs and expiring at turn end. Official images correct Trap to Chaos gear with no tags and restore Demon on all three Evelynn printings; Lulu’s metadata matches.

Corrected Stranger’s return targeting after reviewing Core 355.12: choices precede responses even when the instruction is conditional. Its updated tests cover serialized target finalization, optional decline, distant-target rejection, mixed-controller Hidden combat, and a response reducing four units to three before resolution. New Trap/Evelynn/Lulu tests cover additive/local/friendly capacity, all three Evelynn printings with absent/local/distant facedown cards, and friendly/enemy/self-excluded Lulu targets, buff preservation, decline, and expiry. All 53 focused engine tests, 17 catalog tests, and types/cards/engine type checks pass. No UI or hosted flows were tested.

### Mechanical Bandit and Ziggs, Explosive

Bandit reveals both top cards during its controller’s Beginning, compares their printed Energy snapshots, draws its own card if lowest (including ties), then recycles the other revealed cards. Missing reveals do not participate in the comparison, and revealing an empty deck does not cause burnout. Added a typed lowest-Energy snapshot condition with finalization key isolation. Both Ziggs printings pay one Energy and exhaust to play a Bomb at a chosen battlefield, and optionally sacrifice friendly gear as their defense trigger’s base cost for temporary +2 Might. Official images correct Bandit to Chaos/no tags and both Ziggs printings to Ziggs/Zaun/Yordle.

Nine new public-action cases verify lower/tied/higher comparisons, exact revealed-card draws and recycling, missing reveals versus normal draw burnout, serialized continuation, both Ziggs activations and costs/locations, and gear-payment ownership or decline. All 20 focused engine tests pass with Bomb and Clocktower Guardian regressions. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted flows were tested.

### Angler Wyrm

Implemented Deflect and an exhaust activation choosing an opponent, who must select a unit they can move to Wyrm’s current battlefield. Board selections can now filter against another recipient’s current location, with finalization preserving recipient references. Move-to-location effects can identify the instructed player as actor, so the chosen opponent pays Gravity Field’s tax. They may decline that tax and leave the unit unmoved. This follows the [official Radiance FAQ](https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/), including the prohibition on selecting a Hunker Down unit when another movable unit exists. The printed Bilgewater/Dragon tags are restored.

Nine new public-action cases cover opponent-only targeting, mandatory selection/ownership, ready and exhausted units, serialized choice/payment, tax payment or decline by the correct actor, some/all units prohibited from moving, no units, source in base, and source departure before resolution. All 16 focused engine tests pass with Gravity Field regressions. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted flows were tested.

### Riven, Deserter, Transpositionist, and Concert Poster

Both Riven printings gain temporary Might per other friendly unit’s actual exhaust event and can exhaust a friendly unit to ready any unit once per turn. Transpositionist snapshots its chosen friendly unit’s current Might before returning it, then optionally plays a strictly lower-Might unit from hand or the Chosen Champion zone, ignoring its base cost while retaining additional costs. Hand selections now support a dynamic Might maximum and inclusion of the normal Chosen Champion play source, with remembered amounts isolated during finalization. Core 420.1.a and 420.3 preserve both ordinary play sources when a limited Play does not specify a zone. Poster has Deploy and offers a one-Energy trigger cost on play or local conquest for an exhausted Recruit at base. Official images restore Riven’s Noxus and Transpositionist’s Bilgewater tags and remove Poster’s imported Device tag.

Eleven new public-action cases cover both Riven printings, individual/token versus self exhausts, temporary bonuses and activation reset, self/other costs and enemy ready targets, serialized actions, pre-return Might snapshots and same-unit replay, strict comparison/non-unit rejection/decline, Chosen Champion free play, retained additional costs, target departure, and Poster’s play/conquest payments. All 35 focused engine tests pass alongside Clocktower Guardian, Riven exhaust, Deploy, and Spirit Forge regressions. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted flows were tested.

### For Demacia!, Herald of the Emperor, Hunting Dog, and Meticulous Restorationist

For Demacia! gives current friendly units at a chosen battlefield temporary Shield 2 with Reaction timing. Herald sets a friendly unit’s base Might to five for the turn, including itself. Dog’s Deathknell plays the existing one-Might Bird token with Deflect to its controller’s base. Restorationist offers replay from trash after a friendly card with printed Energy seven or more is played; its Order Power is an alternate unit play cost paid during finalization, rather than the trigger’s cost. This matches the official Radiance FAQ’s Restorationist ruling and preserves unit-specific payment behavior. Existing operations cover all four. Official images restore Herald’s Shurima and Dog’s Demacia/Dog tags and correct Restorationist from Device gear to Piltover unit; For Demacia!’s metadata matches.

Ten public-action cases cover Reaction timing and friendly/local scope, defensive Might, later arrivals/expiry, friendly/self versus enemy Herald targets and buffs, own/enemy-controlled Dog deaths, Bird characteristics, six/seven-Energy threshold and decline, serialized replay, alternate Power payment with no printed Energy payment, and opponent-play exclusion. Focused engine regressions, all 17 catalog tests, and cards/engine type checks pass. No UI or hosted flows were tested.

### One-Two Punch, Party Crasher, Protector’s Shield, and Burn Away

Punch buffs a friendly unit and stuns an enemy with Action timing. Crasher adds a typed per-friendly-exhausted-unit Energy discount, retaining Power and the zero-Energy floor, and has Tank. Shield has Quick-Draw, Equip for one Energy, +1 Might Bonus, and appended Tank while attached. Burn Away banishes a unit of current Might three or less or a gear, then Burns two, including if its target mistargets. Official images restore Punch’s Order domain, Crasher’s Zaun tag, Shield’s Order/Equipment identity, and Burn Away’s Order spell identity instead of imported Body gear.

Ten public-action cases cover target ownership/completeness, existing buff limits and stun expiry, zero/two/ten exhausted-unit costs excluding gear/enemies, retained Power, serialized actions, Reaction Quick-Draw and attachment targeting, inactive attached Equip text versus paid Equip after detachment, Tank/Might transfer, banish-versus-Deathknell, three/four-Might boundaries, gear targeting, exact Burn cards, and target departure. All 29 focused engine tests pass alongside Quick-Draw/Hidden and prior cost/Burn regressions. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted flows were tested.

### Dune Devourer, Mournful Spirit, Rousing Display, and Steadfast Outrider

Devourer optionally sacrifices a friendly unit for two less Energy and has Deflect. Spirit’s optional Deathknell kills a unit or gear of either player at its former location. Display plays two Recruits, or replaces that instruction with four when Show Off is performed using a card of printed Energy seven or more. Added a minimum printed Energy object filter. Outrider has Tank and gains two Might with at least two other friendly units and/or gear at its battlefield; a mixed-kind controlled-count filter counts each object once. Official images restore Devourer’s The Void, Spirit’s Shadow Isles, and Outrider’s Demacia tags, and verify Display’s behavior independently of malformed imported display text.

Sixteen public-action cases cover additional-cost ownership and retained Power, sacrificed Dog Deathknell, former-location unit/gear targets and decline, serialized choices, seven/six-Energy Show Off boundaries and ownership, hand-only revealing and two/four exhausted Recruits, self exclusion, mixed allied types and tokens, enemy/base exclusion, and immediate bonus loss after departure. All 37 focused engine tests pass with Show Off, mixed-count, and optional-cost regressions. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted flows were tested.

### Trifarian Captain, Battlefield Armorer, and Demacian Illuminators

Captain privately inspects four cards, optionally reveals and draws a unit or gear costing at most three Energy and one Power, and recycles the rest. Deck inspections now support the two printed-cost maxima. Armorer optionally pays one Energy when a friendly battlefield gear dies to return that exact trash incarnation to its owner; event sources can retain the subject’s post-departure identity, and a typed trash recipient verifies both zone and version. Illuminators buffs one friendly unit per simultaneous friendly unit-death event, using existing batch deduplication. Official images restore Captain’s Noxus/Trifarian tags and correct Armorer and Illuminators from spells to Demacia units. Heimerdinger’s token replacement implementation is documented below.

Eleven public-action cases verify Energy/Power/type boundaries, private inspection and selected-only reveal/draw, recycling and decline, serialized prompts, field/friendly restrictions, Armorer payment/decline and borrowed ownership, simultaneous deaths, enemy-death exclusion, and loss of the observer in the same death batch. All 33 focused engine tests pass with Show Off, location/death, and deck regressions. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted flows were tested.

### Heimerdinger, Academy Instructor

Implemented the optional replacement of each friendly unit token with a three-Might Mech while Heimerdinger is at a battlefield. A typed continuous replacement descriptor feeds the existing serialized execution journal. The choice reuses a bounded card-choice prompt with the original token and intended location recorded. Direct entries, chosen-location entries, and queued optional-Accelerate entries all use the replacement definition before finalization while preserving location and ready/exhausted instructions. Queued replacements are decided before creating the pending token, allowing normal Accelerate payment afterward. Existing Mech entries need no redundant choice, and gear tokens are excluded. Multiple matching sources offer one equivalent replacement per token. The official image matches imported metadata.

Ten public-action cases verify independent accept/decline choices, deterministic serialized continuation and suggestions, no duplicate resource/payment or spell execution, base/battlefield and ready entry, inactive/enemy sources, gear exclusions, already-Mech entries, queued Accelerate with payment, Hidden location, source departure, and multiple sources without recursive replacement. All 47 focused engine tests pass alongside token-location, Breacher, and execution-journal regressions. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted flows were tested.

### Royal Heir, Raucous Anthem, and Remember the Fallen

Implemented both Jarvan IV, Royal Heir printings with Assault, Tank, and optional attack-triggered movement of a friendly unit to his current battlefield. If Jarvan leaves before resolution, the live battlefield reference no longer supplies a destination. Raucous Anthem readies all friendly units across locations and grants +3 Might through turn end; an official-image correction restores the missing Order domain and Power-cost domain. Remember the Fallen targets up to three friendly trash units and/or gear, each costing at most three Energy and one Power, then queues their plays in the controller's chosen order with both printed base costs waived. Existing additional costs still apply. Trash choices are targets under Core Rules 355.9.a and 355.10.a; they are finalized before responses.

Eight new public-action tests cover both Jarvan printings, enemy-target rejection, declining movement, source departure in response, Anthem's scope and expiry, resurrection count/type/cost/ownership limits, zero targets, mixed three-card replay ordering, and serialized continuations. The existing revival and Zero Drive regression files add 41 passing tests. All 17 catalog tests and cards/engine type checks pass. Validation is limited to engine and card packages; no UI or hosted services were involved.

### Dockside Lock-Up, Mordekaiser, Dominating, and Seraphine, Not Alone

Implemented Dockside Lock-Up's Deploy, local unit banishment, and mandatory hold sacrifice to replay its exact linked captive with the printed base cost waived. Linked banishments survive the source's sacrifice; a borrowed captive is played under the ability controller, while its original owner remains unchanged. Banished tokens cease to exist and cannot be replayed. An opponent holding the location kills the Deploy gear without releasing its captive. The official image corrects imported unit/Device metadata to gear with no tags.

Both Mordekaiser printings implement optional play/attack triggers with a discard paid during finalization to kill a targeted unit or gear. The opening instruction is a triggered base cost under Core Rule 383.3.b. Official images restore the missing Spirit tag on both printings. All three Seraphine printings play one exhausted Recruit to base when played or newly exhausted, and continuously gain Might for each other exhausted friendly unit. A typed filtered per-unit Might bonus uses the existing matching rules and active Rules Text instances. The bonus updates immediately when units exhaust, ready, enter, or leave; it excludes Seraphine herself and enemy units.

Thirteen new public-action tests cover friendly and enemy captives, sacrifice timing, token exclusion, enemy hold, both Mordekaiser printings, discard payment and decline, attack kills, all three Seraphine printings, dynamic Might across locations, repeated exhaustion in one turn, saved-state continuation, and action discovery. Together with Deploy, Zero Drive, and Seraphine, Inspiring regressions, 47 engine tests pass. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted-service validation is claimed.

### Boy Who Shattered Time and Hexplosives Expert

Implemented both printings of each legend and Hexplosive Minefield, after inspecting all five official images. Ekko pays one Energy and exhausts to Empower; its other ability pays Disempower and exhausts to reduce the next unit's Energy cost by two and Power cost by one this turn and grant that incarnation an end-of-turn self-kill trigger. Typed pending unit benefits survive intervening spells or gear, are consumed by the next unit play including a token, stack if produced repeatedly, and expire unused at turn end. Unit entry applies the granted trigger before play events. Returning and replaying the unit clears the grant with the old incarnation. Existing cost calculations retain their zero floor and other cost components (Core Rules 356.4.c).

Ziggs exhausts and pays one Energy plus universal Power to play a Bomb at a chosen battlefield. Both official images remove the imported Yordle tag; their only printed tag is Ziggs. Minefield targets any number of friendly Bomb tokens, remembers its actual kills, and plays that many Bombs together at a single chosen battlefield at turn end. A typed remembered-result count and delayed-trigger memory snapshot preserve the original instruction's result independently of later cascading Deathknells (Core Rule 359.3.e.14.c). A Bomb banished in response is excluded from the count.

Twelve new public-action tests cover all four legend printings, activation costs and Empower gating, universal Power, battlefield-only Bomb placement, next-unit consumption and expiry, tokens, old-incarnation exclusion, Minefield zero targets, cascading deaths, response mistargets, serialization, and suggested actions. These 12 cases and the 49 Bomb, Fanfare, repeat-scope, Empower legend, and delayed-effect regressions pass, for 61 focused tests across the combined runs. All 17 catalog tests and types/cards/engine type checks pass. UI and hosted services were not involved.

Chronobreak's previously identified finalization and owner-specific replay requirements are implemented below.

### Chronobreak

Implemented Chronobreak from its verified official image. A typed variable additional universal Power cost is chosen during finalization, fixes the exact friendly-unit target count, and enters the ordinary total-cost payment calculation before responses. Normal and forced-play action discovery enumerate the same choices. Zero is valid; fractional, negative, duplicate, enemy, and mismatched target selections fail atomically. Printed-cost waivers do not waive this mandatory additional cost (Core Rules 355, 356.1.b.3, and 356.2.a).

The existing banish-and-replay instruction now banishes the full eligible group before asking the spell controller to order the remaining card replays. A serialized resolution record retains the new banished incarnations and their pre-banish locations through that ordering choice. Tokens cease to exist and are excluded from pending replays. Each card's owner finalizes their own replay, ignoring the printed base costs, to the original legal location or their own base. An alternative-location requirement joins the existing mandatory-location resolver, retaining battlefield restrictions and the prohibition on playing to another player's base. Non-resource costs remain payable; a forced play that cannot finalize can be canceled, leaving its card banished. Existing single-card Temporal Breach behavior remains covered.

Twelve new public-action cases verify exact target/payment counts, payment before responses, zero, both replay locations, both borrowed-unit location options, owner-specific ordering after all banishments, borrowed base restrictions, tokens, response mistargeting without refund, mandatory non-resource costs, forced-play additional payment, saved-state continuations, and suggested actions. Chronobreak, Temporal Breach, spell/unit plays, Zero Drive, Ekko, Revolutionary, and location restrictions pass 81 focused engine tests across six files. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted-service validation is claimed.

### Iron Revenant and Realm of Death

Implemented both Iron Revenant printings and Realm of Death after checking all three official images. Iron Revenant exhausts and banishes an owned unit or gear from trash to Add universal Power immediately, without a response window. Its new public resource pool can pay only for unit or gear plays, including alternate/additional costs, and cannot pay spell or activated-ability costs. Payment combines eligible restricted pools without overwriting shared Power values, spends the play-only pool before Power also usable for abilities, and preserves ordinary Power when restricted Power is available. Both turn resets clear the pool, and the engine's public projection includes it. The [Radiance FAQ](https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/) confirms its use during a pending Meticulous Restorationist alternate-cost play.

Realm of Death gives the enemy target -2 Might and the friendly target +2 Might for the turn, then uses the existing simultaneous fight instruction with the updated Mights. A missing target prevents the fight but does not suppress the other valid target's Might change. Modified Might below zero contributes zero damage; normal end-of-turn cleanup removes the temporary changes.

Fifteen new public-action tests cover both legend printings, unit/gear trash payment, immediate Add, public resource projection, wrong-kind/zone/ownership rejection, unit and gear plays, spell and unit/gear ability exclusions, explicit universal payment, ordinary Power preservation, unused resource expiry, Restorationist's pending alternate-cost play, simultaneous lethal fights, surviving Might expiry, response mistargeting, zero damage, serialization, and suggested actions. These 15 tests and 32 gear-resource/payment regressions pass across the combined runs, for 47 focused engine tests. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted-service validation is claimed.

### Lady of Clockwork and The Ball

Implemented both Lady of Clockwork printings and The Ball after inspecting all three official images. Lady optionally pays one Energy at the start of its controller's Main Phase and turns a friendly gear into a unit gear with base Might equal to its Energy cost. Source-linked, timestamped trait effects preserve the original gear's text, readiness, incarnation, and gear identity; temporary base-Might settings remain separate and expire normally. Copy traits are evaluated before the animation overlay. Leaving the board clears the animation. Choosing a different gear ends the previous effect during finalization, while choosing the same gear retains it. If the newly chosen gear leaves before resolution, the previous effect remains ended. Finalization runs the corrective cleanup when such an expiration occurs, so ordinary gear left at a battlefield is recalled before responses. Newly animated Equipment detaches immediately, following Core Rules 143.5.b and 718.6.a and the [Radiance rules update](https://playriftbound.com/en-us/news/announcements/core-rules-radiance-patch-notes-effective-october-16-2026/).

The Ball has Deploy and Ganking and chooses on play or movement between drawing a card and dealing two damage to all enemy units here. It cannot Standard Move while only gear; while animated it can move between battlefields, trigger, and conquer as a five-Might unit while remaining gear. Its official image corrects the imported extra Device tag; only Orianna is printed. Changed source types are snapshotted for unit-ability targeting history, so an animated Iron Ballista's activation counts as both a unit ability and a gear ability.

Fourteen new public-action tests cover both legend printings, optional payment and decline, enemy-target rejection, persistent unit/gear traits and readiness, different/same target timing, response departure, corrective recall, Equipment detachment, old-incarnation exclusion, later base-Might settings and expiry, zero-Might Gold, Ballista ability classification, Ball entry modes, local area damage, Ganking movement, conquest, Deploy destruction, suggested actions, and deterministic saved-state continuation. Together with equipment, movement/equipment, Order foundations, Lulu, and Main Phase regressions, 99 engine tests pass across six files. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted-service validation is claimed.

### Pride of Nazumah and Ntofo Strikes

Implemented both Pride of Nazumah printings and Ntofo Strikes after inspecting all three official images; imported traits match the printings. Pride exhausts and pays one Energy to grant a friendly unit a this-turn ability that adds Assault equal to its current Shield. The typed grant tracks live Shield rather than snapshotting it, adds to printed Assault, follows Equipment gains/losses, and expires at turn end or when its incarnation leaves the board. The keyword and Might queries evaluate ordinary Shield first, then recheck conditional Mighty Shield after arithmetic. This preserves the Core Rules 478/479 layering behavior: Fiora cannot make herself Mighty through her own conditional Shield, but external Shield converted into attacking Might can make her Mighty and then enable her additional Shield and Assault.

Ntofo Strikes has Action timing, gives a friendly target Shield 2 for the turn, and deals damage to an enemy target equal to the friendly target's full current Shield after that grant. Its damage includes printed, Equipment, and currently applicable conditional Shield. If the friendly target leaves before resolution, the linked damage lacks a Shield value and is ignored. If only the enemy target leaves, the friendly target still gains Shield. The existing keyword-amount instruction handles these target dependencies.

Fourteen new public-action tests cover both legend printings, additive live Assault, printed Shield, Equipment removal, turn and incarnation expiry, unbuffed/buffed Fiora, external Shield enabling Mighty, Shield gained during combat before Ntofo damage, either target leaving in response, off-turn showdown play, defending Might, saved-state continuation, and suggested actions. Those 14 cases and 50 Mighty-transition, equipment-keyword, and Order-foundation regressions pass across the combined runs, for 64 focused engine tests. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted-service validation is claimed.

### The Exile and Blade of the Exile

Implemented both The Exile printings and Blade of the Exile after inspecting all three official images. The Exile applies ready entry to friendly units played to battlefields their controller already controls, including direct and queued token plays. It does not apply at base, open or enemy battlefields, or to an opponent's replayed unit. Its continuous descriptor is evaluated with the other entry replacements before entry.

Blade of the Exile has one Equip ability with two payment choices: one universal Power, or exhausting a friendly unit. Typed alternative costs materialize as activation choices with a shared usage identity, replacing the base resource/card costs without duplicating the printed ability. The ordinary activation flow handles either choice; the receiving unit or another ready friendly unit can pay the exhaust cost. Attached Effect Text grants Ganking and its printed Might Bonus adds three. Weaponmaster enumerates both payments even while the Equipment's Rules Text is inactive, discounts the resource option by one Power, and retains the alternative exhaust cost, following Core Rules 818 and 821. The official image also corrects the imported unit Might of three: the printed +3 is an Equipment Might Bonus. Authored corrections can now explicitly remove an erroneous unit Might while preserving generated evidence.

Sixteen new public-action cases cover both legend printings, controlled/base/open/enemy locations, direct and queued unit tokens, opponent replay exclusion, universal Equip payment, self/other-unit exhaustion, invalid payments, exhaustion triggers, attachment timing, inactive Equip, both Weaponmaster payment options, Might/Ganking, action discovery, and saved-state continuation. With Weaponmaster, Equipment, and Breacher regressions, 74 focused engine tests pass across four files. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted-service validation is claimed.

### Starry-Eyed Songstress and Encore

Implemented both Starry-Eyed Songstress printings and Encore after inspecting all three official images; imported traits match the printings. Optional play discounts can now require exhausting their source plus a chosen number of friendly units. Songstress exhausts itself and exactly three distinct ready friendly units as an additional spell cost, reduces total Energy by two with a zero floor, and leaves Power costs intact. Unit payments use the existing non-resource cost machinery after resource payment, including simultaneous unit exhaustion events and triggered abilities above the spell. The source must be ready, but this is not an arbitrary once-per-turn limit: readying it permits another payment with three other ready units. Existing Orianna discount identities and limits remain unchanged.

Encore chooses exactly two distinct modes in printed order: damage a unit, play two Recruits, give up to two units +1 Might for the turn, or privately inspect two deck cards, draw one, and recycle the rest. A typed mode count compiles independent target slots and selection namespaces for each chosen mode. Repeat adds another full two-mode execution with fresh choices and targets; each execution's common instructions follow its selected modes. Legacy one-mode Repeat and globally distinct-mode cards retain their existing choice rules. Recruit play locations are chosen independently from normal allowed unit locations. Mode choices and targets are finalized before resolution, and selected instructions execute top to bottom (Core Rules 355.3 and 359.3.d).

Fifteen new public-action cases verify both legend printings, full and discounted payment, incorrect/duplicate/enemy/non-unit payment rejection, zero-floor discounts, simultaneous exhaustion triggers, same-turn reuse after readying, all six Encore mode pairs, private deck selection, independent token locations, exact distinct mode count/order, full-pair Repeat, one-time Songstress payment, action discovery, and saved-state continuation. With Orianna, Repeat scope, deck inspection, and Seraphine, Inspiring regressions, 57 focused engine tests pass across five files. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted-service validation is claimed.

### Agony’s Embrace and Last Caress

Implemented both Agony’s Embrace printings and Last Caress after inspecting all three official card images. Agony’s Embrace uses the existing friendly facedown-play event and incarnation-specific once-per-turn trigger. It draws one, then requires its controller to discard one if it is not their turn. Ordinary hand plays and opposing facedown plays do not use that trigger. Its mandatory discard occurs after the draw, so the newly drawn card is an eligible choice. As with other spell-play observers, a hidden spell finishes its own instructions before the legend’s play trigger resolves.

Last Caress adds an optional battlefield permission to the existing next-unit benefit. The next unit can enter an open, friendly, or enemy battlefield, including from facedown; normal base play remains available from hand. The effect grants a separate play trigger that Buffs the entering incarnation and consumes all waiting next-unit benefits on that unit. It neither grants Reaction to ordinary units nor bypasses the same-turn Hidden prohibition, battlefield restrictions, or mandatory locations imposed by another play effect. Hidden permanent play effects use the destination battlefield for their targeting restrictions, as illustrated explicitly in Core Rules 811.1.d.3. A returned unit cannot receive the old incarnation’s Buff, and replaying it does not regain the consumed benefit. Multiple Caresses apply to the same next unit but Buff does not add another buff to an already buffed unit. Spells and gear leave the benefit available, and unused benefits expire at turn end. The imported dual-domain metadata for Last Caress is corrected separately to its printed Chaos-only domain, with the official image retained as provenance.

Seventeen new public-action cases cover both legend printings, friendly versus opposing events, once-per-turn limits and reset, draw-before-discard choices, ordinary versus hidden plays, open/enemy/base entry, Reaction timing, hidden targeting after redirection, same-turn Hidden rejection, prohibition and mandatory-location precedence, stacked Buffs, intervening spell/gear plays, expiry, token consumption, response returns and incarnation safety, saved-state continuation, and suggested actions. Together with next-unit legend, location-restriction, Hidden-option, and Quick Draw/Hidden regressions, 79 focused engine tests pass across five files. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted-service validation is claimed.

### Exemplar of Demacia and Demacian Standard

Implemented both Exemplar of Demacia printings and Demacian Standard after checking all three official images. Exemplar observes only friendly gear plays with Deploy at a battlefield. Its optional trigger chooses a friendly unit that can move to that fixed battlefield, pays universal Power, and exhausts the legend during finalization, before a response window. A unit already at the destination is not a legal choice (Core Rules 355.4.a). The source now retains the event location for typed movement-target filtering. Declining preserves the resources and ready state, an exhausted legend cannot pay another trigger, and a returned target’s later incarnation is not moved by the old ability.

Demacian Standard uses one attack trigger per simultaneous group of newly designated friendly attackers at its battlefield. Combat designation records the complete group before emitting individual attack/defend events, shares the existing event deduplication set within that group, and links its exact incarnations to resulting abilities. Standard can give +2 Might for the turn only to one of those attackers. Later joining units form a new designation group, so the next trigger cannot choose an earlier attacker. Individual unit attack abilities still occur independently. The hold trigger optionally returns Standard to its owner’s hand, including when borrowed, and the ordinary Deploy opponent-hold destruction still applies. Its metadata correction preserves the printed Order-only domain, Jarvan IV-only tag, and universal Power requirement separately from the imported reference.

Seventeen new public-action cases cover both legend printings, paid versus declined movement, insufficient payment and exhausted-source rejection, event kind/controller/keyword filtering, no-op movement exclusion, response returns and incarnation safety, Standard’s universal payment and Deploy locations, simultaneous groups, exact group targets, independent Disarm triggers, later joiners, defense and distant/empty battlefield exclusions, Might expiry, optional hold returns, borrowed ownership, opponent-hold destruction, saved-state continuation, and suggested actions. These and the Disarm, Deploy, Royal Heir, targeting-event, and movement regressions pass 82 focused engine tests across six files. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted-service validation is claimed.

### Bandle Scouts’ Academy, Black Market, and Black Rose Sanctum

Implemented these three Radiance battlefields after checking each official image; their imported metadata required no correction. Battlefield event dispatch now handles hides and actual deaths as well as plays and returns. Event-location filtering keeps local effects at their battlefield. Academy creates one exhausted Gold at its controller’s base for each successful hide there. Hiding elsewhere, ordinary card plays, and failed capacity checks do not award Gold. The resulting Gold retains its existing ready/exhaustion and immediate Add rules.

Black Market adds direct battlefield activation through the existing public activate action using the battlefield’s physical ID. Typed access permission allows either player to use its printed ability without controlling it, while its own-turn condition and ordinary activation timing still apply. Finalization pays two universal Power, creates a respondable draw ability, and records usage independently for each player and physical battlefield. Failed finalization rolls back both payment and usage. Usage resets with other per-turn histories. The battlefield path uses ordinary target/destination binding, resource and non-resource payment, chain finalization, serialization, and action discovery; completed battlefield activations also emit the existing use-ability event with their location and base Energy.

Black Rose Sanctum records actual non-token unit deaths by controller and location for the current turn, before dispatching its trigger. The first qualifying death at each physical battlefield creates an exhausted Recruit at that player’s base regardless of battlefield ownership or control. Simultaneous deaths yield at most one Recruit per player there; both players can receive one from the same combat. Token, gear, base, and distant deaths do not use that battlefield’s limit. Replaced deaths do not count, and a borrowed unit’s controller receives the Recruit while its owner receives the dead card in trash.

Seventeen new public-action cases cover repeated and failed hides, distant hides, Gold readiness and activation, controller changes, uncontrolled/friendly/enemy Black Market access, mixed universal payment, failed-payment rollback, finalization-time usage, off-turn and closed-chain timing rejection, separate players and physical battlefield limits, turn reset, first and repeated deaths, simultaneous friendly and opposing combat deaths, nonqualifying deaths, borrowed ownership, separate Sanctums, death replacement, saved-state continuation, and suggested actions. These and existing battlefield, battlefield-limit, Hourglass, and Gold regressions pass 88 focused engine tests across five files. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted-service validation is claimed.

### Cosmic Vista, Durand Memorial, and Firelights’ Hideout

Implemented all three Radiance battlefields after inspecting their official images; the imported metadata matches the printings. Cosmic Vista uses a typed Rune-Deck-empty condition on its hold trigger. The condition is checked when holding, before the normal channel step, and is not rechecked if a rune is recycled in response. This follows Core Rules 383.2.a.1: a conditional clause immediately after the triggering condition belongs to that condition. The extra point is a card effect, can win the game, belongs to the holding player rather than the battlefield owner, and does not occur on conquer.

Durand Memorial uses the existing once-per-player defense trigger and combat-duration keyword grant. It requires one friendly unit at that battlefield as its finalized target and grants Tank for the combat. Tank constrains the opponent’s damage order; the grant disappears with the combat or the unit’s old incarnation. Empty battlefield entry and combat elsewhere do not trigger it.

Firelights’ Hideout extends the existing pending next-unit benefits with Accelerate and makes its optional play trigger independently optional in the type model. The next unit’s play characteristics include Accelerate before costs are finalized, whether played from hand, facedown, a chosen-champion zone, or through a queued effect. Created unit tokens with this pending benefit enter the existing optional-cost finalization pipeline so their controller can pay or decline Accelerate; only the first successful unit play consumes the benefit. Multiple Accelerate instances retain one optional additional cost, and that cost still requires one Energy and Power matching the entering unit’s domain (or any Power for a neutral token). Unused benefits expire at turn end, while the keyword granted to the entering incarnation remains until it leaves its zone under the default grant duration in Core Rules 801.3.a.3. Returning and replaying the physical card does not recover the consumed benefit. Existing next-unit discounts, Buff triggers, and non-hand Accelerate grants remain covered.

Eighteen new public-action cases verify Rune Deck sizes at holding, pre-channel timing, controller ownership, response recycling, conquer exclusion, winning card points, one local defense target, Tank damage order and combat expiry, empty/distant combat exclusions, paid and declined Accelerate, first-unit consumption, wrong-domain rollback, facedown additional payment, native Accelerate redundancy, incarnation safety, intervening spell/gear plays, unused-benefit expiry, neutral token finalization and payment, saved-state continuation, and suggested actions. Together with battlefield defense, Breacher, Agony/Last Caress, and next-unit legend regressions, 82 focused engine tests pass across five files. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted-service validation is claimed.

### Hunters’ Circle, Packed Amphitheater, Rakelstake, and Ruined Monastery

Implemented these four battlefields and the alternate-art Packed Amphitheater after inspecting all five official images. Their imported metadata matches the printings. Hunters’ Circle reduces the first unit-or-gear play’s total Energy cost by one at that location on each player’s own turn, with the usual zero floor and unchanged Power requirements. It needs no battlefield control. A per-player finalization-location history records the chosen location after successful payment and legality checks, before entry effects. Direct token plays record their own finalization, while queued/card plays retain the location recorded by the reducer. Zero-cost tokens use the first play, and the reduction can pay the Energy portion of an optional Accelerate cost. Failed finalizations roll back the history. This location timing follows the [Radiance FAQ’s Hunters’ Circle clarification](https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/); the unsupported Baron Nashor interaction has no direct acceptance claim yet.

Rakelstake uses a separate per-player completed-play history for units or gear at each battlefield, including tokens. Its first play each turn produces a private Predict for the playing controller regardless of battlefield control. Playing either card kind consumes the shared local limit, repeated zero-cost token plays still produce only one Predict, and separate physical battlefields have independent limits. Both histories reset each turn. Packed Amphitheater adds a continuous symmetric +1 Might only to champion units at its location, reading current copy-layer champion status. Movement and zone changes update the bonus immediately, including for borrowed units, opposing combatants, and a Reflection copying a champion.

Ruined Monastery makes the decision to perform its optional conquer trigger during finalization, then discards one and channels one exhausted rune during resolution. The printed conjunction makes these sequential effects; it does not introduce a cost within instructions of the form described in Core Rules 204.3. An empty hand therefore negates the discard while permitting the channel, and an empty Rune Deck permits the discard while negating the channel. Declining performs neither instruction. The hand choice occurs on resolution, retaining the ordinary response window before discarding.

Eighteen new public-action cases verify shared unit/gear first-play discounts, Power preservation, failed-payment rollback, base/spell exclusions, control and player/turn independence, both direct and queued tokens, optional-cost reduction, off-turn exclusion, Predict privacy and recycling, token grouping, separate battlefield histories, both Amphitheater printings, continuous location changes, borrowed/opposing champions, copy-layer status, Monastery acceptance and decline timing, exhausted channeling, empty-hand and empty-Rune-Deck execution, saved-state continuation, and suggested actions. With Spiritforged battlefield, Breacher, and Reflection regressions, 104 focused engine tests pass across four files. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted-service validation is claimed.

### Entrenched Boar and Radiance alternate runes

Implemented Entrenched Boar’s optional ready-entry replacement and all six alternate-art Radiance runes after inspecting their official images. Boar’s authored metadata correction adds its printed Calm domain and Freljord tag, retaining its printed two Energy, zero Power, and two Might. The alternate runes receive explicit empty executable behavior after confirming their printed lack of rules text; their imported `[NO TEXT]` sentinel remains auditable and is not interpreted as executable rules or a general vanilla fallback.

Optional ready entry uses the serialized replacement-decision journal during entry, after the play’s costs have been paid. Choosing the unit causes ready entry and a global movement prohibition on that board incarnation for the remainder of the turn. Declining allows ordinary exhausted entry or an independent ready-entry effect, such as Riven, the Exile. This is an entry replacement rather than a ready action (Core Rules 369.3), so it uses the existing ready-entry result without emitting a ready event. Standard moves and movement effects both respect the prohibition, including during destination validation, and failed movement choices roll back without exhausting the unit or spending spell costs. Returning the unit to hand remains possible and clears the old incarnation’s restriction; the restriction also expires at turn end. A pending free-cost replay uses the same replacement and continuation path.

Fifteen new public-action cases cover paid entry with either replacement decision, invalid/wrong-player/duplicate/ordered decisions and rollback, standard and effect movement rejection, effect movement after declining, turn expiry, return/replay incarnation safety, independent Riven ready entry, pending free-cost replay, saved-state continuation, suggested actions, and Energy plus the printed-domain Power from each of the six rune printings. With movement, Heimerdinger token-replacement, and Breacher regressions, 62 focused engine tests pass across four files. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted-service validation is claimed.

### Command: Attack

Implemented both modes after checking the official printed image, with a separate metadata correction from the imported gear type to its printed spell type. Its normal spell timing, one Energy, and one Calm Power use the existing spell finalization and payment path. The movement mode finalizes one friendly gear with Deploy and a different battlefield destination. It moves the selected incarnation without changing its controller or readiness and allows appropriate gear movement between battlefields without requiring Ganking (Core Rules 830.1.b.2). The movement path now marks a battlefield contested only for a unit; animated unit-gear still qualifies under type membership, while ordinary Deploy gear keeps its normal board presence without opening combat or granting control.

The other mode privately inspects up to five available Main Deck cards, optionally reveals and draws one gear, and recycles the rest. The corrected Command: Attack spell type is also respected when a second copy appears in the inspected cards. Uninspected cards remain above the recycled cards, only the selected gear is publicly revealed, and empty or short looks do not burn out. Existing inspection, recycling, and saved-state continuations supply this behavior.

Thirteen new public-action cases cover exhausted/ready gear, base-to-battlefield movement, enemy occupancy, controller and readiness preservation, no contest/control/score from ordinary gear, animated unit-gear combat, wrong-kind/keyword/controller targets, missing/same/base destinations, exact mode count and action discovery without a movement target, both eligible inspected gears, decline, private information, selected reveal, out-of-range/non-gear/multiple selection rejection, empty/no-gear/short decks, saved-state continuation, and suggested actions. With movement, Lady of Clockwork, deck-inspection, and Deploy regressions, 64 focused engine tests pass across five files. All 17 catalog tests and cards/engine type checks pass. No UI or hosted-service validation is claimed.

### Firebrand Raider

Implemented Firebrand Raider after checking its official image and correcting the missing printed Freljord tag. Its native entry is ready, and its separate play trigger readies all enemy units across locations through the normal ready-action path. Friendly units and enemy gear are unaffected by that trigger, already-ready units do not generate another ready event, and a finalized play trigger still resolves if Raider returns to hand in response. Existing Warden restrictions can prevent that ready effect without preventing ready entry.

Two typed continuous descriptors support its global rules. Active Rules Text instances on either player’s board make other units enter ready, including opposing units and created unit tokens, while the ordinary entry path preserves exhausted gear tokens. The ready-action path checks the Awaken Phase and prevents units from becoming ready while any active source forbids unit Awakening. Other game-object types still Awaken normally, and ready effects outside that phase continue to work. Entry replacement remains distinct from a ready action (Core Rules 369.3 and 315.1), so it generates no ready event. Copied rules text supplies both global effects, removing the last source restores ordinary behavior, and sacrificing Raider during another unit’s play costs removes the entry aura before that unit enters.

Eleven new public-action cases cover ready native entry, a separate enemy-only play trigger, readiness and event counts, both players’ unit entry, ready unit tokens and exhausted Gold, unit-only Awaken prevention on both turns, ready gear/runes/legends, source departure, copied rules after original departure, explicit Main Phase ready effects, Warden interactions, finalized-trigger survival after return, sacrifice-before-entry timing, saved-state continuation, and suggested actions. With Exile, rune-ready targeting, Reflection, and Atakhan regressions, 92 focused engine tests pass across five files. All 17 catalog tests and types/cards/engine type checks pass. No UI or hosted-service validation is claimed.

### Mordekaiser, Twice Slain

Implemented both printings (`rad-020-167` and `rad-020a-167`) after inspecting their official images. Authored metadata corrections restore the missing Spirit tag. Printed Accelerate and Assault 3 use the existing keyword and play-cost systems.

The optional death replacement offers one friendly unit to kill, including Mordekaiser itself. Declining leaves its once-per-turn opportunity unused and allows another applicable replacement or the original death. Accepting records use on this Rules Text instance before paying the nested sacrifice, preventing recursive reuse. A replaced sacrifice still pays the cost (Core Rules 357.2.a); if Mordekaiser remains on the board, the replacement heals, exhausts, and recalls it to its controller's base without changing incarnation. Actual sacrificed-unit deaths use ordinary death attribution and counters. The usage resets each turn and when the card leaves play. Serialized replacement decisions and suggested actions support the choice without UI changes.

Fourteen new public-action tests cover both printings and corrected tags, heal/exhaust/recall and buff/incarnation preservation, legal sacrifice options and invalid-payment rollback, declining into Hourglass, declining into death, self-sacrifice, own-unit-only scope, the per-turn limit, next-player-turn reset, same-turn return/replay reset, simultaneous deaths without double counting, borrowed control, a sacrifice protected by Hourglass, printed Accelerate costs, and Assault in actual combat. With Altar of Blood, Guardian Angel, and Atakhan regressions, 57 focused engine tests pass across four files. All 17 catalog tests, types/cards/engine type checks, and types/cards builds pass. No hosted-service or UI validation is claimed.

Sources: [Core Rules 357.2.a, 370–373](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf) and the official printing images linked in `packages/cards/src/gameplay/corrections.ts`.

### Runeblade Anvil and Akali, Brash

Implemented Runeblade Anvil and both Akali, Brash printings after inspecting the official images. Anvil's metadata correction now preserves both printed Fury and Chaos domains; its exhaust activation specifically costs two Energy and one Fury Power, correcting the imported activation text's Chaos symbol. Anvil banishes the top Main Deck card on play and on any departure from the board, including return to hand. Akali adds one Energy and one universal Power on her first move each turn, and banishes the top card on her second move. Movement conditions are checked on the triggering event; third and later moves do not repeat either ability. The existing resource-trigger path resolves Add immediately.

A typed banish-top option grants ordinary play permission to that exact banished incarnation. The permission retains normal costs, timing, legal targets, and play locations. The reducer and suggested-action discovery both recognize it, and changing zones clears it. Beginning the specified player's next Ending Phase removes existing permissions before end triggers are emitted. Permissions granted during an Ending Phase survive until that player's following Ending Phase; they are not removed by ordinary turn cleanup. A departing source's controller receives the banished card and permission, including when the source is borrowed.

Fourteen new public-action tests cover paid unit and spell plays from banishment, source departure by kill or return, the printed activation domain, failed-payment rollback, permission denial for another player, ordinary target and timing restrictions, invalid-play rollback, automatic action discovery, JSON state continuation, both Akali printings and the first three moves, next-turn reset, immediate resource triggers, borrowed Anvil control, and permission expiry for own-turn, opponent-turn, and Ending-Phase grants. With Akali, Deadly Weapon, Guardian of the Mists, Jayce, Man of Progress, and Hostile Takeover regressions, 76 focused engine tests pass across five files. All 17 catalog tests and types/cards/engine type checks pass; types and cards build successfully. No UI or hosted-service validation is claimed.

Sources: [Radiance FAQ, Runeblade Anvil](https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/), [Anvil image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/11e2ddea70ec4dd8e562681a1ab1dfbc2b2dca0f-744x1039.png), [Akali image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/20997ddaef2cd714c36e5473c156faf331b80b7b-744x1039.png), and [alternate Akali image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/f19416576af7d609b525d72884ca42cf8795bf74-744x1039.png).

### Mageseeker Investigator

Implemented Mageseeker Investigator (`unl-163-219`) after checking its official printed image. Its active Rules Text adds one universal Power for each unit after the first in an opponent's simultaneous movement to its battlefield. The tax belongs to the player performing the move, not the controller of the moved units, and follows the Investigator's controller rather than owner. An Investigator in base does not tax movement there; friendly movement and other destinations remain unaffected. Independent Investigator instances stack, while Gravity Field retains its separate once-per-group destination charge.

Movement-cost calculation now receives the actual moving objects and destinations. Standard movement pays the total before exhausting any units; insufficient payment rolls back the complete attempted action. Effect-driven movement counts only units that remain on the board, change location, and are permitted to move when resolving. It offers the existing serialized movement-payment prompt and leaves the taxed destination's entire group unmoved if payment is declined. Current source presence is checked on resolution, separate one-unit instructions are not combined, and existing destination sequencing still preserves untaxed movements when another destination's payment is declined. Ordinary gear does not increase the unit count; animated unit-gear uses type membership.

Fifteen new public-action tests cover one/two/three-unit standard groups, universal Power from different domains, stacking Investigators with Gravity Field, failed-payment rollback without exhausting movers, suggested actions and JSON continuation, friendly/other-field/base exclusions, separate single-unit effect moves, the effect actor paying for the Investigator's own allies, accepting and declining payment, units forbidden from moving or returned to hand in response, removal of the tax source in response, and borrowed source control. Together with Gravity Field, Angler Wyrm, movement, and Command: Attack regressions, 59 focused engine tests pass across five files. All 17 catalog tests and types/cards/engine type checks pass; types and cards builds pass. No UI or hosted-service validation is claimed.

Sources: [Official Investigator image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/004c77c98bc5a6f679191a0d289b26ac13e84728-744x1039.png) and [Radiance FAQ, movement actors and costs](https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/) (Core Rules 412.2 and subrules).

Research checkpoint for remaining cards: the [official Radiance errata](https://playriftbound.com/en-us/news/announcements/radiance-errata-updates/) updates Forbidden Technique's trash trigger to say “Then banish this” after the optional alternate-cost play, and Neeko's deckbuilding instruction allows **up to** three additional different Legends. Preserve the imported evidence while authoring the corrected executable behavior. Both cards remained unsupported at that checkpoint; Forbidden Technique is implemented in the later section below.

### Ashe, Focused and Forbidden Technique

Implemented Ashe, Focused (`unl-169-219`) from its official image. Its separate play trigger chooses the opponent, publicly reveals their current hand, and requires exactly one of those cards to be banished when the hand is nonempty. An empty hand resolves without a card-selection prompt or delayed return. Existing linked banishment records preserve the exact source and captive incarnations. The delayed ability returns the linked card to its owner's hand on that specific opponent's next hold, independently of Ashe remaining on the board. Conquer and the other player's hold do not trigger it. Replaying Ashe creates a distinct source incarnation and link, and multiple holds in one Beginning Phase consume each return only once.

Delayed effects can now bind a hold event to a specified event player while retaining the original ability controller. These hold delays persist through ordinary turn cleanup; existing end-of-turn delays still expire and next-Main delays retain their established behavior. Core Rules 391–393 supply the delayed and linked ability rules, including source independence and appropriate-zone identity.

Implemented Forbidden Technique (`rad-010-167`) with the official Radiance errata. An ordinary play costs two Energy, readies any unit, and goes to trash. Its trash-only optional trigger checks a friendly card's printed Energy cost of at least seven, then offers a separate play for one Energy and two Fury Power. Declining preserves the card in trash. Accepting does not waive costs or choose a unit until that pending play is finalized. An unpayable pending play can be cancelled without banishing an unfinalized card. The typed effect-driven play continuation now supports `banishAfter`, using the existing chain-departure replacement of Core Rule 391.3.a. A finalized replay is banished when resolving or countered, including when its only target leaves or Warden prevents readying. The pending-play projection includes this public replacement information.

Ten new Ashe tests cover unit/gear/spell choices, public reveal, mandatory choice and invalid-action rollback, empty hands, return after death, persistence through turns and source return/replay, no return on conquer or the wrong player's hold, independent Ashe sources and incarnations, multiple simultaneous holds, suggested actions, and serialized continuation. Twelve Forbidden Technique tests cover ordinary plays targeting either player's units, alternate-cost payment and wrong-domain rollback, decline, trash-access restrictions, threshold and opponent exclusions, a seven-Energy unit discounted to six, cancellation, countering, target departure, non-unit target rejection, Warden, action discovery, and saved-state execution. With Flow, Death from Below, Meticulous Restorationist, scoring/Main delays, and Hostile Takeover regressions, **103 focused engine tests pass across seven files**. All **17 catalog tests**, types/cards/engine type checks, and types/cards builds pass. These checks do not establish UI or hosted-service integration.

Sources: [Ashe's official image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ebc033772f2005b7f39ba87ba9ea35f43df0da7a-744x1039.png), [Forbidden Technique's official image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/293518dcf6c2f9e3f59a2e259826fd813436b3a5-744x1039.png), [Radiance errata](https://playriftbound.com/en-us/news/announcements/radiance-errata-updates/), and [Core Rules 391–398](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Zilean, Time Mage

Implemented Zilean, Time Mage (`unl-086-219`) after reviewing the official image and the Unleashed FAQ. Its optional token-unit play replacement applies only while its controller has that Rules Text active at a battlefield. Accepting adds one extra copy and records use on that particular Rules Text instance before nested replacement events; declining preserves the opportunity for a later token. Uses reset at each turn and on zone change. Separate original units, copied unit traits, and appended Rules Text instances have independent identities and limits. Gear tokens and normal unit-card plays do not qualify, and a borrowed source follows its controller.

The shared token-replacement function now returns all resulting token identities. Both direct entry paths and queued optional-cost token plays process every resulting token. The normal entry instructions and saved selections carry through to each token, preserving ready/exhausted entry, intended placement, and later reflexive copy/Temporary effects. Prior replacements cannot apply recursively to their own descendant events; other independent replacements remain available. This supports applying Heimerdinger before Zilean to copy a replaced Mech, or applying Zilean first and replacing only one of the resulting tokens. Public replacement choices reference real source-unit or granting-Equipment card identities, while internal ability identifiers distinguish Rules Text instances.

Nineteen public-action cases cover acceptance/decline within a two-token instruction, one use across later plays, ready tokens at chosen base/battlefield locations, base/enemy source exclusions, gear and ordinary-unit exclusions, opponent-turn reset and play, multiple independent Zileans, both Heimerdinger orders, Mirror Image and the official Deceiver example, each added token's optional Accelerate finalization, source departure, borrowed control, same-turn return/replay, independent later uses on copied Zileans, invalid/wrong-player/ordered choices and rollback, suggested actions, serialized decisions, and single execution of the interrupted spell. With Heimerdinger, Reflection, and Breacher regressions, **79 focused engine tests pass across four files**. All **17 catalog tests**, types/cards/engine type checks, and types/cards builds pass. No UI or hosted-service validation is claimed.

Sources: [Official Zilean image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/2a3165b43bd9878c0eb519bc25d370064aacac35-744x1039.png), [Unleashed FAQ, Zilean and Deceiver](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/), and [Core Rules 370–375](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Baron Nashor and Baron Pit

Implemented all three Baron Nashor printings (`unl-147-219`, `unl-147a-219`, `unl-238-219`) and Baron Pit (`unl-t01`) after inspecting their official images. Baron uses the existing enemy-untargetable passive and an other-friendly-unit aura granting two Might across locations. Targeting protection does not prevent friendly targeting or area effects. Copied Baron rules grant the same aura without retroactively replaying entry instructions.

Entry supports an authored token-battlefield replacement. If no battlefield with the token's name exists, it adds one with a distinct numeric location and redirects only that creating Baron's entry. Later Barons retain their normally finalized locations, even if another player created the existing Pit. The Pit persists independently of Baron and uses normal control, contest, conquer, hold, hiding, and hidden-play behavior. Its location and creation event are present in authoritative state and the public engine projection. Engine location types and the test harness support additional numeric battlefield locations; starting-deck validation rejects token battlefields.

Costs and ordinary entry replacements are determined from the finalized location before the additional battlefield is created. Hunters' Circle therefore discounts a Baron finalized there, while Riven's ready-entry replacement survives redirecting him to the newly created Pit. The normal entry path records the actual play location after replacement. Standard movement now checks location connectivity through one helper shared by action discovery and action execution. Baron Pit permits either player's units to standard move there from another battlefield without Ganking. This grants no reverse permission and does not waive exhaustion, movement prohibitions, taxes, or other normal rules.

Nineteen new public-action cases cover all printings, paid entry, payment rollback before token creation, initial and preexisting extra locations, shared/persistent Pit identity, Hunters' Circle and Riven timing, movement and action discovery for both players, reverse-movement rejection, readiness and Hunker Down restrictions, enemy targeting and area killing, cross-location aura behavior and source return, copied Baron auras, effect-driven stolen plays, ordinary hold/hide/hidden-token behavior at the new location, valid-deck baseline and token-battlefield rejection, public projection, and serialized actions. With movement, Exile, Hunters' Circle/battlefield-history, and Gravity Field regressions, **75 focused engine tests pass across five files**. All **17 catalog tests**, types/cards/engine type checks, and types/cards builds pass. UI work remains excluded; these local engine checks do not establish simulator presentation or hosted flows.

Sources: [Baron image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/59946969e8d21869c3ffe801a3ffbdd8165a873f-744x1039.png), [alternate image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/97d0f7aa81f67bf8f4a19099c648a23a2df169ae-744x1039.png), [showcase image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7e8d207a8057b97f9059ea6025a16e59229dc54d-744x1039.png), [Pit image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e44f173629322a4e0c32d3f8902c294d4482ef42-1039x744.png), and [Radiance FAQ, Baron with Hunters' Circle and Riven](https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/).

### Green Father and Brush

Implemented all three Green Father printings (`unl-195-219`, `unl-233-219`, `unl-233-star-219`) and Brush (`unl-t03`) after inspecting their official images. The legend's optional conquer/hold trigger pays an exhaust cost before replacing the scored battlefield. Brush grants one Might to each Bird, Cat, Dog, Poro, or Ivern unit there, regardless of controller; multiple matching tags still grant the bonus only once. Its optional swap-back trigger works on either conquer or hold. Battlefield scoring dispatch now uses the shared multi-event matcher, fixing the missing additional-event support exposed by Brush's hold trigger.

Replacement preserves the battlefield's location identifier, control, contested state, occupants, hidden cards, scoring history, and references held by pending abilities. The original non-token battlefield's identity and owner are retained in the public battlefield record as the replaced card in Banishment. The creating player owns the new Brush token. Swapping back restores the original card and its owner while retaining the current control and statuses. Replacing a Brush again keeps the original eligible card; replacing a token Baron Pit leaves no card available to swap back because the replaced token ceases to exist. Replacement is neither a play nor a banish action. Navori Fighting Pit's pending buff retains its legal target after replacement, and Aspirant's Climb's Victory Score modification stops immediately when its rules text leaves play.

Replacing Bandle Tree also exposed missing cleanup for reduced facedown-zone maxima. Cleanup now gives the controller a serialized, mandatory choice of excess hidden cards to put in trash, preserving ordinary reveal-on-departure behavior without performing a discard. The choice exposes its options only to that controller; invalid, wrong-player, empty, and excessive choices roll back. Normal control-loss hidden cleanup still runs first.

Twenty-two public-action cases cover all printings, optional acceptance/decline and exhaust payment, conquer/hold dispatch, status and scoring-history preservation, each printed tag and locality, both players' units, multi-tag Ivern receiving only one bonus, original ownership, repeated Brush replacement, token replacement without swap-back, pending Navori targets, ordinary hidden play, excess hidden-card selection and privacy, opponent conquer/swap-back, and tied versus leading scores after replacing Aspirant's Climb. With hidden-option, scoring/Main-delay, Baron Pit, and battlefield regressions, **101 focused engine tests pass across five files**. All **17 catalog tests**, types/cards/engine type checks, and types/cards builds pass. No UI or hosted-service validation is claimed.

Sources: [Green Father image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a2ca02d26c1e95db03690729bd31113bda7e4140-744x1039.png), [showcase image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/d200178cde5075990f7ca1856675d02c4c2538be-744x1039.png), [signed image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/76283fb4384cf39408489f35d00827e0d5b1f9bb-744x1039.png), [Brush image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/fad09d6bd9bf38e376f430ecb0b400762420d061-1039x744.png), [Core Rules 107.3.b.2, 183, 439](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf), and [Unleashed FAQ, Green Father and Aspirant's Climb](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/).

### Drakehound Packmaster

Implemented Drakehound Packmaster (`rad-018-167`) after inspecting its official image and correcting the imported missing Noxus tag. Its separately finalized play trigger uses the reveal, banish, and queued-play systems. In this two-player engine the opponent supplies one revealed top card, leaving no other revealed card to recycle. The Packmaster controller chooses the stolen card's legal finalization, controls the resulting permanent or spell, and ignores its printed base Energy and Power costs while retaining mandatory additional costs, optional costs, target requirements, and Deflect. Ownership does not change. A stolen spell returns to its owner's trash after resolution; a forced play that cannot legally finalize may be cancelled, leaving its original banished incarnation. An empty deck produces neither a play nor burnout. The finalized trigger survives Packmaster returning to hand in response.

The shared reveal instruction now distinguishes its acting revealer from the owner of the deck and the inspector making selection decisions. Packmaster's printed instruction has its controller reveal the opponent's card, whereas Blind Fury instructs each opponent to perform the reveal. The explicit `revealBy: "self"` option applies the controller's Void Hatchling replacements and prevents an opponent from treating that controller's look/reveal as their own Nocturne opportunity. The ordinary deck-owner reveal behavior remains the default. A controller's Hatchling can privately look at and recycle the opponent's top card before the modified reveal; recycling still returns it to its owner's deck.

Fourteen new public-action cases cover unit/gear/spell plays, base-cost waivers and mandatory-cost boundaries, reveal-before-banish-before-play ordering, ownership and control, privacy, action discovery and JSON continuation, rejection rollback, inability to cancel a currently legal free play, empty decks, source return, unpayable additional costs and cancellation, Deflect, stolen Baron entry, wrong-player finalization, both players' Hatchlings, Nocturne, and Blind Fury's distinct reveal actor. With Void Hatchling, inspection-replacement, and Baron Pit regressions, **70 focused engine tests pass across four files**. All **17 catalog tests**, types/cards/engine type checks, and types/cards builds pass. No UI or hosted-service validation is claimed.

Sources: [Packmaster's official image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/9ddc2759cf8b039bc1ee77e32326c5475cc001e8-744x1039.png), imported official Blind Fury and Void Hatchling text retained in the catalog, and [Core Rules 355–357 and 370](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Bone Skewer

Implemented Bone Skewer (`unl-139-219`) from its official image and Unleashed errata. Its caster chooses the battlefield before resolution, the opponent reveals their hand, and the caster may select one revealed unit. The opponent finalizes that unit with their own choices at the chosen battlefield. After a successful play, a separate reflexive ability controlled by the Bone Skewer caster stuns the resulting unit. The continuation follows the exact played incarnation, including Baron's replacement entry into a new Pit, and does not follow a recalled unit into hand. Declining the selection, having no unit, or cancelling an impossible finalization produces no stun.

The engine now distinguishes ignoring all costs from ignoring base costs. The all-costs option zeroes the final Energy, Power, and non-resource costs, including mandatory sacrifices/returns and chosen optional costs. Optional non-resource costs have explicit waived selections, permitting their benefits without inventing payment cards or causing sacrifice events. Optional Accelerate and resource costs may likewise be chosen for zero. Unit play restrictions and ordinary target choices remain enforced. A failed forced play restores the original hand position. Repeated play effects shift their battlefield target index, keeping the two Bone Skewer instructions independent. Hidden still restricts the spell's chosen battlefield to its hiding place.

Eighteen new public-action cases cover reveal/optional selection, empty and unitless hands, opponent choices, free mandatory and optional costs, additional-cost benefits, Accelerate, selected-field enforcement, wrong-player rejection and rollback, invalid waived selections, ordinary-play rejection, Baron entry, Hidden, Repeat, response recall, and restriction failure/cancellation. All **18 new tests** and **50 related tests across three files** pass, covering Packmaster's narrower base-cost waiver, Breacher's queued plays, and Hidden. All **17 catalog tests**, types/cards/engine type checks, and types/cards builds pass. No UI or hosted-service validation is claimed.

Sources: [Bone Skewer image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e06e3e3033640bc8a5bc98acd4e3a0925c6e2c9a-744x1039.png), [Unleashed errata](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-errata-updates/), and [Core Rules 355.17, 356.4.f.1, 356.5.a, 420.3.b.2, and 811.1.d](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Virtuoso

Implemented all three Virtuoso printings (`unl-181-219`, `unl-226-219`, and `unl-226-star-219`) after inspecting their official images. A friendly spell completed with at least four Energy actually spent offers the optional banish trigger. The resulting card is linked to that specific legend incarnation. On exactly four linked spells, the ability puts each in its owner's trash, channels up to four available runes ready, and draws one, then starts a fresh group. Alternate printings share the same authored behavior.

Completed spell plays now retain an exact post-resolution subject reference for observing triggers. The reference includes the resulting zone and version, so responding with Disposal Order to recycle the spell prevents Virtuoso from following it into the deck. The generic banish instruction skips objects already in Banishment (Core 428.1), preventing Flow or a spell's own banish from being credited to Virtuoso. The existing put-in-trash effect now also accepts linked banished cards, using normal relocation replacements without treating that operation as a kill or discard. Printed cost, separate spells' combined spending, and free Hidden plays do not meet the actual-payment threshold. Repeat adds its Energy to the same spell but does not create multiple spell cards; countered spells do not trigger, whereas a resolved spell with an illegal target does.

Eighteen new public-action cases cover all three printings, acceptance/decline, exact-four payout, reset, channel readiness and shortages, owner/controller separation between opposing legends, Hidden, discounts, Repeat, permanent/enemy exclusion, countered and mistargeted spells, own banishment, Flow, response recycling, rollback, action suggestions, privacy, and serialized continuation. Together with spell-Energy history, Flow, Forbidden Technique, Ashe, Pakaa, and Void Rush regressions, **101 focused engine tests pass across seven files**. All **17 catalog tests**, types/cards/engine type checks, and types/cards builds pass. No UI or hosted-service validation is claimed.

Sources: [standard image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/d1e6947cf43a19488a2c31f71a4887aa0423a966-744x1039.png), [showcase image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/47f10693258104e9373396165e335014bf5783a2-744x1039.png), [signed image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/94fb0a4944da2427ce615dd2c311a2c9bc781fd2-744x1039.png), and [Core Rules 124, 359.3.d–e, 383, 395–398, and 428](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Ahri, Confident

Implemented both Ahri, Confident printings (`rad-038-167` and `rad-sp1-005`) after inspecting the official images. Ahri has Disarm and gains one temporary Might whenever an ability controlled by her controller newly applies a nonzero negative Might effect to a local enemy unit. Each affected enemy generates its own event; a larger reduction still grants only one bonus. Repeated instructions can generate additional bonuses. The event uses the instruction's controller rather than the affected unit's controller or Ahri's owner, checks enemy status and location when the reduction occurs, and applies the bonus only to the original Ahri incarnation still on the board.

A shared reduction event covers negative Might modifiers and the decreasing side of swaps, including effects below zero and effects whose final Might change is offset by a passive. Setting base Might is not itself a negative Might effect. A minimum that reduces the applied penalty to zero, or a replacement that grants Might instead, does not trigger. The [official Radiance patch notes](https://playriftbound.com/en-us/news/announcements/core-rules-radiance-patch-notes-effective-october-16-2026/) clarify that a passive penalty newly becoming nonzero also triggers Ahri. Leona's negative applications are therefore observed by exact source, target, and Rules Text incarnation in the same arithmetic pass that computes their value. An existing nonzero penalty merely changing amount does not trigger again. Positive arithmetic, damage, and ordinary expiration do not themselves count as negative effects. Existing Mighty transition observation remains in use.

Twenty public-action cases verify both printings, attacking and defending, local and distant enemies, friendly and opponent-authored reductions, large reductions, minimum floors, negative values, simultaneous area reductions, swaps, exclusion of Lulu's base-Might change, Gangplank's replacement, multiple Ahris, Repeat, source departure, borrowed ownership, temporary expiry, suggestions, and serialized actions. The official Leona/Discipline examples cover a stunned one-Might unit newly receiving a penalty while its final Might stays at one, a stunned three-Might unit whose existing penalty changes without triggering, and a nonzero spell penalty masked by Leona. Later actions verify that passive observations are not duplicated. Together with Disarm, Mighty, swap/prevention, Gangplank, and conditional-unit regressions, **103 focused engine tests pass across six files**. All **17 catalog tests**, types/cards/engine type checks, and types/cards builds pass. No UI or hosted-service validation is claimed.

Sources: [standard image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/cf3c6a5963ad27976960977b0a51ea185f551696-744x1039.png), [showcase image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/e4be56cd7dc8075298567c5b28ecc3e46b87bc57-744x1039.png), and [Core Rules 359.3.f, 383, 412, 434, and 479.4](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Dancing Grenade

Implemented Dancing Grenade (`unl-020-219`) after inspecting the official image. It deals two damage, then offers the legal target's controller a replay for one Power of any Domain. The controller may choose any legal unit for that new play, including their own. Each successful damage event by that physical card in the current turn adds one Bonus Damage on its instructed replays; unrelated copies have separate histories. Fully prevented damage does not increment the count, but the legal target's controller still receives the replay offer. Mistargeting ignores both linked instructions. Ownership remains fixed, and the card ends in its owner's trash after the final declined or countered play.

A replay pauses the current execution for normal target and cost finalization. A successful replay creates a new spell incarnation, ends the previous execution, and permits ordinary reactions to the new spell. If finalization is impossible and cancelled, the prior execution resumes its remaining instructions, including any later Repeat copy. Lethal cleanup waits until that execution completes. Original spell snapshots preserve the original controller and play context for observing triggers; those references cannot claim the new incarnation. The per-card damage history is explicitly keyed by turn and survives these instructed replays, without carrying one turn's count into the next. Existing next-spell bonuses, damage replacements, target restrictions, and Deflect remain part of normal resolution/finalization.

Fourteen new public-action cases cover alternating controllers and escalating damage, self-targeting, universal-Power payment, failed finalization and rollback, wrong-player and invalid-target rejection, full prevention, lethal damage, mistargeting, counterplay, Repeat acceptance/decline/failure continuation, separate copies, a later-turn burnout/redraw of the same physical card, Deflect, projection, action suggestions, and JSON continuation. Together with Virtuoso, swap/prevention, Forbidden Technique, and Bone Skewer regressions, **86 focused engine tests pass across five files**. All **17 catalog tests**, types/cards/engine type checks, and types/cards builds pass. No UI or hosted-service validation is claimed.

Sources: [official image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/8afc30b1bc7cc1841dfe11cfa29adbcc02257845-744x1039.png) and [Core Rules 349–359, 359.3.e.14–15, 391.3.a, 438, 712–715, and 820](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

Research checkpoint: Neeko's official image, [Radiance errata](https://playriftbound.com/en-us/news/announcements/radiance-errata-updates/), [Radiance patch notes](https://playriftbound.com/en-us/news/announcements/core-rules-radiance-patch-notes-effective-october-16-2026/), and [Radiance FAQ](https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/) establish the remaining implementation constraints. Up to three additional legends are registered during deckbuilding if Neeko is in the main deck or sideboard. The pool is shared across copies, has different full names from one another and the starting legend, stays private until a legend is added, and does not create objects in any zone before use. Each added legend is a non-token card entering ready; at most one instance of each selected legend can exist per player at once. It ceases to exist when the specific Neeko leaves the board. A borrowed Neeko uses its controller's own registered choices, or creates nothing if that controller's deck did not include Neeko. These Neeko constraints are implemented below. Zero Point Inflection's draw-grouping question remains unresolved.

### Neeko, Blending In

Implemented Neeko (`rad-167-167`) with the Radiance errata allowing up to three additional legends. `DeckList.additionalLegends` registers one shared pool, enabled by a Neeko in the main deck, chosen champion, or registered sideboard. Validation rejects too many choices, non-legends, unsupported/unknown identities, duplicate full names (including alternate printings), and a name matching the starting legend. Additional legends do not expand the deck's domain identity. The sideboard field supplies registration evidence and is not instantiated in the match; this change does not implement between-game sideboarding. The choices are available only in their owner's projection and create no game objects until used.

Neeko's play effect makes its selection on resolution, without targeting any legend. It uses the ability controller's own available pool, including when Kharox plays an opponent-owned Neeko. The controller creates a ready, non-token legend with its normal activated and triggered abilities. Already-created choices are omitted; separate Neekos may maintain different legends, and a fourth copy cannot add another when the three choices are in use. Each created legend is linked to the exact source-unit incarnation. Leaving the board causes it to cease immediately, without a kill or banish; the starting legend and other Neekos' legends remain. Replaying the source can create a fresh instance of the now-available choice. Changing control of Neeko while it remains on the board leaves the previously created legend with its original creator.

Nineteen public-action/setup cases cover zero through three choices, main/sideboard eligibility, validation, domain boundaries, no pre-created objects, projection privacy, resolution choices, ready non-token entry, ordinary activated abilities, a friendly-legend target readying only the selected legend, the shared pool and fourth copy, return/kill/response departure, separate source links and reuse, wrong-player rollback, empty pools, source control change, and both registered/unregistered Kharox-borrowed Neeko cases. New cases plus Kharox, engine setup/resources, and headless regressions give **65 passing focused engine tests across four files**. All **17 catalog tests**, types/cards/engine type checks, and types/cards builds pass. No UI or hosted-service validation is claimed.

Sources: [official image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/607da6f534ce1b960ad02586ed4cd47c996e2c42-744x1039.png), [Radiance errata](https://playriftbound.com/en-us/news/announcements/radiance-errata-updates/), [Radiance patch notes](https://playriftbound.com/en-us/news/announcements/core-rules-radiance-patch-notes-effective-october-16-2026/), and [Radiance FAQ](https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/).

### Full-match regression coverage for registered legends

The headless integration suite now includes a constructed Neeko deck with three privately registered additional legends. A deterministic policy retains sufficient runes to reach Neeko's cost, allowing the test to prove that legal action discovery actually creates a legend rather than merely completing a match with Neeko unplayed. The complete duel reaches a winner using only suggested public actions, preserves resource/card identity invariants, and reproduces its final state exactly through the recorded-action replay API. All **10 headless integration tests** pass, including the new registered-legend scenario. The engine build, engine type check, card build, all **17 catalog tests**, and card type check pass.

Zero Point Inflection's official image has also been independently rechecked. Its gameplay metadata is corrected to **gear**, retaining nine Energy and two Mind Power. The generated import remains untouched, and its executable behavior remains explicitly unsupported. No official draw-grouping ruling was found in the checked Radiance rules/errata/FAQ sources, and the user has no additional ruling to supply. This metadata repair does not increase executable coverage or claim that the remaining card is implemented.

Broader regression checkpoint: a complete owning-engine test run finished successfully with **401 files and 5,274 passing tests**. Because the new full-match scenario and explicit unsupported-card guards were added while that run was in flight, their current files were also verified separately: **10 headless tests** and **31 setup/resource tests** pass. These are engine/package checks, not hosted-flow or UI validation. The remaining unsupported Zero Point Inflection is rejected both by deck setup and by the card fixture harness even after its metadata was corrected to gear. Executable coverage remains **1,405 of 1,406 official printing IDs**; this is not a full-completion claim.

### Zero Point Inflection and completed draw actions

Implemented Zero Point Inflection (`rad-069-167`), retaining its independently verified gear correction. The first trigger draws two after any friendly non-token card is successfully played, including the gear's own play. Token plays, activations, and opponent plays do not satisfy that trigger. Its second trigger observes a completed draw action with at least nine other cards in the controller's hand. It chooses an opponent during trigger finalization, then discards the controller's current hand, kills the exact source gear if it remains, and awards the chosen opponent one point through the normal scoring restrictions. The condition is locked at the draw event, rather than rechecked after responses or another copy's trigger.

The draw grouping is derived from Core 303.1, 383.2.c, and 414.3–414.4: the instruction is a Draw X action, which finishes after drawing any remainder following burnout. The “draw 1 or more” event therefore occurs once per completed action. “Other cards” excludes all cards drawn by that action. Consequently, drawing two with eight other cards produces no overload; drawing two with nine other cards produces one overload per gear. This is a rule-derived implementation, not a claim that Riot published a card-specific FAQ ruling. Earlier research checkpoints above record the uncertainty before the complete-action definition was applied.

A separate internal `drawBatch` event carries the completed action's count and number of other hand cards without exposing drawn identities. Ordinary per-card draw events and turn counters remain intact for Diana, Katarina, and other existing observers. Direct deck draws, selected inspection draws, and explicit selected-card draw effects all emit the completed-action event; empty draws do not. Burnout remains part of the same direct draw action.

Twenty-one public-action cases cover gear entry, unit/gear/spell/self play, token and opponent exclusions, one-card thresholds, the eight-versus-nine boundary for multi-card draws, one trigger across burnout, private selected draws and empty selection, explicit selected-card draws versus reveals, borrowed ownership, scoring prevention, multiple sources, locked conditions, privacy, wrong-player rollback, suggested choices, and JSON actions. With individual draw observers, Diana, inspections, Void Rush, and headless games, **125 focused engine tests pass across seven files**. All **17 catalog tests**, types/cards/engine type checks, and types/cards/engine builds pass. The final full-engine run exercised **402 files and 5,295 tests**: 5,294 passed, with one five-second timeout in the existing Smoke and Mirrors suggestion assertion. That assertion eagerly materialized every action for a fixture with 192 runes; it now consumes the lazy generator only until the required action is found. All **15 tests in that file pass** afterward (1.48 seconds of test execution), without increasing timeouts. Thus every test in the final suite has passed across the full run and focused rerun; a second complete run was not performed. The engine type check and whitespace check also pass after the assertion repair. The earlier 5,274-test checkpoint is not used as proof of the final draw change.

Sources: [official image](https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/5e0646270d27f9fa78f4c3a637695e5cdeb8ee67-744x1039.png) and [Core Rules 303.1, 383.2.c, 414.3–414.4, 423, and 429](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

### Engine and catalog completion audit

The requested engine-and-card scope is implemented for two-player Duel: deterministic setup and public actions, automatic rules execution, private projections, legal action suggestions, and exact recorded-action replay. Eight constructed-duel scenarios across six deck profiles reach victory through suggested public actions, including the privately registered additional-legend case. The complete six-set reference pool has authored behavior for all 1,406 official printing IDs, plus five internal rule tokens; the catalog completeness checks require zero unsupported entries. Unknown future identities still fail explicitly. All 17 catalog tests and types/cards/engine type checks and builds pass. The final engine regression and focused timeout repair are recorded above.

Zero Point Inflection remains a documented rule-derived interpretation at the multi-card draw boundary, rather than a card-specific official ruling. This delivery has no UI changes and does not validate hosted services, sanctioned-format ban lists, or multiplayer variants beyond Duel.

## Official ruling regression coverage

The engine also has regression suites for official errata, FAQs, and complex interactions. See [the ruling audit](official-rulings.md) and [the machine-readable inventory](official-rulings.json) for source links, exact test bindings, and remaining gaps. A passing suite does not mean every published ruling is implemented.
