import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight-recovering.generated.ts";
export const ShadowlightRecovering = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Attack: Other friendly Alpha Clash cards get Recover 1 until turn end.",
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "gainKeyword",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["clash"],
            affiliations: ["alpha"],
            excludeSelf: true,
          },
          keyword: "recover",
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
