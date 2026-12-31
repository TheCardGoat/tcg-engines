import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { removeAllies } from "../../../testing/entry-condition-response.ts";
import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { recklessConversion } from "../../DOA/actions/reckless-conversion.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { umbraSight } from "../../ALC/actions/umbra-sight.ts";
import { teraSight } from "../../DOA/actions/tera-sight.ts";
import { neosSight } from "../../ALC/actions/neos-sight.ts";
import { luxemSight } from "../../DOA/actions/luxem-sight.ts";
import { exiaSight } from "../../AMB/actions/exia-sight.ts";
import { cruxSight } from "../../DOA/actions/crux-sight.ts";
import { astraSight } from "../../ALC/actions/astra-sight.ts";
import { arcaneSight } from "../../DOA/actions/arcane-sight.ts";
import { solomonMasterOfElements } from "./solomon-master-of-elements.ts";
import { it, expect } from "vitest";

/** @covers q0P2TmYGXs-a1 */
for (const branch of ["discard", "decline", "no hand", "later", "leave"])
  it(`generates eight named Sight cards and permits only those names for the rest of the game, ${branch}`, () => {
    const sights = [
      arcaneSight,
      astraSight,
      cruxSight,
      exiaSight,
      luxemSight,
      neosSight,
      teraSight,
      umbraSight,
    ];
    const champion = createClassBonusTestChampion(
      solomonMasterOfElements,
      true,
      "activation-discount",
    );
    const leave = removeAllies();
    const { game, p, q, object, stat, pay } = cardScenario(solomonMasterOfElements, {
      champion,
      reserve: 7,
      definitions: sights,
      zones: {
        hand: [
          solomonMasterOfElements,
          ...(branch === "no hand" ? [] : [giantTortoise, arcaneSight]),
        ],
        memory: [blitzMage],
        "main-deck": [arcaneSight, recklessConversion, leave, ...copies(10)],
      },
      opponent: { hand: [arcaneSight], "main-deck": copies(6) },
    });
    const solomon = p.card(solomonMasterOfElements),
      hero = p.zone("field")[0]!,
      original = [...p.zone("hand"), ...p.zone("memory")].filter(
        (ref) => ref.objectId !== solomon.objectId,
      );
    const [drawn, excluded] = p.zone("main-deck");
    if (!drawn || !excluded) throw new Error("Missing test deck");
    if (branch !== "no hand") expect(() => p.activate(arcaneSight)).toThrow();
    p.activate(solomon, { reservePayment: pay(7) });
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", branch !== "decline");
    passEffectsStack(game);
    if (branch === "decline") {
      expect(p.zone("memory")).toHaveLength(8);
      expect(p.zone("hand")).toHaveLength(2);
      expect(p.zone("graveyard")).toHaveLength(0);
      expect(() => p.activate(arcaneSight)).toThrow();
      return;
    }
    expect(currentDecision(game)).toBeFalsy();
    for (const card of original) expect(object(card).zone).toBe("graveyard");
    expect(p.zone("hand")).toHaveLength(0);
    expect(
      p
        .zone("memory")
        .map((ref) => ref.definitionId)
        .sort(),
    ).toEqual(sights.map((card) => card.canonicalId).sort());
    expect(p.zone("memory").every((ref) => !object(ref).isToken)).toBe(true);
    const generated = p.card(arcaneSight, { zone: "memory" });
    expect(() => p.activate(generated)).toThrow();
    advanceToMain(game, q.id);
    expect(() => q.activate(arcaneSight)).toThrow();
    advanceToMain(game, p.id);
    if (branch === "later") advanceToMain(game, p.id, game.state.turn.number);
    if (branch === "leave") {
      advanceToMain(game, p.id, game.state.turn.number);
      advanceToMain(game, p.id, game.state.turn.number);
      p.activate(leave);
      passEffectsStack(game);
      expect(object(solomon).zone).toBe("graveyard");
    }
    expect(object(drawn).zone).toBe("hand");
    expect(object(generated).zone).toBe("hand");
    p.activate(generated);
    passEffectsStack(game);
    expect(stat(hero, "level")).toBe(1);
    expect(object(excluded).zone).toBe("hand");
    expect(() => p.activate(excluded)).toThrow();
    p.activate(drawn);
    passEffectsStack(game);
    expect(stat(hero, "level")).toBe(2);
    expect(object(drawn).zone).toBe("graveyard");
  });
