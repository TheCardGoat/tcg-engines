import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "../../../../engine/src/index.ts";
import { shade, unit, rune, resources, settle } from "../testing/radiance-offer-shade-guardian.ts";

describe("Demon Shade", () => {
  it("moves a unit from Hidden during the opponent's turn", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [shade], board: [...resources(), { cardId: unit, location: "battlefield:0" }] },
        p2: { hand: ["ogn-058-298"], board: resources() },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const card = g.id("p1", shade, "hand"),
      target = g.id("p1", unit, "board");
    g.power("p1", rune);
    g.playerOne.hide(card, "battlefield:0");
    g.playerOne.endTurn();
    g.energy("p2", 2);
    g.playerTwo.play(g.id("p2", "ogn-058-298", "hand"), { targets: [[target]] });
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(card, { modes: [0], targets: [[target]], destinations: ["battlefield:1"] });
    settle(g);
    expect(g.state.cards[target].location).toBe("battlefield:1");
  });
  it("lets the chosen unit move between battlefields when none are open", () => {
    const recruit = "ogn-271-298";
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [shade, "ogn-146-298"], board: [...resources(), { cardId: unit }] },
        p2: {
          board: [
            { cardId: recruit, location: "battlefield:0" },
            { cardId: recruit, location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = g.id("p1", unit, "board"),
      enemy = g
        .ids("p2", recruit, "board")
        .find((id) => g.state.cards[id].location === "battlefield:0")!;
    g.energy("p1", 3);
    g.playerOne.play(g.id("p1", shade, "hand"), { modes: [1], targets: [[target]] });
    settle(g);
    g.playerOne.move([target], "battlefield:0");
    g.pass();
    g.pass();
    g.playerOne.assignDamage([enemy]);
    g.playerTwo.assignDamage([target]);
    settle(g);
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", "ogn-146-298", "hand"), { targets: [[target]] });
    settle(g);
    g.playerOne.move([target], "battlefield:1");
    expect(g.state.cards[target].location).toBe("battlefield:1");
  });
  it("moves its friendly target only to an open battlefield", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [shade], board: [...resources(), { cardId: unit }] },
        p2: { board: [{ cardId: unit, location: "battlefield:1" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", unit, "board");
    g.energy("p1", 3);
    const action = {
      type: "play" as const,
      card: g.id("p1", shade, "hand"),
      modes: [0],
      targets: [[id]],
      destinations: ["battlefield:0" as const],
    };
    g.playerOne.expectFailure({ ...action, destinations: ["battlefield:1"] });
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[id]).toMatchObject({ location: "battlefield:0", ready: true });
  });
  it.each([false, true])(
    "grants temporary Ganking only with no open battlefields: %s",
    (closed) => {
      const g = new RiftboundTestEngine(
        {
          p1: { hand: [shade], board: [...resources(), { cardId: unit }] },
          p2: {
            board: closed
              ? [
                  { cardId: unit, location: "battlefield:0" },
                  { cardId: unit, location: "battlefield:1" },
                ]
              : [],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const id = g.id("p1", unit, "board");
      g.energy("p1", 3);
      g.playerOne.play(g.id("p1", shade, "hand"), { modes: [1], targets: [[id]] });
      settle(g);
      expect(keyword(g.state, g.state.cards[id], "ganking")).toBe(closed ? 1 : 0);
      g.playerOne.endTurn();
      settle(g);
      expect(keyword(g.state, g.state.cards[id], "ganking")).toBe(0);
    },
  );
});
