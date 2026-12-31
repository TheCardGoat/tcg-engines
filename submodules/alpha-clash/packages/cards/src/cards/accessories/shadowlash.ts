//
// Shadowlash (ac-ac4-027) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/shadowlash.generated.ts";

export const Shadowlash = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "This Weapon can only be attached to a [Shadowlight] Contender.",
    host: { type: "card", cardTypes: ["contender"], nameIncludes: "Shadowlight" },
  },
  abilities: [
    // Official errata (alphaclashtcg.com/banerrata, retrieved 2026-09-20):
    // "Counter - Attack: Engage your Contender. If you do, blank the text of
    // target attacking Clash card this turn." The generated printed record
    // words the same effect as "loses all card effects and abilities until
    // end of turn". The engage cost targets "this Contender" through the
    // attached Weapon (`self` resolves to the host, rules 305.5/703.2).
    {
      kind: "activated",
      text:
        'Attached Contender gets, "Counter - Attack: Engage this Contender. ' +
        'Target attacking Clash card loses all card effects and abilities until end of turn."',
      counter: "attack",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "suppressAbilities",
          target: { type: "attacking" },
        },
      ],
    },
  ],
});
