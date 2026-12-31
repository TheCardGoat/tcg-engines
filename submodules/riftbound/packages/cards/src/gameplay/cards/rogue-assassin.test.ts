import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const rogue = "ven-139-166",
  unit = "ogn-219-298",
  rune = "ogn-042-298";
function setup(combat = false) {
  return new RiftboundTestEngine(
    {
      p1: {
        legend: rogue,
        board: [{ cardId: unit }, ...Array.from({ length: 6 }, () => ({ cardId: rune }))],
      },
      p2: { board: combat ? [{ cardId: unit, location: "battlefield:0" }] : [] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empower(g: RiftboundTestEngine) {
  g.playerOne.energy(3);
  g.playerOne.power(rune);
  g.playerOne.activate(g.id("p1", rogue, "legend"), 0);
  g.settle({ triggerOrder: "listed" });
}
function move(g: RiftboundTestEngine) {
  g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
}
function withdraw(g: RiftboundTestEngine) {
  g.playerOne.activate(g.id("p1", rogue, "legend"), 1, { targets: [[g.id("p1", unit, "board")]] });
  g.settle({ triggerOrder: "listed" });
}
describe("Rogue Assassin", () => {
  for (const combat of [false, true])
    for (const empowered of [false, true])
      it(`withdraws in combat=${combat}, empowered=${empowered}`, () => {
        const g = setup(combat);
        if (empowered) empower(g);
        move(g);
        const id = g.id("p1", unit, "board"),
          version = g.card(id).version;
        const action = {
          type: "activate" as const,
          card: g.id("p1", rogue, "legend"),
          ability: 1,
          targets: [[id]],
        };
        expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
        withdraw(g);
        expect(g.card(id)).toMatchObject({
          zone: "board",
          location: "p1:base",
          ready: empowered,
          version,
        });
        expect(g.card(g.id("p1", rogue, "legend")).ready).toBe(false);
      });
  it("rejects a base unit when no showdown exists", () => {
    const g = setup();
    g.playerOne.expectFailure({
      type: "activate",
      card: g.id("p1", rogue, "legend"),
      ability: 1,
      targets: [[g.id("p1", unit, "board")]],
    });
  });
  it("rejects an enemy in the showdown", () => {
    const g = setup(true);
    move(g);
    g.playerOne.expectFailure({
      type: "activate",
      card: g.id("p1", rogue, "legend"),
      ability: 1,
      targets: [[g.id("p2", unit, "board")]],
    });
  });
  it("resolves without moving a unit during the opponent's turn", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { legend: rogue, board: [{ cardId: unit, location: "battlefield:0" }] },
        p2: { board: [{ cardId: unit }] },
      },
      ["ogn-278-298", "ogn-297-298"],
    );
    g.playerOne.endTurn();
    g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
    g.pass();
    withdraw(g);
    expect(g.card(g.id("p1", unit, "board")).location).toBe("battlefield:0");
    expect(g.card(g.id("p1", rogue, "legend")).ready).toBe(false);
  });
});
