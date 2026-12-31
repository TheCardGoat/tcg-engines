import { describe, expect, it } from "vitest";
import { expectDeflectPayment } from "../testing/keywords.ts";
import { RiftboundTestEngine, applyAction, keyword } from "../../../../engine/src/index.ts";
import { squad, gear, resources, settle } from "../testing/radiance-body-units.ts";

describe("Skystrike Squadron", () => {
  it("requires extra Power when an opponent targets it", () => {
    expectDeflectPayment(squad);
  });
  it.each([false, true])("optionally returns gear for a two-Energy reduction: %s", (paid) => {
    const g = new RiftboundTestEngine({
        p1: { hand: [squad], board: [...resources(), { cardId: gear }] },
      }),
      payment = g.id("p1", gear, "board");
    g.energy("p1", paid ? 3 : 5);
    const action = {
      type: "play" as const,
      card: g.id("p1", squad, "hand"),
      costs: paid ? [[payment]] : [],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.players.p1.energy).toBe(0);
    expect(g.state.cards[payment].zone).toBe(paid ? "hand" : "board");
    expect(keyword(g.state, g.state.cards[g.id("p1", squad, "board")], "deflect")).toBe(1);
  });
});
