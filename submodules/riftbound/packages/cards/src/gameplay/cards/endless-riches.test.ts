import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
const riches = "ven-022-166",
  unit = "ogn-219-298",
  spell = "ogn-095-298";
const runes = testRunes;
const resources = () => runeBoard(8);
function settle(g: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const p = g.state.prompt;
    if (p?.type === "deathReplacement") {
      const o = p.options[0];
      g.asPlayer(p.player).chooseDeathReplacement(o.unit, o.id);
    } else if (p || !g.state.chain.length) return;
    else g.pass();
  }
  throw new Error("Unsettled");
}
function cast(
  g: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  zone: "hand" | "trash" = "hand",
) {
  const c = getGameplayCard(id).cost;
  g.playerOne.energy(c.energy);
  if (c.power) g.playerOne.power(runes[c.domains[0]], c.power);
  g.playerOne.play(g.id("p1", id, zone), { targets });
  settle(g);
}
describe("Endless Riches", () => {
  it("banishes hand and trash before burning seven into the newly emptied trash", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [riches, spell], trash: [unit], deck: Array(10).fill(unit), board: resources() },
    });
    const hand = g.id("p1", spell, "hand"),
      old = g.id("p1", unit, "trash");
    cast(g, riches);
    expect(g.card(hand).zone).toBe("banished");
    expect(g.card(old).zone).toBe("banished");
    expect(g.playerOne.state.hand).toHaveLength(0);
    expect(g.playerOne.state.trash).toHaveLength(7);
    expect(g.playerOne.state.deck).toHaveLength(3);
  });
  it("plays units and spells from trash at printed cost, then banishes resolved spells", () => {
    const g = new RiftboundTestEngine({
      p1: { trash: [unit, spell], board: [{ cardId: riches }, ...resources()] },
    });
    cast(g, unit, [], "trash");
    const target = g.id("p1", unit, "board");
    cast(g, spell, [[target]], "trash");
    expect(g.ids("p1", spell, "banished")).toHaveLength(1);
    expect(g.playerOne.state.hand).toHaveLength(1);
  });
  it("replaces discards without recording discard events", () => {
    const discardUnit = "ogn-003-298",
      g = new RiftboundTestEngine({
        p1: { hand: [discardUnit, unit], board: [{ cardId: riches }, ...resources()] },
      });
    const id = g.id("p1", unit, "hand");
    cast(g, discardUnit);
    g.playerOne.chooseCards([id]);
    settle(g);
    expect(g.card(id).zone).toBe("banished");
    expect(g.playerOne.state.discardedThisTurn ?? 0).toBe(0);
  });
  it("skips the owner's phase draw but not effect draws", () => {
    const g = new RiftboundTestEngine({
      p1: { board: [{ cardId: riches }, ...resources()], trash: [spell] },
      p2: {},
    });
    g.playerOne.endTurn();
    expect(g.playerTwo.state.hand).toHaveLength(1);
    g.playerTwo.endTurn();
    expect(g.playerOne.state.hand).toHaveLength(0);
  });
  it("banishes killed units without recording a death", () => {
    const tiny = "ogn-216-298",
      g = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-005-298"],
            board: [
              { cardId: riches },
              { cardId: tiny, location: "battlefield:0" },
              ...resources(),
            ],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
    const id = g.id("p1", tiny, "board");
    cast(g, "ogn-005-298", [[id]]);
    expect(g.card(id).zone).toBe("banished");
    expect(g.playerOne.state.unitsDiedThisTurn ?? 0).toBe(0);
    expect(g.state.events.some((e) => e.type === "killed" && e.card === id)).toBe(false);
  });
  it("replaces simultaneous gear deaths including its own, then removes trash permission", () => {
    const sweep = "ogn-022-298",
      g = new RiftboundTestEngine({
        p1: {
          hand: [sweep],
          trash: [unit],
          board: [{ cardId: riches }, { cardId: "ogn-090-298" }, ...resources()],
        },
      });
    cast(g, sweep);
    expect(g.ids("p1", riches, "banished")).toHaveLength(1);
    expect(g.ids("p1", "ogn-090-298", "banished")).toHaveLength(1);
    g.playerOne.energy(4);
    const a = { type: "play" as const, card: g.id("p1", unit, "trash") };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(false);
  });
});
