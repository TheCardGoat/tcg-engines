import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/doomcaster-s-helmet.generated.ts";

export const DoomcasterSHelmet = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  deckRestrictions: [{ characterNames: ["Doomcaster"] }],
  conditionalAttachCost: {
    reduction: {
      color: "red",
      times: 2,
      target: { type: "card", zones: ["clashground"], controller: "friendly", limit: 1 },
    },
  },
  abilities: [
    {
      kind: "static",
      text: "Attached card gets +0/+1 and can attach an additional Weapon.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, defense: 1 },
      additionalWeaponAttachments: 1,
    },
    {
      kind: "static",
      text: "Conquer: While attached increase friendly Brutal values by one.",
      condition: {
        type: "allOf",
        conditions: [
          { type: "selfAttached" },
          {
            type: "cardCount",
            target: {
              type: "card",
              zones: ["clashground"],
              controller: "friendly",
              cardTypes: ["clashground"],
            },
            comparison: { operator: "gte", value: 1 },
          },
        ],
      },
      increaseFriendlyBrutal: 1,
    },
  ],
});
