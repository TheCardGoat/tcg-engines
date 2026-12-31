import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { simpleSlime } from "../../RDO/allies/simple-slime.ts";
import { rousingSlime } from "../../RDO/allies/rousing-slime.ts";
import { verdantScepter } from "./verdant-scepter.ts";

/** @covers 7wsxirq146-a1 @covers 7wsxirq146-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const selected of bonus ? [-1, 0, 1, 2] : [-1])
      it(`${actor}: class=${bonus}, entry acceptance=${selected >= 0}, buff ${Math.max(0, selected)} Slimes`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(verdantScepter, bonus, "activation-discount"),
        );
        const owner = {
          champion,
          zones: {
            "material-deck": [verdantScepter],
            memory: [woodlandSquirrels],
            field: [rousingSlime, simpleSlime, simpleSlime, simpleSlime, giantTortoise],
            "main-deck": [woodlandSquirrels, woodlandSquirrels],
          },
        };
        const foe = { champion, zones: { field: [simpleSlime], "main-deck": [woodlandSquirrels] } };
        let game = GrandArchiveTestEngine.startFixture({
          phase: "materialize",
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          source = p.card(verdantScepter),
          victim = p.card(rousingSlime),
          slimes = p.cards(simpleSlime, { zone: "field" });
        const refinement = () =>
          game.state.objects[source.objectId]!.counters["named:refinement"] ?? 0;
        p.materialize(source);
        p.pass();
        q.pass();
        expect(
          game.state.stack.some(
            (item) => item.kind === "triggered-ability" && item.ability.id === "7wsxirq146-a1",
          ),
        ).toBe(bonus);
        if (!bonus) {
          expect(refinement()).toBe(0);
          return;
        }
        passEffectsStack(game);
        answerDecision(game, "resolve-optional-effect", selected >= 0);
        if (selected < 0) {
          passEffectsStack(game);
          expect(refinement()).toBe(0);
          expect(game.state.objects[victim.objectId]!.zone).toBe("field");
          return;
        }
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        const choosing = structuredClone(game.state);
        for (const id of [p.card(giantTortoise).objectId, q.card(simpleSlime).objectId]) {
          expect(() => answerDecision(game, "resolve-effect-choice", [id])).toThrow();
          expect(game.state).toEqual(choosing);
        }
        answerDecision(game, "resolve-effect-choice", [victim.objectId]);
        passEffectsStack(game);
        expect(game.state.objects[victim.objectId]!.zone).toBe("banishment");
        expect(refinement()).toBe(3);
        advanceToMain(game, actor);
        const top = p.zone("main-deck")[0]!,
          hand = p.zone("hand").length;
        p.activateAbility(source, "7wsxirq146-a2");
        expect(refinement()).toBe(2);
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        expect(game.state.decision?.kind).toBe("resolve-effect-choice");
        const before = structuredClone(game.state);
        for (const ids of [
          [q.card(simpleSlime).objectId],
          [p.card(giantTortoise).objectId],
          [slimes[0]!.objectId, slimes[0]!.objectId],
          slimes.map((c) => c.objectId),
        ]) {
          expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
          expect(game.state).toEqual(before);
        }
        answerDecision(
          game,
          "resolve-effect-choice",
          slimes.slice(0, selected).map((c) => c.objectId),
        );
        passEffectsStack(game);
        for (const [i, slime] of slimes.entries())
          expect(game.state.objects[slime.objectId]!.counters.buff ?? 0).toBe(i < selected ? 1 : 0);
        expect(game.state.objects[q.card(simpleSlime).objectId]!.counters.buff ?? 0).toBe(0);
        expect(game.state.objects[top.objectId]!.zone).toBe("hand");
        expect(p.zone("hand")).toHaveLength(hand + 1);
      });

for (const actor of ["p1", "p2"])
  it(`${actor}: the buff ability rejects missing refinement without resting`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(verdantScepter, true, "activation-discount"),
    );
    const owner = {
      champion,
      zones: { field: [verdantScepter, simpleSlime], "main-deck": [woodlandSquirrels] },
    };
    const foe = { champion };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      source = p.card(verdantScepter),
      before = structuredClone(game.state);
    expect(() => p.activateAbility(source, "7wsxirq146-a2")).toThrow();
    expect(game.state).toEqual(before);
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(false);
  });

for (const actor of ["p1", "p2"])
  it(`${actor}: still draws when no controlled Slime remains`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(verdantScepter, true, "activation-discount"),
    );
    const owner = {
      champion,
      zones: {
        "material-deck": [verdantScepter],
        memory: [woodlandSquirrels],
        field: [rousingSlime],
        "main-deck": [woodlandSquirrels, woodlandSquirrels],
      },
    };
    const foe = { champion, zones: { field: [simpleSlime], "main-deck": [woodlandSquirrels] } };
    const game = GrandArchiveTestEngine.startFixture({
      phase: "materialize",
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      source = p.card(verdantScepter),
      victim = p.card(rousingSlime);
    p.materialize(source);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", true);
    answerDecision(game, "resolve-effect-choice", [victim.objectId]);
    passEffectsStack(game);
    advanceToMain(game, actor);
    const top = p.zone("main-deck")[0]!;
    p.activateAbility(source, "7wsxirq146-a2");
    passEffectsStack(game);
    if (game.state.decision?.kind === "resolve-effect-choice")
      answerDecision(game, "resolve-effect-choice", []);
    passEffectsStack(game);
    expect(game.state.objects[top.objectId]!.zone).toBe("hand");
    expect(game.state.decision).toBeNull();
  });
