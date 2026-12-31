import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const field = "ven-166-166",
  unit = "ogn-219-298",
  spell = "ogn-095-298";
function setup(defenders = 1, attackers = 1) {
  return new RiftboundTestEngine(
    {
      p1: { hand: [spell], board: Array.from({ length: attackers }, () => ({ cardId: unit })) },
      p2: {
        hand: [spell],
        board: Array.from({ length: defenders }, () => ({
          cardId: unit,
          location: "battlefield:0" as const,
        })),
      },
    },
    [field, "ogn-278-298"],
  );
}

function attack(
  g: RiftboundTestEngine,
  location: "battlefield:0" | "battlefield:1" = "battlefield:0",
) {
  const cards = Object.values(g.state.cards)
    .filter((c) => c.controller === "p1" && c.zone === "board")
    .map((c) => c.id);
  g.playerOne.move(cards, location);
}
describe("Threshold of the Gray", () => {
  it.each([1, 2])("adds one Energy per player, not per designated unit (%i)", (count) => {
    const g = setup(count, count);
    attack(g);
    expect(g.playerOne.state.energy).toBe(1);
    expect(g.playerTwo.state.energy).toBe(1);
    expect(g.state.chain).toHaveLength(0);
    expect(
      applyAction(JSON.parse(JSON.stringify(g.state)), g.state.priority, { type: "pass" }).ok,
    ).toBe(true);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(1);
    expect(g.playerTwo.state.energy).toBe(1);
  });
  it("does not trigger for an uncontested showdown", () => {
    const g = setup(0);
    attack(g);
    g.settle({ triggerOrder: "listed" });
    expect(g.state.chain).toHaveLength(0);
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerTwo.state.energy).toBe(0);
  });
  it("does not trigger for a showdown at another battlefield", () => {
    const g = setup();
    attack(g, "battlefield:1");
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerTwo.state.energy).toBe(0);
  });
  it("lets each player spend the granted Energy on a Reaction", () => {
    const g = setup();
    attack(g);
    g.settle({ triggerOrder: "listed" });
    for (const player of ["p1", "p2"] as const) {
      if (g.state.priority !== player) g.pass();
      g.asPlayer(player).play(g.id(player, spell, "hand"), {
        targets: [[g.id(player, unit, "board")]],
      });
      expect(g.asPlayer(player).state.energy).toBe(0);
    }
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerTwo.state.energy).toBe(0);
  });
  it("triggers when a defender joins an initially uncontested showdown", () => {
    const chaos = "ogn-166-298",
      ride = "ogn-173-298";
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: unit }] },
        p2: {
          hand: [ride],
          board: [{ cardId: unit }, ...Array.from({ length: 3 }, () => ({ cardId: chaos }))],
        },
      },
      [field, "ogn-278-298"],
    );
    attack(g);
    expect(g.state.showdown?.combat).toBe(false);
    g.pass();
    g.playerTwo.energy(2);
    g.playerTwo.power(chaos);
    g.playerTwo.play(g.id("p2", ride, "hand"), {
      targets: [[g.id("p2", unit, "board")]],
      destinations: ["battlefield:0"],
    });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.showdown?.combat).toBe(true);
    expect(g.playerOne.state.energy).toBe(1);
    expect(g.playerTwo.state.energy).toBe(1);
  });
});
