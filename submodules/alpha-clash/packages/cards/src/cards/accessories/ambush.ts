import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/ambush.generated.ts";
const incoming = { type: "bound", binding: "incoming" } as const;
export const Ambush = defineCard(acPrintedCard, {
  effects: [
    {
      type: "bindTarget",
      binding: "incoming",
      controllerBinding: "caster",
      target: { type: "card", zones: ["standby"], controller: "any", chosen: true },
    },
    {
      type: "selectCards",
      target: {
        type: "card",
        zones: ["oblivion"],
        controller: "friendly",
        cardTypes: ["clash"],
        costAtMostBinding: "incoming",
      },
      min: 1,
      max: 1,
      then: [
        {
          type: "conditional",
          condition: { type: "selectedCardType", cardType: "clash" },
          then: [
            {
              type: "playerChoice",
              controller: "any",
              controllerBinding: "caster",
              effects: [
                {
                  type: "chooseOne",
                  prompt: "Send your card in Standby to Oblivion?",
                  options: [
                    {
                      label: "Send the card to Oblivion",
                      moveRequirement: { target: incoming, destination: "sendOblivion" },
                      effects: [{ type: "sendToOblivion", target: incoming }],
                    },
                    { label: "Keep it in Standby", effects: [] },
                  ],
                },
              ],
            },
            {
              type: "conditional",
              condition: { type: "boundCardInZone", binding: "incoming", zone: "standby" },
              then: [
                {
                  type: "tutor",
                  target: { type: "selected", zones: ["oblivion"] },
                  controller: "friendly",
                  destination: "clash",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
