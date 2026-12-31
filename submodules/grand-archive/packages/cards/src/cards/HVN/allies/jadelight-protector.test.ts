import { advanceToMain as advanceWithMastery } from "../../../testing/shifting-currents.ts";
import { currentsCardFixture, chooseCurrents } from "../../../testing/currents-card-fixture.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { jadelightProtector } from "./jadelight-protector.ts";
import { it, expect } from "vitest";

/** @covers o18wr3f4ab-a1 */
for (const south of [true, false])
  it(`grants Steadfast and Retort 1 to rested allies facing South, South=${south}`, () => {
    const { p, q, game, object, champion } = currentsCardFixture("p1", {
      field: [jadelightProtector, giantTortoise],
    });
    if (south) {
      chooseCurrents(game, p.id, "south");
      passEffectsStack(game);
    }
    const ally = p.card(giantTortoise),
      other = q.card(giantTortoise);
    const grants = (r: typeof ally) =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(r)).filter(
        (k) => k.name === "steadfast" || k.name === "retort",
      );
    expect(grants(ally)).toHaveLength(south ? 2 : 0);
    expect(grants(p.card(jadelightProtector))).toHaveLength(south ? 2 : 0);
    expect(grants(other)).toHaveLength(0);
    p.declareAttack(ally, q.card(champion));
    game.resolveCombatWithoutRetaliation();
    advanceWithMastery(game, q.id);
    expect(object(ally).states.has("rested")).toBe(true);
    q.declareAttack(other, ally);
    let retaliated = false;
    for (let i = 0; game.state.combat && i < 64; i++) {
      const wait = game.waitState();
      if (currentDecision(game)?.kind === "choose-retaliators") {
        if (south) {
          answerDecision(game, "choose-retaliators", [ally.objectId]);
          retaliated = true;
        } else {
          expect(() => answerDecision(game, "choose-retaliators", [ally.objectId])).toThrow();
          answerDecision(game, "choose-retaliators", []);
        }
      } else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
      else throw new Error("Expected retaliation");
    }
    expect(game.state.combat).toBeNull();
    expect(retaliated).toBe(south);
    expect(game.markedDamage(other.objectId)).toBe(south ? 2 : 0);
    expect(game.markedDamage(ally.objectId)).toBe(1);
  });
