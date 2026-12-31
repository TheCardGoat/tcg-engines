import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, keyword, suggestedActions } from "../../../../engine/src/index.ts";

import { expectDeflectPayment } from "../testing/keywords.ts";
import { fields, resources, fund, play, choose } from "../testing/quick-draw-hidden.ts";

describe("Jax, Unmatched", () => {
  it("requires an opponent to pay for Deflect", () => expectDeflectPayment("sfd-054-221"));
  it("Jax, Unmatched grants Reaction play timing and a board-entry attachment trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298", "sfd-095-221"],
          board: [...resources(), { cardId: "sfd-054a-221" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "sfd-095-221");
    play(game, "ogn-095-298", [[unit]]);
    fund(game, "sfd-095-221");
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "play", card: gear }),
    );
    game.playerOne.play(gear);
    expect(game.state.prompt?.type).toBe("targets");
    choose(game, unit);
    expect(game.state.cards[gear].attachedTo?.id).toBe(unit);
    expect(keyword(game.state, game.state.cards[gear], "quickDraw")).toBe(1);
    expect(game.state.events.some((e) => e.type === "equipped")).toBe(false);
  });
});
