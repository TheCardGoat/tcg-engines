import { describe, expect, it, vi } from "vitest";
import { ActionCueBatch } from "./action-cue-batch";

describe("action cue contact ownership", () => {
  it("waits for moving cards and settles unmeasured outcomes immediately", () => {
    const play = vi.fn();
    const batch = new ActionCueBatch(
      [
        { id: "draw1", cue: "card.draw", target: "hand1" },
        { id: "draw2", cue: "card.draw", target: "hand2" },
        { id: "move", cue: "card.move" },
      ],
      play,
    );
    batch.ready(["hand1", "hand2"]);
    expect(play.mock.calls).toEqual([["card.move"]]);
    batch.landed("hand2");
    batch.landed("hand2");
    batch.landed("hand1");
    expect(play.mock.calls).toEqual([["card.move"], ["card.draw"], ["card.draw"]]);
  });
  it("sounds contact once while later outcomes wait for settlement", () => {
    const play = vi.fn();
    const batch = new ActionCueBatch(
      [
        { id: "placement", cue: "card.play", target: "unit" },
        { id: "reveal", cue: "card.reveal", target: "unit" },
      ],
      play,
    );
    batch.ready(["unit"]);
    batch.landed("unit", "card.play");
    expect(play.mock.calls).toEqual([["card.play"]]);
    batch.landed("unit");
    expect(play.mock.calls).toEqual([["card.play"], ["card.reveal"]]);
  });
  it("instant playback sounds each accepted event once", () => {
    const play = vi.fn();
    const batch = new ActionCueBatch([{ id: "1", cue: "card.draw", target: "a" }], play);
    batch.ready([]);
    batch.ready([]);
    batch.landed("a");
    expect(play).toHaveBeenCalledTimes(1);
  });
  it("cancels obsolete arrivals without late sounds", () => {
    const play = vi.fn();
    const batch = new ActionCueBatch([{ id: "1", cue: "card.draw", target: "a" }], play);
    batch.ready(["a"]);
    batch.cancel();
    batch.landed("a");
    batch.ready([]);
    expect(play).not.toHaveBeenCalled();
  });
});
