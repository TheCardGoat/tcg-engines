// CR 6.2.3: deck-to-discard triggers enter the bag after their condition occurs.
// CR 7.3.4: putting cards from deck into discard is not discarding from hand.
import { describe, expect, it } from "bun:test";
import {
  LorcanaMultiplayerTestEngine,
  PLAYER_ONE,
  createMockCharacter,
  createMockItem,
} from "../../../testing";

function scrySource(remainder: "discard" | "deck-bottom") {
  return createMockCharacter({
    id: `scry-trigger-source-${remainder}`,
    name: "Scry Source",
    cost: 1,
    abilities: [
      {
        type: "triggered",
        trigger: { event: "quest", on: "SELF", timing: "whenever" },
        effect: {
          type: "scry",
          amount: 3,
          destinations: [
            { zone: "hand", min: 0, max: 1 },
            { zone: remainder, remainder: true },
          ],
        },
      },
    ],
  });
}

function deckTrigger(id: string) {
  return createMockItem({
    id,
    name: id,
    cost: 1,
    abilities: [
      {
        type: "triggered",
        trigger: {
          event: "discard",
          on: "SELF",
          timing: "when",
          restrictions: [{ type: "from-deck" }],
        },
        sourceZones: ["discard"],
        effect: { type: "gain-lore", amount: 1, target: "CONTROLLER" },
      },
    ],
  });
}

const watcher = createMockItem({
  id: "scry-batch-watcher",
  name: "Deck Discard Watcher",
  cost: 1,
  abilities: [
    {
      type: "triggered",
      trigger: {
        event: "discard",
        on: "CONTROLLER",
        timing: "whenever",
        restrictions: [{ type: "from-deck" }],
      },
      effect: { type: "gain-lore", amount: 1, target: "CONTROLLER" },
    },
  ],
});
const handWatcher = createMockItem({
  id: "scry-hand-discard-watcher",
  name: "Hand Discard Watcher",
  cost: 1,
  abilities: [
    {
      type: "triggered",
      trigger: { event: "discard", on: "CONTROLLER", timing: "whenever" },
      effect: { type: "gain-lore", amount: 10, target: "CONTROLLER" },
    },
  ],
});
const spare = createMockCharacter({ id: "scry-trigger-spare", name: "Spare", cost: 1 });
const first = deckTrigger("scry-first-discarded");
const second = deckTrigger("scry-second-discarded");
const third = createMockCharacter({ id: "scry-third-discarded", name: "Third Card", cost: 1 });

describe("scry deck-to-discard triggers", () => {
  it("triggers each discarded card and one batch watcher without hand-discard triggers", () => {
    const source = scrySource("discard");
    const game = LorcanaMultiplayerTestEngine.createWithFixture({
      play: [{ card: source, isDrying: false }, watcher, handWatcher],
      deck: [spare, first, second, third],
    });
    try {
      expect(game.asPlayerOne().quest(source)).toBeSuccessfulCommand();
      expect(
        game.asPlayerOne().resolvePendingByCard(source, {
          destinations: [{ zone: "discard", cards: [first, second, third] }],
        }),
      ).toBeSuccessfulCommand();
      expect(game.asPlayerOne().getBagCount()).toBe(3);
      // The last mandatory no-target effect resolves automatically.
      for (const card of [first, second]) {
        expect(game.asPlayerOne().resolvePendingByCard(card)).toBeSuccessfulCommand();
      }
      expect(game.asPlayerOne().getBagCount()).toBe(0);
      expect(game.asPlayerOne().getLore(PLAYER_ONE)).toBe(source.lore + 3);
    } finally {
      game.dispose();
    }
  });

  it("does not trigger cards sent to hand or the bottom of the deck", () => {
    const source = scrySource("deck-bottom");
    const game = LorcanaMultiplayerTestEngine.createWithFixture({
      play: [{ card: source, isDrying: false }, watcher, handWatcher],
      deck: [spare, first, second, third],
    });
    try {
      expect(game.asPlayerOne().quest(source)).toBeSuccessfulCommand();
      expect(
        game.asPlayerOne().resolvePendingByCard(source, {
          destinations: [
            { zone: "hand", cards: [first] },
            { zone: "deck-bottom", cards: [second, third] },
          ],
        }),
      ).toBeSuccessfulCommand();
      expect(game.asPlayerOne().getBagCount()).toBe(0);
      expect(game.asPlayerOne().getLore(PLAYER_ONE)).toBe(source.lore);
      expect(game.asPlayerOne().getCardZone(first)).toBe("hand");
      expect(game.asPlayerOne().getCardZone(second)).toBe("deck");
    } finally {
      game.dispose();
    }
  });
});
