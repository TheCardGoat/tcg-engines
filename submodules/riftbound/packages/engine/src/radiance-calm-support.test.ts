import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword } from "./index.ts";
const hunker = "rad-034-167",
  bloom = "rad-035-167",
  raptor = "rad-036-167",
  unit = "ogn-219-298";
const runes = { calm: "ogn-042-298", order: "ogn-214-298", fury: "ogn-007-298" };

function fund(g: RiftboundTestEngine, id: string) {
  const c = getGameplayCard(id).cost;
  g.playerOne.energy(c.energy);
  if (c.power) g.playerOne.power(id === "rad-013-167" ? runes.fury : runes.calm, c.power);
}
describe("Radiance Calm support", () => {
  it("Hunker Down readies, draws, and prevents movement for both players until turn end", () => {
    const g = new RiftboundTestEngine({
        p1: { hand: [hunker], board: [{ cardId: unit, ready: false }, { cardId: runes.calm }] },
      }),
      target = g.id("p1", unit, "board");
    fund(g, hunker);
    g.playerOne.play(g.id("p1", hunker, "hand"), { targets: [[target]] });
    g.settle();
    expect(g.card(target)).toMatchObject({ ready: true, cannotMoveBy: ["p1", "p2"] });
    expect(g.playerOne.state.hand).toHaveLength(1);
    g.playerOne.expectFailure({ type: "move", cards: [target], destination: "battlefield:0" });
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    expect(g.card(target).cannotMoveBy ?? []).toEqual([]);
    g.playerOne.move([target], "battlefield:0");
    expect(g.card(target).location).toBe("battlefield:0");
  });
  it("Bloom's entry bonus enables its Mighty exhaust payment immediately", () => {
    const g = new RiftboundTestEngine({
        p1: {
          hand: [bloom],
          board: [{ cardId: unit }, ...Array.from({ length: 3 }, () => ({ cardId: runes.calm }))],
        },
      }),
      target = g.id("p1", unit, "board");
    fund(g, bloom);
    g.playerOne.play(g.id("p1", bloom, "hand"));
    g.settle();
    g.playerOne.chooseTargets([[target]]);
    g.settle();
    expect(g.might(target)).toBe(7);
    const gear = g.id("p1", bloom, "board"),
      action = { type: "activate" as const, card: gear, ability: 0, costs: [[target]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(target).ready).toBe(false);
    expect(g.card(gear).ready).toBe(false);
    expect(g.playerOne.state.hand).toHaveLength(1);
    g.playerOne.endTurn();
    expect(g.might(target)).toBe(4);
  });
  it("Bloom rejects insufficient Might, exhausted units, and enemy payments", () => {
    const g = new RiftboundTestEngine({
        p1: {
          board: [{ cardId: bloom }, { cardId: unit }, { cardId: unit, buff: 1, ready: false }],
        },
        p2: { board: [{ cardId: unit, buff: 1 }] },
      }),
      card = g.id("p1", bloom, "board");
    for (const paid of [...g.ids("p1", unit, "board"), g.id("p2", unit, "board")])
      g.playerOne.expectFailure({ type: "activate", card, ability: 0, costs: [[paid]] });
    expect(g.card(card).ready).toBe(true);
  });
  it.each([
    ["battlefield:0", true, "p2", 1],
    ["battlefield:1", true, "p2", 0],
    ["battlefield:0", false, "p2", 0],
    ["battlefield:0", true, "p1", 0],
  ] as const)(
    "Raptor observes only local stunned enemy deaths (%s, %s, %s)",
    (location, stunned, owner, draw) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: ["rad-013-167", ...(stunned ? ["ogn-050-298"] : [])],
            board: [
              {
                cardId: raptor,
                ...(owner === "p2" && location === "battlefield:0"
                  ? {}
                  : { location: "battlefield:0" as const }),
              },
              ...(owner === "p1" ? [{ cardId: unit, location }] : []),
              ...Array.from({ length: 12 }, () => ({ cardId: runes.fury })),
              ...Array.from({ length: 12 }, () => ({ cardId: runes.calm })),
            ],
          },
          p2: { board: owner === "p2" ? [{ cardId: unit, location }] : [] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const target = g.id(owner, unit, "board");
      expect(keyword(g.state, g.card(g.id("p1", raptor, "board")), "deflect")).toBe(1);
      if (stunned) {
        fund(g, "ogn-050-298");
        g.playerOne.play(g.id("p1", "ogn-050-298", "hand"), { targets: [[target]] });
        g.settle();
        expect(g.card(target).stunned).toBe(true);
      }
      if (owner === "p2" && location === "battlefield:0") {
        g.playerOne.move([g.id("p1", raptor, "board")], "battlefield:0");
        g.settle();
        if (g.state.priority !== "p1") g.pass();
      }
      fund(g, "rad-013-167");
      g.playerOne.play(g.id("p1", "rad-013-167", "hand"), { modes: [0], targets: [[target]] });
      g.settle();
      expect(g.card(target).zone).toBe("trash");
      expect(g.playerOne.state.hand).toHaveLength(draw);
    },
  );
});
