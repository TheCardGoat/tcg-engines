import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, keyword, projectGame, applyAction } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const mage = "ven-047-166",
  informant = "ven-057-166",
  nasus = "ven-046-166",
  rockbear = "ven-050-166",
  formula = "ven-062-166";
const rune = "ogn-007-298",
  unit = "ogn-219-298",
  retreat = "ogn-104-298",
  gear = "unl-138-219";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [...Array.from({ length: 12 }, () => ({ cardId: rune })), ...(p1.board ?? [])],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empower(g: RiftboundTestEngine, card: string, cost: number) {
  if (cost) g.playerOne.energy(cost);
  g.playerOne.activate(g.id("p1", card, "board"), 0);
  g.settle({ triggerOrder: "listed" });
}
describe("Empower triggers", () => {
  it("only the Mage that becomes empowered predicts", () => {
    const g = setup({
      board: [{ cardId: mage }, { cardId: mage }],
      deck: [unit, retreat, rockbear],
    });
    empower(g, mage, 2);
    const prompt = g.state.prompt;
    if (prompt?.type !== "inspectDeck") throw new Error("Missing prediction");
    g.playerOne.chooseCards([], { order: prompt.cards });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
    expect(g.ids("p1", mage, "board").filter((id) => g.card(id).empowered)).toHaveLength(1);
  });
  it("empowering an already empowered gear does not emit a second event", () => {
    const g = setup({ board: [{ cardId: formula }, { cardId: formula }, { cardId: gear }] }),
      target = g.id("p1", gear, "board");
    for (const id of g.ids("p1", formula, "board")) {
      g.playerOne.activate(id, 0, { targets: [[target]] });
      g.settle({ triggerOrder: "listed" });
    }
    expect(g.state.events.filter((e) => e.type === "empowered" && e.card === target)).toHaveLength(
      1,
    );
  });
  it.each([0, 1, 2])("Mage predicts two cards and recycles %i", (count) => {
    const g = setup({ board: [{ cardId: mage }], deck: [unit, retreat, rockbear] }),
      deck = g.playerOne.state.deck;
    empower(g, mage, 2);
    expect(g.state.prompt).toMatchObject({ type: "inspectDeck", cards: deck.slice(0, 2) });
    expect(projectGame(g.state, "p2").choiceCards).toBeUndefined();
    const selected = deck.slice(0, count),
      remaining = deck.slice(count, 2).reverse();
    g.playerOne.chooseCards(selected, { order: remaining });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.deck.slice(0, remaining.length)).toEqual(remaining);
    expect(g.playerOne.state.deck).toHaveLength(3);
    expect(g.might(g.id("p1", mage, "board"))).toBe(4);
  });
  it("Mage's trigger survives its source returning after empowerment", () => {
    const g = setup({ board: [{ cardId: mage }], hand: [retreat], deck: [unit, rockbear] }),
      id = g.id("p1", mage, "board");
    g.playerOne.energy(3);
    g.playerOne.activate(id, 0);
    // Resolve only the activated ability, leaving the new trigger on the chain.
    g.pass();
    g.pass();
    expect(g.card(id).empowered).toBe(true);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("hand");
    expect(g.state.prompt?.type).toBe("inspectDeck");
  });
  it.each([false, true])("Informant draws on moving only while empowered: %s", (active) => {
    const g = setup({ board: [{ cardId: informant }] }),
      id = g.id("p1", informant, "board");
    if (active) empower(g, informant, 3);
    g.playerOne.move([id], "battlefield:0");
    g.settle({ triggerOrder: "listed", showdown: true });
    expect(g.playerOne.state.hand).toHaveLength(active ? 1 : 0);
  });
  it.each([false, true])(
    "Nasus scores an extra conquer point only while empowered: %s",
    (active) => {
      const g = setup({ board: [{ cardId: nasus }] }),
        id = g.id("p1", nasus, "board");
      if (active) empower(g, nasus, 8);
      g.playerOne.move([id], "battlefield:0");
      g.settle({ triggerOrder: "listed", showdown: true });
      expect(g.playerOne.state.points).toBe(active ? 2 : 1);
      expect(keyword(g.state, g.card(id), "deflect")).toBe(2);
    },
  );
  it("Rockbear empowers for zero with twelve runes", () => {
    const g = setup({ board: [{ cardId: rockbear }] }),
      id = g.id("p1", rockbear, "board");
    empower(g, rockbear, 0);
    expect(keyword(g.state, g.card(id), "shield")).toBe(3);
    expect(keyword(g.state, g.card(id), "deflect")).toBe(1);
    expect(g.might(id)).toBe(4);
  });
  it.each(["p1", "p2"] as const)("Formula can empower another gear controlled by %s", (owner) => {
    const g = setup(
        { board: [{ cardId: formula }, { cardId: gear }] },
        { board: [{ cardId: gear }] },
      ),
      id = g.id("p1", formula, "board"),
      target = g.id(owner, gear, "board");
    const action = { type: "activate" as const, card: id, ability: 0, targets: [[target]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).ready).toBe(false);
    expect(g.card(target).empowered).toBe(true);
  });
  it("Formula enters exhausted and cannot choose itself or a unit", () => {
    const g = setup({ hand: [formula], board: [{ cardId: unit }] }),
      id = g.id("p1", formula, "hand");
    g.playerOne.energy(2);
    g.playerOne.play(id);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).ready).toBe(false);
    const ready = setup({ board: [{ cardId: formula }, { cardId: unit }] });
    for (const target of [ready.id("p1", formula), ready.id("p1", unit)])
      ready.playerOne.expectFailure({
        type: "activate",
        card: ready.id("p1", formula),
        ability: 0,
        targets: [[target]],
      });
  });
});
