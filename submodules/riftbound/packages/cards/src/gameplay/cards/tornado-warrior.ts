import type { CanonicalCardDefinition } from "../definition.ts";

/** Tornado Warrior */
export const card: CanonicalCardDefinition = {
  id: "ven-099-166",
  printings: ["ven-099-166"],
  behavior: {
    effects: [],
    keywords: { hidden: 1 },
    triggers: [
      {
        event: "play",
        subject: { fromHidden: true },
        optional: true,
        targets: [{ kind: "permanent", here: true }],
        effects: [
          { type: "empower", to: { target: 0 } },
          {
            type: "delay",
            event: "end",
            to: { target: 0 },
            ability: { effects: [{ type: "disempower", to: "subject" }] },
          },
        ],
      },
    ],
  },
};
