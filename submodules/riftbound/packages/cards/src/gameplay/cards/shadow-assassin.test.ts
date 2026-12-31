import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const assassin = "ven-013-166",
  unit = "ogn-219-298",
  rune = "ogn-007-298";
describe("Shadow Assassin", () => {
  it.each([
    { own: [], enemy: [], ready: false },
    { own: [unit], enemy: [assassin], ready: false },
    { own: [assassin], enemy: [], ready: true },
    { own: [assassin, assassin], enemy: [], ready: true },
  ])("enters with ready=$ready for trash configuration $own/$enemy", ({ own, enemy, ready }) => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [assassin, assassin],
          trash: own,
          board: Array.from({ length: 6 }, () => ({ cardId: rune })),
        },
        p2: { trash: enemy },
      },
      ["ogn-278-298", "ogn-297-298"],
    );
    const id = g.id("p1", assassin, "hand");
    g.playerOne.energy(5);
    const action = { type: "play" as const, card: id };
    const result = applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action);
    expect(result.ok).toBe(true);
    g.act("p1", action);
    expect(g.card(id).ready).toBe(ready);
    expect(g.state.chain).toHaveLength(0);
    expect(g.playerOne.state.trash).toHaveLength(own.length);
    expect(g.attempt("p1", { type: "move", cards: [id], destination: "battlefield:0" }).ok).toBe(
      ready,
    );
  });
});
