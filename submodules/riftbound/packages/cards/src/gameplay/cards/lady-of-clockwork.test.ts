import { describe, expect, it } from "vitest";

import { applyAction, definition, might } from "../../../../engine/src/index.ts";

import {
  lady,
  shield,
  unit,
  big,
  gold,
  setup,
  settle,
  nextMain,
  animate,
  fund,
} from "../testing/lady-clockwork-ball.ts";

describe("Lady of Clockwork", () => {
  it.each([lady, "rad-171-167"])(
    "animates a gear at the start of Main without playing or exhausting it: %s",
    (printing) => {
      const g = setup(
        { legend: printing, board: [{ cardId: shield }] },
        { board: [{ cardId: gold }] },
      );
      const target = g.id("p1", shield, "board"),
        version = g.state.cards[target].version;
      nextMain(g);
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p2", gold, "board")]] });
      animate(g, target);
      expect(definition(g.state.cards[target])).toMatchObject({
        kind: "unit",
        kinds: ["unit", "gear"],
      });
      expect(might(g.state, g.state.cards[target])).toBe(2);
      expect(g.state.cards[target]).toMatchObject({ ready: true, version });
      g.playerOne.endTurn();
      settle(g);
      expect(definition(g.state.cards[target]).kind).toBe("unit");
    },
  );
  it("allows declining and keeps the gear unchanged", () => {
    const g = setup({ legend: lady, board: [{ cardId: shield }] });
    nextMain(g);
    g.playerOne.chooseTargets([], { payCost: false });
    settle(g);
    expect(definition(g.state.cards[g.id("p1", shield, "board")]).kind).toBe("gear");
  });
  it("ends the old animation when another gear is chosen even if the new target leaves before resolution", () => {
    const g = setup({ legend: lady, board: [{ cardId: shield }, { cardId: gold }] });
    const first = g.id("p1", shield, "board"),
      second = g.id("p1", gold, "board");
    nextMain(g);
    animate(g, first);
    g.playerOne.move([first], "battlefield:0");
    settle(g);
    if (g.state.showdown) {
      g.pass();
      g.pass();
      settle(g);
    }
    nextMain(g);
    g.energy("p1", 1);
    g.playerOne.chooseTargets([[second]]);
    expect(definition(g.state.cards[first]).kind).toBe("gear");
    expect(g.state.cards[first].location).toBe("p1:base");
    expect(definition(g.state.cards[second]).kind).toBe("gear");
    g.playerOne.activate(second, 0, { costs: [[second]] });
    settle(g);
    expect(g.state.cards[second].zone).toBe("removed");
    expect(definition(g.state.cards[first]).kind).toBe("gear");
  });
  it("keeps the old animation when the same gear is chosen again", () => {
    const g = setup({ legend: lady, board: [{ cardId: shield }] });
    const target = g.id("p1", shield, "board");
    nextMain(g);
    animate(g, target);
    nextMain(g);
    g.energy("p1", 1);
    const action = { type: "chooseTargets" as const, targets: [[target]] };
    const restored = applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action);
    expect(restored.ok).toBe(true);
    g.act("p1", action);
    if (restored.ok)
      expect(JSON.parse(JSON.stringify(restored.state))).toEqual(
        JSON.parse(JSON.stringify(g.state)),
      );
    expect(definition(g.state.cards[target]).kind).toBe("unit");
    settle(g);
    expect(might(g.state, g.state.cards[target])).toBe(2);
    expect(g.state.cards[target].unitGearEffects).toHaveLength(1);
  });
  it("detaches Equipment immediately when it becomes a unit", () => {
    const g = setup({ legend: lady, board: [{ cardId: shield }, { cardId: unit }] });
    const target = g.id("p1", shield, "board"),
      host = g.id("p1", unit, "board");
    g.energy("p1", 1);
    g.playerOne.activate(target, 0, { targets: [[host]] });
    settle(g);
    expect(g.state.cards[target].attachedTo?.id).toBe(host);
    expect(might(g.state, g.state.cards[host])).toBe(5);
    nextMain(g);
    animate(g, target);
    expect(g.state.cards[target].attachedTo).toBeUndefined();
    expect(might(g.state, g.state.cards[host])).toBe(4);
    expect(might(g.state, g.state.cards[target])).toBe(2);
  });
  it("does not retain animation after returning and replaying the gear", () => {
    const retreat = "ogn-104-298",
      g = setup({ legend: lady, hand: [retreat], board: [{ cardId: shield }] });
    const target = g.id("p1", shield, "board");
    nextMain(g);
    animate(g, target);
    fund(g, retreat);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[target]] });
    settle(g);
    expect(definition(g.state.cards[target]).kind).toBe("gear");
    fund(g, shield);
    g.playerOne.play(target);
    settle(g);
    expect(definition(g.state.cards[target]).kind).toBe("gear");
  });
  it("keeps its animation after a later temporary base Might setting expires", () => {
    const herald = "rad-118-167",
      g = setup({ legend: lady, hand: [herald], board: [{ cardId: shield }] });
    const target = g.id("p1", shield, "board");
    nextMain(g);
    animate(g, target);
    fund(g, herald);
    g.playerOne.play(g.id("p1", herald, "hand"));
    settle(g);
    g.playerOne.chooseTargets([[target]]);
    settle(g);
    expect(might(g.state, g.state.cards[target])).toBe(5);
    g.playerOne.endTurn();
    settle(g);
    expect(might(g.state, g.state.cards[target])).toBe(2);
  });
  it("counts an animated Ballista's targeted ability as both a unit and a gear ability", () => {
    const ballista = "ogn-017-298",
      g = setup(
        { legend: lady, board: [{ cardId: ballista }] },
        { board: [{ cardId: big, location: "battlefield:0" }] },
      );
    const source = g.id("p1", ballista, "board"),
      enemy = g.id("p2", big, "board");
    nextMain(g);
    animate(g, source);
    g.playerOne.activate(source, 0, { targets: [[enemy]] });
    settle(g);
    expect(g.state.cards[enemy].damage).toBe(2);
    expect(g.state.players.p1.enemyTargetsThisTurn).toBe(1);
    expect(g.state.players.p1.gearAbilitiesFinalizedThisTurn).toBe(1);
  });
  it("can animate a zero-Energy Gold token without killing it for zero Might", () => {
    const g = setup({ legend: lady, board: [{ cardId: gold }] });
    const target = g.id("p1", gold, "board");
    nextMain(g);
    animate(g, target);
    expect(g.state.cards[target].zone).toBe("board");
    expect(might(g.state, g.state.cards[target])).toBe(0);
    g.playerOne.activate(target, 0, { costs: [[target]] });
    expect(g.state.cards[target].zone).toBe("removed");
    expect(g.state.players.p1.power.universal).toBe(1);
  });
});
