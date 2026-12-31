//
// Death Blades (ac-ac5-028) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/death-blades.generated.ts";

export const DeathBlades = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only Clarity or Death.",
    host: { type: "card", zones: ["contender"], characterNames: ["Clarity", "Death"] },
  },
  abilities: [
    {
      kind: "static",
      condition: { type: "hostColor", color: "black" },
      text: "Give a black host an Attack trigger.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Engage an attached Weapon to gain Necrotic this turn.",
          trigger: { event: "attackDeclared" },
          effects: [
            {
              type: "selectCards",
              target: {
                type: "card",
                zones: ["accessory", "clash"],
                subtypes: ["weapon", "contender-weapon"],
                status: "ready",
                attachedTo: { type: "self" },
              },
              min: 1,
              max: 1,
              then: [
                {
                  type: "engage",
                  target: { type: "selected" },
                  thenIfEngaged: [
                    {
                      type: "gainKeyword",
                      keyword: "necrotic",
                      target: { type: "self" },
                      duration: "endOfTurn",
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
    },
    {
      kind: "static",
      condition: { type: "hostColor", color: "white" },
      text: "Grant the white host a Primary Phase ability.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "activated",
          text: "Engage Death Blades. You may send target friendly Clash of cost five or less to Oblivion and gain its cost in health.",
          cost: { kind: "engage", target: { type: "bound", binding: "grantingCard" } },
          effects: [
            {
              type: "sendToOblivion",
              target: {
                type: "declared",
                index: 0,
                optional: true,
                selector: {
                  type: "card",
                  zones: ["clash"],
                  controller: "friendly",
                  cardTypes: ["clash"],
                  costAtMost: 5,
                  chosen: true,
                },
              },
            },
            {
              type: "gainHealth",
              controller: "friendly",
              amount: { type: "movedResourceCostTotal" },
            },
          ],
        },
      },
    },
  ],
});
