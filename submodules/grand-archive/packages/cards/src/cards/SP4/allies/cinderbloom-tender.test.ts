import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { cinderbloomTender } from "./cinderbloom-tender.ts";
import {
  harvestHerbs,
  woodlandSquirrels,
  blightroot,
  fraysia,
  manaroot,
  razorvine,
  silvershine,
  springleaf,
} from "../../../index.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
/** @covers lgdlx7mdk0-a1 */
for (const actor of ["p1", "p2"])
  for (const matching of [false, true])
    for (const onField of [false, true])
      it(`${actor}: Gather damage, class=${matching}, field=${onField}`, () => {
        const other = actor === "p1" ? "p2" : "p1";
        const champion = createClassBonusTestChampion(
          cinderbloomTender,
          matching,
          "activation-discount",
        );
        const opponent = createClassBonusTestChampion(
          cinderbloomTender,
          true,
          "activation-discount",
        );
        const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
        let game = GrandArchiveTestEngine.startFixture({
          definitions: [blightroot, fraysia, manaroot, razorvine, silvershine, springleaf],
          playerOne: {
            id: actor,
            champion,
            zones: {
              field: onField ? [cinderbloomTender] : [],
              graveyard: onField ? [] : [cinderbloomTender],
              hand: [
                harvestHerbs,
                harvestHerbs,
                woodlandSquirrels,
                woodlandSquirrels,
                woodlandSquirrels,
              ],
              "main-deck": deck,
            },
          },
          playerTwo: {
            id: other,
            champion: opponent,
            zones: {
              field: [cinderbloomTender],
              hand: [harvestHerbs, woodlandSquirrels],
              "main-deck": deck,
            },
          },
        });
        const hero = game.player(actor).card(champion).objectId,
          foe = game.player(other).card(opponent).objectId;
        const ownSource = game.player(actor).card(cinderbloomTender).objectId;
        const opposingSource = game.player(other).card(cinderbloomTender).objectId;
        game
          .player(actor)
          .activate(game.player(actor).cards(woodlandSquirrels, { zone: "hand" })[0]!);
        passEffectsStack(game);
        expect(game.state.objects[hero]!.damage).toBe(0);
        expect(game.state.objects[foe]!.damage).toBe(0);
        for (let count = 0; count < 2; count++) {
          const p = game.player(actor),
            q = game.player(other);
          p.activate(p.cards(harvestHerbs, { zone: "hand" })[0]!, {
            reservePayment: [
              { kind: "card", cardId: p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId },
            ],
          });
          p.pass();
          q.pass();
          expect(
            p.zone("field").filter((c) => game.state.objects[c.objectId]!.isToken),
          ).toHaveLength(count + 1);
          expect(
            game.state.stack.filter(
              (item) => item.kind === "triggered-ability" && item.ability.id === "lgdlx7mdk0-a1",
            ),
          ).toHaveLength(matching && onField ? 1 : 0);
          expect(game.state.objects[hero]!.damage).toBe(matching && onField ? count : 0);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          passEffectsStack(game);
          for (const id of [hero, foe])
            expect(game.state.objects[id]!.damage).toBe(matching && onField ? count + 1 : 0);
          for (const id of [ownSource, opposingSource])
            expect(game.state.objects[id]!.damage).toBe(0);
        }
        advanceToMain(game, other);
        const q = game.player(other);
        q.activate(harvestHerbs, {
          reservePayment: [
            { kind: "card", cardId: q.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId },
          ],
        });
        passEffectsStack(game);
        for (const id of [hero, foe])
          expect(game.state.objects[id]!.damage).toBe((matching && onField ? 2 : 0) + 1);
      });
