import type { GrandArchiveCard, GrandArchiveAbilityDefinition } from "@tcg/grand-archive-types";
import { expect, it } from "vitest";
import { buildInteractionSubmission } from "@tcg/protocol";
import {
  punishingCartridge,
  frameworkSidearm,
  spiritOfFire,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  GrandArchiveMatchRuntime,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { GrandArchiveServerEngine } from "./server-engine.ts";

it.each([1, 2])(
  "restores and submits Punishing Cartridge's %s resolution modes through the authenticated form",
  (count) => {
    if (spiritOfFire.layout.kind !== "single-faced") throw new Error("Expected face");
    const champion: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
      ...spiritOfFire,
      canonicalId: "resolution-modes-champion",
      slug: "resolution-modes-champion",
      layout: {
        kind: "single-faced",
        face: {
          ...spiritOfFire.layout.face,
          id: "resolution-modes-champion:face:default",
          catalogId: "resolution-modes-champion",
          abilities: [],
          typeLine: {
            supertypes: [],
            types: ["CHAMPION"],
            classes: ["RANGER"],
            subtypes: ["RANGER"],
          },
        },
      },
    };
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion,
        zones: {
          field: [punishingCartridge, frameworkSidearm],
          hand: [woodlandSquirrels, woodlandSquirrels],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfFire },
    });
    const p = game.player("p1"),
      q = game.player("p2");
    const settle = () => {
      for (let i = 0; i < 20 && game.state.stack.length && !game.state.decision; i++) {
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error("Expected opportunity");
        game.player(wait.playerId).pass();
      }
    };
    p.activateAbility(punishingCartridge, "XgzTexcCSA-a2", {
      targets: { "target-weapon": [p.card(frameworkSidearm).objectId] },
    });
    settle();
    p.declareAttack(p.card(champion), q.card(spiritOfFire), {
      weaponIds: [p.card(frameworkSidearm).objectId],
    });
    settle();
    const discard = game.state.decision!;
    p.execute({
      move: "answer-decision",
      decisionId: discard.id,
      stateVersion: discard.stateVersion,
      answer: p
        .cards(woodlandSquirrels)
        .slice(0, count)
        .map((c) => c.objectId),
    });
    const state = restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    );
    const server = new GrandArchiveServerEngine(
      game.program,
      new GrandArchiveMatchRuntime(game.program, state),
    );
    const view = server.getInteractionView("p1"),
      action = view.actions.find((a) => a.inputs.some((i) => i.kind === "option-selection"));
    if (!action) throw new Error("Expected mode form");
    const input = action.inputs.find((i) => i.kind === "option-selection");
    if (input?.kind !== "option-selection") throw new Error("Expected mode options");
    expect(input).toMatchObject({ min: count, max: count });
    expect(input.options).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "change-target",
          text: { key: "Change the target of this attack to another unit." },
        }),
        expect.objectContaining({
          id: "gain-on-champion-hit",
          text: {
            key: 'Punishing Cartridge gains "On Champion Hit: That opponent sacrifices an ally."',
          },
        }),
      ]),
    );
    const submit = (ids: string[], actor = "p1") =>
      server.submitInteraction(
        actor,
        buildInteractionSubmission({ view, action, values: { [input.id]: ids } }),
        { gameId: "resolution-modes", sourceAuthority: "server" },
      );
    const before = server.runtime.state;
    for (const ids of [[], ["unknown"], ["gain-on-champion-hit", "gain-on-champion-hit"]]) {
      expect(submit(ids).success).toBe(false);
      expect(server.runtime.state).toBe(before);
    }
    const modes =
      count === 1 ? ["gain-on-champion-hit"] : ["gain-on-champion-hit", "change-target"];
    expect(submit(modes, "p2").success).toBe(false);
    expect(server.runtime.state).toBe(before);
    expect(submit(modes).success).toBe(true);
    expect(submit(modes).success).toBe(false);
    if (count === 2)
      expect(server.runtime.state.decision).toMatchObject({
        kind: "resolve-effect-choice",
        selection: { id: "new-defender" },
      });
    else expect(server.runtime.state.decision).toBeNull();
  },
);
