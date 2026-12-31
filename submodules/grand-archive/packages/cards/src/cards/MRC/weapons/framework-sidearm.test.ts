import { describe, expect, it } from "vitest";
import { frameworkSidearm } from "./framework-sidearm.ts";
import { proveGunMustBeLoaded } from "../../../testing/gun-loaded.ts";
/** @covers p4lgdlx7md-a1 */
describe("Framework Sidearm — Gun", () => {
  proveGunMustBeLoaded(frameworkSidearm);
});

import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
} from "@tcg/grand-archive-engine/simulator";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack, advanceToMain } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

function fixture(actor = "p1", matching = true, materialize = false) {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(frameworkSidearm, matching, "activation-discount"),
  );
  const player = (id: string) => ({
    id,
    champion,
    zones: {
      "material-deck": [frameworkSidearm],
      hand: Array.from({ length: 5 }, () => woodlandSquirrels),
      "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    phase: materialize ? "materialize" : "main",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  const p = game.player(actor),
    source = p.card(frameworkSidearm);
  const fuel = p.cards(woodlandSquirrels, { zone: "hand" }).map((c) => c.objectId);
  const pay = (ids: typeof fuel) => ids.map((cardId) => ({ kind: "card" as const, cardId }));
  return { game, p, source, fuel, pay };
}
/** @covers p4lgdlx7md-a2 */
describe("Framework Sidearm — reserve-paid material-deck activation", () => {
  for (const actor of ["p1", "p2"])
    it(`${actor}: discovers, previews, and pays three before entry, including restoration`, () => {
      const { game, p, source, fuel, pay } = fixture(actor);
      const command = { move: "activate-card", cardId: source.objectId } as const;
      const before = structuredClone(game.state);
      expect(
        listGrandArchiveCardActivationOrigins(game.program, game.state, p.id).some(
          (o) => o.command.cardId === source.objectId,
        ),
      ).toBe(true);
      const preview = previewGrandArchiveCardActivation(game.program, game.state, {
        playerId: p.id,
        expectedStateVersion: game.state.stateVersion,
        command,
      });
      expect(preview.status, JSON.stringify(preview)).toBe("incomplete");
      const paid = { ...command, reservePayment: pay(fuel.slice(1, 4)) };
      const ready = previewGrandArchiveCardActivation(game.program, game.state, {
        playerId: p.id,
        expectedStateVersion: game.state.stateVersion,
        command: paid,
      });
      expect(ready.status, JSON.stringify(ready)).toBe("ready");
      expect(game.state).toEqual(before);
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        current.player(actor).execute(paid);
        expect(current.state.objects[source.objectId]?.zone).toBe("effects-stack");
        for (const id of fuel.slice(1, 4)) expect(current.state.objects[id]?.zone).toBe("memory");
        expect(current.state.objects[fuel[0]!]!.zone).toBe("hand");
        passEffectsStack(current);
        expect(current.state.objects[source.objectId]?.zone).toBe("field");
        expect(current.state.decision).toBeNull();
      }
      expect(copy.state).toEqual(game.state);
    });
  it("rejects missing, short, excessive, duplicate and foreign payment without mutation", () => {
    const { game, p, source, fuel, pay } = fixture();
    const before = structuredClone(game.state);
    for (const ids of [
      [],
      fuel.slice(0, 2),
      fuel.slice(0, 4),
      [fuel[0]!, fuel[0]!, fuel[1]!],
      [
        fuel[0]!,
        fuel[1]!,
        game.player("p2").cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId,
      ],
    ]) {
      expect(() => p.activate(source, { reservePayment: pay(ids) })).toThrow();
      expect(game.state).toEqual(before);
    }
    p.activate(source, { reservePayment: pay(fuel.slice(0, 3)) });
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]?.zone).toBe("field");
  });
  it("does not grant activation without matching class", () => {
    const { game, p, source, fuel, pay } = fixture("p1", false),
      before = structuredClone(game.state);
    expect(() => p.activate(source, { reservePayment: pay(fuel.slice(0, 3)) })).toThrow();
    expect(game.state).toEqual(before);
  });
  for (const matching of [false, true])
    it(`ordinary materialization pays zero with class=${matching}`, () => {
      const { game, p, source, fuel } = fixture("p1", matching, true);
      p.execute({ move: "materialize", cardId: source.objectId });
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]?.zone).toBe("field");
      for (const id of fuel) expect(game.state.objects[id]?.zone).toBe("hand");
    });
  it("does not override slow timing on the opposing turn or source ownership", () => {
    const { game, p, source, fuel, pay } = fixture();
    advanceToMain(game, "p2");
    game.player("p2").pass();
    const before = structuredClone(game.state);
    expect(() => p.activate(source, { reservePayment: pay(fuel.slice(0, 3)) })).toThrow();
    expect(game.state).toEqual(before);
    expect(() =>
      p.activate(game.player("p2").card(frameworkSidearm), {
        reservePayment: pay(fuel.slice(0, 3)),
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
  });
});
