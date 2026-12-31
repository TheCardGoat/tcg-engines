import { describe } from "vitest";

import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { ceruleanDecree } from "./cerulean-decree.ts";

/** @covers ipl6gt7lh9-a1 */
describe("Cerulean Decree — Imbue keyword", () => {
  proveImbueKeyword({
    card: ceruleanDecree,
    cost: { kind: "reserve", amount: 3 },
    threshold: 3,
    requirement: "source-elements",
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { enragedBoars } from "../../DOA/allies/enraged-boars.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { secondWind } from "../../DOA/actions/second-wind.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { cheshireCatImpishGrin } from "../../P26/allies/cheshire-cat-impish-grin.ts";
import { savageSlash } from "../../P26/attacks/savage-slash.ts";
import { potionOfHealing } from "../../ALC/items/potion-of-healing.ts";

function fixture(first = "p1", level = 0, poor?: number) {
  const champion = enableAllTestElements(
    grantTestChampionLevel(
      createClassBonusTestChampion(ceruleanDecree, false, "activation-discount"),
      level,
    ),
  );
  const zones = () => ({
    field: [
      giantTortoise,
      enragedBoars,
      woodlandSquirrels,
      trainingSword,
      cheshireCatImpishGrin,
      potionOfHealing,
    ],
    hand: [
      ...Array.from({ length: 4 }, () => ceruleanDecree),
      fireball,
      secondWind,
      reclaim,
      savageSlash,
      ...Array.from({ length: 12 }, () => woodlandSquirrels),
    ],
    "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
  });
  const other = zones();
  if (poor !== undefined)
    other.hand = [fireball, ...Array.from({ length: 4 + poor }, () => woodlandSquirrels)];
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: first === "p1" ? "playerOne" : "playerTwo",
    playerOne: { id: "p1", champion, zones: zones() },
    playerTwo: { id: "p2", champion, zones: other },
  });
  return { game, champion };
}
function pay(game: GrandArchiveTestEngine, actor: string, count: number) {
  return game
    .player(actor)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, count)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function opportunity(game: GrandArchiveTestEngine, actor: string) {
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Expected Opportunity, found ${wait.kind}`);
  if (wait.playerId !== actor) game.player(wait.playerId).pass();
}
function power(
  game: GrandArchiveTestEngine,
  id: ReturnType<GrandArchiveTestEngine["card"]>["objectId"],
) {
  const object = game.state.objects[id]!;
  return deriveGrandArchiveNumericProperty(object, "power", {
    program: game.program,
    state: game.state,
    controllerId: object.controllerId,
    bindings: {},
  });
}
function play(
  game: GrandArchiveTestEngine,
  modeIds: string[],
  targets: NonNullable<
    Parameters<ReturnType<GrandArchiveTestEngine["player"]>["activate"]>[1]
  >["targets"] = {},
) {
  opportunity(game, "p1");
  const p = game.player("p1"),
    source = p.cards(ceruleanDecree, { zone: "hand" })[0]!;
  p.activate(source, {
    modeIds,
    targets,
    revealForImbue: modeIds.length === 2,
    reservePayment:
      modeIds.length === 2
        ? p
            .cards(ceruleanDecree, { zone: "hand" })
            .slice(1, 4)
            .map((c) => ({ kind: "card", cardId: c.objectId }))
        : pay(game, "p1", 3),
  });
  return source.objectId;
}
/** @covers ipl6gt7lh9-a2 */
describe("Cerulean Decree — unless-paid, attack-only power and memory draw", () => {
  for (const actor of ["p1", "p2"])
    for (const accept of [false, true])
      for (const extra of [undefined, "mode-2", "mode-3"])
        it(`taxes ${actor}'s activation, paid=${accept}, second mode=${extra ?? "none"}`, () => {
          const { game, champion } = fixture(actor),
            caster = game.player(actor),
            victim = game.player(actor === "p1" ? "p2" : "p1"),
            pending = caster.card(fireball).objectId;
          caster.activate(fireball, {
            reservePayment: pay(game, actor, 4),
            targets: { "target-1": [victim.card(champion).objectId] },
          });
          const stackId = game.state.stack.at(-1)!.id,
            unit = game.player("p2").card(giantTortoise).objectId,
            drawn = game.player("p1").zone("main-deck")[0]!.objectId;
          const source = play(game, extra ? [extra, "mode-1"] : ["mode-1"], {
            "target-stack-item": [stackId],
            ...(extra === "mode-2" ? { "target-1": [unit] } : {}),
          });
          const memory = game.player(actor).zone("memory").length;
          passEffectsStack(game);
          expect(game.state.decision).toMatchObject({
            kind: "resolve-effect-payment",
            playerId: actor,
          });
          expect(game.state.objects[drawn]?.zone).toBe("main-deck");
          const copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            const decision = current.state.decision!,
              before = structuredClone(current.state),
              valid = { reservePayment: pay(current, actor, 2) };
            expect(() =>
              current.player(victim.id).execute({
                move: "answer-decision",
                decisionId: decision.id,
                stateVersion: decision.stateVersion,
                answer: valid,
              }),
            ).toThrow();
            expect(current.state).toEqual(before);
            for (const reservePayment of [
              [],
              pay(current, actor, 1),
              pay(current, actor, 3),
              [pay(current, actor, 1)[0]!, pay(current, actor, 1)[0]!],
              pay(current, victim.id, 2),
            ]) {
              expect(() =>
                answerDecision(current, "resolve-effect-payment", { reservePayment }),
              ).toThrow();
              expect(current.state).toEqual(before);
            }
            const command = {
              move: "answer-decision" as const,
              decisionId: decision.id,
              stateVersion: decision.stateVersion,
              answer: accept ? valid : false,
            };
            current.player(actor).execute(command);
            passEffectsStack(current);
            expect(current.markedDamage(current.player(victim.id).card(champion).objectId)).toBe(
              accept ? 1 : 0,
            );
            expect(current.state.objects[pending]?.zone).toBe("graveyard");
            expect(current.state.objects[source]?.zone).toBe("graveyard");
            expect(current.state.objects[drawn]?.zone).toBe(
              extra === "mode-3" ? "memory" : "main-deck",
            );
            expect(current.player(actor).zone("memory")).toHaveLength(
              memory + (accept ? 2 : 0) + (extra === "mode-3" && actor === "p1" ? 1 : 0),
            );
            expect(current.state.decision).toBeNull();
            const after = structuredClone(current.state);
            expect(() => current.player(actor).execute(command)).toThrow();
            expect(current.state).toEqual(after);
          }
          expect(copy.state).toEqual(game.state);
        });
  for (const available of [0, 1])
    it(`cannot pay two with only ${available} hand cards and still draws after negating`, () => {
      const { game, champion } = fixture("p2", 0, available),
        q = game.player("p2");
      q.activate(fireball, {
        reservePayment: pay(game, "p2", 4),
        targets: { "target-1": [game.player("p1").card(champion).objectId] },
      });
      play(game, ["mode-1", "mode-3"], { "target-stack-item": [game.state.stack.at(-1)!.id] });
      passEffectsStack(game);
      if (game.state.decision?.kind === "resolve-effect-payment") {
        const before = structuredClone(game.state);
        expect(() =>
          answerDecision(game, "resolve-effect-payment", { reservePayment: pay(game, "p2", 2) }),
        ).toThrow();
        expect(game.state).toEqual(before);
        answerDecision(game, "resolve-effect-payment", false);
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
      expect(game.markedDamage(game.player("p1").card(champion).objectId)).toBe(0);
      expect(q.zone("memory")).toHaveLength(4);
      expect(game.player("p1").zone("memory")).toHaveLength(4);
    });
  for (const target of ["squirrel", "boar", "champion"] as const)
    for (const during of [false, true])
      it(`reduces ${target}'s current and later attacks without changing its power, during=${during}`, () => {
        const { game, champion } = fixture("p2", 5),
          p = game.player("p1"),
          q = game.player("p2"),
          attacker = q.card(
            target === "champion" ? champion : target === "boar" ? enragedBoars : woodlandSquirrels,
            { zone: "field" },
          ),
          defender = p.card(champion);
        const attack = (current: GrandArchiveTestEngine) =>
          current
            .player("p2")
            .declareAttack(
              attacker,
              defender,
              target === "champion"
                ? { weaponIds: [current.player("p2").card(trainingSword).objectId] }
                : {},
            );
        const base = power(game, attacker.objectId);
        if (during) attack(game);
        play(game, ["mode-2"], { "target-1": [attacker.objectId] });
        passEffectsStack(game);
        expect(power(game, attacker.objectId)).toBe(base);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          if (target === "champion" && !during) {
            // Attack 1.c. The sword no longer provides a positive attack.
            // A declaration made before the reduction can still resolve.
            const before = current.state;
            expect(() => attack(current)).toThrow(/cannot declare an attack/iu);
            expect(current.state).toBe(before);
          } else {
            if (!during) attack(current);
            current.resolveCombatWithoutRetaliation();
          }
          const damage = target === "boar" ? 1 : 0;
          expect(current.markedDamage(defender.objectId)).toBe(damage);
          if (target !== "champion") {
            current.player("p2").activate(secondWind, {
              reservePayment: pay(current, "p2", 3),
              targets: { "target-1": [attacker.objectId] },
            });
            passEffectsStack(current);
            attack(current);
            current.resolveCombatWithoutRetaliation();
            expect(current.markedDamage(defender.objectId)).toBe(damage * 2);
          }
          advanceToMain(current, "p2", current.state.turn.number);
          attack(current);
          current.resolveCombatWithoutRetaliation();
          expect(current.markedDamage(defender.objectId)).toBe(
            damage * 2 + (target === "boar" ? 4 : 1),
          );
        }
        expect(copy.state).toEqual(game.state);
      });
  for (const card of [giantTortoise, enragedBoars])
    it(`does not reduce ${card.slug}'s retaliation`, () => {
      const { game } = fixture("p2", 5),
        p = game.player("p1"),
        q = game.player("p2"),
        defender = p.card(card),
        attacker = q.card(giantTortoise);
      play(game, ["mode-2"], { "target-1": [defender.objectId] });
      passEffectsStack(game);
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        current.player("p2").declareAttack(attacker, defender);
        for (let step = 0; current.state.combat && step < 64; step++) {
          if (current.state.decision?.kind === "choose-retaliators")
            answerDecision(current, "choose-retaliators", [defender.objectId]);
          else {
            const wait = current.waitState();
            if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
            current.player(wait.playerId).pass();
          }
        }
        expect(current.state.combat).toBeNull();
        expect(current.markedDamage(attacker.objectId)).toBe(card === enragedBoars ? 4 : 1);
        expect(current.markedDamage(defender.objectId)).toBe(1);
      }
      expect(copy.state).toEqual(game.state);
    });
  for (const modes of [
    ["mode-1"],
    ["mode-2"],
    ["mode-3"],
    ["mode-1", "mode-2"],
    ["mode-1", "mode-3"],
    ["mode-2", "mode-3"],
  ])
    it(`omitted optional targets complete ${modes.join(" + ")}`, () => {
      const { game } = fixture(),
        p = game.player("p1"),
        top = p.zone("main-deck")[0]!.objectId,
        source = play(game, modes, {
          ...(modes.includes("mode-1") ? { "target-stack-item": [] } : {}),
          ...(modes.includes("mode-2") ? { "target-1": [] } : {}),
        });
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        passEffectsStack(current);
        expect(current.state.decision).toBeNull();
        expect(current.state.stack).toHaveLength(0);
        expect(current.state.objects[source]?.zone).toBe("graveyard");
        expect(current.state.objects[top]?.zone).toBe(
          modes.includes("mode-3") ? "memory" : "main-deck",
        );
      }
      expect(copy.state).toEqual(game.state);
    });
  it("an optional unit returning to hand does not stop drawing into memory", () => {
    const { game } = fixture(),
      p = game.player("p1"),
      q = game.player("p2"),
      target = q.card(giantTortoise).objectId,
      drawn = p.zone("main-deck")[0]!.objectId;
    const source = play(game, ["mode-2", "mode-3"], { "target-1": [target] });
    opportunity(game, "p2");
    q.activate(reclaim, { reservePayment: pay(game, "p2", 2), targets: { "target-1": [target] } });
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(current.state.objects[target]?.zone).toBe("hand");
      expect(current.state.objects[drawn]?.zone).toBe("memory");
      expect(current.state.objects[source]?.zone).toBe("graveyard");
    }
    expect(copy.state).toEqual(game.state);
  });
});

describe("Cerulean Decree — declaration boundaries", () => {
  it("rejects attack cards and activated abilities as negate targets", () => {
    for (const kind of ["attack", "ability"]) {
      const { game, champion } = fixture("p2"),
        q = game.player("p2"),
        p = game.player("p1");
      if (kind === "attack")
        q.activate(savageSlash, {
          attackAttackerId: q.card(champion).objectId,
          reservePayment: pay(game, "p2", 2),
        });
      else q.activateAbility(potionOfHealing, "qtb31x97n2-a2");
      const target = game.state.stack.at(-1)!.id;
      opportunity(game, "p1");
      const before = structuredClone(game.state);
      expect(() =>
        p.activate(p.cards(ceruleanDecree, { zone: "hand" })[0]!, {
          modeIds: ["mode-1"],
          reservePayment: pay(game, "p1", 3),
          targets: { "target-stack-item": [target] },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
  });
  it("rejects non-units, private-zone cards, too many targets and either player's Spellshroud", () => {
    const { game } = fixture(),
      p = game.player("p1"),
      q = game.player("p2"),
      before = structuredClone(game.state);
    for (const ids of [
      [q.card(trainingSword).objectId],
      [q.card(potionOfHealing).objectId],
      [p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId],
      [p.card(giantTortoise).objectId, q.card(giantTortoise).objectId],
      [p.card(cheshireCatImpishGrin).objectId],
      [q.card(cheshireCatImpishGrin).objectId],
    ]) {
      expect(() =>
        p.activate(p.cards(ceruleanDecree, { zone: "hand" })[0]!, {
          modeIds: ["mode-2"],
          reservePayment: pay(game, "p1", 3),
          targets: { "target-1": ids },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
  });
  for (const matching of [0, 2, 3])
    for (const reveal of [false, true])
      it(`requires exactly the modes allowed by matching=${matching}, revealed=${reveal}`, () => {
        const { game } = fixture(),
          p = game.player("p1"),
          source = p.cards(ceruleanDecree, { zone: "hand" })[0]!,
          imbued = matching === 3 && reveal;
        const reservePayment = [
            ...p
              .cards(ceruleanDecree, { zone: "hand" })
              .slice(1, matching + 1)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
            ...pay(game, "p1", 3 - matching),
          ],
          before = structuredClone(game.state);
        for (const modeIds of [
          [],
          ["unknown"],
          ["mode-3", "mode-3"],
          ["mode-1", "mode-2", "mode-3"],
          imbued ? ["mode-3"] : ["mode-2", "mode-3"],
        ]) {
          expect(() =>
            p.activate(source, { modeIds, reservePayment, revealForImbue: reveal }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        p.activate(source, {
          modeIds: imbued ? ["mode-2", "mode-3"] : ["mode-3"],
          reservePayment,
          revealForImbue: reveal,
        });
        expect(game.state.stack.at(-1)?.activationStates.includes("imbued")).toBe(imbued);
        passEffectsStack(game);
        expect(game.state.objects[source.objectId]?.zone).toBe("graveyard");
        expect(game.player("p1").zone("memory")).toHaveLength(4);
      });
});
