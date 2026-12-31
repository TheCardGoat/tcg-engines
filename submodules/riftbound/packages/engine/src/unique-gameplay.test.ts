import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "./index.ts";
const blind = "ogn-025-298",
  uniques = ["sfd-190-221", "sfd-191-221", "sfd-192-221"];
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
function settle(g: RiftboundTestEngine) {
  for (let n = 0; n < 100 && g.state.chain.length && !g.state.prompt; n++) g.pass();
}
describe("Core 825: Unique has no gameplay restriction", () => {
  for (const p of ["p1", "p2"] as const)
    for (const cardId of uniques) {
      it(`${p} may acquire and play a second ${getGameplayCard(cardId).name} through Blind Fury`, () => {
        const q = p === "p1" ? "p2" : "p1";
        const g = new RiftboundTestEngine(
          {
            [p]: {
              hand: [blind],
              board: [
                ...runes.flatMap((cardId) => Array.from({ length: 6 }, () => ({ cardId }))),
                { cardId },
              ],
            },
            [q]: { deck: [cardId, ...Array<string>(10).fill("ogn-219-298")] },
          },
          ["ogn-278-298", "ogn-278-298"],
        );
        if (p === "p2") g.act("p1", { type: "endTurn" });
        const original = g.id(p, cardId, "board"),
          borrowed = g.state.players[q].deck[0];
        const cost = getGameplayCard(blind).cost;
        g.energy(p, cost.energy);
        if (cost.power)
          g.power(
            p,
            runes.find((r) => getGameplayCard(r).domains.includes(cost.domains[0]))!,
            cost.power,
          );
        g.act(p, { type: "play", card: g.id(p, blind, "hand") });
        settle(g);
        expect(g.state.prompt).toMatchObject({ type: "finalizePlay", player: p });
        g.act(p, { type: "play", card: borrowed });
        settle(g);
        expect(g.state.cards[original]).toMatchObject({ zone: "board", controller: p, owner: p });
        expect(g.state.cards[borrowed]).toMatchObject({ zone: "board", controller: p, owner: q });
        expect(
          Object.values(g.state.cards).filter(
            (c) => c.zone === "board" && c.controller === p && c.cardId === cardId,
          ),
        ).toHaveLength(2);
        expect(g.state.prompt).toBeUndefined();
      });
    }
});
