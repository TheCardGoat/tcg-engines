import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const ziggs = "rad-023-167",
  bomb = "token:bomb",
  big = "ogn-088-298",
  rune = "ogn-214-298",
  salvage = "ogn-224-298",
  sands = "rad-013-167";
function setup(count = 1, enemy = false) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [ziggs, salvage, sands, "ogn-104-298"],
        board: [
          { cardId: bomb, location: "battlefield:0" },
          ...Array.from({ length: enemy ? 0 : count }, () => ({ cardId: ziggs })),
          ...Array.from({ length: 10 }, () => ({ cardId: rune })),
          { cardId: "ogn-007-298" },
        ],
      },
      p2: {
        board: [{ cardId: big, location: "battlefield:0" }, ...(enemy ? [{ cardId: ziggs }] : [])],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function killBomb(g: RiftboundTestEngine) {
  g.playerOne.energy(2);
  g.playerOne.power(rune);
  g.playerOne.play(g.id("p1", salvage, "hand"), { targets: [[g.id("p1", bomb, "board")]] });
  g.settle();
}
describe("Ziggs, Short-Fused", () => {
  it.each([
    [1, false, 3],
    [2, false, 4],
    [1, true, 2],
  ] as const)("gear Deathknell with %i Ziggs (enemy=%s) deals %i", (count, enemy, damage) => {
    const g = setup(count, enemy),
      target = g.id("p2", big, "board");
    killBomb(g);
    const a = { type: "chooseTargets" as const, targets: [[target]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    g.settle();
    expect(g.card(target).damage).toBe(damage);
  });
  it("does not boost a spell's damage", () => {
    const g = setup(),
      target = g.id("p2", big, "board");
    g.playerOne.energy(3);
    g.playerOne.power("ogn-007-298");
    g.playerOne.play(g.id("p1", sands, "hand"), { modes: [0], targets: [[target]] });
    g.settle();
    expect(g.card(target).damage).toBe(4);
  });
  it("loses the bonus if Ziggs leaves before the gear ability resolves", () => {
    const g = setup(),
      target = g.id("p2", big, "board");
    killBomb(g);
    g.playerOne.chooseTargets([[target]]);
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), {
      targets: [[g.id("p1", ziggs, "board")]],
    });
    g.settle();
    expect(g.card(target).damage).toBe(2);
  });
  it.each([ziggs, "rad-023a-167"])("%s plays a Bomb on entry", (cardId) => {
    const g = new RiftboundTestEngine({
      p1: { hand: [cardId], board: Array.from({ length: 8 }, () => ({ cardId: "ogn-007-298" })) },
    });
    g.playerOne.energy(5);
    g.playerOne.power("ogn-007-298");
    g.playerOne.play(g.id("p1", cardId, "hand"));
    g.settle();
    g.playerOne.chooseLocation("battlefield:0");
    g.settle();
    expect(g.ids("p1", bomb, "board")).toHaveLength(1);
  });
});
