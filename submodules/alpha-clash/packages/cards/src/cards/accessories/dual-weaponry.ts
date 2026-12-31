//
// Dual Weaponry (ac-vtd1-011-p-black) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/dual-weaponry.generated.ts";

export const DualWeaponry = defineCard(acPrintedCard, {
  deckRestrictions: [{ characterNames: ["Death", "Clarity"] }],
  attachRestriction: {
    text: "Attach to Death or Clarity.",
    host: { type: "card", zones: ["contender"], characterNames: ["Death", "Clarity"] },
  },
  conditionalAttachCost: { portalDiscount: "black" },
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "hostBeforeClashDamage" },
      text: "Before damage you may move this Weapon to another combatant.",
      effects: [
        {
          type: "optionalAttach",
          transferInClash: true,
          weapon: { type: "source" },
          host: {
            type: "card",
            zones: ["contender", "clash"],
            cardTypes: ["clash", "contender"],
            excludeSourceHost: true,
            attackingOrDefending: true,
          },
        },
      ],
    },
    {
      kind: "static",
      condition: { type: "hostControlledBy", controller: "opponent" },
      text: "An opposing host may attach another Weapon, gets -0/-2, and must send Dual Weaponry and detach its Weapons at end of turn.",
      additionalWeaponAttachments: 1,
      statMod: { target: { type: "self" }, defense: -2 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "endOfTurn" },
          text: "Send an attached Dual Weaponry to Oblivion, then detach all Weapons.",
          effects: [
            {
              type: "selectCards",
              target: {
                type: "card",
                zones: ["clash", "accessory"],
                exactNames: ["Dual Weaponry"],
                attachedTo: { type: "self" },
              },
              min: 1,
              max: 1,
              then: [
                { type: "sendToOblivion", target: { type: "selected" } },
                { type: "detach", target: { type: "self" }, attachedWeapons: true },
              ],
            },
          ],
        },
      },
    },
  ],
});
