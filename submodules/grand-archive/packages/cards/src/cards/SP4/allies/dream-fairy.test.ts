import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
  previewGrandArchiveTriggerAnnouncement,
} from "@tcg/grand-archive-engine/simulator";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { dreamFairy } from "./dream-fairy.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lesserBoonOfDistance } from "../../PP1/boons/lesser-boon-of-distance.ts";
import { greaterBoonOfDetachment } from "../../PP1/boons/greater-boon-of-detachment.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";
import {
  createClassBonusTestChampion,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";

/** @covers UVAb8CmjtL-a2 */
for (const actor of ["p1", "p2", "p3"])
  for (const targetOwner of ["p1", "p2", "p3"].filter((id) => id !== actor))
    it(`Dream Fairy ${actor} returns ${targetOwner}'s ally and restricts both opponents until departure`, () => {
      const control = entryConditionResponse("dream-control", { kind: "no-op" });
      const base = createClassBonusTestChampion(dreamFairy, false, "activation-discount");
      const champion: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
        ...base,
        layout: {
          kind: "single-faced",
          face: {
            ...requireSingleFace(base),
            abilities: [
              {
                id: "dream-setup-a1",
                kind: "activated",
                activation: "ability",
                text: "Synthetic setup.",
                cost: { kind: "pay-reserve", amount: 0 },
                effect: {
                  kind: "sequence",
                  effects: [
                    { kind: "draw", player: "each-player", amount: 6 },
                    {
                      kind: "generate",
                      card: dreamFairy.canonicalId,
                      player: "controller",
                      destination: { zone: "hand" },
                    },
                    {
                      kind: "for-each-player",
                      players: "each-player",
                      bindEachAs: "participant",
                      effect: {
                        kind: "sequence",
                        effects: [
                          {
                            kind: "generate",
                            card: woodlandSquirrels.canonicalId,
                            player: { binding: "participant" },
                            destination: { zone: "field" },
                          },
                          {
                            kind: "generate",
                            card: control.canonicalId,
                            player: { binding: "participant" },
                            destination: { zone: "hand" },
                          },
                        ],
                      },
                    },
                  ],
                },
              },
              {
                id: "dream-setup-a2",
                kind: "activated",
                activation: "ability",
                text: "Remove Dream Fairy.",
                cost: { kind: "pay-reserve", amount: 0 },
                effect: {
                  kind: "destroy",
                  subject: {
                    kind: "each",
                    collection: {
                      zones: ["field"],
                      filter: { kind: "name", value: "Dream Fairy" },
                    },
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
          dreamFairy,
          woodlandSquirrels,
          control,
          lesserBoonOfDistance,
          greaterBoonOfDetachment,
          pantheonBarrier,
        ],
        {
          mode: "pantheon",
          firstPlayerId: actor,
          randomSeed: 79,
          players: [setup("p1"), setup("p2"), setup("p3")],
        },
        { validateDeckConstruction: false, skipPregameForTests: true },
      );
      const restore = () => {
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
      };
      advanceToMain(game, actor);
      game.player(actor).activateAbility(champion, "dream-setup-a1");
      passEffectsStack(game);
      const opponents = ["p1", "p2", "p3"].filter((id) => id !== actor);
      const target = game.player(targetOwner).card(woodlandSquirrels, { zone: "field" }).objectId;
      const candidates = opponents.map(
        (id) => game.player(id).card(woodlandSquirrels, { zone: "field" }).objectId,
      );
      const source = game.player(actor).card(dreamFairy).objectId;
      const payment = game
        .player(actor)
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, 3)
        .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
      game.player(actor).activate(dreamFairy, { reservePayment: payment });
      passEffectsStack(game);
      expect(game.state.decision?.kind).toBe("announce-triggered-ability");
      restore();
      const decision = game.state.decision;
      if (decision?.kind !== "announce-triggered-ability") throw new Error("Expected announcement");
      const preview = previewGrandArchiveTriggerAnnouncement(game.program, game.state, {
        playerId: game.player(actor).id,
        decisionId: decision.id,
        expectedStateVersion: game.state.stateVersion,
        draft: {},
      });
      expect(preview.status).toBe("incomplete");
      expect(preview.steps.at(-1)).toMatchObject({
        kind: "targets",
        candidateIds: expect.arrayContaining(candidates),
      });
      const step = preview.steps.at(-1);
      if (step?.kind !== "targets") throw new Error("Expected targets");
      expect(step.candidateIds).toHaveLength(2);
      for (const invalid of [
        [],
        [target, target],
        [source],
        [game.player(actor).card(woodlandSquirrels, { zone: "field" }).objectId],
        [game.player(targetOwner).card(champion).objectId],
      ]) {
        const before = game.state;
        expect(() =>
          answerDecision(game, "announce-triggered-ability", {
            targets: { "target-ally": invalid },
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      answerDecision(game, "announce-triggered-ability", { targets: { "target-ally": [target] } });
      restore();
      passEffectsStack(game);
      expect(game.state.objects[target]!.zone).toBe("memory");
      expect(game.state.objects[target]!.ownerId).toBe(targetOwner);
      for (const id of candidates.filter((id) => id !== target))
        expect(game.state.objects[id]!.zone).toBe("field");
      game
        .player(actor)
        .activate(game.player(actor).cards(woodlandSquirrels, { zone: "hand" })[0]!);
      passEffectsStack(game);
      for (const opponent of opponents) {
        advanceToMain(game, opponent);
        const before = game.state;
        expect(() =>
          game
            .player(opponent)
            .activate(game.player(opponent).cards(woodlandSquirrels, { zone: "hand" })[0]!),
        ).toThrow();
        expect(game.state).toEqual(before);
        game.player(opponent).activate(control);
        passEffectsStack(game);
      }
      for (let i = 0; i < 3; i++) {
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
        if (wait.playerId === actor) break;
        game.player(wait.playerId).pass();
      }
      game.player(actor).activateAbility(champion, "dream-setup-a2");
      passEffectsStack(game);
      expect(game.state.objects[source]!.zone).toBe("graveyard");
      restore();
      for (const opponent of opponents) {
        advanceToMain(game, opponent);
        const entrant = game.player(opponent).cards(woodlandSquirrels, { zone: "hand" })[0]!;
        game.player(opponent).activate(entrant);
        passEffectsStack(game);
        expect(game.state.objects[entrant.objectId]!.zone).toBe("field");
      }
    });
