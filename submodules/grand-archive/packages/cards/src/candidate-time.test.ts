import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  serializeGrandArchiveMatchSnapshot,
  restoreGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/runtime";
import { advanceToMain, passEffectsStack } from "./testing/decisions.ts";
import { temporalSpectrometer } from "./cards/ALC/items/temporal-spectrometer.ts";
import { arisannaAstralZenith } from "./cards/ALC/champions/arisanna-astral-zenith.ts";
import { arisannaMasterAlchemist } from "./cards/ALC/champions/arisanna-master-alchemist.ts";
import { arisannaHerbalistProdigy } from "./cards/ALC/champions/arisanna-herbalist-prodigy.ts";
import { spiritOfFire } from "./cards/DOA/champions/spirit-of-fire.ts";
import { woodlandSquirrels } from "./cards/DOA/allies/woodland-squirrels.ts";
import { timeDilation } from "./testing/review-set.ts";

describe("Time Dilation", () => {
  it("requires a time counter, sacrifices the object, banishes the action and returns to normal order after the extra turn", () => {
    const deck = Array.from({ length: 9 }, () => woodlandSquirrels);
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion: spiritOfFire,
        lineage: [arisannaHerbalistProdigy, arisannaMasterAlchemist, arisannaAstralZenith],
        zones: {
          field: [temporalSpectrometer],
          hand: [timeDilation, ...deck.slice(0, 5)],
          "main-deck": deck,
        },
      },
      playerTwo: { champion: spiritOfFire, zones: { "main-deck": deck } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    const source = p.card(temporalSpectrometer).objectId;
    const command = {
      move: "activate-card" as const,
      cardId: p.card(timeDilation).objectId,
      costSelections: [[source]],
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
    };
    const start = game.state.turn.number;
    const before = structuredClone(game.state);
    expect(game.tryExecute(p.id, command).ok).toBe(false);
    expect(game.state).toEqual(before);
    p.activateAbility(temporalSpectrometer, "h23qu7d6so-a2");
    passEffectsStack(game);
    expect(game.state.objects[source]?.counters["named:time"]).toBe(1);
    game.execute(p.id, command);
    expect(p.card(temporalSpectrometer, { zone: "banishment" }).objectId).toBe(source);
    expect(p.zone("memory")).toHaveLength(5);
    expect(game.state.turn.extraTurns).toBeUndefined();
    passEffectsStack(game);
    expect(p.cards(timeDilation, { zone: "banishment" })).toHaveLength(1);
    expect(game.state.turn.extraTurns).toEqual({ resumeAfter: p.id, pending: [p.id] });
    const restored = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    for (const branch of [game, restored]) {
      advanceToMain(branch, p.id, start);
      expect(branch.state.turn.number).toBe(start + 1);
      expect(branch.player(p.id).zone("memory")).toHaveLength(0);
      advanceToMain(branch, q.id, start + 1);
      expect(branch.state.turn.number).toBe(start + 2);
      expect(branch.state.turn.extraTurns).toBeUndefined();
    }
    expect(restored.state.turn).toEqual(game.state.turn);
  });
});
