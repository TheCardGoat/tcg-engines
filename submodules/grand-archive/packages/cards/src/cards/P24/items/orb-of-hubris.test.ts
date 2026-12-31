import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";
import { orbOfHubris } from "./orb-of-hubris.ts";

/** @covers af098kmoi0-a1 */
for (const actor of ["p1", "p2"])
  for (const count of [0, 1, 2, 3])
    it(`${actor} draws and returns ${count} cards`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(orbOfHubris, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: {
          field: [orbOfHubris],
          hand: [favorableWinds, favorableWinds, favorableWinds],
          "main-deck": Array.from({ length: 8 }, () => sparkAlight),
        },
      };
      const foe = {
        champion,
        zones: { "main-deck": Array.from({ length: 8 }, () => sparkAlight) },
      };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor);
      const source = p.card(orbOfHubris);
      const handBefore = p.cards(favorableWinds, { zone: "hand" }).map((c) => c.objectId);
      p.activateAbility(source, "af098kmoi0-a1");
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      passEffectsStack(game);
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: actor });
      expect(() => answerDecision(game, "resolve-effect-choice", 4)).toThrow();
      answerDecision(game, "resolve-effect-choice", count);
      if (count > 0) {
        expect(p.cards(sparkAlight, { zone: "hand" })).toHaveLength(count);
        expect(game.state.decision).toMatchObject({
          kind: "resolve-effect-choice",
          playerId: actor,
        });
        expect(() => answerDecision(game, "resolve-effect-choice", [])).toThrow();
        expect(() => answerDecision(game, "resolve-effect-choice", [source.objectId])).toThrow();
        if (count > 1)
          expect(() =>
            answerDecision(game, "resolve-effect-choice", Array(count).fill(handBefore[0])),
          ).toThrow();
        const selected = [
          ...handBefore.slice(0, count - 1),
          p.cards(sparkAlight, { zone: "hand" })[0]!.objectId,
        ];
        answerDecision(game, "resolve-effect-choice", selected);
        for (const id of selected) expect(game.state.objects[id]!.zone).toBe("main-deck");
      } else if (game.state.decision) answerDecision(game, "resolve-effect-choice", []);
      passEffectsStack(game);
      expect(game.state.decision).toBeFalsy();
      expect(
        p.cards(favorableWinds, { zone: "hand" }).length +
          p.cards(sparkAlight, { zone: "hand" }).length,
      ).toBe(3);
      expect(
        p.cards(sparkAlight, { zone: "main-deck" }).length +
          p.cards(favorableWinds, { zone: "main-deck" }).length,
      ).toBe(8);
    });
