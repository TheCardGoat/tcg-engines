import type { CanonicalCardDefinition } from "../definition.ts";

/** Mirror Image */
export const card: CanonicalCardDefinition = {
  id: "unl-200-219",
  printings: ["unl-200-219"],
  // Official Unleashed errata separates token play from copying with a reflexive ability.
  behavior: {
    targets: [{ kind: "unit" }],
    effects: [
      {
        type: "token",
        cardId: "unl-t06",
        amount: 1,
        location: "base",
        ready: true,
        remember: "reflection",
      },
      {
        type: "reflexive",
        selection: "reflection",
        subject: 0,
        ability: {
          effects: [
            { type: "copyUnit", to: { all: { linkedCards: true } }, from: "subject" },
            {
              type: "keyword",
              keyword: "temporary",
              amount: 1,
              duration: "permanent",
              to: { all: { linkedCards: true } },
            },
          ],
        },
      },
    ],
  },
};
