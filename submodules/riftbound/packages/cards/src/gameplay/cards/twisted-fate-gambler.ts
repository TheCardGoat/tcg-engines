import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, draw, trigger } from "../behaviors-helpers.ts";

/** Twisted Fate, Gambler */
export const card: CanonicalCardDefinition = {
  id: "ogn-200-298",
  printings: ["ogn-200-298"],
  behavior: trigger("attack", [
    { type: "revealTopRune", key: "rune" },
    { type: "recycleCards", to: { selected: "rune" } },
    {
      type: "ifDomain",
      key: "rune",
      domain: "fury",
      effects: [
        {
          type: "reflexive",
          ability: {
            targets: [{ kind: "unit", relation: "enemy", here: true }],
            effects: [
              {
                type: "damageTogether",
                groups: [
                  { to: target, amount: 2 },
                  {
                    to: { all: { kind: "unit", relation: "enemy", here: true }, exceptTarget: 0 },
                    amount: 1,
                  },
                ],
              },
            ],
          },
        },
      ],
    },
    {
      type: "ifDomain",
      key: "rune",
      domain: "mind",
      effects: [{ type: "reflexive", ability: { effects: [draw()] } }],
    },
    {
      type: "ifDomain",
      key: "rune",
      domain: "order",
      effects: [
        {
          type: "reflexive",
          ability: {
            targets: [{ kind: "unit", relation: "enemy" }],
            effects: [{ type: "stun", to: target }],
          },
        },
      ],
    },
  ]),
};
