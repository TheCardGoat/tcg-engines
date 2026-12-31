import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { expect, it } from "vitest";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { createClassBonusTestChampion } from "./class-bonus-test-champion.ts";
import { restoreImbuedEntry } from "./imbued-entry.ts";
import { mercurialHeart } from "../cards/MRC/items/mercurial-heart.ts";
import { powercell } from "../cards/MRC/tokens/powercell.ts";
import { passEffectsStack } from "./decisions.ts";

type Card = GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;

export function provePowercellBonus(card: Card, base: number, levelBonus: boolean) {
  for (const matching of [true, false])
    for (const count of [0, 1, 2]) {
      it(`counts controlled Powercells and recalculates before the sacrifice resolves (class=${matching}, count=${count})`, () => {
        const champion = createClassBonusTestChampion(card, matching, "activation-discount");
        let game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            champion,
            zones: {
              field: [card, ...[powercell, mercurialHeart].slice(0, count)],
              hand: [woodlandSquirrels],
            },
          },
          playerTwo: { champion, zones: { field: [powercell, card] } },
        });
        let p = game.player("player-one");
        const q = game.player("player-two"),
          ally = p.card(card),
          hero = p.card(champion);
        const check = (remaining: number, extra = 0) => {
          const active = remaining > 0 && (!levelBonus || matching);
          const evaluation = {
            state: game.state,
            program: game.program,
            controllerId: p.id,
            bindings: {},
          };
          expect(
            deriveGrandArchiveNumericProperty(
              game.state.objects[ally.objectId]!,
              "power",
              evaluation,
            ),
          ).toBe(base + Number(active) + extra);
          expect(
            deriveGrandArchiveNumericProperty(
              game.state.objects[hero.objectId]!,
              "level",
              evaluation,
            ),
          ).toBe(Number(levelBonus && active));
        };
        check(count);
        if (count) {
          p.activateAbility(p.cards(powercell)[0]!, "qzzadf9q1v-a1", {
            reservePayment: [{ kind: "card", cardId: p.card(woodlandSquirrels).objectId }],
            targets: { "target-1": [ally.objectId] },
          });
          check(count - 1);
          game = restoreImbuedEntry(game);
          p = game.player("player-one");
          passEffectsStack(game);
          check(count - 1, 2);
        }
        p.declareAttack(ally, q.card(champion));
        game.resolveCombatWithoutRetaliation();
        expect(game.markedDamage(q.card(champion).objectId)).toBe(
          base + Number(count > 1 && (!levelBonus || matching)) + (count ? 2 : 0),
        );
      });
    }
}
