import { proveClassBonusFastActivation } from "../../../testing/class-bonus-fast-activation.ts";
import { describe } from "vitest";
import { tendTheLand } from "./tend-the-land.ts";

/** @covers Rgg4dJYxnl-a1 */
describe("Tend the Land Fast Activation", () => {
  proveClassBonusFastActivation(tendTheLand, "none");
});

import { expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/testing";
import { blightroot } from "../../ALC/tokens/blightroot.ts";
import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { manaroot } from "../../ALC/tokens/manaroot.ts";
import { razorvine } from "../../ALC/tokens/razorvine.ts";
import { silvershine } from "../../ALC/tokens/silvershine.ts";
import { springleaf } from "../../ALC/tokens/springleaf.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { engulf } from "../../RDO/actions/engulf.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

const herbs = [blightroot, fraysia, manaroot, razorvine, silvershine, springleaf];
function gatherFixture(seed: number, matchingClass: boolean) {
  return GrandArchiveTestEngine.startFixture({
    randomSeed: seed,
    definitions: herbs,
    playerOne: {
      champion: createClassBonusTestChampion(tendTheLand, matchingClass, "activation-discount"),
      zones: {
        hand: [tendTheLand, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
        "main-deck": [grayWolf, woodlandSquirrels],
      },
    },
    playerTwo: {
      champion: createClassBonusTestChampion(engulf, false, "activation-discount"),
      zones: { hand: [engulf, ...Array.from({ length: 6 }, () => woodlandSquirrels)] },
    },
  });
}
function activateGather(game: GrandArchiveTestEngine) {
  const p = game.player("player-one");
  p.activate(tendTheLand, {
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((ref) => ({ kind: "card", cardId: ref.objectId })),
  });
}

/** Gather 1–3; printed "then" requires the token before the draw.
 * @covers Rgg4dJYxnl-a2
 */
describe("Tend the Land — random ingredient followed by draw", () => {
  for (const matchingClass of [false, true]) {
    it(`reaches all six ingredients and preserves seeded resolution across restore, class=${matchingClass}`, () => {
      const reached = new Set<string>();
      for (let seed = 1; seed <= 32; seed++) {
        const game = gatherFixture(seed, matchingClass);
        const p = game.player("player-one");
        const deck = p.zone("main-deck"),
          randomBefore = game.state.random;
        activateGather(game);
        expect(p.zone("main-deck")).toEqual(deck);
        expect(p.zone("field")).toHaveLength(1);
        expect(game.state.random).toEqual(randomBefore);
        const restored = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
        for (const branch of [game, restored]) {
          passEffectsStack(branch);
          const player = branch.player(p.id);
          const tokens = player
            .zone("field")
            .filter((ref) => branch.state.objects[ref.objectId]?.isToken);
          expect(tokens).toHaveLength(1);
          const token = tokens[0]!;
          expect(herbs.map((herb) => herb.canonicalId)).toContain(token.definitionId);
          reached.add(token.definitionId);
          expect(branch.state.objects[token.objectId]).toMatchObject({
            controllerId: p.id,
            ownerId: p.id,
            zone: "field",
          });
          expect(branch.state.objects[token.objectId]!.states.has("rested")).toBe(false);
          expect(player.zone("hand")).toEqual([deck[0]]);
          expect(player.zone("main-deck")).toEqual(deck.slice(1));
          expect(branch.player("player-two").zone("field")).toHaveLength(1);
          const events = branch.state.eventHistory;
          const summon = events.findIndex((event) => event.type === "tokens-summoned");
          const draw = events.findIndex(
            (event) =>
              event.type === "object-moved" &&
              event.objectId === deck[0]!.objectId &&
              event.to === "hand",
          );
          expect(summon).toBeGreaterThanOrEqual(0);
          expect(draw).toBeGreaterThan(summon);
        }
        expect(restored.state).toEqual(game.state);
      }
      expect([...reached].sort()).toEqual(herbs.map((herb) => herb.canonicalId).sort());
    });
  }
  it("does not gather, consume random state, or draw when negated", () => {
    const game = gatherFixture(7, false);
    const p = game.player("player-one"),
      q = game.player("player-two");
    const deck = p.zone("main-deck"),
      randomBefore = game.state.random;
    activateGather(game);
    const target = game.state.stack.at(-1)!;
    p.pass();
    q.activate(engulf, {
      reservePayment: q
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((ref) => ({ kind: "card", cardId: ref.objectId })),
      targets: { "target-stack-item": [target.id] },
    });
    passEffectsStack(game);
    expect(p.zone("hand")).toHaveLength(0);
    expect(p.zone("main-deck")).toEqual(deck);
    expect(p.zone("field")).toHaveLength(1);
    expect(game.state.random).toEqual(randomBefore);
    expect(p.cards(tendTheLand, { zone: "graveyard" })).toHaveLength(1);
  });
});
