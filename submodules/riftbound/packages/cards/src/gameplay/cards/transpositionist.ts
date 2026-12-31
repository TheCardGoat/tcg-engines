import type { CanonicalCardDefinition } from "../definition.ts";

/** Transpositionist */
export const card: CanonicalCardDefinition = {
  id: "rad-115-167",
  printings: ["rad-115-167"],
  behavior: {
    effects: [],
    activated: [
      {
        cost: { energy: 0, power: 1, domains: ["chaos"] },
        exhaust: true,
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [
          { type: "return", to: { target: 0 }, remember: "transposed" },
          {
            type: "selectCards",
            key: "transpositionPlay",
            from: {
              hand: "self",
              includeChampion: true,
              kind: "unit",
              maxMight: { sum: [{ remembered: "transposed", stat: "might" }, -1] },
            },
            min: 0,
            max: 1,
          },
          { type: "playCard", to: { selected: "transpositionPlay" }, ignoreCost: "base" },
        ],
      },
    ],
  },
};
