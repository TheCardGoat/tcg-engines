//
// An Accelerator of Sorts (ac-ac5-112) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/an-accelerator-of-sorts.generated.ts";

export const AnAcceleratorOfSorts = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Attach to Alpha Aster only.",
    host: { type: "card", cardTypes: ["contender"], nameIncludes: "Alpha Aster" },
  },

  abilities: [
    {
      kind: "static",
      text: "Engage the attached Accelerator to move a friendly Alpha or Harbinger to resources. You may replace it from hand.",
      condition: { type: "selfAttached" },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "activated",
          phase: "primary",
          text: "Engage the attached Accelerator to move a friendly Alpha or Harbinger to resources. You may replace it from hand.",
          oncePerTurn: true,
          cost: {
            kind: "engage",
            target: {
              type: "card",
              zones: ["accessory"],
              cardTypes: ["accessory"],
              attachedTo: { type: "source" },
              nameIncludes: "An Accelerator of Sorts",
              status: "ready",
            },
          },
          effects: [
            {
              type: "bindTarget",
              binding: "donor",
              target: {
                type: "card",
                zones: ["clash"],
                controller: "friendly",
                cardTypes: ["clash"],
                affiliations: ["alpha", "harbinger"],
                chosen: true,
              },
            },
            {
              type: "tutor",
              target: { type: "bound", binding: "donor" },
              controller: "friendly",
              destination: "resource",
              enterEngaged: true,
            },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "selectCards",
                  target: {
                    type: "card",
                    controller: "friendly",
                    zones: ["hand"],
                    cardTypes: ["clash"],
                    affiliations: ["alpha", "harbinger"],
                    costAtMostBinding: "donor",
                    excludeKeywords: ["unrivaled"],
                  },
                  min: 0,
                  max: 1,
                  then: [
                    { type: "revealCards", target: { type: "selected", zones: ["hand"] } },
                    {
                      type: "tutor",
                      controller: "friendly",
                      target: { type: "selected", zones: ["hand"] },
                      destination: "clash",
                      afterEntering: [
                        {
                          type: "gainKeyword",
                          target: { type: "selected", zones: ["clash"] },
                          keyword: "observant",
                          duration: "endOfTurn",
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
