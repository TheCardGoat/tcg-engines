import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { mantleOfTheAbyss } from "./mantle-of-the-abyss.ts";
import { aliceTriflesRoyalty } from "../../RDO/champions/alice-trifles-royalty.ts";
import { crossroadsSpecter } from "../../DTR/allies/crossroads-specter.ts";
import { spiritOfFire } from "../../DOA/champions/spirit-of-fire.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { pawnPiece } from "../../PTM/tokens/pawn-piece.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

function fixture(bonus = true, materialize = false) {
  const game = GrandArchiveTestEngine.startFixture({
    definitions: [pawnPiece],
    phase: materialize ? "materialize" : "main",
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      lineage: bonus ? [aliceTriflesRoyalty] : [],
      zones: {
        "material-deck": [mantleOfTheAbyss],
        field: [crossroadsSpecter, woodlandSquirrels],
        hand: [crossroadsSpecter],
      },
    },
    playerTwo: { id: "p2", champion: spiritOfFire, zones: { field: [crossroadsSpecter] } },
  });
  const p = game.player("p1");
  return {
    game,
    p,
    source: p.card(mantleOfTheAbyss).objectId,
    fuel: p.card(crossroadsSpecter, { zone: "field" }).objectId,
  };
}

/** @covers 1ubrwubSQN-a1 */
describe("Mantle of the Abyss — sacrifice-based material-deck activation", () => {
  it("discovers the activation and requests only controlled field Specters before payment", () => {
    const { game, p, source, fuel } = fixture();
    const before = structuredClone(game.state);
    const command = { move: "activate-card", cardId: source } as const;
    expect(
      listGrandArchiveCardActivationOrigins(game.program, game.state, p.id).some(
        (origin) => origin.command.cardId === source,
      ),
    ).toBe(true);
    const preview = previewGrandArchiveCardActivation(game.program, game.state, {
      playerId: p.id,
      expectedStateVersion: game.state.stateVersion,
      command,
    });
    expect(preview.status).toBe("incomplete");
    expect(preview.paymentSteps.at(-1)).toMatchObject({
      kind: "cost-selection",
      candidateIds: [fuel],
      minimum: 1,
      maximum: 1,
    });
    const ready = previewGrandArchiveCardActivation(game.program, game.state, {
      playerId: p.id,
      expectedStateVersion: game.state.stateVersion,
      command: { ...command, costSelections: [[fuel]] },
    });
    expect(ready.status).toBe("ready");
    expect(game.state).toEqual(before);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    p.execute(ready.command);
    expect(game.state.objects[fuel]?.zone).toBe("graveyard");
  });
  it("pays the Specter sacrifice before activation and never asks again during resolution", () => {
    const { game, p, source, fuel } = fixture();
    p.execute({ move: "activate-card", cardId: source, costSelections: [[fuel]] });
    expect(game.state.objects[fuel]?.zone).toBe("graveyard");
    expect(game.state.stack.some((item) => item.kind === "card-activation")).toBe(true);
    const copy = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(current.state.decision).toBeNull();
      expect(current.state.stack).toHaveLength(0);
      expect(current.state.objects[source]?.zone).toBe("field");
      expect(current.state.objects[fuel]?.zone).toBe("graveyard");
    }
    expect(copy.state).toEqual(game.state);
  });
  it.each([true, false])(
    "ordinary materialization needs no Specter sacrifice, Alice=%s",
    (bonus) => {
      const { game, p, source, fuel } = fixture(bonus, true);
      p.execute({ move: "materialize", cardId: source });
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.objects[source]?.zone).toBe("field");
      expect(game.state.objects[fuel]?.zone).toBe("field");
    },
  );
  it("requires Alice for the special activation", () => {
    const { game, p, source, fuel } = fixture(false);
    const before = structuredClone(game.state);
    p.expectFailure({ move: "activate-card", cardId: source, costSelections: [[fuel]] });
    expect(game.state).toEqual(before);
  });
  it("rejects unpaid, wrong type, foreign, non-field and excessive sacrifices without mutation", () => {
    const { game, p, source, fuel } = fixture();
    const before = structuredClone(game.state);
    for (const ids of [
      [],
      [fuel, fuel],
      [p.card(woodlandSquirrels).objectId],
      [p.card(crossroadsSpecter, { zone: "hand" }).objectId],
      [game.player("p2").card(crossroadsSpecter).objectId],
    ]) {
      p.expectFailure({ move: "activate-card", cardId: source, costSelections: [ids] });
      expect(game.state).toEqual(before);
    }
    p.expectFailure({ move: "activate-card", cardId: source });
    expect(game.state).toEqual(before);
  });
});

import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { advanceToMain } from "../../../testing/decisions.ts";
import { rileTheAbyss } from "../../DTR/actions/rile-the-abyss.ts";

/** @covers 1ubrwubSQN-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const existing of [false, true])
      it(`${actor}: generate into memory, Alice=${bonus}, existing Rile=${existing}`, () => {
        const owner = {
          champion: lineageTestChampion(bonus ? "Alice" : "Other", 0),
          zones: {
            field: [mantleOfTheAbyss],
            hand: [
              woodlandSquirrels,
              woodlandSquirrels,
              woodlandSquirrels,
              ...(existing ? [rileTheAbyss] : []),
            ],
            "main-deck": [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
          },
        };
        const foe = {
          champion: lineageTestChampion("Opponent", 0),
          zones: { "main-deck": [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels] },
        };
        let game = GrandArchiveTestEngine.startFixture({
          definitions: [rileTheAbyss],
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          source = p.card(mantleOfTheAbyss).objectId;
        const originalIds = new Set(Object.keys(game.state.objects));
        const deck = [...game.state.zones[p.id]["main-deck"]];
        const payment = p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(mantleOfTheAbyss, "1ubrwubSQN-a2", {
            reservePayment: payment.slice(0, 2),
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
        if (!bonus) {
          expect(() =>
            p.activateAbility(mantleOfTheAbyss, "1ubrwubSQN-a2", { reservePayment: payment }),
          ).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        p.activateAbility(mantleOfTheAbyss, "1ubrwubSQN-a2", { reservePayment: payment });
        expect(game.state.objects[source]?.zone).toBe("banishment");
        expect(game.state.zones[p.id].memory).toHaveLength(3);
        expect(p.cards(rileTheAbyss, { zone: "memory" })).toHaveLength(0);
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            serializeGrandArchiveMatchSnapshot(game.state),
          ),
        );
        passEffectsStack(game);
        const generated = game.player(actor).card(rileTheAbyss, { zone: "memory" });
        expect(originalIds.has(generated.objectId)).toBe(false);
        expect(game.state.objects[generated.objectId]).toMatchObject({
          ownerId: p.id,
          controllerId: p.id,
          zone: "memory",
          isToken: false,
        });
        expect(game.state.zones[p.id].memory).toHaveLength(4);
        expect(game.player(actor).cards(rileTheAbyss, { zone: "hand" })).toHaveLength(
          existing ? 1 : 0,
        );
        expect(game.state.zones[p.id]["main-deck"]).toEqual(deck);
        expect(game.state.stack).toHaveLength(0);
        expect(game.state.decision).toBeNull();
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            serializeGrandArchiveMatchSnapshot(game.state),
          ),
        );
        advanceToMain(game, actor, game.state.turn.number);
        expect(game.state.objects[generated.objectId]).toMatchObject({
          ownerId: p.id,
          controllerId: p.id,
          zone: "hand",
          isToken: false,
        });
        expect(game.player(actor).cards(rileTheAbyss, { zone: "hand" })).toHaveLength(
          existing ? 2 : 1,
        );
        expect(game.state.objects[source]?.zone).toBe("banishment");
      });
