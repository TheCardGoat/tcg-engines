import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { expect, it } from "vitest";
import { woodlandSquirrels, umbilicalRitual, fireball, reclaim, speedPotion } from "../index.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "./class-bonus-test-champion.ts";
import { passEffectsStack } from "./decisions.ts";

export function proveAllySacrificeCounter(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  abilityId: string,
  counter: "buff" | "named:blood",
) {
  for (const actor of ["p1", "p2"])
    for (const opposing of [false, true])
      for (const onField of [false, true])
        for (const mode of ["sacrifice", "damage", "bounce", "item-sacrifice"])
          it(`${actor}: opposing=${opposing}, source present=${onField}, ${mode}`, () => {
            const other = actor === "p1" ? "p2" : "p1";
            const champion = enableAllTestElements(
              createClassBonusTestChampion(card, false, "activation-discount"),
            );
            const zones = () => ({
              field: [woodlandSquirrels, woodlandSquirrels, speedPotion],
              hand: [
                umbilicalRitual,
                umbilicalRitual,
                fireball,
                reclaim,
                ...Array.from({ length: 4 }, () => woodlandSquirrels),
              ],
            });
            let game = GrandArchiveTestEngine.startFixture({
              playerOne: {
                id: actor,
                champion,
                zones: {
                  ...zones(),
                  field: [...zones().field, ...(onField ? [card] : [])],
                  graveyard: onField ? [] : [card],
                },
              },
              playerTwo: {
                id: other,
                champion,
                zones: { ...zones(), field: [...zones().field, card] },
              },
            });
            const source = game.player(actor).card(card).objectId,
              control = game.player(other).card(card).objectId;
            let p = game.player(opposing ? other : actor);
            const victim = p.cards(woodlandSquirrels, { zone: "field" })[0]!;
            if (opposing) game.player(actor).pass();
            const payment = (n: number) =>
              p
                .cards(woodlandSquirrels, { zone: "hand" })
                .slice(0, n)
                .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
            if (mode === "item-sacrifice") p.activateAbility(speedPotion, "0Z1r8GC8a8-a3");
            else if (mode === "sacrifice")
              p.activate(p.cards(umbilicalRitual, { zone: "hand" })[0]!, {
                costSelections: [[victim.objectId]],
              });
            else if (mode === "damage")
              p.activate(fireball, {
                targets: { "target-1": [victim.objectId] },
                reservePayment: payment(4),
              });
            else
              p.activate(reclaim, {
                targets: { "target-1": [victim.objectId] },
                reservePayment: payment(2),
              });
            expect(game.state.objects[source]!.counters[counter] ?? 0).toBe(0);
            expect(game.state.objects[control]!.counters[counter] ?? 0).toBe(0);
            if (mode === "sacrifice") {
              expect(game.state.objects[victim.objectId]!.zone).toBe("graveyard");
              expect(
                game.state.stack.filter(
                  (item) => item.kind === "triggered-ability" && item.ability.id === abilityId,
                ),
              ).toHaveLength(onField ? 2 : 1);
            }
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            passEffectsStack(game);
            const amount = mode === "sacrifice" ? 1 : 0;
            expect(game.state.objects[source]!.counters[counter] ?? 0).toBe(onField ? amount : 0);
            expect(game.state.objects[control]!.counters[counter] ?? 0).toBe(amount);
            expect(game.state.objects[victim.objectId]!.zone).toBe(
              mode === "item-sacrifice" ? "field" : mode === "bounce" ? "hand" : "graveyard",
            );
            if (mode === "sacrifice") {
              p = game.player(opposing ? other : actor);
              const wait = game.waitState();
              if (wait.kind === "opportunity" && wait.playerId !== p.id)
                game.player(wait.playerId).pass();
              p.activate(p.card(umbilicalRitual, { zone: "hand" }), {
                costSelections: [[p.card(woodlandSquirrels, { zone: "field" }).objectId]],
              });
              passEffectsStack(game);
              expect(game.state.objects[source]!.counters[counter] ?? 0).toBe(onField ? 2 : 0);
              expect(game.state.objects[control]!.counters[counter] ?? 0).toBe(2);
            }
          });
}
