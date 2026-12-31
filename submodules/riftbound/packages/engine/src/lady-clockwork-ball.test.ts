import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  definition,
  keyword,
  suggestedActions,
} from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const lady = "rad-145-167",
  ball = "rad-146-167",
  shield = "rad-123-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  gold = "unl-t05";
const runes = {
  order: "ogn-214-298",
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Object.values(runes).flatMap((cardId) =>
            Array.from({ length: 10 }, () => ({ cardId })),
          ),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function nextMain(g: RiftboundTestEngine) {
  g.playerOne.endTurn();
  g.settle({ triggerOrder: "listed" });
  g.playerTwo.endTurn();
  g.settle({ triggerOrder: "listed" });
  expect(g.state.prompt?.type).toBe("targets");
}
function animate(g: RiftboundTestEngine, target: string) {
  g.playerOne.energy(1);
  const action = { type: "chooseTargets" as const, targets: [[target]] };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle({ triggerOrder: "listed" });
}
function fund(g: RiftboundTestEngine, cardId: string) {
  const c = getGameplayCard(cardId).cost;
  g.playerOne.energy(c.energy);
  if (c.power) g.playerOne.power(runes[c.domains[0]], c.power);
}
function mode(g: RiftboundTestEngine, index: number) {
  g.playerOne.chooseTargets([], { modes: [index] });
  g.settle({ triggerOrder: "listed" });
}
describe("Lady of Clockwork", () => {
  it.each([lady, "rad-171-167"])(
    "animates a gear at the start of Main without playing or exhausting it: %s",
    (printing) => {
      const g = setup(
        { legend: printing, board: [{ cardId: shield }] },
        { board: [{ cardId: gold }] },
      );
      const target = g.id("p1", shield, "board"),
        version = g.card(target).version;
      nextMain(g);
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p2", gold, "board")]] });
      animate(g, target);
      expect(definition(g.card(target))).toMatchObject({
        kind: "unit",
        kinds: ["unit", "gear"],
      });
      expect(g.might(target)).toBe(2);
      expect(g.card(target)).toMatchObject({ ready: true, version });
      g.playerOne.endTurn();
      g.settle({ triggerOrder: "listed" });
      expect(definition(g.card(target)).kind).toBe("unit");
    },
  );
  it("allows declining and keeps the gear unchanged", () => {
    const g = setup({ legend: lady, board: [{ cardId: shield }] });
    nextMain(g);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ triggerOrder: "listed" });
    expect(definition(g.card(g.id("p1", shield, "board"))).kind).toBe("gear");
  });
  it("ends the old animation when another gear is chosen even if the new target leaves before resolution", () => {
    const g = setup({ legend: lady, board: [{ cardId: shield }, { cardId: gold }] });
    const first = g.id("p1", shield, "board"),
      second = g.id("p1", gold, "board");
    nextMain(g);
    animate(g, first);
    g.playerOne.move([first], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    if (g.state.showdown) {
      g.pass();
      g.pass();
      g.settle({ triggerOrder: "listed" });
    }
    nextMain(g);
    g.playerOne.energy(1);
    g.playerOne.chooseTargets([[second]]);
    expect(definition(g.card(first)).kind).toBe("gear");
    expect(g.card(first).location).toBe("p1:base");
    expect(definition(g.card(second)).kind).toBe("gear");
    g.playerOne.activate(second, 0, { costs: [[second]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(second).zone).toBe("removed");
    expect(definition(g.card(first)).kind).toBe("gear");
  });
  it("keeps the old animation when the same gear is chosen again", () => {
    const g = setup({ legend: lady, board: [{ cardId: shield }] });
    const target = g.id("p1", shield, "board");
    nextMain(g);
    animate(g, target);
    nextMain(g);
    g.playerOne.energy(1);
    const action = { type: "chooseTargets" as const, targets: [[target]] };
    const restored = applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action);
    expect(restored.ok).toBe(true);
    g.act("p1", action);
    if (restored.ok)
      expect(JSON.parse(JSON.stringify(restored.state))).toEqual(
        JSON.parse(JSON.stringify(g.state)),
      );
    expect(definition(g.card(target)).kind).toBe("unit");
    g.settle({ triggerOrder: "listed" });
    expect(g.might(target)).toBe(2);
    expect(g.card(target).unitGearEffects).toHaveLength(1);
  });
  it("detaches Equipment immediately when it becomes a unit", () => {
    const g = setup({ legend: lady, board: [{ cardId: shield }, { cardId: unit }] });
    const target = g.id("p1", shield, "board"),
      host = g.id("p1", unit, "board");
    g.playerOne.energy(1);
    g.playerOne.activate(target, 0, { targets: [[host]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).attachedTo?.id).toBe(host);
    expect(g.might(host)).toBe(5);
    nextMain(g);
    animate(g, target);
    expect(g.card(target).attachedTo).toBeUndefined();
    expect(g.might(host)).toBe(4);
    expect(g.might(target)).toBe(2);
  });
  it("does not retain animation after returning and replaying the gear", () => {
    const retreat = "ogn-104-298",
      g = setup({ legend: lady, hand: [retreat], board: [{ cardId: shield }] });
    const target = g.id("p1", shield, "board");
    nextMain(g);
    animate(g, target);
    fund(g, retreat);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[target]] });
    g.settle({ triggerOrder: "listed" });
    expect(definition(g.card(target)).kind).toBe("gear");
    fund(g, shield);
    g.playerOne.play(target);
    g.settle({ triggerOrder: "listed" });
    expect(definition(g.card(target)).kind).toBe("gear");
  });
  it("keeps its animation after a later temporary base Might setting expires", () => {
    const herald = "rad-118-167",
      g = setup({ legend: lady, hand: [herald], board: [{ cardId: shield }] });
    const target = g.id("p1", shield, "board");
    nextMain(g);
    animate(g, target);
    fund(g, herald);
    g.playerOne.play(g.id("p1", herald, "hand"));
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([[target]]);
    g.settle({ triggerOrder: "listed" });
    expect(g.might(target)).toBe(5);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.might(target)).toBe(2);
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
    g.settle({ triggerOrder: "listed" });
    expect(g.card(enemy).damage).toBe(2);
    expect(g.playerOne.state.enemyTargetsThisTurn).toBe(1);
    expect(g.playerOne.state.gearAbilitiesFinalizedThisTurn).toBe(1);
  });
  it("can animate a zero-Energy Gold token without killing it for zero Might", () => {
    const g = setup({ legend: lady, board: [{ cardId: gold }] });
    const target = g.id("p1", gold, "board");
    nextMain(g);
    animate(g, target);
    expect(g.card(target).zone).toBe("board");
    expect(g.might(target)).toBe(0);
    g.playerOne.activate(target, 0, { costs: [[target]] });
    expect(g.card(target).zone).toBe("removed");
    expect(g.playerOne.state.power.universal).toBe(1);
  });
});
describe("The Ball", () => {
  it("plays to a battlefield and chooses to draw without becoming a unit", () => {
    const g = setup({ hand: [ball] });
    fund(g, ball);
    const target = g.id("p1", ball, "hand");
    g.playerOne.expectFailure({ type: "play", card: target, location: "p1:base" });
    g.playerOne.play(target, { location: "battlefield:0" });
    g.settle({ triggerOrder: "listed" });
    const before = g.playerOne.state.hand.length;
    mode(g, 0);
    expect(g.playerOne.state.hand).toHaveLength(before + 1);
    expect(definition(g.card(target)).kind).toBe("gear");
    g.playerOne.expectFailure({ type: "move", cards: [target], destination: "battlefield:1" });
  });
  it("deals two damage to every enemy unit here while leaving units elsewhere unaffected", () => {
    const g = setup(
      { hand: [ball] },
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: big, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    fund(g, ball);
    g.playerOne.play(g.id("p1", ball, "hand"), { location: "battlefield:0" });
    g.settle({ triggerOrder: "listed" });
    mode(g, 1);
    for (const id of [...g.ids("p2", unit, "board"), g.id("p2", big, "board")])
      expect(g.card(id).damage).toBe(g.card(id).location === "battlefield:0" ? 2 : 0);
  });
  it("becomes a five-Might unit gear, moves between battlefields, triggers, and conquers", () => {
    const g = setup({
      legend: lady,
      board: [
        { cardId: ball, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    const target = g.id("p1", ball, "board");
    nextMain(g);
    animate(g, target);
    expect(g.might(target)).toBe(5);
    expect(keyword(g.state, g.card(target), "ganking")).toBe(1);
    const before = g.playerOne.state.points;
    const action = {
      type: "move" as const,
      cards: [target],
      destination: "battlefield:1" as const,
    };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(action);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    mode(g, 0);
    if (g.state.showdown) {
      g.pass();
      g.pass();
      g.settle({ triggerOrder: "listed" });
    }
    expect(g.card(target).location).toBe("battlefield:1");
    expect(g.playerOne.state.points).toBe(before + 1);
  });
  it("dies to Deploy when an opponent holds its battlefield", () => {
    const g = setup(
      { board: [{ cardId: ball, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const target = g.id("p1", ball, "board");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("trash");
  });
});
