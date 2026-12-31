import { describe, expect, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  expectWait,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { viserai } from "../heroes/viserai.ts";
import { nimblismBlue } from "./nimblism.ts";
import { bravo } from "../heroes/bravo.ts";
import { brutalAssaultBlue } from "../shared/test-recipients.ts";
import { readTheRunesYellow, readTheRunesBlue } from "./read-the-runes.ts";
import { consumingVolitionRed, consumingVolitionBlue } from "./consuming-volition.ts";
import { becomeTheArknightBlue } from "./become-the-arknight.ts";

// CR 8.5.17, 8.5.19a, 8.5.20. Both branches use the card discarded
// this way. A private filtered search may fail even with legal matches.
function start(discard: typeof brutalAssaultBlue) {
  const game = FabTestEngine.start(
    {
      hero: viserai,
      hand: [becomeTheArknightBlue, discard],
      actionPoints: 1,
      deck: [
        consumingVolitionRed,
        readTheRunesYellow,
        nimblismBlue,
        brutalAssaultBlue,
        readTheRunesBlue,
        consumingVolitionBlue,
      ],
    },
    { hero: bravo, hand: [], deck: [nimblismBlue, brutalAssaultBlue] },
    FAB_MANUAL_HARNESS,
  );
  const player = game.as(viserai);
  player.play(becomeTheArknightBlue);
  game.advanceToDecision(player, "boolean");
  return { game, player };
}

function searchEvents(game: FabTestEngine) {
  return game.committedEvents().flatMap((event) => {
    if (event.name === "reveal") return ["reveal " + event.data.object.canonicalId];
    if (event.name === "shuffle-zone" || event.name === "search") return [event.name];
    if (event.name === "move-zone" && event.data.reason === "search") return ["hand"];
    return [];
  });
}

describe("Become the Arknight", () => {
  for (const { kind, discard, choices } of [
    { kind: "attack", discard: brutalAssaultBlue, choices: [readTheRunesYellow, readTheRunesBlue] },
    {
      kind: "non-attack",
      discard: nimblismBlue,
      choices: [consumingVolitionRed, consumingVolitionBlue],
    },
  ]) {
    it("finds the opposite Runeblade action type after discarding " + kind, () => {
      const { game, player } = start(discard);
      player.accept();
      game.advanceToDecision(player, "entity-target");
      const decision = player.expectDecision("entity-target");
      expect(decision.candidates.map((c) => c.source?.canonicalId).sort()).toEqual(
        choices.map((c) => c.canonicalId).sort(),
      );
      const chosen = choices[1]!;
      player.targetRequired(chosen);
      game.untilIdle();
      expectFabCard(player, discard).toBeIn("graveyard");
      expectFabCard(player, chosen).toBeIn("hand");
      expect(player.zone("deck")).toContain(choices[0]!.canonicalId);
      expectFabPlayer(player).toHaveAP(1);
      expectWait(game).toBeIdle();
      expect(searchEvents(game)).toEqual([
        "search",
        "reveal " + chosen.canonicalId,
        "hand",
        "shuffle-zone",
      ]);
    });
  }

  it("can fail a private search without revealing a card, then shuffles", () => {
    const { game, player } = start(brutalAssaultBlue);
    player.accept();
    game.advanceToDecision(player, "entity-target");
    player.targetRequired();
    game.untilIdle();
    expectFabCard(player, brutalAssaultBlue).toBeIn("graveyard");
    expectFabPlayer(player).toHaveHandCount(0);
    expect(player.zone("deck")).toHaveLength(6);
    expect(searchEvents(game)).toEqual(["search", "shuffle-zone"]);
  });

  it("declining the discard skips both searches but still shuffles and grants go again", () => {
    const { game, player } = start(brutalAssaultBlue);
    player.decline();
    game.untilIdle();
    expectFabPlayer(player).toHaveHandCount(1);
    expectFabCard(player, brutalAssaultBlue).toBeIn("hand");
    expectFabCard(player, becomeTheArknightBlue).toBeIn("graveyard");
    expectFabPlayer(player).toHaveAP(1);
    expect(player.zone("deck")).toHaveLength(6);
    expect(searchEvents(game)).toEqual(["shuffle-zone"]);
  });
});
