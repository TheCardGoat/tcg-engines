import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveCharacteristics } from "@tcg/grand-archive-engine/runtime";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";
import { glacialGuidance } from "../../DOA/actions/glacial-guidance.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { cosmicBolt } from "../../SP4/actions/cosmic-bolt.ts";
import { transcendentalRite } from "./transcendental-rite.ts";

/** @covers tAiiMGZJXp-a2 */
for (const actor of ["p1", "p2"])
  it(`${actor}: gains Ascendant permanently and enables basic elements for this turn`, () => {
    const champion = createClassBonusTestChampion(transcendentalRite, false, "activation-discount");
    const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
    const owner = {
      champion,
      zones: {
        field: [transcendentalRite, giantTortoise],
        hand: [
          favorableWinds,
          favorableWinds,
          glacialGuidance,
          glacialGuidance,
          sparkAlight,
          sparkAlight,
          cosmicBolt,
          ...Array.from({ length: 10 }, () => woodlandSquirrels),
        ],
        "main-deck": deck,
      },
    };
    const foe = { champion, zones: { field: [giantTortoise], "main-deck": deck } };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    let p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      source = p.card(transcendentalRite),
      hero = p.card(champion),
      enemy = q.card(champion),
      ally = p.card(giantTortoise);
    const traits = (id: typeof hero.objectId) =>
      deriveGrandArchiveCharacteristics(game.state.objects[id]!, {
        program: game.program,
        state: game.state,
        controllerId: game.player(actor).id,
        bindings: {},
      });
    const pay = (n: number) =>
      game
        .player(actor)
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, n)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    const castWind = () =>
      game.player(actor).activate(game.player(actor).cards(favorableWinds, { zone: "hand" })[0]!, {
        reservePayment: pay(1),
      });
    const castWater = () =>
      game.player(actor).activate(game.player(actor).cards(glacialGuidance, { zone: "hand" })[0]!, {
        reservePayment: pay(1),
        targets: { "target-1": [ally.objectId] },
      });
    const castFire = () =>
      game.player(actor).activate(game.player(actor).cards(sparkAlight, { zone: "hand" })[0]!, {
        reservePayment: pay(2),
        targets: { "target-1": [enemy.objectId] },
      });
    const castAstra = () =>
      game.player(actor).activate(cosmicBolt, {
        reservePayment: pay(3),
        targets: { "target-1": [enemy.objectId] },
      });
    const before = structuredClone(game.state);
    for (const cast of [castWind, castWater, castFire, castAstra]) {
      expect(cast).toThrow();
      expect(game.state).toEqual(before);
    }
    p.activateAbility(source, "tAiiMGZJXp-a2");
    expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
    expect(traits(hero.objectId).subtypes).not.toContain("ASCENDANT");
    game = restoreImbuedEntry(game);
    p = game.player(actor);
    q = game.player(q.id);
    passEffectsStack(game);
    expect(traits(hero.objectId).subtypes).toContain("ASCENDANT");
    expect(traits(hero.objectId).types).toContain("CHAMPION");
    expect(traits(enemy.objectId).subtypes).not.toContain("ASCENDANT");
    const after = structuredClone(game.state);
    expect(castAstra).toThrow();
    expect(game.state).toEqual(after);
    castWind();
    passEffectsStack(game);
    castWater();
    passEffectsStack(game);
    castFire();
    passEffectsStack(game);
    advanceToMain(game, actor, game.state.turn.number);
    expect(traits(hero.objectId).subtypes).toContain("ASCENDANT");
    const expired = structuredClone(game.state);
    for (const cast of [castWind, castWater, castFire, castAstra]) {
      expect(cast).toThrow();
      expect(game.state).toEqual(expired);
    }
  });
