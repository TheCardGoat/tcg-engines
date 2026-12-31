//
// Solar Mace (ac-ac6-095) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/solar-mace.generated.ts";

export const SolarMace = defineCard(acPrintedCard, {
  cannotPutIntoPlay: true,
  deckRestrictions: [{ symbols: ["savior"] }],
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Give the host +4/+0, Breakthrough and a Challenge trigger.",
      statMod: { target: { type: "self" }, attack: 4 },
      grantKeyword: { target: { type: "self" }, keyword: "breakthrough" },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "dealtClashDamageToContender" },
          text: "Detach an attached Solar Mace and gain four health.",
          effects: [
            {
              type: "selectCards",
              target: {
                type: "card",
                zones: ["clash"],
                cardTypes: ["accessory"],
                exactNames: ["Solar Mace"],
                attachedTo: { type: "self" },
              },
              min: 1,
              max: 1,
              then: [{ type: "detach", target: { type: "selected", zones: ["clash"] } }],
            },
            { type: "gainHealth", controller: "friendly", amount: 4 },
          ],
        },
      },
    },
  ],
});
