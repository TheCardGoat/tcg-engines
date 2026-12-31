//
// Windhoof, Bowmaster (ac-ac6-084) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/windhoof-bowmaster.generated.ts";

export const WindhoofBowmaster = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may send this card to Oblivion. If you do, search your deck for a [Bow of a Thousand Truths] or a [Zephyrstrike] and put it into play.",
      trigger: { event: "attackDeclared" },
      condition: { type: "isChallenging" },
      optional: true,
      effects: [
        { type: "sendToOblivion", target: { type: "source" } },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "chooseOne",
              prompt: "Search for a Weapon (you may find no card)",
              options: [
                {
                  label: "Find a matching Weapon",
                  effects: [
                    {
                      type: "chooseTarget",
                      target: {
                        type: "card",
                        controller: "friendly",
                        zones: ["deck"],
                        cardTypes: ["accessory"],
                        names: ["Bow of a Thousand Truths", "Zephyrstrike"],
                      },
                      effects: [
                        {
                          type: "tutor",
                          controller: "friendly",
                          target: {
                            type: "card",
                            controller: "friendly",
                            zones: ["deck"],
                            cardTypes: ["accessory"],
                            names: ["Bow of a Thousand Truths", "Zephyrstrike"],
                            chosen: true,
                          },
                          destination: "accessoryZone",
                        },
                      ],
                    },
                  ],
                },
                { label: "Find no card", effects: [] },
              ],
            },
          ],
        },
      ],
    },
  ],
});
