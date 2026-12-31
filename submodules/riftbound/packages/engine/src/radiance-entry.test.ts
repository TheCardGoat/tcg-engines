import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might, projectGame } from "./index.ts";
const animus = "rad-005-167",
  scout = "rad-008-167",
  apparatus = "rad-009-167";
const unit = "ogn-219-298",
  gear = "ogn-090-298",
  sands = "rad-013-167",
  fury = "ogn-007-298";
function setup(owner: "p1" | "p2" = "p1") {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [animus, scout, apparatus, sands],
        board: [
          ...Array.from({ length: 20 }, () => ({ cardId: fury })),
          ...(owner === "p1"
            ? [{ cardId: unit, location: "battlefield:0" as const }, { cardId: gear }]
            : []),
        ],
      },
      p2: {
        board:
          owner === "p2" ? [{ cardId: unit, location: "battlefield:0" }, { cardId: gear }] : [],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function playAnimus(g: RiftboundTestEngine) {
  g.playerOne.energy(2);
  const action = { type: "play" as const, card: g.id("p1", animus, "hand") };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle();
  return g.card(action.card);
}
function kill(g: RiftboundTestEngine, owner: "p1" | "p2", kind: "unit" | "gear") {
  g.playerOne.energy(3);
  g.playerOne.power(fury);
  g.playerOne.play(g.id("p1", sands, "hand"), {
    modes: [kind === "unit" ? 0 : 1],
    targets: [[g.id(owner, kind === "unit" ? unit : gear, "board")]],
  });
  g.settle();
}
describe("Radiance entry effects", () => {
  it("Animus enters exhausted without a death", () => {
    expect(playAnimus(setup()).ready).toBe(false);
  });
  it.each(["unit", "gear"] as const)("Animus enters ready after a friendly %s death", (kind) => {
    const g = setup();
    kill(g, "p1", kind);
    expect(g.playerOne.state.unitsOrGearDiedThisTurn).toBe(1);
    expect(projectGame(g.state, "p1").players.p1.unitsOrGearDiedThisTurn).toBe(1);
    expect(playAnimus(g).ready).toBe(true);
  });
  it.each(["unit", "gear"] as const)("enemy %s deaths do not ready Animus", (kind) => {
    const g = setup("p2");
    kill(g, "p2", kind);
    expect(playAnimus(g).ready).toBe(false);
  });
  it("a kill replaced by banishment does not qualify as a death", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [animus, sands],
        board: [
          { cardId: "ven-022-166" },
          { cardId: gear },
          ...Array.from({ length: 10 }, () => ({ cardId: fury })),
        ],
      },
    });
    const id = g.id("p1", gear, "board");
    kill(g, "p1", "gear");
    expect(g.card(id).zone).toBe("banished");
    expect(g.playerOne.state.unitsOrGearDiedThisTurn ?? 0).toBe(0);
    expect(playAnimus(g).ready).toBe(false);
  });
  it("death eligibility resets at the next turn", () => {
    const g = setup();
    kill(g, "p1", "gear");
    g.playerOne.endTurn();
    g.settle();
    expect(g.playerOne.state.unitsOrGearDiedThisTurn).toBe(0);
    g.playerTwo.endTurn();
    g.settle();
    expect(playAnimus(g).ready).toBe(false);
  });
  it.each([false, true])(
    "War Scout uses optional Accelerate (%s) and grants temporary Might",
    (accelerate) => {
      const g = setup();
      g.playerOne.energy(accelerate ? 4 : 3);
      if (accelerate) g.playerOne.power(fury);
      const id = g.id("p1", scout, "hand");
      g.playerOne.play(id, { accelerate });
      g.settle();
      expect(g.card(id).ready).toBe(accelerate);
      g.playerOne.chooseTargets([[id]]);
      g.settle();
      expect(g.might(id)).toBe(4);
      g.playerOne.endTurn();
      g.settle();
      expect(g.might(id)).toBe(2);
    },
  );
  it("Apparatus and its three-Might Mech enter ready at the same location", () => {
    const g = setup();
    g.playerOne.energy(6);
    g.playerOne.power(fury);
    const id = g.id("p1", apparatus, "hand");
    g.playerOne.play(id);
    g.settle();
    const mech = g.card(g.id("p1", "token:mech", "board"));
    expect(g.card(id).ready).toBe(true);
    expect(mech.ready).toBe(true);
    expect(mech.location).toBe(g.card(id).location);
    expect(might(g.state, mech)).toBe(3);
  });
});
