import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/windhoof-relentless-breakout.generated.ts";

export const WindhoofRelentlessBreakout = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  abilities: [
    {
      kind: "static",
      text: "Opposing effects targeting this card or its attachments cost one more.",
      opposingTargetSurcharge: 1,
    },
    {
      kind: "static",
      text: "This card can attach one additional Weapon.",
      additionalWeaponAttachments: 1,
    },
    {
      kind: "triggered",
      trigger: { event: "victory" },
      text: "Victory. Temper a Weapon attached to Windhoof or attach target Weapon you control to this.",
      effects: [
        {
          type: "chooseOne",
          options: [
            {
              label: "Temper a Weapon attached to Windhoof",
              effects: [
                {
                  type: "selectCards",
                  target: {
                    type: "card",
                    zones: ["clash", "accessory"],
                    cardTypes: ["accessory"],
                    subtypes: ["weapon", "contender-weapon"],
                    attachedTo: { type: "card", characterName: "Windhoof" },
                  },
                  min: 0,
                  max: 1,
                  then: [
                    {
                      type: "addCounters",
                      target: { type: "selected" },
                      amount: 1,
                      counter: "temper",
                    },
                  ],
                },
              ],
            },
            {
              label: "Attach target Weapon you control",
              effects: [
                {
                  type: "attach",
                  weapon: {
                    type: "card",
                    chosen: true,
                    controller: "friendly",
                    zones: ["clash", "accessory"],
                    cardTypes: ["accessory"],
                    subtypes: ["weapon", "contender-weapon"],
                  },
                  host: { type: "source" },
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "While this has a Tempered Weapon attached, it gets Superspeed.",
      condition: { type: "hasAttachedWeapon", counter: "temper" },
      grantKeyword: { target: { type: "self" }, keyword: "superspeed" },
    },
  ],
});
