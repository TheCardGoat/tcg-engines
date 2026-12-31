import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
const unit = "ogn-219-298",
  rune = "ogn-089-298",
  spell = "rad-047-167",
  retreat = "ogn-104-298";
const resources = () => Array.from({ length: 12 }, () => ({ cardId: rune }));

describe("Ekko, Ingenious", () => {
  it.each(["rad-061-167", "rad-061a-167"])(
    "returns a friendly unit as a mandatory cost for %s and can Gank",
    (ekko) => {
      const g = new RiftboundTestEngine(
        {
          p1: { hand: [ekko], board: [...resources(), { cardId: unit }] },
          p2: { board: [{ cardId: unit }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const payment = g.id("p1", unit, "board");
      g.playerOne.energy(3);
      const action = { type: "play" as const, card: g.id("p1", ekko, "hand"), costs: [[payment]] };
      g.playerOne.expectFailure({ ...action, costs: [] });
      g.playerOne.expectFailure({ ...action, costs: [[g.id("p2", unit, "board")]] });
      g.act("p1", action);
      expect(g.card(payment).zone).toBe("hand");
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
      const id = g.id("p1", ekko, "board");
      g.playerOne.move([id], "battlefield:0");
      g.pass();
      g.pass();
      g.settle();
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
      expect(g.attempt("p1", { type: "move", cards: [id], destination: "battlefield:1" }).ok).toBe(
        true,
      );
    },
  );
});
describe("Kai'Sa, Rebel", () => {
  it.each(["rad-063-167", "rad-sp4-005"])(
    "grants Reaction to a normal spell in a showdown for %s",
    (kaisa) => {
      const g = new RiftboundTestEngine(
        {
          p1: { hand: [spell], board: [...resources(), { cardId: kaisa }] },
          p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const id = g.id("p1", kaisa, "board"),
        target = g.id("p2", unit, "board");
      expect(g.might(id)).toBe(5);
      g.playerOne.energy(3);
      g.playerOne.move([id], "battlefield:0");
      g.settle();
      g.playerOne.chooseTargets([[target]]);
      if (g.state.priority !== "p1") g.pass();
      const action = { type: "play" as const, card: g.id("p1", spell, "hand") };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      expect([...suggestedActions(g.state, "p1")]).toEqual(
        expect.arrayContaining([expect.objectContaining(action)]),
      );
      g.act("p1", action);
      g.settle();
      expect(g.might(target)).toBe(3);
    },
  );
  it("does not grant the timing at another unit’s showdown", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [spell, retreat],
          board: [...resources(), { cardId: "rad-063-167" }, { cardId: unit }],
        },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", "rad-063-167", "board");
    g.playerOne.energy(4);
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    g.settle();
    g.playerOne.expectFailure({ type: "play", card: g.id("p1", spell, "hand") });
    // At this other unit’s showdown Kai’Sa is still in base, so her presence grants nothing.
    expect(g.card(id).location).toBe("p1:base");
  });
});

it("ends Kai’Sa’s timing grant as soon as she leaves the showdown", () => {
  const g = new RiftboundTestEngine(
    {
      p1: { hand: [spell, retreat], board: [...resources(), { cardId: "rad-063-167" }] },
      p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const id = g.id("p1", "rad-063-167", "board"),
    target = g.id("p2", unit, "board");
  g.playerOne.energy(4);
  g.playerOne.move([id], "battlefield:0");
  g.settle();
  g.playerOne.chooseTargets([[target]]);
  if (g.state.priority !== "p1") g.pass();
  g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[id]] });
  g.pass();
  g.pass();
  expect(g.card(id).zone).toBe("hand");
  if (g.state.priority !== "p1") g.pass();
  g.playerOne.expectFailure({ type: "play", card: g.id("p1", spell, "hand") });
});
