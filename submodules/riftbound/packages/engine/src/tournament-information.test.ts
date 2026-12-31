import { expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, projectGame } from "./index.ts";
import type { PlayerId } from "./index.ts";
const warp = "ogn-122-298",
  runes = [
    "ogn-007-298",
    "ogn-042-298",
    "ogn-089-298",
    "ogn-126-298",
    "ogn-166-298",
    "ogn-214-298",
  ];
// Core 734–738 and the Unleashed Additional Turn Effects clarification.
// Tournament 502.4.b instead concerns the end-of-match countdown.
for (const p of ["p1", "p2"] as const)
  for (const copies of [1, 2])
    it(`${p}'s ${copies} Time Warp turns are public before they begin and update through resuming turn order`, () => {
      const resources = () =>
        runes.flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
      const opponent = p === "p1" ? "p2" : "p1";
      const g = new RiftboundTestEngine(
        {
          [p]: { hand: Array(copies).fill(warp), board: resources() },
          [opponent]: { board: resources() },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      if (p === "p2") g.act("p1", { type: "endTurn" });
      const cost = getGameplayCard(warp).cost;
      const shown = (queue: PlayerId[], resume?: PlayerId) => {
        const authoritative = g.state;
        for (const viewer of [p, opponent] as const) {
          const view = projectGame(authoritative, viewer);
          expect(view.additionalTurns).toEqual(queue);
          expect(view.resumeTurn).toBe(resume);
          expect(view.turnPlayer).toBe(authoritative.turnPlayer);
          view.additionalTurns.push(opponent);
          expect(authoritative.additionalTurns ?? []).toEqual(queue);
        }
      };
      shown([]);
      for (let n = 0; n < copies; n++) {
        g.energy(p, cost.energy);
        if (cost.power)
          g.power(
            p,
            runes.find((r) => getGameplayCard(r).domains.includes(cost.domains[0]))!,
            cost.power,
          );
        const card = g.id(p, warp, "hand");
        g.act(p, { type: "play", card });
        g.resolveChain();
        expect(g.state.cards[card].zone).toBe("banished");
        shown(Array(n + 1).fill(p));
      }
      const turn = g.state.turn;
      for (let n = 0; n < copies; n++) {
        g.act(p, { type: "endTurn" });
        g.resolveChain();
        expect(g.state.turnPlayer).toBe(p);
        expect(g.state.turn).toBe(turn + n + 1);
        shown(Array(copies - n - 1).fill(p), opponent);
      }
      g.act(p, { type: "endTurn" });
      g.resolveChain();
      expect(g.state.turnPlayer).toBe(opponent);
      shown([]);
    });
