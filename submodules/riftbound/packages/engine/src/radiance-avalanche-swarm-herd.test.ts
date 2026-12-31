import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const avalanche = "rad-079-167",
  swarm = "rad-080-167",
  herd = "rad-081-167",
  unit = "ogn-219-298",
  rune = "ogn-126-298";
const resources = () => Array.from({ length: 20 }, () => ({ cardId: rune }));

describe("Avalanche", () => {
  it("damages units in both bases while leaving battlefield units and gear alone", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [avalanche],
          board: [
            ...resources(),
            { cardId: unit },
            { cardId: unit, location: "battlefield:0" },
            { cardId: "ven-t04" },
            { cardId: "ogn-090-298" },
          ],
        },
        p2: { board: [{ cardId: unit }, { cardId: unit, location: "battlefield:1" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const recruit = g.id("p1", "ven-t04", "board");
    g.playerOne.energy(5);
    g.playerOne.power(rune, 2);
    g.playerOne.play(g.id("p1", avalanche, "hand"));
    g.settle();
    for (const player of ["p1", "p2"] as const)
      for (const id of g.ids(player, unit, "board"))
        expect(g.card(id).damage).toBe(g.card(id).location === `${player}:base` ? 3 : 0);
    expect(g.card(recruit).zone).toBe("removed");
    expect(g.card(g.id("p1", "ogn-090-298", "board")).damage).toBe(0);
  });
});
describe("Bloodscent Swarm", () => {
  it.each([0, 1, 2])("costs two less for each of %s conquests this turn", (conquests) => {
    const g = new RiftboundTestEngine(
        { p1: { hand: [swarm], board: [...resources(), { cardId: unit }, { cardId: unit }] } },
        ["ogn-278-298", "ogn-278-298"],
      ),
      ids = g.ids("p1", unit, "board");
    for (let i = 0; i < conquests; i++) {
      g.playerOne.move([ids[i]], i === 0 ? "battlefield:0" : "battlefield:1");
      g.pass();
      g.pass();
      g.settle();
    }
    const cost = 8 - 2 * conquests;
    g.playerOne.energy(cost - 1);
    g.playerOne.power(rune, 2);
    const action = { type: "play" as const, card: g.id("p1", swarm, "hand") };
    g.playerOne.expectFailure(action);
    g.playerOne.energy(1);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("does not discount merely holding control from an earlier turn", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [swarm], board: [...resources(), { cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.playerOne.energy(6);
    g.playerOne.power(rune, 2);
    g.playerOne.expectFailure({ type: "play", card: g.id("p1", swarm, "hand") });
  });
});
describe("Elnuk Herd", () => {
  it.each([false, true])(
    "gives another friendly unit temporary Might and recycles only from Hidden: %s",
    (hidden) => {
      const g = new RiftboundTestEngine(
          {
            p1: {
              hand: [herd],
              board: [...resources(), { cardId: unit, location: "battlefield:0" }],
            },
          },
          ["ogn-278-298", "ogn-278-298"],
        ),
        id = g.id("p1", herd, "hand"),
        target = g.id("p1", unit, "board");
      if (hidden) {
        g.power("p1", rune, 1);
        g.act("p1", { type: "hide", card: id, location: "battlefield:0" });
        g.act("p1", { type: "endTurn" });
        g.act("p2", { type: "endTurn" });
      } else g.energy("p1", 6);
      g.act("p1", { type: "play", card: id });
      g.settle({ triggerOrder: "listed" });
      expect(g.state.cards[id].zone).toBe("board");
      expect(g.attempt("p1", { type: "chooseTargets", targets: [[id]] }).ok).toBe(true);
      const action = { type: "chooseTargets" as const, targets: [[target]] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.might(target)).toBe(7);
      expect(g.card(id).zone).toBe(hidden ? "deck" : "board");
      g.playerOne.endTurn();
      expect(g.might(target)).toBe(4);
    },
  );
});
