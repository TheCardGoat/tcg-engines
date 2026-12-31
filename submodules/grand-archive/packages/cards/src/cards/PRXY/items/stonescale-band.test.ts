import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { streamOfConsciousness } from "../../ALC/actions/stream-of-consciousness.ts";
import { stonescaleBand } from "./stonescale-band.ts";

/** @covers sphwpjsznn-a2 */
for (const actor of ["p1", "p2"])
  for (const expired of [false, true])
    it(`${actor}: the next ally is fast until end of turn; expired=${expired}`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(stonescaleBand, false, "activation-discount"),
      );
      const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [stonescaleBand],
          hand: [streamOfConsciousness, ...Array.from({ length: 10 }, () => woodlandSquirrels)],
          "main-deck": deck,
        },
      };
      const foe = { champion, zones: { "main-deck": deck } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor);
      const source = p.card(stonescaleBand),
        pay = (n: number) =>
          game
            .player(actor)
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      const before = structuredClone(game.state);
      expect(() =>
        p.activateAbility(source, "sphwpjsznn-a2", { reservePayment: pay(1) }),
      ).toThrow();
      expect(game.state).toEqual(before);
      p.activateAbility(source, "sphwpjsznn-a2", { reservePayment: pay(2) });
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      passEffectsStack(game);
      if (expired) advanceToMain(game, actor, game.state.turn.number);
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      p.activate(streamOfConsciousness, { reservePayment: pay(2) });
      const first = p.cards(woodlandSquirrels, { zone: "hand" })[0]!,
        second = p.cards(woodlandSquirrels, { zone: "hand" })[1]!;
      if (expired) {
        const unchanged = structuredClone(game.state);
        expect(() => p.activate(first, { reservePayment: [] })).toThrow();
        expect(game.state).toEqual(unchanged);
      } else {
        p.activate(first, { reservePayment: [] });
        const consumed = structuredClone(game.state);
        expect(() => p.activate(second, { reservePayment: [] })).toThrow();
        expect(game.state).toEqual(consumed);
      }
      passEffectsStack(game);
      expect(game.state.objects[first.objectId]!.zone).toBe(expired ? "hand" : "field");
    });

import { answerDecision } from "../../../testing/decisions.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";

/** @covers sphwpjsznn-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const count of bonus ? [0, 1, 2, 3] : [0])
      it(`${actor}: Class Bonus=${bonus}, discard ${count} allies across hand and memory`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(stonescaleBand, bonus, "activation-discount"),
        );
        const owner = {
          champion,
          zones: {
            "material-deck": [stonescaleBand],
            hand: [woodlandSquirrels, woodlandSquirrels, streamOfConsciousness],
            memory: [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
            "main-deck": [giantTortoise, giantTortoise, giantTortoise, giantTortoise],
          },
        };
        const foe = { champion, zones: { "main-deck": [giantTortoise] } };
        let game = GrandArchiveTestEngine.startFixture({
          phase: "materialize",
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        p.materialize(stonescaleBand);
        p.pass();
        q.pass();
        expect(
          game.state.stack.some(
            (item) => item.kind === "triggered-ability" && item.ability.id === "sphwpjsznn-a1",
          ),
        ).toBe(bonus);
        if (!bonus) {
          expect(p.zone("graveyard")).toHaveLength(0);
          return;
        }
        passEffectsStack(game);
        expect(game.state.decision?.kind).toBe("resolve-effect-choice");
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        const hand = p.cards(woodlandSquirrels, { zone: "hand" }),
          memory = p.cards(woodlandSquirrels, { zone: "memory" });
        const selected = [hand[0]!, memory[0]!, hand[1]!].slice(0, count).map((c) => c.objectId);
        const top = p
          .zone("main-deck")
          .slice(0, count)
          .map((c) => c.objectId);
        const before = structuredClone(game.state);
        for (const ids of [
          [p.card(streamOfConsciousness).objectId],
          [q.card(giantTortoise, { zone: "main-deck" }).objectId],
          [hand[0]!.objectId, hand[0]!.objectId],
        ]) {
          expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
          expect(game.state).toEqual(before);
        }
        answerDecision(game, "resolve-effect-choice", selected);
        passEffectsStack(game);
        expect(
          p
            .zone("graveyard")
            .map((c) => c.objectId)
            .sort(),
        ).toEqual([...selected].sort());
        for (const id of top) expect(game.state.objects[id]!.zone).toBe("hand");
        expect(p.zone("main-deck")).toHaveLength(4 - count);
      });
