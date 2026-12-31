import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import {
  display,
  big,
  resources,
  settle,
} from "../testing/radiance-devourer-spirit-display-outrider.ts";

describe("Rousing Display", () => {
  it.each(["decline", "hand", "board"] as const)(
    "plays two or four exhausted Recruits according to Show Off: %s",
    (origin) => {
      const g = new RiftboundTestEngine({
        p1: { hand: [display, big, "rad-115-167"], board: [...resources(), { cardId: big }] },
        p2: { board: [{ cardId: big }] },
      });
      const card = g.id("p1", display, "hand"),
        showOff = origin === "decline" ? undefined : g.id("p1", big, origin);
      g.energy("p1", 5);
      const action = { type: "play" as const, card, showOff: showOff ? [[showOff]] : [[]] };
      g.playerOne.expectFailure({ ...action, showOff: [[g.id("p1", "rad-115-167", "hand")]] });
      g.playerOne.expectFailure({ ...action, showOff: [[g.id("p2", big, "board")]] });
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      const ids = g.ids("p1", "ogn-271-298", "board");
      expect(ids).toHaveLength(showOff ? 4 : 2);
      for (const id of ids)
        expect(g.state.cards[id]).toMatchObject({ location: "p1:base", ready: false });
      if (showOff)
        expect(g.state.events.some((e) => e.type === "revealed" && e.card === showOff)).toBe(
          origin === "hand",
        );
    },
  );
});
