import { describe, expect, it } from "vitest";
import { fireball, spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import type {
  GrandArchiveAbilityCost,
  GrandArchiveCard,
  GrandArchiveExecutableAbility,
} from "@tcg/grand-archive-types";
import type { GrandArchiveCommand } from "./commands.ts";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  previewGrandArchiveCardActivation,
  listGrandArchiveCardActivationOrigins,
} from "./card-activation-preview.ts";

type Command = Extract<GrandArchiveCommand, { move: "activate-card" }>;
function fixture(
  additionalCost?: GrandArchiveAbilityCost,
  amount = 1,
  maximum = 1,
  ephemerate = false,
) {
  if (fireball.layout.kind !== "single-faced") throw new Error("Expected face");
  const card: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...fireball,
    canonicalId: "kindle-preview",
    slug: "kindle-preview",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "kindle-preview:face:default",
        catalogId: "kindle-preview",
        name: "Kindle preview",
        cost: { kind: "reserve", amount: ephemerate ? 99 : amount },
        abilities: [
          {
            id: "kindlePreview-a1",
            kind: "static",
            staticKind: "intrinsic",
            text: "Kindle",
            keyword: { name: "kindle", value: maximum },
          },
          ...(ephemerate
            ? [
                {
                  id: "kindlePreview-a2" as const,
                  kind: "static" as const,
                  staticKind: "intrinsic" as const,
                  text: "Ephemerate",
                  keyword: {
                    name: "ephemerate" as const,
                    cost: { kind: "pay-reserve" as const, amount },
                  },
                },
              ]
            : []),
          {
            id: "kindlePreview-a3",
            kind: "card-resolution",
            text: "Pay additional costs.",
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
      zones: {
        hand: [...(ephemerate ? [] : [card]), fireball, woodlandSquirrels, woodlandSquirrels],
        graveyard: [
          ...(ephemerate ? [card] : []),
          ...Array.from({ length: 12 }, () => fireball),
          woodlandSquirrels,
        ],
      },
    },
    playerTwo: { id: "p2", champion: spiritOfFire, zones: { graveyard: [fireball] } },
  });
  const command: Command = {
    move: "activate-card",
    cardId: game.player("p1").card(card).objectId,
    ...(ephemerate ? { activationMethod: "ephemerate" } : {}),
  };
  const handFire = game.player("p1").card(fireball, { zone: "hand" }).objectId;
  const graveFire = game
    .player("p1")
    .cards(fireball, { zone: "graveyard" })
    .map((ref) => ref.objectId);
  const nonFire = game.player("p1").card(woodlandSquirrels, { zone: "graveyard" }).objectId;
  const foreign = game.player("p2").card(fireball, { zone: "graveyard" }).objectId;
  const reserve = game
    .player("p1")
    .cards(woodlandSquirrels, { zone: "hand" })
    .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
  const preview = (declaration: Command) =>
    previewGrandArchiveCardActivation(game.program, game.state, {
      playerId: game.player("p1").id,
      expectedStateVersion: game.state.stateVersion,
      command: declaration,
    });
  return { game, command, handFire, graveFire, nonFire, foreign, reserve, preview };
}

describe("Kindle payment sequencing", () => {
  it("can discard a Fire card as an additional cost before using that card to pay with Kindle", () => {
    const { game, command, handFire } = fixture({
      kind: "select-and-move",
      player: "controller",
      from: "hand",
      to: "graveyard",
      count: { kind: "exactly", amount: 1 },
    });
    const full: Command = {
      ...command,
      costSelections: [[handFire]],
      kindleCardIds: [handFire],
      costPaymentOrders: [{ path: [], order: [1, 0] }],
    };
    const before = structuredClone(game.state);
    game.player("p1").expectFailure({ ...full, costPaymentOrders: [{ path: [], order: [0, 1] }] });
    expect(game.state).toEqual(before);
    const result = game.player("p1").execute(full);
    expect(
      result.events
        .filter((event) => event.type === "object-moved" && event.objectId === handFire)
        .map((event) => (event.type === "object-moved" ? [event.from, event.to] : [])),
    ).toEqual([
      ["hand", "graveyard"],
      ["graveyard", "banishment"],
    ]);
    expect(game.state.objects[handFire]!.zone).toBe("banishment");
  });
});

describe("native Kindle payment previews", () => {
  it.each([false, true])(
    "pays with late graveyard identities for Ephemerate=%s without using the printed alternative's cost",
    (ephemerate) => {
      const { game, command, graveFire, nonFire, foreign, preview } = fixture(
        undefined,
        5,
        5,
        ephemerate,
      );
      const before = structuredClone(game.state);
      expect(preview(command)).toMatchObject({
        status: "incomplete",
        paymentSteps: [{ kind: "kindle-payment", minimum: 0, maximum: 5, candidateIds: graveFire }],
      });
      for (const ids of [
        [graveFire[0]!, graveFire[0]!],
        [nonFire],
        [foreign],
        [command.cardId],
        graveFire.slice(0, 6),
      ]) {
        expect(preview({ ...command, kindleCardIds: ids }).status).toBe("invalid");
        game.player("p1").expectFailure({ ...command, kindleCardIds: ids });
      }
      expect(game.state).toEqual(before);
      expect(
        listGrandArchiveCardActivationOrigins(game.program, game.state, game.player("p1").id).some(
          (origin) => origin.command.cardId === command.cardId,
        ),
      ).toBe(true);
      expect(
        listGrandArchiveCardActivationOrigins(game.program, game.state, game.player("p2").id).some(
          (origin) => origin.command.cardId === command.cardId,
        ),
      ).toBe(false);
      const selected = graveFire.slice(-5);
      const ready = preview({ ...command, kindleCardIds: selected });
      if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
      game.player("p1").execute(ready.command);
      expect(
        listGrandArchiveCardActivationOrigins(game.program, game.state, game.player("p1").id).some(
          (origin) => origin.command.cardId === command.cardId,
        ),
      ).toBe(false);
      expect(selected.every((id) => game.state.objects[id]!.zone === "banishment")).toBe(true);
      expect(
        graveFire.slice(0, -5).every((id) => game.state.objects[id]!.zone === "graveyard"),
      ).toBe(true);
      expect(game.state.stack.at(-1)?.activationPayment).toEqual(
        expect.arrayContaining(selected.map((objectId) => expect.objectContaining({ objectId }))),
      );
    },
  );
  it("allows declining Kindle or mixing it with reserve, without overpaying the actual cost", () => {
    const { game, command, graveFire, reserve, preview } = fixture(undefined, 2, 5);
    expect(preview(command).paymentSteps[0]).toMatchObject({ kind: "kindle-payment", maximum: 2 });
    const declined = preview({ ...command, kindleCardIds: [] });
    expect(declined).toMatchObject({
      status: "incomplete",
      paymentSteps: [{ kind: "kindle-payment" }, { kind: "reserve-payment", amount: 2 }],
    });
    expect(preview({ ...command, kindleCardIds: [], reservePayment: reserve }).status).toBe(
      "ready",
    );
    const mixed = preview({
      ...command,
      kindleCardIds: [graveFire[11]!],
      reservePayment: [reserve[0]!],
    });
    if (mixed.status !== "ready") throw new Error(JSON.stringify(mixed));
    expect(preview({ ...command, kindleCardIds: graveFire.slice(0, 3) }).status).toBe("invalid");
    game.player("p1").execute(mixed.command);
    expect(game.state.objects[graveFire[11]!]!.zone).toBe("banishment");
    expect(game.state.objects[reserve[0]!.cardId]!.zone).toBe("memory");
    expect(game.state.objects[reserve[1]!.cardId]!.zone).toBe("hand");
  });
  it("shows a newly discarded Fire card in the later Kindle payment and excludes it in the reverse order", () => {
    const { game, command, handFire, preview } = fixture({
      kind: "select-and-move",
      player: "controller",
      from: "hand",
      to: "graveyard",
      count: { kind: "exactly", amount: 1 },
    });
    const before = structuredClone(game.state);
    const discarded: Command = {
      ...command,
      costPaymentOrders: [{ path: [], order: [1, 0] }],
      costSelections: [[handFire]],
    };
    expect(preview(discarded).paymentSteps.at(-1)).toMatchObject({
      kind: "kindle-payment",
      candidateIds: expect.arrayContaining([handFire]),
    });
    const ready = preview({ ...discarded, kindleCardIds: [handFire] });
    expect(ready.status).toBe("ready");
    const reversed = preview({ ...discarded, costPaymentOrders: [{ path: [], order: [0, 1] }] });
    const kindle = reversed.paymentSteps.find((step) => step.kind === "kindle-payment");
    if (!kindle || kindle.kind !== "kindle-payment") throw new Error("Expected Kindle step");
    expect(kindle.candidateIds).not.toContain(handFire);
    expect(game.state).toEqual(before);
  });
});
