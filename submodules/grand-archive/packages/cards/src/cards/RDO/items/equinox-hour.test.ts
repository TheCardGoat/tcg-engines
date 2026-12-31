import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { crescentGlaive } from "../../AMB/weapons/crescent-glaive.ts";
import { equinoxHour } from "./equinox-hour.ts";

/** @covers UE6g95C1nZ-a1 */
for (const actor of ["p1", "p2"])
  for (const choice of ["decline", "free", "paid", "unpayable"] as const)
    it(`${actor} draws before the opponent's ${choice} materialization`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(equinoxHour, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: { field: [equinoxHour], "main-deck": [woodlandSquirrels, woodlandSquirrels] },
      };
      const foe = {
        champion,
        zones: {
          "material-deck": [trainingSword, crescentGlaive],
          memory: choice === "unpayable" ? [] : [woodlandSquirrels],
          "main-deck": [woodlandSquirrels, woodlandSquirrels],
        },
      };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(equinoxHour),
        sword = q.card(trainingSword, { zone: "material-deck" }),
        glaive = q.card(crescentGlaive, { zone: "material-deck" });
      const before = game.state;
      expect(() =>
        p.activateAbility(source, "UE6g95C1nZ-a1", { targets: { "target-opponent": [p.id] } }),
      ).toThrow();
      expect(game.state).toEqual(before);
      p.activateAbility(source, "UE6g95C1nZ-a1", { targets: { "target-opponent": [q.id] } });
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      expect(p.zone("hand")).toHaveLength(1);
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: q.id });
      const decision = game.state.decision!;
      expect(
        game.tryExecute(p.id, {
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer: [],
        }).ok,
      ).toBe(false);
      if (choice === "unpayable") {
        expect(() => answerDecision(game, "resolve-effect-choice", [glaive.objectId])).toThrow();
      }
      answerDecision(
        game,
        "resolve-effect-choice",
        choice === "decline" || choice === "unpayable"
          ? []
          : [choice === "free" ? sword.objectId : glaive.objectId],
      );
      if (choice === "free" || choice === "paid") {
        expect(game.state.decision).toMatchObject({
          kind: "announce-effect-materialization",
          playerId: q.id,
        });
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        answerDecision(game, "announce-effect-materialization", {});
      }
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.objects[sword.objectId]!.zone).toBe(
        choice === "free" ? "field" : "material-deck",
      );
      expect(game.state.objects[glaive.objectId]!.zone).toBe(
        choice === "paid" ? "field" : "material-deck",
      );
      expect(q.zone("memory")).toHaveLength(choice === "paid" || choice === "unpayable" ? 0 : 1);
      expect(p.zone("hand")).toHaveLength(1);
    });
