import { expect, it } from "vitest";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import {
  ciaccoCerberusButcher,
  cocyteanRelic,
  crystalOfEmpowerment,
  grandCrusadersRing,
  hypothermicBiroid,
  imperialSeal,
  lorraineWanderingWarrior,
  mindfrost,
  powercell,
  prismaticBolt,
  risingAmplitude,
  sordelleUnmooredException,
  sordellesOptimization,
  spiritOfFire,
  spiritOfPurity,
  stiflingRefutation,
  woodlandSquirrels,
} from "./testing/review-set.ts";

for (const enabled of [false, true]) {
  it(`Prismatic Bolt checks all three elements on resolution, enabled=${enabled}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(prismaticBolt, {
      champion: spiritOfFire,
      reserve: 3,
      zones: { field: [imperialSeal], hand: [prismaticBolt] },
    });
    const hero = q.zone("field")[0]!;
    activateFor(prismaticBolt, 2, { targets: { "target-1": [hero.objectId] } });
    if (enabled) p.activateAbility(imperialSeal, "by8145w2u2-a2");
    passEffectsStack(game);
    expect(object(hero).damage).toBe(enabled ? 4 : 2);
  });
}
for (const priorAction of [false, true]) {
  it(`Rising Amplitude enforces its two different timing restrictions, prior=${priorAction}`, () => {
    const { game, p, pay, stat, activateFor } = cardScenario(risingAmplitude, {
      reserve: 6,
      zones: {
        hand: [risingAmplitude, prismaticBolt],
        "main-deck": copies(6),
      },
      opponent: { "main-deck": copies(6) },
    });
    const hero = p.zone("field")[0]!;
    const targets = { "target-1": [hero.objectId] };
    if (priorAction) {
      activateFor(prismaticBolt, 2, { targets });
      passEffectsStack(game);
      const before = game.state;
      expect(() => p.activate(risingAmplitude, { reservePayment: pay(2) })).toThrow();
      expect(game.state).toEqual(before);
      return;
    }
    activateFor(risingAmplitude, 2);
    passEffectsStack(game);
    expect(stat(hero, "level")).toBe(4);
    const before = game.state;
    expect(() => p.activate(prismaticBolt, { targets, reservePayment: pay(2) })).toThrow();
    expect(game.state).toEqual(before);
    p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
    passEffectsStack(game);
    expect(p.cards(woodlandSquirrels, { zone: "field" })).toHaveLength(1);
    advanceToMain(game, p.id, game.state.turn.number);
    expect(stat(hero, "level")).toBe(0);
    activateFor(prismaticBolt, 2, { targets });
    passEffectsStack(game);
  });
}
for (const opposing of [false, true]) {
  it(`Cocytean Relic adds three to an ordinary regalia ability, opposing=${opposing}`, () => {
    const { game, p, stat, pay } = cardScenario(cocyteanRelic, {
      reserve: 4,
      zones: {
        field: [crystalOfEmpowerment, grandCrusadersRing, ...(opposing ? [] : [cocyteanRelic])],
        "main-deck": copies(2),
      },
      opponent: { field: opposing ? [cocyteanRelic] : [] },
    });
    const hero = p.zone("field")[0]!;
    p.activateAbility(grandCrusadersRing, "2gv7DC0KID-a2");
    passEffectsStack(game);
    expect(p.zone("hand")).toHaveLength(5);
    for (const n of [0, 2, 4]) {
      const before = game.state;
      expect(() =>
        p.activateAbility(crystalOfEmpowerment, "dmfoA7jOjy-a1", { reservePayment: pay(n) }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    expect(
      p
        .legalCommands()
        .some(
          ({ command }) =>
            command.move === "activate-ability" &&
            command.abilityId === "dmfoA7jOjy-a1" &&
            command.reservePayment?.length === 3,
        ),
    ).toBe(true);
    p.activateAbility(crystalOfEmpowerment, "dmfoA7jOjy-a1", { reservePayment: pay(3) });
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(3);
    expect(stat(hero, "level")).toBe(2);
    if (!opposing) {
      p.activateAbility(cocyteanRelic, "4uXTAYUlqI-a2");
      passEffectsStack(game);
      expect(p.cards(cocyteanRelic, { zone: "field" })).toHaveLength(0);
    }
  });
}
for (const basic of [true, false]) {
  it(`Ciacco checks the Spirit under a matching champion, basic=${basic}`, () => {
    const { game, p, object, activateFor } = cardScenario(ciaccoCerberusButcher, {
      champion: basic ? spiritOfFire : spiritOfPurity,
      lineage: [lorraineWanderingWarrior],
      reserve: 4,
      zones: { hand: [ciaccoCerberusButcher] },
    });
    activateFor(ciaccoCerberusButcher, 3);
    passEffectsStack(game);
    expect(object(p.card(ciaccoCerberusButcher)).counters.buff ?? 0).toBe(basic ? 0 : 1);
  });
}
for (const target of [true, false]) {
  it(`Stifling Refutation permits zero targets and suppresses only selected On Enter triggers, target=${target}`, () => {
    const { p, game, object, activateFor } = cardScenario(ciaccoCerberusButcher, {
      reserve: 6,
      zones: { hand: [ciaccoCerberusButcher, stiflingRefutation] },
    });
    activateFor(ciaccoCerberusButcher, 3);
    p.pass();
    game.player("player-two").pass();
    const card = p.card(ciaccoCerberusButcher, { zone: "field" });
    expect(game.state.stack.map((item) => item.kind)).toEqual(["triggered-ability"]);
    activateFor(stiflingRefutation, 2, { targets: { "target-1": target ? [card.objectId] : [] } });
    passEffectsStack(game);
    expect(object(card).counters.buff ?? 0).toBe(target ? 0 : 1);
  });
}
for (const sordelle of [false, true]) {
  it(`Optimization silences both new Powercells only while it is active, Sordelle=${sordelle}`, () => {
    const remove = entryConditionResponse("end-optimization", {
      kind: "destroy",
      subject: {
        kind: "each",
        collection: {
          player: "controller",
          zones: ["field"],
          filter: { kind: "type", oneOf: ["PHANTASIA"] },
        },
      },
    });
    const { p, game, activateFor, pay, stat } = cardScenario(sordellesOptimization, {
      definitions: [powercell],
      reserve: 4,
      zones: {
        field: [hypothermicBiroid, ...(sordelle ? [sordelleUnmooredException] : [])],
        hand: [sordellesOptimization, remove],
        "main-deck": copies(4),
      },
    });
    activateFor(sordellesOptimization, 2);
    passEffectsStack(game);
    const cells = p.cards(powercell, { zone: "field" });
    expect(cells).toHaveLength(2);
    expect(p.zone("memory")).toHaveLength(sordelle ? 3 : 2);
    const ally = p.card(hypothermicBiroid);
    const options = { targets: { "target-1": [ally.objectId] }, reservePayment: pay(1) };
    for (const cell of cells)
      expect(() => p.activateAbility(cell, "qzzadf9q1v-a1", options)).toThrow();
    p.activate(remove);
    passEffectsStack(game);
    p.activateAbility(cells[0]!, "qzzadf9q1v-a1", options);
    passEffectsStack(game);
    expect(stat(ally, "power")).toBe(6);
    expect(p.cards(powercell, { zone: "field" })).toHaveLength(1);
  });
}

for (const variant of ["hit", "spell", "no-class"]) {
  it(`Recollection reduction leaves the choice with the opponent for one phase only, ${variant}`, () => {
    const { game, p, q, activateFor } = cardScenario(mindfrost, {
      matching: variant !== "no-class",
      reserve: 3,
      zones: { hand: [mindfrost], field: [hypothermicBiroid], "main-deck": copies(8) },
      opponent: { memory: copies(4), "main-deck": copies(8) },
    });
    if (variant === "hit") {
      p.declareAttack(hypothermicBiroid, q.zone("field")[0]!);
      game.resolveCombatWithoutRetaliation();
      passEffectsStack(game);
    } else {
      activateFor(mindfrost, 2, {
        targets: variant === "no-class" ? {} : { "target-opponent": [q.id] },
      });
      passEffectsStack(game);
      expect(p.zone("memory")).toHaveLength(3);
    }
    const saved = resumeScenario(game);
    if (variant !== "no-class") {
      for (let i = 0; i < 80 && !saved.game.state.decision; i++) {
        const wait = saved.game.waitState();
        if (wait.kind === "opportunity") saved.game.player(wait.playerId).pass();
        else if (wait.kind === "materialization-choice")
          saved.game.player(wait.playerId).execute({ move: "skip-materialization" });
        else throw new Error(wait.kind);
      }
      const decision = saved.game.state.decision;
      if (decision?.kind !== "choose-recollection") throw new Error("Missing reduced recollection");
      expect(decision.playerId).toBe(q.id);
      expect(decision.amount).toBe(2);
      const chosen = decision.candidateIds.slice(-2);
      answerDecision(saved.game, "choose-recollection", chosen);
      expect(saved.q.zone("hand").map((x) => x.objectId)).toEqual(expect.arrayContaining(chosen));
    }
    advanceToMain(saved.game, q.id);
    expect(saved.q.zone("memory")).toHaveLength(variant === "no-class" ? 0 : 2);
    advanceToMain(saved.game, q.id, saved.game.state.turn.number);
    expect(saved.q.zone("memory")).toHaveLength(0);
  });
}
