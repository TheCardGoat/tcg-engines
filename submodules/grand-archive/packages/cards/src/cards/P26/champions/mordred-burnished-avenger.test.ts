import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import {
  answerDecision,
  advanceToMain,
  passEffectsStack,
  declareResolvedAttack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { recklessSlash } from "../../DEMO22/attacks/reckless-slash.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { describe, expect, it } from "vitest";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { mordredBurnishedAvenger } from "./mordred-burnished-avenger.ts";

/** @covers OWCdWq3mXY-a1 */
describe("Mordred, Burnished Avenger — Flawless Spirit Lineage restriction", () => {
  it("levels up only from a Flawless Spirit of Mordred champion", () => {
    const starter = lineageTestChampion("Flawless Spirit of Mordred", 0);
    const game = GrandArchiveTestEngine.startFixture({
      phase: "materialize",
      playerOne: {
        champion: starter,
        zones: {
          "material-deck": [mordredBurnishedAvenger],
          memory: [woodlandSquirrels],
        },
      },
      playerTwo: { champion: lineageTestChampion("Opponent", 0) },
    });
    const player = game.player("player-one");
    const champion = game.player("player-one").card(starter, { zone: "field" });
    player.materialize(mordredBurnishedAvenger);
    player.pass();
    game.player("player-two").pass();
    expect(game.state.objects[champion.objectId]?.activeDefinitionId).toBe(
      mordredBurnishedAvenger.canonicalId,
    );
  });

  it("rejects a plain Mordred champion despite the shared lineage name", () => {
    const game = GrandArchiveTestEngine.startFixture({
      phase: "materialize",
      playerOne: {
        champion: lineageTestChampion("Mordred", 0),
        zones: {
          "material-deck": [mordredBurnishedAvenger],
          memory: [woodlandSquirrels],
        },
      },
      playerTwo: { champion: lineageTestChampion("Opponent", 0) },
    });
    const before = game.state;
    expect(() => game.player("player-one").materialize(mordredBurnishedAvenger)).toThrow(
      "Lineage restriction",
    );
    expect(game.state).toEqual(before);
  });
});

/** @covers OWCdWq3mXY-a2 */
/** @covers OWCdWq3mXY-a3 */
for (const branch of ["non-attack", "decline", "use", "expire"] as const)
  it(`levels up, handles the seen card and discounts only the first attack this turn, ${branch}`, () => {
    const wake = entryConditionResponse("mordred-awaken", {
      kind: "wake",
      subject: { kind: "champion", player: "controller" },
    });
    const { game, p, q, object, activateFor } = cardScenario(mordredBurnishedAvenger, {
      phase: "materialize",
      champion: lineageTestChampion("Flawless Spirit of Mordred", 0),
      reserve: 5,
      zones: {
        "material-deck": [mordredBurnishedAvenger],
        memory: copies(1),
        hand: [recklessSlash, recklessSlash, wake],
        banishment: [recklessSlash],
        "main-deck": [branch === "non-attack" ? woodlandSquirrels : recklessSlash, ...copies(5)],
      },
      opponent: { "main-deck": copies(3) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      top = p.zone("main-deck")[0]!,
      old = p.card(recklessSlash, { zone: "banishment" });
    p.materialize(mordredBurnishedAvenger);
    passEffectsStack(game);
    if (branch !== "non-attack") {
      answerDecision(game, "resolve-optional-effect", branch !== "decline");
      passEffectsStack(game);
    }
    const removed = branch === "use" || branch === "expire";
    expect(object(top).zone).toBe(removed ? "banishment" : "main-deck");
    advanceToMain(game, p.id);
    if (branch === "expire") advanceToMain(game, p.id, game.state.turn.number);
    const attack = (source: typeof top, cost: number) => {
      activateFor(source, cost, { attackAttackerId: hero.objectId });
      passEffectsStack(game);
      declareResolvedAttack(game, hero.objectId, foe.objectId, "resolve Reckless Slash");
      game.resolveCombatWithoutRetaliation();
    };
    const options = { attackAttackerId: hero.objectId };
    expect(() => p.activate(old, options)).toThrow();
    if (branch === "expire") {
      expect(() =>
        p.activate(top, {
          ...options,
          reservePayment: p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 2)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        }),
      ).toThrow();
    }
    attack(
      branch === "use" ? top : p.cards(recklessSlash, { zone: "hand" })[0]!,
      branch === "expire" ? 2 : 0,
    );
    p.activate(wake);
    passEffectsStack(game);
    attack(p.cards(recklessSlash, { zone: "hand" })[0]!, 2);
    expect(object(foe).damage).toBe(6);
  });
