import { describe } from "vitest";
import { luXunPyreStrategist } from "./lu-xun-pyre-strategist.ts";

import { proveOnEnterCounter } from "../../../testing/on-enter-counter.ts";
/** @covers xllhbjr20n-a2 */
describe("luXunPyreStrategist — entry counters", () => {
  proveOnEnterCounter({
    card: luXunPyreStrategist,
    abilityId: "xllhbjr20n-a2",
    counter: "enlighten",
    amount: 1,
    self: false,
  });
});

import { proveKindle } from "../../../testing/kindle.ts";
/** @covers xllhbjr20n-a1 */
describe("Lu Xun, Pyre Strategist — Kindle", () => {
  proveKindle(luXunPyreStrategist, 3);
});

import { expect, it } from "vitest";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
/** @covers xllhbjr20n-a3 */
describe("Lu Xun — optional rest and one-use Empower after own enlighten removal", () => {
  for (const owner of ["p1", "p2"])
    for (const matching of [false, true])
      for (const ownRemoval of [false, true])
        for (const count of [0, 1, 3])
          for (const accept of [false, true])
            it(`${owner}, class=${matching}, own removal=${ownRemoval}, counters=${count}, accept=${accept}`, () => {
              const base = enableAllTestElements(
                createClassBonusTestChampion(luXunPyreStrategist, matching, "activation-discount"),
              );
              const champion: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
                ...base,
                layout: {
                  kind: "single-faced",
                  face: {
                    ...requireSingleFace(base),
                    abilities: [
                      ...requireSingleFace(base).abilities,
                      {
                        id: "luxun-fixture-a1",
                        kind: "activated",
                        activation: "ability",
                        text: "Test: Add three enlighten counters.",
                        cost: { kind: "pay-reserve", amount: 0 },
                        effect: {
                          kind: "add-counter",
                          subject: { kind: "source" },
                          counter: "enlighten",
                          amount: 3,
                        },
                      },
                      {
                        id: "luxun-fixture-a2",
                        kind: "activated",
                        activation: "ability",
                        text: "Test: Remove X enlighten counters.",
                        cost: { kind: "pay-reserve", amount: 0 },
                        variables: [{ kind: "chosen", symbol: "X", minimum: 0, maximum: 3 }],
                        effect: {
                          kind: "remove-counter",
                          subject: { kind: "source" },
                          counter: "enlighten",
                          amount: { kind: "variable", symbol: "X" },
                        },
                      },
                    ],
                  },
                },
              };
              const player = (id: string) => ({
                id,
                champion,
                zones: {
                  field: id === owner ? [luXunPyreStrategist] : [],
                  hand: [fireball, fireball, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
                },
              });
              const game = GrandArchiveTestEngine.startFixture({
                firstPlayer: owner === "p1" ? "playerOne" : "playerTwo",
                playerOne: player("p1"),
                playerTwo: player("p2"),
              });
              const p = game.player(owner),
                q = game.player(owner === "p1" ? "p2" : "p1"),
                actor = ownRemoval ? p : q,
                source = p.card(luXunPyreStrategist),
                target = q.card(champion);
              const allowActor = () => {
                const wait = game.waitState();
                if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
                if (wait.playerId !== actor.id) game.player(wait.playerId).pass();
              };
              allowActor();
              actor.activateAbility(champion, "luxun-fixture-a1");
              resolveEntryTop(game);
              allowActor();
              actor.activateAbility(champion, "luxun-fixture-a2", { variables: { X: count } });
              resolveEntryTop(game);
              const enabled = matching && ownRemoval && count > 0;
              expect(game.state.decision).toBeNull();
              expect(game.state.stack).toHaveLength(enabled ? 1 : 0);
              const copy = restoreImbuedEntry(game);
              for (const current of [game, copy]) {
                passEffectsStack(current);
                if (enabled) answerDecision(current, "resolve-optional-effect", accept);
                passEffectsStack(current);
                expect(current.state.objects[source.objectId]?.states.has("rested")).toBe(
                  enabled && accept,
                );
                const hero = current.player(actor.id).card(champion);
                expect(current.state.objects[hero.objectId]?.counters.enlighten ?? 0).toBe(
                  3 - count,
                );
                for (let n = 1; n <= 2; n++) {
                  const ownerHandle = current.player(owner);
                  ownerHandle.activate(ownerHandle.cards(fireball, { zone: "hand" })[0]!, {
                    targets: { "target-1": [target.objectId] },
                    reservePayment: ownerHandle
                      .cards(woodlandSquirrels, { zone: "hand" })
                      .slice(0, matching ? 2 : 4)
                      .map((ref) => ({ kind: "card", cardId: ref.objectId })),
                  });
                  passEffectsStack(current);
                  expect(current.state.objects[target.objectId]?.damage).toBe(
                    n + (enabled && accept ? 3 : 0),
                  );
                }
                expect(current.state.stack).toHaveLength(0);
                expect(current.state.decision).toBeNull();
              }
              expect(copy.state).toEqual(game.state);
            });
});
