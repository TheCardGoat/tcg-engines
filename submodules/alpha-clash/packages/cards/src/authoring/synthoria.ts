import type { AcAbility, AcClashCard, AcColor } from "@tcg/alpha-clash-types";

/** 703.23b. Graft is an activation, separate from the cost of the card. */
export function graft(first: AcColor, second: AcColor): Extract<AcAbility, { kind: "activated" }> {
  const pips = first === second ? { [first]: 2 } : { [first]: 1, [second]: 1 };
  return {
    kind: "activated",
    phase: "primary",
    graft: true,
    text: `Graft (${first}, ${second})`,
    cost: { kind: "resources", cost: { total: 2, pips } },
    effects: [
      {
        type: "graft",
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          excludeSelf: true,
          chosen: true,
        },
      },
    ],
  };
}

export function merge(amount: number): NonNullable<AcClashCard["alternateCost"]> {
  return {
    text: `Merge ${amount}`,
    payments: [
      {
        amount,
        destination: "oblivion",
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          planets: ["Synthoria"],
        },
      },
    ],
  };
}
