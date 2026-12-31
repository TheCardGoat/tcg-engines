import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { overlordMkIii } from "../../EVP/allies/overlord-mk-iii.ts";
import { rootsOfTomorrow } from "../actions/roots-of-tomorrow.ts";
import { meteoricSlime } from "./meteoric-slime.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";

/** @covers 5ybMub985n-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const reorder of ["keep", "bottom-cheapest"] as const)
      for (const targetOwner of ["own", "opponent"] as const)
        it(`${actor}, class=${bonus}, ${reorder}, target=${targetOwner}`, () => {
          const champion = enableAllTestElements(
            createClassBonusTestChampion(meteoricSlime, bonus, "activation-discount"),
          );
          const owner = {
            champion,
            zones: {
              field: [meteoricSlime],
              "main-deck": [rootsOfTomorrow, fireball, woodlandSquirrels],
            },
          };
          const foe = {
            champion,
            zones: { field: [overlordMkIii], "main-deck": [woodlandSquirrels] },
          };
          const game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const original = p.zone("main-deck").map((c) => c.objectId);
          for (let i = 0; i < 64 && game.state.turn.phase !== "end"; i++) {
            const wait = game.waitState();
            if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
            game.player(wait.playerId).pass();
          }
          expect(game.state.turn.phase).toBe("end");
          passEffectsStack(game);
          if (!bonus) {
            expect(game.state.decision).toBeNull();
            expect(p.zone("main-deck").map((c) => c.objectId)).toEqual(original);
            return;
          }
          const glimpse = game.state.decision;
          expect(glimpse?.kind).toBe("resolve-glimpse");
          if (glimpse?.kind !== "resolve-glimpse")
            throw new Error("Expected glimpse before target selection");
          expect(glimpse.cardIds).toEqual(original.slice(0, 2));
          const expectedReveal =
            reorder === "keep" ? original.slice(0, 2) : [original[1]!, original[2]!];
          answerDecision(
            game,
            "resolve-glimpse",
            reorder === "keep"
              ? { kind: "reorder", top: glimpse.cardIds, bottom: [] }
              : { kind: "reorder", top: [glimpse.cardIds[1]!], bottom: [glimpse.cardIds[0]!] },
          );
          passEffectsStack(game);
          expect(
            game.state.eventHistory
              .filter((e) => e.type === "card-revealed")
              .map((e) => e.objectId),
          ).toEqual(expectedReveal);
          expect(game.state.decision?.kind).toBe("announce-triggered-ability");
          const before = structuredClone(game.state);
          expect(() =>
            answerDecision(game, "announce-triggered-ability", {
              targets: { "target-1": [q.card(overlordMkIii).objectId] },
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          const target = (targetOwner === "own" ? p : q).card(champion);
          answerDecision(game, "announce-triggered-ability", {
            targets: { "target-1": [target.objectId] },
          });
          passEffectsStack(game);
          expect(game.markedDamage(target.objectId)).toBe(reorder === "keep" ? 1 : 0);
        });

for (const actor of ["p1", "p2"])
  for (const size of [0, 1])
    it(`${actor}: reveals the ${size} available card(s) on a short deck`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(meteoricSlime, true, "activation-discount"),
      );
      const owner = {
        champion,
        zones: {
          field: [meteoricSlime],
          "main-deck": Array.from({ length: size }, () => rootsOfTomorrow),
        },
      };
      const foe = { champion, zones: { "main-deck": [woodlandSquirrels] } };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const q = game.player(actor === "p1" ? "p2" : "p1");
      for (let i = 0; i < 64 && game.state.turn.phase !== "end"; i++) {
        const w = game.waitState();
        if (w.kind !== "opportunity") throw new Error(`Unexpected ${w.kind}`);
        game.player(w.playerId).pass();
      }
      passEffectsStack(game);
      const glimpse = game.state.decision;
      if (glimpse?.kind === "resolve-glimpse") {
        answerDecision(game, "resolve-glimpse", {
          kind: "reorder",
          top: glimpse.cardIds,
          bottom: [],
        });
        passEffectsStack(game);
      }
      const revealed = game.state.eventHistory.filter((e) => e.type === "card-revealed");
      expect(revealed).toHaveLength(size);
      if (size === 0) {
        expect(game.state.decision).toBeNull();
        return;
      }
      expect(game.state.decision?.kind).toBe("announce-triggered-ability");
      answerDecision(game, "announce-triggered-ability", {
        targets: { "target-1": [q.card(champion).objectId] },
      });
      passEffectsStack(game);
      expect(game.markedDamage(q.card(champion).objectId)).toBe(1);
    });

/** @covers 5ybMub985n-a1 */
provePrideAlly({ card: meteoricSlime, power: 1, pride: 3 });
