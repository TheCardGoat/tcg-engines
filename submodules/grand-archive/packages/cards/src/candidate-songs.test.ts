import { describe, expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  type GrandArchiveTestCardDefinition,
} from "@tcg/grand-archive-engine/testing";
import {
  deriveGrandArchiveNumericProperty,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/runtime";
import { giantTortoise } from "./cards/DOA/allies/giant-tortoise.ts";
import { fireball } from "./cards/DOA/actions/fireball.ts";
import { keySlimePudding } from "./cards/P24/items/key-slime-pudding.ts";
import { trainingSword } from "./cards/AMB/weapons/training-sword.ts";
import { intricateLongbow } from "./cards/AMB/weapons/intricate-longbow.ts";
import { blitzMage } from "./cards/DOA/allies/blitz-mage.ts";
import { spiritOfFire } from "./cards/DOA/champions/spirit-of-fire.ts";
import { spiritOfWind } from "./cards/DOA/champions/spirit-of-wind.ts";
import { spiritOfWater } from "./cards/DOA/champions/spirit-of-water.ts";
import { weightOfLookingUp } from "./cards/PRD/actions/weight-of-looking-up.ts";
import { woodlandSquirrels } from "./cards/DOA/allies/woodland-squirrels.ts";
import { heightenSpellcraft } from "./cards/P24/actions/heighten-spellcraft.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import {
  casellaVolantSongstress,
  casellaWistfulRefrain,
  openingRefrain,
  reSpark,
  skywardRequiem,
  casellaSkysCantatrice,
  chromatic,
  angelInDisguise,
  letMyThunderBeHeard,
  aissYustera,
  sweetPinkParfait,
  thunderboltOratorio,
  halfAngelsEcho,
  ampedBandmate,
  shockbreakerEscort,
  voxilisProgression,
  theCantatricesVivace,
  voxilisFinaleUltimo,
  kizunaAiVirtualArtist,
  coruscantIem,
  angelicBarrette,
  finalRefrain,
  electraStormlightBeacon,
  songstressIncantation,
} from "./testing/review-set.ts";

const player = (game: GrandArchiveTestEngine) => game.player("player-one");
const caster = (game: GrandArchiveTestEngine) =>
  game.state.objects[player(game).card(spiritOfFire).objectId]!;
const empower = (game: GrandArchiveTestEngine) =>
  game.state.players[player(game).id]?.states.empower ?? 0;
const fillers = (n: number) => Array.from({ length: n }, () => woodlandSquirrels);

function fixture(level: 0 | 1 | 2 = 1) {
  const lineage =
    level === 0
      ? []
      : level === 1
        ? [casellaVolantSongstress]
        : [casellaVolantSongstress, casellaWistfulRefrain];
  return GrandArchiveTestEngine.startFixture({
    phase: level === 0 ? "materialize" : "main",
    playerOne: {
      champion: spiritOfFire,
      lineage,
      zones: {
        "song-deck": [skywardRequiem, reSpark],
        "material-deck": level === 0 ? [casellaVolantSongstress] : [],
        memory: fillers(1),
        hand: [
          ...Array.from({ length: 4 }, () => openingRefrain),
          ...Array.from({ length: 3 }, () => heightenSpellcraft),
          ...fillers(18),
        ],
        "main-deck": fillers(12),
      },
    },
    playerTwo: {
      champion: spiritOfFire,
      lineage: [casellaVolantSongstress, casellaWistfulRefrain],
      zones: { "main-deck": fillers(8) },
    },
  });
}

function play(game: GrandArchiveTestEngine, card: GrandArchiveTestCardDefinition, reserve: number) {
  const p = player(game);
  p.activate(p.cards(card, { zone: "hand" })[0]!, {
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, reserve)
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  passEffectsStack(game);
}

function replace(game: GrandArchiveTestEngine, apply: boolean) {
  expect(game.state.decision).toMatchObject({
    kind: "choose-replacement",
    mode: "optional",
    playerId: player(game).id,
  });
  answerDecision(game, "choose-replacement", apply);
  passEffectsStack(game);
}

describe("Grand Archive candidate Songs", () => {
  for (const apply of [true, false]) {
    it(`offers the inherited replacement on Volant Songstress's own On Enter (apply=${apply})`, () => {
      const game = fixture(0);
      const p = player(game);
      p.materialize(casellaVolantSongstress);
      passEffectsStack(game);
      expect(empower(game)).toBe(0);
      replace(game, apply);
      advanceToMain(game, p.id);
      expect(caster(game).counters.aria ?? 0).toBe(apply ? 2 : 0);
      expect(empower(game)).toBe(apply ? 0 : 2);
      expect(
        game.state.eventHistory.filter(
          (event) => event.type === "keyword-action-performed" && event.action === "empower",
        ),
      ).toHaveLength(apply ? 0 : 1);
    });
  }

  it("uses the inherited option under a level two champion, then pays for a Song and its separate draw", () => {
    const game = fixture(2);
    const p = player(game);
    play(game, heightenSpellcraft, 1);
    replace(game, true);
    expect(empower(game)).toBe(0);
    expect(caster(game).counters.aria).toBe(3);
    const memory = p.zone("memory").length;
    play(game, openingRefrain, 2);
    expect(p.zone("memory")).toHaveLength(memory + 3);
    const song = p.card(skywardRequiem, { zone: "song-deck" });
    answerDecision(game, "resolve-effect-choice", [song.objectId]);
    answerDecision(game, "announce-effect-activation", {});
    expect(caster(game).counters.aria).toBe(2);
    passEffectsStack(game);
    replace(game, true);
    expect(caster(game).counters.aria).toBe(4);
    answerDecision(game, "resolve-optional-effect", true);
    passEffectsStack(game);
    expect(caster(game).counters.aria).toBe(1);
    expect(p.zone("memory")).toHaveLength(memory + 4);
    expect(game.state.stack).toHaveLength(0);
  });

  it("counts Re:Spark by name after a copy ceases, caps X at three, and filters On Premiere", () => {
    const game = fixture();
    const p = player(game),
      q = game.player("player-two");
    for (let i = 0; i < 3; i++) {
      play(game, heightenSpellcraft, 1);
      replace(game, true);
    }
    expect(caster(game).counters.aria).toBe(9);
    const opponent = q.card(spiritOfFire);
    for (const [index, damage] of [3, 4, 5, 5].entries()) {
      play(game, openingRefrain, 2);
      const song = p.card(reSpark, { zone: "song-deck" });
      answerDecision(game, "resolve-effect-choice", [song.objectId]);
      const old = game.state.objects[opponent.objectId]!.damage;
      answerDecision(game, "announce-effect-activation", {
        targets: { "target-1": [opponent.objectId] },
      });
      expect(game.state.stack.filter((item) => item.kind === "triggered-ability")).toHaveLength(
        index === 0 ? 1 : 0,
      );
      passEffectsStack(game);
      if (index === 0) {
        answerDecision(game, "resolve-effect-choice", [
          p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId,
        ]);
        passEffectsStack(game);
      }
      expect(game.state.objects[opponent.objectId]!.damage - old).toBe(damage);
      expect(caster(game).counters.aria).toBe(7 - 2 * index);
      expect(p.cards(reSpark)).toHaveLength(1);
    }
  });
});

type Card = GrandArchiveTestCardDefinition;
function setupSongs(
  songs: Card[],
  {
    hand = [],
    field = [],
    enemy = [],
    banishment = [],
    graveyard = [],
    main = fillers(18),
    reserve = 28,
    levels = 3,
    copies = 4,
    charges = 4,
    spirit = spiritOfFire,
  }: {
    hand?: Card[];
    field?: Card[];
    enemy?: Card[];
    banishment?: Card[];
    graveyard?: Card[];
    main?: Card[];
    reserve?: number;
    levels?: 1 | 2 | 3;
    copies?: number;
    charges?: number;
    spirit?: Card;
  } = {},
) {
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion: spirit,
      lineage: [casellaVolantSongstress, casellaWistfulRefrain, casellaSkysCantatrice].slice(
        0,
        levels,
      ),
      preserveMainDeckOrder: true,
      zones: {
        "song-deck": songs,
        "main-deck": main,
        field,
        banishment,
        graveyard,
        hand: [
          ...hand,
          ...Array.from({ length: copies }, () => openingRefrain),
          ...Array.from({ length: charges }, () => heightenSpellcraft),
          ...fillers(reserve),
        ],
      },
    },
    playerTwo: {
      champion: spiritOfFire,
      lineage: [casellaVolantSongstress, casellaWistfulRefrain],
      zones: { field: enemy, "main-deck": fillers(14), graveyard: [giantTortoise] },
    },
  });
  const p = player(game),
    q = game.player("player-two");
  const power = (id: ReturnType<typeof p.card>["objectId"]) =>
    deriveGrandArchiveNumericProperty(game.state.objects[id]!, "power", {
      program: game.program,
      state: game.state,
      controllerId: p.id,
      bindings: {},
    });
  function charge(count: number) {
    for (let i = 0; i < count; i++) {
      play(game, heightenSpellcraft, 1);
      replace(game, true);
    }
  }
  function sing(song: Card, targets?: Record<string, string[]>) {
    play(game, openingRefrain, 2);
    answerDecision(game, "resolve-effect-choice", [p.card(song, { zone: "song-deck" }).objectId]);
    answerDecision(game, "announce-effect-activation", targets ? { targets } : {});
  }
  function pay(count: number) {
    return p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, count)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
  }
  return { game, p, q, charge, sing, pay, power };
}

describe("Song triggers, targets and effects", () => {
  for (const [item, cost] of [
    [trainingSword, 0],
    [intricateLongbow, 1],
  ] as const) {
    it(`returns opposing cost ${cost} Regalia with Angel in Disguise and draws only for cost one`, () => {
      const { game, p, q, charge, sing } = setupSongs([angelInDisguise], {
        field: [trainingSword],
        enemy: [item],
      });
      charge(2);
      sing(angelInDisguise);
      const target = q.card(item, { zone: "field" }).objectId;
      const before = game.state;
      expect(() =>
        answerDecision(game, "announce-triggered-ability", {
          targets: { regalia: [p.card(trainingSword).objectId] },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
      answerDecision(game, "announce-triggered-ability", { targets: { regalia: [target] } });
      passEffectsStack(game);
      expect(q.card(item).objectId).toBe(target);
      expect(q.zone("material-deck").map((ref) => ref.objectId)).toContain(target);
      expect(q.zone("memory")).toHaveLength(cost);
      expect(caster(game).counters.aria).toBe(2);
      expect(game.state.stack).toHaveLength(0);
    });
  }

  it("limits Sweet Pink Parfait to one graveyard and lets the chosen opponent select a Food", () => {
    const { game, p, q, charge, sing } = setupSongs([sweetPinkParfait], {
      field: [keySlimePudding, woodlandSquirrels],
      graveyard: [blitzMage, fireball],
    });
    charge(1);
    const food = p.card(keySlimePudding).objectId;
    sing(sweetPinkParfait, { diner: [q.id] });
    const burn = p.card(fireball).objectId;
    expect(() =>
      answerDecision(game, "announce-triggered-ability", {
        targets: { "target-graveyard-cards": [burn, q.card(giantTortoise).objectId] },
      }),
    ).toThrow();
    answerDecision(game, "announce-triggered-ability", {
      targets: { "target-graveyard-cards": [burn, p.card(blitzMage).objectId] },
    });
    passEffectsStack(game);
    expect(p.zone("banishment")).toHaveLength(2);
    expect(game.state.decision?.playerId).toBe(q.id);
    expect(() =>
      answerDecision(game, "resolve-effect-choice", [
        p.card(woodlandSquirrels, { zone: "field" }).objectId,
      ]),
    ).toThrow();
    const before = p.zone("memory").length;
    answerDecision(game, "resolve-effect-choice", [food]);
    passEffectsStack(game);
    expect(game.state.objects[food]?.controllerId).toBe(q.id);
    expect(p.zone("memory")).toHaveLength(before + 1);
  });

  it("Chromatic buffs each chosen element independently, then prevents only three damage", () => {
    const { game, p, q, charge, sing } = setupSongs([chromatic], {
      field: [woodlandSquirrels],
      enemy: [giantTortoise],
      hand: [fireball],
    });
    charge(1);
    const ally = p.card(woodlandSquirrels, { zone: "field" }).objectId;
    const target = q.card(giantTortoise, { zone: "field" }).objectId;
    sing(chromatic, { "protected-ally": [target] });
    passEffectsStack(game);
    expect(() => answerDecision(game, "resolve-effect-choice", [target])).toThrow();
    answerDecision(game, "resolve-effect-choice", [ally]);
    answerDecision(game, "resolve-effect-choice", [target]);
    passEffectsStack(game);
    expect(game.state.objects[ally]?.counters.buff).toBe(1);
    expect(game.state.objects[target]?.counters.buff).toBe(1);
    const restored = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    const after = player(restored);
    after.activate(fireball, {
      targets: { "target-1": [target] },
      reservePayment: after
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, 4)
        .map((ref) => ({ kind: "card", cardId: ref.objectId })),
    });
    passEffectsStack(restored);
    expect(restored.state.objects[target]?.temporaryDamage).toBe(1);
    expect(
      restored.state.eventHistory.filter(
        (event) => event.type === "damage-prevented" && event.objectId === target,
      ),
    ).toMatchObject([{ amount: 3 }]);
  });

  it("Aiss Yustera reduces only the next ally cost, with no scavenge above seven influence", () => {
    const { game, p, charge, sing, pay } = setupSongs([aissYustera], {
      hand: [blitzMage, blitzMage],
    });
    charge(2);
    const deckCount = p.zone("main-deck").length;
    sing(aissYustera);
    passEffectsStack(game);
    expect(p.zone("main-deck")).toHaveLength(deckCount - 1);
    play(game, blitzMage, 1);
    expect(p.cards(blitzMage, { zone: "field" })).toHaveLength(1);
    p.expectFailure({
      move: "activate-card",
      cardId: p.card(blitzMage, { zone: "hand" }).objectId,
      reservePayment: pay(1),
    });
    play(game, blitzMage, 3);
    expect(p.cards(blitzMage, { zone: "field" })).toHaveLength(2);
  });

  it("Aiss Yustera scavenges a qualifying ally among the first seven at low influence", () => {
    const { game, p, charge, sing } = setupSongs([aissYustera], {
      reserve: 4,
      copies: 1,
      charges: 2,
      main: [fireball, fireball, heightenSpellcraft, blitzMage, ...fillers(6)],
    });
    charge(2);
    sing(aissYustera);
    passEffectsStack(game);
    expect(p.cards(blitzMage, { zone: "hand" })).toHaveLength(1);
    expect(caster(game).counters.aria).toBe(1);
  });
});

describe("Face-up Song counts", () => {
  for (const count of [0, 1, 4]) {
    it(`repeats Thunderbolt Oratorio ${count} times and updates each face-up bonus`, () => {
      const { game, p, q, charge, sing, power, pay } = setupSongs(
        [sweetPinkParfait, chromatic, angelInDisguise, letMyThunderBeHeard],
        {
          hand: [thunderboltOratorio],
          field: [ampedBandmate, shockbreakerEscort, halfAngelsEcho],
          banishment: [voxilisProgression, voxilisProgression],
        },
      );
      const ally = p.card(ampedBandmate).objectId,
        escort = p.card(shockbreakerEscort).objectId;
      expect(power(ally)).toBe(1);
      expect(power(escort)).toBe(1);
      if (count > 0) {
        charge(4);
        sing(sweetPinkParfait, { diner: [] });
        answerDecision(game, "announce-triggered-ability", {
          targets: { "target-graveyard-cards": [] },
        });
        passEffectsStack(game);
        expect(power(ally)).toBe(2);
      }
      if (count === 4) {
        sing(chromatic, { "protected-ally": [] });
        passEffectsStack(game);
        for (let i = 0; i < 2; i++) answerDecision(game, "resolve-effect-choice", []);
        passEffectsStack(game);
        sing(angelInDisguise);
        answerDecision(game, "announce-triggered-ability", { targets: { regalia: [] } });
        passEffectsStack(game);
        expect(power(ally)).toBe(4);
        expect(power(escort)).toBe(1);
        sing(letMyThunderBeHeard);
        passEffectsStack(game);
        const hand = p.zone("hand").length;
        answerDecision(
          game,
          "resolve-effect-choice",
          p
            .zone("memory")
            .slice(0, 2)
            .map((card) => card.objectId),
        );
        passEffectsStack(game);
        expect(p.zone("hand")).toHaveLength(hand + 2);
        expect(p.zone("banishment")).toHaveLength(4);
      }
      const finale = count === 4 ? 2 : 0;
      expect(power(ally)).toBe(1 + count + finale);
      expect(power(escort)).toBe(1 + (count === 4 ? 3 : 0) + finale);
      const memory = p.zone("memory").length;
      p.activateAbility(halfAngelsEcho, `${halfAngelsEcho.canonicalId}-a1`, {
        reservePayment: pay(4 - count),
      });
      passEffectsStack(game);
      expect(p.zone("memory")).toHaveLength(memory + 5 - count);
      expect(p.cards(halfAngelsEcho, { zone: "banishment" })).toHaveLength(1);
      const target = q.card(spiritOfFire).objectId;
      const start = game.state.eventHistory.length;
      p.activate(thunderboltOratorio, {
        targets: { "target-1": [target] },
        reservePayment: pay(3),
      });
      passEffectsStack(game);
      expect(
        game.state.eventHistory
          .slice(start)
          .filter((event) => event.type === "damage-marked" && event.objectId === target),
      ).toHaveLength(count);
      expect(game.state.objects[target]?.damage).toBe(3 * count);
    });
  }
});

describe("Effects that count Song activations and payments", () => {
  it("announces four independent copies before resolving Voxilis Finale Ultimo, with only one premiere", () => {
    const { game, p, q } = setupSongs([reSpark], {
      hand: [voxilisFinaleUltimo],
      banishment: [voxilisProgression, voxilisProgression],
    });
    const foe = q.card(spiritOfFire).objectId;
    play(game, voxilisFinaleUltimo, 15);
    expect(caster(game).counters.aria).toBe(8);
    for (let i = 0; i < 4; i++) {
      answerDecision(game, "resolve-effect-choice", [
        p.card(reSpark, { zone: "song-deck" }).objectId,
      ]);
      answerDecision(game, "announce-effect-activation", { targets: { "target-1": [foe] } });
      expect(caster(game).counters.aria ?? 0).toBe(6 - 2 * i);
      expect(game.state.objects[foe]?.damage).toBe(0);
    }
    expect(game.state.stack.map((item) => item.kind)).toEqual([
      ...Array(4).fill("card-activation"),
      "triggered-ability",
    ]);
    passEffectsStack(game);
    answerDecision(game, "resolve-effect-choice", [
      p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId,
    ]);
    passEffectsStack(game);
    expect(game.state.objects[foe]?.damage).toBe(20);
    expect(p.cards(reSpark)).toHaveLength(1);
  });

  it("applies the Voxilis discount once for each revealed physical Song", () => {
    const { game, p, charge, sing, pay } = setupSongs([sweetPinkParfait], {
      hand: [voxilisFinaleUltimo],
    });
    charge(1);
    sing(sweetPinkParfait, { diner: [] });
    answerDecision(game, "announce-triggered-ability", {
      targets: { "target-graveyard-cards": [] },
    });
    passEffectsStack(game);
    p.expectFailure({
      move: "activate-card",
      cardId: p.card(voxilisFinaleUltimo).objectId,
      reservePayment: pay(12),
    });
    play(game, voxilisFinaleUltimo, 13);
    for (let i = 0; i < 4; i++) answerDecision(game, "resolve-effect-choice", []);
    passEffectsStack(game);
    expect(caster(game).counters.aria).toBe(2);
    expect(p.cards(voxilisFinaleUltimo, { zone: "graveyard" })).toHaveLength(1);
  });

  for (const accept of [true, false]) {
    it(`Vivace grants one separate choice per Aria paid in this resolution (sing=${accept})`, () => {
      const { game, p, charge } = setupSongs([chromatic], {
        hand: [theCantatricesVivace],
        field: [woodlandSquirrels, woodlandSquirrels],
        spirit: spiritOfWind,
      });
      charge(1);
      const allies = p.cards(woodlandSquirrels, { zone: "field" }).map((c) => c.objectId);
      play(game, theCantatricesVivace, 3);
      if (accept) {
        answerDecision(game, "resolve-effect-choice", [p.card(chromatic).objectId]);
        answerDecision(game, "announce-effect-activation", { targets: { "protected-ally": [] } });
        answerDecision(game, "resolve-effect-choice", [allies[0]]);
        answerDecision(game, "resolve-effect-choice", [allies[0]]);
        passEffectsStack(game);
        answerDecision(game, "resolve-effect-choice", []);
      } else answerDecision(game, "resolve-effect-choice", []);
      passEffectsStack(game);
      expect(game.state.stack).toHaveLength(0);
      expect(allies.map((id) => game.state.objects[id]?.counters.buff ?? 0)).toEqual([
        accept ? 2 : 0,
        0,
      ]);
    });
  }

  it("gates Coruscant IEM on a face-up Fire Song, then damages the singer before the next choice", () => {
    const { game, p, q, charge, sing } = setupSongs([reSpark], { field: [coruscantIem] });
    const id = p.card(coruscantIem).objectId;
    const abilityId = `${coruscantIem.canonicalId}-a1`;
    p.expectFailure({ move: "activate-ability", sourceId: id, abilityId });
    charge(1);
    sing(reSpark, { "target-1": [q.card(spiritOfFire).objectId] });
    passEffectsStack(game);
    answerDecision(game, "resolve-effect-choice", [
      p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId,
    ]);
    passEffectsStack(game);
    p.activateAbility(coruscantIem, abilityId);
    passEffectsStack(game);
    expect(caster(game).damage).toBe(3);
    answerDecision(game, "resolve-effect-choice", []);
    expect(game.state.objects[id]?.zone).toBe("banishment");
  });

  it("Kizuna checks the printed Aria against its current buffs and stops at the cost", () => {
    const { game, p, q, charge, sing } = setupSongs([reSpark], { field: [kizunaAiVirtualArtist] });
    charge(2);
    const artist = p.card(kizunaAiVirtualArtist).objectId;
    for (let i = 0; i < 3; i++) {
      sing(reSpark, { "target-1": [q.card(spiritOfFire).objectId] });
      const decision = game.state.decision;
      if (decision?.kind === "order-triggered-abilities")
        answerDecision(game, decision.kind, decision.pendingTriggerIds);
      passEffectsStack(game);
      if (!i) {
        answerDecision(game, "resolve-effect-choice", [
          p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId,
        ]);
        passEffectsStack(game);
      }
      expect(game.state.objects[artist]?.counters.buff).toBe(Math.min(2, i + 1));
    }
  });

  it("Final Refrain counts each payment once and uses the amount removed", () => {
    const { game, q, charge, sing } = setupSongs([chromatic], { field: [finalRefrain] });
    charge(1);
    sing(chromatic, { "protected-ally": [] });
    const ordering = game.state.decision;
    if (ordering?.kind === "order-triggered-abilities")
      answerDecision(game, ordering.kind, ordering.pendingTriggerIds);
    const target = q.card(spiritOfFire).objectId;
    answerDecision(game, "announce-triggered-ability", { targets: { "target-1": [target] } });
    passEffectsStack(game);
    expect(game.state.objects[target]?.damage).toBe(3);
  });

  it("does not grant a Song for the single opposing draw from Angelic Barrette", () => {
    const { game, p, q } = setupSongs([skywardRequiem], { field: [angelicBarrette] });
    p.activateAbility(angelicBarrette, `${angelicBarrette.canonicalId}-a1`);
    passEffectsStack(game);
    expect(q.zone("memory")).toHaveLength(1);
    expect(p.zone("memory")).toHaveLength(0);
    expect(game.state.decision).toBeNull();
    expect(p.cards(angelicBarrette, { zone: "banishment" })).toHaveLength(1);
  });
});

describe("Timing and access to the material deck", () => {
  for (const available of [1, 2]) {
    it(`Incantation charges one more on the next player's champion while allowing materialization (memory ${available})`, () => {
      const game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion: spiritOfWater,
          zones: { hand: [songstressIncantation, ...fillers(2)], "main-deck": fillers(8) },
        },
        playerTwo: {
          champion: spiritOfWater,
          zones: {
            memory: fillers(available),
            "material-deck": [casellaVolantSongstress, casellaSkysCantatrice],
            "main-deck": fillers(8),
          },
        },
      });
      const q = game.player("player-two");
      play(game, songstressIncantation, 2);
      expect(game.state.ruleModifications).toHaveLength(2);
      for (let i = 0; i < 32; i++) {
        const wait = game.waitState();
        if (wait.kind === "materialization-choice" && wait.playerId === q.id) break;
        if (wait.kind !== "opportunity") throw new Error(wait.kind);
        game.player(wait.playerId).pass();
      }
      expect(game.waitState()).toMatchObject({ kind: "materialization-choice", playerId: q.id });
      if (available === 1) {
        const before = game.state;
        q.expectFailure({ move: "materialize", cardId: q.card(casellaVolantSongstress).objectId });
        expect(game.state).toEqual(before);
      } else {
        q.materialize(casellaVolantSongstress);
        passEffectsStack(game);
        expect(q.zone("banishment")).toHaveLength(2);
        expect(game.state.objects[q.card(spiritOfWater).objectId]?.activeDefinitionId).toBe(
          casellaVolantSongstress.canonicalId,
        );
        answerDecision(game, "choose-replacement", false);
        passEffectsStack(game);
      }
      advanceToMain(game, player(game).id, game.state.turn.number);
      expect(game.state.ruleModifications).toHaveLength(0);
    });
  }

  it("Incantation prevents voluntary champion banishment and its dependent draw", () => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion: spiritOfWater,
        zones: { hand: [songstressIncantation, ...fillers(2)], "main-deck": fillers(8) },
      },
      playerTwo: {
        champion: spiritOfWater,
        zones: {
          hand: [weightOfLookingUp, ...fillers(3)],
          "material-deck": [casellaSkysCantatrice],
          "main-deck": fillers(8),
        },
      },
    });
    const q = game.player("player-two");
    play(game, songstressIncantation, 2);
    advanceToMain(game, q.id);
    q.activate(weightOfLookingUp, {
      reservePayment: q
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, 3)
        .map((ref) => ({ kind: "card", cardId: ref.objectId })),
    });
    passEffectsStack(game);
    if (game.state.decision?.kind === "resolve-optional-effect") {
      answerDecision(game, "resolve-optional-effect", true);
      if (game.state.decision)
        answerDecision(game, "resolve-effect-choice", [q.card(casellaSkysCantatrice).objectId]);
    }
    passEffectsStack(game);
    expect(q.cards(casellaSkysCantatrice, { zone: "material-deck" })).toHaveLength(1);
    expect(q.zone("memory")).toHaveLength(3);
  });

  for (const mode of ["draw", "sing"]) {
    it(`Electra needs an opponent turn, an allied death, and the reserve cost before choosing ${mode}`, () => {
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: "playerTwo",
        playerOne: {
          champion: spiritOfFire,
          lineage: [casellaVolantSongstress, casellaWistfulRefrain, casellaSkysCantatrice],
          zones: {
            hand: fillers(4),
            field: [woodlandSquirrels],
            "main-deck": fillers(8),
            "material-deck": [electraStormlightBeacon],
            "song-deck": [reSpark],
          },
        },
        playerTwo: {
          champion: spiritOfFire,
          zones: { hand: [fireball, ...fillers(4)], "main-deck": fillers(8) },
        },
      });
      const p = player(game),
        q = game.player("player-two");
      const source = p.card(electraStormlightBeacon);
      const reservePayment = p
        .zone("hand")
        .slice(0, 3)
        .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
      const command = { move: "activate-card" as const, cardId: source.objectId, reservePayment };
      q.pass();
      p.expectFailure(command);
      p.pass();
      const victim = p.card(woodlandSquirrels, { zone: "field" }).objectId;
      q.activate(fireball, {
        targets: { "target-1": [victim] },
        reservePayment: q
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((ref) => ({ kind: "card", cardId: ref.objectId })),
      });
      passEffectsStack(game);
      expect(game.state.objects[victim]?.zone).toBe("graveyard");
      if (game.waitState().kind === "opportunity" && game.state.opportunity?.holderId === q.id)
        q.pass();
      p.expectFailure({ ...command, reservePayment: reservePayment.slice(0, 2) });
      p.execute(command);
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]?.zone).toBe("field");
      if (game.waitState().kind === "opportunity" && game.state.opportunity?.holderId === q.id)
        q.pass();
      p.activateAbility(electraStormlightBeacon, `${electraStormlightBeacon.canonicalId}-a2`, {
        modeIds: [mode],
      });
      passEffectsStack(game);
      if (mode === "sing") answerDecision(game, "resolve-effect-choice", []);
      expect(p.zone("memory")).toHaveLength(mode === "draw" ? 4 : 3);
      expect(p.cards(electraStormlightBeacon, { zone: "banishment" })).toHaveLength(1);
    });
  }
});
