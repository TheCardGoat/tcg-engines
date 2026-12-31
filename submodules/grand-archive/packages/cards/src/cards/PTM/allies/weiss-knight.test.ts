import { describe, expect, it } from "vitest";
import {
  grandArchiveObjectActiveKeywords,
  GrandArchiveTestEngine,
} from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { proveCommandedWill } from "../../../testing/commanded-will.ts";
import {
  advanceToMain,
  answerDecision,
  declareResolvedAttack,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { caretakerDrone } from "../../ALC/allies/caretaker-drone.ts";
import { hydroguardRetainer } from "../../AMB/allies/hydroguard-retainer.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { snowWhiteWeissQueen } from "../../DTR/allies/snow-white-weiss-queen.ts";
import { piquantShieldbearer } from "../../RDO/allies/piquant-shieldbearer.ts";
import { marchOn } from "../../SP4/attacks/march-on.ts";
import { weissKnight } from "./weiss-knight.ts";

/** @covers IBXLKkBUe1-a1 */
describe("weissKnight — Commanded Will", () => {
  proveCommandedWill(weissKnight, 1);
});

/** @covers IBXLKkBUe1-a2 */
it("becomes unblockable on a Chessman Command activation, ignores an awake taunter and loses the ability at end of turn", () => {
  const { game, p, q, object, pay } = cardScenario(weissKnight, {
    reserve: 1,
    zones: { field: [weissKnight], hand: [marchOn] },
    opponent: { field: [hydroguardRetainer], "main-deck": copies(2) },
  });
  const knight = p.card(weissKnight),
    foe = q.zone("field")[0]!,
    unblockable = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(knight)).some(
        (k) => k.name === "unblockable",
      );
  expect(() => p.declareAttack(knight, foe)).toThrow();
  expect(unblockable()).toBe(false);
  p.activate(marchOn, { attackAttackerId: knight.objectId, reservePayment: pay(1) });
  passEffectsStack(game);
  expect(unblockable()).toBe(true);
  declareResolvedAttack(game, knight.objectId, foe.objectId, "ignore Taunt");
  game.resolveCombatWithoutRetaliation();
  expect(object(foe).damage).toBe(3);
  advanceToMain(game, q.id);
  expect(unblockable()).toBe(false);
});

const command = entryConditionResponse("play-command", {
  kind: "choose",
  selection: {
    id: "attack",
    kind: "choice",
    declared: "resolution",
    chooser: "controller",
    count: { kind: "exactly", amount: 1 },
    candidates: {
      kind: "card",
      zones: ["banishment"],
      relationship: "zone-of",
      player: "controller",
    },
  },
  effect: { kind: "activate-card", subject: { kind: "bound", binding: "attack" } },
});

for (const actor of ["p1", "p2"])
  for (const pay of [false, true])
    for (const defense of [piquantShieldbearer, caretakerDrone]) {
      it(`${actor}: only a paid Chessman Command lets Weiss Knight bypass ${defense.slug} this turn (pay=${pay})`, () => {
        const champion = createClassBonusTestChampion(weissKnight, false, "activation-discount");
        const deck = [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels];
        let game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            id: actor,
            champion,
            zones: {
              hand: pay ? [command, woodlandSquirrels] : [command],
              field: [snowWhiteWeissQueen, weissKnight],
              banishment: [marchOn],
              "main-deck": deck,
            },
          },
          playerTwo: {
            id: actor === "p1" ? "p2" : "p1",
            champion,
            zones: { field: [weissKnight, defense], "main-deck": deck },
          },
        });
        let p = game.player(actor);
        const q = game.player(actor === "p1" ? "p2" : "p1"),
          target = q.card(champion),
          attacker = p.card(weissKnight),
          other = p.card(snowWhiteWeissQueen),
          blocker = q.card(defense),
          source = p.card(marchOn);
        if (defense === piquantShieldbearer)
          expect(() => p.declareAttack(attacker, target)).toThrow();
        p.activate(command);
        passEffectsStack(game);
        if (!pay) {
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
          expect(p.zone("banishment")).toEqual([source]);
          expect(game.state.objects[attacker.objectId]!.states.has("rested")).toBe(false);
          return;
        }
        answerDecision(game, "resolve-effect-choice", [source.objectId]);
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        const reservePayment = [
          { kind: "card", cardId: p.card(woodlandSquirrels, { zone: "hand" }).objectId },
        ];
        const before = game.state;
        expect(() =>
          answerDecision(game, "announce-effect-activation", {
            attackAttackerId: q.card(weissKnight).objectId,
            reservePayment,
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
        answerDecision(game, "announce-effect-activation", {
          attackAttackerId: attacker.objectId,
          reservePayment,
        });
        expect(game.state.objects[attacker.objectId]!.states.has("rested")).toBe(true);
        expect(game.state.objects[other.objectId]!.states.has("rested")).toBe(false);
        expect(
          game.state.stack.filter((i) => i.kind === "triggered-ability").map((i) => i.sourceId),
        ).toEqual([attacker.objectId]);
        passEffectsStack(game);
        declareResolvedAttack(game, attacker.objectId, target.objectId, "Knight ignores Taunt");
        if (defense === caretakerDrone) {
          expect(game.state.stack.some((i) => i.sourceId === blocker.objectId)).toBe(true);
          passEffectsStack(game);
          answerDecision(game, "resolve-optional-effect", true);
          passEffectsStack(game);
          expect(game.state.decision).toBeNull();
          expect(game.state.combat?.targetIds).toEqual([target.objectId]);
        }
        game.resolveCombatWithoutRetaliation();
        expect(game.markedDamage(target.objectId)).toBe(3);
        advanceToMain(game, p.id, game.state.turn.number);
        if (defense === piquantShieldbearer)
          expect(() => p.declareAttack(attacker, target)).toThrow();
        else {
          p.declareAttack(attacker, target);
          expect(game.state.stack.some((i) => i.sourceId === blocker.objectId)).toBe(true);
          passEffectsStack(game);
          answerDecision(game, "resolve-optional-effect", true);
          passEffectsStack(game);
          expect(game.state.combat?.targetIds).toEqual([blocker.objectId]);
        }
      });
    }
