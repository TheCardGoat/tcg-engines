import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword, might } from "../../../../engine/src/index.ts";
const wyrm = "rad-113-167",
  unit = "ogn-219-298",
  rune = "ogn-166-298",
  gravity = "rad-062-167",
  hunker = "rad-034-167",
  retreat = "ogn-104-298";
const resources = () => Array.from({ length: 8 }, () => ({ cardId: rune }));

function activate(g: RiftboundTestEngine) {
  g.playerOne.activate(g.id("p1", wyrm, "board"), 0, { targets: [["p2"]] });
}
describe("Angler Wyrm", () => {
  it("requires an opponent to pay extra Power to target it", () => {
    const discipline = "ogn-058-298";
    const calm = "ogn-042-298";
    const g = new RiftboundTestEngine({
      p1: { hand: [discipline], board: Array.from({ length: 3 }, () => ({ cardId: calm })) },
      p2: { board: [{ cardId: wyrm }] },
    });
    const target = g.id("p2", wyrm, "board");
    const before = might(g.state, g.state.cards[target]);
    g.energy("p1", 2);
    const action = {
      type: "play" as const,
      card: g.id("p1", discipline, "hand"),
      targets: [[target]],
    };
    g.playerOne.expectFailure(action);
    g.power("p1", calm);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(might(g.state, g.state.cards[target])).toBe(before + 2);
  });
  it.each([false, true])(
    "lets the opponent choose a movable unit, preserving readiness: %s",
    (ready) => {
      const g = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: wyrm, location: "battlefield:0" }, { cardId: unit }] },
          p2: { board: [{ cardId: unit, ready }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const source = g.id("p1", wyrm, "board"),
        enemy = g.id("p2", unit, "board");
      expect(keyword(g.state, g.card(source), "deflect")).toBe(1);
      g.playerOne.expectFailure({ type: "activate", card: source, ability: 0, targets: [["p1"]] });
      activate(g);
      g.settle();
      expect(g.state.prompt).toMatchObject({ type: "selectCards", player: "p2", min: 1, max: 1 });
      expect(g.card(source).ready).toBe(false);
      g.playerTwo.expectFailure({ type: "chooseCards", cards: [] });
      g.playerTwo.expectFailure({ type: "chooseCards", cards: [g.id("p1", unit, "board")] });
      const action = { type: "chooseCards" as const, cards: [enemy] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
      g.act("p2", action);
      g.settle();
      expect(g.card(enemy)).toMatchObject({ location: "battlefield:0", ready });
    },
  );
  it.each([false, true])(
    "makes the opponent pay Gravity Field or leave the unit unmoved: %s",
    (pay) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            board: [
              { cardId: wyrm, location: "battlefield:0" },
              { cardId: gravity, location: "battlefield:0" },
            ],
          },
          p2: { board: [...resources(), { cardId: unit }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const enemy = g.id("p2", unit, "board");
      activate(g);
      g.settle();
      g.playerTwo.chooseCards([enemy]);
      g.settle();
      expect(g.state.prompt).toMatchObject({ type: "effectPayment", player: "p2" });
      expect(g.card(enemy).location).toBe("p2:base");
      if (pay) {
        g.playerTwo.expectFailure({ type: "payEffect", pay: true });
        g.playerTwo.energy(1);
        g.playerTwo.power(rune, 1);
      }
      const action = { type: "payEffect" as const, pay };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
      g.act("p2", action);
      g.settle();
      expect(g.card(enemy).location).toBe(pay ? "battlefield:0" : "p2:base");
      expect(g.playerOne.state.energy).toBe(0);
      expect(g.playerTwo.state.energy).toBe(0);
    },
  );
  it.each([false, true])(
    "excludes a Hunker Down unit and requires another movable unit if available: %s",
    (another) => {
      const g = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: wyrm, location: "battlefield:0" }] },
          p2: {
            hand: [hunker],
            board: [
              ...resources(),
              { cardId: unit },
              ...(another ? [{ cardId: "ogn-049-298" }] : []),
            ],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const locked = g.id("p2", unit, "board");
      activate(g);
      if (g.state.priority !== "p2") g.pass();
      g.playerTwo.energy(1);
      g.playerTwo.play(g.id("p2", hunker, "hand"), { targets: [[locked]] });
      g.settle();
      if (another) {
        expect(g.state.prompt?.type).toBe("selectCards");
        g.playerTwo.expectFailure({ type: "chooseCards", cards: [locked] });
        const moving = g.id("p2", "ogn-049-298", "board");
        g.playerTwo.chooseCards([moving]);
        g.settle();
        expect(g.card(moving).location).toBe("battlefield:0");
      } else expect(g.state.prompt).toBeUndefined();
      expect(g.card(locked).location).toBe("p2:base");
    },
  );
  it("does nothing when Wyrm is in base", () => {
    const g = new RiftboundTestEngine({
      p1: { board: [{ cardId: wyrm }] },
      p2: { board: [{ cardId: unit }] },
    });
    activate(g);
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(g.id("p2", unit, "board")).location).toBe("p2:base");
  });
  it("does nothing when its source leaves before resolution", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [retreat],
          board: [...resources(), { cardId: wyrm, location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: unit }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", wyrm, "board");
    activate(g);
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[source]] });
    g.settle();
    expect(g.card(source).zone).toBe("hand");
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(g.id("p2", unit, "board")).location).toBe("p2:base");
  });
  it("does not prompt if the opponent has no units", () => {
    const g = new RiftboundTestEngine(
      { p1: { board: [{ cardId: wyrm, location: "battlefield:0" }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    activate(g);
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
  });
});
