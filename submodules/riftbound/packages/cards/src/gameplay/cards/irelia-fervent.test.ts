import { expectDeflectPayment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import {
  irelia,
  touch,
  setup,
  settle,
  cast,
  strength,
  drawCount,
} from "../testing/targeting-events.ts";

describe("Irelia", () => {
  it("requires Deflect payment when chosen by an enemy spell", () =>
    expectDeflectPayment("sfd-057-221"));
  it("Irelia's own-spell trigger resolves above that spell", () => {
    const game = setup({ hand: ["ogn-095-298"], board: [{ cardId: irelia }] });
    const target = game.id("p1", irelia);
    cast(game, "ogn-095-298", [[target]]);
    expect(game.state.chain.map((i) => i.source.cardId)).toEqual(["ogn-095-298", irelia]);
    expect(strength(game)).toBe(4);
    game.pass();
    game.pass();
    expect(strength(game)).toBe(5);
    settle(game);
    expect(strength(game)).toBe(4);
    expect(drawCount(game)).toBe(1);
  });
  it.each([true, false])(
    "Irelia triggers for choosing and for an actual ready (initially exhausted=%s)",
    (exhausted) => {
      const game = setup({ hand: ["ogn-146-298"], board: [{ cardId: irelia, ready: !exhausted }] });
      cast(game, "ogn-146-298", [[game.id("p1", irelia)]]);
      settle(game);
      expect(strength(game)).toBe(exhausted ? 6 : 5);
      expect(game.state.cards[game.id("p1", irelia)].ready).toBe(true);
    },
  );
  it("Irelia counts repeated choices separately even when both choose the same unit", () => {
    const game = setup({ hand: [touch], board: [{ cardId: irelia }] });
    game.energy("p1", 4);
    const target = game.id("p1", irelia);
    game.playerOne.play(game.id("p1", touch, "hand"), {
      repeat: [0],
      targets: [[target], [target]],
    });
    expect(game.state.prompt?.type).toBe("orderTriggers");
    settle(game);
    expect(strength(game)).toBe(2);
    expect(
      game.state.events.filter((e) => e.type === "targeted" && e.card === target),
    ).toHaveLength(2);
  });
});
