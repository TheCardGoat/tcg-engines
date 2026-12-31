import { it, expect } from "vitest";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { passEffectsStack, advanceToMain, answerDecision } from "./testing/decisions.ts";
import { cardScenario, copies } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import {
  casellasEncore,
  casellasIndomitableHymn,
  casellasPoise,
  casellasPrelude,
  volantSongsCall,
  flaringCadenza,
  foresesConfession,
  foreseFervidCantor,
  skywardRequiem,
  vitrifyingBallad,
  fireball,
  cpuBot,
  openingRefrain,
  scherzoConBrio,
} from "./testing/review-set.ts";

const aria = entryConditionResponse("aria-payment", {
  kind: "add-counter",
  subject: { kind: "champion", player: "controller" },
  counter: "aria",
  amount: 1,
});

for (const [card, price] of [
  [casellasPrelude, 2],
  [casellasEncore, 3],
  [casellasPoise, 3],
  [casellasIndomitableHymn, 3],
  [volantSongsCall, 1],
] as const) {
  for (const sing of [false, true]) {
    it(`${card.slug} offers Skyward Requiem only to Casella, bonus=${sing}`, () => {
      const encore = card === casellasEncore;
      const { p, q, game, object, activateFor } = cardScenario(card, {
        reserve: 6,
        name: sing ? "Casella" : "Lorraine",
        zones: {
          field: [cpuBot],
          hand: [aria, ...(encore ? [] : [card])],
          graveyard: encore ? [card] : [],
          "song-deck": [skywardRequiem],
          "main-deck": copies(6),
        },
        opponent: { field: [cpuBot], "main-deck": copies(6) },
      });
      const bot = p.card(cpuBot),
        song = p.card(skywardRequiem),
        hero = p.zone("field")[0]!,
        source = p.card(card);
      p.activate(aria);
      passEffectsStack(game);
      activateFor(
        source,
        price,
        encore
          ? { activationMethod: "ephemerate" }
          : card === volantSongsCall
            ? { targets: { ally: [bot.objectId] } }
            : {},
      );
      if (encore) expect(object(source).states.has("ephemeral")).toBe(true);
      passEffectsStack(game);
      if (card === volantSongsCall) expect(object(bot).zone).toBe("hand");
      if (card === casellasPoise) expect(object(source).zone).toBe("field");
      if (sing) {
        expect(game.state.decision?.kind).toBe("resolve-effect-choice");
        answerDecision(game, "resolve-effect-choice", [song.objectId]);
        answerDecision(game, "announce-effect-activation", {});
        passEffectsStack(game);
        if (game.state.decision?.kind === "resolve-optional-effect") {
          answerDecision(game, "resolve-optional-effect", false);
          passEffectsStack(game);
        }
      }
      expect(game.state.decision).toBeNull();
      if (encore) {
        expect(object(source).zone).toBe("banishment");
        expect(object(source).states.has("ephemeral")).toBe(false);
      }
      expect(object(song).zone).toBe("song-deck");
      expect(object(song).facing).toBe(sing ? "face-up" : "face-down");
      expect(object(hero).counters.aria ?? 0).toBe(sing ? 0 : 1);
      expect(game.state.players[p.id]!.states.empower ?? 0).toBe(sing ? 2 : 0);
      if (card === casellasIndomitableHymn) {
        const immune = (ref: typeof bot) =>
          grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
            (k) => k.name === "immortality",
          );
        expect(immune(bot)).toBe(true);
        expect(immune(q.card(cpuBot))).toBe(false);
        advanceToMain(game, q.id);
        expect(immune(bot)).toBe(false);
      }
    });
  }
}

for (const melody of [false, true]) {
  it(`Flaring Cadenza grants empowerment only after a Melody, melody=${melody}`, () => {
    const { game, p, activateFor } = cardScenario(flaringCadenza, {
      reserve: 5,
      zones: { hand: [flaringCadenza, openingRefrain], "main-deck": copies(3) },
    });
    if (melody) {
      activateFor(openingRefrain, 2);
      passEffectsStack(game);
    }
    activateFor(flaringCadenza, 2);
    passEffectsStack(game);
    expect(game.state.players[p.id]!.states.empower ?? 0).toBe(melody ? 2 : 0);
  });
}

for (const forese of [true, false]) {
  it(`Forese's Confession counts allies and also requires Forese to sing, present=${forese}`, () => {
    const { p, game, activateFor } = cardScenario(foresesConfession, {
      name: "Casella",
      reserve: 4,
      zones: {
        hand: [aria, foresesConfession],
        field: forese ? [cpuBot, foreseFervidCantor] : [cpuBot],
        "song-deck": [skywardRequiem],
        "main-deck": copies(7),
      },
    });
    p.activate(aria);
    passEffectsStack(game);
    activateFor(foresesConfession, 2);
    passEffectsStack(game);
    if (forese) {
      answerDecision(game, "resolve-optional-effect", false);
      passEffectsStack(game);
      answerDecision(game, "resolve-effect-choice", []);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(game.state.players[p.id]!.states.empower).toBe(forese ? 3 : 2);
  });
}

it("Scherzo con Brio allows exactly six fire cards for Kindle before damaging the chosen unit", () => {
  const { p, q, game, object } = cardScenario(scherzoConBrio, {
    life: 30,
    zones: { hand: [scherzoConBrio], graveyard: [...copies(7, fireball), cpuBot] },
  });
  const enemy = q.zone("field")[0]!;
  const use = (n: number) =>
    p.activate(scherzoConBrio, {
      kindleCardIds: p
        .cards(fireball)
        .slice(0, n)
        .map((c) => c.objectId),
      targets: { "target-1": [enemy.objectId] },
    });
  expect(() => use(7)).toThrow();
  expect(() => use(5)).toThrow();
  use(6);
  passEffectsStack(game);
  expect(object(enemy).damage).toBe(4);
  expect(p.cards(fireball, { zone: "banishment" })).toHaveLength(6);
});

for (const setup of ["no-melody", "decline", "sing"]) {
  it(`Vitrifying Ballad counts previously turned Songs and Fire cards after discarding, setup=${setup}`, () => {
    const { p, q, game, object, activateFor } = cardScenario(vitrifyingBallad, {
      name: "Casella",
      life: 25,
      reserve: 7,
      zones: {
        hand: [aria, casellasPrelude, vitrifyingBallad],
        "main-deck": [fireball, ...copies(5)],
        "song-deck": [skywardRequiem],
        graveyard: [fireball],
      },
      opponent: { graveyard: [fireball] },
    });
    const top = p.zone("main-deck")[0]!;
    if (setup !== "no-melody") {
      p.activate(aria);
      passEffectsStack(game);
      activateFor(casellasPrelude, 2);
      passEffectsStack(game);
      answerDecision(
        game,
        "resolve-effect-choice",
        setup === "sing" ? [p.card(skywardRequiem).objectId] : [],
      );
      if (setup === "sing") answerDecision(game, "announce-effect-activation", {});
      passEffectsStack(game);
      if (game.state.decision?.kind === "resolve-optional-effect") {
        answerDecision(game, "resolve-optional-effect", false);
        passEffectsStack(game);
      }
    }
    activateFor(vitrifyingBallad, 3);
    passEffectsStack(game);
    if (setup === "sing") {
      expect(object(top).zone).toBe("hand");
      answerDecision(game, "resolve-effect-choice", [top.objectId]);
      passEffectsStack(game);
      expect(object(top).zone).toBe("graveyard");
    } else expect(object(top).zone).toBe("main-deck");
    expect(object(p.zone("field")[0]!).damage).toBe(0);
    expect(object(q.zone("field")[0]!).damage).toBe(
      setup === "sing" ? 4 : setup === "decline" ? 3 : 0,
    );
  });
}
