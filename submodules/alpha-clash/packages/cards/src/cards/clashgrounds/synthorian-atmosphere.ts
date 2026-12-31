import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/synthorian-atmosphere.generated.ts";

export const SynthorianAtmosphere = defineCard(acPrintedCard, {
  deckRestrictions: [{ planets: ["Synthoria"] }],
  abilities: [
    {
      kind: "static",
      text: "Weapon attach and Graft costs cost G less.",
      graftReduction: { color: "green", amount: 1 },
      attachCostReduction: { color: "green", amount: 1 },
    },
    {
      kind: "static",
      text: "Weapon attach and Graft costs cost U less.",
      graftReduction: { color: "blue", amount: 1 },
      attachCostReduction: { color: "blue", amount: 1 },
    },
    {
      kind: "static",
      text: "Your Synthorian tokens get +2/+0 on Obstruct.",
      grantAbility: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          tokenOnly: true,
          exactNames: ["Synthorian"],
        },
        ability: {
          kind: "triggered",
          text: "Trigger - Obstruct: This gets +2/+0 until end of turn.",
          trigger: { event: "obstructDeclared" },
          condition: { type: "isObstructor" },
          effects: [
            { type: "modifyStats", target: { type: "self" }, attack: 2, duration: "endOfTurn" },
          ],
        },
      },
    },
    {
      kind: "triggered",
      text: "Draw once a turn when your Contender flips.",
      trigger: { event: "contenderFlipped" },
      observer: { controller: "friendly" },
      oncePerTurn: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
