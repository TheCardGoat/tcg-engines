import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, suggestedActions, applyAction } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const tome = "ven-054-166",
  barbara = "ven-037-166",
  formula = "ven-062-166",
  rune = "ogn-007-298",
  gear = "unl-138-219";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, runes = 8) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [...Array.from({ length: runes }, () => ({ cardId: rune })), ...(p1.board ?? [])],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empowerGear(g: RiftboundTestEngine, id: string) {
  g.playerOne.activate(g.id("p1", formula, "board"), 0, { targets: [[id]] });
  g.settle({ triggerOrder: "listed" });
}
describe("Disempower costs and effects", () => {
  it("Tome's Empower exhausts it without drawing", () => {
    const g = setup({ board: [{ cardId: tome }] }),
      id = g.id("p1", tome, "board");
    g.playerOne.activate(id, 0);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id)).toMatchObject({ empowered: true, ready: false });
    expect(g.playerOne.state.hand).toHaveLength(0);
  });
  it.each([
    [0, "exhaust"],
    ["exhaust", 0],
  ] as const)("Tome pays Disempower and exhaust in order %j", (...order) => {
    const g = setup({ board: [{ cardId: tome }, { cardId: formula }] }),
      id = g.id("p1", tome, "board");
    empowerGear(g, id);
    g.playerOne.energy(1);
    g.playerOne.activate(id, 1, { costs: [[id]], costOrder: [...order] });
    expect(g.card(id)).toMatchObject({ empowered: false, ready: false });
    expect(g.playerOne.state.hand).toHaveLength(0);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand).toHaveLength(1);
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("does not spend Empowered when the exhaust payment is unavailable", () => {
    const g = setup({ board: [{ cardId: tome }] }),
      id = g.id("p1", tome, "board");
    g.playerOne.activate(id, 0);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(1);
    const before = g.state;
    g.playerOne.expectFailure({
      type: "activate",
      card: id,
      ability: 1,
      costs: [[id]],
      costOrder: [0, "exhaust"],
    });
    expect(g.state).toEqual(before);
  });
  it("rejects an unempowered Tome without spending energy or exhausting", () => {
    const g = setup({ board: [{ cardId: tome }] }),
      id = g.id("p1", tome, "board");
    g.playerOne.energy(1);
    const before = g.state;
    g.playerOne.expectFailure({ type: "activate", card: id, ability: 1, costs: [[id]] });
    expect(g.state).toEqual(before);
  });
  it("cannot pay with another empowered gear", () => {
    const g = setup({ board: [{ cardId: tome }, { cardId: formula }, { cardId: gear }] }),
      id = g.id("p1", tome, "board"),
      other = g.id("p1", gear, "board");
    empowerGear(g, other);
    g.playerOne.energy(1);
    g.playerOne.expectFailure({ type: "activate", card: id, ability: 1, costs: [[other]] });
    expect(g.card(other).empowered).toBe(true);
  });
  it("suggests a payable cost and can empower again after spending it", () => {
    const g = setup({ board: [{ cardId: tome }, { cardId: formula }] }),
      id = g.id("p1", tome, "board");
    empowerGear(g, id);
    g.playerOne.energy(1);
    const action = Array.from(suggestedActions(g.state, "p1")).find(
      (a) => a.type === "activate" && a.card === id && a.ability === 1,
    );
    if (!action) throw new Error("Missing cost choice");
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerOne.activate(id, 0);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).empowered).toBe(true);
  });
  it.each([6, 7, 8])("Barbara requires seven controlled runes (%i)", (count) => {
    const g = setup({ hand: [barbara] }, { board: [{ cardId: gear }] }, count),
      target = g.id("p2", gear, "board");
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", barbara, "hand"));
    g.settle({ triggerOrder: "listed" });
    if (count >= 7) {
      expect(g.state.prompt?.type).toBe("targets");
      g.playerOne.chooseTargets([[target]]);
      g.settle({ triggerOrder: "listed" });
    } else expect(g.state.prompt).toBeUndefined();
    expect(g.card(target).zone).toBe(count >= 7 ? "trash" : "board");
  });
  it("Barbara disempowers an enemy gear instead of killing it", () => {
    const g = setup(
        { hand: [barbara], board: [{ cardId: formula }] },
        { board: [{ cardId: tome }] },
      ),
      target = g.id("p2", tome, "board");
    empowerGear(g, target);
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", barbara, "hand"));
    g.playerOne.chooseTargets([[target]]);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target)).toMatchObject({ zone: "board", empowered: false });
  });
  it("Barbara cannot choose friendly gear", () => {
    const g = setup({ hand: [barbara], board: [{ cardId: gear }] }, { board: [{ cardId: gear }] });
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", barbara, "hand"));
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p1", gear, "board")]] });
  });
});
