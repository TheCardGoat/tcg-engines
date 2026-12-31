import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { artOfWar } from "./art-of-war.ts";
import { spiritOfFire } from "../../DOA/champions/spirit-of-fire.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { bandOfBurningVerdict } from "../../P25/items/band-of-burning-verdict.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { zenaEchoWeaver } from "../../PRD/allies/zena-echo-weaver.ts";
import { fastCure } from "../../P23/actions/fast-cure.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";

/** @covers fjne9ri261-a2 */
describe("Art of War — newly entered allies", () => {
  it.each([
    ["playerOne", "field"],
    ["playerTwo", "field"],
    ["playerOne", "graveyard"],
    ["playerTwo", "graveyard"],
  ] as const)("restricts %s only while the item is in %s", (firstPlayer, zone) => {
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer,
      playerOne: {
        champion: spiritOfFire,
        zones: { [zone]: [artOfWar], hand: [woodlandSquirrels, woodlandSquirrels] },
      },
      playerTwo: {
        champion: spiritOfFire,
        zones: { hand: [woodlandSquirrels, woodlandSquirrels] },
      },
    });
    const p = game.player(firstPlayer === "playerOne" ? "player-one" : "player-two");
    const q = game.player(firstPlayer === "playerOne" ? "player-two" : "player-one");
    const ally = p.cards(woodlandSquirrels)[0]!;
    p.activate(ally);
    passEffectsStack(game);
    const before = structuredClone(game.state);
    if (zone === "field") {
      expect(() => p.declareAttack(ally!, q.card(spiritOfFire))).toThrow();
      expect(game.state).toEqual(before);
    } else {
      p.declareAttack(ally!, q.card(spiritOfFire));
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(q.card(spiritOfFire).objectId)).toBe(1);
    }
  });
  it("allows allies already on the field before the turn to attack", () => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion: spiritOfFire,
        zones: {
          field: [artOfWar, woodlandSquirrels],
          "main-deck": [woodlandSquirrels, woodlandSquirrels],
        },
      },
      playerTwo: {
        champion: spiritOfFire,
        zones: { "main-deck": [woodlandSquirrels, woodlandSquirrels] },
      },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    advanceToMain(game, p.id, game.state.turn.number);
    p.declareAttack(p.card(woodlandSquirrels, { zone: "field" }), q.card(spiritOfFire));
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(q.card(spiritOfFire).objectId)).toBe(1);
  });
});

/** @covers fjne9ri261-a3 */
describe("Art of War — memory contribution", () => {
  function fixture(zone: "field" | "graveyard" = "field") {
    const game = GrandArchiveTestEngine.startFixture({
      phase: "materialize",
      playerOne: {
        champion: spiritOfFire,
        zones: {
          [zone]: [artOfWar],
          ...(zone === "field" ? { graveyard: [fastCure] } : {}),
          "material-deck": [bandOfBurningVerdict, trainingSword],
          "main-deck": [woodlandSquirrels],
          memory: [woodlandSquirrels, woodlandSquirrels],
        },
      },
      playerTwo: { champion: spiritOfFire, zones: { field: [artOfWar] } },
    });
    const p = game.player("player-one"),
      source = p.card(artOfWar);
    const contribution = (id = source.objectId) => [{ ruleId: `static:${id}:fjne9ri261-a3:0` }];
    return { game, p, source, contribution };
  }
  it.each(["decline", "one-memory", "floating-memory"])(
    "banishes the item only when chosen, paying exactly one (%s)",
    (kind) => {
      const { game, p, source, contribution } = fixture();
      const paid = p.card(bandOfBurningVerdict);
      p.materialize(paid, {
        ...(kind !== "decline" ? { paymentContributions: contribution() } : {}),
        ...(kind === "floating-memory"
          ? { floatingMemoryCardIds: [p.card(fastCure).objectId] }
          : {}),
      });
      expect(game.state.objects[source.objectId]!.zone).toBe(
        kind === "decline" ? "field" : "banishment",
      );
      expect(p.zone("memory")).toHaveLength(kind === "decline" ? 0 : kind === "one-memory" ? 1 : 2);
      if (kind === "floating-memory")
        expect(game.state.objects[p.card(fastCure).objectId]!.zone).toBe("banishment");
      passEffectsStack(game);
      expect(game.state.objects[paid.objectId]!.zone).toBe("field");
    },
  );
  it("rejects another player's item, repeated contributions and overpayment atomically", () => {
    const { game, p, contribution } = fixture();
    const before = structuredClone(game.state);
    for (const paymentContributions of [
      contribution(game.player("player-two").card(artOfWar).objectId),
      [...contribution(), ...contribution()],
    ]) {
      expect(() => p.materialize(p.card(bandOfBurningVerdict), { paymentContributions })).toThrow();
      expect(game.state).toEqual(before);
    }
    expect(() =>
      p.materialize(p.card(trainingSword), { paymentContributions: contribution() }),
    ).toThrow();
    expect(game.state).toEqual(before);
  });
  it("does not offer payment from the graveyard", () => {
    const { game, p, contribution } = fixture("graveyard");
    const before = structuredClone(game.state);
    expect(() =>
      p.materialize(p.card(bandOfBurningVerdict), { paymentContributions: contribution() }),
    ).toThrow();
    expect(game.state).toEqual(before);
  });
  it("cannot pay reserve with its memory contribution", () => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion: spiritOfFire,
        zones: {
          field: [artOfWar],
          hand: [zenaEchoWeaver, ...Array.from({ length: 4 }, () => woodlandSquirrels)],
        },
      },
      playerTwo: { champion: spiritOfFire },
    });
    const p = game.player("player-one"),
      before = structuredClone(game.state);
    const reservePayment = p
      .cards(woodlandSquirrels)
      .map((card) => ({ kind: "card" as const, cardId: card.objectId }));
    expect(() =>
      p.activate(p.card(zenaEchoWeaver), {
        reservePayment,
        paymentContributions: [{ ruleId: `static:${p.card(artOfWar).objectId}:fjne9ri261-a3:0` }],
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    p.activate(p.card(zenaEchoWeaver), { reservePayment });
    passEffectsStack(game);
    expect(p.card(zenaEchoWeaver, { zone: "field" })).toBeDefined();
    expect(p.card(artOfWar, { zone: "field" })).toBeDefined();
  });
});
