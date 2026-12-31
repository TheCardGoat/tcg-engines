//
// Whistler (ac-ac3-049) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/whistler.generated.ts";

export const Whistler = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text:
        "Whenever the attached Clash card attacks, you may engage this card. " +
        "If you do, choose target Clash card you don't control. Until your " +
        "next turn, that Clash card must attack the attached Clash card if able.",
      trigger: {
        event: "attackDeclared",
      },
      condition: {
        type: "hostIsAttacker",
      },
      optional: true,
      effects: [
        {
          type: "engage",
          target: {
            type: "source",
          },
        },
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            zones: ["clash"],
          },
          prompt: "Choose target Clash card you don't control",
          effects: [
            {
              type: "forceAttack",
              target: {
                type: "card",
                controller: "opponent",
                cardTypes: ["clash"],
                zones: ["clash"],
                chosen: true,
              },
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "If the attached Clash card is an [Avenging Guy] it gets +2/+2.",
      condition: {
        type: "hostNameIncludes",
        nameIncludes: "Avenging Guy",
      },
      statMod: {
        // The boost lands on the host ("it" = the attached Clash card);
        // target "self" on an attached Accessory resolves to the host
        // (rules 305.5/703.2).
        target: {
          type: "self",
        },
        attack: 2,
        defense: 2,
      },
    },
  ],
});
