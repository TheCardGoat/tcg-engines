import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const ward = "rad-039-167",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  rune = "ogn-214-298";

describe("Ephemeral Ward", () => {
  it("grants a stacking bonus to friendly units anywhere, not enemies", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: ward },
            { cardId: ward },
            { cardId: unit },
            { cardId: unit, location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: unit }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    for (const id of g.ids("p1", unit, "board")) expect(g.might(id)).toBe(8);
    expect(g.might(g.id("p2", unit, "board"))).toBe(4);
  });
  it("keeps the bonus until its unit-play trigger resolves, then rechecks lethal damage", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [unit],
        board: [
          { cardId: ward },
          { cardId: unit, damage: 5 },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
    });
    const aura = g.id("p1", ward, "board"),
      injured = g.id("p1", unit, "board"),
      newUnit = g.id("p1", unit, "hand"),
      cost = getGameplayCard(unit).cost;
    g.playerOne.energy(cost.energy);
    if (cost.power) g.playerOne.power(rune, cost.power);
    g.playerOne.play(newUnit);
    expect(g.card(aura).zone).toBe("board");
    expect(g.might(newUnit)).toBe(6);
    expect(
      applyAction(JSON.parse(JSON.stringify(g.state)), g.state.priority, { type: "pass" }).ok,
    ).toBe(true);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(aura).zone).toBe("trash");
    expect(g.card(injured).zone).toBe("trash");
    expect(g.might(newUnit)).toBe(4);
  });
  it("also triggers when an ability plays a unit token", () => {
    const g = new RiftboundTestEngine({
      p1: { board: [{ cardId: ward }, { cardId: gear }, { cardId: "rad-022-167" }] },
    });
    const aura = g.id("p1", ward, "board");
    g.playerOne.activate(g.id("p1", "rad-022-167", "board"), 1, {
      costs: [[g.id("p1", gear, "board")]],
    });
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseLocation("p1:base");
    g.settle({ triggerOrder: "listed" });
    expect(g.card(aura).zone).toBe("trash");
    expect(g.might(g.id("p1", "ven-t04", "board"))).toBe(1);
  });
  it("does not trigger for an opponent's unit play", () => {
    const g = new RiftboundTestEngine({
      p1: { board: [{ cardId: ward }] },
      p2: { hand: [unit], board: Array.from({ length: 8 }, () => ({ cardId: rune })) },
    });
    g.playerOne.endTurn();
    const cost = getGameplayCard(unit).cost;
    g.playerTwo.energy(cost.energy);
    if (cost.power) g.playerTwo.power(rune, cost.power);
    g.playerTwo.play(g.id("p2", unit, "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(g.card(g.id("p1", ward, "board")).zone).toBe("board");
  });
  it("does not trigger when a friendly gear is played", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [gear],
        board: [{ cardId: ward }, ...Array.from({ length: 8 }, () => ({ cardId: "ogn-089-298" }))],
      },
    });
    const cost = getGameplayCard(gear).cost;
    g.playerOne.energy(cost.energy);
    if (cost.power) g.playerOne.power("ogn-089-298", cost.power);
    g.playerOne.play(g.id("p1", gear, "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(g.card(g.id("p1", ward, "board")).zone).toBe("board");
  });
});
