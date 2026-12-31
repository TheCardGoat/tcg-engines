import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword, might } from "../../../../engine/src/index.ts";
const monk = "ven-101-166",
  unit = "ogn-219-298",
  rune = "ogn-089-298",
  spell = "ogn-095-298",
  gear = "ogn-090-298";
function setup(empty = false) {
  return new RiftboundTestEngine({
    p1: {
      hand: [monk],
      trash: empty ? [] : [unit, spell],
      board: [{ cardId: unit }, ...Array.from({ length: 3 }, () => ({ cardId: rune }))],
    },
    p2: { trash: empty ? [] : [gear], board: [{ cardId: unit }] },
  });
}

function play(g: RiftboundTestEngine, paid = true) {
  g.playerOne.energy(paid ? 3 : 2);
  g.playerOne.play(g.id("p1", monk, "hand"), { payAdditional: paid });
  g.settle();
}
describe("Gust Monk", () => {
  it("lets the chosen unit use its granted Assault in combat", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [monk],
          trash: [unit],
          board: [{ cardId: unit }, ...Array.from({ length: 3 }, () => ({ cardId: rune }))],
        },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = g.id("p1", unit, "board");
    const before = might(g.state, g.state.cards[target]);
    play(g);
    g.playerOne.chooseTargets([[target]], { costs: [[g.id("p1", unit, "trash")]], payCost: true });
    g.settle({ triggerOrder: "listed" });
    g.playerOne.move([target], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    expect(might(g.state, g.state.cards[target])).toBe(before + 2);
  });
  it("skips its trigger when the extra Energy is declined", () => {
    const g = setup();
    play(g, false);
    expect(g.state.prompt).toBeUndefined();
    expect(g.playerOne.state.trash).toHaveLength(2);
  });
  it("requires three Energy to opt into its play trigger", () => {
    const g = setup();
    g.playerOne.energy(2);
    const before = g.state;
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", monk, "hand"),
      payAdditional: true,
    });
    expect(g.state).toEqual(before);
  });
  it.each([
    ["p1", unit, "p1"],
    ["p1", spell, "p2"],
    ["p2", gear, "p1"],
  ] as const)(
    "banishes %s's %s as a cost and grants Assault to %s's unit",
    (owner, payment, recipient) => {
      const g = setup();
      play(g);
      const paid = g.id(owner, payment, "trash"),
        target = g.id(recipient, unit, "board");
      const action = {
        type: "chooseTargets" as const,
        targets: [[target]],
        costs: [[paid]],
        payCost: true,
      };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.card(paid).zone).toBe("banished");
      expect(keyword(g.state, g.card(target), "assault")).toBe(0);
      g.settle();
      expect(keyword(g.state, g.card(target), "assault")).toBe(2);
      g.playerOne.endTurn();
      g.settle();
      expect(keyword(g.state, g.card(target), "assault")).toBe(0);
    },
  );
  it("rejects a board card or missing card as the banish payment", () => {
    const g = setup();
    play(g);
    const target = g.id("p1", monk, "board");
    for (const costs of [[], [[target]]]) {
      const before = g.state;
      g.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [[target]],
        costs,
        payCost: true,
      });
      expect(g.state).toEqual(before);
    }
    g.playerOne.chooseTargets([[target]], { costs: [[g.id("p2", gear, "trash")]], payCost: true });
    g.settle();
    expect(keyword(g.state, g.card(target), "assault")).toBe(2);
  });
  it("cannot grant Assault when both trashes are empty", () => {
    const g = setup(true);
    play(g);
    expect(g.state.prompt?.type).toBe("targets");
    const before = g.state;
    g.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[g.id("p1", monk, "board")]],
      costs: [[]],
      payCost: true,
    });
    expect(g.state).toEqual(before);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
    expect(keyword(g.state, g.card(g.id("p1", monk, "board")), "assault")).toBe(0);
  });
});
