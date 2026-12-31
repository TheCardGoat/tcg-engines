//
// Magnate, the Tyrant (ac-ac1-p01) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import type { AcTarget } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-the-tyrant.generated.ts";

const accessoryTarget = {
  type: "card",
  cardTypes: ["accessory"],
  chosen: true,
} as const satisfies AcTarget;

export const MagnateTheTyrant = defineCard(acPrintedCard, {
  keywords: ["exclusive", "flight"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may send target Accessory to Oblivion. If you do, then all other (Alpha symbol) Clash cards you control get +1/+0 until end of turn.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "optional",
          prompt: "Send the declared Accessory to Oblivion?",
          moveRequirement: { target: accessoryTarget, destination: "sendOblivion" },
          effects: [
            {
              type: "effectGroup",
              effects: [
                { type: "sendToOblivion", target: accessoryTarget },
                {
                  type: "conditional",
                  condition: { type: "movedCountAtLeast", value: 1 },
                  then: [
                    {
                      type: "modifyStats",
                      target: {
                        type: "card",
                        controller: "friendly",
                        cardTypes: ["clash"],
                        affiliations: ["alpha"],
                        excludeSelf: true,
                      },
                      attack: 1,
                      duration: "endOfTurn",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
