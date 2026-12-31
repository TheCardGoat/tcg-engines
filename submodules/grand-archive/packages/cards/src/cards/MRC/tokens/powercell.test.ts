import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import {
  advanceToMain,
  declareResolvedAttack,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { powercell } from "./powercell.ts";
import { engineeredSlime } from "../allies/engineered-slime.ts";
import { chargedDirective } from "../attacks/charged-directive.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireball } from "../../DOA/actions/fireball.ts";

function fixture(first = "p1") {
  // No Tamer class bonus: sacrificing a battery must not add Slime's own trigger.
  const champion = enableAllTestElements(
    grantTestChampionLevel(
      createClassBonusTestChampion(engineeredSlime, false, "activation-discount"),
      2,
    ),
  );
  const player = (id: string) => ({
    id,
    champion,
    zones: {
      field: [powercell, powercell, engineeredSlime, woodlandSquirrels],
      hand: [fireball, chargedDirective, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
      graveyard: [engineeredSlime],
      "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: first === "p1" ? "playerOne" : "playerTwo",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  return { game, champion };
}
function opportunity(game: GrandArchiveTestEngine, actor: string) {
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Expected Opportunity, found ${wait.kind}`);
  if (wait.playerId !== game.player(actor).id) game.player(wait.playerId).pass();
}
function pay(game: GrandArchiveTestEngine, actor: string, count = 1) {
  const cards = game.player(actor).cards(woodlandSquirrels, { zone: "hand" }).slice(0, count);
  expect(cards).toHaveLength(count);
  return cards.map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function stat(game: GrandArchiveTestEngine, actor: string, property: "power" | "life") {
  const p = game.player(actor);
  return deriveGrandArchiveNumericProperty(
    game.state.objects[p.card(engineeredSlime, { zone: "field" }).objectId]!,
    property,
    { program: game.program, state: game.state, controllerId: p.id, bindings: {} },
  );
}
function activate(game: GrandArchiveTestEngine, actor: string, recipient = actor) {
  opportunity(game, actor);
  const p = game.player(actor),
    source = p.cards(powercell, { zone: "field" })[0]!;
  const payment = pay(game, actor);
  p.activateAbility(source, "qzzadf9q1v-a1", {
    reservePayment: payment,
    targets: {
      "target-1": [game.player(recipient).card(engineeredSlime, { zone: "field" }).objectId],
    },
  });
  expect(game.state.objects[source.objectId]?.zone).not.toBe("field");
  expect(game.state.objects[payment[0]!.cardId]?.zone).toBe("memory");
  expect(game.state.stack).toHaveLength(1);
  return source;
}

/** @covers qzzadf9q1v-a1 */
describe("Powercell — reserve, REST and sacrifice for temporary Automaton power", () => {
  for (const actor of ["p1", "p2"])
    for (const opposing of [false, true])
      it(`${actor} enhances ${opposing ? "opposing" : "own"} Automaton; pays before resolution and expires this turn`, () => {
        const recipient = opposing ? (actor === "p1" ? "p2" : "p1") : actor;
        const defender = recipient === "p1" ? "p2" : "p1";
        const { game, champion } = fixture(recipient);
        const source = activate(game, actor, recipient);
        expect(stat(game, recipient, "power")).toBe(2);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(stat(current, recipient, "power")).toBe(4);
          expect(stat(current, recipient, "life")).toBe(2);
          const p = current.player(recipient),
            q = current.player(defender);
          // Replay of a consumed source is rejected even when its owner has Opportunity.
          const rejected = restoreImbuedEntry(current);
          opportunity(rejected, actor);
          const before = structuredClone(rejected.state);
          expect(() =>
            rejected.player(actor).activateAbility(source, "qzzadf9q1v-a1", {
              reservePayment: pay(rejected, actor),
              targets: { "target-1": [p.card(engineeredSlime, { zone: "field" }).objectId] },
            }),
          ).toThrow();
          expect(rejected.state).toEqual(before);
          p.declareAttack(p.card(engineeredSlime, { zone: "field" }), q.card(champion));
          current.resolveCombatWithoutRetaliation();
          expect(current.markedDamage(q.card(champion).objectId)).toBe(4);
          advanceToMain(current, defender);
          expect(stat(current, recipient, "power")).toBe(2);
          advanceToMain(current, recipient);
          p.declareAttack(p.card(engineeredSlime, { zone: "field" }), q.card(champion));
          current.resolveCombatWithoutRetaliation();
          expect(current.markedDamage(q.card(champion).objectId)).toBe(6);
        }
        expect(copy.state).toEqual(game.state);
      });

  for (const actor of ["p1", "p2"])
    it(`${actor}: malformed payment, target and source ownership reject without spending anything`, () => {
      const { game, champion } = fixture(actor);
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.cards(powercell, { zone: "field" })[0]!,
        target = p.card(engineeredSlime, { zone: "field" });
      const validPayment = pay(game, actor),
        validTargets = { "target-1": [target.objectId] };
      for (const reservePayment of [
        [],
        pay(game, actor, 2),
        [validPayment[0]!, validPayment[0]!],
        [
          {
            kind: "card" as const,
            cardId: q.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId,
          },
        ],
        [{ kind: "card" as const, cardId: p.card(woodlandSquirrels, { zone: "field" }).objectId }],
      ]) {
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(source, "qzzadf9q1v-a1", { reservePayment, targets: validTargets }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      for (const ids of [
        [],
        [target.objectId, target.objectId],
        [p.card(woodlandSquirrels, { zone: "field" }).objectId],
        [p.card(champion).objectId],
        [source.objectId],
        [p.card(engineeredSlime, { zone: "graveyard" }).objectId],
      ]) {
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(source, "qzzadf9q1v-a1", {
            reservePayment: validPayment,
            targets: { "target-1": ids },
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      const before = structuredClone(game.state);
      expect(() =>
        p.activateAbility(q.cards(powercell, { zone: "field" })[0]!, "qzzadf9q1v-a1", {
          reservePayment: validPayment,
          targets: validTargets,
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
      activate(game, actor);
      passEffectsStack(game);
      expect(stat(game, actor, "power")).toBe(4);
    });

  it("two sacrificed sources give +4 power without changing life; both expire together", () => {
    const { game, champion } = fixture();
    activate(game, "p1");
    passEffectsStack(game);
    activate(game, "p1");
    passEffectsStack(game);
    expect(stat(game, "p1", "power")).toBe(6);
    expect(stat(game, "p1", "life")).toBe(2);
    game
      .player("p1")
      .declareAttack(
        game.player("p1").card(engineeredSlime, { zone: "field" }),
        game.player("p2").card(champion),
      );
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(game.player("p2").card(champion).objectId)).toBe(6);
    advanceToMain(game, "p2");
    expect(stat(game, "p1", "power")).toBe(2);
  });

  it("losing the target in response does not refund any activation cost", () => {
    const { game } = fixture();
    const source = activate(game, "p1"),
      target = game.player("p1").card(engineeredSlime, { zone: "field" });
    opportunity(game, "p2");
    game.player("p2").activate(fireball, {
      reservePayment: pay(game, "p2", 4),
      targets: { "target-1": [target.objectId] },
    });
    resolveEntryTop(game);
    expect(game.state.objects[target.objectId]?.zone).toBe("graveyard");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(current.state.stack).toHaveLength(0);
      expect(current.state.decision).toBeNull();
      expect(current.state.objects[source.objectId]?.zone).not.toBe("field");
      expect(current.player("p1").zone("memory")).toHaveLength(1);
      expect(stat(current, "p2", "power")).toBe(2);
    }
    expect(copy.state).toEqual(game.state);
  });

  it("a Powercell summoned rested cannot pay REST until it wakes on the next turn", () => {
    const { game, champion } = fixture();
    const p = game.player("p1"),
      q = game.player("p2");
    const existing = new Set(p.cards(powercell, { zone: "field" }).map((c) => c.objectId));
    p.activate(chargedDirective, {
      reservePayment: pay(game, "p1", 2),
      attackAttackerId: p.card(engineeredSlime, { zone: "field" }).objectId,
    });
    passEffectsStack(game);
    declareResolvedAttack(
      game,
      p.card(engineeredSlime, { zone: "field" }).objectId,
      q.card(champion).objectId,
      "Command attack",
    );
    passEffectsStack(game);
    // Mandatory shortfall banishes the sole graveyard card without a choice.
    expect(game.state.decision).toBeNull();
    game.resolveCombatWithoutRetaliation();
    const source = p.cards(powercell, { zone: "field" }).find((c) => !existing.has(c.objectId));
    if (!source) throw new Error("Charged Directive did not summon a Powercell");
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
    const options = () => ({
      reservePayment: pay(game, "p1"),
      targets: { "target-1": [p.card(engineeredSlime, { zone: "field" }).objectId] },
    });
    const before = structuredClone(game.state);
    expect(() => p.activateAbility(source, "qzzadf9q1v-a1", options())).toThrow();
    expect(game.state).toEqual(before);
    advanceToMain(game, "p2");
    advanceToMain(game, "p1");
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(false);
    p.activateAbility(source, "qzzadf9q1v-a1", options());
    passEffectsStack(game);
    expect(stat(game, "p1", "power")).toBe(4);
  });
});
