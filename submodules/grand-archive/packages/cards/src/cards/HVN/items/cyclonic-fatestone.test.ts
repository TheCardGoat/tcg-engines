import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cyclonicFatestone } from "./cyclonic-fatestone.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { advanceToMain, passEffectsStack, advanceToPhase } from "../../../testing/decisions.ts";
import { proveRestFatestoneTransform } from "../../../testing/rest-fatestone-transform.ts";

/** @covers us6ou7utnx-a1 */
describe("Windstalker Wolf Pride", () => {
  for (const level of [4, 5])
    it(`transforms through Guo Jia's ability and obeys only at level five, level=${level}`, () => {
      const champion = lineageTestChampion("Guo Jia", 0),
        foe = lineageTestChampion("Opponent", 0);
      const game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          lineage: Array.from({ length: level }, (_, index) =>
            lineageTestChampion("Guo Jia", index + 1),
          ),
          zones: {
            field: [cyclonicFatestone],
            hand: [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
            "main-deck": [woodlandSquirrels, woodlandSquirrels],
          },
        },
        playerTwo: {
          champion: foe,
          zones: { "main-deck": [woodlandSquirrels, woodlandSquirrels] },
        },
      });
      const p = game.player("player-one"),
        q = game.player("player-two"),
        source = p.card(cyclonicFatestone),
        target = q.card(foe);
      p.activateAbility(source, "l6410a85dn-a3", {
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((ref) => ({ kind: "card", cardId: ref.objectId })),
      });
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]!.face).toBe("transformed");
      advanceToMain(game, p.id, game.state.turn.number);
      if (level < 5) {
        const before = game.state;
        expect(() => p.declareAttack(source, target)).toThrow(
          /disobedient|cannot declare an attack/i,
        );
        expect(game.state).toEqual(before);
      } else {
        p.declareAttack(source, target);
        game.resolveCombatWithoutRetaliation();
        expect(game.state.objects[target.objectId]!.damage).toBe(5);
      }
    });
});

/** @covers l6410a85dn-a3 */
describe("Cyclonic Fatestone transform cost", () =>
  proveRestFatestoneTransform(cyclonicFatestone, "l6410a85dn-a3", 3));

/** @covers l6410a85dn-a2 */
it("suppresses only the opposing attacking ally and returns it at the next end phase", () => {
  const { p, q, game, object, pay } = cardScenario(cyclonicFatestone, {
    firstPlayer: "playerTwo",
    reserve: 3,
    zones: { field: [giantTortoise], hand: [cyclonicFatestone], "main-deck": copies(5) },
    opponent: { field: [blitzMage, giantTortoise], "main-deck": copies(5) },
  });
  const hero = p.zone("field")[0]!,
    attacker = q.card(blitzMage),
    incarnation = object(attacker).incarnation;
  q.declareAttack(attacker, hero);
  q.pass();
  p.activate(cyclonicFatestone, { reservePayment: pay(3) });
  passEffectsStack(game);
  announceTrigger(game, [attacker], [[q.card(giantTortoise)], [p.card(giantTortoise)], [hero]]);
  passEffectsStack(game);
  expect(object(attacker).zone).toBe("banishment");
  game.resolveCombatWithoutRetaliation();
  expect(object(hero).damage).toBe(0);
  advanceToPhase(game, q.id, "end");
  passEffectsStack(game);
  expect(object(attacker)).toMatchObject({ zone: "field", controllerId: q.id });
  expect(object(attacker).incarnation).toBeGreaterThan(incarnation);
});
