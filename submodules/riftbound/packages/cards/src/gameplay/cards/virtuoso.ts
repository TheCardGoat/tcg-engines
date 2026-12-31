import type { CanonicalCardDefinition } from "../definition.ts";

/** Virtuoso */
export const card: CanonicalCardDefinition = {
  id: "unl-181-219",
  printings: ["unl-181-219", "unl-226-219", "unl-226-star-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "spell" },
        minimumSpellEnergySpent: 4,
        optional: true,
        effects: [
          { type: "banish", to: { playedSpell: true }, link: "virtuosoSpells" },
          {
            type: "ifCount",
            of: { banishedWith: "virtuosoSpells" },
            count: 4,
            effects: [
              { type: "trashCards", to: { banishedWith: "virtuosoSpells" } },
              { type: "channel", amount: 4 },
              { type: "draw", amount: 1 },
            ],
          },
        ],
      },
    ],
  },
};
