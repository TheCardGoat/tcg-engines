import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";

describe("Volibear, Furious", () => {
  it("splits five damage among enemies when attacking", () => {
    const card = "ogn-041-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: card }] },
        p2: {
          board: [
            { cardId: enemy, location: "battlefield:0" },
            { cardId: enemy, location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const targets = game.ids("p2", enemy);
    game.playerOne.move([game.id("p1", card)], "battlefield:0");
    game.playerOne.chooseTargets([targets]);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "splitDamage", amount: 5 });
    game.playerOne.assignSplitDamage({ [targets[0]]: 2, [targets[1]]: 3 });
    expect(targets.map((id) => game.state.cards[id].damage)).toEqual([2, 3]);
  });
  it("requires two extra Power for an opposing spell to choose him", () => {
    const card = "ogn-041-298",
      rune = "ogn-042-298",
      spell = "ogn-058-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [spell], board: Array.from({ length: 4 }, () => ({ cardId: rune })) },
        p2: { board: [{ cardId: card }] },
      },
      fields,
    );
    const target = game.id("p2", card),
      before = might(game.state, game.state.cards[target]);
    game.energy("p1", 2);
    game.power("p1", rune);
    const action = { type: "play" as const, card: game.id("p1", spell), targets: [[target]] };
    game.playerOne.expectFailure(action);
    game.power("p1", rune);
    game.act("p1", action);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(before + 2);
  });
});
