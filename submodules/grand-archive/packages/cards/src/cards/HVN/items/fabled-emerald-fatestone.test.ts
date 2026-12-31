import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { whirlwindThreads } from "../actions/whirlwind-threads.ts";
import { describe, it, expect } from "vitest";
import { proveKeywordGroup } from "../../../testing/keyword-group.ts";
import { fabledEmeraldFatestone } from "./fabled-emerald-fatestone.ts";
import {
  proveFatestoneTransform,
  transformFabled,
  proveFatestoneTransformPayment,
} from "../../../testing/fatestone-transform.ts";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  spiritOfWind,
  guoJiaChosenDisciple,
  silvieWildsWhisperer,
  woodlandSquirrels,
  trainingSword,
  jewelOfEnlightenment,
  idleThoughts,
  scatteringGusts,
} from "../../../index.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";

/** @covers jz7odeqku4-a1 */
describe("Fabled Emerald Fatestone — printed keywords (jz7odeqku4-a1)", () => {
  proveKeywordGroup({
    card: fabledEmeraldFatestone,
    keywords: [{ name: "immortality" }, { name: "spellshroud" }],
  });
});

/** @covers r1sc1xaf9l-a1 */
describe("Fatestone — transformed keywords", () => {
  proveFatestoneTransform({
    card: fabledEmeraldFatestone,
    counters: 8,
    keywords: [{ name: "spellshroud" }, { name: "vigor" }],
  });
});

/** @covers jz7odeqku4-a4 */
describe("fabledEmeraldFatestone transform payment", () =>
  proveFatestoneTransformPayment(fabledEmeraldFatestone, 8));

function restoreEmerald(game: GrandArchiveTestEngine) {
  return GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
}
function emeraldFixture(actor: string, bonus = true, onField = true) {
  const other = actor === "p1" ? "p2" : "p1";
  const zones = {
    field: [
      woodlandSquirrels,
      woodlandSquirrels,
      trainingSword,
      jewelOfEnlightenment,
      ...(onField ? [fabledEmeraldFatestone] : []),
    ],
    banishment: onField ? [] : [fabledEmeraldFatestone],
    hand: [scatteringGusts, ...Array.from({ length: 10 }, () => idleThoughts)],
    "main-deck": Array.from({ length: 12 }, () => woodlandSquirrels),
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: actor,
      champion: spiritOfWind,
      lineage: bonus ? [guoJiaChosenDisciple] : [silvieWildsWhisperer],
      zones,
    },
    playerTwo: { id: other, champion: spiritOfWind, lineage: [guoJiaChosenDisciple], zones },
  });
  return { game, actor, other };
}
/** @covers jz7odeqku4-a2 */
/** @covers jz7odeqku4-a3 */
for (const actor of ["p1", "p2"]) {
  for (const target of [woodlandSquirrels, trainingSword, jewelOfEnlightenment]) {
    for (const own of [false, true]) {
      it(`${actor}: Emerald suppresses ${own ? "own" : "opponent"} ${target.slug}, costs four and is once per source`, () => {
        const f = emeraldFixture(actor);
        const p = f.game.player(actor),
          q = f.game.player(f.other);
        const source = p.card(fabledEmeraldFatestone).objectId;
        const targetId = (own ? p : q).cards(target, { zone: "field" })[0]!.objectId;
        const payment = p
          .cards(idleThoughts, { zone: "hand" })
          .slice(0, 4)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const before = f.game.state;
        for (const invalid of [
          source,
          p.card(spiritOfWind).objectId,
          q.card(fabledEmeraldFatestone).objectId,
        ]) {
          expect(() =>
            p.activateAbility(fabledEmeraldFatestone, "jz7odeqku4-a2", {
              reservePayment: payment,
              targets: { "target-1": [invalid] },
            }),
          ).toThrow();
          expect(f.game.state).toEqual(before);
        }
        expect(() =>
          p.activateAbility(fabledEmeraldFatestone, "jz7odeqku4-a2", {
            reservePayment: payment.slice(0, 3),
            targets: { "target-1": [targetId] },
          }),
        ).toThrow();
        expect(f.game.state).toEqual(before);
        p.activateAbility(fabledEmeraldFatestone, "jz7odeqku4-a2", {
          reservePayment: payment,
          targets: { "target-1": [targetId] },
        });
        expect(f.game.state.objects[source]!.states.has("rested")).toBe(true);
        expect(f.game.player(actor).zone("memory")).toHaveLength(4);
        expect(f.game.state.objects[targetId]!.zone).toBe("field");
        expect(
          f.game.state.objects[p.card(spiritOfWind).objectId]!.counters["named:quest"] ?? 0,
        ).toBe(0);
        f.game = restoreEmerald(f.game);
        passEffectsStack(f.game);
        expect(f.game.state.objects[targetId]!.zone).toBe("banishment");
        expect(f.game.state.objects[p.card(spiritOfWind).objectId]!.counters["named:quest"]).toBe(
          1,
        );
        expect(
          f.game.state.objects[q.card(spiritOfWind).objectId]!.counters["named:quest"] ?? 0,
        ).toBe(0);
        const turn = f.game.state.turn.number;
        advanceToMain(f.game, actor, turn, true);
        expect(f.game.state.objects[targetId]!.zone).toBe("field");
        expect(f.game.state.objects[targetId]!.controllerId).toBe(own ? actor : f.other);
        expect(f.game.state.objects[source]!.states.has("rested")).toBe(false);
        const fresh = f.game.player(actor);
        expect(() =>
          fresh.activateAbility(fabledEmeraldFatestone, "jz7odeqku4-a2", {
            reservePayment: fresh
              .cards(idleThoughts, { zone: "hand" })
              .slice(0, 4)
              .map((c) => ({ kind: "card", cardId: c.objectId })),
            targets: { "target-1": [targetId] },
          }),
        ).toThrow("Activated ability usage limit has been reached");
      });
    }
  }
  it(`${actor}: Emerald's activated ability requires Guo Jia`, () => {
    const f = emeraldFixture(actor, false),
      p = f.game.player(actor);
    const before = f.game.state;
    expect(() =>
      p.activateAbility(fabledEmeraldFatestone, "jz7odeqku4-a2", {
        targets: { "target-1": [p.card(jewelOfEnlightenment).objectId] },
        reservePayment: p
          .cards(idleThoughts, { zone: "hand" })
          .slice(0, 4)
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      }),
    ).toThrow();
    expect(f.game.state).toEqual(before);
  });
  for (const bonus of [false, true])
    for (const count of [0, 1, 2])
      for (const onField of [false, true]) {
        it(`${actor}: suppress trigger counts each object, bonus=${bonus}, count=${count}, field=${onField}`, () => {
          const f = emeraldFixture(actor, bonus, onField),
            p = f.game.player(actor),
            q = f.game.player(f.other);
          const targets = q
            .cards(woodlandSquirrels, { zone: "field" })
            .slice(0, count)
            .map((c) => c.objectId);
          p.activate(scatteringGusts, {
            targets: { "target-allies": targets },
            reservePayment: p
              .cards(idleThoughts, { zone: "hand" })
              .slice(0, 4)
              .map((c) => ({ kind: "card", cardId: c.objectId })),
          });
          expect(
            f.game.state.objects[p.card(spiritOfWind).objectId]!.counters["named:quest"] ?? 0,
          ).toBe(0);
          f.game = restoreEmerald(f.game);
          for (let n = 0; n < 20; n++) {
            if (f.game.state.decision?.kind === "order-triggered-abilities")
              answerDecision(
                f.game,
                "order-triggered-abilities",
                f.game.state.decision.pendingTriggerIds,
              );
            passEffectsStack(f.game);
            if (!f.game.state.stack.length && !f.game.state.decision) break;
          }
          expect(
            f.game.state.objects[p.card(spiritOfWind).objectId]!.counters["named:quest"] ?? 0,
          ).toBe(bonus && onField ? count : 0);
          expect(
            f.game.state.objects[q.card(spiritOfWind).objectId]!.counters["named:quest"] ?? 0,
          ).toBe(0);
          for (const id of targets) expect(f.game.state.objects[id]!.zone).toBe("banishment");
          advanceToMain(f.game, f.other, -1, true);
          for (const id of targets) expect(f.game.state.objects[id]!.zone).toBe("field");
          expect(
            f.game.state.objects[p.card(spiritOfWind).objectId]!.counters["named:quest"] ?? 0,
          ).toBe(bonus && onField ? count : 0);
        });
      }
}

/** @covers r1sc1xaf9l-a2 */
/** @covers r1sc1xaf9l-a3 */
for (const name of ["Guo Jia", "Other"])
  for (const beastFirst of [true, false])
    it(`discounts the first Animal or Beast each turn and removes Pride only from friendly Beasts, ${name}, Beast first=${beastFirst}`, () => {
      const fixture = cardScenario(fabledEmeraldFatestone, {
        name,
        reserve: 21,
        zones: {
          field: [fabledEmeraldFatestone],
          hand: [...copies(8, whirlwindThreads), grayWolf, giantTortoise, blitzMage, giantTortoise],
          "main-deck": copies(6),
        },
        opponent: { field: [grayWolf], "main-deck": copies(6) },
      });
      const { game, p, q, object, activateFor } = fixture;
      transformFabled(fixture, fabledEmeraldFatestone, 8);
      const named = name === "Guo Jia";
      activateFor(blitzMage, 3);
      passEffectsStack(game);
      const wolf = p.card(grayWolf),
        [first, second] = p.cards(giantTortoise);
      activateFor(beastFirst ? wolf : first!, (beastFirst ? 2 : 4) - (named ? 2 : 0));
      passEffectsStack(game);
      activateFor(beastFirst ? first! : wolf, beastFirst ? 4 : 2);
      passEffectsStack(game);
      const pride = (ref: typeof wolf) =>
        grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
          (k) => k.name === "pride",
        );
      expect(pride(wolf)).toBe(!named);
      expect(pride(q.card(grayWolf))).toBe(true);
      advanceToMain(game, p.id, game.state.turn.number);
      activateFor(second!, named ? 2 : 4);
      passEffectsStack(game);
      const attack = () => p.declareAttack(wolf, q.zone("field")[0]!);
      if (!named) expect(attack).toThrow();
      else {
        attack();
        game.resolveCombatWithoutRetaliation();
        expect(object(q.zone("field")[0]!).damage).toBe(2);
      }
    });
