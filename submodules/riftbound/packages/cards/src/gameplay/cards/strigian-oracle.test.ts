import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { oracle, resources, settle } from "../testing/radiance-mind-support.ts";

describe("Strigian Oracle", () => {
  it("does not predict on exhausted entry, but does when movement exhausts it", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [oracle], board: resources() } }, [
      "ogn-278-298",
      "ogn-278-298",
    ]);
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", oracle, "hand"));
    settle(g);
    expect(g.state.prompt).toBeUndefined();
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    const top = g.state.players.p1.deck[0];
    g.playerOne.move([g.id("p1", oracle, "board")], "battlefield:0");
    settle(g);
    expect(g.state.prompt).toMatchObject({ type: "cards", reason: "predict", options: [top] });
    g.playerOne.chooseCards([top]);
    settle(g);
    expect(g.state.players.p1.deck[0]).not.toBe(top);
  });
});
