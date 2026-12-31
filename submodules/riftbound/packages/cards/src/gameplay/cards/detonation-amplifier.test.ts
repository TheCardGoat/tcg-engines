import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const amp = "rad-017-167",
  death = "ogn-096-298",
  rune = "ogn-007-298",
  kill = "rad-013-167",
  gear = "ogn-090-298";
function setup(
  location: "battlefield:0" | "battlefield:1" = "battlefield:0",
  owner: "p1" | "p2" = "p1",
  count = 1,
) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [amp, kill],
        board: [
          ...Array.from({ length: count }, () => ({
            cardId: amp,
            location: "battlefield:0" as const,
          })),
          { cardId: gear },
          ...Array.from({ length: 10 }, () => ({ cardId: rune })),
          ...(owner === "p1" ? [{ cardId: death, location }] : []),
        ],
      },
      p2: { board: owner === "p2" ? [{ cardId: death, location }] : [] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

describe("Detonation Amplifier", () => {
  it("can be deployed to a battlefield but not played to base", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [amp],
          board: Array.from({ length: 5 }, () => ({ cardId: rune })),
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.energy("p1", 4);
    g.power("p1", rune);
    const card = g.id("p1", amp, "hand");
    g.playerOne.expectFailure({ type: "play", card, location: "p1:base" });
    g.playerOne.play(card, { location: "battlefield:0" });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.cards[card].location).toBe("battlefield:0");
  });
  it("dies when an opponent holds its battlefield", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: amp, location: "battlefield:0" }] },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", amp, "board");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.state.cards[source].zone).toBe("trash");
  });
  it("keeps the local bonus when Amplifier dies in the same batch as the Deathknell gear", () => {
    // Deploy restricts play locations, not an existing object's ability to remain at base.
    const g = new RiftboundTestEngine({
      p1: {
        hand: ["ogn-022-298"],
        board: [
          { cardId: amp },
          { cardId: "unl-078-219" },
          ...Array.from({ length: 9 }, () => ({ cardId: rune })),
        ],
      },
    });
    g.playerOne.energy(5);
    g.playerOne.power(rune, 2);
    g.playerOne.play(g.id("p1", "ogn-022-298", "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(g.id("p1", amp, "trash")).toBeTruthy();
    expect(g.ids("p1", "unl-t07", "board")).toHaveLength(2);
  });

  it.each([
    ["battlefield:0", "p1", 1, 2],
    ["battlefield:1", "p1", 1, 1],
    ["battlefield:0", "p2", 1, 1],
    ["battlefield:0", "p1", 2, 3],
  ] as const)(
    "Deathknell at %s for %s with %i Amplifiers draws %i",
    (location, owner, count, draws) => {
      const g = setup(location, owner, count),
        before = g.asPlayer(owner).state.hand.length;
      g.playerOne.energy(3);
      g.playerOne.power(rune);
      g.playerOne.play(g.id("p1", kill, "hand"), {
        modes: [0],
        targets: [[g.id(owner, death, "board")]],
      });
      g.settle({ triggerOrder: "listed" });
      expect(g.asPlayer(owner).state.hand.length).toBe(before + draws - (owner === "p1" ? 1 : 0));
    },
  );
  it.each([false, true])("optionally sacrifices another friendly gear on entry (pay=%s)", (pay) => {
    const g = setup();
    g.playerOne.energy(4);
    g.playerOne.power(rune);
    const id = g.id("p1", amp, "hand"),
      paid = g.id("p1", gear, "board"),
      before = g.playerOne.state.hand.length;
    g.playerOne.play(id, { location: "battlefield:1" });
    g.settle({ triggerOrder: "listed" });
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true, costs: [[id]] });
    const action = {
      type: "chooseTargets" as const,
      targets: [],
      payCost: pay,
      costs: pay ? [[paid]] : undefined,
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(paid).zone).toBe(pay ? "trash" : "board");
    expect(g.playerOne.state.hand.length).toBe(before - 1 + (pay ? 1 : 0));
  });
});
