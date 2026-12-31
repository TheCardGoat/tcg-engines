import { expect, test } from "vite-plus/test";
import { buildCardEffects } from "../../src/effect-parser/index.ts";

test.each([
  ["P-160", "<Wisdom> attribute card", { filter: "attribute", value: "wisdom" }],
  ["P-162", "{Alabasta} type card", { filter: "trait", value: "Alabasta", match: "exact" }],
] as const)("%s preserves the search before the discard", (_, description, filter) => {
  const effects = buildCardEffects(
    `[On Play] Look at 5 cards from the top of your deck; reveal up to 1 ${description}, add it to your hand and place the rest at the bottom of your deck in any order. Then, trash 1 card from your hand.`,
  );
  expect(effects?.effects).toMatchObject([
    {
      trigger: "onPlay",
      actions: [
        {
          action: "search",
          lookCount: 5,
          revealCount: { amount: 1, upTo: true },
          revealFilters: [filter],
          revealDestination: "hand",
          remainderPosition: "bottom",
        },
        { action: "trashFromHand", amount: 1, player: "self" },
      ],
    },
  ]);
});
