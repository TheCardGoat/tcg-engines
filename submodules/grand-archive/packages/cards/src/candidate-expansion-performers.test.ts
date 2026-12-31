import { it, expect } from "vitest";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies } from "./testing/card-scenario.ts";
import {
  ampedStriker,
  curiousSynthesizer,
  gustyFan,
  ignitiveSynthwright,
  openingRefrain,
  flaringCadenza,
  spellweaverMentor,
  tailwindVestal,
  vocalWarmUp,
  scherzoConBrio,
  aeneanWhirledWard,
  flickeringCinder,
  cpuBot,
} from "./testing/review-set.ts";

for (const melody of [false, true]) {
  it(`Curious Synthesizer discounts only the next matching card and both listeners see it, Melody=${melody}`, () => {
    const first = melody ? openingRefrain : flaringCadenza;
    const second = melody ? flaringCadenza : openingRefrain;
    const { p, q, game, stat, object, activateFor } = cardScenario(curiousSynthesizer, {
      life: 30,
      reserve: 10,
      zones: {
        hand: [curiousSynthesizer, first, second, cpuBot],
        field: [ampedStriker, gustyFan],
        "main-deck": copies(6),
      },
      opponent: { "main-deck": copies(6) },
    });
    const fan = p.card(gustyFan),
      striker = p.card(ampedStriker),
      foe = q.zone("field")[0]!;
    activateFor(curiousSynthesizer, 3);
    passEffectsStack(game);
    activateFor(cpuBot, 2);
    passEffectsStack(game);
    expect(stat(fan, "power")).toBe(2);
    activateFor(first, 0);
    passEffectsStack(game);
    expect(stat(fan, "power")).toBe(4);
    activateFor(second, 2);
    passEffectsStack(game);
    expect(stat(fan, "power")).toBe(4);
    p.declareAttack(striker, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(3);
    advanceToMain(game, q.id);
    expect(stat(fan, "power")).toBe(2);
    advanceToMain(game, p.id);
    p.declareAttack(striker, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(4);
  });
}

for (const hit of [false, true]) {
  it(`Ignitive Synthwright protects only Melody damage from prevention after hitting a champion, hit=${hit}`, () => {
    const { p, q, game, object, activateFor } = cardScenario(ignitiveSynthwright, {
      life: 30,
      reserve: 11,
      zones: {
        field: [ignitiveSynthwright],
        hand: [aeneanWhirledWard, scherzoConBrio, flickeringCinder],
      },
    });
    const foe = q.zone("field")[0]!,
      targets = { "target-1": [foe.objectId] };
    if (hit) {
      p.declareAttack(ignitiveSynthwright, foe);
      game.resolveCombatWithoutRetaliation();
      passEffectsStack(game);
      expect(object(foe).damage).toBe(1);
    }
    activateFor(aeneanWhirledWard, 2, { targets });
    passEffectsStack(game);
    activateFor(scherzoConBrio, 6, { targets });
    passEffectsStack(game);
    expect(object(foe).damage).toBe(hit ? 5 : 2);
    activateFor(flickeringCinder, 1, { targets });
    passEffectsStack(game);
    expect(object(foe).damage).toBe(hit ? 5 : 3);
  });
}

for (const [card, price, matching, amount] of [
  [spellweaverMentor, 2, false, 2],
  [tailwindVestal, 3, true, 3],
  [tailwindVestal, 3, false, 0],
] as const) {
  it(`${card.slug} grants the correct empowerment on entry, matching=${matching}`, () => {
    const { p, game, activateFor } = cardScenario(card, {
      reserve: 5,
      matching,
      zones: { hand: [card, flickeringCinder] },
    });
    activateFor(card, price);
    passEffectsStack(game);
    expect(game.state.players[p.id]!.states.empower ?? 0).toBe(amount);
    activateFor(flickeringCinder, 1, { targets: { "target-1": [p.zone("field")[0]!.objectId] } });
    expect(game.state.stack.at(-1)?.championLevelModifier ?? 0).toBe(amount);
    passEffectsStack(game);
    expect(game.state.players[p.id]!.states.empower ?? 0).toBe(0);
  });
}

for (const matching of [true, false]) {
  it(`Vocal Warm Up deals damage before its class-dependent sacrifice, matching=${matching}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(vocalWarmUp, {
      reserve: 8,
      matching,
      life: 30,
      zones: { hand: [vocalWarmUp], "main-deck": copies(5) },
      opponent: { field: [cpuBot] },
    });
    const foe = q.zone("field")[0]!,
      source = p.card(vocalWarmUp);
    activateFor(vocalWarmUp, 2);
    passEffectsStack(game);
    expect(() =>
      answerDecision(game, "announce-triggered-ability", {
        targets: { "target-1": [q.card(cpuBot).objectId] },
      }),
    ).toThrow();
    answerDecision(game, "announce-triggered-ability", { targets: { "target-1": [foe.objectId] } });
    passEffectsStack(game);
    expect(object(foe).damage).toBe(2);
    const use = (n: number) =>
      p.activateAbility(source, `${vocalWarmUp.canonicalId}-a2`, { reservePayment: pay(n) });
    expect(() => use(3)).toThrow();
    if (matching) use(4);
    else expect(() => use(4)).toThrow();
    passEffectsStack(game);
    expect(object(source).zone).toBe(matching ? "graveyard" : "field");
    expect(p.zone("memory")).toHaveLength(matching ? 7 : 2);
    expect(game.state.players[p.id]!.states.empower ?? 0).toBe(matching ? 2 : 0);
  });
}
