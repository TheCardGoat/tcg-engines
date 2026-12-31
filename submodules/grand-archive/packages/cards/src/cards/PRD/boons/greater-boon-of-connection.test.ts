import { describe } from "vitest";
import { greaterBoonOfConnection } from "./greater-boon-of-connection.ts";

import { proveLevelLockedBoon } from "../../../testing/level-locked-boon.ts";
/** @covers wc8IEEJUBL-a1 */
describe("Greater Boon of Connection — Level Locked", () => {
  proveLevelLockedBoon({ card: greaterBoonOfConnection, threshold: 2 });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  deriveGrandArchiveNumericProperty,
  type GrandArchivePantheonPlayerSetup,
} from "@tcg/grand-archive-engine/runtime";
import {
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { aquatechShield } from "../items/aquatech-shield.ts";
import { lesserBoonOfApollo } from "../../PP1/boons/lesser-boon-of-apollo.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";

/** @covers wc8IEEJUBL-a2 @covers wc8IEEJUBL-a3 */
for (const actor of ["p1", "p2"])
  it(`${actor}: sacrifice an Ally Link object and increase the cost after each activation`, () => {
    const champions = [0, 1, 2].map((level) => {
      const base = enableAllTestElements(lineageTestChampion("Connection Fixture", level));
      return {
        ...base,
        layout: {
          kind: "single-faced" as const,
          face: { ...requireSingleFace(base), cost: { kind: "memory" as const, amount: 0 } },
        },
      };
    });
    const champion = champions[0]!;
    const setup = (id: string): GrandArchivePantheonPlayerSetup => ({
      id,
      name: id,
      startingChampionDefinitionId: champion.canonicalId,
      mainDeck: [
        { definitionId: woodlandSquirrels.canonicalId, count: 28 },
        { definitionId: aquatechShield.canonicalId, count: 6 },
        { definitionId: giantTortoise.canonicalId, count: 6 },
      ],
      materialDeck: champions.map((c) => ({ definitionId: c.canonicalId, count: 1 })),
      pantheon: {
        lesserBoonDefinitionId: lesserBoonOfApollo.canonicalId,
        greaterBoonDefinitionId: greaterBoonOfConnection.canonicalId,
        barrierDefinitionId: pantheonBarrier.canonicalId,
      },
    });
    let game = GrandArchiveTestEngine.start(
      [
        ...champions,
        greaterBoonOfConnection,
        lesserBoonOfApollo,
        pantheonBarrier,
        woodlandSquirrels,
        aquatechShield,
        giantTortoise,
      ],
      {
        mode: "pantheon",
        firstPlayerId: actor,
        randomSeed: 43,
        players: [setup("p1"), setup("p2"), setup("p3")],
      },
      { validateDeckConstruction: false, skipPregameForTests: true },
    );
    let p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1");
    for (const next of champions.slice(1)) {
      for (let step = 0; step < 128; step++) {
        const wait = game.waitState();
        if (wait.kind === "materialization-choice" && wait.playerId === p.id) break;
        if (wait.kind === "materialization-choice")
          game.player(wait.playerId).execute({ move: "skip-materialization" });
        else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
        else throw new Error(`Unexpected ${wait.kind} before materialization`);
      }
      p.materialize(next);
      passEffectsStack(game);
      advanceToMain(game, actor);
    }
    const pay = (n: number) =>
      game
        .player(actor)
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, n)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    for (
      let turn = 0;
      turn < 20 &&
      (p.cards(woodlandSquirrels, { zone: "hand" }).length < 3 ||
        p.cards(giantTortoise, { zone: "hand" }).length === 0);
      turn++
    )
      advanceToMain(game, actor, game.state.turn.number);
    expect(p.cards(woodlandSquirrels, { zone: "hand" }).length).toBeGreaterThanOrEqual(3);
    const source = p.card(greaterBoonOfConnection, { zone: "pantheon" });
    p.execute({ move: "bestow-boon", cardId: source.objectId, reservePayment: pay(3) });
    passEffectsStack(game);
    for (
      let turn = 0;
      turn < 20 &&
      (p.cards(woodlandSquirrels, { zone: "hand" }).length < 4 ||
        p.cards(aquatechShield, { zone: "hand" }).length === 0 ||
        p.cards(giantTortoise, { zone: "hand" }).length === 0);
      turn++
    )
      advanceToMain(game, actor, game.state.turn.number);
    const host = p.card(giantTortoise, { zone: "hand" });
    p.activate(host, { reservePayment: pay(4) });
    passEffectsStack(game);
    const power = () =>
      deriveGrandArchiveNumericProperty(game.state.objects[host.objectId]!, "power", {
        program: game.program,
        state: game.state,
        controllerId: game.player(actor).id,
        bindings: {},
      });
    expect(power()).toBe(1);
    let spare: ReturnType<typeof p.card> | undefined;
    for (let n = 0; n < 3; n++) {
      for (
        let turn = 0;
        turn < 20 &&
        (p.cards(woodlandSquirrels, { zone: "hand" }).length < 3 ||
          p.cards(aquatechShield, { zone: "hand" }).length === 0);
        turn++
      )
        advanceToMain(game, actor, game.state.turn.number);
      let shield = spare;
      if (!shield) {
        shield = p.cards(aquatechShield, { zone: "hand" })[0]!;
        p.activate(shield, {
          reservePayment: pay(3),
          targets: { "intrinsic-link-target": [host.objectId] },
        });
        passEffectsStack(game);
      }
      spare = undefined;
      expect(power()).toBe(2);
      if (n === 0) {
        for (
          let turn = 0;
          turn < 20 &&
          (p.cards(woodlandSquirrels, { zone: "hand" }).length < 3 ||
            p.cards(aquatechShield, { zone: "hand" }).length === 0);
          turn++
        )
          advanceToMain(game, actor, game.state.turn.number);
        spare = p.cards(aquatechShield, { zone: "hand" })[0]!;
        p.activate(spare, {
          reservePayment: pay(3),
          targets: { "intrinsic-link-target": [host.objectId] },
        });
        passEffectsStack(game);
        expect(power()).toBe(3);
      }
      const price = 2 + n;
      for (
        let turn = 0;
        turn < 20 && p.cards(woodlandSquirrels, { zone: "hand" }).length < price;
        turn++
      )
        advanceToMain(game, actor, game.state.turn.number);
      const before = structuredClone(game.state),
        top = p.zone("main-deck")[0]!;
      expect(() =>
        p.activateAbility(source, "wc8IEEJUBL-a3", {
          reservePayment: pay(price),
          costSelections: [[host.objectId]],
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
      expect(() =>
        p.activateAbility(source, "wc8IEEJUBL-a3", {
          reservePayment: pay(price - 1),
          costSelections: [[shield.objectId]],
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
      p.activateAbility(source, "wc8IEEJUBL-a3", {
        reservePayment: pay(price),
        costSelections: [[shield.objectId]],
      });
      expect(game.state.objects[shield.objectId]!.zone).toBe("graveyard");
      expect(power()).toBe(n === 0 ? 2 : 1);
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      expect(game.state.objects[top.objectId]!.zone).toBe("memory");
    }
  });
