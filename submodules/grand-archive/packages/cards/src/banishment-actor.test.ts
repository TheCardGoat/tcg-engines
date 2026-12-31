import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { lineageTestChampion } from "./testing/champion-lineage.ts";
import { enableAllTestElements, requireSingleFace } from "./testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { restoreImbuedEntry } from "./testing/imbued-entry.ts";
import { woodlandSquirrels } from "./cards/DOA/allies/woodland-squirrels.ts";
import { fireball } from "./cards/DOA/actions/fireball.ts";
import { forgetfulConcoction } from "./cards/HVN/items/forgetful-concoction.ts";
import { liquidAmnesia } from "./cards/MRC/items/liquid-amnesia.ts";
import { sashaPurifyingAcolyte } from "./cards/RDO/allies/sasha-purifying-acolyte.ts";
import { tristanShadowreaver } from "./cards/MRC/champions/tristan-shadowreaver.ts";

// These cases certify the event performer only; they do not mark all printed abilities covered.
function cleric(): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  const card = enableAllTestElements(lineageTestChampion("Cleric", 0));
  return {
    ...card,
    layout: {
      kind: "single-faced",
      face: {
        ...requireSingleFace(card),
        typeLine: {
          supertypes: [],
          types: ["CHAMPION"],
          classes: ["CLERIC"],
          subtypes: ["CLERIC"],
        },
      },
    },
  };
}
function expectActor(game: GrandArchiveTestEngine, ids: readonly string[], actor: string) {
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids)
    expect(
      game.state.eventHistory.findLast(
        (event) =>
          event.type === "object-moved" && event.objectId === id && event.to === "banishment",
      ),
    ).toMatchObject({ actorId: actor });
}
describe("Banishment instructions distinguish performer from zone owner", () => {
  it("Forgetful Concoction's controller banishes opposing memory", () => {
    const champion = cleric();
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          field: [forgetfulConcoction],
          "main-deck": [woodlandSquirrels, woodlandSquirrels],
        },
      },
      playerTwo: { champion, zones: { memory: [woodlandSquirrels, fireball, woodlandSquirrels] } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    p.activateAbility(forgetfulConcoction, "7kr1haizu8-a3", {
      targets: { "target-opponent": [q.id] },
    });
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      const banished = current.player(q.id).zone("banishment");
      expect(banished).toHaveLength(2);
      expectActor(
        current,
        banished.map((c) => c.objectId),
        p.id,
      );
      expect(current.player(p.id).zone("hand")).toHaveLength(1);
    }
    expect(copy.state).toEqual(game.state);
  });
  it("Liquid Amnesia's controller banishes from the targeted player's memory after paying its sacrifice", () => {
    const champion = cleric();
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          field: [liquidAmnesia],
          "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
        },
      },
      playerTwo: {
        champion,
        zones: {
          hand: [fireball, ...Array.from({ length: 4 }, () => woodlandSquirrels)],
          "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
        },
      },
    });
    const p = game.player("player-one"),
      q = game.player("player-two"),
      source = p.card(liquidAmnesia);
    for (let age = 0; age < 2; age++) {
      advanceToMain(game, q.id);
      advanceToMain(game, p.id);
    }
    advanceToMain(game, q.id);
    q.activate(fireball, {
      reservePayment: q
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, 4)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      targets: { "target-1": [p.card(champion).objectId] },
    });
    passEffectsStack(game);
    advanceToMain(game, p.id);
    expect(game.state.objects[source.objectId]?.counters["named:age"]).toBe(3);
    p.activateAbility(source, "k0hliqs2hi-a3", { targets: { "target-player": [q.id] } });
    expect(game.state.objects[source.objectId]?.zone).toBe("graveyard");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      const banished = current.player(q.id).zone("banishment");
      expect(banished).toHaveLength(1);
      expectActor(
        current,
        banished.map((c) => c.objectId),
        p.id,
      );
    }
    expect(copy.state).toEqual(game.state);
  });
  it("Sasha's controller performs the whole graveyard banishment when Foster resolves", () => {
    const champion = cleric();
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: "playerTwo",
      playerOne: {
        champion,
        zones: {
          field: [sashaPurifyingAcolyte],
          graveyard: [woodlandSquirrels],
          "main-deck": [woodlandSquirrels, woodlandSquirrels],
        },
      },
      playerTwo: {
        champion,
        zones: { graveyard: [fireball], "main-deck": [woodlandSquirrels, woodlandSquirrels] },
      },
    });
    const p = game.player("player-one"),
      q = game.player("player-two"),
      cards = [...p.zone("graveyard"), ...q.zone("graveyard")];
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      advanceToMain(current, p.id);
      expect(
        current.state.objects[
          current.player(p.id).card(sashaPurifyingAcolyte).objectId
        ]?.states.has("fostered"),
      ).toBe(true);
      for (const ref of cards) expect(current.state.objects[ref.objectId]?.zone).toBe("banishment");
      expectActor(
        current,
        cards.map((c) => c.objectId),
        p.id,
      );
    }
    expect(copy.state).toEqual(game.state);
  });
  it("Tristan's controller banishes the opposing deck cards on entering", () => {
    const champion = lineageTestChampion("Tristan", 0);
    const game = GrandArchiveTestEngine.startFixture({
      phase: "materialize",
      playerOne: {
        champion,
        lineage: [lineageTestChampion("Tristan", 1), lineageTestChampion("Tristan", 2)],
        zones: {
          "material-deck": [tristanShadowreaver],
          memory: [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
        },
      },
      playerTwo: {
        champion,
        zones: { "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels) },
      },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    p.materialize(tristanShadowreaver);
    passEffectsStack(game);
    answerDecision(game, "announce-triggered-ability", { targets: { "target-opponent": [q.id] } });
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      const banished = current.player(q.id).zone("banishment");
      expect(banished).toHaveLength(4);
      expectActor(
        current,
        banished.map((c) => c.objectId),
        p.id,
      );
      for (const ref of banished)
        expect(current.state.objects[ref.objectId]?.facing).toBe("face-down");
    }
    expect(copy.state).toEqual(game.state);
  });
});
