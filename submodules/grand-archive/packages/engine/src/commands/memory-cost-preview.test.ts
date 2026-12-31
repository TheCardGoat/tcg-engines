import { describe, expect, it, vi } from "vitest";
import { fastCure, fireball, spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import type {
  GrandArchiveAbilityCost,
  GrandArchiveCard,
  GrandArchiveExecutableAbility,
} from "@tcg/grand-archive-types";
import { activeMemoryFixture } from "../testing/active-memory-fixture.ts";
import { decodeGrandArchiveCommand } from "./commands.ts";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import { previewGrandArchiveAbilityActivation } from "./ability-activation-preview.ts";
import type { GrandArchiveCommand, GrandArchiveCostSelection } from "./commands.ts";
import type { GrandArchiveObjectId } from "../game/identity.ts";
import * as random from "../game/random.ts";

const memory: GrandArchiveAbilityCost = { kind: "pay-memory", amount: 2, bindResultAs: "paid" };
const discard: GrandArchiveAbilityCost = {
  kind: "select-and-move",
  player: "controller",
  from: "hand",
  to: "graveyard",
  count: { kind: "exactly", amount: 1 },
};
const floating = (...floatingMemoryCardIds: GrandArchiveObjectId[]): GrandArchiveCostSelection => ({
  kind: "memory-payment",
  floatingMemoryCardIds,
});
type Command = Extract<GrandArchiveCommand, { move: "activate-ability" }>;
function fixture(cost: GrandArchiveAbilityCost = memory, onlyFloating = false, active = false) {
  if (woodlandSquirrels.layout.kind !== "single-faced") throw new Error("Expected face");
  const requirements: GrandArchiveExecutableAbility[] = onlyFloating
    ? [
        {
          id: "memoryPreview-a2" as const,
          kind: "static" as const,
          staticKind: "effects" as const,
          text: "This source requires Floating Memory.",
          effects: [
            {
              kind: "rule-modification" as const,
              mode: "require" as const,
              action: "pay-cost" as const,
              subject: { kind: "source" as const },
              costKind: "memory" as const,
              paymentSourceFilter: {
                kind: "has-keyword" as const,
                keyword: "floating-memory" as const,
              },
              duration: { kind: "while-source-in-functional-zone" as const },
            },
          ],
        },
      ]
    : [];
  const card: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...woodlandSquirrels,
    canonicalId: "memory-preview",
    slug: "memory-preview",
    layout: {
      kind: "single-faced",
      face: {
        ...woodlandSquirrels.layout.face,
        id: "memory-preview:face:default",
        catalogId: "memory-preview",
        abilities: [
          ...requirements,
          {
            id: "memoryPreview-a1",
            kind: "activated",
            activation: "ability",
            text: "Pay memory to count paid cards.",
            cost,
            effect: {
              kind: "add-counter",
              subject: { kind: "champion", player: "controller" },
              counter: { named: "paid" },
              amount: { kind: "binding-count", binding: "paid" },
            },
          },
        ],
      },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: {
        field: [
          card,
          ...(active
            ? [activeMemoryFixture(woodlandSquirrels), activeMemoryFixture(woodlandSquirrels, true)]
            : []),
        ],
        hand: [fastCure],
        graveyard: [fastCure, fastCure, fireball],
        memory: [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
      },
    },
    playerTwo: { id: "p2", champion: spiritOfFire, zones: { graveyard: [fastCure] } },
  });
  const p = game.player("p1");
  const command: Command = {
    move: "activate-ability",
    sourceId: p.card(card).objectId,
    abilityId: "memoryPreview-a1",
  };
  const grave = p.cards(fastCure, { zone: "graveyard" }).map((c) => c.objectId);
  const hand = p.card(fastCure, { zone: "hand" }).objectId;
  const preview = (draft: Command = command, state = game.state) =>
    previewGrandArchiveAbilityActivation(game.program, state, {
      playerId: p.id,
      expectedStateVersion: state.stateVersion,
      command: draft,
    });
  return { game, p, command, grave, hand, preview };
}
describe("native structured memory cost previews", () => {
  it("pays a structured ability with both methods, respecting Immortality and duplicate keywords", () => {
    const { game, p, command, grave, preview } = fixture(memory, false, true);
    const id = p.card(activeMemoryFixture(woodlandSquirrels)).objectId;
    const immortal = p.card(activeMemoryFixture(woodlandSquirrels, true)).objectId;
    const before = structuredClone(game.state);
    expect(preview()).toMatchObject({
      status: "incomplete",
      paymentSteps: [
        { kind: "memory-cost", activeCandidateIds: [id], candidateIds: [...grave, id] },
      ],
    });
    const draft = (activeMemoryObjectIds: readonly GrandArchiveObjectId[]) => ({
      ...command,
      costSelections: [
        {
          kind: "memory-payment" as const,
          floatingMemoryCardIds: [grave[0]!],
          activeMemoryObjectIds,
        },
      ],
    });
    for (const ids of [[id, id], [immortal], [grave[0]!]]) {
      expect(preview(draft(ids)).status).toBe("invalid");
      expect(game.tryExecute(p.id, draft(ids)).ok).toBe(false);
    }
    expect(preview(draft([id])).status).toBe("ready");
    expect(game.state).toEqual(before);
    const { move, ...payload } = draft([id]);
    expect(decodeGrandArchiveCommand(move, payload)).toEqual(draft([id]));
    expect(
      decodeGrandArchiveCommand(move, {
        ...payload,
        costSelections: draft([id, id]).costSelections,
      }),
    ).toBeNull();
    expect(
      game
        .legalCommands(p.id)
        .some(
          ({ command: c }) =>
            c.move === "activate-ability" &&
            JSON.stringify(c.costSelections) === JSON.stringify(payload.costSelections),
        ),
    ).toBe(true);
    p.execute(draft([id]));
    expect(game.state.stack.at(-1)?.bindings.paid).toEqual([grave[0], id]);
    expect(game.state.random).toEqual(before.random);
    expect(game.state.objects[id]?.zone).toBe("graveyard");
    expect(game.state.objects[immortal]?.zone).toBe("field");
  });

  it.each([0, 1, 2])(
    "offers and commits %s Floating Memory cards without sampling during preview",
    (count) => {
      const { game, p, command, grave, preview } = fixture();
      const before = structuredClone(game.state);
      const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
      try {
        expect(preview()).toMatchObject({
          status: "incomplete",
          paymentSteps: [
            {
              id: "payment:memory-selection:0",
              kind: "memory-cost",
              amount: 2,
              candidateIds: grave,
              maximum: 2,
              status: "missing",
            },
          ],
        });
        const draft = { ...command, costSelections: [floating(...grave.slice(0, count))] };
        const ready = preview(draft);
        expect(ready.status, JSON.stringify(ready)).toBe("ready");
        for (const ref of p.zone("memory"))
          expect(JSON.stringify(ready)).not.toContain(JSON.stringify(ref.objectId));
        expect(shuffle).not.toHaveBeenCalled();
        expect(game.state).toEqual(before);
        if (ready.status !== "ready") throw new Error("Expected ready");
        p.execute(JSON.parse(JSON.stringify(ready.command)));
        expect(p.zone("memory")).toHaveLength(1 + count);
        expect(game.state.stack.at(-1)?.bindings.paid).toHaveLength(2);
        for (const id of grave.slice(0, count))
          expect(game.state.objects[id]!.zone).toBe("banishment");
        if (count < 2) expect(shuffle).toHaveBeenCalledTimes(1);
        else expect(game.state.random).toEqual(before.random);
      } finally {
        shuffle.mockRestore();
      }
    },
  );
  it("returns identical missing and ready forms for different random states", () => {
    const { game, command, grave, preview } = fixture();
    const changed = {
      ...game.state,
      random: random.shuffleGrandArchiveObjects(
        game.state.zones[game.player("p1").id].memory,
        game.state.random,
      ).random,
    };
    for (const draft of [
      command,
      { ...command, costSelections: [floating()] },
      { ...command, costSelections: [floating(grave[0]!)] },
    ])
      expect(preview(draft, changed)).toEqual(preview(draft));
  });
  it("rejects invalid, foreign, duplicate and excess Floating Memory selections without mutation", () => {
    const { game, p, command, grave, hand, preview } = fixture();
    const before = structuredClone(game.state);
    for (const ids of [
      [hand],
      [game.player("p2").card(fastCure).objectId],
      [p.card(fireball).objectId],
      [grave[0]!, grave[0]!],
      [...grave, hand],
    ]) {
      expect(preview({ ...command, costSelections: [floating(...ids)] }).status).toBe("invalid");
      expect(game.state).toEqual(before);
    }
  });
  it("uses sequential state when discard precedes a mixed memory payment", () => {
    const { game, p, command, hand, preview } = fixture({ kind: "all", costs: [discard, memory] });
    const prefix: Command = {
      ...command,
      costPaymentOrders: [{ path: [], order: [0, 1] }],
      costSelections: [[hand]],
    };
    expect(preview(prefix)).toMatchObject({
      status: "incomplete",
      paymentSteps: [
        expect.anything(),
        expect.anything(),
        { id: "payment:memory-selection:1", candidateIds: expect.arrayContaining([hand]) },
      ],
    });
    const ready = preview({ ...prefix, costSelections: [[hand], floating(hand)] });
    expect(ready.status, JSON.stringify(ready)).toBe("ready");
    if (ready.status !== "ready") throw new Error("Expected ready");
    p.execute(ready.command);
    expect(game.state.objects[hand]!.zone).toBe("banishment");
  });
  it("continues after a fully deterministic memory payment but never computes choices after random payment", () => {
    const { game, command, grave, hand, preview } = fixture({
      kind: "all",
      costs: [memory, discard],
    });
    const prefix: Command = { ...command, costPaymentOrders: [{ path: [], order: [0, 1] }] };
    const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
    try {
      const blocked = preview({ ...prefix, costSelections: [floating(grave[0]!)] });
      expect(blocked).toMatchObject({
        status: "unavailable",
        message: expect.stringContaining("committed payment continuation"),
      });
      expect(blocked.paymentSteps).toHaveLength(2);
      expect(preview({ ...prefix, costSelections: [floating(...grave)] })).toMatchObject({
        status: "incomplete",
        paymentSteps: [
          expect.anything(),
          expect.anything(),
          { kind: "cost-selection", selectionIndex: 1, candidateIds: [hand] },
        ],
      });
      expect(preview({ ...prefix, costSelections: [floating(...grave), [hand]] }).status).toBe(
        "ready",
      );
      expect(shuffle).not.toHaveBeenCalled();
    } finally {
      shuffle.mockRestore();
    }
  });
  it("requires distinct declarations for adjacent memory costs and forbids spending a card twice", () => {
    const { command, grave, preview } = fixture({
      kind: "all",
      costs: [
        { ...memory, amount: 1 },
        { ...memory, amount: 1 },
      ],
    });
    const prefix: Command = {
      ...command,
      costPaymentOrders: [{ path: [], order: [0, 1] }],
      costSelections: [floating(grave[0]!)],
    };
    expect(preview(prefix)).toMatchObject({
      status: "incomplete",
      paymentSteps: [
        expect.anything(),
        expect.anything(),
        { id: "payment:memory-selection:1", candidateIds: [grave[1]] },
      ],
    });
    expect(
      preview({ ...prefix, costSelections: [floating(grave[0]!), floating(grave[0]!)] }).status,
    ).toBe("invalid");
    expect(preview({ ...prefix, costSelections: [floating(grave[0]!), floating()] }).status).toBe(
      "ready",
    );
  });
  it("does not skip unused declarations or insufficient memory when accepting a terminal random cost", () => {
    const { game, command, preview } = fixture({ kind: "pay-memory", amount: 4 });
    expect(preview({ ...command, costSelections: [floating()] }).status).toBe("invalid");
    const other = fixture();
    for (const extra of [
      { costSelections: [floating(), floating()] },
      { costSelections: [floating()], costPaymentOrders: [{ path: [7], order: [] }] },
      {
        costSelections: [floating()],
        reservePayment: [{ kind: "card" as const, cardId: other.hand }],
      },
    ])
      expect(other.preview({ ...other.command, ...extra }).status).toBe("invalid");
    expect(game.state.stack).toHaveLength(0);
  });
  it("enforces a source's Floating-Memory-only requirement without sampling", () => {
    const { command, grave, preview } = fixture(memory, true);
    const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
    try {
      expect(preview({ ...command, costSelections: [floating(grave[0]!)] }).status).toBe("invalid");
      expect(preview({ ...command, costSelections: [floating(...grave)] }).status).toBe("ready");
      expect(shuffle).not.toHaveBeenCalled();
    } finally {
      shuffle.mockRestore();
    }
  });
  it("accepts a zero memory cost without an artificial selection", () => {
    const { preview } = fixture({ kind: "pay-memory", amount: 0 });
    expect(preview()).toMatchObject({ status: "ready", paymentSteps: [] });
  });
});
