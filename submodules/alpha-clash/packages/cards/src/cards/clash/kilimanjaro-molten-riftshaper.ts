//
// Kilimanjaro, Molten Riftshaper (ac-ac4-012) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kilimanjaro-molten-riftshaper.generated.ts";

export const KilimanjaroMoltenRiftshaper = defineCard(acPrintedCard, {
  abilities: [
    // "Whenever you discard one or more ..." — one trigger per discarded
    // card type, the observer's cardTypes filter doing the split.
    {
      kind: "triggered",
      text: "Whenever you discard one or more Clash cards, your Contender gains one health.",
      trigger: { event: "cardDiscarded" },
      observer: { controller: "friendly", cardTypes: ["clash"] },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Whenever you discard one or more Action cards, target Contender loses one health.",
      trigger: { event: "cardDiscarded" },
      observer: { controller: "friendly", cardTypes: ["action"] },
      effects: [
        {
          type: "loseHealth",
          controller: "any",
          amount: 1,
          target: { type: "contender", controller: "any", chosen: true },
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever you discard one or more Accessory cards, target Clash card gets -1/-1 until end of turn.",
      trigger: { event: "cardDiscarded" },
      observer: { controller: "friendly", cardTypes: ["accessory"] },
      effects: [
        {
          type: "modifyStats",
          target: { type: "card", controller: "any", cardTypes: ["clash"], chosen: true },
          attack: -1,
          defense: -1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever you discard one or more Clashground cards, target Clash card gets +1/+1 until end of turn.",
      trigger: { event: "cardDiscarded" },
      observer: { controller: "friendly", cardTypes: ["clashground"] },
      effects: [
        {
          type: "modifyStats",
          target: { type: "card", controller: "any", cardTypes: ["clash"], chosen: true },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
