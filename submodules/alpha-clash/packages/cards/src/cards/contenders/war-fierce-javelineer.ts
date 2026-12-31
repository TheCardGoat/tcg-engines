import { ourMinions, warMinion } from "../../authoring/war.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/war-fierce-javelineer.generated.ts";

const armed = { type: "hasAttachedWeapon", nameIncludes: "Javelin" } as const;
export const WarFierceJavelineer = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Attack. Create a War Minion if you have a Javelin attached.",
      healthThreshold: 25,
      trigger: { event: "attackDeclared" },
      condition: armed,
      recheckConditionOnResolution: true,
      effects: [{ type: "createTokens", token: warMinion, amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Once per turn, when you detach a Weapon from this Contender, you may draw a card.",
      trigger: { event: "detached" },
      healthThreshold: 25,
      oncePerTurn: true,
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "At the start of your turn, if you have a Javelin attached, your War Minions get +1/+1 until end of turn.",
      healthThreshold: 10,
      trigger: { event: "startOfTurn" },
      condition: armed,
      recheckConditionOnResolution: true,
      effects: [
        { type: "modifyStats", target: ourMinions, attack: 1, defense: 1, duration: "endOfTurn" },
      ],
    },
  ],
});
