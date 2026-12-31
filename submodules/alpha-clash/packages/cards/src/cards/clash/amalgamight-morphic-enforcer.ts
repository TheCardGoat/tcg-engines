import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/amalgamight-morphic-enforcer.generated.ts";
const others = {
  type: "card",
  zones: ["clash", "contender", "accessory"],
  controller: "friendly",
  characterName: "Amalgamight",
  excludeSelf: true,
} as const;
const allies = {
  type: "card",
  zones: ["clash", "contender", "accessory"],
  controller: "friendly",
  characterName: "Harmonisworn",
} as const;
export const AmalgamightMorphicEnforcer = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "Other Amalgamights get +0/+1 and Safeguard.",
      statMod: { target: others, defense: 1 },
      grantKeyword: { target: others, keyword: "safeguard" },
    },
    {
      kind: "static",
      text: "Friendly Harmonisworn get +1/+0 and Brutal 1.",
      statMod: { target: allies, attack: 1 },
      grantKeyword: { target: allies, keyword: "brutal", value: 1 },
    },
  ],
});
