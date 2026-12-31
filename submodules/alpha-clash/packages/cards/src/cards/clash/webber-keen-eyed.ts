//
// Webber, Keen-Eyed (ac-ac3-017) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/webber-keen-eyed.generated.ts";

export const WebberKeenEyed = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "You may unattach a Weapon you control. If you do, this card gets +2/+2 until end of turn.",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "optional",
          prompt: "Unattach a Weapon you control?",
          effects: [
            {
              type: "chooseTarget",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["accessory"],
                subtypes: ["weapon"],
                zones: ["clash"],
              },
              prompt: "Unattach a Weapon you control",
              effects: [
                {
                  type: "detach",
                  target: { type: "card", zones: ["clash"], chosen: true },
                },
                {
                  type: "modifyStats",
                  target: { type: "self" },
                  attack: 2,
                  defense: 2,
                  duration: "endOfTurn",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
