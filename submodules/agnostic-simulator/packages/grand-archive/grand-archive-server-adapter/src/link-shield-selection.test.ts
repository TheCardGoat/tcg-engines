import { expect, it } from "vitest";
import {
  aquatechShield,
  spiritOfWater,
  woodlandSquirrels,
  giantTortoise,
} from "@tcg/grand-archive-cards";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  GrandArchiveMatchRuntime,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { buildInteractionSubmission } from "@tcg/protocol";
import { GrandArchiveServerEngine } from "./server-engine.ts";

it.each([false, true])(
  "offers a legal sacrifice size after restore, unrelated object=%s",
  (other) => {
    const source: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
      canonicalId: "shield-adapter-choice",
      slug: "shield-adapter-choice",
      definitionKind: "card",
      layout: {
        kind: "single-faced",
        face: {
          id: "shield-adapter-choice:face:default",
          catalogId: "shield-adapter-choice",
          name: "Shield adapter choice",
          cost: { kind: "reserve", amount: 0 },
          elements: ["NORM"],
          stats: {},
          speed: "fast",
          typeLine: { supertypes: [], types: ["ACTION"], classes: ["MAGE"], subtypes: ["SPELL"] },
          rulesText: "Choose two objects to sacrifice.",
          abilities: [
            {
              id: "shieldAdapterChoice-a1",
              kind: "card-resolution",
              text: "Choose two objects to sacrifice.",
              effect: {
                kind: "choose",
                selection: {
                  id: "chosen",
                  kind: "choice",
                  declared: "resolution",
                  chooser: "controller",
                  count: { kind: "exactly", amount: 2 },
                  candidates: {
                    kind: "object",
                    zones: ["field"],
                    player: "controller",
                    filter: { kind: "type", oneOf: ["ALLY", "ITEM"] },
                  },
                },
                effect: { kind: "sacrifice", subject: { kind: "bound", binding: "chosen" } },
              },
            },
          ],
        },
      },
    };
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion: spiritOfWater,
        zones: {
          field: [woodlandSquirrels, ...(other ? [giantTortoise] : [])],
          hand: [source, aquatechShield, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfWater },
    });
    const p = game.player("p1"),
      host = p.card(woodlandSquirrels, { zone: "field" }).objectId,
      shield = p.card(aquatechShield).objectId;
    const settle = () => {
      for (let i = 0; i < 20 && game.state.stack.length && !game.state.decision; i++) {
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error("Expected opportunity");
        game.player(wait.playerId).pass();
      }
    };
    p.activate(aquatechShield, {
      targets: { "intrinsic-link-target": [host] },
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((card) => ({ kind: "card", cardId: card.objectId })),
    });
    settle();
    p.activate(source);
    settle();
    const state = restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    );
    const server = new GrandArchiveServerEngine(
      game.program,
      new GrandArchiveMatchRuntime(game.program, state),
    );
    const before = server.runtime.state;
    const view = server.getInteractionView("p1");
    const action = view.actions.find((action) =>
      action.inputs.some((input) => input.kind === "entity-selection"),
    );
    if (!action) throw new Error("Expected sacrifice form");
    const input = action.inputs[0];
    if (input?.kind !== "entity-selection") throw new Error("Expected object choices");
    expect(input).toMatchObject({ min: other ? 2 : 1, max: other ? 2 : 1 });
    expect(input.candidates.map((candidate) => candidate.entity.instanceId)).toEqual(
      expect.arrayContaining([host, shield]),
    );
    const submit = (ids: string[], actor = "p1") =>
      server.submitInteraction(
        actor,
        buildInteractionSubmission({ view, action, values: { [input.id]: ids } }),
        { gameId: "shield-choice", sourceAuthority: "server" },
      );
    for (const ids of [[host, shield], [shield, host], []]) {
      expect(submit(ids).success).toBe(false);
      expect(server.runtime.state).toBe(before);
    }
    const selected = other ? [host, p.card(giantTortoise).objectId] : [host];
    expect(submit(selected, "p2").success).toBe(false);
    expect(server.runtime.state).toBe(before);
    expect(submit(selected).success).toBe(true);
    expect(server.runtime.state.decision).toBeNull();
    expect(server.runtime.state.stack).toHaveLength(0);
    expect(server.runtime.state.objects[host]?.zone).toBe("field");
    expect(server.runtime.state.objects[shield]?.zone).toBe("graveyard");
    if (other)
      expect(server.runtime.state.objects[p.card(giantTortoise).objectId]?.zone).toBe("graveyard");
    expect(submit(selected).success).toBe(false);
  },
);
