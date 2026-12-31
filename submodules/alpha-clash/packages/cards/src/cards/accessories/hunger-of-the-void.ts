//
// Hunger of the Void (ac-ac7-030) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/hunger-of-the-void.generated.ts";

export const HungerOfTheVoid = defineCard(acPrintedCard, {
  keywords: ["exclusive", "safeguard", "consume"],
  effectAttachOnly: true,
  attachRestriction: {
    text: "Only a non-token Clash card.",
    host: { type: "card", zones: ["clash"], cardTypes: ["clash"], nonToken: true },
  },
  abilities: [
    { kind: "static", text: "This cannot leave play.", cannotLeavePlay: true },
    // The gallery supplies the full Consume reminder on AC7-030 and PT25-003.
    {
      kind: "triggered",
      text: "Consume. Attach this to a friendly Clash card. It cannot change hosts this turn.",
      trigger: { event: "startOfTurn" },
      effects: [
        {
          type: "optionalAttach",
          required: true,
          weapon: { type: "source" },
          host: {
            type: "card",
            controller: "friendly",
            zones: ["clash"],
            cardTypes: ["clash"],
            nonToken: true,
          },
          then: [
            {
              type: "preventAttachment",
              target: { type: "source" },
              hostTypes: ["clash"],
              exceptCurrentHost: true,
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Give the attached card +1/+0 and Torment.",
      statMod: { target: { type: "self" }, attack: 1 },
      grantKeyword: { target: { type: "self" }, keyword: "torment" },
    },
    {
      kind: "triggered",
      trigger: { event: "endOfTurn", eachPlayer: true },
      condition: { type: "selfAttached" },
      recheckConditionOnResolution: true,
      text: "Lose two health and detach this, or banish the host.",
      effects: [
        {
          type: "chooseOne",
          duringResolution: true,
          options: [
            {
              label: "Lose two health and detach",
              effects: [
                { type: "loseHealth", controller: "friendly", amount: 2 },
                { type: "detach", target: { type: "source" } },
              ],
            },
            {
              label: "Banish attached card",
              effects: [{ type: "banish", target: { type: "self" } }],
            },
          ],
        },
      ],
    },
  ],
});
