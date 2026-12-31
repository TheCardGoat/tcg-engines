//
// Death, Stalking Specter (ac-ac2-012) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-stalking-specter.generated.ts";

export const DeathStalkingSpecter = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [
    {
      kind: "triggered",
      text: "You may send target Clash card with an attack power of three or less to Oblivion.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            attackAtMost: 3,
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever a Clash card is sent to Oblivion from the Clash Zone, this card gets +1/+1 until end of turn. This effect triggers only once per turn.",
      trigger: { event: "sentToOblivion" },
      observer: { controller: "any", cardTypes: ["clash"], zones: ["clash"] },
      oncePerTurn: true,
      effects: [
        {
          type: "modifyStats",
          target: { type: "source", zones: ["clash"] },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
