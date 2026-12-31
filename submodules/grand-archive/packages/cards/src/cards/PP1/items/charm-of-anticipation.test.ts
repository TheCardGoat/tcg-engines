import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import {
  createClassBonusTestChampion,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lesserBoonOfApollo } from "../boons/lesser-boon-of-apollo.ts";
import { greaterBoonOfHorses } from "../boons/greater-boon-of-horses.ts";
import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";
import { crowdsFavor } from "../statuses/crowds-favor.ts";
import { charmOfAnticipation } from "./charm-of-anticipation.ts";

/** @covers vkL2RFh0yM-a1 */
for (const actor of ["p1", "p2", "p3"])
  it(`${actor}: only its own Crowd's Favor admits the ability; losing it afterward does not cancel the draw`, () => {
    const base = createClassBonusTestChampion(charmOfAnticipation, false, "activation-discount");
    const champion: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
      ...base,
      layout: {
        kind: "single-faced",
        face: {
          ...requireSingleFace(base),
          abilities: [
            {
              id: "charm-setup-a1",
              kind: "activated",
              activation: "ability",
              text: "Set up Charm.",
              cost: { kind: "pay-reserve", amount: 0 },
              effect: {
                kind: "generate",
                card: charmOfAnticipation.canonicalId,
                player: "controller",
                destination: { zone: "field" },
              },
            },
            {
              id: "charm-setup-a2",
              kind: "activated",
              activation: "ability",
              text: "Gain Crowd's Favor.",
              cost: { kind: "pay-reserve", amount: 0 },
              effect: {
                kind: "set-player-state",
                player: "controller",
                state: { named: "crowds-favor" },
                value: true,
              },
            },
          ],
        },
      },
    };
    const setup = (id: string): GrandArchivePantheonPlayerSetup => ({
      id,
      name: id,
      startingChampionDefinitionId: champion.canonicalId,
      mainDeck: [{ definitionId: woodlandSquirrels.canonicalId, count: 10 }],
      materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
      pantheon: {
        lesserBoonDefinitionId: lesserBoonOfApollo.canonicalId,
        greaterBoonDefinitionId: greaterBoonOfHorses.canonicalId,
        barrierDefinitionId: pantheonBarrier.canonicalId,
      },
    });
    const ids = ["p1", "p2", "p3"];
    const game = GrandArchiveTestEngine.start(
      [
        champion,
        woodlandSquirrels,
        charmOfAnticipation,
        crowdsFavor,
        lesserBoonOfApollo,
        greaterBoonOfHorses,
        pantheonBarrier,
      ],
      {
        mode: "pantheon",
        firstPlayerId: actor,
        randomSeed: 3,
        players: [setup("p1"), setup("p2"), setup("p3")],
      },
      { validateDeckConstruction: false, skipPregameForTests: true },
    );
    const p = game.player(actor),
      q = game.player(ids.find((id) => id !== actor)!);
    const opportunity = (id: string) => {
      for (let i = 0; i < 4; i++) {
        const w = game.waitState();
        if (w.kind !== "opportunity") throw new Error(`Unexpected ${w.kind}`);
        if (w.playerId === id) return;
        game.player(w.playerId).pass();
      }
      throw new Error(`No opportunity for ${id}`);
    };
    p.activateAbility(p.card(champion), "charm-setup-a1");
    passEffectsStack(game);
    const source = p.card(charmOfAnticipation);
    const without = structuredClone(game.state);
    expect(() => p.activateAbility(source, "vkL2RFh0yM-a1")).toThrow();
    expect(game.state).toEqual(without);
    opportunity(q.id);
    q.activateAbility(q.card(champion), "charm-setup-a2");
    passEffectsStack(game);
    expect(game.state.players[q.id]!.states["crowds-favor"]).toBe(true);
    opportunity(actor);
    const opponentHasFavor = structuredClone(game.state);
    expect(() => p.activateAbility(source, "vkL2RFh0yM-a1")).toThrow();
    expect(game.state).toEqual(opponentHasFavor);
    p.activateAbility(p.card(champion), "charm-setup-a2");
    passEffectsStack(game);
    expect(game.state.players[p.id]!.states["crowds-favor"]).toBe(true);
    expect(game.state.players[q.id]!.states["crowds-favor"] ?? false).toBe(false);
    opportunity(actor);
    const top = p.zone("main-deck")[0]!,
      hand = p.zone("hand");
    p.activateAbility(source, "vkL2RFh0yM-a1");
    expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
    opportunity(q.id);
    q.activateAbility(q.card(champion), "charm-setup-a2");
    passEffectsStack(game);
    expect(game.state.players[p.id]!.states["crowds-favor"] ?? false).toBe(false);
    expect(p.zone("hand").map((c) => c.objectId)).toEqual([
      ...hand.map((c) => c.objectId),
      top.objectId,
    ]);
  });
