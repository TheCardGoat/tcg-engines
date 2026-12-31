import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const musicians = "ven-026-166",
  hammer = "ven-027-166",
  shen = "ven-042-166",
  unit = "ogn-219-298",
  calm = "ogn-042-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [...Array.from({ length: 8 }, () => ({ cardId: calm })), ...(p1.board ?? [])],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function equip(game: RiftboundTestEngine, target: string) {
  game.playerOne.power(calm);
  game.playerOne.activate(game.id("p1", hammer, "board"), 0, { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
}
describe("Field Musicians", () => {
  it.each(["self", "friendly", "enemy"] as const)("gives +3 Might to %s for the turn", (who) => {
    const game = setup(
        { hand: [musicians], board: [{ cardId: unit }] },
        { board: [{ cardId: unit }] },
      ),
      self = game.id("p1", musicians, "hand");
    game.playerOne.energy(4);
    game.playerOne.play(self);
    const target = who === "self" ? self : game.id(who === "friendly" ? "p1" : "p2", unit, "board"),
      original = who === "self" ? 3 : 4;
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(original + 3);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(original);
  });
  it("cannot choose a gear", () => {
    const game = setup({ hand: [musicians], board: [{ cardId: hammer }] });
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", musicians, "hand"));
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", hammer, "board")]],
    });
  });
});
describe("Hand Hammer", () => {
  it.each([0, 1, 2])("adds its printed +1 and the exact-one-ally bonus with %i allies", (count) => {
    const game = setup({
        board: [
          { cardId: hammer },
          { cardId: unit, location: "battlefield:0" },
          ...Array.from({ length: count }, () => ({
            cardId: unit,
            location: "battlefield:0" as const,
          })),
        ],
      }),
      target = game.id("p1", unit, "board");
    equip(game, target);
    expect(game.might(target)).toBe(count === 1 ? 7 : 5);
  });
  it("does not grant the conditional bonus at base", () => {
    const game = setup({ board: [{ cardId: hammer }, { cardId: unit }, { cardId: unit }] }),
      target = game.id("p1", unit, "board");
    equip(game, target);
    expect(game.might(target)).toBe(5);
  });
  it("recomputes the bonus when the only ally leaves", () => {
    const game = setup({
        board: [
          { cardId: hammer },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      }),
      targets = Object.values(game.state.cards).filter(
        (c) => c.cardId === unit && c.zone === "board",
      );
    equip(game, targets[0].id);
    expect(game.might(targets[0].id)).toBe(7);
    game.playerOne.move([targets[1].id], "p1:base");
    expect(game.might(targets[0].id)).toBe(5);
  });
  it("rejects an enemy equip target", () => {
    const game = setup({ board: [{ cardId: hammer }] }, { board: [{ cardId: unit }] });
    game.playerOne.power(calm);
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", hammer, "board"),
      ability: 0,
      targets: [[game.id("p2", unit, "board")]],
    });
  });
});
describe("Shen, Scourge of Shadows", () => {
  it.each([0, 1, 2])("draws on hold only with exactly one other friendly unit (%i)", (count) => {
    const game = setup({
        board: [
          { cardId: shen, location: "battlefield:0" },
          ...Array.from({ length: count }, () => ({
            cardId: unit,
            location: "battlefield:0" as const,
          })),
        ],
      }),
      before = game.playerOne.state.hand.length;
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand.length).toBe(before + 1 + Number(count === 1));
  });
  it("ignores allies at another location", () => {
    const game = setup({ board: [{ cardId: shen, location: "battlefield:0" }, { cardId: unit }] }),
      before = game.playerOne.state.hand.length;
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand.length).toBe(before + 1);
  });
  it("serializes its hold trigger", () => {
    const game = setup({
      board: [
        { cardId: shen, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    expect(game.state.chain.length).toBeGreaterThan(0);
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), game.state.priority, {
      type: "pass",
    });
    expect(result.ok).toBe(true);
  });
});
