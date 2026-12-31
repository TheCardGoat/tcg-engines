import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/moxie-iron-valkryie.generated.ts";

import { BADGE_TOKEN } from "../../authoring/tokens.ts";
const control = (characterName: string) =>
  ({
    type: "cardCount",
    target: {
      type: "card",
      controller: "friendly",
      zones: ["contender", "clash"],
      cardTypes: ["contender", "clash"],
      characterName,
    },
    comparison: { operator: "gte", value: 1 },
  }) as const;

export const MoxieIronValkryie = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "May create a Badge with Edwards.",
      condition: control("Edwards"),
      optional: true,
      effects: [{ type: "createTokens", token: BADGE_TOKEN, amount: 1, controller: "friendly" }],
    },
    {
      kind: "triggered",
      trigger: { event: "attackDeclared" },
      text: "May attach a Badge for free with Webber.",
      condition: control("Webber"),
      effects: [
        {
          type: "optionalAttach",
          weapon: {
            type: "card",
            controller: "friendly",
            zones: ["accessory"],
            exactNames: ["Badge"],
            tokenOnly: true,
            unattached: true,
          },
          host: { type: "source" },
        },
      ],
    },
  ],
});
