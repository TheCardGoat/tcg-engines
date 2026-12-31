import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { expect, it } from "vitest";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  grantTestChampionLevel,
  grandArchiveTestFace,
} from "./class-bonus-test-champion.ts";
import { restoreImbuedEntry } from "./imbued-entry.ts";
import { passEffectsStack } from "./decisions.ts";
import { cramSession } from "../cards/DOA/actions/cram-session.ts";

type Card = GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;

export function proveOtherSubtypePower(
  source: Card,
  recipient: Card,
  requiresClassAndLevel: boolean,
) {
  const basePower = grandArchiveTestFace(source).stats.power;
  const printed = grandArchiveTestFace(recipient).stats.power;
  if (typeof printed !== "number") throw new Error("Expected fixed power");
  if (typeof basePower !== "number") throw new Error("Expected fixed power");
  for (const matching of [true, false])
    for (const copies of [1, 2]) {
      it(`${copies} sources boost each other and the right subtype only (class=${matching})`, () => {
        const champion = grantTestChampionLevel(
          createClassBonusTestChampion(source, matching, "activation-discount"),
          1,
        );
        let game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            champion,
            zones: {
              field: [
                ...Array.from({ length: copies }, () => source),
                recipient,
                woodlandSquirrels,
              ],
              hand: [cramSession, woodlandSquirrels],
            },
          },
          playerTwo: { champion, zones: { field: [recipient] } },
        });
        let p = game.player("player-one");
        const q = game.player("player-two");
        const ally = p.card(recipient),
          sources = p.cards(source),
          control = p.card(woodlandSquirrels, { zone: "field" });
        const check = (active: boolean) => {
          const power = (ref: typeof ally) =>
            deriveGrandArchiveNumericProperty(game.state.objects[ref.objectId]!, "power", {
              state: game.state,
              program: game.program,
              controllerId: p.id,
              bindings: {},
            });
          for (const src of sources) expect(power(src)).toBe(basePower + (active ? copies - 1 : 0));
          expect(power(ally)).toBe(printed + (active ? copies : 0));
          expect(power(control)).toBe(1);
          expect(power(q.card(recipient))).toBe(printed);
        };
        check(!requiresClassAndLevel);
        p.activate(cramSession, {
          reservePayment: [
            { kind: "card", cardId: p.card(woodlandSquirrels, { zone: "hand" }).objectId },
          ],
        });
        game = restoreImbuedEntry(game);
        p = game.player("player-one");
        check(!requiresClassAndLevel);
        passEffectsStack(game);
        const active = !requiresClassAndLevel || matching;
        check(active);
        p.declareAttack(ally, q.card(champion));
        game.resolveCombatWithoutRetaliation();
        expect(game.markedDamage(q.card(champion).objectId)).toBe(printed + (active ? copies : 0));
      });
    }
}
