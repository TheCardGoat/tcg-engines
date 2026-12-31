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
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { manicZealot } from "../../ALC/allies/manic-zealot.ts";
import { ordainedCharisma } from "../../RDO/actions/ordained-charisma.ts";
import { capacitanceXPsycho } from "./capacitance-x-psycho.ts";
import { arcaneBlast } from "../actions/arcane-blast.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { clericRobes } from "../../P24/items/cleric-robes.ts";
import { poisonedDagger } from "../../DOA/items/poisoned-dagger.ts";
import { bottledForgelight } from "../../ALC/items/bottled-forgelight.ts";
import { swervingSpring } from "../../AMB/actions/swerving-spring.ts";
import { crimsonRupture } from "../../RDO/actions/crimson-rupture.ts";

describe("Capacitance damage source identity", () => {
  for (const actor of ["p1", "p2"]) {
    for (const stolen of [false, true]) {
      for (const removeWeapon of [false, true]) {
        it(`${actor}: On Death source stolen=${stolen}, weapon removed=${removeWeapon}`, () => {
          const base = createClassBonusTestChampion(
            capacitanceXPsycho,
            true,
            "activation-discount",
          );
          const champion = enableAllTestElements({
            ...base,
            layout: {
              kind: "single-faced",
              face: { ...requireSingleFace(base), lineageName: "Lorraine" },
            },
          });
          const opponent = actor === "p1" ? "p2" : "p1";
          const player = (id: string) => ({
            id,
            champion,
            zones: {
              field: [
                ...(id === actor ? [capacitanceXPsycho] : []),
                ...((id === opponent) === stolen ? [manicZealot] : []),
              ],
              hand: [
                ordainedCharisma,
                swervingSpring,
                sparkAlight,
                crimsonRupture,
                ...Array.from({ length: 10 }, () => woodlandSquirrels),
              ],
            },
          });
          const game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: player("p1"),
            playerTwo: player("p2"),
          });
          const p = game.player(actor),
            hero = p.card(champion);
          const zealot = game.player(stolen ? opponent : actor).card(manicZealot);
          const weapon = p.card(capacitanceXPsycho);
          if (stolen) {
            p.activate(ordainedCharisma, {
              reservePayment: pay(game, actor, 3),
              targets: { "target-1": [zealot.objectId] },
            });
            settle(game);
          }
          expect(game.state.objects[zealot.objectId]?.controllerId).toBe(actor);
          p.activate(swervingSpring, {
            reservePayment: pay(game, actor, 2),
            targets: { "target-1": [hero.objectId] },
          });
          settle(game);
          p.activate(sparkAlight, {
            reservePayment: pay(game, actor, 2),
            targets: { "target-1": [zealot.objectId] },
          });
          resolveEntryTop(game);
          const trigger = game.state.stack.find(
            (item) => item.kind === "triggered-ability" && item.sourceId === zealot.objectId,
          );
          expect(trigger?.controllerId).toBe(actor);
          expect(game.state.objects[zealot.objectId]?.controllerId).toBe(stolen ? opponent : actor);
          if (removeWeapon) {
            p.activate(crimsonRupture, {
              reservePayment: pay(game, actor, 3),
              targets: { "target-1": [weapon.objectId] },
            });
            resolveEntryTop(game);
            expect(game.state.objects[weapon.objectId]?.zone).toBe("banishment");
          }
          const copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            settle(current);
            expect(current.markedDamage(hero.objectId)).toBe(removeWeapon ? 0 : 2);
            if (!removeWeapon) {
              const damage = current.state.eventHistory.find(
                (event) =>
                  event.type === "damage-marked" &&
                  event.sourceId === zealot.objectId &&
                  event.objectId === hero.objectId,
              );
              expect(damage?.type).toBe("damage-marked");
              if (damage?.type === "damage-marked") {
                expect(damage.sourceSnapshot?.controllerId).toBe(actor);
                expect(damage.sourceSnapshot?.zone).toBe("field");
              }
            }
          }
        });
      }
    }
  }
});

function fixture(
  actor = "p1",
  lorraine = true,
  sourceZone: "field" | "material-deck" | "graveyard" = "field",
  arcaneCount = 6,
  materialize = false,
  memory = 1,
) {
  const base = createClassBonusTestChampion(capacitanceXPsycho, true, "activation-discount");
  const champion = enableAllTestElements({
    ...base,
    layout: {
      kind: "single-faced",
      face: { ...requireSingleFace(base), lineageName: lorraine ? "Lorraine" : "Test Champion" },
    },
  });
  const opponent = actor === "p1" ? "p2" : "p1";
  const player = (id: string) => ({
    id,
    champion,
    zones: {
      field: [
        clericRobes,
        poisonedDagger,
        bottledForgelight,
        giantTortoise,
        ...(id === actor && sourceZone === "field" ? [capacitanceXPsycho] : []),
      ],
      "material-deck": id === actor && sourceZone === "material-deck" ? [capacitanceXPsycho] : [],
      graveyard: [
        ...Array.from({ length: 6 }, () => arcaneBlast),
        ...(id === actor && sourceZone === "graveyard" ? [capacitanceXPsycho] : []),
      ],
      banishment: [
        ...Array.from({ length: id === actor ? arcaneCount : 6 }, () => arcaneBlast),
        woodlandSquirrels,
      ],
      memory: Array.from({ length: memory }, () => woodlandSquirrels),
      hand: [
        fireball,
        fireball,
        sparkAlight,
        swervingSpring,
        crimsonRupture,
        ...Array.from({ length: 18 }, () => woodlandSquirrels),
      ],
      "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    phase: materialize ? "materialize" : "main",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  const p = game.player(actor),
    q = game.player(opponent);
  return {
    game,
    p,
    q,
    actor,
    opponent,
    hero: p.card(champion),
    foe: q.card(champion),
    source: p.card(capacitanceXPsycho),
  };
}
function pay(game: GrandArchiveTestEngine, actor: string, n: number) {
  return game
    .player(actor)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, n)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function settle(game: GrandArchiveTestEngine) {
  for (let step = 0; step < 16; step++) {
    passEffectsStack(game);
    const d = game.state.decision;
    if (!d) return;
    if (d.kind !== "choose-replacement") throw new Error(`Unexpected ${d.kind}`);
    answerDecision(game, d.kind, d.candidateIds[0]);
  }
  throw new Error("Replacement choices did not settle");
}
/** @covers FjklZcbjPV-a1 */
describe("Capacitance X Psycho — conditional material-deck activation", () => {
  for (const actor of ["p1", "p2"])
    for (const count of [5, 6, 7])
      it(`${actor}: requires six own banished Arcane cards, count=${count}`, () => {
        const { game, p, source } = fixture(actor, true, "material-deck", count);
        const memoryIds = p.cards(woodlandSquirrels, { zone: "memory" }).map((c) => c.objectId);
        const banished = p.cards(arcaneBlast, { zone: "banishment" }).map((c) => c.objectId);
        const command = { move: "activate-card", cardId: source.objectId } as const;
        const before = structuredClone(game.state);
        const preview = previewGrandArchiveCardActivation(game.program, game.state, {
          playerId: p.id,
          expectedStateVersion: game.state.stateVersion,
          command,
        });
        if (count < 6) {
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
        expect(preview.status, JSON.stringify(preview)).toBe("incomplete");
        expect(preview.paymentSteps.at(-1)).toMatchObject({
          kind: "memory-payment",
          amount: 1,
          status: "missing",
        });
        const ready = previewGrandArchiveCardActivation(game.program, game.state, {
          playerId: p.id,
          expectedStateVersion: game.state.stateVersion,
          command,
          confirmedMemoryAmount: 1,
        });
        expect(ready.status, JSON.stringify(ready)).toBe("ready");
        expect(game.state).toEqual(before);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          current.player(actor).execute(command);
          expect(current.state.objects[memoryIds[0]!]!.zone).toBe("banishment");
          expect(current.state.objects[source.objectId]?.zone).toBe("effects-stack");
          for (const id of banished) expect(current.state.objects[id]?.zone).toBe("banishment");
          passEffectsStack(current);
          expect(current.state.objects[source.objectId]?.zone).toBe("field");
          expect(current.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        }
        expect(copy.state).toEqual(game.state);
      });
  it("does not waive printed memory cost", () => {
    const { game, p, source } = fixture("p1", true, "material-deck", 6, false, 0),
      before = structuredClone(game.state);
    expect(() => p.activate(source)).toThrow();
    expect(game.state).toEqual(before);
  });
  it("requires Lorraine even with enough Arcane cards", () => {
    const { game, p, source } = fixture("p1", false, "material-deck"),
      before = structuredClone(game.state);
    expect(() => p.activate(source)).toThrow();
    expect(game.state).toEqual(before);
  });
  for (const lorraine of [false, true])
    it(`ordinary materialization enters awake without the condition, Lorraine=${lorraine}`, () => {
      const { game, p, source } = fixture("p1", lorraine, "material-deck", 0, true);
      p.execute({ move: "materialize", cardId: source.objectId });
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]?.zone).toBe("field");
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(false);
      expect(p.zone("memory")).toHaveLength(0);
    });
  it("preserves slow timing and source ownership", () => {
    const { game, p, q, source, opponent } = fixture("p1", true, "material-deck");
    advanceToMain(game, opponent);
    const before = structuredClone(game.state);
    expect(() => q.activate(source)).toThrow();
    expect(game.state).toEqual(before);
    q.pass();
    const timing = structuredClone(game.state);
    expect(() => p.activate(source)).toThrow();
    expect(game.state).toEqual(timing);
  });
});
/** @covers FjklZcbjPV-a2 */
describe("Capacitance X Psycho — unpreventable non-combat damage", () => {
  for (const actor of ["p1", "p2"])
    for (const lorraine of [false, true])
      for (const origin of ["effects-stack", "graveyard", "banishment"] as const)
        it(`${actor}, Lorraine=${lorraine}, damage source=${origin}`, () => {
          const { game, p, hero } = fixture(actor, lorraine);
          p.activate(swervingSpring, {
            targets: { "target-1": [hero.objectId] },
            reservePayment: pay(game, actor, 2),
          });
          settle(game);
          if (origin === "effects-stack")
            p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
              targets: { "target-1": [hero.objectId] },
              reservePayment: pay(game, actor, 4),
            });
          else if (origin === "graveyard")
            p.activateAbility(bottledForgelight, "g616r0zadf-a3", {
              targets: { "target-1": [hero.objectId] },
            });
          else
            p.activateAbility(poisonedDagger, "0D6AfZyKXh-a2", {
              targets: { "target-1": [hero.objectId] },
            });
          expect(game.markedDamage(hero.objectId)).toBe(0);
          if (origin !== "effects-stack")
            expect(
              game.state.objects[
                p.card(origin === "graveyard" ? bottledForgelight : poisonedDagger).objectId
              ]!.zone,
            ).toBe(origin);
          const copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            settle(current);
            expect(current.markedDamage(hero.objectId)).toBe(lorraine ? 2 : 0);
          }
          expect(copy.state).toEqual(game.state);
        });
});

/** @covers FjklZcbjPV-a3 */
describe("Capacitance X Psycho — awake, controlled, exactly-one non-combat damage", () => {
  for (const actor of ["p1", "p2"])
    for (const mode of ["awake", "rested", "graveyard"] as const)
      it(`${actor}: ${mode} at damage resolution`, () => {
        const { game, p, source, hero } = fixture(
          actor,
          true,
          mode === "awake" ? "field" : mode === "rested" ? "material-deck" : "graveyard",
        );
        if (mode === "rested") {
          p.activate(source);
          passEffectsStack(game);
          expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        }
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          const owner = current.player(actor);
          owner.activate(owner.cards(fireball, { zone: "hand" })[0]!, {
            targets: { "target-1": [hero.objectId] },
            reservePayment: pay(current, actor, 4),
          });
          settle(current);
          expect(current.markedDamage(hero.objectId)).toBe(mode === "awake" ? 2 : 1);
          owner.activate(sparkAlight, {
            targets: { "target-1": [hero.objectId] },
            reservePayment: pay(current, actor, 2),
          });
          settle(current);
          expect(current.markedDamage(hero.objectId)).toBe(mode === "awake" ? 4 : 3);
        }
        expect(copy.state).toEqual(game.state);
      });
  it("works without Lorraine and stops when the weapon leaves", () => {
    const { game, p, source, hero } = fixture("p1", false);
    p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
      targets: { "target-1": [hero.objectId] },
      reservePayment: pay(game, "p1", 4),
    });
    settle(game);
    expect(game.markedDamage(hero.objectId)).toBe(2);
    p.activate(crimsonRupture, {
      targets: { "target-1": [source.objectId] },
      reservePayment: pay(game, "p1", 3),
    });
    settle(game);
    expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
    p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
      targets: { "target-1": [hero.objectId] },
      reservePayment: pay(game, "p1", 4),
    });
    settle(game);
    expect(game.markedDamage(hero.objectId)).toBe(3);
  });
  it("starts amplifying when a specially activated weapon wakes next turn", () => {
    const { game, p, source, hero } = fixture("p1", true, "material-deck");
    p.activate(source);
    passEffectsStack(game);
    const turn = game.state.turn.number;
    advanceToMain(game, "p1", turn);
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(false);
    p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
      targets: { "target-1": [hero.objectId] },
      reservePayment: pay(game, "p1", 4),
    });
    settle(game);
    expect(game.markedDamage(hero.objectId)).toBe(2);
  });
  it("does not amplify an opposing source or make that source unpreventable", () => {
    const { game, p, q, hero } = fixture();
    p.activate(swervingSpring, {
      targets: { "target-1": [hero.objectId] },
      reservePayment: pay(game, "p1", 2),
    });
    settle(game);
    p.pass();
    q.activateAbility(poisonedDagger, "0D6AfZyKXh-a2", {
      targets: { "target-1": [hero.objectId] },
    });
    settle(game);
    expect(game.markedDamage(hero.objectId)).toBe(0);
    advanceToMain(game, "p2");
    q.activate(q.cards(fireball, { zone: "hand" })[0]!, {
      targets: { "target-1": [hero.objectId] },
      reservePayment: pay(game, "p2", 4),
    });
    settle(game);
    expect(game.markedDamage(hero.objectId)).toBe(1);
  });
  it("does not amplify combat or bypass combat prevention", () => {
    const { game, p, q, hero, foe, source } = fixture();
    p.pass();
    q.activate(swervingSpring, {
      targets: { "target-1": [foe.objectId] },
      reservePayment: pay(game, "p2", 2),
    });
    settle(game);
    p.declareAttack(hero, foe, { weaponIds: [source.objectId] });
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(foe.objectId)).toBe(0);
    expect(game.state.objects[source.objectId]!.counters.durability).toBe(1);
    advanceToMain(game, "p1", game.state.turn.number);
    p.declareAttack(hero, foe, { weaponIds: [source.objectId] });
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(foe.objectId)).toBe(2);
  });
});
