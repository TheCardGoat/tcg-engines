import { ourRelics } from "../../authoring/nexus.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/syndicate-member-intergalactic-politician.generated.ts";

const relics = { type: "count", target: { ...ourRelics, nonToken: true } } as const;
export const SyndicateMemberIntergalacticPolitician = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["savior"] }],
  abilities: [
    {
      kind: "static",
      text: "Get +1/+1 per non-token Relic you control.",
      statMod: { target: { type: "self" }, attack: relics, defense: relics },
    },
    {
      kind: "triggered",
      trigger: { event: "attackDeclared" },
      condition: { type: "isAttacker" },
      text: "Attack: Put target Clash card with no more defense than this card on the bottom of the deck.",
      effects: [
        {
          type: "returnToDeckBottom",
          target: {
            type: "card",
            zones: ["clash"],
            cardTypes: ["clash"],
            defenseAtMostSourceDefense: true,
            chosen: true,
          },
        },
      ],
    },
  ],
});
