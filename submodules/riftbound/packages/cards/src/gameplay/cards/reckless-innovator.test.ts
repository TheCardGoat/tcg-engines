import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import {
  innovator,
  rune,
  gold,
  resources,
  settle,
} from "../testing/radiance-innovator-good-stuff-stranger.ts";

describe("Reckless Innovator", () => {
  it.each([false, true])("Accelerate ready entry does not trigger exhaustion: %s", (accelerate) => {
    const g = new RiftboundTestEngine({ p1: { hand: [innovator], board: resources() } });
    g.energy("p1", accelerate ? 4 : 3);
    if (accelerate) g.power("p1", rune, 1);
    g.playerOne.play(g.id("p1", innovator, "hand"), { accelerate });
    settle(g);
    expect(g.state.cards[g.id("p1", innovator, "board")].ready).toBe(accelerate);
    expect(g.state.prompt).toBeUndefined();
    expect(g.ids("p1", gold, "board")).toHaveLength(0);
  });
  it("can choose an exhausted Gold when it actually exhausts", () => {
    const g = new RiftboundTestEngine({ p1: { board: [{ cardId: innovator }] } });
    g.playerOne.move([g.id("p1", innovator, "board")], "battlefield:0");
    settle(g);
    g.playerOne.chooseTargets([], { modes: [0] });
    settle(g);
    const ids = g.ids("p1", gold, "board");
    expect(ids).toHaveLength(1);
    expect(g.state.cards[ids[0]]).toMatchObject({ location: "p1:base", ready: false });
  });
  it.each([false, true])("pays for the draw during resolution, or declines: %s", (pay) => {
    const g = new RiftboundTestEngine({ p1: { board: [...resources(), { cardId: innovator }] } });
    g.playerOne.move([g.id("p1", innovator, "board")], "battlefield:0");
    settle(g);
    g.playerOne.chooseTargets([], { modes: [1] });
    settle(g);
    expect(g.state.prompt?.type).toBe("effectPayment");
    if (pay) {
      g.playerOne.expectFailure({ type: "payEffect", pay: true });
      g.power("p1", rune, 1);
    }
    const action = { type: "payEffect" as const, pay };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.players.p1.hand).toHaveLength(pay ? 1 : 0);
    expect(g.ids("p1", gold, "board")).toHaveLength(0);
  });
});
