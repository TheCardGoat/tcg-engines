import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/improvised-weapon.generated.ts";

export const ImprovisedWeapon = defineCard(acPrintedCard, {
  effectAttachOnly: true,
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Attach to an opposing Clash card and give its controller this Weapon.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "attach",
          weapon: { type: "source", zones: ["accessory"] },
          host: {
            type: "declared",
            index: 0,
            selector: {
              type: "card",
              zones: ["clash"],
              controller: "opponent",
              cardTypes: ["clash"],
            },
          },
          then: [{ type: "takeControl", recipient: "opponent", target: { type: "source" } }],
        },
      ],
    },
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Attached card gets +1/-1 and gains a Challenge effect.",
      statMod: { target: { type: "self" }, attack: 1, defense: -1 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "dealtClashDamageToContender" },
          text: "Trigger - Challenge: The defender draws, then you may send a Weapon attached to this.",
          effects: [
            { type: "draw", controller: "opponent", amount: 1 },
            {
              type: "selectCards",
              target: {
                type: "card",
                zones: ["clash"],
                cardTypes: ["accessory"],
                subtypes: ["weapon"],
                attachedTo: { type: "self" },
              },
              moveRequirement: "sendOblivion",
              min: 0,
              max: 1,
              then: [{ type: "sendToOblivion", target: { type: "selected" } }],
            },
          ],
        },
      },
    },
    {
      kind: "triggered",
      text: "At the start of your turn, attach this to a friendly Clash card or lose one health.",
      trigger: { event: "startOfTurn" },
      condition: { type: "selfInZone", zone: "accessory" },
      recheckConditionOnResolution: true,
      effects: [
        {
          type: "optionalAttach",
          weapon: { type: "source", zones: ["accessory"] },
          host: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
          otherwise: [{ type: "loseHealth", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});
