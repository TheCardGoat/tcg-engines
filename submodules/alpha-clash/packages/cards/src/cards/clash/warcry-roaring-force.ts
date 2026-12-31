//
// Warcry, Roaring Force (ac-ac4-076) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/warcry-roaring-force.generated.ts";

// Official errata (alphaclashtcg.com/banerrata, retrieved 2026-09-20):
// "Choose one: Set this card's ATK to 6, or DEF to 6. Then it gets +1/+1
// until end of turn." The generated printed record still carries the
// pre-errata "becomes 1/7" text; behavior follows the errata.
const roarEffects = [
  {
    type: "chooseOne" as const,
    options: [
      {
        label: "Set this card's ATK to 6",
        effects: [
          {
            type: "modifyStats" as const,
            target: { type: "self" as const },
            attack: 6,
            setAttack: true,
            duration: "endOfTurn" as const,
          },
        ],
      },
      {
        label: "Set this card's DEF to 6",
        effects: [
          {
            type: "modifyStats" as const,
            target: { type: "self" as const },
            defense: 6,
            setDefense: true,
            duration: "endOfTurn" as const,
          },
        ],
      },
    ],
  },
  {
    type: "modifyStats" as const,
    target: { type: "self" as const },
    attack: 1,
    defense: 1,
    duration: "endOfTurn" as const,
  },
];

export const WarcryRoaringForce = defineCard(acPrintedCard, {
  keywords: ["breakthrough"],
  abilities: [
    {
      kind: "activated",
      text: "Choose one: Set this card's ATK to 6, or DEF to 6. Then it gets +1/+1 until end of turn. (Counter - Attack)",
      counter: "attack",
      cost: {
        kind: "resources",
        cost: {
          total: 2,
          pips: {
            white: 2,
          },
        },
      },
      effects: roarEffects,
    },
    {
      kind: "activated",
      text: "Choose one: Set this card's ATK to 6, or DEF to 6. Then it gets +1/+1 until end of turn. (Counter - Play)",
      counter: "play",
      cost: {
        kind: "resources",
        cost: {
          total: 2,
          pips: {
            white: 2,
          },
        },
      },
      effects: roarEffects,
    },
  ],
});
