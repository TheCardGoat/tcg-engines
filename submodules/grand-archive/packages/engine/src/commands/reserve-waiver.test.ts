import { describe, expect, it } from "vitest";
import {
  grimPastiche,
  awakenOmbre,
  cielMiragesGrave,
  woodlandSquirrels,
  spiritOfFire,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import { previewGrandArchiveEffectActivation } from "./card-activation-preview.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";

function fixture(actor: "p1" | "p2", remainingCards: number) {
  const active = {
    id: actor,
    champion: spiritOfFire,
    lineage: [cielMiragesGrave],
    zones: {
      hand: [grimPastiche, ...Array.from({ length: remainingCards + 2 }, () => woodlandSquirrels)],
      banishment: [awakenOmbre],
    },
  };
  const other = { id: actor === "p1" ? "p2" : "p1", champion: spiritOfFire };
  const base = GrandArchiveTestEngine.startFixture({
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    playerOne: actor === "p1" ? active : other,
    playerTwo: actor === "p2" ? active : other,
  });
  const original = base.player(actor).card(awakenOmbre).objectId;
  // Explicit starting omen fixture; all subsequent transitions use public commands.
  const game = GrandArchiveTestEngine.fromState(base.program, {
    ...base.state,
    objects: {
      ...base.state.objects,
      [original]: { ...base.state.objects[original]!, counters: { omen: 1 } },
    },
  });
  const p = game.player(actor);
  p.activate(grimPastiche, {
    targets: { "target-omen": [original] },
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 2)
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  game.resolveStackUntilChoice();
  const optional = game.state.decision;
  if (optional?.kind !== "resolve-optional-effect")
    throw new Error("Expected optional copy activation");
  p.execute({
    move: "answer-decision",
    decisionId: optional.id,
    stateVersion: optional.stateVersion,
    answer: true,
  });
  return GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
}

for (const actor of ["p1", "p2"] as const) {
  describe(`reserve-only waiver for ${actor}`, () => {
    it("rejects unpaid Awaken Ombre additional X+X without mutating the suspended resolution", () => {
      const game = fixture(actor, 0);
      const decision = game.state.decision!;
      const before = game.state;
      const result = game.tryExecute(game.player(actor).id, {
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: { variables: { X: 1 }, targets: { "target-omens": [] }, reservePayment: [] },
      });
      expect(result.ok).toBe(false);
      expect(game.state).toEqual(before);
    });
    it.each([0, 1, 2])("previews and pays only the additional cost at X=%i, then resolves", (x) => {
      const game = fixture(actor, 4);
      const player = game.player(actor);
      const decision = game.state.decision;
      if (decision?.kind !== "announce-effect-activation")
        throw new Error("Expected effect activation");
      const draft = {
        variables: { X: x },
        targets: { "target-omens": [] },
        costPaymentOrders: [{ path: [], order: [1, 0] }],
      };
      const preview = previewGrandArchiveEffectActivation(game.program, game.state, {
        playerId: player.id,
        expectedStateVersion: game.state.stateVersion,
        decisionId: decision.id,
        activate: true,
        draft,
      });
      expect(preview.status).toBe(x === 0 ? "ready" : "incomplete");
      const reservePayment = player
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, 2 * x)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      const ready = previewGrandArchiveEffectActivation(game.program, game.state, {
        playerId: player.id,
        expectedStateVersion: game.state.stateVersion,
        decisionId: decision.id,
        activate: true,
        draft: { ...draft, reservePayment },
      });
      expect(ready.status, JSON.stringify(ready)).toBe("ready");
      if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
      player.execute(ready.command);
      expect(player.zone("memory")).toHaveLength(2 + 2 * x);
      expect(player.zone("hand")).toHaveLength(4 - 2 * x);
      expect(game.state.objects[decision.cardId]?.zone).toBe("effects-stack");
      game.resolveStackUntilChoice();
      expect(game.state.stack).toHaveLength(0);
    });
  });
}
