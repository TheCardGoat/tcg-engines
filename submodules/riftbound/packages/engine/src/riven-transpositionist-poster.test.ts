import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const riven = "rad-114-167",
  transposer = "rad-115-167",
  poster = "rad-116-167",
  unit = "ogn-219-298",
  big = "rad-067-167",
  rune = "ogn-166-298",
  recruit = "ven-t04";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

function close(g: RiftboundTestEngine) {
  for (let i = 0; i < 80 && g.state.showdown; i++) {
    if (g.state.prompt) throw new Error(g.state.prompt.type);
    g.pass();
    g.settle({ triggerOrder: "listed" });
  }
}
describe("Riven, Deserter", () => {
  it.each([riven, "rad-114a-167"])(
    "counts other friendly exhaustion events individually, including tokens: %s",
    (cardId) => {
      const g = new RiftboundTestEngine(
        { p1: { board: [{ cardId }, { cardId: unit }, { cardId: recruit }] } },
        ["ogn-278-298", "ogn-278-298"],
      );
      const source = g.id("p1", cardId, "board");
      g.playerOne.move([g.id("p1", unit, "board"), g.id("p1", recruit, "board")], "battlefield:0");
      g.settle({ triggerOrder: "listed" });
      expect(g.might(source)).toBe(7);
      close(g);
      g.playerOne.move([source], "battlefield:1");
      g.settle({ triggerOrder: "listed" });
      expect(g.might(source)).toBe(7);
      close(g);
      g.playerOne.endTurn();
      g.settle({ triggerOrder: "listed" });
      expect(g.might(source)).toBe(5);
    },
  );
  it.each([false, true])(
    "can exhaust itself or another friendly unit to ready an enemy, once per turn: %s",
    (self) => {
      const g = new RiftboundTestEngine({
        p1: { board: [{ cardId: riven }, { cardId: unit }] },
        p2: { board: [{ cardId: unit, ready: false }] },
      });
      const source = g.id("p1", riven, "board"),
        cost = self ? source : g.id("p1", unit, "board"),
        enemy = g.id("p2", unit, "board"),
        action = {
          type: "activate" as const,
          card: source,
          ability: 0,
          targets: [[enemy]],
          costs: [[cost]],
        };
      g.playerOne.expectFailure({ ...action, costs: [[enemy]] });
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      expect(g.card(enemy).ready).toBe(true);
      expect(g.might(source)).toBe(self ? 5 : 6);
      g.playerOne.expectFailure(action);
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
      g.settle({ triggerOrder: "listed" });
      expect(g.attempt("p1", action).ok).toBe(true);
    },
  );
});
function activate(g: RiftboundTestEngine, target: string) {
  g.playerOne.power(rune, 1);
  g.playerOne.activate(g.id("p1", transposer, "board"), 0, { targets: [[target]] });
  g.settle({ triggerOrder: "listed" });
}
describe("Transpositionist", () => {
  it("still pays the replacement unit's additional costs", () => {
    const ekko = "rad-061-167",
      g = new RiftboundTestEngine({
        p1: { hand: [ekko], board: [...resources(), { cardId: transposer }, { cardId: big }] },
      }),
      target = g.id("p1", big, "board"),
      source = g.id("p1", transposer, "board"),
      card = g.id("p1", ekko, "hand");
    activate(g, target);
    g.playerOne.chooseCards([card]);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.expectFailure({ type: "play", card });
    g.playerOne.play(card, { costs: [[source]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(source).zone).toBe("hand");
    expect(g.card(card).zone).toBe("board");
    expect(g.playerOne.state.energy).toBe(0);
  });

  it("snapshots current Might before returning, allowing the same now-unbuffed unit to be replayed free", () => {
    const g = new RiftboundTestEngine({
      p1: { board: [...resources(), { cardId: transposer }, { cardId: unit, buff: 1 }] },
    });
    const target = g.id("p1", unit, "board");
    activate(g, target);
    expect(g.card(target).zone).toBe("hand");
    expect(g.state.prompt?.type).toBe("selectCards");
    g.playerOne.chooseCards([target]);
    g.settle({ triggerOrder: "listed" });
    const action = { type: "play" as const, card: target };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target)).toMatchObject({ zone: "board", buff: 0, ready: false });
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("rejects equal Might and non-units, but can decline a lower-Might choice", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [unit, "rad-097-167", "rad-100-167"],
        board: [...resources(), { cardId: transposer }, { cardId: unit }],
      },
    });
    const target = g.id("p1", unit, "board"),
      equal = g.id("p1", unit, "hand"),
      spell = g.id("p1", "rad-100-167", "hand");
    activate(g, target);
    g.playerOne.expectFailure({ type: "chooseCards", cards: [equal] });
    g.playerOne.expectFailure({ type: "chooseCards", cards: [spell] });
    g.playerOne.chooseCards([]);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("hand");
    expect(g.state.prompt).toBeUndefined();
  });
  it("can play the Chosen Champion and ignores its Energy and Power base cost", () => {
    const g = new RiftboundTestEngine({
      p1: { champion: riven, board: [...resources(), { cardId: transposer }, { cardId: big }] },
    });
    const target = g.id("p1", big, "board"),
      champion = g.id("p1", riven, "champion");
    activate(g, target);
    g.playerOne.chooseCards([champion]);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.play(champion);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(champion).zone).toBe("board");
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerOne.state.power.chaos ?? 0).toBe(0);
  });
  it("does not offer a replacement when the return target left before resolution", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: ["ogn-104-298", "rad-097-167"],
        board: [...resources(), { cardId: transposer }, { cardId: unit }],
      },
    });
    const target = g.id("p1", unit, "board");
    g.playerOne.power(rune, 1);
    g.playerOne.activate(g.id("p1", transposer, "board"), 0, { targets: [[target]] });
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[target]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("hand");
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(g.id("p1", "rad-097-167", "hand")).zone).toBe("hand");
  });
});
describe("Concert Poster", () => {
  it.each([false, true])("offers the Energy payment on play and conquest: %s", (pay) => {
    const g = new RiftboundTestEngine(
      { p1: { hand: [poster], board: [...resources(), { cardId: unit }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", poster, "hand"), { location: "battlefield:0" });
    g.settle({ triggerOrder: "listed" });
    for (let i = 0; i < 2; i++) {
      if (pay) {
        g.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
        g.playerOne.energy(1);
      }
      g.playerOne.chooseTargets([], { payCost: pay });
      g.settle({ triggerOrder: "listed" });
      expect(g.ids("p1", recruit, "board")).toHaveLength(pay ? i + 1 : 0);
      if (i === 0) {
        g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
        g.settle({ triggerOrder: "listed" });
        for (let j = 0; j < 4 && !g.state.prompt; j++) {
          g.pass();
          g.settle({ triggerOrder: "listed" });
        }
      }
    }
    for (const id of g.ids("p1", recruit, "board"))
      expect(g.card(id)).toMatchObject({ location: "p1:base", ready: false });
  });
});
