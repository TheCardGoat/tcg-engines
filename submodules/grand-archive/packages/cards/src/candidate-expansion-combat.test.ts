import { it, expect } from "vitest";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import {
  advanceToMain,
  declareResolvedAttack,
  answerDecision,
  passEffectsStack,
} from "./testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { damageScenario } from "./testing/damage-scenario.ts";
import {
  brinyPolliwog,
  hiemalDisruptionDroid,
  incineratorDrone,
  gustfrontBirdroid,
  limpidBladehand,
  embertrailExecutioner,
  cognoidRevitalizer,
  ramDroid,
  casellasPoise,
  elysianRoleModel,
  windsweptSlash,
  whirlwindThreads,
  flickeringCinder,
  cpuBot,
} from "./testing/review-set.ts";

for (const matching of [true, false]) {
  it(`Briny Polliwog needs Foster and a matching champion to get Intercept and power, matching=${matching}`, () => {
    const { p, game, stat, object } = cardScenario(brinyPolliwog, {
      matching,
      zones: { field: [brinyPolliwog], "main-deck": copies(6) },
      opponent: { "main-deck": copies(6) },
    });
    const ally = p.card(brinyPolliwog);
    const intercept = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(ally)).some(
        (k) => k.name === "intercept",
      );
    expect(intercept()).toBe(false);
    expect(stat(ally, "power")).toBe(0);
    advanceToMain(game, p.id, game.state.turn.number);
    expect(object(ally).states.has("fostered")).toBe(true);
    expect(intercept()).toBe(matching);
    expect(stat(ally, "power")).toBe(matching ? 3 : 0);
  });
}

for (const accept of [true, false]) {
  it(`Hiemal Disruption Droid offers a redirect when its champion is attacked, intercept=${accept}`, () => {
    const { p, q, game, object } = cardScenario(hiemalDisruptionDroid, {
      firstPlayer: "playerTwo",
      life: 25,
      zones: { field: [hiemalDisruptionDroid] },
      opponent: { field: [cpuBot] },
    });
    const ally = p.card(hiemalDisruptionDroid),
      hero = p.zone("field")[0]!;
    q.declareAttack(cpuBot, hero);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", accept);
    passEffectsStack(game);
    expect(game.state.combat?.targetIds).toEqual([accept ? ally.objectId : hero.objectId]);
    game.resolveCombatWithoutRetaliation();
    expect(object(hero).damage).toBe(Number(!accept));
    expect(game.markedDamage(ally.objectId)).toBe(Number(accept));
  });
}

for (const branch of ["own", "wrong-class", "decline", "accept"]) {
  it(`Gustfront Birdroid chooses a target after the optional rest on the opponent's turn, ${branch}`, () => {
    const { p, q, game, object, activateFor } = cardScenario(gustfrontBirdroid, {
      matching: branch !== "wrong-class",
      life: 25,
      reserve: 4,
      firstPlayer: branch === "own" ? "playerOne" : "playerTwo",
      zones: { hand: [gustfrontBirdroid] },
    });
    if (branch !== "own") q.pass();
    const card = p.card(gustfrontBirdroid),
      foe = q.zone("field")[0]!;
    activateFor(gustfrontBirdroid, 3);
    passEffectsStack(game);
    if (branch === "accept" || branch === "decline") {
      answerDecision(game, "resolve-optional-effect", branch === "accept");
      passEffectsStack(game);
    }
    expect(object(card).states.has("rested")).toBe(branch === "accept");
    if (branch === "accept") {
      expect(object(foe).damage).toBe(0);
      answerDecision(game, "announce-triggered-ability", {
        targets: { "target-1": [foe.objectId] },
      });
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(object(foe).damage).toBe(branch === "accept" ? 2 : 0);
  });
}

for (const stealth of [true, false]) {
  it(`Limpid Bladehand attacks a concealed ally and deals its bonus only against stealth, stealth=${stealth}`, () => {
    const enemy = stealth ? elysianRoleModel : cpuBot;
    const { p, q, game, stat, object } = cardScenario(limpidBladehand, {
      zones: { field: [limpidBladehand] },
      opponent: { field: [enemy] },
    });
    const attacker = p.card(limpidBladehand),
      defender = q.card(enemy);
    expect(stat(attacker, "power")).toBe(1);
    p.declareAttack(attacker, defender);
    expect(stat(attacker, "power")).toBe(stealth ? 2 : 1);
    game.resolveCombatWithoutRetaliation();
    expect(stat(attacker, "power")).toBe(1);
    expect(object(defender).zone).toBe(stealth ? "graveyard" : "field");
  });
}

for (const ally of [true, false]) {
  it(`Embertrail Executioner deals its kill damage only after killing an ally, attack ally=${ally}`, () => {
    const { p, q, game, object, stat } = cardScenario(embertrailExecutioner, {
      life: 25,
      zones: { field: [embertrailExecutioner] },
      opponent: { field: [cpuBot] },
    });
    const attacker = p.card(embertrailExecutioner),
      foe = q.zone("field")[0]!,
      bot = q.card(cpuBot);
    p.declareAttack(attacker, ally ? bot : foe);
    expect(stat(attacker, "power")).toBe(ally ? 3 : 1);
    for (let i = 0; i < 32 && game.state.combat; i++) {
      const d = game.state.decision;
      if (d?.kind === "choose-retaliators") answerDecision(game, d.kind, []);
      else if (d?.kind === "announce-triggered-ability") break;
      else {
        const w = game.waitState();
        if (w.kind !== "opportunity") throw new Error(w.kind);
        game.player(w.playerId).pass();
      }
    }
    if (ally) {
      expect(object(bot).zone).toBe("graveyard");
      expect(object(foe).damage).toBe(0);
      answerDecision(game, "announce-triggered-ability", {
        targets: { "target-1": [foe.objectId] },
      });
      passEffectsStack(game);
      game.resolveCombatWithoutRetaliation();
    }
    expect(object(foe).damage).toBe(ally ? 2 : 1);
  });
}

for (const [matching, imbued] of [
  [true, true],
  [true, false],
  [false, true],
] as const) {
  it(`Windswept Slash draws to memory only on an imbued matching attack, matching=${matching} imbued=${imbued}`, () => {
    const { game, p, q, object } = cardScenario(windsweptSlash, {
      matching,
      life: 25,
      zones: { hand: [windsweptSlash, ...copies(2, whirlwindThreads)], "main-deck": copies(4) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    p.activate(windsweptSlash, {
      attackAttackerId: hero.objectId,
      revealForImbue: imbued,
      reservePayment: p
        .cards(whirlwindThreads)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
    });
    passEffectsStack(game);
    declareResolvedAttack(game, hero.objectId, foe.objectId, "Windswept Slash");
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(2);
    expect(p.zone("memory")).toHaveLength(matching && imbued ? 3 : 2);
  });
}

for (const accept of [true, false]) {
  it(`Incinerator Drone can only banish other Fire cards to draw, accept=${accept}`, () => {
    const { p, game, activateFor } = cardScenario(incineratorDrone, {
      reserve: 3,
      zones: {
        hand: [flickeringCinder],
        field: [incineratorDrone],
        graveyard: [...copies(2, flickeringCinder), cpuBot],
        "main-deck": copies(5),
      },
    });
    const card = p.card(incineratorDrone),
      fire = p.cards(flickeringCinder, { zone: "graveyard" }).map((c) => c.objectId);
    activateFor(p.card(flickeringCinder, { zone: "hand" }), 1, {
      targets: { "target-1": [card.objectId] },
    });
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", accept);
    passEffectsStack(game);
    if (accept) {
      for (const invalid of [card, p.card(cpuBot)])
        expect(() =>
          answerDecision(game, "resolve-effect-choice", [invalid.objectId, fire[0]]),
        ).toThrow();
      answerDecision(game, "resolve-effect-choice", fire);
      passEffectsStack(game);
    }
    expect(p.cards(flickeringCinder, { zone: "banishment" })).toHaveLength(accept ? 2 : 0);
    expect(p.zone("memory")).toHaveLength(accept ? 2 : 1);
    expect(p.card(incineratorDrone, { zone: "graveyard" })).toBeDefined();
  });
}

for (const beatrice of [false, true]) {
  it(`Cognoid Revitalizer accepts only active memory, Beatrice=${beatrice}`, () => {
    const { p, game, object } = cardScenario(cognoidRevitalizer, {
      phase: "materialize",
      name: beatrice ? "Beatrice" : "Lorraine",
      zones: {
        field: [ramDroid, casellasPoise, incineratorDrone],
        memory: copies(2),
        "material-deck": [cognoidRevitalizer],
        "main-deck": copies(4),
      },
    });
    const ally = p.card(cognoidRevitalizer);
    const use = (activeMemoryObjectIds: (typeof ally.objectId)[]) =>
      p.materialize(ally, { activeMemoryObjectIds });
    expect(() => use([])).toThrow();
    expect(() => use([p.card(incineratorDrone).objectId])).toThrow();
    const active = p.card(ramDroid),
      other = p.card(casellasPoise);
    const oldMemory = p.zone("memory").map((c) => c.objectId);
    use(beatrice ? [active.objectId] : [active.objectId, other.objectId]);
    expect(p.zone("memory").map((c) => c.objectId)).toEqual(oldMemory);
    passEffectsStack(game);
    expect(object(ally).zone).toBe("field");
    expect(object(active).zone).toBe("graveyard");
    expect(object(other).zone).toBe(beatrice ? "field" : "graveyard");
    // The sacrificed Ram Droid adds one more card to memory on death.
    expect(p.zone("memory")).toHaveLength(3);
    expect(p.zone("memory").map((c) => c.objectId)).toEqual(expect.arrayContaining(oldMemory));
  });
}

it("Cognoid Revitalizer recovers on attack before combat damage", () => {
  const { p, q, game } = damageScenario(cognoidRevitalizer, 5, {
    zones: { field: [cognoidRevitalizer] },
  });
  const hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!;
  p.declareAttack(cognoidRevitalizer, foe);
  passEffectsStack(game);
  const saved = resumeScenario(game);
  expect(saved.object(hero).damage).toBe(2);
  expect(saved.object(foe).damage).toBe(0);
  saved.game.resolveCombatWithoutRetaliation();
  expect(saved.object(foe).damage).toBe(2);
});
