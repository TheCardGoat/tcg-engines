//
// Fuel for the Flames (ac-ac7-169) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
const chosen = {
  type: "declared",
  index: 0,
  optional: true,
  selector: {
    type: "card",
    zones: ["clash", "accessory", "contender", "clashground", "resource"],
    controller: "friendly",
    chosen: true,
  },
} as const;
const sendFuel = {
  type: "sendToOblivion",
  target: { type: "bound", binding: "grantingCard" },
} as const;
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/fuel-for-the-flames.generated.ts";

export const FuelForTheFlames = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Give the host the Fuel for the Flames attack effect.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "attackDeclared" },
          text: "Target one card to remove up to three Counters, or omit the target to send up to three tokens.",
          effects: [
            {
              type: "conditional",
              condition: { type: "targetDeclared", index: 0 },
              then: [
                {
                  type: "removeCountersAmong",
                  min: 0,
                  max: 3,
                  target: chosen,
                  then: [
                    {
                      type: "modifyStats",
                      target: { type: "self" },
                      duration: "endOfTurn",
                      attack: { type: "countersRemovedCount" },
                    },
                    sendFuel,
                  ],
                },
              ],
              otherwise: [
                {
                  type: "selectCards",
                  target: {
                    type: "card",
                    zones: ["clash", "accessory", "resource", "clashground"],
                    controller: "friendly",
                    tokenOnly: true,
                  },
                  min: 0,
                  max: 3,
                  moveRequirement: "sendOblivion",
                  then: [
                    { type: "sendToOblivion", target: { type: "selected" } },
                    {
                      type: "conditional",
                      condition: { type: "movedCountAtLeast", value: 1 },
                      then: [
                        {
                          type: "modifyStats",
                          target: { type: "self" },
                          duration: "endOfTurn",
                          attack: { type: "movedCount" },
                        },
                        sendFuel,
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
