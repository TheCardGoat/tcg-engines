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
import { trivariateDream } from "../../DTR/weapons/trivariate-dream.ts";
import { recurringAethercharge } from "../../RDO/actions/recurring-aethercharge.ts";
import { refluxalRibbon } from "./refluxal-ribbon.ts";

/** @covers vm4xg2hedp-a1 */
for (const actor of ["p1", "p2"])
  for (const hostCount of [0, 1, 2])
    it(`${actor}: loads a graveyard Aethercharge with ${hostCount} controlled Aetherwings`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(refluxalRibbon, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: {
          field: [
            refluxalRibbon,
            trainingSword,
            ...Array.from({ length: hostCount }, () => trivariateDream),
          ],
          graveyard: [recurringAethercharge, woodlandSquirrels],
          hand: [recurringAethercharge, ...Array.from({ length: 5 }, () => woodlandSquirrels)],
        },
      };
      const foe = {
        champion,
        zones: { field: [trivariateDream], graveyard: [recurringAethercharge] },
      };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(refluxalRibbon),
        charge = p.card(recurringAethercharge, { zone: "graveyard" });
      const pay = (n: number) =>
        p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      const activate = (target: typeof charge.objectId, n: number) =>
        p.activateAbility(source, "vm4xg2hedp-a1", {
          targets: { "target-aethercharge": [target] },
          reservePayment: pay(n),
        });
      const before = structuredClone(game.state);
      for (const target of [
        p.card(woodlandSquirrels, { zone: "graveyard" }),
        p.card(recurringAethercharge, { zone: "hand" }),
        q.card(recurringAethercharge, { zone: "graveyard" }),
      ]) {
        expect(() => activate(target.objectId, 2)).toThrow();
        expect(game.state).toEqual(before);
      }
      expect(() => activate(charge.objectId, 1)).toThrow();
      expect(game.state).toEqual(before);
      activate(charge.objectId, 2);
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      expect(game.state.objects[charge.objectId]!.zone).toBe("graveyard");
      game = restoreImbuedEntry(game);
      passEffectsStack(game);
      if (hostCount === 0) {
        expect(game.state.objects[charge.objectId]!.zone).toBe("graveyard");
        expect(game.state.decision).toBeNull();
        return;
      }
      expect(game.state.decision?.kind).toBe("resolve-effect-choice");
      game = restoreImbuedEntry(game);
      const choosing = structuredClone(game.state);
      for (const ids of [
        [],
        [q.card(trivariateDream).objectId],
        [p.card(trainingSword).objectId],
      ]) {
        expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
        expect(game.state).toEqual(choosing);
      }
      const host = p.cards(trivariateDream, { zone: "field" })[hostCount - 1]!;
      answerDecision(game, "resolve-effect-choice", [host.objectId]);
      passEffectsStack(game);
      expect(game.state.objects[charge.objectId]!.zone).toBe("loaded");
      expect(game.state.objects[charge.objectId]!.hostId).toBe(host.objectId);
    });
