import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword } from "./index.ts";
const jarvan = "rad-133-167",
  anthem = "rad-134-167",
  fallen = "rad-135-167",
  unit = "ogn-219-298",
  small = "rad-131-167",
  gear = "rad-123-167",
  rune = "ogn-214-298";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

function fund(g: RiftboundTestEngine, card: string) {
  const cost = getGameplayCard(card).cost;
  g.playerOne.energy(cost.energy);
  g.playerOne.power(rune, cost.power);
}
describe("Jarvan IV, Royal Heir", () => {
  it.each([jarvan, "rad-133a-167"])("moves a friendly unit into his attack: %s", (printing) => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: printing }, { cardId: unit }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", printing),
      ally = g.id("p1", unit),
      enemy = g.id("p2", unit);
    g.playerOne.move([source], "battlefield:0");
    g.settle();
    expect(g.state.prompt?.type).toBe("targets");
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[enemy]] });
    const action = { type: "chooseTargets" as const, targets: [[ally]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(ally).location).toBe("battlefield:0");
    expect(g.card(ally).ready).toBe(true);
    expect(keyword(g.state, g.card(source), "tank")).toBe(1);
    expect(keyword(g.state, g.card(source), "assault")).toBe(1);
  });
  it("does not move the chosen unit if Jarvan leaves before resolution", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...resources(), { cardId: jarvan }, { cardId: unit, ready: false }],
        },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", jarvan),
      ally = g.id("p1", unit);
    g.playerOne.move([source], "battlefield:0");
    g.settle();
    g.playerOne.chooseTargets([[ally]]);
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[source]] });
    g.settle();
    expect(g.card(source).zone).toBe("hand");
    expect(g.card(ally)).toMatchObject({ location: "p1:base", ready: false });
  });
  it("allows declining the attack movement", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: jarvan }, { cardId: unit }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const ally = g.id("p1", unit);
    g.playerOne.move([g.id("p1", jarvan)], "battlefield:0");
    g.settle();
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle();
    expect(g.card(ally).location).toBe("p1:base");
  });
});
describe("Raucous Anthem", () => {
  it("readies and strengthens friendly units across locations until turn end", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [anthem],
          board: [
            ...resources(),
            { cardId: unit, ready: false },
            { cardId: small, ready: false, location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: unit, ready: false }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    fund(g, anthem);
    g.playerOne.play(g.id("p1", anthem, "hand"));
    g.settle();
    const base = g.id("p1", unit),
      field = g.id("p1", small),
      enemy = g.id("p2", unit);
    expect(g.card(base).ready).toBe(true);
    expect(g.card(field).ready).toBe(true);
    expect(g.might(base)).toBe(7);
    expect(g.might(field)).toBe(6);
    expect(g.card(enemy).ready).toBe(false);
    expect(g.might(enemy)).toBe(4);
    g.playerOne.endTurn();
    g.settle();
    expect(g.might(base)).toBe(4);
    expect(g.might(field)).toBe(3);
  });
});
describe("Remember the Fallen", () => {
  it("rejects excessive counts, costs, spells, and opposing trash", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [fallen],
        board: resources(),
        trash: [small, small, small, small, unit, "ogn-150-298", "rad-121-167"],
      },
      p2: { trash: [small] },
    });
    fund(g, fallen);
    const card = g.id("p1", fallen, "hand"),
      valid = g.ids("p1", small, "trash");
    for (const targets of [
      valid,
      [g.id("p1", unit, "trash")],
      [g.id("p1", "ogn-150-298", "trash")],
      [g.id("p1", "rad-121-167", "trash")],
      [g.id("p2", small, "trash")],
    ])
      g.playerOne.expectFailure({ type: "play", card, targets: [targets] });
  });
  it("allows zero targets", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [fallen], board: resources() } });
    fund(g, fallen);
    g.playerOne.play(g.id("p1", fallen, "hand"), { targets: [[]] });
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    expect(g.ids("p1", fallen, "trash")).toHaveLength(1);
  });
  it("queues mixed units and gear in a chosen order and waives both base costs", () => {
    const g = new RiftboundTestEngine(
      { p1: { hand: [fallen], board: resources(), trash: [small, small, gear] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    const targets = [...g.ids("p1", small, "trash"), g.id("p1", gear, "trash")];
    fund(g, fallen);
    g.playerOne.play(g.id("p1", fallen, "hand"), { targets: [targets] });
    g.settle();
    expect(g.state.prompt?.type).toBe("playOrder");
    g.playerOne.chooseCards(targets);
    g.settle();
    for (let i = 0; i < 3; i++) {
      const prompt = g.state.prompt;
      expect(prompt?.type).toBe("finalizePlay");
      if (prompt?.type !== "finalizePlay") throw new Error("Missing play");
      const action = { type: "play" as const, card: prompt.pending.card };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
    }
    for (const id of targets) expect(g.card(id).zone).toBe("board");
    expect(g.playerOne.state.energy).toBe(0);
  });
});
