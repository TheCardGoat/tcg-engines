import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/clarity-s-spear.generated.ts";
export const ClaritySSpear = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only a Clarity Clash.",
    host: { type: "card", cardTypes: ["clash"], nameIncludes: "Clarity" },
  },
  abilities: [
    {
      kind: "static",
      text: "Attached Clash gets +1/+0.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1 },
    },
    {
      kind: "static",
      text: "Portal open: attached Clash gains Victory recovery.",
      condition: {
        type: "allOf",
        conditions: [{ type: "selfAttached" }, { type: "portal", open: true }],
      },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Victory: You may return target Clash of initial cost one or less from your Oblivion to hand.",
          trigger: { event: "victory" },
          optional: true,
          effects: [
            {
              type: "chooseTarget",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["oblivion"],
                costAtMost: 1,
              },
              effects: [
                {
                  type: "returnToHand",
                  target: {
                    type: "card",
                    controller: "friendly",
                    cardTypes: ["clash"],
                    zones: ["oblivion"],
                    costAtMost: 1,
                    chosen: true,
                  },
                },
              ],
            },
          ],
        },
      },
    },
    {
      kind: "static",
      text: "Portal closed: attached Clash gains Attack healing and foretelling.",
      condition: {
        type: "allOf",
        conditions: [{ type: "selfAttached" }, { type: "portal", open: false }],
      },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Attack: Your Contender gains two health, then foretell one.",
          trigger: { event: "attackDeclared" },
          effects: [
            { type: "gainHealth", controller: "friendly", amount: 2 },
            { type: "foretell", amount: 1 },
          ],
        },
      },
    },
  ],
});
