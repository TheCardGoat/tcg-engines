import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { automatonDrone } from "../../ALC/tokens/automaton-drone.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { sinonBabeliasCompanion } from "./sinon-babelias-companion.ts";

/** @covers GhxADim7Kf-a1 */
for (const actor of ["p1", "p2"])
  it(`${actor}: progresses through each Cascade and retains its base power`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(sinonBabeliasCompanion, false, "activation-discount"),
    );
    const deck = Array.from({ length: 10 }, () => woodlandSquirrels);
    const owner = {
      champion,
      zones: {
        field: [
          sinonBabeliasCompanion,
          automatonDrone,
          woodlandSquirrels,
          ...Array.from({ length: 4 }, () => powercell),
        ],
        "main-deck": deck,
      },
    };
    const foe = { champion, zones: { field: [automatonDrone, powercell], "main-deck": deck } };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    let p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      source = p.card(sinonBabeliasCompanion),
      drone = p.card(automatonDrone),
      ordinary = p.card(woodlandSquirrels, { zone: "field" }),
      enemy = q.card(automatonDrone),
      cells = p.cards(powercell, { zone: "field" });
    const power = () =>
      deriveGrandArchiveNumericProperty(game.state.objects[source.objectId]!, "power", {
        program: game.program,
        state: game.state,
        controllerId: game.player(actor).id,
        bindings: {},
      });
    const before = structuredClone(game.state);
    for (const ids of [[], [source.objectId], [ordinary.objectId], [q.card(powercell).objectId]]) {
      expect(() => p.activateAbility(source, "GhxADim7Kf-a1", { costSelections: [ids] })).toThrow();
      expect(game.state).toEqual(before);
    }
    for (let n = 1; n <= 3; n++) {
      const top = p.zone("main-deck")[0]!;
      p.activateAbility(source, "GhxADim7Kf-a1", { costSelections: [[cells[n - 1]!.objectId]] });
      expect(game.state.objects[cells[n - 1]!.objectId]?.zone).not.toBe("field");
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      expect(game.state.objects[source.objectId]!.cascadeCounts["GhxADim7Kf-a1"]).toBe(n);
      if (n === 1) expect(game.state.objects[top.objectId]!.zone).toBe("main-deck");
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      if (n === 1) expect(game.state.objects[top.objectId]!.zone).toBe("hand");
      expect(game.state.objects[source.objectId]!.counters.buff ?? 0).toBe(n >= 2 ? 1 : 0);
      expect(game.state.objects[drone.objectId]!.counters.buff ?? 0).toBe(n >= 2 ? 1 : 0);
      expect(game.state.objects[ordinary.objectId]!.counters.buff ?? 0).toBe(0);
      expect(game.state.objects[enemy.objectId]!.counters.buff ?? 0).toBe(0);
      expect(power()).toBe(n === 1 ? 0 : n === 2 ? 1 : 5);
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(n !== 3);
      if (n < 3) advanceToMain(game, actor, game.state.turn.number);
    }
    const exhausted = game.state;
    expect(() =>
      p.activateAbility(source, "GhxADim7Kf-a1", { costSelections: [[cells[3]!.objectId]] }),
    ).toThrow(/no legal cascade mode/i);
    expect(game.state).toEqual(exhausted);
    advanceToMain(game, actor, game.state.turn.number);
    expect(power()).toBe(5);
  });
