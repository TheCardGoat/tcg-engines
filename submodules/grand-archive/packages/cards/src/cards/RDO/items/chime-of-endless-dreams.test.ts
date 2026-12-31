import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { chimeOfEndlessDreams } from "./chime-of-endless-dreams.ts";

/** @covers 6VOzmfit0I-a3 */
for (const actor of ["p1", "p2"])
  for (const count of [0, 1, 3])
    it(`${actor}: shuffles ${count} graveyard cards into its own deck`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(chimeOfEndlessDreams, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: {
          field: [chimeOfEndlessDreams],
          graveyard: Array.from({ length: count }, () => giantTortoise),
          "main-deck": [woodlandSquirrels, woodlandSquirrels],
        },
      };
      const foe = {
        champion,
        zones: { graveyard: [giantTortoise], "main-deck": [woodlandSquirrels] },
      };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(chimeOfEndlessDreams);
      const expected = [...p.zone("main-deck"), ...p.zone("graveyard")]
        .map((c) => c.objectId)
        .sort();
      const opponentGraveyard = q.zone("graveyard").map((c) => c.objectId),
        opponentDeck = q.zone("main-deck").map((c) => c.objectId);
      p.activateAbility(source, "6VOzmfit0I-a3");
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      expect(p.zone("graveyard")).toHaveLength(count);
      game = restoreImbuedEntry(game);
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(game.state.eventHistory).toContainEqual(
        expect.objectContaining({
          type: "zone-reordered",
          playerId: actor,
          zone: "main-deck",
          cause: { kind: "rule", rule: "shuffle-effect" },
        }),
      );
      expect(game.player(actor).zone("graveyard")).toHaveLength(0);
      expect(
        game
          .player(actor)
          .zone("main-deck")
          .map((c) => c.objectId)
          .sort(),
      ).toEqual(expected);
      expect(
        game
          .player(q.id)
          .zone("graveyard")
          .map((c) => c.objectId),
      ).toEqual(opponentGraveyard);
      expect(
        game
          .player(q.id)
          .zone("main-deck")
          .map((c) => c.objectId),
      ).toEqual(opponentDeck);
    });

/** @covers 6VOzmfit0I-a2 */
for (const actor of ["p1", "p2"])
  for (const chime of [false, true])
    it(`${actor}: empty-deck draw protection present=${chime}`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(chimeOfEndlessDreams, false, "activation-discount"),
      );
      const draw = entryConditionResponse("chime-test-draw", {
        kind: "draw",
        player: "controller",
        amount: 1,
      });
      const owner = {
        champion,
        zones: { field: chime ? [chimeOfEndlessDreams] : [], hand: [draw], "main-deck": [] },
      };
      const foe = { champion, zones: { "main-deck": [woodlandSquirrels] } };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor);
      p.activate(draw);
      passEffectsStack(game);
      expect(game.state.players[game.player(actor).id]!.lost).toBe(!chime);
      expect(game.state.status).toBe(chime ? "playing" : "finished");
    });

for (const actor of ["p1", "p2"])
  it(`${actor}: Chime does not prevent losing to an effect`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(chimeOfEndlessDreams, false, "activation-discount"),
    );
    const lose = entryConditionResponse("chime-test-loss", {
      kind: "lose-game",
      player: "controller",
    });
    const owner = {
      champion,
      zones: { field: [chimeOfEndlessDreams], hand: [lose], "main-deck": [] },
    };
    const foe = { champion, zones: { "main-deck": [woodlandSquirrels] } };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    game.player(actor).activate(lose);
    passEffectsStack(game);
    expect(game.state.players[game.player(actor).id]!.lost).toBe(true);
    expect(game.state.eventHistory).toContainEqual(
      expect.objectContaining({ type: "player-lost", playerId: actor, reason: "effect" }),
    );
  });
