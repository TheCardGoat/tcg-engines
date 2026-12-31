//
// Death's Door (ac-ac2-003) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/death-s-door.generated.ts";

export const DeathSDoor = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Each Contender loses three health.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "loseHealth",
          controller: "any",
          amount: 3,
        },
      ],
    },
    {
      kind: "triggered",
      text: "You may activate the Portal.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "activatePortal",
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever a Clash card you control is defeated or sent to Oblivion, target Contender you don't control loses one health.",
      trigger: {
        event: "defeated",
      },
      observer: {
        controller: "friendly",
      },
      effects: [
        {
          type: "loseHealth",
          controller: "opponent",
          amount: 1,
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever a Clash card an opponent controls is defeated or sent to Oblivion, your Contender gains one health.",
      trigger: {
        event: "defeated",
      },
      observer: {
        controller: "opponent",
      },
      effects: [
        {
          type: "gainHealth",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});
