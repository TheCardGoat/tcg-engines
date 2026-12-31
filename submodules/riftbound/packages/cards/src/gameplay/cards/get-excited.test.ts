import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/linked-effects.ts";

describe("Get Excited", () => {
  // Core 355.5, 355.10.a, 355.18 and 359.3: target on finalization;
  // hand selection during resolution. Origins FAQ, Appendix: Targeting agrees.
  it("finalizes its target before responses and does not discard if countered", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-008-298", "ogn-083-298"], board: resources() },
        p2: {
          hand: ["ogn-064-298"],
          board: [{ cardId: "ogn-088-298", location: "battlefield:0" }, ...resources()],
        },
      },
      fields,
    );
    const spell = game.id("p1", "ogn-008-298", "hand");
    const discard = game.id("p1", "ogn-083-298", "hand");
    const victim = game.id("p2", "ogn-088-298", "board");
    fund(game, "ogn-008-298");
    game.playerOne.expectFailure({ type: "play", card: spell });
    game.playerOne.play(spell, { targets: [[victim]] });
    expect(game.state.chain.at(-1)?.targets[0]?.[0]?.id).toBe(victim);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(discard).zone).toBe("hand");
    game.playerOne.expectFailure({ type: "chooseCards", cards: [discard] });
    game.pass();
    fund(game, "ogn-064-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-064-298", "hand"), { targets: [[spell]] });
    game.resolveChain();
    expect(game.card(spell).zone).toBe("trash");
    expect(game.card(discard).zone).toBe("hand");
    expect(game.card(victim).damage).toBe(0);
    expect(game.state.prompt).toBeUndefined();
  });

  it("Get Excited uses the discarded card's Energy cost, excluding its Power cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-008-298", "ogn-229-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-088-298"),
      discarded = game.id("p1", "ogn-229-298", "hand");
    fund(game, "ogn-008-298");
    game.playerOne.play(game.id("p1", "ogn-008-298"), { targets: [[victim]] });
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
    expect(game.state.cards[victim].damage).toBe(0);
    game.playerOne.chooseCards([discarded]);
    expect(game.state.cards[discarded].zone).toBe("trash");
    expect(game.state.cards[victim].damage).toBe(getGameplayCard("ogn-229-298").cost.energy);
  });
  it("Get Excited can resolve with an empty hand but deals no linked damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-008-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-088-298");
    fund(game, "ogn-008-298");
    game.playerOne.play(game.id("p1", "ogn-008-298"), { targets: [[victim]] });
    game.resolveChain();
    expect(game.state.cards[victim].damage).toBe(0);
    expect(game.state.prompt).toBeUndefined();
  });
});
