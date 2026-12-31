import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, keyword, applyAction } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const reaper = "ven-009-166",
  dragon = "ven-016-166",
  renekton = "ven-019-166",
  reveler = "ven-020-166",
  unit = "ogn-088-298",
  fury = "ogn-007-298",
  calm = "ogn-042-298";
function setup(cardId: string, count = 4, extra: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...extra,
        board: [
          { cardId },
          ...Array.from({ length: count }, () => ({ cardId: fury })),
          ...(extra.board ?? []),
        ],
      },
      p2: {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function attack(game: RiftboundTestEngine, cardId: string) {
  game.playerOne.move([game.id("p1", cardId, "board")], "battlefield:0");
}
describe("Vendetta Fury triggers", () => {
  it.each([0, 4, 5])("Eclipse Dragon draws on movement with %i runes", (count) => {
    const game = setup(dragon, count),
      hand = game.playerOne.state.hand.length;
    attack(game, dragon);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand.length).toBe(hand + Number(count <= 4));
  });
  it.each([0, 4, 5])("Renekton damages only enemies here with %i runes", (count) => {
    const game = setup(renekton, count, { board: [{ cardId: unit }] }),
      friendly = game.id("p1", unit, "board");
    game.playerOne.move([game.id("p1", renekton, "board"), friendly], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    const enemies = Object.values(game.state.cards).filter(
      (c) => c.controller === "p2" && c.cardId === unit,
    );
    expect(enemies[0].damage).toBe(count <= 4 ? 2 : 0);
    expect(enemies[1].damage).toBe(0);
    expect(game.card(friendly).damage).toBe(0);
  });
  it("does not enable a missed Renekton trigger by recycling a fifth rune afterward", () => {
    const game = setup(renekton, 5);
    attack(game, renekton);
    expect(game.state.chain).toHaveLength(0);
    game.playerOne.power(fury);
    expect(game.state.chain).toHaveLength(0);
  });
  it.each([dragon, renekton])("%s can pay Accelerate to enter ready", (cardId) => {
    const game = new RiftboundTestEngine(
      { p1: { hand: [cardId], board: Array.from({ length: 12 }, () => ({ cardId: fury })) } },
      ["ogn-278-298", "ogn-297-298"],
    );
    const id = game.id("p1", cardId, "hand");
    game.playerOne.energy(cardId === dragon ? 9 : 7);
    game.playerOne.power(fury);
    game.playerOne.play(id, { accelerate: true });
    expect(game.card(id).ready).toBe(true);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("Baccai Reaper may pay Fury to gain Assault 2", () => {
    const game = setup(reaper),
      id = game.id("p1", reaper, "board");
    attack(game, reaper);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.power(fury);
    game.playerOne.chooseTargets([], { payCost: true });
    game.settle({ triggerOrder: "listed" });
    expect(keyword(game.state, game.card(id), "assault")).toBe(2);
  });
  it("Baccai Reaper may decline its attack payment", () => {
    const game = setup(reaper),
      id = game.id("p1", reaper, "board");
    attack(game, reaper);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(keyword(game.state, game.card(id), "assault")).toBe(0);
  });
  it("Baccai Reaper rejects another domain for its payment", () => {
    const game = setup(reaper, 0, { board: [{ cardId: calm }] });
    attack(game, reaper);
    game.playerOne.power(calm);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
  });
  it("Twilight Reveler readies another friendly unit in any location", () => {
    const game = setup(reveler, 0, { board: [{ cardId: unit, ready: false }] }),
      target = game.id("p1", unit, "board"),
      self = game.id("p1", reveler, "board");
    attack(game, reveler);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[self]] });
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", unit, "board")]],
    });
    game.playerOne.chooseTargets([[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).ready).toBe(true);
  });
  it("serializes Twilight Reveler's target choice", () => {
    const game = setup(reveler, 0, { board: [{ cardId: unit, ready: false }] }),
      target = game.id("p1", unit, "board");
    attack(game, reveler);
    expect(
      applyAction(JSON.parse(JSON.stringify(game.state)), "p1", {
        type: "chooseTargets",
        targets: [[target]],
      }).ok,
    ).toBe(true);
  });
});
