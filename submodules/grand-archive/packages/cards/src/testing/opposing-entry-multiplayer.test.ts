import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import type { GrandArchiveCard, GrandArchiveAbilityDefinition } from "@tcg/grand-archive-types";
import { luneteFrostbinderPriest } from "../cards/DOA/allies/lunete-frostbinder-priest.ts";
import { saprotrophy } from "../cards/RDO/phantasias/saprotrophy.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { lesserBoonOfDistance } from "../cards/PP1/boons/lesser-boon-of-distance.ts";
import { greaterBoonOfDetachment } from "../cards/PP1/boons/greater-boon-of-detachment.ts";
import { pantheonBarrier } from "../cards/PP1/tokens/pantheon-barrier.ts";
import { createClassBonusTestChampion, requireSingleFace } from "./class-bonus-test-champion.ts";
import { advanceToMain } from "./decisions.ts";
import { settleEntryReplacements } from "./temporary-entry-replacement.ts";

for (const source of [luneteFrostbinderPriest, saprotrophy])
  for (const actor of ["p1", "p2", "p3"])
    for (const bonus of [false, true])
      it(`${source.slug}: ${actor} affects both opponents, lineage=${bonus}, until departure`, () => {
        const base = createClassBonusTestChampion(source, false, "activation-discount");
        const sourceName = requireSingleFace(source).name;
        const champion: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
          ...base,
          layout: {
            kind: "single-faced",
            face: {
              ...requireSingleFace(base),
              lineageName: bonus ? "Diao Chan" : "Test Champion",
              abilities: [
                {
                  id: "entry-pantheon-setup-a1",
                  kind: "activated",
                  activation: "ability",
                  text: "Generate the actual replacement source.",
                  cost: { kind: "pay-reserve", amount: 0 },
                  effect: {
                    kind: "generate",
                    card: source.canonicalId,
                    player: "controller",
                    destination: { zone: "field" },
                  },
                },
                {
                  id: "entry-pantheon-setup-a2",
                  kind: "activated",
                  activation: "ability",
                  text: "Generate an ally.",
                  cost: { kind: "pay-reserve", amount: 0 },
                  effect: {
                    kind: "generate",
                    card: woodlandSquirrels.canonicalId,
                    player: "controller",
                    destination: { zone: "field" },
                  },
                },
                {
                  id: "entry-pantheon-setup-a3",
                  kind: "activated",
                  activation: "ability",
                  text: "Destroy the replacement source.",
                  cost: { kind: "pay-reserve", amount: 0 },
                  effect: {
                    kind: "destroy",
                    subject: {
                      kind: "each",
                      collection: { zones: ["field"], filter: { kind: "name", value: sourceName } },
                    },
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
          mainDeck: [{ definitionId: woodlandSquirrels.canonicalId, count: 40 }],
          materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
          pantheon: {
            lesserBoonDefinitionId: lesserBoonOfDistance.canonicalId,
            greaterBoonDefinitionId: greaterBoonOfDetachment.canonicalId,
            barrierDefinitionId: pantheonBarrier.canonicalId,
          },
        });
        let game = GrandArchiveTestEngine.start(
          [
            champion,
            source,
            woodlandSquirrels,
            lesserBoonOfDistance,
            greaterBoonOfDetachment,
            pantheonBarrier,
          ],
          {
            mode: "pantheon",
            randomSeed: 73,
            firstPlayerId: actor,
            players: [setup("p1"), setup("p2"), setup("p3")],
          },
          { validateDeckConstruction: false, skipPregameForTests: true },
        );
        advanceToMain(game, actor);
        const priority = (id: string) => {
          for (let i = 0; i < 3; i++) {
            const wait = game.waitState();
            if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
            if (wait.playerId === id) return;
            game.player(wait.playerId).pass();
          }
          throw new Error("Missing priority");
        };
        game.player(actor).activateAbility(champion, "entry-pantheon-setup-a1");
        settleEntryReplacements(game);
        const sourceId = game.player(actor).card(source).objectId;
        const firstEntrants: (typeof sourceId)[] = [];
        for (const present of [true, false]) {
          if (!present) {
            priority(actor);
            game.player(actor).activateAbility(champion, "entry-pantheon-setup-a3");
            settleEntryReplacements(game);
            expect(game.state.objects[sourceId]!.zone).toBe("graveyard");
          }
          for (const entrant of ["p1", "p2", "p3"]) {
            priority(entrant);
            game.player(entrant).activateAbility(champion, "entry-pantheon-setup-a2");
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            settleEntryReplacements(game);
            const allies = game.player(entrant).cards(woodlandSquirrels, { zone: "field" });
            expect(allies).toHaveLength(present ? 1 : 2);
            const id = allies.at(-1)!.objectId;
            const active =
              present && entrant !== actor && (source === luneteFrostbinderPriest || bonus);
            expect(game.state.objects[id]!.states.has("rested")).toBe(
              source === luneteFrostbinderPriest && active,
            );
            expect(game.state.objects[id]!.counters.wither ?? 0).toBe(
              source === saprotrophy && active ? 1 : 0,
            );
            if (present) firstEntrants.push(id);
          }
          if (!present)
            for (const id of firstEntrants) {
              const active =
                game.state.objects[id]!.controllerId !== actor &&
                (source === luneteFrostbinderPriest || bonus);
              expect(game.state.objects[id]!.states.has("rested")).toBe(
                source === luneteFrostbinderPriest && active,
              );
              expect(game.state.objects[id]!.counters.wither ?? 0).toBe(
                source === saprotrophy && active ? 1 : 0,
              );
            }
        }
      });
