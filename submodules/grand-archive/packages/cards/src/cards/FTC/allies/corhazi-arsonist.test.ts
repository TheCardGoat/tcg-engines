import { expect, it } from "vitest";
import {
  grandArchiveObjectActiveKeywords,
  GrandArchiveTestEngine,
} from "@tcg/grand-archive-engine/testing";
import { castFireball, fireballFixture } from "../../../testing/activated-prevention.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import {
  advanceToMain,
  passEffectsStack,
  resolveWithRetaliator,
} from "../../../testing/decisions.ts";
import { entryConditionResponse, removeAllies } from "../../../testing/entry-condition-response.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { driftingRogue } from "../../AMB/allies/drifting-rogue.ts";
import { wanderingGlaivier } from "../../AMB/allies/wandering-glaivier.ts";
import { veteranSoldier } from "../../DEMO22/allies/veteran-soldier.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { aeneanWard } from "../../PRD/actions/aenean-ward.ts";
import { magusInitiate } from "../../PRD/allies/magus-initiate.ts";
import { elucidatePlans } from "../../RDO/actions/elucidate-plans.ts";
import { corhaziArsonist } from "./corhazi-arsonist.ts";

/** @covers 0ejcyuvuxn-a1 */
it("requires a preparation counter, spends it during activation, and loses Stealth at end of turn", () => {
  const { game, p, q, object, activateFor } = cardScenario(corhaziArsonist, {
    reserve: 3,
    zones: { field: [corhaziArsonist], hand: [elucidatePlans] },
    opponent: { "main-deck": copies(2) },
  });
  const ally = p.card(corhaziArsonist),
    hero = p.zone("field")[0]!,
    before = game.state;
  const stealth = () =>
    grandArchiveObjectActiveKeywords(game.program, game.state, object(ally)).some(
      (k) => k.name === "stealth",
    );
  expect(() => p.activateAbility(ally, "0ejcyuvuxn-a1")).toThrow();
  expect(game.state).toEqual(before);
  activateFor(elucidatePlans, 2);
  passEffectsStack(game);
  expect(object(hero).counters.preparation).toBe(2);
  p.activateAbility(ally, "0ejcyuvuxn-a1");
  expect(object(hero).counters.preparation).toBe(1);
  expect(stealth()).toBe(false);
  passEffectsStack(game);
  expect(stealth()).toBe(true);
  advanceToMain(game, q.id);
  expect(stealth()).toBe(false);
});

/** @covers 0ejcyuvuxn-a2 */
for (const branch of ["hit", "other", "prevent", "retaliate"])
  it(`replaces only the death of a unit actually hit and suppresses its On Death draw, ${branch}`, () => {
    const { game, p, q, object, pay } = cardScenario(corhaziArsonist, {
      reserve: 6,
      zones: {
        field: [corhaziArsonist, giantTortoise],
        hand: [aeneanWard, fireball],
        "main-deck": copies(5),
      },
      opponent: { field: [magusInitiate], "main-deck": copies(5) },
      firstPlayer: branch === "retaliate" ? "playerTwo" : "playerOne",
    });
    const mage = q.card(magusInitiate),
      source = p.card(corhaziArsonist),
      top = q.zone("main-deck")[0]!,
      banish = branch === "hit" || branch === "retaliate";
    if (branch === "retaliate") {
      q.declareAttack(mage, source);
      resolveWithRetaliator(game, source);
    } else {
      if (branch === "prevent") {
        p.activate(aeneanWard, {
          targets: { "target-1": [mage.objectId] },
          reservePayment: pay(1),
        });
        passEffectsStack(game);
      }
      p.declareAttack(branch === "other" ? p.card(giantTortoise) : source, mage);
      game.resolveCombatWithoutRetaliation();
      if (branch === "prevent") {
        expect(object(mage).zone).toBe("field");
        p.activate(fireball, { targets: { "target-1": [mage.objectId] }, reservePayment: pay(4) });
      }
    }
    passEffectsStack(game);
    expect(object(mage).zone).toBe(banish ? "banishment" : "graveyard");
    expect(object(top).zone).toBe(banish ? "main-deck" : "hand");
    expect(
      game.state.eventHistory.some(
        (e) => e.type === "object-moved" && e.objectId === mage.objectId && e.to === "graveyard",
      ),
    ).toBe(!banish);
  });

for (const mode of ["same turn", "next turn", "new target", "new source"])
  it(`tracks the two units from the hit until turn end, ${mode}`, () => {
    const bounce = entryConditionResponse("replace-arsonist-object", {
      kind: "sequence",
      effects: [
        {
          kind: "move",
          subject: {
            kind: "each",
            collection: {
              zones: ["field"],
              filter: {
                kind: "name",
                value: mode === "new source" ? "Corhazi Arsonist" : "Giant Tortoise",
              },
            },
          },
          from: "field",
          destination: { zone: "hand" },
        },
        {
          kind: "move",
          subject: {
            kind: "each",
            collection: { zones: ["hand"], filter: { kind: "type", oneOf: ["ALLY"] } },
          },
          from: "hand",
          destination: { zone: "field" },
        },
      ],
    });
    const destroy = removeAllies("opponent");
    const { p, q, game, object } = cardScenario(corhaziArsonist, {
      zones: { field: [corhaziArsonist], hand: [bounce, destroy], "main-deck": copies(6) },
      opponent: { field: [giantTortoise, veteranSoldier], "main-deck": copies(6) },
    });
    const hit = q.card(giantTortoise),
      other = q.card(veteranSoldier),
      source = p.card(corhaziArsonist);
    p.declareAttack(source, hit);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(hit.objectId)).toBe(2);
    if (mode === "next turn") advanceToMain(game, p.id, game.state.turn.number);
    if (mode.startsWith("new")) {
      const ref = mode === "new source" ? source : hit,
        old = object(ref).incarnation;
      p.activate(bounce);
      passEffectsStack(game);
      expect(object(ref).zone).toBe("field");
      expect(object(ref).incarnation).toBeGreaterThan(old);
    }
    p.activate(destroy);
    passEffectsStack(game);
    expect(object(hit).zone).toBe(mode === "same turn" ? "banishment" : "graveyard");
    expect(object(other).zone).toBe("graveyard");
  });

for (const pay of [true, false]) {
  it(`only a paid preparation counter protects Corhazi Arsonist from attacks this turn (pay=${pay})`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(corhaziArsonist, false, "activation-discount"),
    );
    const deck = [woodlandSquirrels, woodlandSquirrels];
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          field: [corhaziArsonist],
          hand: [driftingRogue, ...deck, woodlandSquirrels],
          "main-deck": deck,
        },
      },
      playerTwo: { champion, zones: { field: [giantTortoise], "main-deck": deck } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    const hero = p.card(champion),
      source = p.card(corhaziArsonist);
    const activate = () => p.activateAbility(source, "0ejcyuvuxn-a1");
    const before = game.state;
    expect(activate).toThrow();
    expect(game.state).toEqual(before);
    p.activate(driftingRogue, {
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((c) => ({ kind: "card", cardId: c.objectId })),
    });
    passEffectsStack(game);
    expect(game.state.objects[hero.objectId]!.counters.preparation).toBe(1);
    advanceToMain(game, q.id);
    if (pay) {
      q.pass();
      activate();
      expect(game.state.objects[hero.objectId]!.counters.preparation ?? 0).toBe(0);
      passEffectsStack(game);
      const protectedState = game.state;
      expect(() => q.declareAttack(giantTortoise, source)).toThrow();
      expect(game.state).toEqual(protectedState);
      advanceToMain(game, q.id, game.state.turn.number);
    }
    q.declareAttack(giantTortoise, source);
    expect(game.state.combat?.targetIds).toEqual([source.objectId]);
  });
}

for (const arsonist of [true, false]) {
  it(`banishes a lethally hit ally instead of triggering On Death only on Arsonist's hit (${arsonist})`, () => {
    const champion = createClassBonusTestChampion(corhaziArsonist, false, "activation-discount");
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: { field: [corhaziArsonist, woodlandSquirrels], "main-deck": [giantTortoise] },
      },
      playerTwo: { champion, zones: { field: [wanderingGlaivier], "main-deck": [giantTortoise] } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    const target = q.card(wanderingGlaivier);
    p.declareAttack(arsonist ? corhaziArsonist : woodlandSquirrels, target);
    game.resolveCombatWithoutRetaliation();
    passEffectsStack(game);
    expect(q.zone(arsonist ? "banishment" : "graveyard")).toEqual([target]);
    for (const seat of [p, q]) expect(seat.zone("hand")).toHaveLength(arsonist ? 0 : 1);
  });
}

for (const later of [false, true]) {
  it(`remembers the hit through a save and checks death on the same turn (later=${later})`, () => {
    const mage = fireballFixture(4, 2);
    let game = GrandArchiveTestEngine.startFixture({
      playerOne: { ...mage, zones: { ...mage.zones, field: [corhaziArsonist] } },
      playerTwo: {
        champion: mage.champion,
        zones: { field: [giantTortoise], "main-deck": [woodlandSquirrels] },
      },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    const target = q.card(giantTortoise);
    p.declareAttack(corhaziArsonist, target);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(target.objectId)).toBe(2);
    game = restoreImbuedEntry(game);
    if (later) {
      advanceToMain(game, q.id);
      expect(game.markedDamage(target.objectId)).toBe(0);
      castFireball(game, p.id, target.objectId);
    }
    castFireball(game, p.id, target.objectId);
    expect(game.player(q.id).zone(later ? "graveyard" : "banishment")).toEqual([target]);
  });
}
