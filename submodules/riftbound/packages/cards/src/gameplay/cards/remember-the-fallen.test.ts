import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import {
  fallen,
  unit,
  small,
  gear,
  resources,
  settle,
  fund,
} from "../testing/radiance-royal-heir-anthem-fallen.ts";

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
    settle(g);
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
    settle(g);
    expect(g.state.prompt?.type).toBe("playOrder");
    g.playerOne.chooseCards(targets);
    settle(g);
    for (let i = 0; i < 3; i++) {
      const prompt = g.state.prompt;
      expect(prompt?.type).toBe("finalizePlay");
      if (prompt?.type !== "finalizePlay") throw new Error("Missing play");
      const action = { type: "play" as const, card: prompt.pending.card };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
    }
    for (const id of targets) expect(g.state.cards[id].zone).toBe("board");
    expect(g.state.players.p1.energy).toBe(0);
  });
});
