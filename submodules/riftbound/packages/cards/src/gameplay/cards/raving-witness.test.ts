import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { witness, unit, settle } from "../testing/radiance-body-support.ts";

describe("Raving Witness", () => {
  it.each([
    ["ogn-049-298", true],
    [unit, false],
    ["ogn-090-298", false],
  ] as const)("draws a revealed Mighty unit, otherwise recycles: %s", (top, drawn) => {
    const g = new RiftboundTestEngine({ p1: { deck: [top, unit], board: [{ cardId: witness }] } }, [
        "ogn-278-298",
        "ogn-278-298",
      ]),
      id = g.state.players.p1.deck[0];
    g.playerOne.move([g.id("p1", witness, "board")], "battlefield:0");
    settle(g);
    expect(g.state.cards[id].zone).toBe(drawn ? "hand" : "deck");
    expect(g.state.events.some((e) => e.type === "revealed" && e.card === id)).toBe(true);
    if (!drawn) expect(g.state.players.p1.deck.at(-1)).toBe(id);
  });
});
