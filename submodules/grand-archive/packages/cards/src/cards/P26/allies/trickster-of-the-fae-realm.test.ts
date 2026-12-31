import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { tricksterOfTheFaeRealm } from "./trickster-of-the-fae-realm.ts";
import { it, expect } from "vitest";

/** @covers RfML5wAB1y-a2 */
/** @covers RfML5wAB1y-a3 */
for (const size of [4, 7])
  for (const n of [0, 1, 2])
    it(`reorders the unbanished cards then returns only cards banished by this ally, size=${size}, banished=${n}`, () => {
      const { game, p, q, pay } = cardScenario(tricksterOfTheFaeRealm, {
        reserve: 5,
        zones: { hand: [tricksterOfTheFaeRealm, reclaim] },
        opponent: { "main-deck": copies(size), banishment: copies(1) },
      });
      const deck = q.zone("main-deck").map((c) => c.objectId),
        seen = deck.slice(0, 5),
        unrelated = q.zone("banishment")[0]!,
        source = p.card(tricksterOfTheFaeRealm);
      p.activate(source, { reservePayment: pay(3) });
      passEffectsStack(game);
      const choose = (id: string) =>
        answerDecision(game, "announce-triggered-ability", {
          targets: { "target-opponent": [id] },
        });
      expect(() => choose(p.id)).toThrow();
      choose(q.id);
      passEffectsStack(game);
      expect(game.state.eventHistory).toContainEqual(
        expect.objectContaining({ type: "cards-looked-at", playerId: p.id, objectIds: seen }),
      );
      const banished = seen.slice(0, n),
        rest = seen.slice(n).reverse();
      const select = (ids: string[]) => answerDecision(game, "resolve-effect-choice", ids);
      expect(() => select(seen.slice(0, 3))).toThrow();
      if (size > 5) expect(() => select([deck[5]!])).toThrow();
      select(banished);
      passEffectsStack(game);
      expect(game.state.decision).toMatchObject({
        kind: "resolve-effect-choice",
        playerId: p.id,
        selection: { ordered: true },
      });
      expect(() => select(rest.slice(1))).toThrow();
      select(rest);
      passEffectsStack(game);
      expect(q.zone("main-deck").map((c) => c.objectId)).toEqual([...rest, ...deck.slice(5)]);
      expect(
        q
          .zone("banishment")
          .map((c) => c.objectId)
          .sort(),
      ).toEqual([unrelated.objectId, ...banished].sort());
      p.activate(reclaim, { reservePayment: pay(2), targets: { "target-1": [source.objectId] } });
      passEffectsStack(game);
      if (n === 2) {
        expect(() => select([unrelated.objectId, banished[1]!])).toThrow();
        select(banished.reverse());
        passEffectsStack(game);
      }
      expect(q.zone("main-deck").map((c) => c.objectId)).toEqual([
        ...banished,
        ...rest,
        ...deck.slice(5),
      ]);
      expect(q.zone("banishment")).toEqual([unrelated]);
    });
