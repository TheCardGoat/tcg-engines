import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { moonveilAndroid } from "./moonveil-android.ts";
import { grayLupindroid } from "../../PRD/allies/gray-lupindroid.ts";
import { mechanicalHare } from "./mechanical-hare.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { furnaceDrone } from "./furnace-drone.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { reclaim, woodlandSquirrels } from "../../../index.ts";

/** @covers cbNF64gCsS-a3 */
for (const actor of ["p1", "p2"])
  for (const matching of [false, true])
    for (const bounce of [false, true])
      for (const own of [false, true])
        it(`${actor}: death target own=${own}, class=${matching}, bounce=${bounce}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const champion = enableAllTestElements(
            createClassBonusTestChampion(furnaceDrone, matching, "activation-discount"),
          );
          const opponent = grantTestChampionLevel(
            enableAllTestElements(
              createClassBonusTestChampion(furnaceDrone, false, "activation-discount"),
            ),
            3,
          );
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: bounce ? "playerOne" : "playerTwo",
            playerOne: {
              id: actor,
              champion,
              zones: {
                field: [furnaceDrone],
                hand: [reclaim, woodlandSquirrels, woodlandSquirrels],
              },
            },
            playerTwo: {
              id: other,
              champion: opponent,
              zones: {
                field: [woodlandSquirrels],
                hand: [
                  fireball,
                  woodlandSquirrels,
                  woodlandSquirrels,
                  woodlandSquirrels,
                  woodlandSquirrels,
                ],
              },
            },
          });
          const p = game.player(actor),
            q = game.player(other);
          const source = p.card(furnaceDrone).objectId,
            hero = p.card(champion).objectId,
            foe = q.card(opponent).objectId;
          if (bounce)
            p.activate(reclaim, {
              targets: { "target-1": [source] },
              reservePayment: p
                .cards(woodlandSquirrels, { zone: "hand" })
                .map((c) => ({ kind: "card", cardId: c.objectId })),
            });
          else
            q.activate(fireball, {
              targets: { "target-1": [source] },
              reservePayment: q
                .cards(woodlandSquirrels, { zone: "hand" })
                .map((c) => ({ kind: "card", cardId: c.objectId })),
            });
          passEffectsStack(game);
          expect(game.state.objects[source]!.zone).toBe(bounce ? "hand" : "graveyard");
          for (const id of [hero, foe]) expect(game.state.objects[id]!.damage).toBe(0);
          if (matching && !bounce) {
            expect(game.state.decision?.kind).toBe("announce-triggered-ability");
            const before = game.state;
            expect(() =>
              answerDecision(game, "announce-triggered-ability", {
                targets: { "target-1": [q.card(woodlandSquirrels, { zone: "field" }).objectId] },
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            answerDecision(game, "announce-triggered-ability", {
              targets: { "target-1": [own ? hero : foe] },
            });
            passEffectsStack(game);
          }
          expect(game.state.decision).toBeNull();
          const amount = matching && !bounce ? 3 : 0;
          expect(game.state.objects[hero]!.damage).toBe(own ? amount : 0);
          expect(game.state.objects[foe]!.damage).toBe(own ? 0 : amount);
          expect(
            game.state.objects[q.card(woodlandSquirrels, { zone: "field" }).objectId]!.damage,
          ).toBe(0);
        });

/** @covers cbNF64gCsS-a1 */
for (const set of [
  [fireball, blitzMage, sparkAlight],
  [mechanicalHare, grayLupindroid, moonveilAndroid],
  [fireball, mechanicalHare, furnaceDrone],
])
  it(`pays three distinct Fire or Automaton cards from its owner's graveyard, set=${set.map((c) => c.slug)}`, () => {
    const { p, q, game, object, pay } = cardScenario(furnaceDrone, {
      reserve: 3,
      zones: { hand: [furnaceDrone], graveyard: [...set, giantTortoise] },
      opponent: { graveyard: [fireball] },
    });
    const source = p.card(furnaceDrone, { zone: "hand" }),
      selected = set.map((card) => p.card(card, { zone: "graveyard" }));
    const use = (cards: typeof selected) =>
      p.activate(source, {
        reservePayment: pay(3),
        costSelections: [cards.map((c) => c.objectId)],
      });
    const first = selected.slice(0, 2),
      before = game.state;
    for (const invalid of [
      first,
      [...first, selected[0]!],
      [...first, p.card(giantTortoise)],
      [...first, q.card(fireball)],
      [...first, source],
    ]) {
      expect(() => use(invalid)).toThrow();
      expect(game.state).toEqual(before);
    }
    use(selected);
    for (const ref of selected) expect(object(ref).zone).toBe("banishment");
    expect(object(source).zone).toBe("effects-stack");
    passEffectsStack(game);
    expect(object(source).zone).toBe("field");
  });
