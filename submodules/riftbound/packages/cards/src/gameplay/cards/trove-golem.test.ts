import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, gold } from "../testing/gold-tokens.ts";

describe("Trove Golem", () => {
  it("Trove Golem plays four distinct exhausted Gold tokens", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-174-221"], board: resources() } },
      fields,
    );
    play(game, "sfd-174-221");
    const ids = gold(game, 4);
    expect(new Set(ids).size).toBe(4);
    for (const id of ids)
      expect(game.state.events).toContainEqual(
        expect.objectContaining({ type: "played", card: id, location: "p1:base" }),
      );
    expect(
      game.attempt("p1", { type: "activate", card: ids[0], ability: 0, costs: [[ids[0]]] }),
    ).toMatchObject({ ok: false, state: game.state });
  });
});
