import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const tracker = "rad-003-167",
  scorched = "rad-006-167",
  sands = "rad-013-167";
const unit = "ogn-088-298",
  gear = "ogn-090-298",
  rune = "ogn-007-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [tracker, scorched, sands],
        board: [
          { cardId: unit },
          { cardId: gear },
          ...Array.from({ length: 10 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
          { cardId: gear },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

describe("Radiance damage cards", () => {
  it.each([0, 1, 2])(
    "Tracker damages %i chosen units, including friendly units at base",
    (count) => {
      const g = setup();
      g.playerOne.energy(3);
      g.playerOne.play(g.id("p1", tracker, "hand"));
      g.settle();
      const ids = [g.id("p1", unit, "board"), g.ids("p2", unit, "board")[0]].slice(0, count);
      expect(g.state.prompt?.type).toBe("targets");
      g.playerOne.chooseTargets([ids]);
      g.settle();
      for (const id of ids) expect(g.card(id).damage).toBe(1);
      const hits = g.state.events.filter((event) => event.type === "damage");
      if (count === 2) {
        expect(hits).toHaveLength(2);
        expect(hits[0]!.damageBatch).toBeGreaterThan(0);
        expect(hits[1]!.damageBatch).toBe(hits[0]!.damageBatch);
      }
      expect(g.card(g.ids("p2", unit, "board")[1]).damage).toBe(0);
    },
  );
  it("Tracker rejects gear, duplicate units, and more than two units", () => {
    const g = setup();
    g.playerOne.energy(3);
    g.playerOne.play(g.id("p1", tracker, "hand"));
    g.settle();
    const ids = g.ids("p2", unit, "board");
    for (const targets of [[ids[0], ids[0]], ids, [g.id("p1", gear, "board")]])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [targets] });
  });
  it("Scorched Earth splits five damage at one battlefield and resumes from JSON", () => {
    const g = setup();
    g.playerOne.energy(4);
    g.playerOne.power(rune);
    const ids = g.ids("p2", unit, "board");
    const play = {
      type: "play" as const,
      card: g.id("p1", scorched, "hand"),
      targets: [[ids[0], ids[1]]],
    };
    g.act("p1", play);
    g.settle();
    expect(g.state.prompt).toMatchObject({ type: "splitDamage", amount: 5 });
    g.playerOne.expectFailure({ type: "assignSplitDamage", allocations: { [ids[0]]: 5 } });
    const a = { type: "assignSplitDamage" as const, allocations: { [ids[0]]: 3, [ids[1]]: 2 } };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    g.settle();
    expect(g.card(ids[0]).damage).toBe(3);
    expect(g.card(ids[1]).damage).toBe(2);
    expect(g.card(ids[2]).damage).toBe(0);
  });
  it("Scorched Earth rejects mixed battlefields and base units", () => {
    const g = setup();
    g.playerOne.energy(4);
    g.playerOne.power(rune);
    const ids = g.ids("p2", unit, "board");
    for (const targets of [[ids[0], ids[2]], [g.id("p1", unit, "board")]])
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", scorched, "hand"),
        targets: [targets],
      });
  });
  it.each([0, 1])("Lost to the Sands resolves mode %i with its own target restrictions", (mode) => {
    const g = setup();
    g.playerOne.energy(3);
    g.playerOne.power(rune);
    const victim = mode === 0 ? g.ids("p2", unit, "board")[0] : g.id("p2", gear, "board");
    const wrong = mode === 0 ? g.id("p1", unit, "board") : g.ids("p2", unit, "board")[0];
    const action = {
      type: "play" as const,
      card: g.id("p1", sands, "hand"),
      modes: [mode],
      targets: [[victim]],
    };
    g.playerOne.expectFailure({ ...action, targets: [[wrong]] });
    g.act("p1", action);
    g.settle();
    if (mode === 0) expect(g.card(victim).damage).toBe(4);
    else expect(g.card(victim).zone).toBe("trash");
  });
});
