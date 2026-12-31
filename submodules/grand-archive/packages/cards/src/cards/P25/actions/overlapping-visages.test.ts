import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { overlappingVisages } from "./overlapping-visages.ts";
import { spiritOfWater } from "../../DOA/champions/spirit-of-water.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { merlinSurrealFigment } from "../../PTM/allies/merlin-surreal-figment.ts";
import { lostBeing } from "../../PTM/tokens/lost-being.ts";
import { aquatechShield } from "../../PRD/items/aquatech-shield.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";

function fixture(empty: "p1" | "p2" | "both" | undefined = undefined, shield = false) {
  const field = [woodlandSquirrels, giantTortoise, merlinSurrealFigment];
  return GrandArchiveTestEngine.startFixture({
    definitions: [lostBeing],
    playerOne: {
      id: "p1",
      champion: spiritOfWater,
      zones: {
        field: empty === "p1" || empty === "both" ? [] : field,
        hand: [
          overlappingVisages,
          overlappingVisages,
          ...(shield ? [aquatechShield] : []),
          ...Array.from({ length: 11 }, () => woodlandSquirrels),
        ],
      },
    },
    playerTwo: {
      id: "p2",
      champion: spiritOfWater,
      zones: {
        field: empty === "p2" || empty === "both" ? [] : field,
      },
    },
  });
}
function activate(game: GrandArchiveTestEngine) {
  const p = game.player("p1");
  p.activate(p.cards(overlappingVisages, { zone: "hand" })[0]!, {
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 4)
      .map((card) => ({ kind: "card", cardId: card.objectId })),
  });
  passEffectsStack(game);
}
function finish(game: GrandArchiveTestEngine, p1: string, p2: string) {
  for (let i = 0; i < 2 && game.state.decision; i++) {
    const decision = game.state.decision;
    expect(decision.kind).toBe("resolve-effect-choice");
    answerDecision(game, "resolve-effect-choice", [
      decision.playerId === game.player("p1").id ? p1 : p2,
    ]);
    passEffectsStack(game);
  }
  expect(game.state.decision).toBeNull();
  expect(game.state.stack).toHaveLength(0);
}
function summoned(game: GrandArchiveTestEngine) {
  return Object.values(game.state.objects).filter(
    (object) => object.definitionId === lostBeing.canonicalId && object.zone === "field",
  );
}

/** @covers PYAnl70edq-a1 */
describe("Overlapping Visages — actual sacrifices in this resolution", () => {
  for (const first of [false, true])
    for (const second of [false, true]) {
      it(`requires both kinds among the chosen allies, p1 Distortion=${first}, p2 Distortion=${second}`, () => {
        const game = fixture();
        const p1 = game
          .player("p1")
          .card(first ? merlinSurrealFigment : woodlandSquirrels, { zone: "field" }).objectId;
        const p2 = game
          .player("p2")
          .card(second ? merlinSurrealFigment : woodlandSquirrels, { zone: "field" }).objectId;
        activate(game);
        expect(game.state.objects[p1]?.zone).toBe("field");
        expect(game.state.objects[p2]?.zone).toBe("field");
        const copy = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
        for (const current of [game, copy]) {
          finish(current, p1, p2);
          expect(current.state.objects[p1]?.zone).toBe("graveyard");
          expect(current.state.objects[p2]?.zone).toBe("graveyard");
          expect(summoned(current)).toHaveLength(first !== second ? 1 : 0);
          if (first !== second)
            expect(summoned(current)[0]?.controllerId).toBe(current.player("p1").id);
        }
        expect(copy.state).toEqual(game.state);
      });
    }
  it.each(["p1", "p2", "both"] as const)("does not summon when %s has no ally", (empty) => {
    const game = fixture(empty);
    const chosen = (id: string) =>
      game.player(id).cards(merlinSurrealFigment)[0]?.objectId ?? "unused";
    const p1 = chosen("p1"),
      p2 = chosen("p2");
    activate(game);
    finish(game, p1, p2);
    expect(summoned(game)).toHaveLength(0);
  });
  it("rejects an opponent's choice, non-allies, hand cards, omissions and repeats atomically", () => {
    const game = fixture();
    activate(game);
    const d = game.state.decision;
    if (d?.kind !== "resolve-effect-choice") throw new Error("Expected sacrifice choice");
    const actor = game.player(d.playerId),
      other = game.player(d.playerId === game.player("p1").id ? "p2" : "p1");
    const ally = actor.card(woodlandSquirrels, { zone: "field" }).objectId;
    const before = structuredClone(game.state);
    for (const ids of [
      [],
      [ally, ally],
      [other.card(woodlandSquirrels, { zone: "field" }).objectId],
      [actor.card(spiritOfWater).objectId],
      [game.player("p1").cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId],
    ]) {
      expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
      expect(game.state).toEqual(before);
    }
    other.expectFailure({
      move: "answer-decision",
      decisionId: d.id,
      stateVersion: d.stateVersion,
      answer: [ally],
    });
    expect(game.state).toEqual(before);
    finish(
      game,
      game.player("p1").card(woodlandSquirrels, { zone: "field" }).objectId,
      game.player("p2").card(merlinSurrealFigment).objectId,
    );
    expect(summoned(game)).toHaveLength(1);
  });
  it("does not reuse a Distortion sacrifice from an earlier resolution", () => {
    const game = fixture();
    activate(game);
    finish(
      game,
      game.player("p1").card(merlinSurrealFigment).objectId,
      game.player("p2").card(woodlandSquirrels, { zone: "field" }).objectId,
    );
    expect(summoned(game)).toHaveLength(1);
    activate(game);
    finish(
      game,
      game.player("p1").card(woodlandSquirrels, { zone: "field" }).objectId,
      game.player("p2").card(giantTortoise).objectId,
    );
    expect(summoned(game)).toHaveLength(1);
  });
  it("preserves both players' sacrifices when restored between their choices", () => {
    const game = fixture();
    const p1 = game.player("p1").card(merlinSurrealFigment).objectId;
    const p2 = game.player("p2").card(woodlandSquirrels, { zone: "field" }).objectId;
    activate(game);
    const first = game.state.decision;
    if (first?.kind !== "resolve-effect-choice") throw new Error("Expected first choice");
    const firstId = first.playerId === game.player("p1").id ? p1 : p2;
    answerDecision(game, "resolve-effect-choice", [firstId]);
    expect(game.state.decision?.kind).toBe("resolve-effect-choice");
    const copy = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    for (const current of [game, copy]) {
      finish(current, p1, p2);
      expect(summoned(current)).toHaveLength(1);
      expect(current.state.objects[p1]?.zone).toBe("graveyard");
      expect(current.state.objects[p2]?.zone).toBe("graveyard");
    }
    expect(copy.state).toEqual(game.state);
  });
  it("uses the actually sacrificed Link Shield's characteristics instead of the protected Distortion", () => {
    const game = fixture(undefined, true),
      p = game.player("p1");
    const host = p.card(merlinSurrealFigment).objectId,
      shield = p.card(aquatechShield).objectId;
    p.activate(aquatechShield, {
      targets: { "intrinsic-link-target": [host] },
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, 3)
        .map((card) => ({ kind: "card", cardId: card.objectId })),
    });
    passEffectsStack(game);
    expect(game.state.objects[shield]?.zone).toBe("field");
    activate(game);
    finish(game, host, game.player("p2").card(woodlandSquirrels, { zone: "field" }).objectId);
    expect(game.state.objects[host]?.zone).toBe("field");
    expect(game.state.objects[shield]?.zone).toBe("graveyard");
    expect(summoned(game)).toHaveLength(0);
  });
});
