import { currentsNegateTrigger } from "../../../testing/currents-card-fixture.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { aethercloakSentinel } from "../../DTR/allies/aethercloak-sentinel.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { incineratorFelindroid } from "./incinerator-felindroid.ts";
import { it, expect } from "vitest";

/** @covers Vl03t5rMSA-a1 */
for (const branch of ["accept", "friendly", "decline", "off-class", "short", "negate"])
  it(`announces the Spell target only after two Fire cards leave the graveyard, ${branch}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(incineratorFelindroid, {
      matching: branch !== "off-class",
      reserve: 4,
      zones: {
        hand: [incineratorFelindroid, fireball],
        graveyard: [giantTortoise, ...copies(branch === "short" ? 1 : 3, fireball)],
        field: [giantTortoise],
      },
      opponent: {
        hand: [currentsNegateTrigger],
        graveyard: [fireball],
        field: [giantTortoise, aethercloakSentinel],
      },
    });
    const fire = p.cards(fireball, { zone: "graveyard" }),
      enemy = q.card(giantTortoise),
      friend = p.card(giantTortoise, { zone: "field" }),
      target = branch === "friendly" ? friend : enemy;
    activateFor(incineratorFelindroid, 3);
    passEffectsStack(game);
    if (!["off-class", "short"].includes(branch))
      answerDecision(game, "resolve-optional-effect", branch !== "decline");
    if (["off-class", "short", "decline"].includes(branch)) {
      passEffectsStack(game);
      expect(currentDecision(game)).toBeFalsy();
      expect(p.zone("banishment")).toHaveLength(0);
      expect(game.markedDamage(target.objectId)).toBe(0);
      return;
    }
    const choose = (ids: typeof fire) =>
      answerDecision(
        game,
        "resolve-effect-choice",
        ids.map((c) => c.objectId),
      );
    for (const bad of [
      [],
      [fire[0]!],
      [fire[0]!, fire[0]!],
      fire,
      [fire[0]!, q.card(fireball)],
      [fire[0]!, p.card(fireball, { zone: "hand" })],
      [fire[0]!, p.card(giantTortoise, { zone: "graveyard" })],
    ])
      expect(() => choose(bad)).toThrow();
    choose([fire[0]!, fire[2]!]);
    expect(p.zone("banishment")).toHaveLength(2);
    expect(object(fire[1]!).zone).toBe("graveyard");
    announceTrigger(
      game,
      [target],
      [[], [q.zone("field")[0]!], [q.card(aethercloakSentinel)], [friend, enemy]],
    );
    expect(game.markedDamage(target.objectId)).toBe(0);
    if (branch === "negate") {
      const trigger = game.state.stack.at(-1)!;
      p.pass();
      q.activate(currentsNegateTrigger, { targets: { trigger: [trigger.id] } });
    }
    passEffectsStack(game);
    expect(game.markedDamage(target.objectId)).toBe(branch === "negate" ? 0 : 3);
    expect(game.markedDamage((target === friend ? enemy : friend).objectId)).toBe(0);
  });
