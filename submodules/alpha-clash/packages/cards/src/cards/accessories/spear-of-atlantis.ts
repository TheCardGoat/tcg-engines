//
// Spear of Atlantis (ac-ac7-031) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/spear-of-atlantis.generated.ts";

export const SpearOfAtlantis = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only Alpha.",
    host: { type: "card", zones: ["clash"], cardTypes: ["clash"], affiliations: ["alpha"] },
  },
  abilities: [
    {
      kind: "static",
      text: "The host gets +1/+1.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
    },
    {
      kind: "static",
      text: "At Magnitude ten, the host retrieves a cheap Accessory on Challenge.",
      condition: {
        type: "allOf",
        conditions: [{ type: "selfAttached" }, { type: "magnitudeAtLeast", value: 10 }],
      },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Challenge. Put target Accessory costing up to two from any Oblivion into play under your control.",
          trigger: { event: "dealtClashDamageToContender" },
          effects: [
            {
              type: "tutor",
              target: {
                type: "declared",
                index: 0,
                selector: {
                  type: "card",
                  zones: ["oblivion"],
                  controller: "any",
                  cardTypes: ["accessory"],
                  costAtMost: 2,
                },
              },
              controller: "friendly",
              destination: "accessoryZone",
            },
          ],
        },
      },
    },
  ],
});
