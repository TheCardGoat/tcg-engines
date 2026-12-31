import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "./index.ts";
const demacia = "rad-117-167",
  herald = "rad-118-167",
  dog = "rad-119-167",
  restorer = "rad-120-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  rune = "ogn-214-298",
  kill = "ogn-229-298",
  bird = "unl-t02";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

describe("For Demacia!", () => {
  it("reacts during combat and grants Shield only to friendly units at the chosen field", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: unit }] },
        p2: {
          hand: [demacia],
          board: [
            ...resources(),
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const attacker = g.id("p1", unit, "board"),
      defender = g.ids("p2", unit, "board").find((id) => g.card(id).location === "battlefield:0")!,
      other = g.ids("p2", unit, "board").find((id) => id !== defender)!;
    g.playerOne.move([attacker], "battlefield:0");
    g.settle();
    if (g.state.priority !== "p2") g.pass();
    g.playerTwo.energy(3);
    const action = {
      type: "play" as const,
      card: g.id("p2", demacia, "hand"),
      targets: [["battlefield:0"]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
    g.act("p2", action);
    g.settle();
    expect(keyword(g.state, g.card(defender), "shield")).toBe(2);
    expect(g.might(defender)).toBe(6);
    expect(keyword(g.state, g.card(attacker), "shield")).toBe(0);
    expect(keyword(g.state, g.card(other), "shield")).toBe(0);
  });
  it("expires at turn end and does not grant Shield to later arrivals", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [demacia],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }, { cardId: big }],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const local = g.id("p1", unit, "board"),
      later = g.id("p1", big, "board");
    g.playerOne.energy(3);
    g.playerOne.play(g.id("p1", demacia, "hand"), { targets: [["battlefield:0"]] });
    g.settle();
    g.playerOne.move([later], "battlefield:0");
    g.settle();
    expect(keyword(g.state, g.card(later), "shield")).toBe(0);
    expect(keyword(g.state, g.card(local), "shield")).toBe(2);
    g.playerOne.endTurn();
    g.settle();
    expect(keyword(g.state, g.card(local), "shield")).toBe(0);
  });
});
describe("Herald of the Emperor", () => {
  it.each([false, true])("can set its own or another friendly unit's base Might: %s", (self) => {
    const g = new RiftboundTestEngine({
      p1: { hand: [herald], board: [...resources(), { cardId: big, buff: 1 }] },
      p2: { board: [{ cardId: unit }] },
    });
    g.playerOne.energy(5);
    const source = g.id("p1", herald, "hand"),
      other = g.id("p1", big, "board");
    g.playerOne.play(source);
    g.settle();
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p2", unit, "board")]] });
    const target = self ? source : other;
    g.playerOne.chooseTargets([[target]]);
    g.settle();
    expect(g.might(target)).toBe(self ? 5 : 6);
    g.playerOne.endTurn();
    g.settle();
    expect(g.might(target)).toBe(self ? 3 : 9);
  });
});
describe("Hunting Dog", () => {
  it.each(["p1", "p2"] as const)(
    "its controller gets an exhausted Bird with Deflect on death: %s",
    (player) => {
      const g = new RiftboundTestEngine({
        p1: {
          hand: [kill],
          board: [...resources(), ...(player === "p1" ? [{ cardId: dog }] : [])],
        },
        p2: { board: player === "p2" ? [{ cardId: dog }] : [] },
      });
      g.playerOne.energy(4);
      g.playerOne.power(rune, 2);
      g.playerOne.play(g.id("p1", kill, "hand"), { targets: [[g.id(player, dog, "board")]] });
      g.settle();
      const ids = g.ids(player, bird, "board");
      expect(ids).toHaveLength(1);
      expect(g.card(ids[0])).toMatchObject({ location: `${player}:base`, ready: false });
      expect(g.might(ids[0])).toBe(1);
      expect(keyword(g.state, g.card(ids[0]), "deflect")).toBe(1);
    },
  );
});
describe("Meticulous Restorationist", () => {
  it.each([
    ["rad-115-167", 6, false],
    [big, 7, false],
    [big, 7, true],
  ] as const)(
    "requires printed Energy seven and can decline or replay: %s, %s, %s",
    (played, energy, pay) => {
      const g = new RiftboundTestEngine({
        p1: { hand: [played], trash: [restorer], board: resources() },
      });
      const source = g.id("p1", restorer, "trash");
      g.playerOne.energy(energy);
      g.playerOne.play(g.id("p1", played, "hand"));
      g.settle();
      if (energy < 7) {
        expect(g.state.prompt).toBeUndefined();
        expect(g.card(source).zone).toBe("trash");
        return;
      }
      if (!pay) {
        g.playerOne.chooseTargets([], { payCost: false });
        g.settle();
        expect(g.card(source).zone).toBe("trash");
        return;
      }
      g.playerOne.chooseTargets([]);
      g.settle();
      expect(g.state.prompt?.type).toBe("finalizePlay");
      const action = { type: "play" as const, card: source };
      g.playerOne.expectFailure(action);
      g.playerOne.power(rune, 1);
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.card(source)).toMatchObject({
        zone: "board",
        ready: false,
        location: "p1:base",
      });
      expect(g.might(source)).toBe(2);
      expect(g.playerOne.state.energy).toBe(0);
      expect(g.playerOne.state.power.order ?? 0).toBe(0);
    },
  );
  it("does not trigger when the opponent plays an expensive card", () => {
    const g = new RiftboundTestEngine({
      p1: { trash: [restorer] },
      p2: { hand: [big], board: resources() },
    });
    const source = g.id("p1", restorer, "trash");
    g.playerOne.endTurn();
    g.playerTwo.energy(7);
    g.playerTwo.play(g.id("p2", big, "hand"));
    g.settle();
    expect(g.card(source).zone).toBe("trash");
    expect(g.state.prompt).toBeUndefined();
  });
});
