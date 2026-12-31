import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { netherDodobird } from "./nether-dodobird.ts";

/** @covers wtHBZAdTSv-a1 */
for (const actor of ["p1", "p2"])
  for (const ephemeral of [false, true])
    it(`${actor}: ephemeral=${ephemeral}`, () => {
      const champion = createClassBonusTestChampion(netherDodobird, false, "activation-discount");
      const setup = entryConditionResponse(`dodobird-${ephemeral}`, {
        kind: "set-object-state",
        subject: {
          kind: "each",
          collection: {
            zones: ["field"],
            player: "controller",
            filter: { kind: "name", value: "Nether Dodobird" },
          },
        },
        state: "ephemeral",
        value: ephemeral,
      });
      const owner = {
        champion,
        zones: {
          field: [netherDodobird],
          hand: [setup],
          "main-deck": [woodlandSquirrels, woodlandSquirrels],
        },
      };
      const foe = { champion, zones: { "main-deck": [woodlandSquirrels] } };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(netherDodobird);
      p.activate(setup);
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]!.states.has("ephemeral")).toBe(ephemeral);
      const memory = p.zone("memory"),
        top = p.zone("main-deck")[0]!;
      p.activateAbility(source, "wtHBZAdTSv-a1");
      expect(game.state.objects[source.objectId]!.zone).toBe(
        ephemeral ? "banishment" : "graveyard",
      );
      expect(game.markedDamage(q.card(champion).objectId)).toBe(0);
      passEffectsStack(game);
      expect(p.zone("memory").map((c) => c.objectId)).toEqual(
        ephemeral
          ? memory.map((c) => c.objectId)
          : [...memory.map((c) => c.objectId), top.objectId],
      );
      expect(game.markedDamage(q.card(champion).objectId)).toBe(ephemeral ? 2 : 0);
      expect(game.markedDamage(p.card(champion).objectId)).toBe(0);
    });

import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";
import { lesserBoonOfApollo } from "../../PP1/boons/lesser-boon-of-apollo.ts";
import { greaterBoonOfHorses } from "../../PP1/boons/greater-boon-of-horses.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";

it("damages every opposing champion in a three-player game", () => {
  const base = createClassBonusTestChampion(netherDodobird, false, "activation-discount");
  const champion: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...requireSingleFace(base),
        abilities: [
          {
            id: "dodobird-multiplayer-setup-a1",
            kind: "activated",
            activation: "ability",
            text: "Set up an ephemeral Dodobird.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "sequence",
              effects: [
                {
                  kind: "generate",
                  card: netherDodobird.canonicalId,
                  player: "controller",
                  destination: { zone: "field" },
                },
                {
                  kind: "set-object-state",
                  subject: {
                    kind: "each",
                    collection: {
                      zones: ["field"],
                      player: "controller",
                      filter: { kind: "name", value: "Nether Dodobird" },
                    },
                  },
                  state: "ephemeral",
                  value: true,
                },
              ],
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
  const game = GrandArchiveTestEngine.start(
    [
      champion,
      woodlandSquirrels,
      netherDodobird,
      lesserBoonOfApollo,
      greaterBoonOfHorses,
      pantheonBarrier,
    ],
    {
      mode: "pantheon",
      firstPlayerId: "p1",
      randomSeed: 3,
      players: [setup("p1"), setup("p2"), setup("p3")],
    },
    { validateDeckConstruction: false, skipPregameForTests: true },
  );
  const p = game.player("p1"),
    q = game.player("p2"),
    r = game.player("p3");
  p.activateAbility(p.card(champion), "dodobird-multiplayer-setup-a1");
  passEffectsStack(game);
  const generated = p.card(netherDodobird);
  expect(game.state.objects[generated.objectId]!.states.has("ephemeral")).toBe(true);
  p.activateAbility(generated, "wtHBZAdTSv-a1");
  passEffectsStack(game);
  expect(game.markedDamage(p.card(champion).objectId)).toBe(0);
  expect(game.markedDamage(q.card(champion).objectId)).toBe(0);
  expect(game.markedDamage(r.card(champion).objectId)).toBe(0);
  // Pantheon Barriers receive damage that would be dealt to their champions.
  expect(game.state.objects[q.card(pantheonBarrier).objectId]!.counters.durability).toBe(4);
  expect(game.state.objects[r.card(pantheonBarrier).objectId]!.counters.durability).toBe(4);
});
