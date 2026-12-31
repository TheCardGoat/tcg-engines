import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare-luminous-agent.generated.ts";
import { NOVA_TOKEN, NOVA_TOKEN_NAMES } from "../../authoring/tokens.ts";
export const FlareLuminousAgent = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: You may pay R to create one red Nova Relic Accessory token.",
      trigger: { event: "attackDeclared" },
      optional: true,
      cost: { kind: "resources", cost: { total: 1, pips: { red: 1 } } },
      effects: [
        {
          type: "createTokens",
          token: NOVA_TOKEN,
          amount: 1,
        },
      ],
    },
    {
      kind: "activated",
      text: "Once per turn, during your Primary Phase, pay R and send a friendly Nova token to deal one damage to your Contender, then two to target Contender or Clash.",
      phase: "primary",
      oncePerTurn: true,
      cost: { kind: "resources", cost: { total: 1, pips: { red: 1 } } },
      sendCost: {
        amount: 1,
        target: {
          type: "card",
          controller: "friendly",
          tokenOnly: true,
          exactNames: NOVA_TOKEN_NAMES,
          zones: ["accessory", "clash"],
        },
      },
      effects: [
        {
          type: "dealDamage",
          target: { type: "contender", controller: "friendly" },
          amount: 1,
          damageType: "non-clash",
        },
        {
          type: "dealDamage",
          target: { type: "contenderOrClash", chosen: true },
          amount: 2,
          damageType: "non-clash",
        },
      ],
    },
  ],
});
