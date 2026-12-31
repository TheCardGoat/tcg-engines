import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAnyCard,
  GrandArchiveEffect,
} from "@tcg/grand-archive-types";
import { describe, expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../../testing/index.ts";
import { previewGrandArchiveEffectActivation } from "../../commands/card-activation-preview.ts";

type Card = GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;

function card(
  id: string,
  type: "singer" | "song" | "action",
  abilities: readonly GrandArchiveAbilityDefinition[],
): Card {
  return {
    canonicalId: id,
    slug: id,
    definitionKind: "card",
    layout: {
      kind: "single-faced",
      face: {
        id: `${id}:face:default`,
        catalogId: id,
        name: id,
        ...(type === "singer" ? { lineageName: "Casella" } : { speed: "fast" as const }),
        typeLine: {
          types: [type === "singer" ? "CHAMPION" : "ACTION"],
          supertypes: type === "song" ? ["UNLOCKABLE"] : [],
          subtypes: type === "song" ? ["SONG"] : [],
          classes: ["CLERIC"],
        },
        cost:
          type === "song"
            ? { kind: "aria", amount: 2 }
            : { kind: type === "singer" ? "memory" : "reserve", amount: 0 },
        stats: type === "singer" ? { level: 0, life: 20 } : {},
        elements: ["NORM"],
        rulesText: abilities.map((ability) => ability.text).join("\n\n"),
        abilities,
      },
    },
  };
}

const singer = card("singer", "singer", [
  {
    kind: "game-setup",
    id: "singer-a1",
    text: "A deck with this card in it unlocks the Song deck.",
    rule: { kind: "unlock-deck", zone: "song-deck" },
  },
]);
function song(name: string) {
  return card(name, "song", [
    {
      id: `${name}-a1`,
      kind: "triggered",
      text: "On Premiere: Empower 1.",
      functionalZones: ["effects-stack"],
      trigger: {
        kind: "event",
        event: {
          name: "card-activated",
          subject: { kind: "source" },
          byName: { name, first: true },
        },
      },
      effect: { kind: "keyword-action", action: "empower", amount: 1 },
    },
    {
      id: `${name}-a2`,
      kind: "card-resolution",
      text: "Draw a card.",
      effect: { kind: "draw", player: "controller", amount: 1 },
    },
  ]);
}
const first = song("nocturne");
const second = song("serenade");
const singEffect: GrandArchiveEffect = {
  kind: "choose",
  selection: {
    id: "song",
    kind: "choice",
    declared: "resolution",
    chooser: "controller",
    count: { kind: "up-to", amount: 1 },
    candidates: {
      kind: "card",
      zones: ["song-deck"],
      relationship: "zone-of",
      player: "controller",
    },
  },
  effect: { kind: "activate-card", subject: { kind: "bound", binding: "song" }, asSongCopy: true },
};
const sing = card("sing", "action", [
  { id: "sing-a1", kind: "card-resolution", text: "Casella sings.", effect: singEffect },
]);
const twice = card("twice", "action", [
  {
    id: "twice-a1",
    kind: "card-resolution",
    text: "Casella sings twice.",
    effect: { kind: "sequence", effects: [singEffect, singEffect] },
  },
]);
const grant = card("rehearse", "action", [
  {
    id: "rehearse-a1",
    kind: "card-resolution",
    text: "Put six aria counters on your champion.",
    effect: {
      kind: "add-counter",
      counter: "aria",
      amount: 6,
      subject: { kind: "champion", player: "controller" },
    },
  },
]);

function setup() {
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion: singer,
      zones: {
        hand: [grant, sing, sing, sing, twice],
        "song-deck": [first, second],
        "main-deck": Array(8).fill(grant),
      },
    },
    playerTwo: { champion: singer, zones: { "song-deck": [first] } },
  });
  return game;
}
const player = (game: GrandArchiveTestEngine) => game.player("player-one");
function resolve(game: GrandArchiveTestEngine) {
  for (let turn = 0; turn < 20 && game.state.stack.length && !game.state.decision; turn++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    game.player(wait.playerId).pass();
  }
}
function command(game: GrandArchiveTestEngine, answer: unknown) {
  const decision = game.state.decision;
  if (!decision) throw new Error("Missing Song decision");
  return {
    move: "answer-decision" as const,
    decisionId: decision.id,
    stateVersion: decision.stateVersion,
    answer,
  };
}
function activate(game: GrandArchiveTestEngine, ref: Card) {
  player(game).activate(player(game).cards(ref, { zone: "hand" })[0]!);
  resolve(game);
}
function choose(game: GrandArchiveTestEngine, ref: Card) {
  expect(game.state.decision?.kind).toBe("resolve-effect-choice");
  const songId = player(game).card(ref, { zone: "song-deck" }).objectId;
  player(game).execute(command(game, [songId]));
  expect(game.state.decision).toMatchObject({
    kind: "announce-effect-activation",
    cardId: songId,
    mayDecline: true,
  });
  return songId;
}
function opponentView(game: GrandArchiveTestEngine) {
  return game.player("player-two").view().players[0]!.zones["song-deck"];
}
function restart(game: GrandArchiveTestEngine) {
  return GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
}
const champion = (game: GrandArchiveTestEngine) =>
  game.state.objects[player(game).card(singer).objectId]!;
const empower = (game: GrandArchiveTestEngine) =>
  game.state.players[player(game).id]!.states.empower;

describe("Casella Sings and On Premiere", () => {
  it("keeps an unpaid, declined, or opponent Song private and never grants direct activation", () => {
    const game = setup();
    const p = player(game);
    const original = p.card(first).objectId;
    expect(p.expectFailure({ move: "activate-card", cardId: original }).message).toContain(
      "Unlockable Song",
    );
    activate(game, sing);
    p.expectFailure(command(game, [game.player("player-two").card(first).objectId]));
    choose(game, first);
    const before = game.state;
    p.expectFailure(command(game, {}));
    expect(game.state).toEqual(before);
    expect(opponentView(game)).toEqual({ visibility: "hidden", count: 2, revealedObjects: [] });
    p.execute(command(game, false));
    resolve(game);
    expect(game.state.stack).toHaveLength(0);
    expect(opponentView(game)).toEqual({ visibility: "hidden", count: 2, revealedObjects: [] });
    expect(game.state.objects[original]?.facing).toBe("face-down");
    activate(game, sing);
    p.execute(command(game, []));
    resolve(game);
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
  });
  it("resumes a private choice, pays Aria, reveals only the original, and ceases each resolved copy", () => {
    let game = setup();
    activate(game, grant);
    for (const [index, definition] of [first, first, second].entries()) {
      activate(game, sing);
      const original = choose(game, definition);
      game = restart(game);
      const p = player(game);
      const preview = previewGrandArchiveEffectActivation(game.program, game.state, {
        playerId: p.id,
        expectedStateVersion: game.state.stateVersion,
        decisionId: game.state.decision!.id,
        draft: {},
        activate: true,
      });
      if (preview.status !== "ready") throw new Error(JSON.stringify(preview));
      expect(champion(game).counters.aria).toBe(6 - 2 * index);
      p.execute(preview.command);
      const activation = game.state.stack.find((item) => item.kind === "card-activation");
      if (!activation) throw new Error("Missing Song activation");
      expect(activation).toMatchObject({
        originZone: "song-deck",
        paidCostKind: "aria",
        isCopy: false,
      });
      expect(activation.cardId).not.toBe(original);
      expect(game.state.objects[activation.cardId]).toMatchObject({
        zone: "effects-stack",
        copy: { sourceObjectId: original },
      });
      expect(game.state.objects[original]).toMatchObject({ zone: "song-deck", facing: "face-up" });
      expect(opponentView(game)).toMatchObject({
        count: 2,
        revealedObjects: index < 2 ? [{ definitionId: first.canonicalId }] : expect.any(Array),
      });
      expect(champion(game).counters.aria ?? 0).toBe(4 - 2 * index);
      expect(game.state.stack.map((item) => item.kind)).toEqual(
        index === 1 ? ["card-activation"] : ["card-activation", "triggered-ability"],
      );
      const size = p.zone("hand").length;
      game = restart(game);
      resolve(game);
      expect(game.state.objects[activation.cardId]).toBeUndefined();
      expect(player(game).zone("hand")).toHaveLength(size + 1);
      expect(empower(game)).toBe(index === 2 ? 2 : 1);
    }
    expect(player(game).zone("song-deck")).toHaveLength(2);
    expect(player(game).cards(first, { zone: "graveyard" })).toHaveLength(0);
  });
  it("orders two deferred activations of one name and creates only its first trigger", () => {
    const game = setup();
    activate(game, grant);
    activate(game, twice);
    for (let i = 0; i < 2; i++) {
      choose(game, first);
      player(game).execute(command(game, {}));
    }
    expect(game.state.stack.map((item) => item.kind)).toEqual([
      "card-activation",
      "card-activation",
      "triggered-ability",
    ]);
    expect(champion(game).counters.aria).toBe(2);
    resolve(game);
    expect(empower(game)).toBe(1);
    expect(player(game).cards(first)).toHaveLength(1);
  });
});
