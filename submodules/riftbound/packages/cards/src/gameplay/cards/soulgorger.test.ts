import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, play, settle } from "../testing/limited-play.ts";

describe("Soulgorger", () => {
  it("Soulgorger's optional play triggers can chain through another Soulgorger in trash", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-196-298"], trash: ["ogn-196-298", "ogn-219-298"], board: resources() } },
      fields,
    );
    const second = game.id("p1", "ogn-196-298", "trash"),
      recruit = game.id("p1", "ogn-219-298", "trash");
    play(game, "ogn-196-298");
    game.playerOne.chooseTargets([[second]]);
    settle(game);
    game.playerOne.expectFailure({ type: "play", card: second });
    game.power("p1", runeIds.chaos, getGameplayCard("ogn-196-298").cost.power);
    game.playerOne.play(second);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[recruit]]);
    settle(game);
    game.playerOne.play(recruit);
    expect(game.ids("p1", "ogn-196-298", "board")).toHaveLength(2);
    expect(game.state.cards[recruit].zone).toBe("board");
    expect(game.state.players.p1.finalized).toBe(3);
  });
});
