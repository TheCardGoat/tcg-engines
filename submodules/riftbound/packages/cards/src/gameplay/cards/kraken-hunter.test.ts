import { expectCombatMightKeyword } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { runes, fields } from "../testing/costs.ts";

describe("Kraken Hunter", () => {
  it("gains Assault while attacking", () => expectCombatMightKeyword("ogn-150-298", "assault", 1));
  it("Kraken Hunter can spend three buffs to cover its base and Accelerate power", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-150-298"],
          board: [
            ...runes(4),
            ...["ogn-219-298", "ogn-049-298", "ogn-088-298"].map((cardId) => ({
              cardId,
              buff: 1,
            })),
          ],
        },
      },
      fields,
    );
    game.energy("p1", 4);
    const card = game.id("p1", "ogn-150-298");
    const buffs = ["ogn-219-298", "ogn-049-298", "ogn-088-298"].map((id) =>
      game.id("p1", id, "board"),
    );
    const action = { type: "play" as const, card, accelerate: true, costs: [buffs] };
    game.playerOne.expectFailure({ ...action, costs: [buffs.slice(0, 2)] });
    game.act("p1", action);
    expect(game.state.cards[card]).toMatchObject({ zone: "board", ready: true });
    expect(buffs.every((id) => !game.state.cards[id].buff)).toBe(true);
  });
});
