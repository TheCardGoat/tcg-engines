import {
  hailfinch,
  spiritOfFire,
  tweedledumRattledDancer,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "../src/testing/test-engine.ts";
import { GrandArchiveMatchRuntime } from "../src/procedures/game-flow/runtime.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../src/snapshot/snapshot.ts";

// Diagnostic only: records a missing continuation, not an expected passing behavior.
const results = [];
for (const actor of ["p1", "p2"] as const)
  for (const restored of [false, true])
    for (const prepaid of [false, true])
      for (const taxedTarget of [false, true]) {
        const attacking = {
          champion: spiritOfFire,
          zones: { field: [tweedledumRattledDancer], hand: [woodlandSquirrels, woodlandSquirrels] },
        };
        const defending = { champion: spiritOfFire, zones: { field: [hailfinch] } };
        const game = GrandArchiveTestEngine.startFixture({
          playerOne: { id: "p1", ...(actor === "p1" ? attacking : defending) },
          playerTwo: { id: "p2", ...(actor === "p2" ? attacking : defending) },
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        let runtime = new GrandArchiveMatchRuntime(game.program, game.state);
        const declared = runtime.execute(
          {
            move: "declare-attack",
            attackerId: p.card(tweedledumRattledDancer).objectId,
            targetIds: [],
            delegatePlayerId: q.id,
            ...(prepaid
              ? {
                  reservePayment: p
                    .zone("hand")
                    .map((card) => ({ kind: "card" as const, cardId: card.objectId })),
                }
              : {}),
          },
          { playerId: p.id },
        );
        if (!declared.ok) throw new Error(declared.message);
        if (restored)
          runtime = new GrandArchiveMatchRuntime(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(runtime.state))),
            ),
          );
        const decision = runtime.state.decision;
        if (decision?.kind !== "choose-delegated-defender")
          throw new Error("Expected defender decision");
        const before = serializeGrandArchiveMatchSnapshot(runtime.state);
        const response = runtime.execute(
          {
            move: "answer-decision",
            decisionId: decision.id,
            stateVersion: decision.stateVersion,
            answer: q.card(taxedTarget ? hailfinch : spiritOfFire).objectId,
          },
          { playerId: q.id },
        );
        results.push({
          actor,
          restored,
          prepaid,
          taxedTarget,
          offeredHailfinch: decision.candidateIds.includes(q.card(hailfinch).objectId),
          accepted: response.ok,
          ...(!response.ok ? { failure: response.message } : {}),
          decisionAfter: runtime.state.decision?.kind ?? null,
          decisionOwnerAfter: runtime.state.decision?.playerId ?? null,
          unchangedOnFailure: !response.ok
            ? JSON.stringify(before) ===
              JSON.stringify(serializeGrandArchiveMatchSnapshot(runtime.state))
            : null,
          memoryCount: runtime.state.zones[p.id].memory.length,
          combatStarted: runtime.state.combat !== null,
        });
      }
console.log(
  JSON.stringify(
    { scenario: "Tweedledum delegates to an opponent who chooses Hailfinch", results },
    null,
    2,
  ),
);
