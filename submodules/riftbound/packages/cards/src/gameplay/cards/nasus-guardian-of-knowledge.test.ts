import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const nasus = "ven-063-166",
  unit = "ogn-219-298",
  kill = "ogn-213-298",
  order = "ogn-214-298",
  mind = "ogn-089-298";
function setup() {
  const resources = () => [
    ...Array.from({ length: 20 }, () => ({ cardId: order })),
    ...Array.from({ length: 10 }, () => ({ cardId: mind })),
  ];
  const g = new RiftboundTestEngine(
    {
      p1: {
        hand: [kill, kill, kill],
        runeDeck: [mind, mind, mind, mind],
        board: [{ cardId: nasus }, { cardId: unit }, ...resources()],
      },
      p2: {
        hand: [kill],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
          { cardId: unit },
          ...resources(),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  g.playerOne.move([g.id("p1", nasus, "board"), g.id("p1", unit, "board")], "battlefield:0");
  return g;
}

function enemies(g: RiftboundTestEngine) {
  return Object.values(g.state.cards)
    .filter((c) => c.controller === "p2" && c.cardId === unit && c.zone === "board")
    .map((c) => c.id);
}
function cast(g: RiftboundTestEngine, targets: string[], player: "p1" | "p2" = "p1") {
  while (g.state.priority !== player) g.pass();
  g.asPlayer(player).energy(2);
  g.asPlayer(player).power(order, 1);
  const action = {
    type: "play" as const,
    card: g.id(player, kill, "hand"),
    targets: [[targets[0]]],
  };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), player, action).ok).toBe(true);
  g.act(player, action);
  g.settle({ triggerOrder: "listed" });
}
describe("Nasus, Guardian of Knowledge", () => {
  it("channels one exhausted rune for the first enemy death here, not the second", () => {
    const g = setup(),
      [a, b] = enemies(g),
      top = g.playerOne.state.runeDeck[0];
    cast(g, [a]);
    expect(g.card(top)).toMatchObject({ zone: "board", controller: "p1", ready: false });
    expect(g.playerOne.state.runeDeck).toHaveLength(4);
    cast(g, [b]);
    expect(g.playerOne.state.runeDeck).toHaveLength(5);
  });
  it("ignores friendly and remote deaths without spending the once-per-turn trigger", () => {
    const g = setup(),
      [a, , remote] = enemies(g);
    cast(g, [g.id("p1", unit, "board")]);
    cast(g, [remote]);
    expect(g.playerOne.state.runeDeck).toHaveLength(6);
    cast(g, [a]);
    expect(g.playerOne.state.runeDeck).toHaveLength(6);
  });
  it("resets for the opponent's turn and counts an enemy killed by that opponent", () => {
    const g = setup(),
      initial = [...g.playerOne.state.runeDeck],
      [a, b] = enemies(g);
    cast(g, [a]);
    cast(g, [b]);
    for (let i = 0; i < 20 && g.state.showdown; i++) g.pass();
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    const enemy = Object.values(g.state.cards).find(
      (c) => c.controller === "p2" && c.cardId === unit && c.location === "p2:base",
    )!;
    g.playerTwo.move([enemy.id], "battlefield:0");
    cast(g, [enemy.id], "p2");
    expect(initial.filter((id) => g.card(id).zone === "board")).toHaveLength(2);
  });
  it("does not trigger when Nasus dies simultaneously with the enemy", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: nasus }], runeDeck: [mind, mind] },
        p2: { board: [{ cardId: nasus, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const own = g.id("p1", nasus, "board"),
      enemy = g.id("p2", nasus, "board");
    g.playerOne.move([own], "battlefield:0");
    for (let i = 0; i < 30 && !g.state.prompt; i++) g.pass();
    for (let i = 0; i < 2; i++) {
      const prompt = g.state.prompt;
      if (prompt?.type !== "damage") throw new Error("Expected damage");
      g.asPlayer(prompt.player).assignDamage(prompt.targets);
    }
    g.settle({ triggerOrder: "listed" });
    expect(g.card(own).zone).toBe("trash");
    expect(g.card(enemy).zone).toBe("trash");
    expect(g.playerOne.state.runeDeck).toHaveLength(2);
  });
});
