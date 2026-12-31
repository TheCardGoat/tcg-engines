import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveCharacteristics } from "@tcg/grand-archive-engine/runtime";
import { expect, it } from "vitest";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { powercell } from "../cards/MRC/tokens/powercell.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { enragedBoars } from "../cards/DOA/allies/enraged-boars.ts";
import { dredgingStreams } from "../cards/SP4/actions/dredging-streams.ts";
import { reclaim } from "../cards/DOA/actions/reclaim.ts";
import { umbilicalRitual } from "../cards/PRD/actions/umbilical-ritual.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "./class-bonus-test-champion.ts";
import { advanceCombatToTrigger, passEffectsStack } from "./decisions.ts";
type Card = GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;
export function proveDeathPowercell(
  card: Card,
  abilityId: string,
  { classBonus = false, rested = false }: { classBonus?: boolean; rested?: boolean } = {},
) {
  for (const actor of ["p1", "p2"])
    for (const matching of [false, true])
      for (const mode of ["combat", "exile", "sacrifice", "bounce"] as const)
        it(`${actor}: summons exactly one owned Powercell only after death: class=${matching}, mode=${mode}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const enabled = !classBonus || matching;
          const champion = grantTestChampionLevel(
            enableAllTestElements(
              createClassBonusTestChampion(card, matching, "activation-discount"),
            ),
            5,
          );
          const combat = mode === "combat" || mode === "exile";
          let game = GrandArchiveTestEngine.startFixture({
            definitions: [powercell],
            firstPlayer: combat ? "playerTwo" : "playerOne",
            playerOne: {
              id: actor,
              champion,
              zones: {
                field: [card],
                hand: combat
                  ? []
                  : [reclaim, umbilicalRitual, woodlandSquirrels, woodlandSquirrels],
              },
            },
            playerTwo: {
              id: other,
              champion,
              zones: {
                field: [enragedBoars, powercell],
                hand:
                  mode === "exile" ? [dredgingStreams, woodlandSquirrels, woodlandSquirrels] : [],
              },
            },
          });
          const p = game.player(actor),
            q = game.player(other),
            source = p.card(card),
            opposing = q.card(powercell);
          const cells = () => game.player(actor).cards(powercell, { zone: "field" });
          expect(cells()).toHaveLength(0);
          if (combat) {
            q.declareAttack(enragedBoars, source);
            expect(cells()).toHaveLength(0);
            advanceCombatToTrigger(game, abilityId);
            expect(p.card(card, { zone: "graveyard" })).toEqual(source);
            expect(cells()).toHaveLength(0);
            expect(
              game.state.stack.some(
                (item) => item.kind === "triggered-ability" && item.ability.id === abilityId,
              ),
            ).toBe(enabled);
            if (mode === "exile")
              q.activate(dredgingStreams, {
                reservePayment: q
                  .cards(woodlandSquirrels, { zone: "hand" })
                  .map((ref) => ({ kind: "card", cardId: ref.objectId })),
                targets: { "target-card": [source.objectId] },
              });
          } else if (mode === "sacrifice") {
            p.activate(umbilicalRitual, { costSelections: [[source.objectId]] });
            expect(p.card(card, { zone: "graveyard" })).toEqual(source);
            expect(cells()).toHaveLength(0);
          } else
            p.activate(reclaim, {
              reservePayment: p
                .cards(woodlandSquirrels, { zone: "hand" })
                .map((ref) => ({ kind: "card", cardId: ref.objectId })),
              targets: { "target-1": [source.objectId] },
            });
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          passEffectsStack(game);
          expect(cells()).toHaveLength(mode === "bounce" || !enabled ? 0 : 1);
          expect(
            game.player(actor).card(card, {
              zone: mode === "bounce" ? "hand" : mode === "exile" ? "banishment" : "graveyard",
            }),
          ).toEqual(source);
          if (mode !== "bounce" && enabled) {
            const token = game.state.objects[cells()[0]!.objectId]!;
            expect(token).toMatchObject({ ownerId: p.id, controllerId: p.id, isToken: true });
            expect(token.states.has("rested")).toBe(rested);
            const traits = deriveGrandArchiveCharacteristics(token, {
              program: game.program,
              state: game.state,
              controllerId: p.id,
              bindings: {},
            });
            expect(traits.types).toEqual(["ITEM"]);
            expect(traits.subtypes).toContain("POWERCELL");
          }
          expect(q.cards(powercell, { zone: "field" })).toEqual([opposing]);
        });
}
