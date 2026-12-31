import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const tornado = "ven-099-166",
  unit = "ogn-219-298",
  rune = "ogn-166-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [tornado],
        board: [
          { cardId: unit, location: "battlefield:0" },
          ...Array.from({ length: 4 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit }, { cardId: unit, location: "battlefield:1" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function hidden(g: RiftboundTestEngine) {
  const id = g.id("p1", tornado, "hand");
  g.playerOne.power(rune);
  g.playerOne.hide(id, "battlefield:0");
  g.playerOne.endTurn();
  g.settle();
  const foe = Object.values(g.state.cards).find(
    (c) => c.cardId === unit && c.location === "p2:base",
  )!.id;
  g.playerTwo.move([foe], "battlefield:0");
  if (g.state.priority !== "p1") g.pass();
  g.playerOne.play(id);
  g.settle();
  return { id, foe };
}
function finish(g: RiftboundTestEngine) {
  for (let i = 0; i < 80 && (g.state.chain.length || g.state.showdown); i++) {
    const p = g.state.prompt;
    if (p?.type === "damage")
      g.asPlayer(p.player).assignDamage(
        [...p.targets].sort(
          (a, b) => Number(g.card(a).cardId === tornado) - Number(g.card(b).cardId === tornado),
        ),
      );
    else if (p) throw new Error(p.type);
    else g.pass();
  }
}
describe("Tornado Warrior", () => {
  it("does not trigger when played from hand", () => {
    const g = setup();
    g.playerOne.energy(3);
    g.playerOne.play(g.id("p1", tornado, "hand"));
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.delayedTriggers ?? []).toHaveLength(0);
  });
  it("can decline its Hidden play trigger", () => {
    const g = setup();
    hidden(g);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle();
    expect(Object.values(g.state.cards).some((c) => c.empowered)).toBe(false);
  });
  it("empowers itself and disempowers it at the end of the opponent's turn", () => {
    const g = setup(),
      { id } = hidden(g);
    const action = { type: "chooseTargets" as const, targets: [[id]], payCost: true };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(id).empowered).toBe(true);
    finish(g);
    expect(g.card(id).zone).toBe("board");
    g.playerTwo.endTurn();
    g.settle();
    expect(g.card(id).empowered).toBe(false);
  });
  it("allows an enemy here but rejects a unit at another battlefield", () => {
    const g = setup(),
      { foe } = hidden(g),
      remote = Object.values(g.state.cards).find(
        (c) => c.cardId === unit && c.location === "battlefield:1",
      )!.id;
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[remote]], payCost: true });
    g.playerOne.chooseTargets([[foe]], { payCost: true });
    g.settle();
    expect(g.card(foe).empowered).toBe(true);
  });
});
