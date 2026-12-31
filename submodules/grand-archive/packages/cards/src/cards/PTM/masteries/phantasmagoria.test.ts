import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { removeAllies, entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import {
  answerDecision,
  currentDecision,
  advanceToMain,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { evercurrentRaider } from "../../DTR/allies/evercurrent-raider.ts";
import { aliceDistortedQueen } from "../champions/alice-distorted-queen.ts";
import { phantasmagoria } from "./phantasmagoria.ts";
import { it, expect } from "vitest";

/** @covers D3rexaXCBo-a1 */
/** @covers D3rexaXCBo-a2 */
/** @covers D3rexaXCBo-a3 */
for (const branch of ["empty", "recycle", "decline", "enemy death", "no Alice"])
  it(`tracks Specter deaths and mills for the current haunt count, ${branch}`, () => {
    const kill = removeAllies(branch === "enemy death" ? "opponent" : "controller");
    const empty = branch === "empty",
      alice = branch !== "no Alice";
    const grant = entryConditionResponse("other-mastery", {
      kind: "gain-mastery",
      player: "controller",
      mastery: "Phantasmagoria",
    });
    const { game, p, q, object } = cardScenario(phantasmagoria, {
      phase: "materialize",
      champion: lineageTestChampion(alice ? "Alice" : "Other", 0),
      definitions: [phantasmagoria],
      zones: {
        "material-deck": [aliceDistortedQueen],
        memory: copies(1),
        hand: [kill, grant],
        field: [evercurrentRaider, giantTortoise],
        graveyard: empty ? [] : [reclaim, evercurrentRaider],
        "main-deck": copies(9),
      },
      opponent: { field: [evercurrentRaider], graveyard: [reclaim] },
    });
    if (alice) {
      p.materialize(aliceDistortedQueen);
      passEffectsStack(game);
    }
    advanceToMain(game, p.id);
    if (!alice) {
      p.activate(grant);
      passEffectsStack(game);
    }
    const haunt = () => game.state.players[p.id]!.mastery?.counters["named:haunt"] ?? 0;
    expect(haunt()).toBe(alice ? 2 : 0);
    if (!empty) {
      const keywords = (ref: ReturnType<typeof p.card>) =>
        grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).map((k) => k.name);
      expect(keywords(p.card(reclaim))).not.toContain("floating-memory");
      expect(keywords(p.card(evercurrentRaider, { zone: "graveyard" }))).toContain(
        "floating-memory",
      );
      expect(keywords(q.card(reclaim))).toContain("floating-memory");
      p.activate(kill);
      passEffectsStack(game);
    }
    const count = !alice ? 0 : empty || branch === "enemy death" ? 2 : 3;
    expect(haunt()).toBe(count);
    const old = p.zone("graveyard"),
      deck = p.zone("main-deck"),
      enemy = q.zone("graveyard");
    advanceToPhase(game, p.id, "end");
    passEffectsStack(game);
    const recycle = alice && branch !== "decline";
    if (alice) answerDecision(game, "resolve-optional-effect", recycle);
    const ordered = [...old].reverse();
    if (recycle && old.length) {
      const ids = ordered.map((c) => c.objectId);
      for (const invalid of [ids.slice(1), [...ids.slice(1), enemy[0]!.objectId]])
        expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
      answerDecision(game, "resolve-effect-choice", ids);
    }
    passEffectsStack(game);
    expect(p.zone("graveyard")).toEqual(recycle ? deck.slice(0, count) : old);
    expect(p.zone("main-deck")).toEqual(recycle ? [...deck.slice(count), ...ordered] : deck);
    expect(q.zone("graveyard")).toEqual(enemy);
    expect(haunt()).toBe(count);
    expect(currentDecision(game)).toBeUndefined();
  });
