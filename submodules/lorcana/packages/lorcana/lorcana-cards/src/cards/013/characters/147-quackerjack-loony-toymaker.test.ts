// CR 6.2.1, 6.2.3 and 6.2.6. Play and quest each start a new resolution.
import { describe, expect, it } from "bun:test";
import {
  LorcanaMultiplayerTestEngine,
  createMockItem,
  createMockCharacter,
} from "@tcg/lorcana-engine/testing";
import { quackerjackLoonyToymaker } from "./147-quackerjack-loony-toymaker";

const item = createMockItem({ id: "loony-discard", name: "Toy", cost: 1 });
const other = createMockCharacter({
  id: "loony-ally",
  name: "Other character",
  cost: 2,
  willpower: 6,
});
const defender = createMockCharacter({
  id: "loony-defender",
  name: "Defender",
  cost: 2,
  willpower: 6,
});

describe("Quackerjack - Loony Toymaker / Evil Design", () => {
  for (const accept of [true, false]) {
    it(
      accept
        ? "counts only the items discarded by this quest"
        : "discards four even if the player declines the damage",
      () => {
        const game = LorcanaMultiplayerTestEngine.createWithFixture(
          {
            play: [quackerjackLoonyToymaker, other],
            deck: [item, other, item, item],
            discard: [item],
          },
          { play: [defender] },
        );
        const owner = game.asPlayerOne();
        expect(owner.quest(other)).toBeSuccessfulCommand();
        expect(owner.getBagCount()).toBe(0);
        expect(owner).toHaveZoneCounts({ deck: 4, discard: 1 });
        expect(owner.quest(quackerjackLoonyToymaker)).toBeSuccessfulCommand();
        expect(
          owner.resolvePendingByCard(quackerjackLoonyToymaker, {
            resolveOptional: accept,
            ...(accept ? { targets: [defender] } : {}),
          }),
        ).toBeSuccessfulCommand();
        expect(game.asPlayerTwo().getDamage(defender)).toBe(accept ? 3 : 0);
        expect(owner).toHaveZoneCounts({ deck: 0, discard: 5 });
        expect(owner.getBagCount()).toBe(0);
      },
    );
  }
});
