import { describe, expect, it, vi } from "vitest";
import {
  crystalOfEmpowerment,
  trainingSword,
  evaporationSynchron,
  nippingKicker,
  spiritOfWind,
  woodlandSquirrels,
  grayWolf,
  giantTortoise,
} from "@tcg/grand-archive-cards";
import type { GrandArchiveCard, GrandArchiveExecutableAbility } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  listGrandArchiveMaterializationOrigins,
  previewGrandArchiveMaterialization,
} from "./materialization-preview.ts";
import { listGrandArchiveLegalCommands } from "./legal-commands.ts";
import {
  serializeGrandArchiveMatchSnapshot,
  restoreGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";
import * as random from "../game/random.ts";
import type { GrandArchiveCommand } from "./commands.ts";

function fixture(additional: boolean | "preserved" = false) {
  if (crystalOfEmpowerment.layout.kind !== "single-faced") throw new Error("Expected face");
  const card: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...crystalOfEmpowerment,
    canonicalId: "native-materialization",
    slug: "native-materialization",
    layout: {
      kind: "single-faced",
      face: {
        ...crystalOfEmpowerment.layout.face,
        id: "native-materialization:face:default",
        catalogId: "native-materialization",
        cost: { kind: "memory", amount: 3 },
        abilities: [
          {
            id: "nativeMaterialization-a1",
            kind: "card-resolution",
            text: "Put X counters on target champion.",
            variables: [{ kind: "chosen", symbol: "X", minimum: 30, maximum: 40 }],
            targets: [
              {
                id: "champion",
                kind: "target",
                declared: "announcement",
                chooser: "controller",
                count: { kind: "exactly", amount: 1 },
                candidates: {
                  kind: "object",
                  zones: ["field"],
                  player: "each-opponent",
                  filter: { kind: "type", oneOf: ["CHAMPION"] },
                },
              },
            ],
            ...(additional
              ? {
                  additionalCost: {
                    kind: "select-and-move" as const,
                    player: "controller" as const,
                    ...(additional === "preserved"
                      ? {
                          from: "material-deck" as const,
                          to: "banishment" as const,
                          filter: { kind: "object-state" as const, state: "preserved" as const },
                        }
                      : { from: "hand" as const, to: "graveyard" as const }),
                    count: { kind: "exactly" as const, amount: 1 },
                  },
                }
              : {}),
            effect: {
              kind: "add-counter",
              subject: { kind: "bound", binding: "champion" },
              counter: { named: "materialized" },
              amount: { kind: "variable", symbol: "X" },
            },
          },
        ],
      },
    },
  };
  const base = GrandArchiveTestEngine.startFixture({
    phase: "materialize",
    playerOne: {
      id: "p1",
      champion: spiritOfWind,
      zones: {
        "material-deck": additional === "preserved" ? [card, trainingSword] : [card],
        field: [evaporationSynchron],
        graveyard: [nippingKicker, nippingKicker],
        memory: [woodlandSquirrels, grayWolf, giantTortoise],
        hand: [woodlandSquirrels],
      },
    },
    playerTwo: {
      id: "p2",
      champion: spiritOfWind,
      zones: { "material-deck": [card], graveyard: [nippingKicker] },
    },
  });
  const synchronId = base.player("p1").card(evaporationSynchron).objectId;
  const preservedId =
    additional === "preserved"
      ? base.player("p1").card(trainingSword, { zone: "material-deck" }).objectId
      : undefined;
  const game = GrandArchiveTestEngine.fromState(
    base.program,
    restoreGrandArchiveMatchSnapshot(
      base.program,
      JSON.parse(
        JSON.stringify(
          serializeGrandArchiveMatchSnapshot({
            ...base.state,
            objects: {
              ...base.state.objects,
              ...(preservedId
                ? {
                    [preservedId]: {
                      ...base.state.objects[preservedId]!,
                      facing: "face-up" as const,
                      states: new Set(["preserved" as const]),
                    },
                  }
                : {}),
              [synchronId]: {
                ...base.state.objects[synchronId]!,
                counters: { "named:refinement": 2 },
              },
            },
          }),
        ),
      ),
    ),
  );
  const p = game.player("p1");
  const target = game.player("p2").card(spiritOfWind).objectId;
  const floatingIds = p.cards(nippingKicker).map((ref) => ref.objectId);
  const sourceId = p.card(card).objectId;
  const contribution = (amount: number) => [
    {
      ruleId: `static:${synchronId}:rAiEX6Ra4p-a2:0`,
      costSelections: [
        { kind: "counter-allocation" as const, allocations: [{ objectId: synchronId, amount }] },
      ],
    },
  ];
  const command: Extract<GrandArchiveCommand, { move: "materialize" }> = {
    move: "materialize",
    cardId: sourceId,
    variables: { X: 32 },
    targets: { champion: [target] },
    floatingMemoryCardIds: [floatingIds[0]!],
    paymentContributions: contribution(1),
  };
  const preview = (draft = command, confirmedMemoryAmount?: number) =>
    previewGrandArchiveMaterialization(game.program, game.state, {
      playerId: p.id,
      expectedStateVersion: game.state.stateVersion,
      command: draft,
      ...(confirmedMemoryAmount === undefined ? {} : { confirmedMemoryAmount }),
    });
  return { game, card, command, sourceId, target, floatingIds, synchronId, contribution, preview };
}

describe("native materialization preview", () => {
  it("quotes a preserved card separately without drawing or revealing a random memory payment", () => {
    const { game, command, preview } = fixture("preserved");
    const p = game.player("p1");
    const selected = p.card(trainingSword, { zone: "material-deck" }).objectId;
    const payment = { ...command, costSelections: [[selected]] };
    const before = structuredClone(game.state);
    const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
    try {
      expect(preview(payment).paymentSteps.at(-1)).toMatchObject({
        kind: "memory-payment",
        amount: 1,
        status: "missing",
      });
      expect(preview(payment, 2).status).toBe("invalid");
      expect(preview(command).paymentSteps.at(-1)).toMatchObject({
        kind: "cost-selection",
        candidateIds: [selected],
        status: "missing",
      });
      expect(
        preview({ ...command, costSelections: [[p.zone("memory")[0]!.objectId]] }, 1).status,
      ).toBe("invalid");
      const ready = preview(payment, 1);
      expect(ready.status).toBe("ready");
      expect(game.state).toEqual(before);
      expect(shuffle).not.toHaveBeenCalled();
      if (ready.status !== "ready") throw new Error("Missing command");
      p.execute(ready.command);
      expect(shuffle).toHaveBeenCalledTimes(1);
      expect(p.zone("memory")).toHaveLength(2);
      expect(game.state.objects[selected]?.zone).toBe("banishment");
    } finally {
      shuffle.mockRestore();
    }
  });

  it("discovers an origin beyond bot declarations, offers Floating Memory then contributions, and stops before sampling random memory", () => {
    const { game, command, sourceId, floatingIds, preview } = fixture();
    const before = structuredClone(game.state);
    expect(
      listGrandArchiveLegalCommands(game.program, game.state, game.player("p1").id).some(
        (entry) => entry.command.move === "materialize" && entry.command.cardId === sourceId,
      ),
    ).toBe(false);
    expect(
      listGrandArchiveMaterializationOrigins(game.program, game.state, game.player("p1").id).map(
        (origin) => origin.command.cardId,
      ),
    ).toEqual([sourceId]);
    expect(preview({ move: "materialize", cardId: sourceId })).toMatchObject({
      status: "incomplete",
      steps: [{ kind: "number", minimum: 30, maximum: 40 }],
    });
    expect(preview({ ...command, floatingMemoryCardIds: undefined })).toMatchObject({
      status: "incomplete",
      paymentSteps: [
        { kind: "floating-memory-payment", candidateIds: floatingIds, minimum: 0, maximum: 2 },
      ],
    });
    expect(
      preview({ ...command, paymentContributions: undefined }).paymentSteps.at(-1),
    ).toMatchObject({ kind: "contribution-choice", status: "missing" });
    const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
    try {
      expect(preview().paymentSteps.at(-1)).toMatchObject({
        kind: "memory-payment",
        amount: 1,
        status: "missing",
      });
      expect(preview(command, 1).status).toBe("ready");
      expect(shuffle).not.toHaveBeenCalled();
    } finally {
      shuffle.mockRestore();
    }
    expect(game.state).toEqual(before);
  });
  it("commits the restored declaration with random payment and resolves its declared X and target", () => {
    const { game, command, sourceId, synchronId, target, floatingIds, preview } = fixture();
    const ready = preview(command, 1);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    game.player("p1").execute(ready.command);
    expect(game.player("p1").zone("memory")).toHaveLength(2);
    expect(game.state.objects[floatingIds[0]!]!.zone).toBe("banishment");
    expect(game.state.objects[synchronId]!.counters["named:refinement"]).toBe(1);
    game.resolveStackUntilChoice();
    expect(game.state.objects[sourceId]!.zone).toBe("field");
    expect(game.state.objects[target]!.counters["named:materialized"]).toBe(32);
  });
  it("produces identical partial and ready previews for different random states", () => {
    const { game, command } = fixture();
    const other = fixture();
    const otherRandom = random.shuffleGrandArchiveObjects(
      Object.keys(game.state.objects),
      game.state.random,
    ).random;
    for (const confirmedMemoryAmount of [undefined, 1]) {
      const request = {
        playerId: game.player("p1").id,
        expectedStateVersion: game.state.stateVersion,
        command,
        confirmedMemoryAmount,
      };
      expect(
        previewGrandArchiveMaterialization(
          game.program,
          { ...game.state, random: otherRandom },
          request,
        ),
      ).toEqual(previewGrandArchiveMaterialization(game.program, game.state, request));
    }
    expect(other.game.state.random).toEqual(game.state.random);
  });
  it("declines optional methods, rechecks confirmation amounts, and rejects foreign, duplicate, excess or stale payments atomically", () => {
    const { game, command, floatingIds, contribution, preview } = fixture();
    const before = structuredClone(game.state);
    expect(
      preview({ ...command, floatingMemoryCardIds: [], paymentContributions: [] }, 3).status,
    ).toBe("ready");
    expect(preview(command, 2).status).toBe("invalid");
    for (const draft of [
      { ...command, floatingMemoryCardIds: [floatingIds[0]!, floatingIds[0]!] },
      { ...command, floatingMemoryCardIds: [game.player("p2").card(nippingKicker).objectId] },
      { ...command, paymentContributions: contribution(3) },
      {
        ...command,
        reservePayment: [
          {
            kind: "card" as const,
            cardId: game.player("p1").card(woodlandSquirrels, { zone: "hand" }).objectId,
          },
        ],
      },
    ])
      expect(preview(draft, 1).status).toBe("invalid");
    expect(
      previewGrandArchiveMaterialization(game.program, game.state, {
        playerId: game.player("p2").id,
        expectedStateVersion: game.state.stateVersion,
        command,
      }).status,
    ).toBe("unavailable");
    expect(
      previewGrandArchiveMaterialization(game.program, game.state, {
        playerId: game.player("p1").id,
        expectedStateVersion: game.state.stateVersion + 1,
        command,
      }).status,
    ).toBe("unavailable");
    expect(game.state).toEqual(before);
  });
  it("previews an independent hand cost before a remaining random or fully deterministic payment", () => {
    const { game, command, contribution, preview } = fixture(true);
    const before = structuredClone(game.state);
    const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
    try {
      const partial = preview(command, 1);
      expect(partial.status).toBe("incomplete");
      expect(partial.paymentSteps.at(-1)).toMatchObject({
        kind: "cost-selection",
        minimum: 1,
        maximum: 1,
      });
      expect(
        preview(
          {
            ...command,
            costSelections: [
              [game.player("p1").card(woodlandSquirrels, { zone: "hand" }).objectId],
            ],
          },
          1,
        ).status,
      ).toBe("ready");
      expect(shuffle).not.toHaveBeenCalled();
    } finally {
      shuffle.mockRestore();
    }
    const paid = { ...command, paymentContributions: contribution(2) };
    expect(preview(paid).paymentSteps.at(-1)).toMatchObject({
      kind: "cost-selection",
      minimum: 1,
      maximum: 1,
    });
    const ready = preview({
      ...paid,
      costSelections: [[game.player("p1").card(woodlandSquirrels, { zone: "hand" }).objectId]],
    });
    expect(ready.status).toBe("ready");
    expect(game.state).toEqual(before);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    game.player("p1").execute(ready.command);
    expect(game.player("p1").zone("memory")).toHaveLength(3);
  });
});
