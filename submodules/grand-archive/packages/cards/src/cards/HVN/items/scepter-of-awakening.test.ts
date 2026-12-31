import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  deriveGrandArchiveCharacteristics,
  deriveGrandArchiveNumericProperty,
} from "@tcg/grand-archive-engine/runtime";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
} from "@tcg/grand-archive-engine/simulator";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { scepterOfAwakening } from "./scepter-of-awakening.ts";
import { deepSeaFractal } from "../../FTC/phantasias/deep-sea-fractal.ts";
import { wonderlandsReign } from "../../DTR/phantasias/wonderlands-reign.ts";
import { coreFractal } from "../../PRD/tokens/core-fractal.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { crimsonRupture } from "../../RDO/actions/crimson-rupture.ts";
import { maidenOfShimmeringAir } from "../phantasias/maiden-of-shimmering-air.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";

// Isolates the official no-reserve-cost ruling; no catalog Phantasia currently has that cost kind.
const noReservePhantasia: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "scepter-no-reserve-fixture",
  slug: "scepter-no-reserve-fixture",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      ...requireSingleFace(wonderlandsReign),
      id: "scepter-no-reserve-fixture:face:default",
      catalogId: "scepter-no-reserve-fixture",
      name: "Scepter No Reserve Fixture",
      cost: { kind: "none" },
      rulesText: "",
      abilities: [],
    },
  },
};

function fixture(actor = "p1", count = 4, bonus = true, material = true, materialize = false) {
  const base = createClassBonusTestChampion(scepterOfAwakening, true, "activation-discount");
  const champion = enableAllTestElements({
    ...base,
    layout: {
      kind: "single-faced",
      face: { ...requireSingleFace(base), lineageName: bonus ? "Diao Chan" : "Other" },
    },
  });
  const player = (id: string) => ({
    id,
    champion,
    zones: {
      field: [
        woodlandSquirrels,
        ...Array.from({ length: id === actor ? count : 5 }, (_, index) =>
          material && id === actor && index === count - 1 ? coreFractal : deepSeaFractal,
        ),
        ...(material
          ? []
          : [
              scepterOfAwakening,
              wonderlandsReign,
              coreFractal,
              noReservePhantasia,
              maidenOfShimmeringAir,
            ]),
      ],
      "material-deck": material ? [scepterOfAwakening] : [],
      graveyard: [deepSeaFractal],
      hand: [crimsonRupture, sparkAlight, ...Array.from({ length: 10 }, () => woodlandSquirrels)],
      "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    phase: materialize ? "materialize" : "main",
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  const p = game.player(actor),
    q = game.player(actor === "p1" ? "p2" : "p1");
  return { game, p, q, source: p.card(scepterOfAwakening), champion };
}
function pay(game: GrandArchiveTestEngine, actor: string, n = 2) {
  return game
    .player(actor)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, n)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}

/** @covers 2zh208013h-a1 */
describe("Scepter of Awakening — material-deck permission", () => {
  for (const actor of ["p1", "p2"])
    for (const count of [3, 4, 5]) {
      it(`${actor}: requires four own field Phantasias, count=${count}`, () => {
        const { game, p, source } = fixture(actor, count);
        const before = structuredClone(game.state);
        const command = { move: "activate-card" as const, cardId: source.objectId };
        if (count === 3) {
          expect(() => p.execute(command)).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        expect(
          listGrandArchiveCardActivationOrigins(game.program, game.state, p.id).some(
            (o) => o.command.cardId === source.objectId,
          ),
        ).toBe(true);
        const preview = previewGrandArchiveCardActivation(game.program, game.state, {
          playerId: p.id,
          expectedStateVersion: game.state.stateVersion,
          command,
        });
        expect(preview.status, JSON.stringify(preview)).toBe("ready");
        expect(game.state).toEqual(before);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          const hand = current.player(actor).zone("hand");
          current.player(actor).execute(command);
          expect(current.state.objects[source.objectId]?.zone).toBe("effects-stack");
          expect(current.player(actor).zone("hand")).toEqual(hand);
          passEffectsStack(current);
          expect(current.state.objects[source.objectId]?.zone).toBe("field");
          expect(current.player(actor).cards(deepSeaFractal, { zone: "field" })).toHaveLength(
            count - 1,
          );
          expect(current.player(actor).cards(coreFractal, { zone: "field" })).toHaveLength(1);
        }
      });
    }
  it("requires Diao Chan and slow timing, without granting control of the opponent's card", () => {
    const wrong = fixture("p1", 4, false),
      before = structuredClone(wrong.game.state);
    expect(() => wrong.p.activate(wrong.source)).toThrow();
    expect(wrong.game.state).toEqual(before);
    const { game, p, q, source } = fixture();
    advanceToMain(game, q.id);
    q.pass();
    const state = structuredClone(game.state);
    expect(() => p.activate(source)).toThrow();
    expect(() => p.activate(q.card(scepterOfAwakening))).toThrow();
    expect(game.state).toEqual(state);
  });
  it("ordinary materialization requires neither Diao Chan nor Phantasias", () => {
    const { game, p, source } = fixture("p1", 0, false, true, true);
    p.materialize(source);
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]?.zone).toBe("field");
  });
});

/** @covers 2zh208013h-a2 */
describe("Scepter of Awakening — animated Phantasia", () => {
  for (const actor of ["p1", "p2"])
    for (const [targetCard, cost] of [
      [deepSeaFractal, 2],
      [wonderlandsReign, 0],
      [coreFractal, 3],
      [noReservePhantasia, 0],
    ] as const) {
      it(`${actor}: animates ${targetCard.slug}, preserves its other types and expires at end of turn`, () => {
        const { game, p, source } = fixture(actor, 1, false, false);
        const target = p.card(targetCard, { zone: "field" });
        const types = (current: GrandArchiveTestEngine) =>
          deriveGrandArchiveCharacteristics(current.state.objects[target.objectId]!, {
            program: current.program,
            state: current.state,
            controllerId: p.id,
            bindings: {},
          }).types;
        const stat = (current: GrandArchiveTestEngine, property: "power" | "life") =>
          deriveGrandArchiveNumericProperty(current.state.objects[target.objectId]!, property, {
            program: current.program,
            state: current.state,
            controllerId: p.id,
            bindings: {},
          });
        expect(types(game)).not.toContain("ALLY");
        const payments = pay(game, actor);
        p.activateAbility(source, "2zh208013h-a2", {
          reservePayment: payments,
          targets: { "target-phantasia": [target.objectId] },
        });
        expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(true);
        expect(types(game)).not.toContain("ALLY");
        for (const paid of payments) expect(game.state.objects[paid.cardId]?.zone).toBe("memory");
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(types(current)).toContain("PHANTASIA");
          expect(types(current)).toContain("ALLY");
          expect(stat(current, "power")).toBe(cost + 1);
          expect(stat(current, "life")).toBe(cost + 1);
          expect(current.state.objects[target.objectId]?.counters.buff).toBe(1);
          const before = structuredClone(current.state);
          expect(() =>
            current.player(actor).activateAbility(source, "2zh208013h-a2", {
              reservePayment: pay(current, actor),
              targets: { "target-phantasia": [target.objectId] },
            }),
          ).toThrow();
          expect(current.state).toEqual(before);
          advanceToMain(current, actor, current.state.turn.number);
          expect(types(current)).not.toContain("ALLY");
          expect(types(current)).toContain("PHANTASIA");
          expect(current.state.objects[target.objectId]?.counters.buff).toBe(1);
        }
      });
    }
  it("rejects foreign, non-Phantasia and off-field targets and incomplete payment atomically", () => {
    const { game, p, q, source } = fixture("p1", 1, true, false),
      before = structuredClone(game.state);
    for (const target of [
      q.cards(deepSeaFractal, { zone: "field" })[0]!,
      p.card(woodlandSquirrels, { zone: "field" }),
      p.card(deepSeaFractal, { zone: "graveyard" }),
    ]) {
      expect(() =>
        p.activateAbility(source, "2zh208013h-a2", {
          reservePayment: pay(game, "p1"),
          targets: { "target-phantasia": [target.objectId] },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    expect(() =>
      p.activateAbility(source, "2zh208013h-a2", {
        reservePayment: pay(game, "p1", 1),
        targets: { "target-phantasia": [p.card(deepSeaFractal, { zone: "field" }).objectId] },
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
  });
  it("a pending animation survives destruction of the Scepter", () => {
    const { game, p, source } = fixture("p1", 1, true, false),
      target = p.card(deepSeaFractal, { zone: "field" });
    p.activateAbility(source, "2zh208013h-a2", {
      reservePayment: pay(game, "p1"),
      targets: { "target-phantasia": [target.objectId] },
    });
    p.activate(crimsonRupture, {
      reservePayment: pay(game, "p1", 3),
      targets: { "target-1": [source.objectId] },
    });
    resolveEntryTop(game);
    expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
    passEffectsStack(game);
    expect(game.state.objects[target.objectId]?.counters.buff).toBe(1);
  });
});

it("the animated Phantasia deals its granted power in combat and retains its buff counter next turn", () => {
  const { game, p, q, source, champion } = fixture("p1", 1, true, false);
  const target = p.card(deepSeaFractal, { zone: "field" }),
    defender = q.card(champion);
  p.activateAbility(source, "2zh208013h-a2", {
    reservePayment: pay(game, "p1"),
    targets: { "target-phantasia": [target.objectId] },
  });
  passEffectsStack(game);
  p.declareAttack(target, defender);
  game.resolveCombatWithoutRetaliation();
  expect(game.markedDamage(defender.objectId)).toBe(3);
  advanceToMain(game, "p1", game.state.turn.number);
  p.activateAbility(source, "2zh208013h-a2", {
    reservePayment: pay(game, "p1"),
    targets: { "target-phantasia": [target.objectId] },
  });
  passEffectsStack(game);
  p.declareAttack(target, defender);
  game.resolveCombatWithoutRetaliation();
  expect(game.markedDamage(defender.objectId)).toBe(7);
});

for (const actor of ["p1", "p2"])
  it(`${actor}: resets an existing Phantasia ally's base stats without losing Ally at expiry`, () => {
    const { game, p, source } = fixture(actor, 1, true, false),
      target = p.card(maidenOfShimmeringAir);
    const stat = (property: "power" | "life") =>
      deriveGrandArchiveNumericProperty(game.state.objects[target.objectId]!, property, {
        program: game.program,
        state: game.state,
        controllerId: p.id,
        bindings: {},
      });
    expect(stat("power")).toBe(1);
    expect(stat("life")).toBe(2);
    p.activateAbility(source, "2zh208013h-a2", {
      reservePayment: pay(game, actor),
      targets: { "target-phantasia": [target.objectId] },
    });
    passEffectsStack(game);
    expect(stat("power")).toBe(3);
    expect(stat("life")).toBe(3);
    advanceToMain(game, actor, game.state.turn.number);
    expect(stat("power")).toBe(2);
    expect(stat("life")).toBe(3);
    expect(
      deriveGrandArchiveCharacteristics(game.state.objects[target.objectId]!, {
        program: game.program,
        state: game.state,
        controllerId: p.id,
        bindings: {},
      }).types,
    ).toContain("ALLY");
  });
