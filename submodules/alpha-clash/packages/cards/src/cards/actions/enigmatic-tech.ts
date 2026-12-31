import { nanoshields } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/enigmatic-tech.generated.ts";

export const EnigmaticTech = defineCard(acPrintedCard, {
  effects: [
    {
      type: "detach",
      target: {
        ...nanoshields,
        controller: "any",
        attachedTo: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
        },
      },
      detachedHostBinding: "formerHost",
      thenIfDetached: [
        {
          type: "gainKeyword",
          keyword: "barrage",
          value: 1,
          target: { type: "bound", binding: "formerHost" },
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
