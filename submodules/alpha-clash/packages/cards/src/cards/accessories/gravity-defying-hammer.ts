import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/gravity-defying-hammer.generated.ts";
const clash = { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true } as const;
export const GravityDefyingHammer = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  attachRestriction: {
    text: "Only Conquest.",
    host: { type: "card", zones: ["contender"], characterName: "Conquest" },
  },
  conditionalAttachCost: { perVictoryTrigger: { color: "white", amount: 2 } },
  abilities: [
    {
      kind: "triggered",
      text: "Engage up to two different target Clash cards.",
      trigger: { event: "enterPlay" },
      distinctTargets: true,
      effects: [
        { type: "engage", target: { type: "declared", index: 0, optional: true, selector: clash } },
        { type: "engage", target: { type: "declared", index: 1, optional: true, selector: clash } },
      ],
    },
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Give the host +2/+0.",
      statMod: { target: { type: "self" }, attack: 2 },
    },
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Conquest cards get Undisputed.",
      grantKeyword: {
        keyword: "undisputed",
        target: { type: "card", zones: ["contender", "clash"], characterName: "Conquest" },
      },
    },
    ...(["flight", "interception", "superspeed"] as const).map((keyword) => ({
      kind: "static" as const,
      condition: { type: "selfAttached" as const },
      text: "Opposing cards lose and cannot gain " + keyword + ".",
      stripKeyword: { keyword, target: { type: "card" as const, controller: "opponent" as const } },
    })),
    {
      kind: "activated",
      counter: "attack",
      text: "Engage to exhaust target attacking Clash card.",
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "exhaust",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            attacking: true,
            chosen: true,
          },
        },
      ],
    },
  ],
});
