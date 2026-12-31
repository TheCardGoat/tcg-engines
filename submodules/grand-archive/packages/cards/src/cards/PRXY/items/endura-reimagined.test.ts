import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { enduraScepterOfIgnition } from "../../DOA/items/endura-scepter-of-ignition.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { enduraReimagined } from "./endura-reimagined.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack, answerDecision, currentDecision } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { kraalStonescaleTyrant } from "../../FTC/allies/kraal-stonescale-tyrant.ts";

/** @covers X7rh3Yi26A-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const enlighten of [0, 2, 3, 6])
      for (const recipient of [
        "none",
        "own-champion",
        "opponent-champion",
        "own-ally",
        "opponent-ally",
        "own-spellshroud",
        "opponent-spellshroud",
      ])
        it(`${actor}: Rai=${bonus}, enlighten=${enlighten}, target=${recipient}`, () => {
          const champion = lineageTestChampion(bonus ? "Rai" : "Other", 0);
          const otherChampion = lineageTestChampion("Opponent", 0);
          const setup = entryConditionResponse(`endura-${enlighten}`, {
            kind: "add-counter",
            subject: { kind: "champion", player: "controller" },
            counter: "enlighten",
            amount: enlighten,
          });
          const owner = {
            champion,
            zones: {
              field: [enduraReimagined, giantTortoise, kraalStonescaleTyrant],
              hand: [setup],
              "main-deck": [woodlandSquirrels, giantTortoise],
            },
          };
          const foe = {
            champion: otherChampion,
            zones: {
              field: [giantTortoise, kraalStonescaleTyrant],
              "main-deck": [woodlandSquirrels],
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(enduraReimagined).objectId,
            hero = p.card(champion).objectId;
          const units = [
            hero,
            q.card(otherChampion).objectId,
            p.card(giantTortoise).objectId,
            q.card(giantTortoise).objectId,
            p.card(kraalStonescaleTyrant).objectId,
            q.card(kraalStonescaleTyrant).objectId,
          ];
          const target =
            recipient === "none"
              ? undefined
              : units[
                  [
                    "own-champion",
                    "opponent-champion",
                    "own-ally",
                    "opponent-ally",
                    "own-spellshroud",
                    "opponent-spellshroud",
                  ].indexOf(recipient)
                ];
          p.activate(setup);
          passEffectsStack(game);
          const deck = [...game.state.zones[p.id]["main-deck"]];
          const otherDeck = [...game.state.zones[q.id]["main-deck"]];
          const before = structuredClone(game.state);
          for (const invalid of [[source], [hero, q.card(otherChampion).objectId]]) {
            expect(() =>
              p.activateAbility(enduraReimagined, "X7rh3Yi26A-a2", {
                targets: { "target-1": invalid },
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          const activate = () =>
            game.player(actor).activateAbility(enduraReimagined, "X7rh3Yi26A-a2", {
              targets: { "target-1": target ? [target] : [] },
            });
          if (!bonus || enlighten < 3 || recipient.endsWith("spellshroud")) {
            expect(activate).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          activate();
          expect(game.state.objects[hero]?.counters.enlighten).toBe(enlighten - 3);
          expect(game.state.objects[source]?.states.has("rested")).toBe(true);
          expect(game.state.zones[p.id].hand).toHaveLength(0);
          for (const unit of units) expect(game.state.objects[unit]?.damage).toBe(0);
          const paid = structuredClone(game.state);
          expect(activate).toThrow();
          expect(game.state).toEqual(paid);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              serializeGrandArchiveMatchSnapshot(game.state),
            ),
          );
          passEffectsStack(game);
          for (const unit of units) {
            const championTarget = unit === hero || unit === q.card(otherChampion).objectId;
            expect(game.state.objects[unit]?.damage).toBe(
              unit === target && championTarget ? 2 : 0,
            );
            expect(game.state.objects[unit]?.temporaryDamage).toBe(
              unit === target && !championTarget ? 2 : 0,
            );
          }
          expect(game.state.zones[p.id].hand).toEqual([deck[0]]);
          expect(game.state.zones[p.id]["main-deck"]).toEqual(deck.slice(1));
          expect(game.state.zones[q.id]["main-deck"]).toEqual(otherDeck);
          expect(game.state.objects[source]?.states.has("rested")).toBe(true);
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });

/** @covers X7rh3Yi26A-a1 */
for (const name of ["Rai", "Other"])
  for (const mode of ["missing", "decline", "banish"])
    it(`requires Rai and an actual banishment from the material deck, ${name}, ${mode}`, () => {
      const { p, game, object } = cardScenario(enduraReimagined, {
        name,
        phase: "materialize",
        zones: {
          "material-deck": [
            enduraReimagined,
            trainingSword,
            ...copies(mode === "missing" ? 0 : 2, enduraScepterOfIgnition),
          ],
        },
      });
      const hero = p.zone("field")[0]!,
        scepters = p.cards(enduraScepterOfIgnition),
        wrong = p.card(trainingSword);
      p.materialize(enduraReimagined);
      passEffectsStack(game);
      if (name === "Rai" && currentDecision(game)) {
        answerDecision(game, "resolve-optional-effect", mode !== "decline");
        passEffectsStack(game);
      }
      const paid = name === "Rai" && mode === "banish";
      if (paid) {
        const before = game.state;
        expect(() => answerDecision(game, "resolve-effect-choice", [wrong.objectId])).toThrow();
        expect(game.state).toEqual(before);
        answerDecision(game, "resolve-effect-choice", [scepters[1]!.objectId]);
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      expect(object(hero).counters.enlighten ?? 0).toBe(paid ? 2 : 0);
      expect(object(wrong).zone).toBe("material-deck");
      for (const [index, scepter] of scepters.entries())
        expect(object(scepter).zone).toBe(paid && index === 1 ? "banishment" : "material-deck");
    });
