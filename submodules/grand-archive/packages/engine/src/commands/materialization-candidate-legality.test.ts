import { expect, it } from "vitest";
import {
  beseechTheWinds,
  explosiveRune,
  lorraineBlademaster,
  trainingSword,
  spiritOfWind,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";

function fixture(
  actor: string,
  alternative: boolean,
  options: { fire?: boolean; ignoreElements?: boolean; target?: typeof explosiveRune } = {},
) {
  const { fire = false, ignoreElements = false, target = explosiveRune } = options;
  let source = beseechTheWinds;
  if (ignoreElements) {
    if (source.layout.kind !== "single-faced") throw new Error("Expected single face");
    source = {
      ...source,
      layout: {
        kind: "single-faced",
        face: {
          ...source.layout.face,
          abilities: source.layout.face.abilities.map((ability) =>
            ability.kind === "card-resolution" &&
            ability.effect?.kind === "choose" &&
            ability.effect.effect?.kind === "materialize-card"
              ? {
                  ...ability,
                  text: "Explicit synthetic element-waiver control",
                  effect: {
                    ...ability.effect,
                    effect: { ...ability.effect.effect, ignoreElementRequirements: true },
                  },
                }
              : ability,
          ),
        },
      },
    };
  }
  const base = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: actor,
      champion: spiritOfWind,
      zones: {
        hand: [source, ...Array.from({ length: 3 }, () => woodlandSquirrels)],
        "material-deck": [target, ...(alternative ? [trainingSword] : [])],
      },
    },
    playerTwo: { id: actor === "p1" ? "p2" : "p1", champion: spiritOfWind },
  });
  const id = base.player(actor).id;
  const game = fire
    ? GrandArchiveTestEngine.fromState(base.program, {
        ...base.state,
        players: {
          ...base.state.players,
          [id]: {
            ...base.state.players[id]!,
            states: { ...base.state.players[id]!.states, "enabled-element:fire": true },
          },
        },
      })
    : base;
  game.player(actor).activate(source, {
    reservePayment: game
      .player(actor)
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  for (let n = 0; !game.state.decision && game.state.stack.length > 0 && n < 8; n++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
    game.player(wait.playerId).pass();
  }
  return GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
}
function answer(game: GrandArchiveTestEngine, actor: string, value: unknown) {
  const d = game.state.decision;
  if (!d) throw new Error("Expected decision");
  return game.tryExecute(game.player(actor).id, {
    move: "answer-decision",
    decisionId: d.id,
    stateVersion: d.stateVersion,
    answer: value,
  });
}
for (const actor of ["p1", "p2"]) {
  it(`${actor}: finishes an unfiltered instruction with no element-legal materialization`, () => {
    const game = fixture(actor, false);
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
    expect(game.player(actor).cards(explosiveRune, { zone: "material-deck" })).toHaveLength(1);
    expect(game.player(actor).cards(woodlandSquirrels, { zone: "memory" })).toHaveLength(3);
    expect(game.player(actor).cards(beseechTheWinds, { zone: "graveyard" })).toHaveLength(1);
  });
  it(`${actor}: excludes the illegal card without allowing failure to find a legal alternative`, () => {
    const game = fixture(actor, true);
    const before = game.state;
    expect(answer(game, actor, [game.player(actor).card(explosiveRune).objectId]).ok).toBe(false);
    expect(game.state).toEqual(before);
    expect(answer(game, actor, []).ok).toBe(false);
    expect(game.state).toEqual(before);
    expect(answer(game, actor, [game.player(actor).card(trainingSword).objectId]).ok).toBe(true);
    const announcement = game.state;
    expect(answer(game, actor, false).ok).toBe(false);
    expect(game.state).toEqual(announcement);
    expect(answer(game, actor, {}).ok).toBe(true);
    game.resolveStackUntilChoice();
    expect(game.player(actor).cards(trainingSword, { zone: "field" })).toHaveLength(1);
    expect(game.player(actor).cards(explosiveRune, { zone: "material-deck" })).toHaveLength(1);
  });
  it(`${actor}: respects an explicit element waiver on the granting effect`, () => {
    const game = fixture(actor, false, { ignoreElements: true });
    expect(answer(game, actor, [game.player(actor).card(explosiveRune).objectId]).ok).toBe(true);
    expect(answer(game, actor, {}).ok).toBe(true);
    game.resolveStackUntilChoice();
    expect(game.player(actor).cards(explosiveRune, { zone: "field" })).toHaveLength(1);
  });
  it(`${actor}: excludes a champion that cannot level up from the current lineage`, () => {
    const game = fixture(actor, false, { target: lorraineBlademaster });
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
    expect(game.player(actor).cards(lorraineBlademaster, { zone: "material-deck" })).toHaveLength(
      1,
    );
    expect(game.player(actor).cards(woodlandSquirrels, { zone: "memory" })).toHaveLength(3);
  });
  it(`${actor}: retains the same regalia when its element is enabled`, () => {
    const game = fixture(actor, false, { fire: true });
    expect(answer(game, actor, [game.player(actor).card(explosiveRune).objectId]).ok).toBe(true);
    expect(answer(game, actor, {}).ok).toBe(true);
    game.resolveStackUntilChoice();
    expect(game.player(actor).cards(explosiveRune, { zone: "field" })).toHaveLength(1);
  });
}
