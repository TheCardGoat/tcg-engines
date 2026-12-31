import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const comedy = "unl-009-219";
const unit = "ogn-219-298";
const rune = "ogn-007-298";

describe("Upstage Comedy", () => {
  it.each([false, true])("readies a second unit when the repeat cost is paid: %s", (repeat) => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [comedy],
        board: [
          { cardId: unit, ready: false },
          { cardId: unit, ready: false },
          ...Array.from({ length: 4 }, () => ({ cardId: rune })),
        ],
      },
    });
    const [first, second] = game.ids("p1", unit, "board");
    game.energy("p1", repeat ? 4 : 2);
    game.act("p1", {
      type: "play",
      card: game.id("p1", comedy, "hand"),
      targets: repeat ? [[first], [second]] : [[first]],
      ...(repeat ? { repeat: [0] } : {}),
    });
    game.resolveChain();
    expect(game.state.cards[first].ready).toBe(true);
    expect(game.state.cards[second].ready).toBe(repeat);
  });
});
