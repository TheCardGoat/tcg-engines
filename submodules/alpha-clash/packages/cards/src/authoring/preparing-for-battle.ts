import type { AcClashRules } from "@tcg/alpha-clash-types";
// CR 8.0 Appendix B's Moxie entry refers to the AC6-180 errata reprint.
// The matching names and cost on the two English faces identify AC1-004.
export const preparingForBattle: AcClashRules = {
  abilities: [
    {
      kind: "triggered",
      text: "If you control a Weapon, you may draw a card.",
      trigger: { event: "enterPlay" },
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash", "accessory"],
          cardTypes: ["accessory"],
          subtypes: ["weapon", "contender-weapon"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      recheckConditionOnResolution: true,
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
