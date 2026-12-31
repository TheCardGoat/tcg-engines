import type { CanonicalCardDefinition } from "../definition.ts";

/** Pakaa Protector */
export const card: CanonicalCardDefinition = {
  id: "ven-033-166",
  printings: ["ven-033-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        effects: [
          { type: "inspectDeck", amount: 1, reveal: true, remainder: "pakaaTop" },
          { type: "remember", key: "pakaaCard", from: { selected: "pakaaTop" } },
          {
            type: "ifRemembered",
            key: "pakaaCard",
            kind: "unit",
            effects: [{ type: "drawCards", to: { selected: "pakaaTop" } }],
            otherwise: [
              { type: "trashCards", to: { selected: "pakaaTop" } },
              { type: "modify", to: "self", amount: 2 },
            ],
          },
        ],
      },
    ],
  },
};
