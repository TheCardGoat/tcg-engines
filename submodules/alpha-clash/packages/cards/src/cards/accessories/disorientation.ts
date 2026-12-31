import type { AcTarget } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/disorientation.generated.ts";
const attacker = {
  type: "card",
  cardTypes: ["clash"],
  zones: ["clash"],
  attacking: true,
  chosen: true,
} satisfies AcTarget;
const other = {
  type: "card",
  cardTypes: ["clash", "accessory"],
  zones: ["clash", "accessory"],
  controller: "friendly",
  excludeBinding: "attacker",
} satisfies AcTarget;
export const Disorientation = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target: attacker },
      then: [
        { type: "bindTarget", binding: "attacker", controllerBinding: "attacker-controller" },
        { type: "modifyStats", target: attacker, attack: -2, defense: -1, duration: "endOfTurn" },
        {
          type: "playerChoice",
          controller: "opponent",
          controllerBinding: "attacker-controller",
          effects: [
            {
              type: "selectCards",
              target: other,
              moveRequirement: "oblivion",
              min: 1,
              max: 1,
              then: [{ type: "sendToOblivion", target: { type: "selected", selector: other } }],
            },
          ],
        },
      ],
    },
  ],
});
