import { describe, expect, it } from "vitest";
import {
  fireball,
  fastCure,
  spiritOfFire,
  woodlandSquirrels,
  grayWolf,
  giantTortoise,
} from "@tcg/grand-archive-cards";
import type {
  GrandArchiveAbilityCost,
  GrandArchiveCard,
  GrandArchiveExecutableAbility,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "../../testing/test-engine.ts";
import {
  decodeGrandArchiveCommand,
  type GrandArchiveCommand,
  type GrandArchiveCostSelection,
} from "../../commands/commands.ts";
import {
  serializeGrandArchiveMatchSnapshot,
  restoreGrandArchiveMatchSnapshot,
} from "../../snapshot/snapshot.ts";
import type { GrandArchiveObjectId } from "../../game/identity.ts";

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
function fixture(cost: GrandArchiveAbilityCost = memory, onlyFloating = false) {
  if (fireball.layout.kind !== "single-faced") throw new Error("Expected face");
  const requirements: GrandArchiveExecutableAbility[] = onlyFloating
    ? [
        {
          id: "structuredMemory-a2" as const,
          kind: "static" as const,
          staticKind: "effects" as const,
          text: "Only Floating Memory can pay this source's memory costs.",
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
  const source: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...fireball,
    canonicalId: "structured-memory-source",
    slug: "structured-memory-source",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "structured-memory-source:face:default",
        catalogId: "structured-memory-source",
        speed: "slow",
        typeLine: { ...fireball.layout.face.typeLine, types: ["ITEM"] },
        abilities: [
          ...requirements,
          {
            id: "structuredMemory-a1",
            kind: "activated",
            activation: "ability",
            text: "Pay memory: count the cards paid.",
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
  const base = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: {
        field: [source],
        graveyard: [fastCure, fastCure, fireball],
        hand: [fastCure],
        memory: [woodlandSquirrels, grayWolf, giantTortoise],
      },
    },
    playerTwo: { id: "p2", champion: spiritOfFire, zones: { graveyard: [fastCure] } },
  });
  const game = GrandArchiveTestEngine.fromState(
    base.program,
    restoreGrandArchiveMatchSnapshot(
      base.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(base.state))),
    ),
  );
  const p = game.player("p1");
  const ids = p.cards(fastCure).map((ref) => ref.objectId);
  const grave = ids.filter((id) => game.state.objects[id]!.zone === "graveyard");
  const hand = ids.find((id) => game.state.objects[id]!.zone === "hand")!;
  const foreign = game.player("p2").card(fastCure).objectId;
  const nonFloating = p.card(fireball).objectId;
  const champion = p.card(spiritOfFire).objectId;
  const command: Extract<GrandArchiveCommand, { move: "activate-ability" }> = {
    move: "activate-ability",
    sourceId: p.card(source).objectId,
    abilityId: "structuredMemory-a1",
  };
  return { game, p, command, grave, hand, foreign, nonFloating, champion };
}

describe("structured memory cost Floating Memory", () => {
  it("pays a restored ability with mixed Floating Memory and random memory, preserving all paid bindings", () => {
    const { game, p, command, grave, champion } = fixture();
    const { move, ...payload } = { ...command, costSelections: [floating(grave[0]!)] };
    const decoded = decodeGrandArchiveCommand(move, JSON.parse(JSON.stringify(payload)));
    if (!decoded) throw new Error("Expected memory declaration");
    p.execute(decoded);
    expect(game.state.objects[grave[0]!]!.zone).toBe("banishment");
    expect(p.zone("memory")).toHaveLength(2);
    expect(game.state.stack.at(-1)?.bindings.paid).toHaveLength(2);
    expect(game.state.stack.at(-1)?.bindings.paid).toContain(grave[0]);
    for (let step = 0; step < 4 && game.state.stack.length; step++) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error("Expected response window");
      game.execute(wait.playerId, { move: "pass" });
    }
    expect(game.state.objects[champion]!.counters["named:paid"]).toBe(2);
  });
  it("pays the entire cost from Floating Memory without consuming memory cards", () => {
    const { game, p, command, grave } = fixture();
    const memoryBefore = [...p.zone("memory")];
    const randomBefore = game.state.random;
    p.execute({ ...command, costSelections: [floating(...grave)] });
    expect(p.zone("memory")).toEqual(memoryBefore);
    expect(game.state.random).toEqual(randomBefore);
    expect(game.state.stack.at(-1)?.bindings.paid).toEqual(grave);
  });
  it("keeps legacy random-only payments identical to an explicit empty Floating Memory declaration", () => {
    const { game, p, command } = fixture();
    const other = GrandArchiveTestEngine.fromState(game.program, game.state);
    const explicit = p.execute({ ...command, costSelections: [floating()] });
    const legacy = other.player("p1").execute(command);
    expect(explicit.events).toEqual(legacy.events);
    expect(game.state).toEqual(other.state);
  });
  it("preserves legacy later selection indexes and allows discarding a Floating Memory card before paying a subsequent component", () => {
    const cost: GrandArchiveAbilityCost = {
      kind: "all",
      costs: [{ kind: "pay-memory", amount: 1 }, discard, memory],
    };
    const { game, p, command, grave, hand } = fixture(cost);
    p.execute({
      ...command,
      costPaymentOrders: [{ path: [], order: [0, 1, 2] }],
      costSelections: [[hand], floating(grave[0]!, hand)],
    });
    expect(p.zone("memory")).toHaveLength(2);
    expect(game.state.objects[hand]!.zone).toBe("banishment");
    expect(game.state.stack.at(-1)?.bindings.paid).toEqual([grave[0], hand]);
  });
  it("uses explicit empty declarations to distinguish adjacent memory costs", () => {
    const { game, p, command, grave } = fixture({
      kind: "all",
      costs: [{ kind: "pay-memory", amount: 1, bindResultAs: "first" }, memory],
    });
    p.execute({
      ...command,
      costPaymentOrders: [{ path: [], order: [0, 1] }],
      costSelections: [floating(), floating(...grave)],
    });
    expect(p.zone("memory")).toHaveLength(2);
    expect(game.state.stack.at(-1)?.bindings.paid).toEqual(grave);
    expect(game.state.stack.at(-1)?.bindings.first).not.toContain(grave[0]);
  });
  it.each(["duplicate", "foreign", "hand", "non-floating", "overpay"] as const)(
    "rejects %s Floating Memory atomically",
    (kind) => {
      const { game, command, grave, foreign, hand, nonFloating } = fixture(
        kind === "overpay" ? { ...memory, amount: 1 } : memory,
      );
      const ids =
        kind === "duplicate"
          ? [grave[0]!, grave[0]!]
          : kind === "foreign"
            ? [foreign]
            : kind === "hand"
              ? [hand]
              : kind === "non-floating"
                ? [nonFloating]
                : grave;
      const before = structuredClone(game.state);
      const result = game.tryExecute(game.player("p1").id, {
        ...command,
        costSelections: [floating(...ids)],
      });
      expect(result.ok).toBe(false);
      expect(game.state).toEqual(before);
    },
  );
  it("rejects reusing a Floating Memory card across components without consuming the first payment", () => {
    const { game, command, grave } = fixture({
      kind: "all",
      costs: [
        { kind: "pay-memory", amount: 1 },
        { kind: "pay-memory", amount: 1 },
      ],
    });
    const before = structuredClone(game.state);
    const result = game.tryExecute(game.player("p1").id, {
      ...command,
      costPaymentOrders: [{ path: [], order: [0, 1] }],
      costSelections: [floating(grave[0]!), floating(grave[0]!)],
    });
    expect(result.ok).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("rolls back random state and Floating Memory when a later cost fails", () => {
    const { game, command, grave, hand } = fixture({ kind: "all", costs: [memory, discard] });
    const before = structuredClone(game.state);
    const result = game.tryExecute(game.player("p1").id, {
      ...command,
      costPaymentOrders: [{ path: [], order: [0, 1] }],
      costSelections: [floating(grave[0]!), []],
    });
    expect(result.ok).toBe(false);
    expect(game.state).toEqual(before);
    const control = GrandArchiveTestEngine.fromState(game.program, before);
    control.player("p1").execute({
      ...command,
      costPaymentOrders: [{ path: [], order: [0, 1] }],
      costSelections: [floating(grave[0]!), [hand]],
    });
    expect(control.state.random).not.toEqual(before.random);
  });
  it("enforces a Floating-Memory-only payment requirement rather than treating random memory as interchangeable", () => {
    const { game, p, command, grave } = fixture(memory, true);
    const before = structuredClone(game.state);
    expect(game.tryExecute(p.id, { ...command, costSelections: [floating(grave[0]!)] }).ok).toBe(
      false,
    );
    expect(game.state).toEqual(before);
    p.execute({ ...command, costSelections: [floating(...grave)] });
    expect(p.zone("memory")).toHaveLength(3);
    expect(game.state.stack.at(-1)?.bindings.paid).toEqual(grave);
  });
  it("does not reinterpret a memory declaration as another selection cost", () => {
    const { game, command, grave } = fixture(discard);
    const before = structuredClone(game.state);
    expect(
      game.tryExecute(game.player("p1").id, { ...command, costSelections: [floating(grave[0]!)] })
        .ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
  it.each([
    { kind: "memory-payment" },
    { kind: "memory-payment", floatingMemoryCardIds: "x" },
    { kind: "memory-payment", floatingMemoryCardIds: ["x", "x"] },
    { kind: "memory-payment", floatingMemoryCardIds: [""] },
    { kind: "memory-payment", floatingMemoryCardIds: [], randomMemoryCardIds: ["x"] },
  ])("rejects malformed memory declarations in the command decoder: %j", (selection) => {
    expect(
      decodeGrandArchiveCommand("activate-ability", {
        sourceId: "source",
        abilityId: "ability",
        costSelections: [selection],
      }),
    ).toBeNull();
  });
});
