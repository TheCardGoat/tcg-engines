import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
} from "@tcg/grand-archive-engine/simulator";
import { surgingObstruction } from "../../RDO/actions/surging-obstruction.ts";
import { frostShard } from "./frost-shard.ts";
import { proveTargetStateDamage } from "../../../testing/target-state-damage.ts";
import { passEffectsStack, advanceToMain, answerDecision } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { spiritOfWater } from "../../DOA/champions/spirit-of-water.ts";
import { spiritOfFire } from "../../DOA/champions/spirit-of-fire.ts";
import { raiSpellcrafter } from "../../DOA/champions/rai-spellcrafter.ts";
import { silvieWildsWhisperer } from "../../DOA/champions/silvie-wilds-whisperer.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";

/** @covers jnsl7ddcgw-a2 */
describe("Frost Shard — rested unit damage", () => proveTargetStateDamage(frostShard, false, true));

function fixture(actor = "p1", water = true, mage = true, level = true) {
  const starter = water ? spiritOfWater : spiritOfFire;
  const next = mage ? raiSpellcrafter : silvieWildsWhisperer;
  const player = (id: string) => ({
    id,
    champion: starter,
    lineage: level ? [] : [next],
    zones: {
      "material-deck": [next],
      memory: [woodlandSquirrels],
      graveyard: [frostShard, frostShard],
      field: [giantTortoise],
      hand: [frostShard, surgingObstruction, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
      "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    phase: "materialize",
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  const p = game.player(actor),
    opponent = actor === "p1" ? "p2" : "p1",
    q = game.player(opponent);
  if (level) {
    p.materialize(next);
    passEffectsStack(game);
  }
  advanceToMain(game, actor);
  return {
    game,
    p,
    q,
    actor,
    opponent,
    source: p.cards(frostShard, { zone: "graveyard" })[0]!,
    target: q.card(giantTortoise),
  };
}
function pay(game: GrandArchiveTestEngine, actor: string, count = 2) {
  return game
    .player(actor)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, count)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
/** @covers jnsl7ddcgw-a1 */
describe("Frost Shard — graveyard permission after an actual level-up", () => {
  for (const actor of ["p1", "p2"]) {
    it(`${actor}: discovers and pays the graveyard activation, then banishes only on resolution`, () => {
      const { game, p, source, target } = fixture(actor);
      const command = {
        move: "activate-card" as const,
        cardId: source.objectId,
        targets: { "target-1": [target.objectId] },
        reservePayment: pay(game, actor),
      };
      const before = structuredClone(game.state);
      expect(
        listGrandArchiveCardActivationOrigins(game.program, game.state, p.id).some(
          (o) => o.command.cardId === source.objectId,
        ),
      ).toBe(true);
      const preview = previewGrandArchiveCardActivation(game.program, game.state, {
        playerId: p.id,
        expectedStateVersion: game.state.stateVersion,
        command,
      });
      expect(preview.status, JSON.stringify(preview)).toBe("ready");
      expect(game.state).toEqual(before);
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        current.player(actor).execute(command);
        expect(current.state.objects[source.objectId]?.zone).toBe("effects-stack");
        expect(current.markedDamage(target.objectId)).toBe(0);
        for (const payment of command.reservePayment)
          expect(current.state.objects[payment.cardId]?.zone).toBe("memory");
        passEffectsStack(current);
        expect(current.markedDamage(target.objectId)).toBe(2);
        expect(current.state.objects[source.objectId]?.zone).toBe("banishment");
        expect(current.player(actor).cards(frostShard, { zone: "graveyard" })).toHaveLength(1);
        const after = structuredClone(current.state);
        expect(() =>
          current
            .player(actor)
            .activate(source, { reservePayment: pay(current, actor), targets: command.targets }),
        ).toThrow();
        expect(current.state).toEqual(after);
      }
      expect(copy.state).toEqual(game.state);
    });
    it(`${actor}: ordinary hand activation goes to graveyard, and a second activation can use the permission`, () => {
      const { game, p, target } = fixture(actor);
      const hand = p.card(frostShard, { zone: "hand" });
      p.activate(hand, {
        reservePayment: pay(game, actor),
        targets: { "target-1": [target.objectId] },
      });
      passEffectsStack(game);
      expect(game.state.objects[hand.objectId]?.zone).toBe("graveyard");
      p.activate(hand, {
        reservePayment: pay(game, actor),
        targets: { "target-1": [target.objectId] },
      });
      passEffectsStack(game);
      expect(game.state.objects[hand.objectId]?.zone).toBe("banishment");
      expect(game.markedDamage(target.objectId)).toBe(4);
    });
    for (const mode of ["no-level", "wrong-class", "no-water", "next-turn"] as const) {
      it(`${actor}: rejects graveyard activation for ${mode}`, () => {
        const { game, p, source, target } = fixture(
          actor,
          mode !== "no-water",
          mode !== "wrong-class",
          mode !== "no-level",
        );
        if (mode === "next-turn") advanceToMain(game, actor, game.state.turn.number);
        const before = structuredClone(game.state);
        expect(() =>
          p.activate(source, {
            reservePayment: pay(game, actor),
            targets: { "target-1": [target.objectId] },
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
      });
    }
  }
  it("rejects missing, short, repeated and foreign reserve payments atomically", () => {
    const { game, p, q, source, target } = fixture();
    const valid = pay(game, "p1"),
      foreign = q.cards(woodlandSquirrels, { zone: "hand" })[0]!;
    const before = structuredClone(game.state);
    for (const reservePayment of [
      [],
      valid.slice(0, 1),
      [valid[0]!, valid[0]!],
      [valid[0]!, { kind: "card" as const, cardId: foreign.objectId }],
    ]) {
      expect(() =>
        p.activate(source, { reservePayment, targets: { "target-1": [target.objectId] } }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
  });
});

it("negating the graveyard activation retains its modified destination without dealing damage", () => {
  const { game, p, source, target } = fixture();
  p.activate(source, {
    reservePayment: pay(game, "p1"),
    targets: { "target-1": [target.objectId] },
  });
  const item = game.state.stack.at(-1)!;
  p.activate(surgingObstruction, {
    reservePayment: pay(game, "p1", 3),
    targets: { "target-stack-item": [item.id] },
  });
  passEffectsStack(game);
  expect(game.state.decision?.kind).toBe("resolve-effect-payment");
  const copy = restoreImbuedEntry(game);
  for (const current of [game, copy]) {
    answerDecision(current, "resolve-effect-payment", false);
    passEffectsStack(current);
    expect(current.state.objects[source.objectId]?.zone).toBe("banishment");
    expect(current.markedDamage(target.objectId)).toBe(0);
  }
});
