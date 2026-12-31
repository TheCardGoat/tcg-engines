import { graft, merge } from "../../authoring/synthoria.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/amalgamight-adapting.generated.ts";

export const AmalgamightAdapting = defineCard(acPrintedCard, {
  keywordValues: { merge: 5 },
  alternateCost: merge(5),
  abilities: [
    graft("blue", "green"),
    {
      kind: "static",
      text: "Each of your Synthoria Clash cards has an extra Weapon slot.",
      clashWeaponLimit: 2,
      clashWeaponLimitTarget: {
        type: "card",
        zones: ["clash"],
        controller: "friendly",
        cardTypes: ["clash"],
        planets: ["Synthoria"],
      },
    },
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "The holder may detach another Weapon it controls when attacking.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Trigger - Attack: You may detach another attached Weapon you control.",
          trigger: { event: "attackDeclared" },
          effects: [
            {
              type: "selectCards",
              target: {
                type: "card",
                zones: ["clash", "accessory"],
                controller: "friendly",
                cardTypes: ["accessory"],
                subtypes: ["weapon", "contender-weapon"],
                attached: true,
                excludeBinding: "grantingCard",
              },
              min: 0,
              max: 1,
              then: [{ type: "detach", target: { type: "selected" } }],
            },
          ],
        },
      },
    },
  ],
});
