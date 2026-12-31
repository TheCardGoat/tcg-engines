import { describe, it, expect } from "vitest";
import {
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { woodlandSquirrels } from "./cards/DOA/allies/woodland-squirrels.ts";
import { fireball } from "./cards/DOA/actions/fireball.ts";
import { protoKeyCrest } from "./cards/P25/items/proto-key-crest.ts";
import { pantheonBarrier } from "./cards/PP1/tokens/pantheon-barrier.ts";
import { fourOfSpades } from "./cards/DTR/allies/four-of-spades.ts";
import { threeOfHearts } from "./cards/SP4/allies/three-of-hearts.ts";
import { nippingKicker } from "./cards/RDO/actions/nipping-kicker.ts";
import { plantedExplosive } from "./cards/P26/actions/planted-explosive.ts";
import { songOfNurturing } from "./cards/DOA/actions/song-of-nurturing.ts";
import { empoweringHarmony } from "./cards/DOA/actions/empowering-harmony.ts";
import {
  greaterBoonOfVirelai,
  fourOfClubs,
  lesserBoonOfSuited,
  stirredSentiments,
  greaterBoonOfPyricRenewal,
  lesserBoonOfRecycling,
  lesserBoonOfImpetus,
  greaterBoonOfFaust,
  lesserBoonOfFaust,
  lesserBoonOfCinderplanning,
  greaterBoonOfCinderplanning,
  lesserBoonOfMarksmen,
  greaterBoonOfProspecting,
  lesserBoonOfIncitement,
  greaterBoonOfElysianBlood,
  devotionsGuidance,
  extractConsciousness,
} from "./testing/review-set.ts";
import { piquantShieldbearer } from "./cards/RDO/allies/piquant-shieldbearer.ts";
import { elysianTestSubject } from "./cards/PRD/tokens/elysian-test-subject.ts";

import { setupPantheonBoons as fixture, generate } from "./testing/review-boons.ts";
describe("Faust's printed boons", () => {
  for (const tie of [true, false]) {
    it(`reveals only once all opponents have chosen and banishes every lowest reserve card (tie=${tie})`, () => {
      const { game, p, q, r, bestow } = fixture();
      const a = q.zone("memory")[0]!.objectId;
      const b = tie ? r.zone("memory")[0]!.objectId : r.card(fireball).objectId;
      const start = game.state.eventHistory.length;
      bestow(lesserBoonOfFaust);
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: q.id });
      answerDecision(game, "resolve-effect-choice", [a]);
      expect(
        game.state.eventHistory.some((e) => e.type === "card-revealed" && e.objectId === a),
      ).toBe(false);
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: r.id });
      const restored = GrandArchiveTestEngine.fromState(
        game.program,
        restoreGrandArchiveMatchSnapshot(
          game.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
        ),
      );
      for (const branch of [game, restored]) {
        answerDecision(branch, "resolve-effect-choice", [b]);
        passEffectsStack(branch);
        expect(
          branch.state.eventHistory
            .slice(start)
            .filter((e) => e.type === "card-revealed" && (e.objectId === a || e.objectId === b)),
        ).toHaveLength(2);
        expect(branch.state.objects[a]?.zone).toBe("banishment");
        expect(branch.state.objects[b]?.zone).toBe(tie ? "banishment" : "hand");
        expect(branch.state.objects[p.card(lesserBoonOfFaust).objectId]?.facing).toBe("face-up");
      }
    });
  }
  for (const alternative of [true, false]) {
    it(`bestows the Greater Boon by reserve or Proto Key Crest and counts its triggers (alternative=${alternative})`, () => {
      const { game, p, r, champion, bestow } = fixture();
      const me = p.card(champion).objectId;
      bestow(greaterBoonOfFaust, alternative);
      expect(p.zone("memory")).toHaveLength(alternative ? 0 : 6);
      expect(p.cards(protoKeyCrest, { zone: "banishment" })).toHaveLength(alternative ? 1 : 0);
      const barrier = p.card(pantheonBarrier).objectId;
      const source = p.card(greaterBoonOfFaust).objectId;
      for (const [index, damage] of [3, 4, 5, 3].entries()) {
        if (index === 3) r.concede();
        const before = game.state.eventHistory.length;
        advanceToMain(game, p.id, game.state.turn.number);
        const events = game.state.eventHistory.slice(before);
        expect(
          events.filter((e) => e.type === "damage-marked" && e.sourceId === source),
        ).toMatchObject([{ objectId: index < 2 ? barrier : me, amount: damage }]);
        expect(
          events.filter(
            (e) => e.type === "object-moved" && e.from === "main-deck" && e.to === "memory",
          ),
        ).toHaveLength(1);
      }
    });
  }
});

describe("printed Pantheon effects", () => {
  it("binds every opponent exactly once in a four-player match with both Faust boons", () => {
    const { game, p, q, r, bestow, prepare, pay } = fixture({
      four: true,
      extras: [extractConsciousness],
      abilities: [generate(extractConsciousness)],
    });
    const fourth = game.player("p4");
    bestow(lesserBoonOfFaust);
    for (const enemy of [q, r, fourth]) {
      expect(game.state.decision?.playerId).toBe(enemy.id);
      answerDecision(game, "resolve-effect-choice", [enemy.zone("memory")[0]!.objectId]);
    }
    passEffectsStack(game);
    bestow(greaterBoonOfFaust, true);
    prepare(2);
    for (const enemy of [q, r, fourth]) expect(enemy.zone("memory")).toHaveLength(1);
    p.activate(extractConsciousness, {
      targets: { "target-player": [r.id] },
      reservePayment: pay(2),
    });
    passEffectsStack(game);
    for (const enemy of [q, r, fourth]) expect(enemy.zone("memory")).toHaveLength(0);
    expect(p.zone("memory")).toHaveLength(5);
  });
  it("Lesser Boon of Cinderplanning puts preparation on the champion while the barrier takes the damage", () => {
    const { game, p, champion, bestow } = fixture({
      lesser: lesserBoonOfCinderplanning,
      greater: greaterBoonOfCinderplanning,
    });
    const me = p.card(champion).objectId,
      barrier = p.card(pantheonBarrier).objectId;
    bestow(lesserBoonOfCinderplanning);
    expect(game.state.objects[me]?.counters.preparation).toBe(2);
    expect(game.markedDamage(me)).toBe(0);
    expect(game.state.objects[barrier]?.counters.durability).toBe(4);
  });
  it("Incitement's on-gain bonus expires but the controlled Taunt aura stays", () => {
    const { game, p, bestow, prepare } = fixture({
      lesser: lesserBoonOfIncitement,
      extras: [piquantShieldbearer],
      abilities: [generate(piquantShieldbearer, "field")],
    });
    prepare(2);
    const target = p.card(piquantShieldbearer).objectId;
    const life = () =>
      deriveGrandArchiveNumericProperty(game.state.objects[target]!, "life", {
        program: game.program,
        state: game.state,
        controllerId: p.id,
        bindings: {},
      });
    expect(life()).toBe(4);
    bestow(lesserBoonOfIncitement);
    expect(life()).toBe(5);
    answerDecision(game, "announce-triggered-ability", { targets: { "target-1": [target] } });
    passEffectsStack(game);
    expect(life()).toBe(7);
    advanceToMain(game, "p2", game.state.turn.number);
    expect(life()).toBe(5);
  });
  it("Lesser Boon of Marksmen asks for an object on resolution and enforces a two-use limit", () => {
    const { game, p, q, r, champion, bestow, pay } = fixture({ lesser: lesserBoonOfMarksmen });
    bestow(lesserBoonOfMarksmen);
    for (const opponent of [q, r]) {
      p.activateAbility(lesserBoonOfMarksmen, "fCY9TgV7Ko-a2", { reservePayment: pay(2) });
      passEffectsStack(game);
      const id = opponent.card(champion).objectId;
      answerDecision(game, "resolve-effect-choice", [id]);
      passEffectsStack(game);
      expect(game.state.objects[id]?.states.has("marked")).toBe(true);
    }
    expect(() =>
      p.activateAbility(lesserBoonOfMarksmen, "fCY9TgV7Ko-a2", { reservePayment: pay(2) }),
    ).toThrow();
  });
  it("counts unique Suited costs and makes each friendly unit distant, including the champion", () => {
    const { game, p, q, champion, prepare, pay } = fixture({
      as: fourOfClubs,
      extras: [fourOfClubs, threeOfHearts],
      abilities: [generate(fourOfClubs, "field", 2), generate(threeOfHearts, "field")],
    });
    prepare(2);
    prepare(3);
    const a = p.cards(fourOfClubs)[0]!;
    expect(() => p.activateAbility(a, "ajkTLXYL5v-a2", { reservePayment: pay(1) })).toThrow();
    p.activateAbility(a, "ajkTLXYL5v-a2", { reservePayment: pay(2) });
    passEffectsStack(game);
    for (const instance of [p.card(champion), p.card(threeOfHearts), ...p.cards(fourOfClubs)])
      expect(game.state.objects[instance.objectId]?.states.has("distant")).toBe(true);
    expect(game.state.objects[q.card(champion).objectId]?.states.has("distant")).toBe(false);
    expect(() => p.activateAbility(a, "ajkTLXYL5v-a2", { reservePayment: pay(2) })).toThrow();
  });
  it("reopens Virelai's modes only after choosing all three, triggering on every turn's second Harmony or Melody", () => {
    const { game, p, q, champion, prepare, bestow, pay } = fixture({
      as: greaterBoonOfVirelai,
      greater: greaterBoonOfVirelai,
      rank: 1,
      extras: [songOfNurturing, empoweringHarmony],
      abilities: [
        generate(woodlandSquirrels, "field"),
        generate(songOfNurturing, "hand", 5),
        generate(empoweringHarmony, "hand", 4),
      ],
    });
    prepare(2);
    prepare(3);
    prepare(4);
    bestow(greaterBoonOfVirelai);
    const boon = p.card(greaterBoonOfVirelai).objectId;
    const target = q.card(champion).objectId;
    const barrier = q.card(pantheonBarrier).objectId;
    const ally = p.card(woodlandSquirrels, { zone: "field" }).objectId;
    const options = [
      { modeIds: ["mode-1"], targets: { "target-1": [target] } },
      { modeIds: ["mode-2"], targets: { "target-player": [p.id] } },
      { modeIds: ["mode-3"], targets: { "target-1": [ally] } },
    ];
    for (const [index, answer] of [...options, options[0]!].entries()) {
      if (index) advanceToMain(game, p.id, game.state.turn.number);
      p.activate(p.cards(songOfNurturing, { zone: "hand" })[0]!, { reservePayment: pay(2) });
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      p.activate(p.cards(empoweringHarmony, { zone: "hand" })[0]!, { reservePayment: pay(2) });
      passEffectsStack(game);
      if (index === 1 || index === 2)
        expect(() => answerDecision(game, "announce-triggered-ability", options[0])).toThrow();
      answerDecision(game, "announce-triggered-ability", answer);
      passEffectsStack(game);
      expect(game.state.trackedCharacteristics[boon]?.values["chosen-modes"]).toEqual(
        options.slice(0, (index % 3) + 1).flatMap((o) => o.modeIds),
      );
      if (index === 0) {
        expect(game.state.objects[barrier]?.counters.durability).toBe(3);
        p.activate(p.cards(songOfNurturing, { zone: "hand" })[0]!, { reservePayment: pay(2) });
        passEffectsStack(game);
        expect(game.state.decision).toBeNull();
      }
      if (index === 2) expect(game.state.objects[ally]?.counters.buff).toBe(1);
    }
    expect(game.state.objects[barrier]?.zone).not.toBe("field");
  });
  it("Prospecting draws three times before granting the first-damage bonus on its fourth marked destruction", () => {
    const { game, p, q, r, champion, prepare, bestow, pay } = fixture({
      lesser: lesserBoonOfMarksmen,
      greater: greaterBoonOfProspecting,
      rank: 2,
      extras: [devotionsGuidance],
      abilities: [
        generate(devotionsGuidance, "hand", 5),
        generate(woodlandSquirrels, "field"),
        {
          kind: "destroy",
          subject: {
            kind: "each",
            collection: {
              zones: ["field"],
              player: "controller",
              filter: { kind: "type", oneOf: ["ALLY"] },
            },
          },
        },
        {
          kind: "deal-damage",
          source: { kind: "source" },
          recipient: {
            kind: "each",
            collection: {
              zones: ["field"],
              player: "each-opponent",
              filter: { kind: "type", oneOf: ["CHAMPION"] },
            },
          },
          amount: 1,
        },
      ],
    });
    prepare(2);
    bestow(greaterBoonOfProspecting);
    for (let n = 1; n <= 4; n++) {
      prepare(3);
      const ally = p.card(woodlandSquirrels, { zone: "field" }).objectId;
      p.activate(p.cards(devotionsGuidance, { zone: "hand" })[0]!, {
        targets: { "target-1": [ally] },
        reservePayment: pay(2),
      });
      passEffectsStack(game);
      expect(game.state.objects[ally]?.states.has("marked")).toBe(true);
      const deckSizes = [p, q, r].map((player) => player.zone("main-deck").length);
      prepare(4);
      if (n < 4) {
        answerDecision(game, "announce-triggered-ability", {
          targets: { "target-player": [q.id] },
        });
        passEffectsStack(game);
      }
      expect([p, q, r].map((player, i) => deckSizes[i]! - player.zone("main-deck").length)).toEqual(
        n < 4 ? [1, 1, 0] : [0, 0, 0],
      );
    }
    const target = q.card(champion).objectId;
    p.activate(p.cards(devotionsGuidance, { zone: "hand" })[0]!, {
      targets: { "target-1": [target] },
      reservePayment: pay(2),
    });
    passEffectsStack(game);
    // The barrier receives both early hits. The champion then takes its own first hit.
    for (const expected of [3, 3, 3, 1]) {
      const n = game.state.eventHistory.length;
      prepare(5);
      if (game.state.decision?.kind === "choose-replacement") {
        const option = game.state.decision.candidateIds.find((id) => id.includes("granted-"));
        expect(game.state.decision.playerId).toBe(q.id);
        answerDecision(game, "choose-replacement", option);
        passEffectsStack(game);
      }
      expect(
        game.state.eventHistory.slice(n).filter((e) => e.type === "damage-marked"),
      ).toMatchObject([{ amount: expected }, { amount: 1 }]);
    }
    expect(game.markedDamage(target)).toBe(4);
  });
  it("Greater Boon of Elysian Blood counts the damage events and caps the bonus at four", () => {
    const { game, p, q, champion, bestow, prepare } = fixture({
      greater: greaterBoonOfElysianBlood,
      as: greaterBoonOfElysianBlood,
      extras: [elysianTestSubject],
      abilities: [
        {
          kind: "destroy",
          subject: {
            kind: "each",
            collection: {
              zones: ["field"],
              player: "controller",
              filter: { kind: "type", oneOf: ["ALLY"] },
            },
          },
        },
        { kind: "summon", object: "Elysian Test Subject", controller: "controller" },
      ],
    });
    bestow(greaterBoonOfElysianBlood);
    const source = p.card(greaterBoonOfElysianBlood).objectId;
    for (const [index, amount] of [1, 2, 3, 4, 5, 5].entries()) {
      if (index) prepare(3);
      expect(p.cards(elysianTestSubject, { zone: "field" })).toHaveLength(1);
      const before = game.state.eventHistory.length;
      prepare(2);
      answerDecision(game, "announce-triggered-ability", {
        targets: { "target-1": [q.card(champion).objectId] },
      });
      passEffectsStack(game);
      expect(
        game.state.eventHistory
          .slice(before)
          .filter((e) => e.type === "damage-marked" && e.sourceId === source),
      ).toMatchObject([{ amount }]);
    }
  });
});

describe("boon costs and triggers", () => {
  it("selects a pair of Suited cards from hand and memory with a combined reserve cost of seven", () => {
    const { game, p, prepare, bestow, pay } = fixture({
      lesser: lesserBoonOfSuited,
      extras: [fourOfSpades, threeOfHearts],
      abilities: [generate(fourOfSpades, "memory"), generate(threeOfHearts, "hand", 2)],
    });
    prepare(2);
    prepare(3);
    bestow(lesserBoonOfSuited);
    const a = p.card(fourOfSpades).objectId;
    const [b, c] = p.cards(threeOfHearts).map((o) => o.objectId);
    const before = p.zone("main-deck").length;
    p.activateAbility(lesserBoonOfSuited, "TCwzetzReX-a2", { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(() => answerDecision(game, "resolve-effect-choice", [b, c])).toThrow();
    answerDecision(game, "resolve-effect-choice", [a, b]);
    passEffectsStack(game);
    expect(game.state.objects[a]?.zone).toBe("graveyard");
    expect(game.state.objects[b!]?.zone).toBe("graveyard");
    expect(game.state.objects[c!]?.zone).toBe("hand");
    expect(p.zone("main-deck")).toHaveLength(before - 2);
    expect(() =>
      p.activateAbility(lesserBoonOfSuited, "TCwzetzReX-a2", { reservePayment: pay(2) }),
    ).toThrow();
  });
  for (const available of [true, false]) {
    it(`can decline a below-minimum Suited discard with no draw (one card available=${available})`, () => {
      const { game, p, prepare, bestow, pay } = fixture({
        lesser: lesserBoonOfSuited,
        extras: [fourOfSpades],
        abilities: [generate(fourOfSpades, "memory")],
      });
      if (available) prepare(2);
      bestow(lesserBoonOfSuited);
      const before = p.zone("main-deck").length;
      p.activateAbility(lesserBoonOfSuited, "TCwzetzReX-a2", { reservePayment: pay(2) });
      passEffectsStack(game);
      if (game.state.decision) answerDecision(game, "resolve-effect-choice", []);
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(p.zone("main-deck")).toHaveLength(before);
      expect(p.cards(fourOfSpades, { zone: "memory" })).toHaveLength(available ? 1 : 0);
    });
  }
  it("returns a card to its owner's main deck when Recycling is bestowed", () => {
    const { game, p, q, prepare, bestow } = fixture({
      lesser: lesserBoonOfRecycling,
      rank: 1,
      abilities: [
        {
          kind: "for-each-player",
          players: "each-opponent",
          bindEachAs: "who",
          effect: {
            kind: "generate",
            card: fireball.canonicalId,
            player: { binding: "who" },
            destination: { zone: "graveyard" },
          },
        },
      ],
    });
    prepare(2);
    const target = q.card(fireball, { zone: "graveyard" }).objectId;
    const deck = p.zone("main-deck").length;
    bestow(lesserBoonOfRecycling);
    answerDecision(game, "announce-triggered-ability", { targets: { "target-1": [target] } });
    passEffectsStack(game);
    expect(q.zone("main-deck")[0]?.objectId).toBe(target);
    expect(p.zone("main-deck")).toHaveLength(deck);
  });
  it("Pyric Renewal grants On Enter to non-token phantasias and counts them for opposing damage", () => {
    const { game, p, bestow, pay, prepare } = fixture({
      greater: greaterBoonOfPyricRenewal,
      as: greaterBoonOfPyricRenewal,
      extras: [stirredSentiments],
      abilities: [generate(stirredSentiments, "field"), generate(fireball, "graveyard", 3)],
    });
    bestow(greaterBoonOfPyricRenewal);
    const deck = p.zone("main-deck").length;
    prepare(2);
    if (game.state.decision?.kind === "order-triggered-abilities") {
      answerDecision(game, "order-triggered-abilities", game.state.decision.pendingTriggerIds);
      passEffectsStack(game);
    }
    expect(p.zone("main-deck")).toHaveLength(deck - 1);
    answerDecision(game, "resolve-effect-choice", [p.card(fireball, { zone: "hand" }).objectId]);
    passEffectsStack(game);
    prepare(3);
    const ids = p
      .cards(fireball, { zone: "graveyard" })
      .slice(0, 3)
      .map((c) => c.objectId);
    const start = game.state.eventHistory.length;
    p.activateAbility(greaterBoonOfPyricRenewal, "aSuLtrTWwn-a3", {
      reservePayment: pay(3),
      costSelections: [ids],
    });
    passEffectsStack(game);
    expect(
      game.state.eventHistory.slice(start).filter((e) => e.type === "damage-marked"),
    ).toMatchObject([{ amount: 2 }, { amount: 2 }]);
    expect(p.cards(fireball, { zone: "banishment" })).toHaveLength(3);
  });
  it("Cinderplanning grants its training counter only when the Prepare cost is paid", () => {
    const { game, p, q, champion, prepare, bestow, pay } = fixture({
      lesser: lesserBoonOfCinderplanning,
      greater: greaterBoonOfCinderplanning,
      extras: [plantedExplosive],
      abilities: [generate(plantedExplosive, "hand", 2)],
    });
    prepare(2);
    bestow(lesserBoonOfCinderplanning);
    bestow(greaterBoonOfCinderplanning);
    const source = p.card(greaterBoonOfCinderplanning).objectId;
    for (const prepared of [false, true]) {
      p.activate(p.cards(plantedExplosive, { zone: "hand" })[0]!, {
        targets: { "target-1": [q.card(champion).objectId] },
        reservePayment: pay(2),
        ...(prepared ? { prepareAbilityIndexes: [0] as const } : {}),
      });
      passEffectsStack(game);
      if (prepared) {
        answerDecision(game, "resolve-optional-effect", true);
        passEffectsStack(game);
      }
      expect(game.state.objects[source]?.counters["named:training"] ?? 0).toBe(Number(prepared));
    }
    advanceToMain(game, p.id, game.state.turn.number);
    const start = game.state.eventHistory.length;
    p.declareAttack(champion, q.card(champion));
    game.resolveCombatWithoutRetaliation();
    expect(
      game.state.eventHistory
        .slice(start)
        .some((e) => e.type === "damage-marked" && e.amount === 2),
    ).toBe(true);
  });
  it("Lesser Boon of Impetus boosts exactly the next attack after banishing Floating Memory", () => {
    const { game, p, q, champion, bestow, pay, prepare } = fixture({
      lesser: lesserBoonOfImpetus,
      extras: [nippingKicker],
      abilities: [generate(nippingKicker, "graveyard", 2)],
    });
    advanceToMain(game, p.id, game.state.turn.number);
    bestow(lesserBoonOfImpetus);
    prepare(2);
    const id = p.cards(nippingKicker, { zone: "graveyard" })[0]!.objectId;
    const deck = p.zone("main-deck").length;
    p.activateAbility(lesserBoonOfImpetus, "H3YChEmxMy-a3", {
      reservePayment: pay(2),
      costSelections: [[id]],
    });
    passEffectsStack(game);
    expect(p.zone("main-deck")).toHaveLength(deck - 1);
    expect(game.state.objects[id]?.zone).toBe("banishment");
    const start = game.state.eventHistory.length;
    p.declareAttack(champion, q.card(pantheonBarrier));
    game.resolveCombatWithoutRetaliation();
    expect(
      game.state.eventHistory
        .slice(start)
        .some((e) => e.type === "damage-marked" && e.amount === 4),
    ).toBe(true);
  });
});
