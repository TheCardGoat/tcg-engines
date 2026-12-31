//
// Warcry, Faithful Protector (ac-st3-007) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/warcry-faithful-protector.generated.ts";

// CR 8 Appendix C requires a ready, unexhausted Protector.
export const WarcryFaithfulProtector = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "Your engaged Clash cards get +0/+1.",
      statMod: {
        target: { type: "card", controller: "friendly", cardTypes: ["clash"], status: "engaged" },
        defense: 1,
      },
    },
    {
      kind: "activated",
      text: "Engage and exhaust this card. Prevent clash damage from the attacking Clash this turn. Reduce its stats by its initial cost through your next turn.",
      counter: "attack",
      cost: { kind: "exhaust", engage: true, target: { type: "self" } },
      effects: [
        {
          type: "bindTarget",
          binding: "attacker",
          target: {
            type: "card",
            attacking: true,
            chosen: true,
            zones: ["clash"],
            cardTypes: ["clash"],
            controller: "opponent",
          },
        },
        {
          type: "preventClashDamage",
          target: { type: "bound", binding: "attacker" },
          duration: "endOfTurn",
        },
        {
          type: "modifyStats",
          target: { type: "bound", binding: "attacker" },
          attack: { type: "targetPrintedCost" },
          defense: { type: "targetPrintedCost" },
          duration: "endOfGrantedNextTurn",
        },
      ],
    },
  ],
});
