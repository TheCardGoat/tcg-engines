import { describe, expect, it } from "vitest";
import type { GrandArchiveCard, GrandArchiveExecutableAbility } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { evaporationSynchron } from "./evaporation-synchron.ts";
import { crystalOfEmpowerment } from "../../DOA/items/crystal-of-empowerment.ts";
import { spiritOfWind } from "../../DOA/champions/spirit-of-wind.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fastCure } from "../../P23/actions/fast-cure.ts";
import { nippingKicker } from "../../RDO/actions/nipping-kicker.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

function costFixture(reserve = false): GrandArchiveCard<GrandArchiveExecutableAbility> {
  if (crystalOfEmpowerment.layout.kind !== "single-faced") throw new Error("Expected face");
  return {
    ...crystalOfEmpowerment,
    canonicalId: "synchron-cost-fixture",
    slug: "synchron-cost-fixture",
    layout: {
      kind: "single-faced",
      face: {
        ...crystalOfEmpowerment.layout.face,
        id: "synchron-cost-fixture:face:default",
        catalogId: "synchron-cost-fixture",
        cost: { kind: "memory", amount: 2 },
        abilities: [
          {
            id: "synchronCostFixture-a1",
            kind: "activated",
            activation: "ability",
            text: "Pay two to draw no cards.",
            cost: { kind: reserve ? "pay-reserve" : "pay-memory", amount: 2 },
            effect: { kind: "no-op" },
          },
        ],
      },
    },
  };
}
function banisher(): GrandArchiveCard<GrandArchiveExecutableAbility> {
  const base = costFixture();
  if (base.layout.kind !== "single-faced") throw new Error("Expected face");
  return {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...base.layout.face,
        abilities: [
          {
            id: "synchronBanishFixture-a1",
            kind: "activated",
            activation: "ability",
            text: "Banish the selected card.",
            cost: { kind: "rest", subject: { kind: "source" } },
            targets: [
              {
                id: "card",
                kind: "target",
                declared: "announcement",
                chooser: "controller",
                count: { kind: "exactly", amount: 1 },
                candidates: {
                  kind: "card",
                  player: "each-player",
                  zones: ["graveyard", "memory"],
                  relationship: "zone-of",
                },
              },
            ],
            effect: { kind: "banish-object", subject: { kind: "bound", binding: "card" } },
          },
        ],
      },
    },
  };
}

/** @covers rAiEX6Ra4p-a1 */
describe("Evaporation Synchron — refinement trigger", () => {
  it.each([
    {
      name: "opponent's water Floating Memory",
      card: nippingKicker,
      owner: "p2",
      zone: "graveyard",
      expected: 1,
    },
    {
      name: "controller's water Floating Memory",
      card: nippingKicker,
      owner: "p1",
      zone: "graveyard",
      expected: 0,
    },
    {
      name: "opponent's non-water Floating Memory",
      card: fastCure,
      owner: "p2",
      zone: "graveyard",
      expected: 0,
    },
    {
      name: "opponent's water card without Floating Memory",
      card: giantTortoise,
      owner: "p2",
      zone: "graveyard",
      expected: 0,
    },
    {
      name: "opponent's water Floating Memory from memory",
      card: nippingKicker,
      owner: "p2",
      zone: "memory",
      expected: 0,
    },
  ] as const)("checks $name", ({ card, owner, zone, expected }) => {
    const source = banisher();
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: "playerTwo",
      playerOne: {
        id: "p1",
        champion: spiritOfWind,
        zones: { field: [evaporationSynchron], ...(owner === "p1" ? { [zone]: [card] } : {}) },
      },
      playerTwo: {
        id: "p2",
        champion: spiritOfWind,
        zones: { field: [source], ...(owner === "p2" ? { [zone]: [card] } : {}) },
      },
    });
    const synchron = game.player("p1").card(evaporationSynchron);
    const target = game.player(owner).card(card);
    game.player("p2").execute({
      move: "activate-ability",
      sourceId: game.player("p2").card(source).objectId,
      abilityId: "synchronBanishFixture-a1",
      targets: { card: [target.objectId] },
    });
    expect(game.state.objects[synchron.objectId]!.counters["named:refinement"] ?? 0).toBe(0);
    passEffectsStack(game);
    expect(game.state.objects[target.objectId]!.zone).toBe("banishment");
    expect(game.state.objects[synchron.objectId]!.counters["named:refinement"] ?? 0).toBe(expected);
  });
  it("queues refinement until an opponent's Floating Memory payment trigger resolves", () => {
    const paid = costFixture();
    const game = GrandArchiveTestEngine.startFixture({
      phase: "materialize",
      firstPlayer: "playerTwo",
      playerOne: { id: "p1", champion: spiritOfWind, zones: { field: [evaporationSynchron] } },
      playerTwo: {
        id: "p2",
        champion: spiritOfWind,
        zones: { "material-deck": [paid], graveyard: [nippingKicker], memory: [woodlandSquirrels] },
      },
    });
    const synchronId = game.player("p1").card(evaporationSynchron).objectId;
    game.player("p2").materialize(game.player("p2").card(paid), {
      floatingMemoryCardIds: [game.player("p2").card(nippingKicker).objectId],
    });
    expect(game.state.objects[synchronId]!.counters["named:refinement"] ?? 0).toBe(0);
    expect(
      game.state.stack.some(
        (item) => item.kind === "triggered-ability" && item.ability.id === "rAiEX6Ra4p-a1",
      ),
    ).toBe(true);
    passEffectsStack(game);
    expect(game.state.objects[synchronId]!.counters["named:refinement"]).toBe(1);
  });
});

/** @covers rAiEX6Ra4p-a2 */
describe("Evaporation Synchron — refinement payment", () => {
  function fixture(kind: "materialize" | "activate-ability", reserve = false) {
    const paid = costFixture(reserve);
    const base = GrandArchiveTestEngine.startFixture({
      phase: kind === "materialize" ? "materialize" : "main",
      playerOne: {
        id: "p1",
        champion: spiritOfWind,
        zones: {
          field: [evaporationSynchron, ...(kind === "activate-ability" ? [paid] : [])],
          ...(kind === "materialize" ? { "material-deck": [paid] } : {}),
          memory: [woodlandSquirrels, woodlandSquirrels],
          hand: [woodlandSquirrels, woodlandSquirrels],
          graveyard: [nippingKicker],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfWind, zones: { field: [evaporationSynchron] } },
    });
    const synchronId = base.player("p1").card(evaporationSynchron).objectId;
    const foreignId = base.player("p2").card(evaporationSynchron).objectId;
    const game = GrandArchiveTestEngine.fromState(base.program, {
      ...base.state,
      objects: {
        ...base.state.objects,
        ...Object.fromEntries(
          [synchronId, foreignId].map((id) => [
            id,
            { ...base.state.objects[id]!, counters: { "named:refinement": 3, static: 5 } },
          ]),
        ),
      },
    });
    const command =
      kind === "materialize"
        ? { move: kind, cardId: game.player("p1").card(paid).objectId }
        : {
            move: kind,
            sourceId: game.player("p1").card(paid).objectId,
            abilityId: "synchronCostFixture-a1",
          };
    const contribution = (amount: number, id = synchronId) => [
      {
        ruleId: `static:${synchronId}:rAiEX6Ra4p-a2:0`,
        costSelections: [
          { kind: "counter-allocation" as const, allocations: [{ objectId: id, amount }] },
        ],
      },
    ];
    return { game, command, synchronId, foreignId, contribution };
  }
  for (const kind of ["materialize", "activate-ability"] as const) {
    it.each([0, 1, 2])(
      `pays one memory per refinement counter for ${kind} (remove %s)`,
      (amount) => {
        const { game, command, synchronId, contribution } = fixture(kind);
        game.player("p1").execute({
          ...command,
          ...(amount ? { paymentContributions: contribution(amount) } : {}),
        });
        expect(game.player("p1").zone("memory")).toHaveLength(amount);
        expect(game.state.objects[synchronId]!.counters["named:refinement"]).toBe(3 - amount);
        expect(game.state.objects[synchronId]!.counters.static).toBe(5);
        passEffectsStack(game);
        expect(game.state.objects[synchronId]!.zone).toBe("field");
      },
    );
    it(`rejects foreign sources, overpayment, and insufficient refinement for ${kind}`, () => {
      const { game, command, synchronId, foreignId, contribution } = fixture(kind);
      const before = structuredClone(game.state);
      for (const paymentContributions of [
        contribution(1, foreignId),
        contribution(3),
        contribution(4),
      ]) {
        game.player("p1").expectFailure({ ...command, paymentContributions });
        expect(game.state).toEqual(before);
      }
      const empty = GrandArchiveTestEngine.fromState(game.program, {
        ...game.state,
        objects: {
          ...game.state.objects,
          [synchronId]: { ...game.state.objects[synchronId]!, counters: { static: 5 } },
        },
      });
      empty.player("p1").expectFailure({ ...command, paymentContributions: contribution(1) });
      expect(empty.state.objects[synchronId]!.counters.static).toBe(5);
    });
  }
  it("combines Floating Memory and refinement without randomly banishing memory cards", () => {
    const { game, command, synchronId, contribution } = fixture("materialize");
    if (command.move !== "materialize") throw new Error("Expected materialization");
    const floatingId = game.player("p1").card(nippingKicker).objectId;
    const result = game.player("p1").execute({
      ...command,
      floatingMemoryCardIds: [floatingId],
      paymentContributions: contribution(1),
    });
    expect(game.player("p1").zone("memory")).toHaveLength(2);
    expect(game.state.objects[floatingId]!.zone).toBe("banishment");
    expect(game.state.objects[synchronId]!.counters["named:refinement"]).toBe(2);
    expect(
      result.events.findIndex(
        (event) => event.type === "object-moved" && event.objectId === floatingId,
      ),
    ).toBeLessThan(
      result.events.findIndex(
        (event) => event.type === "counter-changed" && event.objectId === synchronId,
      ),
    );
  });
  it("cannot contribute toward a reserve cost", () => {
    const { game, command, contribution } = fixture("activate-ability", true);
    const before = structuredClone(game.state);
    game.player("p1").expectFailure({
      ...command,
      paymentContributions: contribution(1),
      reservePayment: game
        .player("p1")
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, 1)
        .map((card) => ({ kind: "card", cardId: card.objectId })),
    });
    expect(game.state).toEqual(before);
  });
});
