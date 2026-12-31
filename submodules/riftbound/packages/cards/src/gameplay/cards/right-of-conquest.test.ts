import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Right of Conquest", () => {
  it.each([0, 2])("draws one plus the number of controlled battlefields: %s", (count) => {
    const card = "unl-015-219",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card],
          board: [
            ...resources(),
            ...Array.from({ length: count }, (_, i) => ({
              cardId: unit,
              location: `battlefield:${i}` as "battlefield:0" | "battlefield:1",
            })),
          ],
        },
      },
      fields,
    );
    const top = game.state.players.p1.deck.slice(0, count + 1);
    play(game, card);
    settle(game);
    expect(game.state.players.p1.hand).toEqual(top);
  });
});
