import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const protector = "ven-129-166",
  small = "ogn-044-298",
  enemy = "ogn-088-298",
  retreat = "ogn-104-298",
  rune = "ogn-126-298";
function setup(count: number) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [retreat],
        board: [
          { cardId: protector },
          ...Array.from({ length: count }, () => ({ cardId: small })),
          { cardId: small, location: "battlefield:1" },
          { cardId: "ogn-090-298" },
          { cardId: rune },
        ],
      },
      p2: { board: [{ cardId: enemy, location: "battlefield:0" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function attack(g: RiftboundTestEngine) {
  const cards = Object.values(g.state.cards)
    .filter(
      (c) =>
        c.controller === "p1" && c.location === "p1:base" && [small, protector].includes(c.cardId),
    )
    .map((c) => c.id);
  g.playerOne.move(cards, "battlefield:0");
}
function damagePrompt(g: RiftboundTestEngine) {
  for (let i = 0; i < 30 && !g.state.prompt; i++) g.pass();
  expect(g.state.prompt?.type).toBe("damage");
}
function finish(g: RiftboundTestEngine) {
  for (let i = 0; i < 30 && g.state.showdown; i++) {
    const p = g.state.prompt;
    if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
    else g.pass();
  }
}
describe("Sacred Protector", () => {
  it.each([0, 1, 2])("contributes six combat damage only with one companion (%i)", (count) => {
    const g = setup(count),
      id = g.id("p1", protector, "board"),
      foe = g.id("p2", enemy, "board");
    attack(g);
    damagePrompt(g);
    expect(g.might(id)).toBe(6);
    expect(g.state.prompt).toMatchObject({
      type: "damage",
      player: "p1",
      amount: count * 2 + (count === 1 ? 6 : 0),
    });
    const action = { type: "assignDamage" as const, order: [foe] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    finish(g);
    expect(g.card(foe).zone).toBe(count === 1 ? "trash" : "board");
    expect(g.card(id).zone).toBe("trash");
  });
  it.each([1, 2])("rechecks after one companion leaves the combat (%i initially)", (count) => {
    const g = setup(count);
    g.playerOne.energy(1);
    attack(g);
    const companion = Object.values(g.state.cards).find(
      (c) => c.controller === "p1" && c.cardId === small && c.location === "battlefield:0",
    )!.id;
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[companion]] });
    damagePrompt(g);
    expect(g.state.prompt).toMatchObject({
      type: "damage",
      player: "p1",
      amount: count === 1 ? 0 : 8,
    });
  });
});
