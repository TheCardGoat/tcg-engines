import { describe, expect, it } from "vitest";
import { fastCure, fireball, spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import type {
  GrandArchiveAbilityCost,
  GrandArchiveCard,
  GrandArchiveExecutableAbility,
} from "@tcg/grand-archive-types";
import type { GrandArchiveCommand } from "../../commands/commands.ts";
import { GrandArchiveTestEngine } from "../../testing/test-engine.ts";

type Kind = "activate-card" | "materialize";
const rest: GrandArchiveAbilityCost = {
  kind: "select-and-rest",
  player: "controller",
  count: { kind: "exactly", amount: 1 },
  filter: { kind: "type", oneOf: ["ALLY"] },
};
const sacrifice: GrandArchiveAbilityCost = { ...rest, kind: "select-and-sacrifice" };
const counter = (amount: number): GrandArchiveAbilityCost => ({
  kind: "select-and-remove-counters",
  player: "controller",
  counter: "static",
  count: { kind: "exactly", amount },
});
const retrieve: GrandArchiveAbilityCost = {
  kind: "select-and-move",
  player: "controller",
  from: "banishment",
  to: "hand",
  count: { kind: "exactly", amount: 1 },
};
function fixture(
  kind: Kind,
  contributionCost: GrandArchiveAbilityCost,
  additionalCost?: GrandArchiveAbilityCost,
  floating = false,
  memoryCount = 1,
) {
  if (fireball.layout.kind !== "single-faced" || woodlandSquirrels.layout.kind !== "single-faced")
    throw new Error("Expected faces");
  const source: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...fireball,
    canonicalId: "memory-sequence-source",
    slug: "memory-sequence-source",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "memory-sequence-source:face:default",
        catalogId: "memory-sequence-source",
        cost: { kind: "memory", amount: 2 },
        ...(kind === "materialize"
          ? {
              speed: "slow" as const,
              typeLine: {
                ...fireball.layout.face.typeLine,
                types: ["ITEM"] as const,
                supertypes: ["REGALIA"] as const,
              },
            }
          : {}),
        abilities: [
          {
            id: "memorySequence-a1",
            kind: "card-resolution",
            text: "Pay the additional cost.",
            additionalCost,
            effect: { kind: "no-op" },
          },
        ],
      },
    },
  };
  const method: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...woodlandSquirrels,
    canonicalId: "memory-sequence-method",
    slug: "memory-sequence-method",
    layout: {
      kind: "single-faced",
      face: {
        ...woodlandSquirrels.layout.face,
        id: "memory-sequence-method:face:default",
        catalogId: "memory-sequence-method",
        abilities: [
          {
            id: "memorySequenceMethod-a1",
            kind: "static",
            staticKind: "effects",
            text: "Pay this cost to contribute one memory.",
            effects: [
              {
                kind: "rule-modification",
                mode: "payment-contribution",
                action: "pay-cost",
                subject: { kind: "player", player: "controller" },
                costKind: "memory",
                cost: contributionCost,
                amount: 1,
                contributionBasis: "total",
                duration: { kind: "while-source-in-functional-zone" },
              },
            ],
          },
        ],
      },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    phase: kind === "materialize" ? "materialize" : "main",
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: {
        [kind === "materialize" ? "material-deck" : "hand"]: [source],
        field: [method, woodlandSquirrels],
        memory: floating ? [] : Array.from({ length: memoryCount }, () => woodlandSquirrels),
        graveyard: [fastCure],
      },
    },
    playerTwo: { id: "p2", champion: spiritOfFire, zones: { field: [woodlandSquirrels] } },
  });
  const p = game.player("p1");
  const allyId = p.card(woodlandSquirrels, { zone: "field" }).objectId;
  const floatingId = p.card(fastCure).objectId;
  const memoryId = floating
    ? undefined
    : p.cards(woodlandSquirrels, { zone: "memory" })[0]!.objectId;
  const methodId = p.card(method).objectId;
  const command: Extract<GrandArchiveCommand, { move: Kind }> = {
    move: kind,
    cardId: p.card(source).objectId,
    ...(floating ? { floatingMemoryCardIds: [floatingId] } : {}),
    paymentContributions: [
      {
        ruleId: `static:${methodId}:memorySequenceMethod-a1:0`,
        costSelections: [[contributionCost.kind === "select-and-move" ? floatingId : allyId]],
      },
    ],
  };
  return { game, command, allyId, floatingId, memoryId };
}

describe.each(["activate-card", "materialize"] as const)(
  "sequential printed memory payment (%s)",
  (kind) => {
    it.each([
      "reserve",
      "selection",
      "order",
      "alternative",
      "optional",
      "declined-optional",
    ] as const)(
      "rejects an unused top-level %s declaration without losing the nested contribution",
      (field) => {
        const { game, command, allyId } = fixture(kind, rest, undefined, false, 3);
        const extra: Partial<Extract<GrandArchiveCommand, { move: Kind }>> =
          field === "reserve"
            ? { reservePayment: [{ kind: "card", cardId: allyId }] }
            : field === "selection"
              ? { costSelections: [[allyId]] }
              : field === "order"
                ? { costPaymentOrders: [{ path: [], order: [0] }] }
                : field === "alternative"
                  ? { costOptionIndex: 0 }
                  : { payOptionalCost: field === "optional" };
        const before = structuredClone(game.state);
        game.player("p1").expectFailure({ ...command, ...extra });
        expect(game.state).toEqual(before);
        // The contribution's own selection is required and must still be accepted.
        game.player("p1").execute(command);
        expect(game.state.objects[allyId]!.states.has("rested")).toBe(true);
        expect(game.state.zones[game.player("p1").id].memory).toHaveLength(2);
      },
    );
    it("rests an ally for a contribution before sacrificing it as an additional cost", () => {
      const { game, command, allyId, memoryId } = fixture(kind, rest, sacrifice);
      const result = game.player("p1").execute({ ...command, costSelections: [[allyId]] });
      expect(game.state.objects[allyId]!.zone).toBe("graveyard");
      expect(game.state.objects[memoryId!]!.zone).toBe("banishment");
      const events = result.events.filter(
        (event) => "objectId" in event && event.objectId === allyId,
      );
      expect(events.findIndex((event) => event.type === "object-state-changed")).toBeLessThan(
        events.findIndex((event) => event.type === "object-moved"),
      );
    });
    it("pays Floating Memory before a later contribution retrieves that card from banishment", () => {
      const { game, command, floatingId } = fixture(kind, retrieve, undefined, true);
      const result = game.player("p1").execute(command);
      expect(game.state.objects[floatingId]!.zone).toBe("hand");
      expect(
        result.events.filter(
          (event) => event.type === "object-moved" && event.objectId === floatingId,
        ),
      ).toMatchObject([
        { from: "graveyard", to: "banishment" },
        { from: "banishment", to: "hand" },
      ]);
    });
    it("uses the random memory payment's resulting state for an additional cost", () => {
      const { game, command, memoryId } = fixture(kind, rest, retrieve);
      game.player("p1").execute({ ...command, costSelections: [[memoryId!]] });
      expect(game.state.objects[memoryId!]!.zone).toBe("hand");
    });
    it("checks remaining counters across the contribution and additional cost", () => {
      const { game, command, allyId } = fixture(kind, counter(1), counter(2));
      for (const balance of [2, 3]) {
        const counted = GrandArchiveTestEngine.fromState(game.program, {
          ...game.state,
          objects: {
            ...game.state.objects,
            [allyId]: { ...game.state.objects[allyId]!, counters: { static: balance } },
          },
        });
        const before = structuredClone(counted.state);
        const payment = {
          ...command,
          costSelections: [
            { kind: "counter-allocation" as const, allocations: [{ objectId: allyId, amount: 2 }] },
          ],
        };
        if (balance === 2) {
          counted.player("p1").expectFailure(payment);
          expect(counted.state).toEqual(before);
        } else {
          counted.player("p1").execute(payment);
          expect(counted.state.objects[allyId]!.counters.static ?? 0).toBe(0);
        }
      }
    });
    it.each([false, true])(
      "rolls back random state and earlier payments when a later cost fails (Floating Memory=%s)",
      (floating) => {
        const { game, command, floatingId, allyId } = fixture(kind, rest, sacrifice, floating, 3);
        const foreign = game.player("p2").card(woodlandSquirrels).objectId;
        const before = structuredClone(game.state);
        game.player("p1").expectFailure({ ...command, costSelections: [[foreign]] });
        expect(game.state).toEqual(before);
        expect(game.state.objects[floatingId]!.zone).toBe("graveyard");
        if (!floating) {
          const valid = GrandArchiveTestEngine.fromState(game.program, before);
          valid.player("p1").execute({ ...command, costSelections: [[allyId]] });
          expect(valid.state.random).not.toEqual(before.random);
        }
      },
    );
  },
);
