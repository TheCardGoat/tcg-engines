import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  previewGrandArchiveAbilityActivation,
  previewGrandArchiveCardActivation,
  listGrandArchiveCardActivationOrigins,
} from "@tcg/grand-archive-engine/simulator";
import { sablemereWardensGrip as card } from "./sablemere-wardens-grip.ts";
import { iceboundSlam } from "../../P26/attacks/icebound-slam.ts";
import { woodlandSquirrels as fuel } from "../../DOA/allies/woodland-squirrels.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack, advanceToMain } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

function fixture({
  actor = "p1",
  grave = 3,
  ownGrave = 0,
  name = "Nico",
  field = false,
  materialize = false,
  elements = true,
} = {}) {
  const base = lineageTestChampion(name, 0),
    champion = elements ? enableAllTestElements(base) : base;
  const player = (id: string) => ({
    id,
    champion,
    zones: {
      [field ? "field" : "material-deck"]: [card],
      hand: Array.from({ length: 27 }, () => fuel),
      graveyard: Array.from({ length: id === actor ? ownGrave : grave }, () => fuel),
      "main-deck": Array.from({ length: 5 }, () => fuel),
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    definitions: [iceboundSlam],
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    phase: materialize ? "materialize" : "main",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  const p = game.player(actor),
    source = p.card(card),
    championId = p.card(champion).objectId;
  const payment = (amount: number) =>
    p
      .cards(fuel, { zone: "hand" })
      .slice(0, amount)
      .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
  return { game, p, source, payment, championId };
}

/** @covers WAodKSuGuX-a1 */
describe("Sablemere — material-deck permission", () => {
  for (const actor of ["p1", "p2"])
    for (const grave of [2, 3, 4])
      it(`${actor}: requires three opposing graveyard cards (${grave})`, () => {
        const { game, p, source, payment } = fixture({ actor, grave, ownGrave: 8 });
        const command = {
          move: "activate-card",
          cardId: source.objectId,
          reservePayment: payment(3),
        } as const;
        const before = structuredClone(game.state);
        const preview = previewGrandArchiveCardActivation(game.program, game.state, {
          playerId: p.id,
          expectedStateVersion: game.state.stateVersion,
          command,
        });
        if (grave < 3) {
          expect(preview.status).toBe("unavailable");
          expect(() => p.execute(command)).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        expect(
          listGrandArchiveCardActivationOrigins(game.program, game.state, p.id).some(
            (o) => o.command.cardId === source.objectId,
          ),
        ).toBe(true);
        expect(preview.status, JSON.stringify(preview)).toBe("ready");
        expect(game.state).toEqual(before);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          current.player(actor).execute(command);
          expect(current.player(actor).zone("memory")).toHaveLength(3);
          expect(current.state.objects[source.objectId]?.zone).toBe("effects-stack");
          passEffectsStack(current);
          expect(current.state.objects[source.objectId]?.zone).toBe("field");
        }
        expect(copy.state).toEqual(game.state);
      });
  for (const name of ["Nico", "Other"])
    it(`ordinary materialization remains zero for ${name}`, () => {
      const { game, p, source } = fixture({ name, grave: 0, materialize: true });
      p.materialize(source);
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]?.zone).toBe("field");
      expect(p.zone("memory")).toHaveLength(0);
    });
  for (const options of [{ name: "Other" }, { elements: false }])
    it(`requires lineage and enabled Water: ${JSON.stringify(options)}`, () => {
      const { game, p, source, payment } = fixture(options),
        before = structuredClone(game.state);
      expect(() => p.activate(source, { reservePayment: payment(3) })).toThrow();
      expect(game.state).toEqual(before);
    });
  it("rejects incorrect reserve payment atomically", () => {
    const { game, p, source, payment } = fixture(),
      before = structuredClone(game.state);
    const valid = payment(3),
      foreign = game.player("p2").cards(fuel, { zone: "hand" })[0]!;
    for (const reservePayment of [
      [],
      payment(2),
      payment(4),
      [valid[0]!, valid[0]!, valid[1]!],
      [...valid.slice(0, 2), { kind: "card" as const, cardId: foreign.objectId }],
    ]) {
      expect(() => p.activate(source, { reservePayment })).toThrow();
      expect(game.state).toEqual(before);
    }
  });
  it("does not grant opposing-turn timing or foreign ownership", () => {
    const { game, p, source, payment } = fixture();
    advanceToMain(game, "p2");
    game.player("p2").pass();
    const before = structuredClone(game.state);
    for (const target of [source, game.player("p2").card(card)]) {
      expect(() => p.activate(target, { reservePayment: payment(3) })).toThrow();
      expect(game.state).toEqual(before);
    }
  });
});

/** @covers WAodKSuGuX-a2 */
describe("Sablemere — chosen X, generation and lash counters", () => {
  for (const actor of ["p1", "p2"])
    for (const X of [0, 1, 3, 21])
      it(`${actor}: previews and pays 3+${X}, banishes before resolution and generates into memory`, () => {
        const { game, p, source, payment, championId } = fixture({ actor, field: true });
        const command = {
          move: "activate-ability",
          sourceId: source.objectId,
          abilityId: "WAodKSuGuX-a2",
        } as const;
        const before = structuredClone(game.state);
        const preview = previewGrandArchiveAbilityActivation(game.program, game.state, {
          playerId: p.id,
          expectedStateVersion: game.state.stateVersion,
          command,
        });
        expect(preview.status, JSON.stringify(preview)).toBe("incomplete");
        expect(preview.steps).toContainEqual(
          expect.objectContaining({ kind: "number", symbol: "X", minimum: 0 }),
        );
        const paid = {
          ...command,
          variables: { X },
          reservePayment: payment(3 + X),
          costPaymentOrders: [{ path: [], order: [0, 1] }],
        };
        const ready = previewGrandArchiveAbilityActivation(game.program, game.state, {
          playerId: p.id,
          expectedStateVersion: game.state.stateVersion,
          command: paid,
        });
        expect(ready.status, JSON.stringify(ready)).toBe("ready");
        expect(game.state).toEqual(before);
        p.execute(paid);
        expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
        expect(p.cards(iceboundSlam, { zone: "memory" })).toHaveLength(0);
        expect(p.zone("memory")).toHaveLength(3 + X);
        expect(game.state.objects[championId]?.counters["named:lash"] ?? 0).toBe(0);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(current.player(actor).cards(iceboundSlam, { zone: "memory" })).toHaveLength(1);
          expect(current.player(actor).zone("memory")).toHaveLength(4 + X);
          expect(current.state.objects[championId]?.counters["named:lash"] ?? 0).toBe(X);
        }
        expect(copy.state).toEqual(game.state);
      });
  for (const variables of [undefined, { X: -1 }, { X: 0.5 }, { X: 2 }])
    it(`rejects undeclared/invalid X or insufficient payment: ${JSON.stringify(variables)}`, () => {
      const { game, p, source, payment } = fixture({ field: true }),
        before = structuredClone(game.state);
      expect(() =>
        p.activateAbility(source, "WAodKSuGuX-a2", { variables, reservePayment: payment(3) }),
      ).toThrow();
      expect(game.state).toEqual(before);
    });
  it("requires Nico to activate the field ability", () => {
    const { game, p, source, payment } = fixture({ field: true, name: "Other" }),
      before = structuredClone(game.state);
    expect(() =>
      p.activateAbility(source, "WAodKSuGuX-a2", {
        variables: { X: 0 },
        reservePayment: payment(3),
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
  });
});
