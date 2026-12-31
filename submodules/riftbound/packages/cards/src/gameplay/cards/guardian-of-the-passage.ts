import type { CanonicalCardDefinition } from "../definition.ts";

/** Guardian of the Passage */
export const card: CanonicalCardDefinition = {
  id: "sfd-035-221",
  printings: ["sfd-035-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "hold",
        optional: true,
        targets: [
          {
            oneOf: [
              { kind: "unit", zone: "trash" },
              { kind: "gear", zone: "trash" },
            ],
            zone: "trash",
            owner: "self",
          },
        ],
        effects: [{ type: "return", to: { target: 0 } }],
      },
    ],
  },
};
