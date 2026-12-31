//
// Infectious Presence (ac-ac2-038) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/infectious-presence.generated.ts";

export const InfectiousPresence = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Put three Toxic Counters on this card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "addCounters",
          target: {
            type: "self",
          },
          counter: "toxic",
          amount: 3,
        },
      ],
    },
    {
      kind: "triggered",
      text: "At the end of your turn, remove one Toxic Counter from this card. Then, if this card has no Toxic Counters on it, send it to Oblivion.",
      trigger: {
        event: "endOfTurn",
      },
      effects: [
        {
          type: "addCounters",
          target: {
            type: "self",
          },
          counter: "toxic",
          amount: -1,
        },
        {
          type: "conditional",
          condition: {
            type: "counterCount",
            counter: "toxic",
            comparison: {
              operator: "lte",
              value: 0,
            },
          },
          then: [
            {
              type: "sendToOblivion",
              target: {
                type: "self",
              },
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "Non-[Harbinger symbol] Clash cards get -2/-0.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          excludeAffiliations: ["harbinger"],
        },
        attack: -2,
        defense: 0,
      },
    },
  ],
});
