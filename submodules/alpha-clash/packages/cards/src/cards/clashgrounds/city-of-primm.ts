import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/city-of-primm.generated.ts";

export const CityOfPrimm = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Engage a friendly Weapon. If you do, draw two and discard one.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            zones: ["clash", "accessory"],
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon", "contender-weapon"],
            status: "ready",
          },
          min: 1,
          max: 1,
          then: [
            {
              type: "engage",
              target: { type: "selected" },
              thenIfEngaged: [
                { type: "draw", controller: "friendly", amount: 2 },
                { type: "discard", controller: "friendly", amount: 1 },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "Cards with a Weapon attached get +1/+0.",
      statMod: {
        target: { type: "card", zones: ["clash", "contender"], hasAttachedWeapon: true },
        attack: 1,
      },
    },
  ],
});
