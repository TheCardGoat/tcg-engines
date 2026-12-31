//
// Bone Armor (ac-ac2-019) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/bone-armor.generated.ts";

export const BoneArmor = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "This card can only be attached to a [Death] Clash card.",
    host: { type: "card", cardTypes: ["clash"], characterName: "Death" },
  },
  abilities: [
    {
      kind: "triggered",
      text: "Send another target Clash card you control to Oblivion.",
      trigger: {
        event: "attached",
      },
      condition: { type: "hostControlledBy", controller: "friendly" },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            chosen: true,
            excludeSourceHost: true,
          },
        },
      ],
    },
    {
      kind: "static",
      text: "Attached Clash card gets Flight.",
      grantKeyword: {
        target: {
          type: "self",
        },
        keyword: "flight",
      },
    },
    {
      kind: "static",
      text: "Attached Clash card gets Necrotic.",
      grantKeyword: {
        target: {
          type: "self",
        },
        keyword: "necrotic",
      },
    },
  ],
});
