//
// Rizlac, Ferocious Threat (ac-ac3-013) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/rizlac-ferocious-threat.generated.ts";

export const RizlacFerociousThreat = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      phase: "primary",
      text: "During your Primary Phase, you may discard this card. If you do, activate the Portal.",
      cost: { kind: "discardSelf" },
      effects: [{ type: "activatePortal" }],
    },
    {
      kind: "activated",
      phase: "primary",
      text: "During your Primary Phase, you may pay BB. If you do, put this card into play from your Oblivion.",
      activation: "oblivion",
      cost: { kind: "resources", cost: { total: 2, pips: { black: 2 } } },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: { type: "source" },
          destination: "clash",
        },
        { type: "banishOnLeave", target: { type: "source" } },
      ],
    },
  ],
});
