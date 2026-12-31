import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const projectile = "rad-056-167",
  bot = "rad-057-167",
  mage = "rad-058-167",
  nova = "rad-059-167",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  rune = "ogn-089-298";
const resources = () => Array.from({ length: 24 }, () => ({ cardId: rune }));

describe("Improvised Projectile", () => {
  it("uses friendly gear Energy without sacrificing it", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [projectile], board: [...resources(), { cardId: gear }] },
      p2: { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: gear }] },
    });
    const source = g.id("p1", gear, "board"),
      target = g.id("p2", unit, "board");
    g.playerOne.energy(3);
    g.playerOne.power(rune, 1);
    const action = {
      type: "play" as const,
      card: g.id("p1", projectile, "hand"),
      targets: [[source], [target]],
    };
    g.playerOne.expectFailure({ ...action, targets: [[g.id("p2", gear, "board")], [target]] });
    g.act("p1", action);
    g.settle();
    expect(g.card(target).damage).toBe(1);
    expect(g.card(source).zone).toBe("board");
  });
});
describe("Piltovan Guidebot", () => {
  it.each([true, false])("optionally changes base Might and preserves its buff: %s", (accept) => {
    const g = new RiftboundTestEngine({
      p1: { hand: [unit, gear], board: [...resources(), { cardId: bot, buff: 1 }] },
    });
    const id = g.id("p1", bot, "board");
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", unit, "hand"));
    g.settle();
    const action = { type: "chooseTargets" as const, targets: [], payCost: accept };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.might(id)).toBe(accept ? 5 : 4);
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", gear, "hand"));
    g.settle();
    g.playerOne.chooseTargets([]);
    g.settle();
    expect(g.might(id)).toBe(2);
    g.playerOne.endTurn();
    expect(g.might(id)).toBe(4);
  });
  it("triggers for its own play", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [bot], board: resources() } });
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", bot, "hand"));
    g.settle();
    g.playerOne.chooseTargets([]);
    g.settle();
    expect(g.might(g.id("p1", bot, "board"))).toBe(4);
  });
});
describe("Riptide Mage", () => {
  it.each([false, true])("reduces an enemy for the turn, with Accelerate %s", (accelerate) => {
    const g = new RiftboundTestEngine({
      p1: { hand: [mage], board: resources() },
      p2: { board: [{ cardId: unit }] },
    });
    const target = g.id("p2", unit, "board");
    g.playerOne.energy(accelerate ? 5 : 4);
    g.playerOne.power(rune, accelerate ? 2 : 1);
    g.playerOne.play(g.id("p1", mage, "hand"), { accelerate });
    g.settle();
    const id = g.id("p1", mage, "board");
    expect(g.card(id).ready).toBe(accelerate);
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
    g.playerOne.chooseTargets([[target]]);
    g.settle();
    expect(g.might(target)).toBe(1);
    g.playerOne.endTurn();
    expect(g.might(target)).toBe(4);
  });
});
describe("Guidebot spell plays", () => {
  it("retains the played spell’s Energy cost after it resolves", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [nova], board: [...resources(), { cardId: bot }] },
      p2: { board: [{ cardId: unit }] },
    });
    const target = g.id("p2", unit, "board");
    g.playerOne.energy(9);
    g.playerOne.power(rune, 1);
    g.playerOne.play(g.id("p1", nova, "hand"), { targets: [[target]] });
    g.settle();
    g.playerOne.chooseTargets([]);
    g.settle();
    expect(g.might(g.id("p1", bot, "board"))).toBe(9);
    expect(g.card(target).zone).toBe("trash");
  });
});
describe("Supernova", () => {
  it("deals ten and draws two", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [nova], board: resources() },
      p2: { board: [{ cardId: unit }] },
    });
    const target = g.id("p2", unit, "board");
    g.playerOne.energy(9);
    g.playerOne.power(rune, 1);
    g.playerOne.play(g.id("p1", nova, "hand"), { targets: [[target]] });
    g.settle();
    expect(g.card(target).zone).toBe("trash");
    expect(g.playerOne.state.hand).toHaveLength(2);
  });
});
