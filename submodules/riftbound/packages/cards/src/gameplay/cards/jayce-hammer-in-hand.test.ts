import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword, might } from "../../../../engine/src/index.ts";
const jayce = "ven-088-166",
  gate = "ven-150-166",
  rune = "ogn-089-298",
  unit = "ogn-219-298";
function setup(ready = false) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [gate, gate],
        board: [
          { cardId: jayce, ready },
          { cardId: unit, ready: false },
          ...Array.from({ length: 12 }, () => ({ cardId: rune })),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function ready(g: RiftboundTestEngine, card = jayce) {
  g.playerOne.energy(3);
  g.playerOne.power(rune);
  g.playerOne.play(g.id("p1", gate, "hand"), { targets: [[g.id("p1", card, "board")]] });
  g.settle({ showdown: true });
}
function choose(g: RiftboundTestEngine, mode: number) {
  expect(g.state.prompt?.type).toBe("targets");
  const action = { type: "chooseTargets" as const, modes: [mode], targets: [] };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle({ showdown: true });
}
describe("Jayce, Hammer in Hand", () => {
  it("uses the chosen Assault bonus during an attack", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [gate],
          board: [
            { cardId: jayce, ready: false },
            ...Array.from({ length: 4 }, () => ({ cardId: rune })),
          ],
        },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", jayce, "board");
    const before = might(g.state, g.state.cards[id]);
    ready(g);
    choose(g, 0);
    g.playerOne.move([id], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    expect(might(g.state, g.state.cards[id])).toBe(before + 2);
  });
  it("uses the chosen Ganking to move between battlefields", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [gate],
          board: [
            { cardId: jayce, ready: false, location: "battlefield:0" },
            ...Array.from({ length: 4 }, () => ({ cardId: rune })),
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", jayce, "board");
    ready(g);
    choose(g, 2);
    g.playerOne.move([id], "battlefield:1");
    expect(g.state.cards[id].location).toBe("battlefield:1");
  });
  it("requires two extra Power when an enemy targets the chosen Deflect 2", () => {
    const discipline = "ogn-058-298";
    const calm = "ogn-042-298";
    const g = new RiftboundTestEngine({
      p1: {
        hand: [gate, gate],
        board: [
          { cardId: jayce, ready: false },
          { cardId: unit, ready: false },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
      p2: { hand: [discipline], board: Array.from({ length: 4 }, () => ({ cardId: calm })) },
    });
    const id = g.id("p1", jayce, "board");
    ready(g);
    choose(g, 1);
    const before = might(g.state, g.state.cards[id]);
    g.energy("p1", 3);
    g.power("p1", rune);
    g.playerOne.play(g.id("p1", gate, "hand"), { targets: [[g.id("p1", unit, "board")]] });
    if (g.state.priority !== "p2") g.pass();
    g.energy("p2", 2);
    const spell = { type: "play" as const, card: g.id("p2", discipline, "hand"), targets: [[id]] };
    g.playerTwo.expectFailure(spell);
    g.power("p2", calm, 2);
    g.act("p2", spell);
    g.settle({ triggerOrder: "listed" });
    expect(might(g.state, g.state.cards[id])).toBe(before + 2);
  });
  it.each([0, 1, 2])("chooses mode %i when readied and expires its keyword", (mode) => {
    const g = setup(),
      id = g.id("p1", jayce, "board");
    ready(g);
    choose(g, mode);
    const names = ["assault", "deflect", "ganking"] as const;
    expect(names.map((name) => keyword(g.state, g.card(id), name))).toEqual(
      names.map((_, i) => (i === mode ? (i === 2 ? 1 : 2) : 0)),
    );
    g.playerOne.endTurn();
    g.settle({ showdown: true });
    expect(names.map((name) => keyword(g.state, g.card(id), name))).toEqual([0, 0, 0]);
  });
  it("triggers from the controller's Ready Phase", () => {
    const g = setup(),
      id = g.id("p1", jayce, "board");
    g.playerOne.endTurn();
    g.settle({ showdown: true });
    g.playerTwo.endTurn();
    g.settle({ showdown: true });
    expect(g.card(id).ready).toBe(true);
    choose(g, 2);
    expect(keyword(g.state, g.card(id), "ganking")).toBe(1);
  });
  it("does not trigger from readying an already-ready Jayce", () => {
    const g = setup(true);
    ready(g);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
    expect(keyword(g.state, g.card(g.id("p1", jayce, "board")), "assault")).toBe(0);
  });
  it("does not trigger when another unit becomes ready", () => {
    const g = setup();
    ready(g, unit);
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(g.id("p1", jayce, "board")).ready).toBe(false);
  });
  it("offers a new choice on another ready event and stacks Assault", () => {
    const g = setup(),
      id = g.id("p1", jayce, "board");
    ready(g);
    choose(g, 0);
    g.playerOne.move([id], "battlefield:0");
    g.settle({ showdown: true });
    ready(g);
    choose(g, 0);
    expect(keyword(g.state, g.card(id), "assault")).toBe(4);
  });
  it("rejects missing or multiple modes and out-of-range choices", () => {
    const g = setup();
    ready(g);
    for (const modes of [[], [0, 1], [3]]) {
      const before = g.state;
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [], modes });
      expect(g.state).toEqual(before);
    }
    choose(g, 2);
  });
});
