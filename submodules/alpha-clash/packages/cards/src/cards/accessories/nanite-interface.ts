import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/nanite-interface.generated.ts";
export const NaniteInterface = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever a friendly Rogue Clash attacks, you may pay U to put a Bounty Counter on target opposing Clash.",
      trigger: { event: "attackDeclared" },
      observer: { controller: "friendly", cardTypes: ["clash"], affiliations: ["rogue"] },
      optional: true,
      cost: { kind: "resources", cost: { total: 1, pips: { blue: 1 } } },
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", controller: "opponent", cardTypes: ["clash"], zones: ["clash"] },
          effects: [
            {
              type: "addCounters",
              target: {
                type: "card",
                controller: "opponent",
                cardTypes: ["clash"],
                zones: ["clash"],
                chosen: true,
              },
              counter: "bounty",
              amount: 1,
            },
          ],
        },
      ],
    },
  ],
});
