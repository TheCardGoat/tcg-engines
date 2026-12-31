import { describe, expect, it } from "vitest";
import { fireball, spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import type {
  GrandArchiveCard,
  GrandArchiveExecutableAbility,
  GrandArchiveAbilityCost,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
} from "./card-activation-preview.ts";
import { listGrandArchiveLegalCommands } from "./legal-commands.ts";
import type { GrandArchiveCommand } from "./commands.ts";

type Command = Extract<GrandArchiveCommand, { move: "activate-card" }>;
function fixture(additionalCost?: GrandArchiveAbilityCost, count = 1, population = 2) {
  if (fireball.layout.kind !== "single-faced" || woodlandSquirrels.layout.kind !== "single-faced")
    throw new Error("Expected faces");
  const ingredient: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...woodlandSquirrels,
    canonicalId: "brew-fuel",
    slug: "brew-fuel",
    layout: {
      kind: "single-faced",
      face: {
        ...woodlandSquirrels.layout.face,
        id: "brew-fuel:face:default",
        catalogId: "brew-fuel",
        name: "Brew Fuel",
        abilities: [
          {
            id: "brewFuel-a1",
            kind: "static",
            staticKind: "intrinsic",
            text: "Reservable",
            keyword: { name: "reservable" },
          },
        ],
      },
    },
  };
  const card: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...fireball,
    canonicalId: "native-brew",
    slug: "native-brew",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "native-brew:face:default",
        catalogId: "native-brew",
        cost: { kind: "reserve", amount: 99 },
        abilities: [
          {
            id: "nativeBrew-a1",
            kind: "static",
            staticKind: "intrinsic",
            text: "Brew — One Brew Fuel",
            keyword: { name: "brew", requirements: [{ kind: "name", value: "Brew Fuel", count }] },
          },
          {
            id: "nativeBrew-a2",
            kind: "card-resolution",
            text: "Pay the additional cost.",
            additionalCost,
            effect: { kind: "no-op" },
          },
        ],
      },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: { hand: [card], field: Array.from({ length: population }, () => ingredient) },
    },
    playerTwo: { id: "p2", champion: spiritOfFire },
  });
  const ids = game
    .player("p1")
    .cards(ingredient, { zone: "field" })
    .map((card) => card.objectId);
  const command: Command = {
    move: "activate-card",
    cardId: game.player("p1").card(card).objectId,
    activationMethod: "brew",
    brewIngredientIds: [ids[0]!],
  };
  const preview = (declaration: Command) =>
    previewGrandArchiveCardActivation(game.program, game.state, {
      playerId: game.player("p1").id,
      expectedStateVersion: game.state.stateVersion,
      command: declaration,
    });
  return { game, ids, command, preview };
}

describe("Brew payment sequencing", () => {
  it("cannot sacrifice the same ingredient again for an additional cost", () => {
    const { game, ids, command } = fixture({
      kind: "select-and-sacrifice",
      player: "controller",
      count: { kind: "exactly", amount: 1 },
      filter: { kind: "type", oneOf: ["ALLY"] },
    });
    const before = structuredClone(game.state);
    game.player("p1").expectFailure({ ...command, costSelections: [[ids[0]!]] });
    expect(game.state).toEqual(before);
  });
  it("can reserve an ingredient before sacrificing it, but cannot reserve it after sacrifice", () => {
    const { game, ids, command } = fixture({ kind: "pay-reserve", amount: 1 });
    const before = structuredClone(game.state);
    game
      .player("p1")
      .expectFailure({
        ...command,
        reservePayment: [{ kind: "reservable", objectId: ids[0]! }],
        costPaymentOrders: [{ path: [], order: [0, 1] }],
      });
    expect(game.state).toEqual(before);
    const result = game
      .player("p1")
      .execute({
        ...command,
        reservePayment: [{ kind: "reservable", objectId: ids[0]! }],
        costPaymentOrders: [{ path: [], order: [1, 0] }],
      });
    const relevant = result.events.filter(
      (event) =>
        (event.type === "object-state-changed" || event.type === "object-moved") &&
        event.objectId === ids[0],
    );
    expect(relevant).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "object-state-changed", state: "rested", value: true }),
        expect.objectContaining({ type: "object-moved", from: "field", to: "graveyard" }),
      ]),
    );
    expect(relevant.findIndex((event) => event.type === "object-state-changed")).toBeLessThan(
      relevant.findIndex((event) => event.type === "object-moved"),
    );
    expect(game.state.stack.at(-1)?.activationStates).toContain("brewed");
  });
});

describe("native Brew declarations", () => {
  it("offers a complete ingredient pool without enumerating subsets and validates each choice", () => {
    const { game, ids, command, preview } = fixture(undefined, 5, 12);
    const bare = { ...command, brewIngredientIds: undefined };
    const before = structuredClone(game.state);
    const choices = preview(bare);
    expect(choices).toMatchObject({
      status: "incomplete",
      paymentSteps: [{ kind: "brew-payment", minimum: 5, maximum: 5, candidateIds: ids }],
    });
    expect(
      listGrandArchiveCardActivationOrigins(game.program, game.state, game.player("p1").id),
    ).toContainEqual(
      expect.objectContaining({
        command: { move: "activate-card", cardId: command.cardId, activationMethod: "brew" },
      }),
    );
    const late = ids.slice(-5);
    const ready = preview({ ...command, brewIngredientIds: late });
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    expect(
      listGrandArchiveLegalCommands(game.program, game.state, game.player("p1").id).some(
        (entry) =>
          entry.command.move === "activate-card" &&
          JSON.stringify(entry.command.brewIngredientIds) === JSON.stringify(late),
      ),
    ).toBe(false);
    for (const ingredients of [
      [ids[0]!, ids[0]!, ...ids.slice(1, 4)],
      ids.slice(0, 4),
      [command.cardId, ...ids.slice(0, 4)],
    ]) {
      expect(preview({ ...command, brewIngredientIds: ingredients }).status).toBe("invalid");
      game.player("p1").expectFailure({ ...command, brewIngredientIds: ingredients });
    }
    expect(game.state).toEqual(before);
    game.player("p1").execute(ready.command);
    expect(game.state.stack.at(-1)?.activationStates).toContain("brewed");
    expect(late.every((id) => game.state.objects[id]!.zone === "graveyard")).toBe(true);
    expect(ids.slice(0, -5).every((id) => game.state.objects[id]!.zone === "field")).toBe(true);
  });
  it("updates ingredient and reserve availability in the chosen payment order", () => {
    const { game, ids, command, preview } = fixture({ kind: "pay-reserve", amount: 1 });
    const bare = { ...command, brewIngredientIds: undefined };
    expect(preview(bare)).toMatchObject({
      status: "incomplete",
      paymentSteps: [{ kind: "cost-order" }],
    });
    const reserveFirst: Command = { ...bare, costPaymentOrders: [{ path: [], order: [1, 0] }] };
    expect(preview(reserveFirst).paymentSteps.at(-1)).toMatchObject({
      kind: "reserve-payment",
      candidates: expect.arrayContaining([{ kind: "reservable", objectId: ids[0] }]),
    });
    const paidReserve: Command = {
      ...reserveFirst,
      reservePayment: [{ kind: "reservable", objectId: ids[0]! }],
    };
    expect(preview(paidReserve).paymentSteps.at(-1)).toMatchObject({
      kind: "brew-payment",
      candidateIds: ids,
    });
    expect(preview({ ...paidReserve, brewIngredientIds: [ids[0]!] }).status).toBe("ready");
    const brewFirst: Command = { ...command, costPaymentOrders: [{ path: [], order: [0, 1] }] };
    expect(preview(brewFirst).paymentSteps.at(-1)).toMatchObject({
      kind: "reserve-payment",
      candidates: [{ kind: "reservable", objectId: ids[1] }],
    });
    expect(
      preview({ ...brewFirst, reservePayment: [{ kind: "reservable", objectId: ids[0]! }] }).status,
    ).toBe("invalid");
    expect(game.state.objects[ids[0]!]!.zone).toBe("field");
  });
  it("excludes a sacrificed ingredient from an additional sacrifice and permits a different object", () => {
    const { game, ids, command, preview } = fixture({
      kind: "select-and-sacrifice",
      player: "controller",
      count: { kind: "exactly", amount: 1 },
      filter: { kind: "type", oneOf: ["ALLY"] },
    });
    const ordered: Command = { ...command, costPaymentOrders: [{ path: [], order: [0, 1] }] };
    expect(preview(ordered).paymentSteps.at(-1)).toMatchObject({
      kind: "cost-selection",
      candidateIds: [ids[1]],
    });
    expect(preview({ ...ordered, costSelections: [[ids[0]!]] }).status).toBe("invalid");
    const ready = preview({ ...ordered, costSelections: [[ids[1]!]] });
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    game.player("p1").execute(ready.command);
    expect(ids.every((id) => game.state.objects[id]!.zone === "graveyard")).toBe(true);
  });
});
