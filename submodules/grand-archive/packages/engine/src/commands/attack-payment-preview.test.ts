import { expect, it, vi } from "vitest";
import { hailfinch, spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  previewGrandArchiveAttackPayment,
  previewGrandArchiveAttackDeclaration,
} from "./attack-payment-preview.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";
import * as random from "../game/random.ts";

it.each(["p1", "p2"])(
  "previews and restores Hailfinch's paid attack for %s without enumerating payment combinations",
  (actor) => {
    const attacker = {
      champion: spiritOfFire,
      zones: {
        field: [woodlandSquirrels],
        hand: Array.from({ length: 30 }, () => woodlandSquirrels),
      },
    };
    const defender = {
      champion: spiritOfFire,
      zones: { field: [hailfinch], hand: [woodlandSquirrels] },
    };
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: { id: "p1", ...(actor === "p1" ? attacker : defender) },
      playerTwo: { id: "p2", ...(actor === "p2" ? attacker : defender) },
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    });
    const p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1");
    const hand = p.zone("hand").map((card) => card.objectId);
    const command = {
      move: "declare-attack",
      attackerId: p.card(woodlandSquirrels, { zone: "field" }).objectId,
      targetIds: [q.card(hailfinch).objectId],
    } as const;
    const request = { playerId: p.id, expectedStateVersion: game.state.stateVersion, command };
    const preview = (
      next: typeof request.command & {
        reservePayment?: readonly { kind: "card"; cardId: (typeof hand)[number] }[];
      },
    ) => previewGrandArchiveAttackPayment(game.program, game.state, { ...request, command: next });
    const before = structuredClone(game.state);
    const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
    const selected = hand.slice(-2);
    let ready;
    try {
      expect(previewGrandArchiveAttackDeclaration(game.program, game.state, request)).toMatchObject(
        { status: "ready", hasCleave: false, additionalTargetLimit: 0 },
      );
      expect(
        previewGrandArchiveAttackDeclaration(game.program, game.state, {
          ...request,
          playerId: q.id,
        }).status,
      ).toBe("unavailable");
      expect(
        previewGrandArchiveAttackDeclaration(game.program, game.state, {
          ...request,
          expectedStateVersion: before.stateVersion + 1,
        }).status,
      ).toBe("unavailable");
      expect(
        previewGrandArchiveAttackDeclaration(game.program, game.state, {
          ...request,
          command: { ...command, attackerId: q.zone("hand")[0]!.objectId },
        }).status,
      ).toBe("unavailable");
      expect(
        previewGrandArchiveAttackDeclaration(game.program, game.state, {
          ...request,
          command: { ...command, weaponIds: [p.card(spiritOfFire).objectId] },
        }).status,
      ).toBe("invalid");
      expect(game.state).toEqual(before);
      expect(shuffle).not.toHaveBeenCalled();
      expect(preview(command)).toMatchObject({
        status: "incomplete",
        paymentSteps: [
          {
            kind: "reserve-payment",
            amount: 2,
            candidates: hand.map((cardId) => ({ kind: "card", cardId })),
          },
        ],
      });
      expect(
        previewGrandArchiveAttackPayment(game.program, game.state, { ...request, playerId: q.id })
          .status,
      ).toBe("unavailable");
      expect(
        previewGrandArchiveAttackPayment(game.program, game.state, {
          ...request,
          expectedStateVersion: before.stateVersion + 1,
        }).status,
      ).toBe("unavailable");
      for (const ids of [
        [hand[0]!, hand[0]!],
        [hand[0]!, q.zone("hand")[0]!.objectId],
        hand.slice(0, 3),
      ])
        expect(
          preview({ ...command, reservePayment: ids.map((cardId) => ({ kind: "card", cardId })) })
            .status,
        ).toBe("invalid");
      expect(preview({ ...command, targetIds: [q.zone("hand")[0]!.objectId] }).status).toBe(
        "unavailable",
      );
      ready = preview({
        ...command,
        reservePayment: selected.map((cardId) => ({ kind: "card", cardId })),
      });
      expect(ready.status, JSON.stringify(ready)).toBe("ready");
      expect(shuffle).not.toHaveBeenCalled();
      expect(game.state).toEqual(before);
    } finally {
      shuffle.mockRestore();
    }
    if (ready.status !== "ready") throw new Error("Expected paid attack");
    const restored = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    for (const branch of [game, restored]) {
      branch.player(actor).execute(ready.command);
      expect(branch.state.combat?.targetIds).toEqual(command.targetIds);
      expect(branch.state.zones[p.id].memory).toEqual(selected);
      expect(branch.state.objects[command.attackerId]?.states.has("rested")).toBe(true);
    }
    expect(restored.state).toEqual(game.state);
  },
);

it("does not sample a random attack-cost outcome before payment is committed", () => {
  if (hailfinch.layout.kind !== "single-faced") throw new Error("Expected face");
  const card: import("@tcg/grand-archive-types").GrandArchiveCard<
    import("@tcg/grand-archive-types").GrandArchiveAbilityDefinition
  > = {
    ...hailfinch,
    layout: {
      kind: "single-faced",
      face: {
        ...hailfinch.layout.face,
        abilities: [
          {
            id: "randomAttackTax-a1",
            kind: "static",
            staticKind: "effects",
            text: "Synthetic random attack tax.",
            effects: [
              {
                kind: "rule-modification",
                mode: "add-cost",
                action: "attack",
                subject: { kind: "player", player: "each-player" },
                against: { kind: "source" },
                cost: { kind: "pay-memory", amount: 1 },
                duration: { kind: "while-source-in-functional-zone" },
              },
            ],
          },
        ],
      },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: { field: [woodlandSquirrels], memory: [woodlandSquirrels, woodlandSquirrels] },
    },
    playerTwo: { id: "p2", champion: spiritOfFire, zones: { field: [card] } },
  });
  const p = game.player("p1");
  const request = {
    playerId: p.id,
    expectedStateVersion: game.state.stateVersion,
    command: {
      move: "declare-attack",
      costSelections: [{ kind: "memory-payment", floatingMemoryCardIds: [] }],
      attackerId: p.card(woodlandSquirrels, { zone: "field" }).objectId,
      targetIds: [game.player("p2").card(card).objectId],
    } as const,
  };
  const before = structuredClone(game.state);
  const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
  try {
    const result = previewGrandArchiveAttackPayment(game.program, game.state, request);
    expect(result.status, JSON.stringify(result)).toBe("unavailable");
    expect(
      previewGrandArchiveAttackPayment(
        game.program,
        { ...game.state, random: { ...game.state.random, seed: 999, cursor: 30 } },
        request,
      ),
    ).toEqual(result);
    expect(shuffle).not.toHaveBeenCalled();
    expect(game.state).toEqual(before);
  } finally {
    shuffle.mockRestore();
  }
  p.execute(request.command);
  expect(game.state.zones[p.id].memory).toHaveLength(1);
  expect(game.state.random).not.toEqual(before.random);
  expect(game.state.combat).toBeDefined();
});
