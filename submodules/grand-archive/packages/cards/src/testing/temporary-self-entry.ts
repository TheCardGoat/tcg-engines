import { expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { createClassBonusTestChampion } from "./class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "./decisions.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { steelSlug } from "../cards/MRC/items/steel-slug.ts";

export function proveTemporarySelfEntry(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  abilityId: string,
  gun: boolean,
) {
  for (const actor of ["p1", "p2"])
    for (const matching of [false, true])
      for (const expired of gun ? [false, true] : [false])
        it(`${actor}: class=${matching}, temporary entry effect, attack after expiry=${expired}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const champion = createClassBonusTestChampion(card, matching, "activation-discount");
          let game = GrandArchiveTestEngine.startFixture({
            phase: gun ? "materialize" : "main",
            playerOne: {
              id: actor,
              champion,
              zones: {
                field: [card, ...(gun ? [steelSlug] : [])],
                hand: gun ? [] : [card, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
                "material-deck": gun ? [card] : [],
                "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
              },
            },
            playerTwo: {
              id: other,
              champion,
              zones: {
                field: [card],
                "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
              },
            },
          });
          const p = game.player(actor),
            q = game.player(other);
          const source = p.card(card, { zone: gun ? "material-deck" : "hand" }).objectId;
          const untouched = p.card(card, { zone: "field" }).objectId;
          const opposing = q.card(card, { zone: "field" }).objectId;
          const power = (id: typeof source) =>
            deriveGrandArchiveNumericProperty(game.state.objects[id]!, "power", {
              program: game.program,
              state: game.state,
              controllerId: game.state.objects[id]!.controllerId,
              bindings: {},
            });
          const abilities = (id: typeof source) =>
            grandArchiveObjectActiveKeywords(game.program, game.state, game.state.objects[id]!);
          if (gun) p.materialize(card);
          else
            p.activate(card, {
              reservePayment: p
                .cards(woodlandSquirrels, { zone: "hand" })
                .map((c) => ({ kind: "card", cardId: c.objectId })),
            });
          p.pass();
          q.pass();
          expect(game.state.objects[source]!.zone).toBe("field");
          expect(
            game.state.stack.filter(
              (item) => item.kind === "triggered-ability" && item.ability.id === abilityId,
            ),
          ).toHaveLength(matching ? 1 : 0);
          expect(power(source)).toBe(gun ? 1 : 3);
          const original = abilities(source);
          expect(original).toHaveLength(1);
          passEffectsStack(game);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          expect(power(source)).toBe(gun ? (matching ? 2 : 1) : 3);
          if (!gun) expect(abilities(source)).toEqual(matching ? [] : original);
          expect(power(untouched)).toBe(gun ? 1 : 3);
          expect(power(opposing)).toBe(gun ? 1 : 3);
          if (!gun) {
            expect(abilities(untouched)).toEqual(original);
            expect(abilities(opposing)).toEqual(original);
          }
          advanceToMain(game, actor);
          if (!gun && matching) {
            const fresh = game.player(actor),
              target = game.player(other).card(champion);
            fresh.declareAttack(
              fresh.cards(card, { zone: "field" }).find((c) => c.objectId === source)!,
              target,
            );
            game.resolveCombatWithoutRetaliation();
            expect(game.state.objects[target.objectId]!.damage).toBe(3);
          }
          if (gun) {
            if (expired) advanceToMain(game, actor, game.state.turn.number);
            const fresh = game.player(actor),
              foe = game.player(other).card(champion);
            fresh.activateAbility(steelSlug, "ao8bki6fxx-a2", {
              targets: { "target-weapon": [source] },
            });
            passEffectsStack(game);
            fresh.declareAttack(fresh.card(champion), foe, { weaponIds: [source] });
            game.resolveCombatWithoutRetaliation();
            expect(game.state.objects[foe.objectId]!.damage).toBe(
              4 + (matching && !expired ? 1 : 0),
            );
          }
          advanceToMain(game, actor, game.state.turn.number);
          expect(power(source)).toBe(gun ? 1 : 3);
          expect(abilities(source)).toEqual(original);
          if (!gun) {
            const fresh = game.player(actor),
              before = game.state;
            expect(() =>
              fresh.declareAttack(
                fresh.cards(card, { zone: "field" }).find((c) => c.objectId === source)!,
                game.player(other).card(champion),
              ),
            ).toThrow(/disobedient|cannot declare an attack/i);
            expect(game.state).toEqual(before);
          }
        });
}
