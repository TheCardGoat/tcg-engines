import { describe } from "vitest";

import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { pelagicFatestone } from "./pelagic-fatestone.ts";

/** @covers tqkkyf4ktr-a1 */
describe("Pelagic Fatestone — entry draw", () => {
  proveOnEnterDraw({
    card: pelagicFatestone,
    abilityId: "tqkkyf4ktr-a1",
    cost: { kind: "reserve", amount: 4 },
    destination: "memory",
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { fluteOfTaming } from "../../DOA/items/flute-of-taming.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
/** @covers tqkkyf4ktr-a2 */
describe("Pelagic Fatestone — floating memory transformed return", () => {
  for (const matching of [false, true])
    for (const origin of ["memory", "graveyard"] as const)
      it(`Guo Jia=${matching}, origin=${origin}`, () => {
        const base = enableAllTestElements(
          createClassBonusTestChampion(pelagicFatestone, true, "floating-memory"),
        );
        const champion = {
          ...base,
          layout: {
            kind: "single-faced" as const,
            face: { ...requireSingleFace(base), lineageName: matching ? "Guo Jia" : "Other" },
          },
        };
        const game = GrandArchiveTestEngine.startFixture({
          phase: "materialize",
          playerOne: {
            champion,
            zones: {
              [origin]: [pelagicFatestone],
              "material-deck": [fluteOfTaming],
              "main-deck": [woodlandSquirrels, woodlandSquirrels],
            },
          },
          playerTwo: { champion },
        });
        const p = game.player("player-one"),
          source = p.card(pelagicFatestone);
        p.materialize(
          fluteOfTaming,
          origin === "graveyard" ? { floatingMemoryCardIds: [source.objectId] } : {},
        );
        passEffectsStack(game);
        const returns = matching && origin === "graveyard";
        expect(game.state.objects[source.objectId]!.zone).toBe(returns ? "field" : "banishment");
        expect(game.state.objects[source.objectId]!.face).toBe(returns ? "transformed" : "default");
        expect(p.cards(woodlandSquirrels, { zone: "memory" })).toHaveLength(0);
      });
});

import { tombSweep } from "../../P26/actions/tomb-sweep.ts";
it("does not return when graveyard banishment is not a memory payment", () => {
  const base = enableAllTestElements(
    createClassBonusTestChampion(pelagicFatestone, true, "floating-memory"),
  );
  const champion = {
    ...base,
    layout: {
      kind: "single-faced" as const,
      face: { ...requireSingleFace(base), lineageName: "Guo Jia" },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion,
      zones: {
        graveyard: [pelagicFatestone],
        hand: [tombSweep, woodlandSquirrels, woodlandSquirrels],
        "main-deck": [woodlandSquirrels],
      },
    },
    playerTwo: { champion },
  });
  const p = game.player("player-one"),
    source = p.card(pelagicFatestone);
  p.activate(tombSweep, {
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
    targets: { "target-card": [source.objectId] },
  });
  passEffectsStack(game);
  expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
});

import { advanceToRecollection } from "../../../testing/aging-potion.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";

function reachRecollection(game: GrandArchiveTestEngine, owner: string) {
  for (let step = 0; step < 64; step++) {
    if (game.state.turn.playerId === owner && game.state.turn.phase === "recollection") return;
    const wait = game.waitState();
    if (wait.kind === "materialization-choice")
      game.player(wait.playerId).execute({ move: "skip-materialization" });
    else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
    else throw new Error(`Unexpected ${wait.kind} before recollection`);
  }
  throw new Error("Failed to reach recollection");
}
/** @covers lildjctw73-a1 */
describe("Slick Torrentrider — transformed-face recollection mill", () => {
  for (const owner of ["p1", "p2"])
    for (const count of [0, 1, 4])
      it(`actual Floating Memory return for ${owner}, deck=${count}`, () => {
        const champion = enableAllTestElements(lineageTestChampion("Guo Jia", 0));
        const player = (id: string) => ({
          id,
          champion,
          preserveMainDeckOrder: true,
          zones: {
            graveyard: id === owner ? [pelagicFatestone] : [],
            "material-deck": id === owner ? [fluteOfTaming] : [],
            memory: [woodlandSquirrels],
            "main-deck": Array.from(
              { length: id === owner ? count : 5 },
              (_, i) => [reclaim, fireball, woodlandSquirrels][i % 3]!,
            ),
          },
        });
        const game = GrandArchiveTestEngine.startFixture({
          phase: "materialize",
          firstPlayer: owner === "p1" ? "playerOne" : "playerTwo",
          playerOne: player("p1"),
          playerTwo: player("p2"),
        });
        const p = game.player(owner),
          q = game.player(owner === "p1" ? "p2" : "p1"),
          source = p.card(pelagicFatestone);
        const deck = [...p.zone("main-deck")],
          otherDeck = [...q.zone("main-deck")];
        p.materialize(fluteOfTaming, { floatingMemoryCardIds: [source.objectId] });
        reachRecollection(game, owner);
        expect(game.state.objects[source.objectId]).toMatchObject({
          zone: "field",
          face: "transformed",
        });
        reachRecollection(game, owner);
        expect(game.state.stack).toMatchObject([
          { kind: "triggered-ability", ability: { id: "lildjctw73-a1" }, controllerId: owner },
        ]);
        expect(p.zone("main-deck")).toEqual(deck);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(current.player(owner).zone("graveyard")).toEqual(deck.slice(0, 1));
          expect(current.player(owner).zone("main-deck")).toEqual(deck.slice(1));
          expect(current.player(q.id).zone("main-deck")).toEqual(otherDeck);
          expect(current.player(owner).zone("memory")).toHaveLength(1);
          expect(current.state.stack).toHaveLength(0);
          expect(current.state.decision).toBeNull();
        }
        expect(copy.state).toEqual(game.state);
        if (count === 4) {
          advanceToRecollection(game, q.id);
          expect(game.state.stack).toHaveLength(0);
          expect(p.zone("graveyard")).toEqual(deck.slice(0, 1));
          advanceToRecollection(game, owner);
          passEffectsStack(game);
          expect(p.zone("graveyard")).toEqual([deck[0], deck[2]]);
          expect(p.zone("main-deck")).toEqual(deck.slice(3));
        }
      });
  for (const owner of ["p1", "p2"])
    it(`default face has no recollection mill for ${owner}`, () => {
      const champion = enableAllTestElements(lineageTestChampion("Guo Jia", 0));
      const player = (id: string) => ({
        id,
        champion,
        zones: {
          field: id === owner ? [pelagicFatestone] : [],
          "main-deck": [woodlandSquirrels, woodlandSquirrels],
        },
      });
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: owner === "p1" ? "playerTwo" : "playerOne",
        playerOne: player("p1"),
        playerTwo: player("p2"),
      });
      const deck = [...game.player(owner).zone("main-deck")];
      advanceToRecollection(game, owner);
      expect(game.state.stack).toHaveLength(0);
      expect(game.player(owner).zone("main-deck")).toEqual(deck);
      expect(game.player(owner).zone("graveyard")).toHaveLength(0);
    });
});

import { frostswornPaladin } from "../../DOA/allies/frostsworn-paladin.ts";
import { glacialBinding } from "../../RDO/actions/glacial-binding.ts";
import { answerDecision } from "../../../testing/decisions.ts";
// Official HVN release note distinguishes Floating Memory payment from other banishment.
for (const owner of ["p1", "p2"])
  for (const method of ["paladin", "alternate-cost"] as const)
    it(`does not transform for ${method} banishment by ${owner}`, () => {
      const champion = enableAllTestElements(lineageTestChampion("Guo Jia", 0));
      const player = (id: string) => ({
        id,
        champion,
        zones: {
          hand: [
            frostswornPaladin,
            glacialBinding,
            fireball,
            ...Array.from({ length: 6 }, () => woodlandSquirrels),
          ],
          graveyard: [pelagicFatestone],
          "main-deck": [reclaim, woodlandSquirrels],
        },
      });
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: owner === "p1" ? "playerOne" : "playerTwo",
        playerOne: player("p1"),
        playerTwo: player("p2"),
      });
      const p = game.player(owner),
        q = game.player(owner === "p1" ? "p2" : "p1"),
        stone = p.card(pelagicFatestone);
      const pay = (n: number) =>
        p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
      if (method === "paladin") {
        p.activate(frostswornPaladin, { reservePayment: pay(3) });
        passEffectsStack(game);
        answerDecision(game, "resolve-optional-effect", true);
        if (game.state.decision?.kind === "resolve-effect-choice")
          answerDecision(game, "resolve-effect-choice", [stone.objectId]);
        passEffectsStack(game);
        expect(
          game.state.objects[p.card(frostswornPaladin, { zone: "field" }).objectId]?.counters.buff,
        ).toBe(1);
        expect(p.cards(reclaim, { zone: "hand" })).toHaveLength(1);
      } else {
        p.activate(fireball, {
          reservePayment: pay(4),
          targets: { "target-1": [q.card(champion).objectId] },
        });
        p.activate(glacialBinding, {
          costOptionIndex: 1,
          costSelections: [[stone.objectId]],
          targets: { "target-stack-item": [game.state.stack[0]!.id] },
        });
        passEffectsStack(game);
        answerDecision(game, "resolve-effect-payment", false);
        passEffectsStack(game);
        expect(p.cards(fireball, { zone: "banishment" })).toHaveLength(1);
      }
      expect(game.state.objects[stone.objectId]).toMatchObject({
        zone: "banishment",
        face: "default",
      });
      expect(q.card(pelagicFatestone, { zone: "graveyard" })).toBeDefined();
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.decision).toBeNull();
    });
