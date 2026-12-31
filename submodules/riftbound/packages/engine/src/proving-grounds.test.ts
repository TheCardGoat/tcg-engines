import { describe, expect, it } from "vitest";
import { gameplayCards } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
const runes = (count: number, cardId = "ogn-126-298") =>
  Array.from({ length: count }, () => ({ cardId }));

describe("Proving Grounds", () => {
  it("has executable definitions for all 24 cards", () => {
    const cards = gameplayCards.filter((card) => card.id.startsWith("ogs-"));
    expect(cards).toHaveLength(24);
    expect(cards.filter((card) => !card.behavior)).toEqual([]);
  });
  it("adds Annie's damage bonus to each unit hit by Firestorm at the chosen battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogs-002-024"],
          board: [...runes(6, "ogn-007-298"), { cardId: "ogs-001-024" }],
        },
        p2: {
          board: [
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:0" },
            { cardId: "ogn-088-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    game.playerOne.energy(6);
    game.playerOne.power("ogn-007-298");
    game.playerOne.play(game.id("p1", "ogs-002-024"), { targets: [["battlefield:0"]] });
    game.resolveChain();
    expect(game.card(game.id("p2", "ogn-219-298", "trash")).zone).toBe("trash");
    expect(game.card(game.id("p2", "ogn-049-298")).damage).toBe(4);
    expect(game.card(game.id("p2", "ogn-088-298")).damage).toBe(0);
  });
  it("buffs Lux after an expensive spell resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [...runes(8), { cardId: "ogs-006-024" }], hand: ["ogs-022-024"] },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    game.playerOne.energy(8);
    game.playerOne.play(game.id("p1", "ogs-022-024"), {
      targets: [[game.id("p2", "ogn-219-298", "board")]],
    });
    const lux = game.id("p1", "ogs-006-024");
    expect(game.might(lux)).toBe(5);
    game.resolveChain();
    expect(game.might(lux)).toBe(8);
  });
  it("modifies Might before both units deal damage in Gentlemen's Duel", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [...runes(6), { cardId: "ogn-135-298" }], hand: ["ogs-008-024"] },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    game.playerOne.energy(6);
    game.playerOne.power("ogn-126-298");
    const friendly = game.id("p1", "ogn-135-298"),
      enemy = game.id("p2", "ogn-088-298");
    game.playerOne.play(game.id("p1", "ogs-008-024"), { targets: [[friendly], [enemy]] });
    game.resolveChain();
    expect(game.card(friendly).zone).toBe("trash");
    expect(game.card(enemy)).toMatchObject({ zone: "board", damage: 6 });
  });
  it("restricts Lux's generated energy to spells", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogs-014-024" }], hand: ["ogn-210-298", "ogs-003-024"] },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    game.playerOne.activate(game.id("p1", "ogs-014-024"), 0);
    expect(game.state.chain).toHaveLength(0);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", "ogn-210-298") });
    game.playerOne.play(game.id("p1", "ogs-003-024"), {
      targets: [[game.id("p2", "ogn-219-298", "board")]],
    });
    expect(game.playerOne.state.spellEnergy).toBe(0);
  });
  it("lets the player place each Recruit separately in legal locations", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [...runes(6), { cardId: "ogn-219-298", location: "battlefield:0" }],
          hand: ["ogs-015-024"],
        },
      },
      fields,
    );
    game.playerOne.energy(6);
    game.playerOne.play(game.id("p1", "ogs-015-024"));
    game.resolveChain();
    expect(game.state.prompt?.type).toBe("token");
    game.playerOne.expectFailure({ type: "chooseLocation", location: "battlefield:1" });
    for (let i = 0; i < 4; i++) game.playerOne.chooseLocation(i % 2 ? "p1:base" : "battlefield:0");
    const tokens = game.ids("p1", "ogn-271-298", "board").map((id) => game.card(id));
    expect(tokens).toHaveLength(4);
    expect(tokens.filter((card) => card.location === "battlefield:0")).toHaveLength(2);
    expect(tokens.every((card) => !card.ready)).toBe(true);
  });
  it("Highlander replaces one death by healing, exhausting, and recalling the unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: runes(2), hand: ["ogs-003-024"] },
        p2: {
          board: [...runes(4), { cardId: "ogn-096-298", location: "battlefield:0" }],
          hand: ["ogs-020-024"],
        },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-096-298");
    game.playerOne.energy(2);
    game.playerOne.play(game.id("p1", "ogs-003-024"), { targets: [[unit]] });
    game.pass();
    game.playerTwo.energy(4);
    game.playerTwo.play(game.id("p2", "ogs-020-024"), { targets: [[unit]] });
    game.resolveChain();
    expect(game.card(unit)).toMatchObject({
      zone: "board",
      location: "p2:base",
      ready: false,
      damage: 0,
      deathReplacements: [],
    });
    expect(game.playerTwo.state.hand).toHaveLength(0); // Deathknell did not trigger.
    expect(game.playerTwo.state.unitsDiedThisTurn ?? 0).toBe(0);
  });
});
