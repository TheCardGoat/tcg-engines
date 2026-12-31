import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fracturedMemories } from "../masteries/fractured-memories.ts";
import { luminousQuartz } from "./luminous-quartz.ts";

/** @covers 40lgjj1yS3-a1
 * @covers 40lgjj1yS3-a2
 */
for (const actor of ["p1", "p2"])
  for (const sheen of [11, 12])
    for (const targetSheen of [0, 3])
      for (const prepared of [false, true])
        it(`${actor}, mastery=${sheen}, target=${targetSheen}, prepared=${prepared}`, () => {
          const champion = enableAllTestElements(
            createClassBonusTestChampion(luminousQuartz, false, "activation-discount"),
          );
          const setup = entryConditionResponse(`quartz-${sheen}-${targetSheen}-${prepared}`, {
            kind: "sequence",
            effects: [
              { kind: "gain-mastery", player: "controller", mastery: "Fractured Memories" },
              {
                kind: "add-counter",
                subject: { kind: "mastery", player: "controller", name: "Fractured Memories" },
                counter: { named: "sheen" },
                amount: sheen,
              },
              {
                kind: "add-counter",
                subject: { kind: "champion", player: "controller" },
                counter: "preparation",
                amount: prepared ? 1 : 0,
              },
              {
                kind: "add-counter",
                subject: { kind: "champion", player: "opponent" },
                counter: { named: "sheen" },
                amount: targetSheen,
              },
            ],
          });
          const owner = {
            champion,
            zones: { field: [luminousQuartz], hand: [setup], "main-deck": [woodlandSquirrels] },
          };
          const foe = { champion, zones: { "main-deck": [woodlandSquirrels] } };
          const game = GrandArchiveTestEngine.startFixture({
            definitions: [fracturedMemories],
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1"),
            source = p.card(luminousQuartz),
            target = q.card(champion);
          p.activate(setup);
          passEffectsStack(game);
          const attack = () =>
            p.declareAttack(p.card(champion), target, { weaponIds: [source.objectId] });
          const before = structuredClone(game.state);
          if (sheen < 12 || !prepared) {
            expect(() =>
              p.activateAbility(source, "40lgjj1yS3-a2", {
                targets: { "target-1": [target.objectId] },
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
            attack();
            game.resolveCombatWithoutRetaliation();
            expect(game.markedDamage(target.objectId)).toBe(2);
            return;
          }
          p.activateAbility(source, "40lgjj1yS3-a2", {
            targets: { "target-1": [target.objectId] },
          });
          expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
          expect(game.state.objects[p.card(champion).objectId]!.counters.preparation ?? 0).toBe(0);
          passEffectsStack(game);
          expect(game.markedDamage(target.objectId)).toBe(1 + targetSheen);
          const rested = game.state;
          expect(attack).toThrow();
          expect(game.state).toEqual(rested);
        });

for (const actor of ["p1", "p2"])
  it(`${actor}: damage uses the target's sheen at resolution`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(luminousQuartz, false, "activation-discount"),
    );
    const setup = entryConditionResponse("quartz-initialize", {
      kind: "sequence",
      effects: [
        { kind: "gain-mastery", player: "controller", mastery: "Fractured Memories" },
        {
          kind: "add-counter",
          subject: { kind: "mastery", player: "controller", name: "Fractured Memories" },
          counter: { named: "sheen" },
          amount: 12,
        },
        {
          kind: "add-counter",
          subject: { kind: "champion", player: "controller" },
          counter: "preparation",
          amount: 1,
        },
        {
          kind: "add-counter",
          subject: { kind: "champion", player: "opponent" },
          counter: { named: "sheen" },
          amount: 3,
        },
      ],
    });
    const response = entryConditionResponse("quartz-add-target-sheen", {
      kind: "add-counter",
      subject: { kind: "champion", player: "opponent" },
      counter: { named: "sheen" },
      amount: 2,
    });
    const owner = {
      champion,
      zones: { field: [luminousQuartz], hand: [setup, response], "main-deck": [woodlandSquirrels] },
    };
    const foe = { champion, zones: { "main-deck": [woodlandSquirrels] } };
    const game = GrandArchiveTestEngine.startFixture({
      definitions: [fracturedMemories],
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      target = q.card(champion);
    p.activate(setup);
    passEffectsStack(game);
    p.activateAbility(p.card(luminousQuartz), "40lgjj1yS3-a2", {
      targets: { "target-1": [target.objectId] },
    });
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    if (wait.playerId !== actor) game.player(wait.playerId).pass();
    p.activate(response);
    passEffectsStack(game);
    expect(game.state.objects[target.objectId]!.counters["named:sheen"]).toBe(5);
    expect(game.markedDamage(target.objectId)).toBe(6);
  });
