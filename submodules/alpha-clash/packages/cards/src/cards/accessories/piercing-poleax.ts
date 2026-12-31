import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/piercing-poleax.generated.ts";
const target = { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true } as const;
export const PiercingPoleax = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Attached Clash card gets +1/+0.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1, defense: 0 },
    },
    {
      kind: "activated",
      text: "Counter - Attack: If attached to a Clash card, you may send this Weapon to Oblivion. If you do, target Clash card gets Superspeed until end of turn.",
      counter: "attack",
      condition: { type: "selfAttached" },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "allOf",
            conditions: [{ type: "selfAttached" }, { type: "targetIsLegal", target }],
          },
          then: [
            {
              type: "optional",
              prompt: "Send Piercing Poleax to Oblivion to grant Superspeed?",
              effects: [
                { type: "sendToOblivion", target: { type: "source" } },
                {
                  type: "conditional",
                  condition: { type: "movedCountAtLeast", value: 1 },
                  then: [
                    { type: "gainKeyword", target, keyword: "superspeed", duration: "endOfTurn" },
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
