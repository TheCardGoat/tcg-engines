import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { describe, expect, it } from "vitest";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../allies/woodland-squirrels.ts";
import { giantTortoise } from "../allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { varuckSmolderingSpire as domain } from "./varuck-smoldering-spire.ts";
/** @covers IyM7IBCQeb-a1 */
describe("Domain upkeep responds only to its controller's materialization", () => {
  for (const own of [false, true])
    it(`own materialization=${own}`, () => {
      const champion = createClassBonusTestChampion(domain, false, "activation-discount");
      const game = GrandArchiveTestEngine.startFixture({
        phase: "materialize",
        firstPlayer: own ? "playerOne" : "playerTwo",
        playerOne: { champion, zones: { field: [domain], "material-deck": [trainingSword] } },
        playerTwo: { champion, zones: { "material-deck": [trainingSword] } },
      });
      const p = game.player("player-one"),
        q = game.player("player-two"),
        source = p.card(domain),
        actor = own ? p : q;
      actor.materialize(trainingSword);
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]!.zone).toBe(own ? "graveyard" : "field");
      expect(actor.card(trainingSword, { zone: "field" })).toBeDefined();
    });
});

import { blitzMage } from "../allies/blitz-mage.ts";
import { grayWolf } from "../allies/gray-wolf.ts";
import { waterBarrier } from "../actions/water-barrier.ts";
/** @covers IyM7IBCQeb-a2 */
describe("Varuck bypasses prevention only for controlled fire damage", () => {
  for (const ownsDomain of [false, true])
    for (const fire of [false, true])
      it(`domain controller attacks=${ownsDomain},fire=${fire}`, () => {
        const champion = grantTestChampionLevel(
          createClassBonusTestChampion(waterBarrier, false, "activation-discount"),
          2,
        );
        const game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            champion,
            zones: { field: [...(ownsDomain ? [domain] : []), blitzMage, grayWolf, giantTortoise] },
          },
          playerTwo: {
            champion,
            zones: {
              field: ownsDomain ? [] : [domain],
              hand: [waterBarrier, ...Array.from({ length: 3 }, () => woodlandSquirrels)],
            },
          },
        });
        const p = game.player("player-one"),
          q = game.player("player-two"),
          hero = q.card(champion);
        p.pass();
        q.activate(waterBarrier, {
          reservePayment: q
            .cards(woodlandSquirrels, { zone: "hand" })
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        });
        passEffectsStack(game);
        const wait = game.waitState();
        if (wait.kind === "opportunity" && wait.playerId === q.id) q.pass();
        p.declareAttack(fire ? blitzMage : grayWolf, hero);
        game.resolveCombatWithoutRetaliation();
        expect(game.state.objects[hero.objectId]!.damage).toBe(ownsDomain && fire ? 3 : 1);
        p.declareAttack(giantTortoise, hero);
        game.resolveCombatWithoutRetaliation();
        expect(game.state.objects[hero.objectId]!.damage).toBe(ownsDomain && fire ? 4 : 2);
      });
});
import { fireball } from "../actions/fireball.ts";
/** @covers IyM7IBCQeb-a2 */
for (const own of [false, true])
  it(`also bypasses prevention for fire actions on the stack only for its controller: ${own}`, () => {
    const attacker = grantTestChampionLevel(
        createClassBonusTestChampion(fireball, false, "activation-discount"),
        2,
      ),
      defender = createClassBonusTestChampion(waterBarrier, false, "activation-discount");
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion: attacker,
        zones: {
          field: own ? [domain] : [],
          hand: [fireball, ...Array.from({ length: 4 }, () => woodlandSquirrels)],
        },
      },
      playerTwo: {
        champion: defender,
        zones: {
          field: own ? [] : [domain],
          hand: [waterBarrier, ...Array.from({ length: 3 }, () => woodlandSquirrels)],
        },
      },
    });
    const p = game.player("player-one"),
      q = game.player("player-two"),
      hero = q.card(defender);
    p.pass();
    q.activate(waterBarrier, {
      reservePayment: q
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
    });
    passEffectsStack(game);
    const wait = game.waitState();
    if (wait.kind === "opportunity" && wait.playerId === q.id) q.pass();
    p.activate(fireball, {
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      targets: { "target-1": [hero.objectId] },
    });
    passEffectsStack(game);
    expect(game.state.objects[hero.objectId]!.damage).toBe(own ? 3 : 1);
  });

import { bottledForgelight } from "../../ALC/items/bottled-forgelight.ts";
import { poisonedDagger } from "../items/poisoned-dagger.ts";
import { swervingSpring } from "../../AMB/actions/swerving-spring.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
for (const actor of ["p1", "p2"])
  for (const ownsDomain of [false, true])
    for (const fire of [false, true])
      it(`${actor}: departed source, own domain=${ownsDomain}, fire=${fire}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(domain, false, "activation-discount"),
        );
        const opponent = actor === "p1" ? "p2" : "p1";
        const player = (id: string) => ({
          id,
          champion,
          zones: {
            field: [
              ...((id === actor) === ownsDomain ? [domain] : []),
              bottledForgelight,
              poisonedDagger,
            ],
            hand: [swervingSpring, woodlandSquirrels, woodlandSquirrels],
          },
        });
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: player("p1"),
          playerTwo: player("p2"),
        });
        const p = game.player(actor),
          hero = p.card(champion),
          source = p.card(fire ? bottledForgelight : poisonedDagger);
        p.activate(swervingSpring, {
          targets: { "target-1": [hero.objectId] },
          reservePayment: p
            .cards(woodlandSquirrels, { zone: "hand" })
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
        passEffectsStack(game);
        p.activateAbility(source, fire ? "g616r0zadf-a3" : "0D6AfZyKXh-a2", {
          targets: { "target-1": [hero.objectId] },
        });
        expect(game.state.objects[source.objectId]?.zone).toBe(fire ? "graveyard" : "banishment");
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(current.state.decision).toBeNull();
          expect(current.markedDamage(hero.objectId)).toBe(ownsDomain && fire ? 2 : 0);
        }
        expect(copy.state).toEqual(game.state);
      });
