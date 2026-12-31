import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const sands = "ven-039-166",
  spell = "ogn-095-298",
  mind = "ogn-089-298",
  calm = "ogn-042-298",
  unit = "ogn-219-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [spell, spell, spell],
        board: [{ cardId: unit }, ...Array.from({ length: 8 }, () => ({ cardId: mind }))],
      },
      p2: {
        hand: [sands, sands, spell, "ogn-064-298"],
        board: Array.from({ length: 10 }, () => ({ cardId: calm })),
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function cast(g: RiftboundTestEngine, player: "p1" | "p2" = "p1") {
  g.asPlayer(player).energy(1);
  const id = g.id(player, spell, "hand");
  g.asPlayer(player).play(id, { targets: [[g.id("p1", unit, "board")]] });
  return id;
}
function counter(g: RiftboundTestEngine, target: string) {
  g.playerTwo.energy(1);
  g.playerTwo.power(calm);
  const action = { type: "play" as const, card: g.id("p2", sands, "hand"), targets: [[target]] };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
  g.act("p2", action);
  g.settle();
}
describe("Crumbling Sands", () => {
  it("may choose the opponent's only spell but does not counter it", () => {
    const g = setup(),
      deck = g.playerOne.state.deck.length,
      target = cast(g);
    g.pass();
    counter(g, target);
    expect(g.playerOne.state.deck.length).toBe(deck - 1);
  });
  it.each([0, 1])(
    "can counter spell %i when two opponent spells are still on the chain",
    (index) => {
      const g = setup(),
        deck = g.playerOne.state.deck.length;
      const targets = [cast(g), cast(g)];
      g.pass();
      counter(g, targets[index]);
      expect(g.playerOne.state.deck.length).toBe(deck - 1);
      expect(g.card(targets[index]).zone).toBe("trash");
    },
  );
  it("counts an already resolved opponent spell", () => {
    const g = setup();
    cast(g);
    g.settle();
    const deck = g.playerOne.state.deck.length,
      target = cast(g);
    g.pass();
    counter(g, target);
    expect(g.playerOne.state.deck.length).toBe(deck);
  });
  it("counts an already countered opponent spell", () => {
    const g = setup(),
      first = cast(g);
    g.pass();
    g.playerTwo.energy(3);
    g.playerTwo.power(calm, 2);
    g.playerTwo.play(g.id("p2", "ogn-064-298", "hand"), { targets: [[first]] });
    g.settle();
    const deck = g.playerOne.state.deck.length,
      target = cast(g);
    g.pass();
    counter(g, target);
    expect(g.playerOne.state.deck.length).toBe(deck);
  });
  it("can counter its controller's spell when an opponent has played a different spell", () => {
    const g = setup();
    cast(g);
    g.pass();
    const deck = g.playerTwo.state.deck.length,
      target = cast(g, "p2");
    counter(g, target);
    expect(g.playerTwo.state.deck.length).toBe(deck);
  });
  it("does not count the counter controller's other spells", () => {
    const g = setup(),
      deck = g.playerOne.state.deck.length,
      target = cast(g);
    g.pass();
    cast(g, "p2");
    counter(g, target);
    expect(g.playerOne.state.deck.length).toBe(deck - 1);
  });
  it("clears spell finalizations when the turn changes", () => {
    const g = setup();
    cast(g);
    g.settle();
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    const deck = g.playerOne.state.deck.length,
      target = cast(g);
    g.pass();
    counter(g, target);
    expect(g.playerOne.state.deck.length).toBe(deck - 1);
  });
  it("checks the condition on resolution after an opponent adds another spell in response", () => {
    const g = setup(),
      deck = g.playerOne.state.deck.length,
      target = cast(g);
    g.pass();
    g.playerTwo.energy(1);
    g.playerTwo.power(calm);
    g.playerTwo.play(g.id("p2", sands, "hand"), { targets: [[target]] });
    g.pass();
    cast(g);
    g.settle();
    expect(g.playerOne.state.deck.length).toBe(deck - 1);
  });
});
