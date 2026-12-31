import { it, expect } from "vitest";
import { answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import {
  ganiedasMemories,
  macabreSubornation,
  masterCerebralEqualizer,
  memoryExtraction,
  purgingInterference,
  flickeringCinder,
  woodlandSquirrels,
  pureCytosynth,
  spellbreakingClash,
  fireball,
} from "./testing/review-set.ts";

const remove = entryConditionResponse("remove-phantasia", {
  kind: "destroy",
  subject: {
    kind: "each",
    collection: {
      zones: ["field"],
      player: "controller",
      filter: { kind: "type", oneOf: ["PHANTASIA"] },
    },
  },
});
for (const early of [false, true]) {
  it(`Ganieda's Memories keeps the card only while its source stays, early removal=${early}`, () => {
    const { p, q, game, activateFor } = cardScenario(ganiedasMemories, {
      reserve: 3,
      zones: { hand: [ganiedasMemories, remove] },
      opponent: { memory: [fireball, woodlandSquirrels], hand: [flickeringCinder] },
    });
    const target = q.card(fireball),
      hidden = q.card(flickeringCinder);
    activateFor(ganiedasMemories, 2);
    passEffectsStack(game);
    answerDecision(game, "announce-triggered-ability", { targets: { "target-opponent": [q.id] } });
    if (early) p.activate(remove);
    passEffectsStack(game);
    expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: p.id });
    expect(JSON.stringify(game.view(p.id))).toContain(fireball.canonicalId);
    expect(JSON.stringify(game.view(p.id))).not.toContain(flickeringCinder.canonicalId);
    expect(() => answerDecision(game, "resolve-effect-choice", [hidden.objectId])).toThrow();
    answerDecision(game, "resolve-effect-choice", [target.objectId]);
    passEffectsStack(game);
    const s = resumeScenario(game);
    if (!early) {
      expect(s.object(target).zone).toBe("banishment");
      s.p.activate(remove);
      passEffectsStack(s.game);
    }
    expect(s.object(target)).toMatchObject({ zone: "memory", facing: "face-down", ownerId: q.id });
    expect(s.q.zone("memory")).toHaveLength(2);
    expect(JSON.stringify(s.game.view(p.id))).not.toContain(fireball.canonicalId);
  });
}

for (const hit of [false, true]) {
  it(`Memory Extraction names before revealing, with duplicate hit=${hit}`, () => {
    const { p, q, game, activateFor } = cardScenario(memoryExtraction, {
      reserve: 3,
      zones: { hand: [memoryExtraction, spellbreakingClash] },
      opponent: { memory: [fireball, fireball, woodlandSquirrels] },
    });
    const targets = { "target-opponent": [q.id] };
    activateFor(memoryExtraction, 2, { targets });
    passEffectsStack(game);
    expect(JSON.stringify(game.view(p.id))).not.toContain(fireball.canonicalId);
    expect(() => answerDecision(game, "resolve-effect-choice", ["Spellbreaking Clash"])).toThrow();
    answerDecision(game, "resolve-effect-choice", [hit ? "Fireball" : "Memory Extraction"]);
    passEffectsStack(game);
    if (hit) {
      expect(game.state.decision?.playerId).toBe(q.id);
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [q.card(woodlandSquirrels).objectId]),
      ).toThrow();
      const last = q.cards(fireball, { zone: "memory" })[1]!;
      answerDecision(game, "resolve-effect-choice", [last.objectId]);
      passEffectsStack(game);
      expect(q.zone("graveyard").map((c) => c.objectId)).toEqual([last.objectId]);
    }
    expect(game.state.decision).toBeFalsy();
    expect(q.zone("memory")).toHaveLength(hit ? 2 : 3);
  });
}

for (const elysian of [false, true]) {
  it(`Purging Interference limits the private look and taxes a matching play, Elysian=${elysian}`, () => {
    const { p, q, game, object, activateFor } = cardScenario(purgingInterference, {
      reserve: 4,
      zones: { field: elysian ? [pureCytosynth] : [], hand: [purgingInterference] },
      opponent: {
        hand: [flickeringCinder, ...copies(8)],
        "main-deck": [
          flickeringCinder,
          fireball,
          woodlandSquirrels,
          woodlandSquirrels,
          spellbreakingClash,
          flickeringCinder,
        ],
      },
    });
    const deck = q.zone("main-deck").map((c) => c.objectId);
    const hero = p.zone("field")[0]!;
    activateFor(purgingInterference, 2);
    passEffectsStack(game);
    answerDecision(game, "announce-triggered-ability", { targets: { "target-opponent": [q.id] } });
    passEffectsStack(game);
    expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: p.id });
    expect(JSON.stringify(game.view(p.id))).toContain(fireball.canonicalId);
    expect(JSON.stringify(game.view(q.id))).not.toContain(fireball.canonicalId);
    const last = deck.at(-1)!;
    if (!elysian) expect(() => answerDecision(game, "resolve-effect-choice", [last])).toThrow();
    const chosen = elysian ? last : deck[0]!;
    answerDecision(game, "resolve-effect-choice", [chosen]);
    passEffectsStack(game);
    expect(q.zone("banishment").map((c) => c.objectId)).toEqual([chosen]);
    const after = q.zone("main-deck").map((c) => c.objectId);
    expect(after.toSorted()).toEqual(deck.filter((id) => id !== chosen).toSorted());
    if (!elysian) expect(after.slice(0, 2)).toEqual(deck.slice(4));
    expect(game.state.random.cursor).toBeGreaterThan(0);
    p.pass();
    const spell = q.card(flickeringCinder, { zone: "hand" });
    const payment = (n: number) =>
      q
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, n)
        .map(({ objectId }) => ({ kind: "card" as const, cardId: objectId }));
    const targets = { "target-1": [hero.objectId] };
    expect(() => q.activate(spell, { targets, reservePayment: payment(1) })).toThrow();
    q.activate(spell, { targets, reservePayment: payment(7) });
    passEffectsStack(game);
    expect(object(hero).damage).toBe(1);
  });
}

for (const n of [6, 7, 9]) {
  it(`Master Cerebral Equalizer keeps at most seven private cards per player, starting with ${n}`, () => {
    const { p, q, game } = cardScenario(masterCerebralEqualizer, {
      zones: {
        field: [masterCerebralEqualizer],
        hand: copies(n - 1),
        memory: [fireball],
        "main-deck": [woodlandSquirrels],
      },
      opponent: { hand: copies(7), memory: [flickeringCinder], "main-deck": [woodlandSquirrels] },
    });
    const own = [p.card(fireball).objectId, p.zone("hand")[0]!.objectId],
      other = q.card(flickeringCinder).objectId;
    p.activateAbility(masterCerebralEqualizer, "i9PjEK2Xry-a2");
    passEffectsStack(game);
    if (n === 9) {
      expect(game.state.decision?.playerId).toBe(p.id);
      expect(() => answerDecision(game, "resolve-effect-choice", own.slice(0, 1))).toThrow();
      answerDecision(game, "resolve-effect-choice", own);
      expect(JSON.stringify(game.view(q.id))).not.toContain(fireball.canonicalId);
      expect(p.zone("memory")).toHaveLength(1);
    }
    const s = resumeScenario(game);
    expect(s.game.state.decision?.playerId).toBe(q.id);
    answerDecision(s.game, "resolve-effect-choice", [other]);
    passEffectsStack(s.game);
    expect(s.game.state.decision).toBeFalsy();
    expect(s.p.zone("hand").length + s.p.zone("memory").length).toBe(Math.min(n, 7));
    expect(s.q.zone("hand").length + s.q.zone("memory").length).toBe(7);
    expect(
      s.q
        .zone("main-deck")
        .slice(1)
        .map((c) => c.objectId),
    ).toEqual([other]);
    expect(
      s.p
        .zone("main-deck")
        .slice(1)
        .map((c) => c.objectId),
    ).toEqual(n === 9 ? own : []);
    expect(s.p.zone("banishment")).toHaveLength(1);
  });
}

for (const discard of [true, false]) {
  it(`Macabre Subornation rejects costs matching any omen and punishes only a refusal, discard=${discard}`, () => {
    const omens = entryConditionResponse("omens", {
      kind: "add-counter",
      counter: "omen",
      amount: 1,
      subject: { kind: "each", collection: { zones: ["banishment"], player: "controller" } },
    });
    const { game, p, q, object, activateFor } = cardScenario(macabreSubornation, {
      life: 30,
      reserve: 4,
      zones: {
        hand: [omens, macabreSubornation],
        banishment: [woodlandSquirrels, fireball],
        "main-deck": copies(3),
      },
      opponent: { hand: [fireball, woodlandSquirrels], memory: [flickeringCinder] },
    });
    const hero = q.zone("field")[0]!;
    p.activate(omens);
    passEffectsStack(game);
    activateFor(macabreSubornation, 3);
    passEffectsStack(game);
    expect(game.state.decision?.playerId).toBe(q.id);
    for (const c of q.zone("hand"))
      expect(() => answerDecision(game, "resolve-effect-choice", [c.objectId])).toThrow();
    answerDecision(
      game,
      "resolve-effect-choice",
      discard ? [q.card(flickeringCinder).objectId] : [],
    );
    passEffectsStack(game);
    expect(object(hero).damage).toBe(discard ? 0 : 8);
    expect(p.zone("memory")).toHaveLength(discard ? 3 : 4);
    expect(q.zone("graveyard")).toHaveLength(Number(discard));
  });
}
