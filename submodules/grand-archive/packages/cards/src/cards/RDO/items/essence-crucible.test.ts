import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { essenceCrucible } from "./essence-crucible.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  spiritOfWind,
  arisannaHerbalistProdigy,
  silvieWildsWhisperer,
  potionOfHealing,
  fraysia,
  blightroot,
  idleThoughts,
} from "../../../index.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

/** @covers DF5Ffwv7DJ-a1 */
describe("Essence Crucible — entry draw", () => {
  proveOnEnterDraw({
    card: essenceCrucible,
    abilityId: "DF5Ffwv7DJ-a1",
    cost: { kind: "memory", amount: 1 },
  });
});

/** @covers DF5Ffwv7DJ-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const brew of [false, true])
      for (const onField of [false, true])
        it(`${actor}: refinement bonus=${bonus}, brew=${brew}, field=${onField}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const zones = {
            field: [
              fraysia,
              fraysia,
              blightroot,
              blightroot,
              ...(onField ? [essenceCrucible] : []),
            ],
            banishment: onField ? [] : [essenceCrucible],
            hand: [
              potionOfHealing,
              potionOfHealing,
              ...Array.from({ length: 6 }, () => idleThoughts),
            ],
          };
          let game = GrandArchiveTestEngine.startFixture({
            playerOne: {
              id: actor,
              champion: spiritOfWind,
              lineage: bonus ? [arisannaHerbalistProdigy] : [silvieWildsWhisperer],
              zones,
            },
            playerTwo: {
              id: other,
              champion: spiritOfWind,
              lineage: [arisannaHerbalistProdigy],
              zones,
            },
          });
          const source = game.player(actor).card(essenceCrucible).objectId;
          const opposingSource = game.player(other).card(essenceCrucible).objectId;
          const counters = () => game.state.objects[source]!.counters["named:refinement"] ?? 0;
          const triggers = bonus && brew && onField;
          for (let index = 0; index < 2; index++) {
            const wait = game.waitState();
            if (wait.kind === "opportunity" && wait.playerId !== actor)
              game.player(wait.playerId).pass();
            const p = game.player(actor);
            const potion = p.cards(potionOfHealing, { zone: "hand" })[0]!;
            if (brew) {
              const first = p.cards(fraysia, { zone: "field" })[0]!.objectId;
              const second = p.cards(blightroot, { zone: "field" })[0]!.objectId;
              const before = game.state;
              for (const bad of [
                [first, first],
                [first, game.player(other).cards(blightroot, { zone: "field" })[0]!.objectId],
              ]) {
                expect(() =>
                  p.activate(potion, { activationMethod: "brew", brewIngredientIds: bad }),
                ).toThrow();
                expect(game.state).toEqual(before);
              }
              p.activate(potion, { activationMethod: "brew", brewIngredientIds: [first, second] });
              expect(game.state.objects[first]?.zone).not.toBe("field");
              expect(game.state.objects[second]?.zone).not.toBe("field");
            } else
              p.activate(potion, {
                reservePayment: p
                  .cards(idleThoughts, { zone: "hand" })
                  .slice(0, 3)
                  .map((c) => ({ kind: "card", cardId: c.objectId })),
              });
            expect(counters()).toBe(triggers ? index : 0);
            expect(
              game.state.stack.filter(
                (item) => item.kind === "triggered-ability" && item.ability.id === "DF5Ffwv7DJ-a2",
              ),
            ).toHaveLength(triggers ? 1 : 0);
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            if (triggers) {
              game.player(actor).pass();
              game.player(other).pass();
              expect(counters()).toBe(index + 1);
              expect(game.player(actor).cards(potionOfHealing, { zone: "field" })).toHaveLength(
                index,
              );
            }
            passEffectsStack(game);
            expect(counters()).toBe(triggers ? index + 1 : 0);
            expect(game.player(actor).cards(potionOfHealing, { zone: "field" })).toHaveLength(
              index + 1,
            );
            expect(game.state.objects[opposingSource]!.counters["named:refinement"] ?? 0).toBe(0);
          }
        });

/** @covers DF5Ffwv7DJ-a3 */
for (const refinement of [0, 1, 2])
  it(`adds each earned refinement to friendly Spells alone, counters=${refinement}`, () => {
    const scene = cardScenario(essenceCrucible, {
      name: "Arisanna",
      reserve: 3,
      zones: {
        field: [
          essenceCrucible,
          trainingSword,
          ...copies(refinement, fraysia),
          ...copies(refinement, blightroot),
        ],
        hand: [...copies(refinement, potionOfHealing), ...damageSpells(1, 2)],
      },
      opponent: { field: [giantTortoise] },
    });
    const { game, p, q, object } = scene,
      enemy = q.zone("field")[0]!;
    for (let i = 0; i < refinement; i++) {
      p.activate(p.cards(potionOfHealing, { zone: "hand" })[0]!, {
        activationMethod: "brew",
        brewIngredientIds: [
          p.cards(fraysia, { zone: "field" })[0]!.objectId,
          p.cards(blightroot, { zone: "field" })[0]!.objectId,
        ],
      });
      passEffectsStack(game);
    }
    expect(object(p.card(essenceCrucible)).counters["named:refinement"] ?? 0).toBe(refinement);
    dealSpellDamage(scene, enemy, 1);
    expect(object(enemy).damage).toBe(1 + refinement);
    const ally = q.card(giantTortoise);
    dealSpellDamage(scene, ally, 2);
    expect(game.markedDamage(ally.objectId)).toBe(2 + refinement);
    p.declareAttack(p.zone("field")[0]!, enemy, { weaponIds: [p.card(trainingSword).objectId] });
    game.resolveCombatWithoutRetaliation();
    expect(object(enemy).damage).toBe(2 + refinement);
  });
