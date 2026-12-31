import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sinai-devising-strategy.generated.ts";
const target = {
  type: "card",
  zones: ["clash", "contender"],
  controller: "friendly",
  affiliations: ["alpha-hunter"],
  hasTokenWeapon: true,
} as const;
export const SinaiDevisingStrategy = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Friendly Alpha Hunters with token Weapons get +1/+0 and may pass a Weapon on Defeat.",
      statMod: { target, attack: 1 },
      grantAbility: {
        target,
        ability: {
          kind: "triggered",
          text: "Trigger - Defeat: You may pass one attached Weapon to another friendly Clash card.",
          trigger: { event: "defeated" },
          effects: [
            {
              type: "optionalAttach",
              weapon: {
                type: "card",
                zones: ["clash"],
                cardTypes: ["accessory"],
                subtypes: ["weapon"],
                attachedTo: { type: "source" },
              },
              host: {
                type: "card",
                zones: ["clash"],
                cardTypes: ["clash"],
                controller: "friendly",
                excludeSelf: true,
              },
            },
          ],
        },
      },
    },
  ],
});
