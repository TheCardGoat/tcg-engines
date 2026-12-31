import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "./class-bonus-test-champion.ts";
import { advanceCombatToTrigger, answerDecision, passEffectsStack } from "./decisions.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { fireball } from "../cards/DOA/actions/fireball.ts";
import { waterBarrier } from "../cards/DOA/actions/water-barrier.ts";
export function proveAttackTargetPlayerMill(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  abilityId: string,
  attackCard: boolean,
) {
  for (const actor of ["p1", "p2"])
    for (const matching of [false, true])
      for (const own of [false, true])
        for (const size of [0, 1, 3])
          for (const useSource of [false, true])
            it(`${actor}: class=${matching}, mill own=${own}, deck=${size}, attacks with source=${useSource}`, () => {
              const other = actor === "p1" ? "p2" : "p1";
              const champion = enableAllTestElements(
                createClassBonusTestChampion(card, matching, "activation-discount"),
              );
              const deck = [waterBarrier, fireball, woodlandSquirrels].slice(0, size);
              let game = GrandArchiveTestEngine.startFixture({
                playerOne: {
                  id: actor,
                  champion,
                  preserveMainDeckOrder: true,
                  zones: {
                    field: [woodlandSquirrels, ...(attackCard ? [] : [card])],
                    hand: attackCard ? [card, woodlandSquirrels, woodlandSquirrels] : [],
                    "main-deck": deck,
                  },
                },
                playerTwo: {
                  id: other,
                  champion,
                  preserveMainDeckOrder: true,
                  zones: { "main-deck": deck },
                },
              });
              const p = game.player(actor),
                q = game.player(other);
              const selected = own ? actor : other,
                unselected = own ? other : actor;
              const beforeDeck = game.player(selected).zone("main-deck"),
                otherDeck = game.player(unselected).zone("main-deck");
              if (useSource && attackCard) {
                p.activate(card, {
                  attackAttackerId: p.card(champion).objectId,
                  reservePayment: p
                    .cards(woodlandSquirrels, { zone: "hand" })
                    .map((c) => ({ kind: "card", cardId: c.objectId })),
                });
                passEffectsStack(game);
                expect(game.state.decision?.kind).toBe("declare-resolved-attack");
                expect(game.player(selected).zone("main-deck")).toEqual(beforeDeck);
                answerDecision(game, "declare-resolved-attack", {
                  attackerId: p.card(champion).objectId,
                  targetIds: [q.card(champion).objectId],
                  weaponIds: [],
                });
              } else
                p.declareAttack(
                  p.card(useSource ? card : woodlandSquirrels, { zone: "field" }),
                  q.card(champion),
                );
              advanceCombatToTrigger(game, abilityId);
              expect(game.player(selected).zone("main-deck")).toEqual(beforeDeck);
              if (matching && useSource) {
                expect(game.state.decision?.kind).toBe("announce-triggered-ability");
                const before = game.state;
                for (const invalid of [
                  [],
                  ["unknown-player"],
                  [actor, other],
                  [p.card(champion).objectId],
                ]) {
                  expect(() =>
                    answerDecision(game, "announce-triggered-ability", {
                      targets: { "target-player": invalid },
                    }),
                  ).toThrow();
                  expect(game.state).toEqual(before);
                }
                game = GrandArchiveTestEngine.fromState(
                  game.program,
                  restoreGrandArchiveMatchSnapshot(
                    game.program,
                    JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                  ),
                );
                answerDecision(game, "announce-triggered-ability", {
                  targets: { "target-player": [selected] },
                });
                passEffectsStack(game);
              }
              const amount = matching && useSource ? Math.min(2, size) : 0;
              expect(game.player(selected).zone("main-deck")).toEqual(beforeDeck.slice(amount));
              expect(game.player(unselected).zone("main-deck")).toEqual(otherDeck);
              for (const ref of beforeDeck.slice(0, amount))
                expect(game.state.objects[ref.objectId]!.zone).toBe("graveyard");
              if (game.state.combat) game.resolveCombatWithoutRetaliation();
              expect(game.player(selected).zone("main-deck")).toEqual(beforeDeck.slice(amount));
            });
}
