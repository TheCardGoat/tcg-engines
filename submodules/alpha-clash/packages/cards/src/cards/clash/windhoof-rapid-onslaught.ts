//
// Windhoof, Rapid Onslaught (ac-ac7-092) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/windhoof-rapid-onslaught.generated.ts";

export const WindhoofRapidOnslaught = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "While this has a Tempered Weapon attached, this card gets Superspeed.",
      condition: { type: "hasAttachedWeapon", counter: "temper" },
      grantKeyword: { target: { type: "self" }, keyword: "superspeed" },
    },
    //
    // "Trigger - Victory: Temper target Weapon you control." — the Weapon
    // is chosen when the Victory trigger resolves (rule 113.6); attached
    // Weapons live in the Clash Zone, set ones in the Accessory Zone, so
    // the selector has no zone filter.
    {
      kind: "triggered",
      text: "Trigger - Victory: Temper target Weapon you control.",
      trigger: { event: "victory" },
      optional: true,
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
          },
          prompt: "Temper target Weapon you control",
          effects: [
            {
              type: "addCounters",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["accessory"],
                subtypes: ["weapon"],
                chosen: true,
              },
              counter: "temper",
              amount: 1,
            },
          ],
        },
      ],
    },
  ],
});
