import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import {
  guardian,
  unit,
  hidden,
  rune,
  resources,
  settle,
} from "../testing/radiance-offer-shade-guardian.ts";

describe("Gutter Guardian", () => {
  it("can be played from Hidden on an opponent's turn and Show Off", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [guardian, hidden],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }],
        },
        p2: { hand: ["ogn-058-298"], board: [...resources(), { cardId: unit }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const card = g.id("p1", guardian, "hand"),
      shown = g.id("p1", hidden, "hand");
    g.power("p1", rune, 1);
    g.playerOne.hide(card, "battlefield:0");
    g.playerOne.endTurn();
    g.energy("p2", 2);
    g.playerTwo.play(g.id("p2", "ogn-058-298", "hand"), { targets: [[g.id("p2", unit, "board")]] });
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(card, { showOff: [[shown]] });
    settle(g);
    expect(g.state.cards[card]).toMatchObject({ zone: "board", location: "battlefield:0" });
    expect(g.state.players.p1.power.universal).toBe(1);
  });
  it.each(["decline", "hand", "board"] as const)(
    "adds universal Power after Show Off: %s",
    (origin) => {
      const g = new RiftboundTestEngine({
        p1: { hand: [guardian, hidden, unit], board: [...resources(), { cardId: hidden }] },
        p2: { board: [{ cardId: hidden }] },
      });
      const card = g.id("p1", guardian, "hand"),
        shown = origin === "decline" ? undefined : g.id("p1", hidden, origin),
        before = g.state.players.p1.power.universal ?? 0;
      g.energy("p1", 3);
      const action = { type: "play" as const, card, showOff: shown ? [[shown]] : [[]] };
      g.playerOne.expectFailure({ ...action, showOff: [[g.id("p1", unit, "hand")]] });
      g.playerOne.expectFailure({ ...action, showOff: [[g.id("p2", hidden, "board")]] });
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.players.p1.power.universal ?? 0).toBe(before + (shown ? 1 : 0));
      if (shown)
        expect(g.state.events.some((e) => e.type === "revealed" && e.card === shown)).toBe(
          origin === "hand",
        );
    },
  );
});
