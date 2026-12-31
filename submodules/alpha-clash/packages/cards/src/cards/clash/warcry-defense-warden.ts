//
// Warcry, Defense Warden (ac-ac3-070) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/warcry-defense-warden.generated.ts";

export const WarcryDefenseWarden = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Obstruct: You may switch this Clash card's attack and defense until end of turn.",
      trigger: { event: "obstructDeclared" },
      condition: { type: "isObstructor" },
      optional: true,
      effects: [{ type: "switchStats", target: { type: "self" }, duration: "endOfTurn" }],
    },
    {
      kind: "static",
      text: "This card can't be dealt non-clash damage.",
      preventDamage: {
        target: {
          type: "self",
        },
        damageType: "non-clash",
      },
    },
  ],
});
