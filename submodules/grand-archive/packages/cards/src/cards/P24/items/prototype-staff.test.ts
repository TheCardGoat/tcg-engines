import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import {
  createClassBonusTestChampion,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { prototypeStaff } from "./prototype-staff.ts";

/** @covers 8c9htu9agw-a1 @covers 8c9htu9agw-a2 */
for (const actor of ["p1", "p2"])
  for (const classBonus of [false, true])
    for (const memory of [3, 4])
      for (const baseLevel of [3, 4])
        for (const accept of [false, true])
          it(`${actor}, class=${classBonus}, memory=${memory}, level=${baseLevel}, accept=${accept}`, () => {
            const champion = grantTestChampionLevel(
              createClassBonusTestChampion(prototypeStaff, classBonus, "activation-discount"),
              baseLevel,
            );
            const deck = [fireball, woodlandSquirrels, fireball];
            const owner = {
              champion,
              zones: {
                field: [prototypeStaff],
                hand: [woodlandSquirrels, fireball],
                memory: Array.from({ length: memory }, () => woodlandSquirrels),
                "main-deck": deck,
              },
            };
            const foe = {
              champion,
              zones: {
                memory: Array.from({ length: 4 }, () => woodlandSquirrels),
                "main-deck": deck,
              },
            };
            const game = GrandArchiveTestEngine.startFixture({
              firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
              playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
              playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
            });
            const p = game.player(actor),
              q = game.player(actor === "p1" ? "p2" : "p1"),
              source = p.card(prototypeStaff);
            const level = () =>
              deriveGrandArchiveNumericProperty(
                game.state.objects[p.card(champion).objectId]!,
                "level",
                { program: game.program, state: game.state, controllerId: p.id, bindings: {} },
              );
            expect(level()).toBe(baseLevel + (classBonus && memory >= 4 ? 1 : 0));
            const before = structuredClone(game.state);
            if (baseLevel === 3 && !(classBonus && memory >= 4)) {
              expect(() => p.activateAbility(source, "8c9htu9agw-a2")).toThrow();
              expect(game.state).toEqual(before);
              return;
            }
            const hand = p.zone("hand"),
              top = p.zone("main-deck")[0]!,
              qMemory = q.zone("memory");
            const chosen = p.card(woodlandSquirrels, { zone: "hand" });
            p.activateAbility(source, "8c9htu9agw-a2");
            expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
            passEffectsStack(game);
            answerDecision(game, "resolve-optional-effect", accept);
            passEffectsStack(game);
            if (accept) {
              const beforeChoice = structuredClone(game.state);
              for (const invalid of [q.card(champion), p.card(prototypeStaff)]) {
                expect(() =>
                  answerDecision(game, "resolve-effect-choice", [invalid.objectId]),
                ).toThrow();
                expect(game.state).toEqual(beforeChoice);
              }
              answerDecision(game, "resolve-effect-choice", [chosen.objectId]);
              passEffectsStack(game);
              expect(p.zone("hand").map((c) => c.objectId)).toEqual(
                hand.map((c) => c.objectId).filter((id) => id !== chosen.objectId),
              );
              expect(p.zone("main-deck").at(-1)!.objectId).toBe(chosen.objectId);
              expect(p.zone("memory").at(-1)!.objectId).toBe(top.objectId);
              expect(p.zone("memory")).toHaveLength(memory + 1);
            } else {
              expect(p.zone("hand")).toEqual(hand);
              expect(p.zone("memory")).toHaveLength(memory);
              expect(p.zone("main-deck")[0]!.objectId).toBe(top.objectId);
            }
            expect(q.zone("memory")).toEqual(qMemory);
            expect(level()).toBe(
              baseLevel + (classBonus && memory + (accept ? 1 : 0) >= 4 ? 1 : 0),
            );
            expect(() => p.activateAbility(source, "8c9htu9agw-a2")).toThrow();
          });

for (const actor of ["p1", "p2"])
  it(`${actor}: an empty hand cannot produce the draw`, () => {
    const champion = grantTestChampionLevel(
      createClassBonusTestChampion(prototypeStaff, false, "activation-discount"),
      4,
    );
    const owner = { champion, zones: { field: [prototypeStaff], "main-deck": [fireball] } };
    const foe = { champion, zones: { "main-deck": [fireball] } };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      source = p.card(prototypeStaff);
    p.activateAbility(source, "8c9htu9agw-a2");
    passEffectsStack(game);
    if (game.state.decision?.kind === "resolve-optional-effect") {
      answerDecision(game, "resolve-optional-effect", true);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(p.zone("main-deck")).toHaveLength(1);
    expect(p.zone("memory")).toHaveLength(0);
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
  });
