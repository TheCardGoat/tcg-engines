---
official_source:
  publisher: "Rising Empire Studios"
  url: "https://alphaclashtcg.com/how-to-play"
  relation: "current_index"
  copy_version: "8.0"
  retrieved_at: "2026-10-08"
---

# Alpha Clash rulebook summary (v8.0) - mechanic map

Local summary of the official rulebook, effective September 21, 2026.
Use [the canonical extraction](comprehensive-rulebook-v8.0.txt) for exact
wording and [the source review](source-review-v8.0.md) for conflicts and errata.
This map is not an engine coverage claim. Numbers below are v8.0 rules.

## Construction and setup (100, 103, 401)

- Present a Main Deck of 50-60 cards; Sideboard is 0-15. Limits apply across
  both: four per unique English name, four Clash Buffs total, one Contender;
  either at most one Unrivaled card or Rivaled cards within their name limit
  (100.2, 100.4, 401.1). Affinity can further restrict copies (704.33).
- Check bracketed deck restrictions against the Contender. Both faces of a
  double-sided Contender count for construction; these restrictions do not
  become play restrictions (100.2g).
- Determine starting player, then reveal Contenders simultaneously and apply
  start-of-game effects, then prepare/shuffle decks (103.1-3). See 103.2b
  for the full-60-card adjustment when setup puts cards into play.
- Starting hand is normally eight. Declare keep/mulligan in turn order,
  starting player first. Players who chose a mulligan act simultaneously:
  shuffle any number of chosen hand cards into their deck and draw that many.
  Only one mulligan is allowed (103.5; zero is an allowed number, 107.1c).
- Portal starts closed (103.6). First player cannot initiate a clash on their
  first turn (103.8a) and skips that turn's Ready and Draw Steps (502.1).

## Colors, costs, and resources (105, 106, 115, 202, 408)

- Five colors: white, blue, black, red, green. Colorless objects and resources
  exist, but colorless is not a sixth color (105.2c, 106.1b).
- Colorless cards and face-down resources produce colorless resources, which
  cannot pay colored specific costs (106.1b). Generate resources only when
  required to pay a cost (106.4); there is no free resource pool action.
- The initial cost includes the specific colored cost. A specific-cost
  discount reduces both the colored requirement and total, only within the
  specific amount printed (115.6, 202.1c). Read alternative and additional
  costs separately; a free resource cost does not waive additional costs.
- Resource Step permits one hand card to be deployed ready and inverted;
  Resource Zone cards retain color and normally lose other characteristics
  (408). Apply Bound, Rivaled, and explicit card exceptions.

## Card types and zones (3xx, 4xx)

- **Contender (301):** health and maximum health; can attack, cannot obstruct;
  cannot be sent to Oblivion. Threshold abilities apply at or below the given
  health. Damage reduces defense first; excess reduces health.
- **Clashground (302):** one across all players; a replacement puts the old
  one into Oblivion. Event Clashgrounds have additional rules (302.10).
- **Clash (303):** enters ready; can attack that turn unless restricted.
  Ready opposing Clash cards normally cannot be attacked; Close Combat and
  Daunting change this. Defense at zero or below defeats the card.
- **Accessory:** Trap (304), Weapon (305), Relic (309), Contender Weapon (310).
  Traps can be set for no cost but activate only at their counter timing,
  paying their activation cost. They cannot activate on the turn they were
  set, put, or placed. Weapons use their Attach costs/restrictions; normal
  attached Weapons return to the Accessory Zone when their host leaves play.
- **Action:** Clash Buff (306), Basic (307), Quick (308), Empowerment (311),
  Omen (312). Basic is own Primary Phase; Quick uses its counter timing.
  Ordinary Actions resolve from Standby to Oblivion.
- **Empowerment (311):** play in own Primary Phase, resolve through Standby,
  then attach to a card in play. It cannot move once attached and goes to
  Oblivion if its host leaves play.
- **Omen (312):** normally own Primary Phase; enters play after Standby and
  triggers Enter. Its continuous effects last while it remains in play. Put
  it into Oblivion at the start of its controller's next turn. It remains an
  Action in play for effects that can affect such cards.
- **Tokens (380):** never part of the deck. Use 380.80 for named token
  definitions, including Illicit Goods; do not infer printed-card behavior.
- Per-player zones: Deck, Hand (no normal maximum), Oblivion, Contender,
  Clashground, Clash, Accessory, Resource, Banished. Standby is the shared
  LIFO resolution zone. Actions in Standby count as in play (409.7).
- **Portal (410):** shared open/closed state. During own Primary Phase pay
  two resources of any color to activate, or use an effect. Activation closes
  an open Portal and opens a closed one (410.3b-c). Trigger - Portal watches
  activation, not only opening; check any further card condition.
- See the source review for the Banished Zone's conflicting classification.

## Turn, clash, and priority (114, 409, 5xx, 601-603)

1. Start of Turn: start triggers (501).
2. Expansion: Ready, Draw one, optionally resource one (502).
3. Primary: play permitted cards, set Traps/Ambush, attach, activate effects
   and Portal, initiate a clash, or end turn (503).
4. Clash (504): C1 declare attacker/target and resolve attack triggers;
   C2 defending player's Counter - Attack effects; C3 declare ready
   obstructors and resolve obstruction triggers; C4 attacking player's Clash
   Buff window; C5 defending player's Clash Buff window; C6.1 priority before
   damage (504.2f); C6.2 damage and damage triggers (504.2g).
5. Return to Primary after each clash. End of Turn resolves end triggers and
   duration cleanup (505).

- Each unique Counter - Attack trigger can activate only once per Counter
  Step, although multiple distinct cards/effects can be used (504.2b).
- **Clash Buff limit unresolved:** 306.5 permits only one buff per specific
  Clash card, Contender, or player per turn; 306.5a permits additional buffs
  on different eligible targets. But 504.2d-e each permit one buff in that
  player's step. Do not silently choose one interpretation. See source review.
- Play/activate: declare choices and targets, pay costs, use the applicable
  response window, then resolve Standby last in, first out (601-603, 409).
  When all players pass in succession, resolve the top object (409.5).
- Trigger - Attach is once per turn per instance (603.1b, 603.2i). Attack,
  Victory, and Challenge triggers can occur on attached cards under their
  stated conditions; Challenge requires clash damage to an opposing Contender.

## Damage and state-based actions (104, 117, 303, 504.2g, 706)

- Attacker assigns full ATK to each obstructor; obstructors deal their ATK
  back. Without obstruction, attack and target deal their damage to each other.
  Superspeed can deal damage first; a defeated card does not deal later damage.
- Damage reduces defense. Excess on a Contender reduces health. Clash damage
  lasts until end of clash; non-clash damage until end of phase, then defense
  resets (303.3-4). Fortitude does not stop damage.
- A defeated Clash card resolves its Defeat triggers before moving to its
  owner's Oblivion, unless already moved (706.5). Sending, defeating,
  discarding, diminishing, and banishing are distinct events.
- A Contender at zero health loses; drawing from an empty deck loses.
  If both reach zero from clash damage, the attacking player wins (104.2c).

## Keyword actions (703)

Read exact subrules for Attach/Detach, Banish, Defeat, Send, Discard, Diminish,
Search, and other movement. Searching normally cannot find Unrivaled cards
(703.9j, 704.15d); explicit card exceptions still use 101.1.

- **Exhaust (703.18):** engage if needed; skip owner's next Ready Step.
  Effect-based readying does not clear exhaust. Cannot exhaust an already
  exhausted card; clear it after that owner's Ready Step.
- **Foretell (703.19):** inspect top X cards; put them on top and/or bottom
  in any order. Preserve the player's chosen partition and order.
- **Distract (703.20):** prevents obstruction in the next Obstruct Step this
  turn, then clears; also clears at end of turn. Reapplication is redundant.
- **Activate (703.21):** own Primary Phase with empty Standby; pay any stated
  cost before placing the ability in Standby. This is activation, not playing.
- **Action ability (703.22):** same timing, once per turn. Distinct from an
  Action card. These entries moved out of 704 in v8.0.
- **Graft (703.23):** during own Primary Phase, pay X if the source is not a
  Weapon Accessory. It becomes only a Weapon Accessory, attaches to target
  Clash card, and grants [Synthoria] and its keyword abilities. While grafted,
  original-type targeting does not apply and Graft cannot function. Detaching
  restores original types and engages it; host leaving play detaches it.
  Multiple Graft instances can activate separately. Apply 704.7f to Exclusive.

## Keyword abilities (704)

| Rule | Ability | Mechanic |
| --- | --- | --- |
| 704.2 | Awe Factor X | Enter reduces opposing Clash ATK by X for the turn. |
| 704.3 | Barrage X | Attack can divide initial ATK as damage among up to X Clash targets. |
| 704.4 | Breakthrough | Obstructed attacker deals excess over total obstruction DEF to Contender; needs a remaining obstructor. |
| 704.5 | Close Combat | Can attack ready Clash cards. |
| 704.6 | Enrage X | Gains X ATK per non-clash damage point received, until end of turn. |
| 704.7 | Exclusive | One same-named copy under your control; cannot be added, removed, or negated by cards/effects. |
| 704.8-9 | Flight / Interception | Flight can only be obstructed by Flight or Interception. |
| 704.10 | Irrefutable | Cannot be prevented from entering play. |
| 704.11 | Necrotic | Sends surviving Clash cards it damaged in a clash to Oblivion after the clash; this is not defeat. |
| 704.12 | Observant | Cannot attack on the turn it enters play. |
| 704.13 | Superspeed | Deals clash damage before cards without it. |
| 704.14 | Undisputed | Cannot be defeated during a clash on your turn. |
| 704.15 | Unrivaled | One total per deck plus Sideboard; incompatible with Rivaled; cannot normally search. |
| 704.16 | Safeguard | Opponents cannot target it with their effects. |
| 704.17 | Ambush | Set as a Trap; activate at its timing, then move to its specified zone and trigger Enter. Not limited to Clash cards. |
| 704.18 | Torment | Requires at least two obstructors. |
| 704.19 | Bound | One same-named copy in your Resource Zone. |
| 704.20 | Fortitude | Opposing effects cannot reduce ATK/DEF; does not affect damage. |
| 704.21 | Magnitude X | Oblivion count threshold; multiple instances can stack. |
| 704.22 | Recover X | Gain X Contender health when it deals clash damage. |
| 704.23 | Brutal X | Adds X to clash damage dealt to a Contender, within the same damage instance. |
| 704.24 | Daunting | Must be chosen as attack target if able, even when ready; does not itself force an attack. |
| 704.25 | Rivaled | Normal name-copy limit; incompatible with Unrivaled; cannot resource. |
| 704.26 | Restore X | On dealing clash damage, may put top X Oblivion cards on deck bottom. |
| 704.29 | Wrath | At resolution may reveal a higher-cost Dragon Clash from hand and bottom it for the following effect. |
| 704.30 | Discover | Triggers on explicit Diminish, after that effect finishes; controller orders simultaneous triggers. |
| 704.31 | Engage X | Engage/pay at its printed timing, or Primary Phase if none is given. |
| 704.32 | Temper | Put a Temper Counter on the designated card; at most one. |
| 704.33 | Affinity | Singleton construction except matching qualities; multiple qualities combine. |
| 704.34 | Void X | On being banished from anywhere, trigger after the banishing effect finishes; pay optional X if stated. |
| 704.35 | Merge X | Alternative resource cost: send X controlled Synthoria Clash cards to Oblivion; still pay other costs. |
| 704.36 | Toss | When its controlled attached host attacks, may attach to an opposing Clash card without attach cost. |
| 704.37 | Siege X | Clash damage to a Contender makes that Contender diminish X. |
| 704.38 | Shroud X | Additional targeting cost before Standby; scope differs from June announcement. See source review. |
| 704.39 | Manifest X | Fully perform X instead of resource cost; still pay other costs; at most one Manifested card per turn. |
| 704.40 | Accumulate | Choose an in-play object; add one of each Counter type already on it. Instances resolve independently. |
| 704.41 | Conquer | Controller must control a Clashground; each instance checks at activation and resolution. |
| 704.42 | Resonance | Gives other controlled Synthoria cards its other keyword abilities; redundant copies do not multiply it. |

Most numbered abilities use only the highest value, but consult the exact
entry: Magnitude stacks, and Merge/Manifest choose an alternative rather than
requiring the highest cost. Exclusive's prohibition also applies when another
ability would grant keywords.

## Errata, card rulings, and formats

- Appendix B contains errata and five banned cards; Appendix C contains
  card-specific clarifications. Appendix D records changes. Do not treat
  historical changelog text as the current rule.
- Chapters 800 and 900+ cover Gambit, Draft, Sealed, and PvE variants. Confirm
  the requested format and its current publisher rules before applying the
  standard constructed map above.
- [Source review](source-review-v8.0.md) records later errata missing from the
  website list and unresolved contradictions. It also records the existing
  engine's full-hand mulligan and Clash Buff interpretation as follow-ups.
