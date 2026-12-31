import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { lesserBoonOfKnox } from "./lesser-boon-of-knox.ts";
import { it, expect } from "vitest";

/** @covers WLPf8QTdsP-a1 */
it("gives each opponent access only to their own random face-down card, and only while it stays banished", () => {
  const { p, q, r, game, pass, object, other } = pantheon(lesserBoonOfKnox, {
    zones: { hand: copies(4, sparkAlight) },
    second: { hand: copies(4) },
    third: { hand: copies(4) },
    fourth: { hand: copies(4) },
  });
  const spent = p.zone("hand"),
    deck = p.zone("main-deck");
  const randomBefore = game.state.random.cursor;
  p.execute({
    move: "bestow-boon",
    cardId: p.card(lesserBoonOfKnox).objectId,
    reservePayment: spent.map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  pass();
  expect(p.zone("hand")).toEqual(deck.slice(0, 3));
  expect(p.zone("memory")).toHaveLength(1);
  const hidden = p.zone("banishment");
  expect(hidden).toHaveLength(3);
  expect(game.state.random.cursor).toBeGreaterThan(randomBefore);
  for (const ref of hidden) expect(object(ref).facing).toBe("face-down");
  const visible = (actor: typeof p) => {
    const view = game.view(actor.id).players.find((pl) => pl.id === p.id)!.zones.banishment;
    if (view.visibility !== "visible") throw new Error("Missing banishment");
    return view.objects.map((c) => c.id);
  };
  expect(visible(p)).toEqual(hidden.map((c) => c.objectId));
  const others = [q, r, game.player("player-four")];
  for (const [index, pl] of others.entries())
    expect(visible(pl)).toEqual([hidden[index]!.objectId]);
  p.pass();
  const cast = (index: number) =>
    q.execute({
      move: "activate-card",
      cardId: hidden[index]!.objectId,
      targets: { "target-1": [r.card(other).objectId] },
      reservePayment: q
        .zone("hand")
        .slice(0, 2)
        .map((c) => ({ kind: "card", cardId: c.objectId })),
    });
  const before = game.state;
  expect(() => cast(1)).toThrow();
  expect(game.state).toEqual(before);
  cast(0);
  pass();
  expect(object(hidden[0]!).zone).toBe("graveyard");
  expect(visible(q)).toEqual([]);
  expect(visible(p)).toHaveLength(2);
});
