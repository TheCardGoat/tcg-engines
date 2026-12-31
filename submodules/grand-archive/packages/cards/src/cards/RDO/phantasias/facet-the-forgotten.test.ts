import { expect, it } from "vitest";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  projectGrandArchiveViewerLog,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  facetTheForgotten,
  merlinMemoriteVassal,
  merlinAmethystsGlow,
  merlinBrilliantVestige,
  spiritOfFire,
  spiritOfWater,
  waterBarrier,
  reclaim,
  spiritOfWind,
  woodlandSquirrels,
  freezingGambit,
  lorraineWanderingWarrior,
  lorraineBlademaster,
  lorraineCruxKnight,
  idleThoughts,
} from "../../../index.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";

// Synthetic public actions isolate the printed control/field-duration boundary.
function boundaryAction(
  kind: "change-control" | "destroy",
): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  if (idleThoughts.layout.kind !== "single-faced") throw new Error("Expected face");
  return {
    ...idleThoughts,
    canonicalId: `facet-${kind}`,
    slug: `facet-${kind}`,
    layout: {
      kind: "single-faced",
      face: {
        ...idleThoughts.layout.face,
        id: `facet-${kind}:face:default`,
        catalogId: `facet-${kind}`,
        name: `Facet ${kind} boundary`,
        cost: { kind: "reserve", amount: 0 },
        speed: "fast",
        abilities: [
          {
            id: `facet-${kind}-a1`,
            kind: "card-resolution",
            text: "Explicit duration boundary control",
            targets: [
              {
                id: "target",
                kind: "target",
                declared: "announcement",
                chooser: "controller",
                count: { kind: "exactly", amount: 1 },
                candidates: {
                  kind: "object",
                  zones: ["field"],
                  filter: { kind: "type", oneOf: ["PHANTASIA"] },
                },
              },
            ],
            effect:
              kind === "change-control"
                ? { kind, subject: { kind: "bound", binding: "target" }, controller: "opponent" }
                : { kind, subject: { kind: "bound", binding: "target" } },
          },
        ],
      },
    },
  };
}
const transfer = boundaryAction("change-control"),
  remove = boundaryAction("destroy");
function setup(
  actor: string,
  target: typeof waterBarrier = waterBarrier,
  options: { merlin?: boolean; empty?: boolean; ally?: boolean } = {},
) {
  const other = actor === "p1" ? "p2" : "p1";
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: actor,
      champion: spiritOfFire,
      lineage:
        options.merlin === false
          ? [lorraineWanderingWarrior, lorraineBlademaster, lorraineCruxKnight]
          : [merlinMemoriteVassal, merlinAmethystsGlow, merlinBrilliantVestige],
      zones: {
        field: options.ally ? [woodlandSquirrels] : [],
        hand: [
          facetTheForgotten,
          transfer,
          remove,
          ...Array.from({ length: 5 }, () => woodlandSquirrels),
        ],
      },
    },
    playerTwo: {
      id: other,
      champion: target === reclaim ? spiritOfWind : spiritOfWater,
      zones: {
        memory: options.empty ? [] : [target],
        field: target === reclaim ? [woodlandSquirrels] : [],
        hand: [transfer, target, ...Array.from({ length: 3 }, () => woodlandSquirrels)],
      },
    },
  });
  const p = game.player(actor);
  p.activate(facetTheForgotten, {
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  passEffectsStack(game);
  return { game, actor, other };
}
function restore(game: GrandArchiveTestEngine) {
  return GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
}
function reachSelection(f: ReturnType<typeof setup>) {
  answerDecision(f.game, "announce-triggered-ability", {
    targets: { "target-opponent": [f.game.player(f.other).id] },
  });
  passEffectsStack(f.game);
}
function activateSelected(f: ReturnType<typeof setup>, target: typeof waterBarrier = waterBarrier) {
  reachSelection(f);
  const selected = f.game.player(f.other).card(target, { zone: "memory" }).objectId;
  const before = f.game.state;
  expect(() =>
    answerDecision(f.game, "resolve-effect-choice", [
      f.game.player(f.actor).card(transfer).objectId,
    ]),
  ).toThrow();
  expect(f.game.state).toEqual(before);
  answerDecision(f.game, "resolve-effect-choice", [selected]);
  answerDecision(f.game, "resolve-optional-effect", true);
  f.game = restore(f.game);
  expect(f.game.state.decision).toMatchObject({
    kind: "announce-effect-activation",
    payCosts: false,
    ignoreElementRequirements: true,
    cardId: selected,
    playerId: f.actor,
  });
  answerDecision(
    f.game,
    "announce-effect-activation",
    target === freezingGambit
      ? {
          modeIds: ["mode-2"],
          targets: { "target-1": [f.game.player(f.other).card(spiritOfWater).objectId] },
        }
      : {},
  );
  expect(f.game.state.objects[selected]).toMatchObject({
    zone: "effects-stack",
    ownerId: f.other,
    controllerId: f.actor,
  });
  if (target === freezingGambit) {
    expect(
      f.game.state.stack.find((item) => "cardId" in item && item.cardId === selected),
    ).toMatchObject({
      kind: "card-activation",
      controllerId: f.actor,
      targets: [
        { binding: "target-1", targetIds: [f.game.player(f.other).card(spiritOfWater).objectId] },
      ],
      selectedModeIds: ["mode-2"],
    });
  }
  passEffectsStack(f.game);
  return selected;
}
function opponentSameNameAllowed(f: ReturnType<typeof setup>) {
  const copy = restore(f.game);
  if (copy.state.opportunity?.holderId !== copy.player(f.other).id) copy.player(f.actor).pass();
  const q = copy.player(f.other);
  return q.tryExecute({
    move: "activate-card",
    cardId: q.card(waterBarrier, { zone: "hand" }).objectId,
    reservePayment: q
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  }).ok;
}
/** @covers snXzdCvSHL-a1 */
for (const actor of ["p1", "p2"]) {
  it(`${actor}: only the targeted opponent's memory is exposed to the controller during the choice`, () => {
    const f = setup(actor);
    const p = f.game.player(actor);
    const q = f.game.player(f.other);
    const opponentMemory = () => p.view().players.find((seat) => seat.id === q.id)!.zones.memory;
    expect(opponentMemory()).toMatchObject({ visibility: "hidden", revealedObjects: [] });
    const before = f.game.state;
    expect(() =>
      answerDecision(f.game, "announce-triggered-ability", {
        targets: { "target-opponent": [p.id] },
      }),
    ).toThrow();
    expect(f.game.state).toEqual(before);
    reachSelection(f);
    const selected = q.card(waterBarrier, { zone: "memory" }).objectId;
    expect(projectGrandArchiveViewerLog(f.game.program, f.game.state, p.id)).toContainEqual(
      expect.objectContaining({
        key: "grand-archive.cards.looked-at.private",
        values: { playerId: p.id, cardNames: "Water Barrier" },
      }),
    );
    expect(projectGrandArchiveViewerLog(f.game.program, f.game.state, q.id)).toContainEqual(
      expect.objectContaining({
        key: "grand-archive.cards.looked-at",
        values: { playerId: p.id, count: 1 },
      }),
    );
    expect(q.view().decision).toBeNull();
    const choice = f.game.state;
    expect(() =>
      answerDecision(f.game, "resolve-effect-choice", [p.zone("memory")[0]!.objectId]),
    ).toThrow();
    expect(f.game.state).toEqual(choice);
    answerDecision(f.game, "resolve-effect-choice", []);
    passEffectsStack(f.game);
    expect(opponentMemory()).toMatchObject({ visibility: "hidden", revealedObjects: [] });
    expect(f.game.state.objects[selected]?.zone).toBe("memory");
    expect(f.game.state.decision).toBeNull();
    expect(opponentSameNameAllowed(f)).toBe(true);
  });

  it(`${actor}: steals a foreign-element spell without reserve and applies its name restriction`, () => {
    const f = setup(actor);
    const selected = activateSelected(f);
    expect(f.game.state.objects[selected]).toMatchObject({
      zone: "graveyard",
      ownerId: f.other,
      controllerId: f.other,
    });
    expect(f.game.player(actor).zone("memory")).toHaveLength(5);
    expect(f.game.player(f.other).zone("memory")).toHaveLength(0);
    expect(opponentSameNameAllowed(f)).toBe(false);
    expect(f.game.state.decision).toBeNull();
  });
  it(`${actor}: waives additional Chessman sacrifice but preserves the chosen mode and target`, () => {
    const f = setup(actor, freezingGambit);
    const selected = activateSelected(f, freezingGambit);
    expect(f.game.state.objects[selected]?.zone).toBe("graveyard");
    expect(f.game.player(actor).zone("memory")).toHaveLength(5);
    expect(f.game.player(actor).cards(woodlandSquirrels, { zone: "graveyard" })).toHaveLength(0);
    expect(f.game.state.decision).toBeNull();
  });
  it(`${actor}: declining activation leaves the opponent card and installs no restriction`, () => {
    const f = setup(actor);
    reachSelection(f);
    f.game = restore(f.game);
    answerDecision(f.game, "resolve-effect-choice", []);
    expect(f.game.player(f.other).cards(waterBarrier, { zone: "memory" })).toHaveLength(1);
    expect(opponentSameNameAllowed(f)).toBe(true);
    expect(f.game.state.decision).toBeNull();
  });
  it(`${actor}: an empty memory finishes the trigger without activation`, () => {
    const f = setup(actor, waterBarrier, { empty: true });
    reachSelection(f);
    expect(f.game.state.decision).toBeNull();
    expect(f.game.state.stack).toHaveLength(0);
    expect(opponentSameNameAllowed(f)).toBe(true);
  });
  it(`${actor}: the Merlin bonus is required`, () => {
    const f = setup(actor, waterBarrier, { merlin: false });
    expect(f.game.state.decision).toBeNull();
    expect(f.game.state.stack).toHaveLength(0);
    expect(f.game.player(f.other).cards(waterBarrier, { zone: "memory" })).toHaveLength(1);
    expect(opponentSameNameAllowed(f)).toBe(true);
  });
  it(`${actor}: losing and regaining Facet control toggles the restriction; leaving the field ends it`, () => {
    const f = setup(actor);
    activateSelected(f);
    const sourceId = f.game.player(actor).card(facetTheForgotten).objectId;
    expect(opponentSameNameAllowed(f)).toBe(false);
    const act = (who: string, card: typeof transfer) => {
      if (f.game.state.opportunity?.holderId !== f.game.player(who).id)
        f.game.player(who === actor ? f.other : actor).pass();
      f.game.player(who).activate(card, { targets: { target: [sourceId] } });
      passEffectsStack(f.game);
      f.game = restore(f.game);
    };
    act(actor, transfer);
    expect(f.game.state.objects[sourceId]?.controllerId).toBe(f.other);
    expect(opponentSameNameAllowed(f)).toBe(true);
    act(f.other, transfer);
    expect(f.game.state.objects[sourceId]?.controllerId).toBe(actor);
    expect(opponentSameNameAllowed(f)).toBe(false);
    act(actor, remove);
    expect(f.game.state.objects[sourceId]?.zone).toBe("graveyard");
    expect(opponentSameNameAllowed(f)).toBe(true);
  });
}

for (const actor of ["p1", "p2"]) {
  for (const declineAt of ["confirmation", "announcement"] as const) {
    it(`${actor}: declining a payable spell at ${declineAt} installs no restriction`, () => {
      const f = setup(actor);
      reachSelection(f);
      const id = f.game.player(f.other).card(waterBarrier, { zone: "memory" }).objectId;
      answerDecision(f.game, "resolve-effect-choice", [id]);
      f.game = restore(f.game);
      if (declineAt === "announcement") {
        answerDecision(f.game, "resolve-optional-effect", true);
        f.game = restore(f.game);
        answerDecision(f.game, "announce-effect-activation", false);
      } else {
        answerDecision(f.game, "resolve-optional-effect", false);
      }
      expect(f.game.state.decision).toBeNull();
      expect(f.game.state.stack).toHaveLength(0);
      expect(f.game.state.objects[id]?.zone).toBe("memory");
      expect(f.game.player(actor).zone("memory")).toHaveLength(5);
      expect(opponentSameNameAllowed(f)).toBe(true);
    });
  }
  it(`${actor}: completing a targeted activation imposes its name restriction`, () => {
    const f = setup(actor, reclaim, { ally: true });
    reachSelection(f);
    const id = f.game.player(f.other).card(reclaim, { zone: "memory" }).objectId;
    const ally = f.game.player(actor).card(woodlandSquirrels, { zone: "field" }).objectId;
    answerDecision(f.game, "resolve-effect-choice", [id]);
    answerDecision(f.game, "resolve-optional-effect", true);
    f.game = restore(f.game);
    answerDecision(f.game, "announce-effect-activation", { targets: { "target-1": [ally] } });
    expect(f.game.state.objects[id]?.zone).toBe("effects-stack");
    expect(opponentReclaimAllowed(f)).toBe(false);
    passEffectsStack(f.game);
    expect(f.game.state.objects[ally]?.zone).toBe("hand");
    expect(f.game.state.objects[id]?.zone).toBe("graveyard");
    expect(f.game.state.decision).toBeNull();
    expect(opponentReclaimAllowed(f)).toBe(false);
  });
  it(`${actor}: can decline impossible opponent Reclaim without imposing its name restriction`, () => {
    const f = setup(actor, reclaim);
    reachSelection(f);
    const id = f.game.player(f.other).card(reclaim, { zone: "memory" }).objectId;
    answerDecision(f.game, "resolve-effect-choice", [id]);
    answerDecision(f.game, "resolve-optional-effect", true);
    f.game = restore(f.game);
    const before = f.game.state;
    expect(() => answerDecision(f.game, "announce-effect-activation", {})).toThrow();
    expect(f.game.state).toEqual(before);
    expect(() =>
      answerDecision(f.game, "announce-effect-activation", {
        targets: {
          "target-1": [f.game.player(f.other).card(woodlandSquirrels, { zone: "field" }).objectId],
        },
      }),
    ).toThrow();
    expect(f.game.state).toEqual(before);
    answerDecision(f.game, "announce-effect-activation", false);
    expect(f.game.state.decision).toBeNull();
    expect(f.game.state.stack).toHaveLength(0);
    expect(f.game.state.objects[id]?.zone).toBe("memory");
    expect(f.game.player(actor).zone("memory")).toHaveLength(5);
    expect(opponentReclaimAllowed(f)).toBe(true);
  });
}
function opponentReclaimAllowed(f: ReturnType<typeof setup>) {
  const copy = restore(f.game);
  if (copy.state.opportunity?.holderId !== copy.player(f.other).id) copy.player(f.actor).pass();
  const q = copy.player(f.other);
  return q.tryExecute({
    move: "activate-card",
    cardId: q.card(reclaim, { zone: "hand" }).objectId,
    targets: { "target-1": [q.card(woodlandSquirrels, { zone: "field" }).objectId] },
    reservePayment: q
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 2)
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  }).ok;
}
