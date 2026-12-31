import type { CanonicalCardDefinition } from "../definition.ts";

/** Sanction */
export const card: CanonicalCardDefinition = {
  id: "ven-035-166",
  printings: ["ven-035-166"],
  behavior: {
    timing: "reaction",
    effects: [],
    modes: [
      {
        label: "Empower a unit",
        targets: [{ kind: "unit" }],
        effects: [
          { type: "remember", from: { target: 0 }, key: "sanction" },
          { type: "empower", to: { selected: "sanction" } },
          {
            type: "delay",
            event: "end",
            to: { selected: "sanction" },
            ability: { effects: [{ type: "disempower", to: "subject" }] },
          },
        ],
      },
      {
        label: "Disempower an Empowered unit",
        targets: [{ kind: "unit", empowered: true }],
        effects: [
          { type: "remember", from: { target: 0 }, key: "sanction" },
          { type: "disempower", to: { selected: "sanction" } },
          {
            type: "delay",
            event: "end",
            to: { selected: "sanction" },
            ability: { effects: [{ type: "empower", to: "subject" }] },
          },
        ],
      },
    ],
  },
};
