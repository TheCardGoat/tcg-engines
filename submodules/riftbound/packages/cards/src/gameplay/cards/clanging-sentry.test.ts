import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "../../../../engine/src/index.ts";
const sentry = "rad-055-167",
  mech = "token:mech",
  unit = "ogn-219-298",
  retreat = "ogn-104-298";
function setup(count: number) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [retreat],
        board: [
          ...Array.from({ length: count }, () => ({ cardId: sentry })),
          { cardId: mech },
          { cardId: unit },
          { cardId: "ogn-089-298" },
        ],
      },
      p2: {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: mech, location: "battlefield:1" },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

describe("Clanging Sentry", () => {
  it.each([1, 2])("grants summed Disarm %s with one trigger to a Mech token", (count) => {
    const g = setup(count),
      attacker = g.id("p1", mech, "board"),
      target = g.id("p2", unit, "board");
    expect(keyword(g.state, g.card(attacker), "disarm")).toBe(count);
    expect(keyword(g.state, g.card(g.id("p1", sentry, "board")), "disarm")).toBe(count);
    expect(keyword(g.state, g.card(g.id("p1", unit, "board")), "disarm")).toBe(0);
    expect(keyword(g.state, g.card(g.id("p2", mech, "board")), "disarm")).toBe(0);
    g.playerOne.move([attacker], "battlefield:0");
    g.settle();
    const action = { type: "chooseTargets" as const, targets: [[target]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.might(target)).toBe(4 - count);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
  });
  it.each([false, true])(
    "removes the aura when its source leaves; resolved first: %s",
    (resolved) => {
      const g = setup(2),
        attacker = g.id("p1", sentry, "board"),
        target = g.id("p2", unit, "board");
      g.playerOne.move([attacker], "battlefield:0");
      g.settle();
      g.playerOne.chooseTargets([[target]]);
      if (resolved) g.settle();
      if (g.state.priority !== "p1") g.pass();
      g.playerOne.energy(1);
      g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[attacker]] });
      g.settle();
      expect(g.card(attacker).zone).toBe("hand");
      expect(keyword(g.state, g.card(g.id("p1", mech, "board")), "disarm")).toBe(1);
      expect(g.might(target)).toBe(resolved ? 2 : 4);
      g.pass();
      g.pass();
      g.settle();
      g.playerOne.endTurn();
      expect(g.might(target)).toBe(4);
    },
  );
});
