import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
} from "@tcg/grand-archive-engine/simulator";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { mercenarysBlade } from "./mercenarys-blade.ts";
import { elucidatePlans } from "../../RDO/actions/elucidate-plans.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

function fixture(actor = "p1", matching = true, materialize = false) {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(mercenarysBlade, matching, "activation-discount"),
  );
  const player = (id: string) => ({
    id,
    champion,
    zones: {
      "material-deck": [mercenarysBlade, mercenarysBlade, mercenarysBlade],
      hand: [elucidatePlans, woodlandSquirrels, woodlandSquirrels],
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    phase: materialize ? "materialize" : "main",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  const p = game.player(actor),
    source = p.cards(mercenarysBlade, { zone: "material-deck" })[0]!;
  return { game, p, source, champion };
}
function prepare(game: GrandArchiveTestEngine, actor: string) {
  const p = game.player(actor);
  p.activate(elucidatePlans, {
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  passEffectsStack(game);
}
/** @covers k0xhi5jnsl-a1 */
describe("Mercenary's Blade — preparation payment grants material-deck activation", () => {
  for (const actor of ["p1", "p2"])
    it(`${actor}: discovers and pays exactly one counter before resolution, including restored execution`, () => {
      const { game, p, source, champion } = fixture(actor);
      prepare(game, actor);
      const hero = p.card(champion).objectId;
      expect(game.state.objects[hero]!.counters.preparation).toBe(2);
      const command = { move: "activate-card", cardId: source.objectId } as const;
      expect(
        listGrandArchiveCardActivationOrigins(game.program, game.state, p.id).some(
          (o) => o.command.cardId === source.objectId,
        ),
      ).toBe(true);
      const before = structuredClone(game.state);
      const ready = previewGrandArchiveCardActivation(game.program, game.state, {
        playerId: p.id,
        expectedStateVersion: game.state.stateVersion,
        command,
      });
      expect(ready.status, JSON.stringify(ready)).toBe("ready");
      expect(ready.steps).toEqual([]);
      expect(game.state).toEqual(before);
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        current.player(actor).execute(command);
        expect(current.state.objects[hero]!.counters.preparation).toBe(1);
        expect(current.state.objects[source.objectId]?.zone).toBe("effects-stack");
        passEffectsStack(current);
        expect(current.state.decision).toBeNull();
        expect(current.state.objects[source.objectId]?.zone).toBe("field");
        // Spending the second counter permits one more activation, never a third.
        const second = current.player(actor).cards(mercenarysBlade, { zone: "material-deck" })[0]!;
        current.player(actor).activate(second);
        passEffectsStack(current);
        expect(current.state.objects[hero]!.counters.preparation ?? 0).toBe(0);
        const last = current.player(actor).cards(mercenarysBlade, { zone: "material-deck" })[0]!;
        const exhausted = structuredClone(current.state);
        expect(() => current.player(actor).activate(last)).toThrow();
        expect(current.state).toEqual(exhausted);
      }
      expect(copy.state).toEqual(game.state);
    });
  it.each([false, true])(
    "ordinary materialization spends no preparation and asks for no targets, class=%s",
    (matching) => {
      const { game, p, source } = fixture("p1", matching, true);
      p.execute({ move: "materialize", cardId: source.objectId });
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.objects[source.objectId]?.zone).toBe("field");
    },
  );
  it("requires class bonus even with enough counters", () => {
    const { game, p, source, champion } = fixture("p1", false);
    prepare(game, "p1");
    expect(game.state.objects[p.card(champion).objectId]!.counters.preparation).toBe(2);
    const before = structuredClone(game.state);
    expect(() => p.activate(source)).toThrow();
    expect(game.state).toEqual(before);
  });
  it("cannot pay with an opponent's preparation counters or activate the opponent's weapon", () => {
    const { game, p, source } = fixture();
    prepare(game, "p1");
    p.pass();
    const q = game.player("p2"),
      foreign = q.cards(mercenarysBlade, { zone: "material-deck" })[0]!;
    const before = structuredClone(game.state);
    expect(() => q.activate(foreign)).toThrow();
    expect(game.state).toEqual(before);
    expect(() => q.activate(source)).toThrow();
    expect(game.state).toEqual(before);
  });
});
