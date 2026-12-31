import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const bomb = "token:bomb",
  demo = "rad-001-167",
  big = "ogn-088-298",
  rune = "ogn-214-298",
  salvage = "ogn-224-298";
function setup(enemy = true) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [demo, salvage],
        board: [
          { cardId: bomb, location: "battlefield:0" },
          { cardId: bomb, location: "battlefield:0" },
          { cardId: bomb, location: "battlefield:1" },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        board: [
          { cardId: bomb, location: "battlefield:0" },
          ...(enemy ? [{ cardId: big, location: "battlefield:0" as const }] : []),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function kill(g: RiftboundTestEngine) {
  g.playerOne.energy(2);
  g.playerOne.power(rune);
  g.playerOne.play(g.id("p1", salvage, "hand"), { targets: [[g.ids("p1", bomb, "board")[0]]] });
  g.settle({ triggerOrder: "listed" });
}
describe("Bomb tokens", () => {
  it.each(["battlefield:0", "battlefield:1"] as const)(
    "Demolitionist plays a ready Bomb to %s",
    (location) => {
      const g = setup();
      g.playerOne.energy(2);
      g.playerOne.play(g.id("p1", demo, "hand"));
      g.settle({ triggerOrder: "listed" });
      expect(g.state.prompt).toMatchObject({
        type: "token",
        cardId: bomb,
        locations: ["battlefield:0", "battlefield:1"],
      });
      g.playerOne.expectFailure({ type: "chooseLocation", location: "p1:base" });
      const a = { type: "chooseLocation" as const, location };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
      g.act("p1", a);
      g.settle({ triggerOrder: "listed" });
      expect(g.ids("p1", bomb, "board")).toHaveLength(4);
      const added = g.ids("p1", bomb, "board").at(-1)!;
      expect(g.card(added)).toMatchObject({ location, ready: true });
    },
  );
  it("chains friendly Bomb deaths here without affecting distant or enemy Bombs", () => {
    const g = setup(),
      target = g.id("p2", big, "board");
    kill(g);
    for (let i = 0; i < 2; i++) {
      expect(g.state.prompt?.type).toBe("targets");
      g.playerOne.chooseTargets([[target]]);
      g.settle({ triggerOrder: "listed" });
    }
    expect(g.card(target).damage).toBe(4);
    expect(g.ids("p1", bomb, "board")).toHaveLength(1);
    expect(g.card(g.id("p1", bomb, "board")).location).toBe("battlefield:1");
    expect(g.ids("p2", bomb, "board")).toHaveLength(1);
  });
  it("does not detonate the other Bomb when there is no legal enemy target", () => {
    const g = setup(false);
    kill(g);
    expect(g.state.prompt).toBeUndefined();
    expect(g.ids("p1", bomb, "board")).toHaveLength(2);
  });
  it("rejects friendly units and enemies at another location as Deathknell targets", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [salvage],
          board: [
            { cardId: bomb, location: "battlefield:0" },
            { cardId: big },
            ...Array.from({ length: 5 }, () => ({ cardId: rune })),
          ],
        },
        p2: {
          board: [
            { cardId: big, location: "battlefield:0" },
            { cardId: big, location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    kill(g);
    for (const id of [g.id("p1", big, "board"), g.ids("p2", big, "board")[1]])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
  });
});
