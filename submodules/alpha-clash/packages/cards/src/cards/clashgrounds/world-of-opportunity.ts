import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/world-of-opportunity.generated.ts";

export const WorldOfOpportunity = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "Trigger - Enter: Attach a card with Graft or detach a Grafted Weapon.",
      effects: [
        {
          type: "chooseOne",
          options: [
            {
              label: "Attach with Graft",
              effects: [
                {
                  type: "attachGraft",
                  card: { type: "card", zones: ["clash"], cardTypes: ["clash"], hasGraft: true },
                },
              ],
            },
            {
              label: "Detach a Weapon with Graft",
              effects: [
                {
                  type: "selectCards",
                  target: {
                    type: "card",
                    zones: ["clash"],
                    cardTypes: ["accessory"],
                    subtypes: ["weapon"],
                    attached: true,
                    hasGraft: true,
                  },
                  min: 1,
                  max: 1,
                  then: [{ type: "detach", target: { type: "selected" } }],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "A Clash card with a Weapon attached has Shroud 1.",
      grantKeyword: {
        keyword: "shroud",
        value: 1,
        target: { type: "card", zones: ["clash"], cardTypes: ["clash"], hasAttachedWeapon: true },
      },
    },
    {
      kind: "static",
      text: "A Clash card with a Grafted Weapon attached has Shroud 2.",
      grantKeyword: {
        keyword: "shroud",
        value: 2,
        target: { type: "card", zones: ["clash"], cardTypes: ["clash"], hasGraftedWeapon: true },
      },
    },
    {
      kind: "activated",
      counter: "play",
      text: "Counter - Play: Engage to attach an unattached Weapon costing three or less.",
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "selectCards",
          min: 1,
          max: 1,
          target: {
            type: "card",
            zones: ["accessory"],
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            unattached: true,
            costAtMost: 3,
          },
          then: [
            {
              type: "attach",
              weapon: { type: "selected" },
              host: {
                type: "declared",
                index: 0,
                selector: {
                  type: "card",
                  zones: ["clash"],
                  controller: "friendly",
                  cardTypes: ["clash"],
                },
              },
            },
          ],
        },
      ],
    },
  ],
});
