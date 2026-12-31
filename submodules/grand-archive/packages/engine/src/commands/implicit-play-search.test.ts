import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { expect, it } from "vitest";
import {
  materializePolearm,
  beseechTheWinds,
  halcyonAnimus,
  crescentGlaive,
  trainingSword,
  spiritOfWind,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";
import { previewGrandArchiveEffectMaterialization } from "./materialization-preview.ts";

function fixture(
  actor: string,
  options: {
    unfiltered?: boolean;
    mixed?: boolean;
    publicMatch?: boolean;
    faceUp?: boolean;
    wrapped?: boolean;
  } = {},
) {
  const original = options.unfiltered
    ? beseechTheWinds
    : options.mixed
      ? halcyonAnimus
      : materializePolearm;
  if (original.layout.kind !== "single-faced") throw new Error("Expected face");
  const source: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = options.wrapped
    ? {
        ...original,
        layout: {
          kind: "single-faced",
          face: {
            ...original.layout.face,
            abilities: original.layout.face.abilities.map((ability) =>
              ability.kind === "card-resolution" &&
              ability.effect.kind === "choose" &&
              ability.effect.effect
                ? {
                    ...ability,
                    effect: {
                      ...ability.effect,
                      effect: {
                        kind: "sequence",
                        effects: [ability.effect.effect, { kind: "no-op" }],
                      },
                    },
                  }
                : ability,
            ),
          },
        },
      }
    : original;
  const reserve = original === materializePolearm ? 4 : 3;
  const base = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: actor,
      champion: spiritOfWind,
      zones: {
        hand: [source, ...Array.from({ length: reserve }, () => woodlandSquirrels)],
        "material-deck": [crescentGlaive, trainingSword],
        banishment: options.mixed ? [options.publicMatch ? trainingSword : woodlandSquirrels] : [],
      },
    },
    playerTwo: {
      id: actor === "p1" ? "p2" : "p1",
      champion: spiritOfWind,
      zones: { banishment: [crescentGlaive] },
    },
  });
  const playerId = base.player(actor).id;
  const selected = base.player(actor).card(crescentGlaive, { zone: "material-deck" }).objectId;
  // Explicit fixture setup: enable Halcyon's advanced element and optionally expose the Polearm.
  let game = GrandArchiveTestEngine.fromState(base.program, {
    ...base.state,
    players: {
      ...base.state.players,
      [playerId]: {
        ...base.state.players[playerId]!,
        states: { ...base.state.players[playerId]!.states, "enabled-element:all": true },
      },
    },
    objects: options.faceUp
      ? {
          ...base.state.objects,
          [selected]: { ...base.state.objects[selected]!, facing: "face-up" },
        }
      : base.state.objects,
  });
  game.player(actor).activate(source, {
    reservePayment: game
      .player(actor)
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  for (let n = 0; !game.state.decision && n < 8; n++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
    game.player(wait.playerId).pass();
  }
  if (game.state.decision?.kind !== "resolve-effect-choice")
    throw new Error(`Expected selection, got ${game.state.decision?.kind}`);
  game = GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
  return { game, playerId, selected, reserve };
}
function answer(f: ReturnType<typeof fixture>, value: unknown) {
  const decision = f.game.state.decision;
  if (!decision) throw new Error("Expected decision");
  return f.game.tryExecute(f.playerId, {
    move: "answer-decision",
    decisionId: decision.id,
    stateVersion: decision.stateVersion,
    answer: value,
  });
}
for (const wrapped of [false, true])
  for (const actor of ["p1", "p2"]) {
    for (const entry of [
      { name: "private Polearm", options: {}, allowed: true },
      { name: "revealed Polearm", options: { faceUp: true }, allowed: false },
      { name: "unfiltered Beseech", options: { unfiltered: true }, allowed: false },
      {
        name: "Halcyon with a matching public regalia",
        options: { mixed: true, publicMatch: true },
        allowed: false,
      },
      { name: "Halcyon with a nonmatching public card", options: { mixed: true }, allowed: true },
    ])
      it(`${actor}, wrapped=${wrapped}: failure to find ${entry.name}`, () => {
        const f = fixture(actor, { ...entry.options, wrapped });
        const before = f.game.state;
        const result = answer(f, []);
        expect(result.ok, result.ok ? "" : result.message).toBe(entry.allowed);
        if (!entry.allowed) {
          expect(f.game.state).toEqual(before);
          expect(answer(f, [f.selected]).ok).toBe(true);
          const announcement = f.game.state;
          expect(announcement.decision?.kind).toBe("announce-effect-materialization");
          expect(answer(f, false).ok).toBe(false);
          expect(f.game.state).toEqual(announcement);
          return;
        }
        expect(f.game.state.decision).toBeNull();
        expect(f.game.state.stack).toHaveLength(0);
        expect(f.game.state.objects[f.selected]!.zone).toBe("material-deck");
        expect(f.game.player(actor).cards(woodlandSquirrels, { zone: "memory" })).toHaveLength(
          f.reserve,
        );
      });
    it(`${actor}, wrapped=${wrapped}: may decline the selected private materialization after restoration`, () => {
      const f = fixture(actor, { wrapped });
      expect(answer(f, [f.selected]).ok).toBe(true);
      f.game = GrandArchiveTestEngine.fromState(
        f.game.program,
        restoreGrandArchiveMatchSnapshot(
          f.game.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(f.game.state))),
        ),
      );
      const decision = f.game.state.decision;
      if (decision?.kind !== "announce-effect-materialization")
        throw new Error("Expected materialization");
      const preview = previewGrandArchiveEffectMaterialization(f.game.program, f.game.state, {
        playerId: f.playerId,
        expectedStateVersion: f.game.state.stateVersion,
        decisionId: decision.id,
        draft: {},
        materialize: false,
      });
      expect(preview.status, JSON.stringify(preview)).toBe("ready");
      if (preview.status !== "ready") throw new Error("Expected decline");
      f.game.player(actor).execute(preview.command);
      expect(f.game.state.decision).toBeNull();
      expect(f.game.state.stack).toHaveLength(0);
      expect(f.game.state.objects[f.selected]!.zone).toBe("material-deck");
      expect(f.game.player(actor).cards(woodlandSquirrels, { zone: "memory" })).toHaveLength(4);
    });
  }
