//
// Remote Cave (ac-ac3-002) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/remote-cave.generated.ts";

export const RemoteCave = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "[Discarded symbol] Clash cards get +1/+0 until end of turn.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            affiliations: ["discarded"],
          },
          attack: 1,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "static",
      text: "[Discarded symbol] Clash cards get +1/+0.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["discarded"],
        },
        attack: 1,
      },
    },
    {
      kind: "static",
      text: "[Alpha symbol] and [Rogue symbol] Clash cards get -2/-0.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha", "rogue"],
        },
        attack: -2,
        defense: 0,
      },
    },
  ],
});
