import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
} from "@tcg/grand-archive-engine/simulator";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack, advanceToMain } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { shadowsClaw } from "./shadows-claw.ts";
import { elucidatePlans } from "../../RDO/actions/elucidate-plans.ts";
import { insigniaOfTheCorhazi } from "../../PRXY/items/insignia-of-the-corhazi.ts";
import { mercenarysBlade } from "./mercenarys-blade.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
function fixture(actor = "p1", materialize = false) {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(shadowsClaw, true, "activation-discount"),
  );
  const player = (id: string) => ({
    id,
    champion,
    zones: {
      "material-deck": [shadowsClaw, mercenarysBlade],
      field: [insigniaOfTheCorhazi],
      hand: [
        elucidatePlans,
        elucidatePlans,
        ...Array.from({ length: 10 }, () => woodlandSquirrels),
      ],
      "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    phase: materialize ? "materialize" : "main",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  const p = game.player(actor),
    source = p.card(shadowsClaw),
    hero = p.card(champion);
  const pay = (n: number) =>
    p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, n)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
  const prepare = (n: number) => {
    for (let i = 0; i < Math.floor(n / 2); i++) {
      p.activate(p.cards(elucidatePlans, { zone: "hand" })[0]!, { reservePayment: pay(2) });
      passEffectsStack(game);
    }
    if (n % 2) {
      p.activateAbility(insigniaOfTheCorhazi, "52u81v4c0z-a1", { reservePayment: pay(3) });
      passEffectsStack(game);
    }
  };
  return { game, p, source, hero, prepare };
}
/** @covers vm4kj3q2sv-a1 */
describe("Shadow's Claw — preparation threshold is permission, not a payment", () => {
  for (const actor of ["p1", "p2"])
    for (const count of [0, 3, 4, 5])
      it(`${actor}: preparation=${count}`, () => {
        const { game, p, source, hero, prepare } = fixture(actor);
        prepare(count);
        expect(game.state.objects[hero.objectId]!.counters.preparation ?? 0).toBe(count);
        const command = { move: "activate-card", cardId: source.objectId } as const;
        const before = structuredClone(game.state);
        const preview = previewGrandArchiveCardActivation(game.program, game.state, {
          playerId: p.id,
          expectedStateVersion: game.state.stateVersion,
          command,
        });
        if (count < 4) {
          expect(() => p.execute(command)).toThrow();
          expect(preview.status).not.toBe("ready");
          expect(game.state).toEqual(before);
          return;
        }
        expect(
          listGrandArchiveCardActivationOrigins(game.program, game.state, p.id).some(
            (o) => o.command.cardId === source.objectId,
          ),
        ).toBe(true);
        expect(preview.status, JSON.stringify(preview)).toBe("ready");
        expect(game.state).toEqual(before);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          current.player(actor).execute(command);
          expect(current.state.objects[hero.objectId]!.counters.preparation).toBe(count);
          passEffectsStack(current);
          expect(current.state.objects[source.objectId]?.zone).toBe("field");
          expect(current.state.objects[hero.objectId]!.counters.preparation).toBe(count);
        }
        expect(copy.state).toEqual(game.state);
      });
  it("rechecks the threshold after a separate permission spends a counter", () => {
    const { game, p, source, hero, prepare } = fixture();
    prepare(4);
    p.activate(p.card(mercenarysBlade));
    passEffectsStack(game);
    expect(game.state.objects[hero.objectId]!.counters.preparation).toBe(3);
    const before = structuredClone(game.state);
    expect(() => p.activate(source)).toThrow();
    expect(game.state).toEqual(before);
  });
  it("materializes normally with no preparation and no Tristan bonus", () => {
    const { game, p, source, hero } = fixture("p1", true);
    p.execute({ move: "materialize", cardId: source.objectId });
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]?.zone).toBe("field");
    expect(game.state.objects[hero.objectId]!.counters.preparation ?? 0).toBe(0);
  });
  it("cannot borrow opposing preparation or activate the opposing weapon", () => {
    const { game, p, source, prepare } = fixture();
    prepare(4);
    advanceToMain(game, "p2");
    const q = game.player("p2"),
      before = structuredClone(game.state);
    expect(() => q.activate(q.card(shadowsClaw))).toThrow();
    expect(game.state).toEqual(before);
    expect(() => q.activate(source)).toThrow();
    expect(game.state).toEqual(before);
    q.pass();
    const timing = structuredClone(game.state);
    expect(() => p.activate(source)).toThrow();
    expect(game.state).toEqual(timing);
  });
});

import { maidenOfShimmeringAir } from "../../HVN/phantasias/maiden-of-shimmering-air.ts";
// A zero-cost fast control isolates response timing and trigger negation.
const negateTrigger: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "claw-negate-control",
  slug: "claw-negate-control",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "claw-negate-control:face:default",
      catalogId: "claw-negate-control",
      name: "Negate Trigger Control",
      cost: { kind: "reserve", amount: 0 },
      typeLine: { supertypes: [], types: ["ACTION"], classes: ["ASSASSIN"], subtypes: ["SPELL"] },
      elements: ["NORM"],
      speed: "fast",
      stats: {},
      rulesText: "Negate target triggered ability.",
      abilities: [
        {
          id: "claw-negate-control-a1",
          kind: "card-resolution",
          text: "Negate target triggered ability.",
          targets: [
            {
              id: "trigger",
              kind: "target",
              declared: "announcement",
              chooser: "controller",
              count: { kind: "exactly", amount: 1 },
              unique: true,
              candidates: {
                kind: "stack-item",
                itemTypes: ["ability"],
                abilityKinds: ["triggered"],
              },
            },
          ],
          effect: { kind: "negate", subject: { kind: "bound", binding: "trigger" } },
        },
      ],
    },
  },
};
function combatFixture(actor = "p1", tristan = true, materialize = true) {
  const base = createClassBonusTestChampion(shadowsClaw, true, "activation-discount");
  const champion = enableAllTestElements({
    ...base,
    layout: {
      kind: "single-faced",
      face: { ...requireSingleFace(base), lineageName: tristan ? "Tristan" : "Test Champion" },
    },
  });
  const player = (id: string) => ({
    id,
    champion,
    zones: {
      "material-deck": [shadowsClaw],
      field: [maidenOfShimmeringAir, maidenOfShimmeringAir, woodlandSquirrels],
      hand: [negateTrigger],
      "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    phase: materialize ? "materialize" : "main",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  const p = game.player(actor),
    q = game.player(actor === "p1" ? "p2" : "p1"),
    source = p.card(shadowsClaw),
    hero = p.card(champion),
    foe = q.card(champion);
  if (materialize) {
    p.execute({ move: "materialize", cardId: source.objectId });
    passEffectsStack(game);
    advanceToMain(game, actor);
  }
  return { game, p, q, source, hero, foe };
}
/** @covers vm4kj3q2sv-a2 */
describe("Shadow's Claw — actual Phantasia allies wield it", () => {
  for (const actor of ["p1", "p2"])
    for (const tristan of [false, true])
      it(`${actor}: Tristan bonus=${tristan}`, () => {
        const { game, p, source, foe } = combatFixture(actor, tristan);
        const allies = p.cards(maidenOfShimmeringAir, { zone: "field" });
        const before = structuredClone(game.state);
        if (!tristan) {
          expect(() =>
            p.declareAttack(allies[0]!, foe, { weaponIds: [source.objectId] }),
          ).toThrow();
          expect(game.state).toEqual(before);
          p.declareAttack(allies[0]!, foe);
          game.resolveCombatWithoutRetaliation();
          expect(game.markedDamage(foe.objectId)).toBe(1);
          expect(game.state.objects[source.objectId]!.counters.durability).toBe(3);
          return;
        }
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          for (let i = 0; i < allies.length; i++) {
            current.player(actor).declareAttack(allies[i]!, foe, { weaponIds: [source.objectId] });
            expect(current.state.objects[source.objectId]!.counters.durability).toBe(3);
            expect(
              current.state.stack.filter(
                (item) => item.kind === "triggered-ability" && item.sourceId === source.objectId,
              ),
            ).toHaveLength(1);
            passEffectsStack(current);
            expect(current.state.objects[source.objectId]!.counters.durability).toBe(4);
            current.resolveCombatWithoutRetaliation();
            expect(current.markedDamage(foe.objectId)).toBe((i + 1) * 2);
            expect(current.state.objects[source.objectId]!.counters.durability).toBe(3);
          }
        }
        expect(copy.state).toEqual(game.state);
      });
  it("does not grant non-Phantasia allies permission and does not reward champion wielding", () => {
    const { game, p, source, hero, foe } = combatFixture();
    const before = structuredClone(game.state);
    expect(() =>
      p.declareAttack(p.card(woodlandSquirrels, { zone: "field" }), foe, {
        weaponIds: [source.objectId],
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    p.declareAttack(hero, foe, { weaponIds: [source.objectId] });
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(foe.objectId)).toBe(1);
    expect(game.state.objects[source.objectId]!.counters.durability).toBe(2);
  });
  it("requires the controlled weapon to be on the field", () => {
    const { game, p, q, source, foe } = combatFixture("p1", true, false),
      before = structuredClone(game.state);
    for (const weapon of [source, q.card(shadowsClaw)]) {
      expect(() =>
        p.declareAttack(p.cards(maidenOfShimmeringAir, { zone: "field" })[0]!, foe, {
          weaponIds: [weapon.objectId],
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
  });
});

for (const actor of ["p1", "p2"])
  it(`Shadow's Claw: ${actor}'s pending counter trigger can be restored and negated`, () => {
    const { game, p, q, source, foe } = combatFixture(actor);
    const ally = p.cards(maidenOfShimmeringAir, { zone: "field" })[0]!;
    p.declareAttack(ally, foe, { weaponIds: [source.objectId] });
    const trigger = game.state.stack.find(
      (item) => item.kind === "triggered-ability" && item.sourceId === source.objectId,
    );
    if (!trigger) throw new Error("Expected a pending durability trigger");
    expect(game.state.objects[source.objectId]!.counters.durability).toBe(3);
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      current.player(actor).pass();
      current.player(q.id).activate(negateTrigger, { targets: { trigger: [trigger.id] } });
      passEffectsStack(current);
      expect(current.state.objects[source.objectId]!.counters.durability).toBe(3);
      expect(current.state.stack).toHaveLength(0);
      current.resolveCombatWithoutRetaliation();
      expect(current.markedDamage(foe.objectId)).toBe(2);
      expect(current.state.objects[source.objectId]!.counters.durability).toBe(2);
    }
    expect(copy.state).toEqual(game.state);
  });
it("Shadow's Claw: an unarmed Phantasia attack creates no durability trigger", () => {
  const { game, p, source, foe } = combatFixture();
  p.declareAttack(p.cards(maidenOfShimmeringAir, { zone: "field" })[0]!, foe);
  expect(game.state.stack).toHaveLength(0);
  game.resolveCombatWithoutRetaliation();
  expect(game.markedDamage(foe.objectId)).toBe(1);
  expect(game.state.objects[source.objectId]!.counters.durability).toBe(3);
});
