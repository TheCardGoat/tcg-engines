//
// Titan's Grip (ac-sotv-025) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/titan-s-grip.generated.ts";

export const TitanSGrip = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Attach to Conquest.",
    host: { type: "card", zones: ["contender"], characterName: "Conquest" },
  },
  abilities: [
    {
      kind: "static",
      text: "The host gets +1/+1, must attack if able and can attach one more Contender Weapon.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
      mustAttack: { type: "self" },
      additionalWeaponAttachments: 1,
    },
    {
      kind: "static",
      text: "Give the host a Challenge trigger.",
      condition: { type: "selfAttached" },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "dealtClashDamageToContender" },
          text: "Ready this card. It cannot attack Contenders this turn.",
          effects: [
            { type: "ready", target: { type: "self" } },
            {
              type: "preventAttacking",
              target: { type: "self" },
              againstContendersOnly: true,
              duration: "endOfTurn",
            },
          ],
        },
      },
    },
    {
      kind: "static",
      text: "Give the host a Victory trigger.",
      condition: { type: "selfAttached" },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "victory" },
          text: "Draw, give target Conquest Clash +1/+1 until your next turn and detach Titan's Grip.",
          effects: [
            { type: "draw", controller: "friendly", amount: 1 },
            {
              type: "modifyStats",
              target: {
                type: "declared",
                index: 0,
                selector: {
                  type: "card",
                  zones: ["clash"],
                  cardTypes: ["clash"],
                  characterName: "Conquest",
                  chosen: true,
                },
              },
              attack: 1,
              defense: 1,
              duration: "startOfGrantedNextTurn",
            },
            { type: "detach", target: { type: "bound", binding: "grantingCard" } },
          ],
        },
      },
    },
  ],
});
