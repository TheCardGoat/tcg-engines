import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import {
  wage,
  gold,
  unit,
  rune,
  discipline,
  resources,
  settle,
} from "../testing/radiance-sirens-gold.ts";
describe("The Waters' Wage", () => {
  it.each(["hand", "ownHidden", "opponentHidden"] as const)(
    "creates the printed Gold amount/readiness from %s",
    (origin) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [wage],
            board: [...resources(), { cardId: unit, location: "battlefield:0" }],
          },
          p2: { hand: [discipline], board: [...resources(), { cardId: unit }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const card = g.id("p1", wage, "hand");
      if (origin === "hand") g.energy("p1", 1);
      else {
        g.power("p1", rune, 1);
        g.playerOne.hide(card, "battlefield:0");
        g.playerOne.endTurn();
        settle(g);
        if (origin === "ownHidden") {
          g.playerTwo.endTurn();
          settle(g);
        } else {
          g.energy("p2", 2);
          g.playerTwo.play(g.id("p2", discipline, "hand"), {
            targets: [[g.id("p2", unit, "board")]],
          });
          if (g.state.priority !== "p1") g.pass();
        }
      }
      const action = { type: "play" as const, card };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      const ids = g.ids("p1", gold, "board"),
        ready = origin === "ownHidden";
      expect(ids).toHaveLength(ready ? 3 : 1);
      for (const id of ids) expect(g.state.cards[id]).toMatchObject({ location: "p1:base", ready });
      if (ready) {
        const before = g.state.players.p1.power.universal ?? 0;
        for (const id of ids) g.playerOne.activate(id, 0, { costs: [[id]] });
        expect(g.state.players.p1.power.universal).toBe(before + 3);
        expect(g.ids("p1", gold, "board")).toHaveLength(0);
      }
    },
  );
});
