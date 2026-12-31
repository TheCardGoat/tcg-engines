import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import { punch, unit, resources, settle } from "../testing/radiance-punch-crasher-shield-burn.ts";

describe("One-Two Punch", () => {
  it("prevents the stunned enemy from dealing combat damage", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [punch], board: [...resources(), { cardId: unit }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const friend = g.id("p1", unit, "board"),
      enemy = g.id("p2", unit, "board");
    g.energy("p1", 3);
    g.playerOne.play(g.id("p1", punch, "hand"), { targets: [[friend], [enemy]] });
    settle(g);
    g.playerOne.move([friend], "battlefield:0");
    g.pass();
    g.pass();
    g.playerOne.assignDamage([enemy]);
    expect(g.state.prompt).toMatchObject({ type: "damage", player: "p2", amount: 0 });
  });
  it.each([0, 1])(
    "buffs only once and stuns the enemy, with correct target ownership: %s",
    (buff) => {
      const g = new RiftboundTestEngine({
        p1: { hand: [punch], board: [...resources(), { cardId: unit, buff }] },
        p2: { board: [{ cardId: unit }] },
      });
      const friend = g.id("p1", unit, "board"),
        enemy = g.id("p2", unit, "board"),
        card = g.id("p1", punch, "hand");
      g.energy("p1", 3);
      const action = { type: "play" as const, card, targets: [[friend], [enemy]] };
      g.playerOne.expectFailure({ ...action, targets: [[enemy], [friend]] });
      g.playerOne.expectFailure({ ...action, targets: [[friend], []] });
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.cards[friend].buff).toBe(1);
      expect(g.state.cards[enemy].stunned).toBe(true);
      g.playerOne.endTurn();
      settle(g);
      expect(g.state.cards[friend].buff).toBe(1);
      expect(g.state.cards[enemy].stunned).toBeFalsy();
    },
  );
});
