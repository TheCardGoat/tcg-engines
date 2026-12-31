//
// Khagan, the Dragon VIP Promo (ac-vip-003) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import type { AcTarget } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/khagan-the-dragon-vip-promo.generated.ts";

const clashTarget = {
  type: "card",
  controller: "any",
  cardTypes: ["clash"],
  chosen: true,
} as const satisfies AcTarget;

export const KhaganTheDragonVipPromo = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [
    {
      kind: "triggered",
      text: "You may send target Clash card to Oblivion.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "optional",
          prompt: "Send the declared Clash card to Oblivion?",
          moveRequirement: { target: clashTarget, destination: "sendOblivion" },
          effects: [{ type: "sendToOblivion", target: clashTarget }],
        },
      ],
    },
  ],
});
