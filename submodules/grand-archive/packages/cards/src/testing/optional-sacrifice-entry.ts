import { expect, it } from "vitest";
import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  deriveGrandArchiveNumericProperty,
  type GrandArchiveObjectId,
} from "@tcg/grand-archive-engine/runtime";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../cards/DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../cards/AMB/weapons/training-sword.ts";
import { powercell } from "../cards/MRC/tokens/powercell.ts";
import { fireball } from "../cards/DOA/actions/fireball.ts";
import { spiritOfFire } from "../cards/DOA/champions/spirit-of-fire.ts";
import {
  createClassBonusTestChampion,
  grantTestChampionLevel,
} from "./class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "./decisions.ts";
import { destroyEntrySource, resolveEntryTop, restoreImbuedEntry } from "./imbued-entry.ts";

/** Printed On Enter sacrifice contracts shared by Peppered Chef and Gray Lupindroid. */
export function proveOptionalSacrificeEntry(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  reward: "power" | "buff-memory",
) {
  const fuel = reward === "power" ? giantTortoise : powercell;
  function fixture(count = 2, matching = true, deckSize = 3) {
    const champion = createClassBonusTestChampion(card, matching, "activation-discount");
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          hand: [card, fuel, woodlandSquirrels, woodlandSquirrels],
          field: [
            trainingSword,
            ...(reward === "buff-memory" ? [card] : []),
            ...Array.from({ length: count }, () => fuel),
          ],
          graveyard: [fuel],
          "main-deck": Array.from({ length: deckSize }, () => woodlandSquirrels),
        },
      },
      playerTwo: {
        champion: grantTestChampionLevel(spiritOfFire, 2),
        zones: {
          field: [fuel],
          hand: [fireball, ...Array.from({ length: 4 }, () => woodlandSquirrels)],
          "main-deck": [woodlandSquirrels, woodlandSquirrels],
        },
      },
    });
    const p = game.player("player-one"),
      source = p.card(card, { zone: "hand" }).objectId;
    const offField = [
      p.card(fuel, { zone: "hand" }).objectId,
      p.card(fuel, { zone: "graveyard" }).objectId,
    ];
    p.activate(p.card(card, { zone: "hand" }), {
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((ref) => ({ kind: "card", cardId: ref.objectId })),
    });
    resolveEntryTop(game);
    const ids = p.cards(fuel, { zone: "field" }).map((ref) => ref.objectId);
    return { game, p, source, ids, offField };
  }
  function baseline(game: GrandArchiveTestEngine) {
    const p = game.player("player-one");
    return { hand: p.zone("hand"), memory: p.zone("memory"), deck: p.zone("main-deck") };
  }
  function outcome(
    game: GrandArchiveTestEngine,
    source: GrandArchiveObjectId,
    before: ReturnType<typeof baseline>,
    accepted: boolean,
    departed = false,
  ) {
    const p = game.player("player-one"),
      object = game.state.objects[source]!;
    expect(p.zone("hand")).toEqual(before.hand);
    expect(p.zone("memory")).toEqual([
      ...before.memory,
      ...(accepted && reward === "buff-memory" ? before.deck.slice(0, 1) : []),
    ]);
    expect(p.zone("main-deck")).toEqual(
      accepted && reward === "buff-memory" ? before.deck.slice(1) : before.deck,
    );
    // Naming 1 and 5. Only the object that triggered the ability can receive
    // the counter. Its card in the graveyard and a second copy cannot.
    expect(object.counters.buff ?? 0).toBe(
      !departed && accepted && reward === "buff-memory" ? 1 : 0,
    );
    if (reward === "buff-memory") {
      const others = p.cards(card, { zone: "field" }).filter((ref) => ref.objectId !== source);
      expect(others).toHaveLength(1);
      expect(game.state.objects[others[0]!.objectId]?.counters.buff ?? 0).toBe(0);
    }
    if (!departed) {
      expect(
        deriveGrandArchiveNumericProperty(object, "power", {
          program: game.program,
          state: game.state,
          controllerId: p.id,
          bindings: {},
        }),
      ).toBe(2 + (accepted ? (reward === "power" ? 2 : 1) : 0));
    }
    expect(object.zone).toBe(departed ? "graveyard" : "field");
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
  }
  for (const departed of [false, true])
    for (const count of [1, 2])
      it(`sacrifices exactly one eligible object with ${count} available, source departed=${departed}, across restoration`, () => {
        const { game, source, ids } = fixture(count);
        if (departed) destroyEntrySource(game, source);
        const before = baseline(game);
        passEffectsStack(game);
        answerDecision(game, "resolve-optional-effect", true);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          if (current.state.decision?.kind === "resolve-effect-choice")
            answerDecision(current, "resolve-effect-choice", [ids[0]!]);
          passEffectsStack(current);
          expect(current.state.zones[current.player("player-one").id].field).not.toContain(ids[0]);
          if (count === 2) expect(current.state.objects[ids[1]!]!.zone).toBe("field");
          outcome(current, source, before, true, departed);
        }
        expect(copy.state).toEqual(game.state);
      });
  it("declines without sacrificing or receiving a reward", () => {
    const { game, source, ids } = fixture(),
      before = baseline(game);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", false);
    passEffectsStack(game);
    for (const id of ids) expect(game.state.objects[id]?.zone).toBe("field");
    outcome(game, source, before, false);
  });
  it("cannot receive a reward when there is no eligible sacrifice", () => {
    const { game, source } = fixture(0),
      before = baseline(game);
    passEffectsStack(game);
    if (game.state.decision?.kind === "resolve-optional-effect") {
      expect(() => answerDecision(game, "resolve-optional-effect", true)).toThrow();
      answerDecision(game, "resolve-optional-effect", false);
      passEffectsStack(game);
    }
    outcome(game, source, before, false);
  });
  it("rejects self, foreign, wrong-zone, wrong-type, empty and repeated sacrifices atomically", () => {
    const { game, p, source, ids, offField } = fixture(),
      before = baseline(game);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", true);
    const d = game.state.decision;
    if (d?.kind !== "resolve-effect-choice") throw new Error("Expected sacrifice choice");
    const state = structuredClone(game.state);
    for (const answer of [
      [],
      [source],
      [p.card(trainingSword).objectId],
      [offField[0]!],
      [offField[1]!],
      [game.player("player-two").card(fuel).objectId],
      ids,
      [ids[0]!, ids[0]!],
    ]) {
      expect(() => answerDecision(game, "resolve-effect-choice", answer)).toThrow();
      expect(game.state).toEqual(state);
    }
    game.player("player-two").expectFailure({
      move: "answer-decision",
      decisionId: d.id,
      stateVersion: d.stateVersion,
      answer: [ids[0]!],
    });
    expect(game.state).toEqual(state);
    answerDecision(game, "resolve-effect-choice", [ids[0]!]);
    passEffectsStack(game);
    outcome(game, source, before, true);
  });
  if (reward === "buff-memory") {
    it("requires Tamer class bonus for the entry trigger", () => {
      const { game, source, ids } = fixture(2, false),
        before = baseline(game);
      passEffectsStack(game);
      outcome(game, source, before, false);
      for (const id of ids) expect(game.state.objects[id]?.zone).toBe("field");
    });
    for (const accept of [false, true])
      it(`only the accepted draw loses to an empty deck: ${accept}`, () => {
        const { game, ids } = fixture(1, true, 0);
        passEffectsStack(game);
        answerDecision(game, "resolve-optional-effect", accept);
        if (accept && game.state.decision?.kind === "resolve-effect-choice")
          answerDecision(game, "resolve-effect-choice", [ids[0]!]);
        passEffectsStack(game);
        expect(game.state.players[game.player("player-one").id]?.lost).toBe(accept);
      });
  } else {
    it("expires the power increase at end of turn without adding a buff counter", () => {
      const { game, p, source, ids } = fixture();
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", true);
      answerDecision(game, "resolve-effect-choice", [ids[0]!]);
      passEffectsStack(game);
      const stat = () =>
        deriveGrandArchiveNumericProperty(game.state.objects[source]!, "power", {
          program: game.program,
          state: game.state,
          controllerId: p.id,
          bindings: {},
        });
      expect(stat()).toBe(4);
      expect(game.state.objects[source]?.counters.buff ?? 0).toBe(0);
      advanceToMain(game, game.player("player-two").id);
      expect(stat()).toBe(2);
    });
  }
}
