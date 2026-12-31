import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const focus = "ven-040-166",
  unit = "ogn-219-298",
  furyUnit = "ogn-003-298",
  otherUnit = "ogn-044-298",
  hit = "ogn-005-298",
  rune = "ogn-089-298";

function action(g: RiftboundTestEngine, id: string) {
  return { type: "play" as const, card: g.id("p1", focus, "hand"), targets: [[id]] };
}
describe("Decree of Focus", () => {
  it.each([furyUnit, otherUnit])("requires an enemy Fury combatant (%s)", (foe) => {
    const g = new RiftboundTestEngine(
        {
          p1: { hand: [focus], board: [{ cardId: unit }, { cardId: rune }] },
          p2: { board: [{ cardId: foe, location: "battlefield:0" }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      ),
      id = g.id("p1", unit, "board");
    g.playerOne.move([id], "battlefield:0");
    g.playerOne.energy(1);
    const before = g.state,
      result = g.attempt("p1", action(g, id));
    expect(result.ok).toBe(foe === furyUnit);
    if (foe === furyUnit) {
      g.act("p1", action(g, id));
      g.settle();
      expect(g.might(id)).toBe(8);
    } else expect(g.state).toEqual(before);
  });
  it("rejects a unit outside combat even if an enemy Fury unit is elsewhere", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [focus], board: [{ cardId: unit }, { cardId: rune }] },
      p2: { board: [{ cardId: furyUnit, location: "battlefield:0" }] },
    });
    g.playerOne.energy(1);
    g.playerOne.expectFailure(action(g, g.id("p1", unit, "board")));
  });
  it.each([hit, "ogn-095-298"])(
    "requires an enemy Fury spell choosing the exact unit (%s)",
    (spell) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [focus],
            board: [
              { cardId: unit, location: "battlefield:0" },
              { cardId: unit },
              { cardId: rune },
            ],
          },
          p2: { hand: [spell], board: Array.from({ length: 6 }, () => ({ cardId: rune })) },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      g.playerOne.endTurn();
      g.settle();
      const ids = g.ids("p1", unit, "board");
      g.playerTwo.energy(spell === hit ? 4 : 1);
      g.playerTwo.play(g.id("p2", spell, "hand"), { targets: [[ids[0]]] });
      g.pass();
      g.playerOne.energy(1);
      g.playerOne.expectFailure(action(g, ids[1]));
      const a = action(g, ids[0]);
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(spell === hit);
      if (spell === hit) {
        g.act("p1", a);
        g.settle();
        expect(g.might(ids[0])).toBe(8);
        expect(g.card(ids[0]).damage).toBe(3);
        g.playerTwo.endTurn();
        g.settle();
        expect(g.might(ids[0])).toBe(4);
      }
    },
  );
  it("does not qualify from a friendly Fury spell", () => {
    const g = new RiftboundTestEngine({
        p1: {
          hand: [focus, hit],
          board: [
            { cardId: unit, location: "battlefield:0" },
            ...Array.from({ length: 6 }, () => ({ cardId: rune })),
          ],
        },
      }),
      id = g.id("p1", unit, "board");
    g.playerOne.energy(5);
    g.playerOne.play(g.id("p1", hit, "hand"), { targets: [[id]] });
    g.playerOne.expectFailure(action(g, id));
  });
});
