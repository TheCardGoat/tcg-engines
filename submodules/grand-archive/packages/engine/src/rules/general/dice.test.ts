import { GrandArchiveTestEngine } from "../../testing/test-engine.ts";
import {
  serializeGrandArchiveMatchSnapshot,
  restoreGrandArchiveMatchSnapshot,
} from "../../snapshot/snapshot.ts";
import { lesserBoonOfRakko, unstableVoltage } from "@tcg/grand-archive-cards";
import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { describe, expect, it } from "vitest";
import { grandArchivePlayerId, type GrandArchiveObjectId } from "../../game/identity.ts";
import {
  createGrandArchiveMatchInitialState,
  type GrandArchiveStandardPlayerSetup,
} from "../../procedures/game-flow/initialize.ts";
import { GrandArchiveTransactionKernel } from "../../kernel/kernel.ts";
import { createGrandArchiveMatchProgram } from "../../kernel/match-program.ts";
import { GrandArchiveMatchRuntime } from "../../procedures/game-flow/runtime.ts";

const champion: GrandArchiveAnyCard<GrandArchiveAbilityDefinition> = {
  canonicalId: "dice-champion",
  slug: "dice-champion",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "dice-champion:face:default",
      catalogId: "dice-champion",
      name: "Dice Champion",
      cost: { kind: "memory", amount: 0 },
      typeLine: {
        supertypes: [],
        types: ["CHAMPION"],
        classes: ["MAGE", "ANOMALY"],
        subtypes: ["MAGE", "ANOMALY"],
      },
      elements: ["ARCANE", "NORM"],
      stats: { level: 0, life: 30 },
      rulesText: "",
      abilities: [],
    },
  },
};

const ally: GrandArchiveAnyCard<GrandArchiveAbilityDefinition> = {
  canonicalId: "dice-ally",
  slug: "dice-ally",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "dice-ally:face:default",
      catalogId: "dice-ally",
      name: "Dice Ally",
      cost: { kind: "reserve", amount: 0 },
      typeLine: {
        supertypes: [],
        types: ["ALLY"],
        classes: ["MAGE"],
        subtypes: ["MAGE"],
      },
      elements: ["NORM"],
      stats: { power: 1, life: 20 },
      rulesText: "",
      abilities: [],
    },
  },
};

const filler: GrandArchiveAnyCard<GrandArchiveAbilityDefinition> = {
  canonicalId: "dice-filler",
  slug: "dice-filler",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "dice-filler:face:default",
      catalogId: "dice-filler",
      name: "Dice Filler",
      cost: { kind: "reserve", amount: 0 },
      typeLine: {
        supertypes: [],
        types: ["ACTION"],
        classes: ["MAGE"],
        subtypes: [],
      },
      elements: ["NORM"],
      speed: "slow",
      stats: {},
      rulesText: "",
      abilities: [],
    },
  },
};

function setup(definition: typeof lesserBoonOfRakko | typeof unstableVoltage) {
  const program = createGrandArchiveMatchProgram([champion, ally, filler, definition]);
  const player = (id: "p1" | "p2"): GrandArchiveStandardPlayerSetup => ({
    id,
    name: id,
    mainDeck: [
      { definitionId: definition.canonicalId, count: id === "p1" ? 1 : 0 },
      { definitionId: ally.canonicalId, count: 1 },
      { definitionId: filler.canonicalId, count: 9 },
    ],
    materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
    startingChampionDefinitionId: champion.canonicalId,
  });
  const initial = createGrandArchiveMatchInitialState(
    program,
    {
      mode: "standard",
      players: [player("p1"), player("p2")],
      firstPlayerId: "p1",
      randomSeed: 440,
    },
    { validateDeckConstruction: false, skipPregameForTests: true },
  );
  const p1 = grandArchivePlayerId("p1");
  const p2 = grandArchivePlayerId("p2");
  const source = Object.values(initial.objects).find(
    (object) => object.ownerId === p1 && object.definitionId === definition.canonicalId,
  );
  const target = Object.values(initial.objects).find(
    (object) => object.ownerId === p2 && object.definitionId === ally.canonicalId,
  );
  if (!source || !target) throw new Error("Missing dice fixture object");
  const paymentIds = Object.values(initial.objects)
    .filter((object) => object.ownerId === p1 && object.definitionId === filler.canonicalId)
    .slice(0, 3)
    .map((object) => object.id);
  const events = [
    {
      type: "object-moved" as const,
      objectId: source.id,
      from: source.zone,
      to: definition === lesserBoonOfRakko ? ("pantheon" as const) : ("hand" as const),
      entryFacing: "face-up" as const,
    },
    {
      type: "object-moved" as const,
      objectId: target.id,
      from: target.zone,
      to: "field" as const,
    },
    ...paymentIds.flatMap((objectId) =>
      initial.objects[objectId]!.zone === "hand"
        ? []
        : [
            {
              type: "object-moved" as const,
              objectId,
              from: initial.objects[objectId]!.zone,
              to: "hand" as const,
            },
          ],
    ),
  ];
  const prepared = new GrandArchiveTransactionKernel().transact(initial, events).state;
  return {
    runtime: new GrandArchiveMatchRuntime(program, prepared),
    p1,
    p2,
    sourceId: source.id,
    targetId: target.id,
    paymentIds,
  };
}

function resolveTop(
  runtime: GrandArchiveMatchRuntime,
  p1: ReturnType<typeof grandArchivePlayerId>,
  p2: ReturnType<typeof grandArchivePlayerId>,
) {
  const first = runtime.execute({ move: "pass" }, { playerId: p1 });
  if (!first.ok) throw new Error(first.message);
  const second = runtime.execute({ move: "pass" }, { playerId: p2 });
  if (!second.ok) throw new Error(second.message);
  return second;
}

function payments(ids: readonly GrandArchiveObjectId[]) {
  return ids.map((cardId) => ({ kind: "card" as const, cardId }));
}

describe("Grand Archive die calculations", () => {
  it("rolls Unstable Voltage's two D6 independently and deals their recorded total", () => {
    const fixture = setup(unstableVoltage);
    const activated = fixture.runtime.execute(
      {
        move: "activate-card",
        cardId: fixture.sourceId,
        targets: { "target-1": [fixture.targetId] },
        reservePayment: payments(fixture.paymentIds.slice(0, 2)),
      },
      { playerId: fixture.p1 },
    );
    if (!activated.ok) throw new Error(activated.message);
    const resolved = resolveTop(fixture.runtime, fixture.p1, fixture.p2);
    const rolls = resolved.events.flatMap((event) =>
      event.type === "random-state-changed" && event.result?.kind === "die-roll"
        ? [event.result]
        : [],
    );

    expect(rolls).toHaveLength(2);
    expect(rolls.every((roll) => roll.sides === 6 && roll.results.length === 1)).toBe(true);
    expect(fixture.runtime.state.objects[fixture.targetId]?.temporaryDamage).toBe(
      rolls.reduce((total, roll) => total + roll.total, 0),
    );
    expect(fixture.runtime.state.random.cursor).toBeGreaterThanOrEqual(2);
  });

  it("rolls Lesser Boon of Rakko's D6+D6 once and selects the matching branch", () => {
    const fixture = setup(lesserBoonOfRakko);
    fixture.runtime = new GrandArchiveMatchRuntime(
      createGrandArchiveMatchProgram([champion, ally, filler, lesserBoonOfRakko]),
      { ...fixture.runtime.state, random: { seed: 1, cursor: 0 } },
    );
    const activated = fixture.runtime.execute(
      {
        move: "activate-ability",
        sourceId: fixture.sourceId,
        abilityId: "V8aPGgLyh5-a1",
        reservePayment: payments(fixture.paymentIds),
      },
      { playerId: fixture.p1 },
    );
    if (!activated.ok) throw new Error(activated.message);
    const handBeforeResolution = fixture.runtime.state.zones[fixture.p1].hand.length;
    const resolved = resolveTop(fixture.runtime, fixture.p1, fixture.p2);
    const roll = resolved.events.find(
      (event) => event.type === "random-state-changed" && event.result?.kind === "die-roll",
    );
    if (!roll || roll.type !== "random-state-changed" || !roll.result) {
      throw new Error("Missing Rakko die roll");
    }

    expect(roll.result).toEqual({ kind: "die-roll", sides: 6, results: [4, 5], total: 9 });
    expect(fixture.runtime.state.zones[fixture.p1].hand).toHaveLength(handBeforeResolution + 1);
    expect(fixture.runtime.state.random).toEqual({ seed: 1, cursor: 2 });
  });
});

function adjustmentGame(seed: number, both = false, second = false) {
  if (ally.layout.kind !== "single-faced" || champion.layout.kind !== "single-faced")
    throw new Error("Missing die fixture faces");
  const modifier = {
    ...ally,
    layout: {
      kind: "single-faced",
      face: {
        ...ally.layout.face,
        abilities: [
          {
            id: "dice-mage-a1",
            kind: "static",
            staticKind: "effects",
            text: "Change a die by up to one.",
            effects: [
              {
                kind: "rule-modification",
                mode: "allow",
                action: "adjust-die-result",
                subject: { kind: "player", player: "each-player" },
                duration: { kind: "while-source-in-functional-zone" },
              },
            ],
          },
        ],
      },
    },
  } satisfies GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;
  const roller = {
    ...champion,
    layout: {
      kind: "single-faced",
      face: {
        ...champion.layout.face,
        abilities: [
          {
            id: "dice-champion-a1",
            kind: "activated",
            speed: "slow",
            activation: "ability",
            cost: { kind: "pay-reserve", amount: 0 },
            text: "Add counters equal to D6+D6.",
            effect: {
              kind: "add-counter",
              counter: "preparation",
              subject: { kind: "source" },
              amount: { kind: "die", sides: 6, count: 2 },
            },
          },
          {
            id: "dice-champion-a2",
            kind: "triggered",
            text: "Gain a counter for every 4.",
            trigger: {
              kind: "event",
              event: {
                name: "die-rolled",
                actor: "controller",
                ...(second ? { occurrence: { window: "this-turn", count: 2 } } : {}),
                amountComparison: { left: { kind: "event-amount" }, operator: "eq", right: 4 },
              },
            },
            effect: {
              kind: "add-counter",
              subject: { kind: "source" },
              counter: "buff",
              amount: 1,
            },
          },
        ],
      },
    },
  } satisfies GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;
  const setup = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion: roller,
      zones: { field: both ? [modifier] : [], "main-deck": [filler, filler] },
    },
    playerTwo: { champion: roller, zones: { field: [modifier], "main-deck": [filler, filler] } },
  });
  const game = GrandArchiveTestEngine.fromState(setup.program, {
    ...setup.state,
    random: { seed, cursor: 0 },
  });
  const p = game.player("player-one"),
    q = game.player("player-two");
  const id = p.card(roller).objectId;
  p.activateAbility(roller, "dice-champion-a1");
  game.resolveStackUntilChoice();
  return { game, p, q, id, modifier };
}
function submit(game: GrandArchiveTestEngine, answer: unknown) {
  const d = game.state.decision;
  if (!d) throw new Error("Expected die decision");
  game
    .player(d.playerId)
    .execute({ move: "answer-decision", decisionId: d.id, stateVersion: d.stateVersion, answer });
}
describe("Die Results 2.1", () => {
  it("resumes a cross-player choice once, even when both modified results are outside the die range", () => {
    const { game, p, q, id } = adjustmentGame(44);
    const d = game.state.decision;
    if (d?.kind !== "resolve-effect-choice") throw new Error("Expected die adjustment");
    expect(d).toMatchObject({ playerId: q.id, die: { index: 0, rolled: 6, current: 6, count: 2 } });
    expect(
      game
        .legalCommands(q.id)
        .flatMap((c) => (c.command.move === "answer-decision" ? [c.command.answer] : [])),
    ).toEqual([5, 6, 7]);
    expect(
      game.tryExecute(p.id, {
        move: "answer-decision",
        decisionId: d.id,
        stateVersion: d.stateVersion,
        answer: 7,
      }).ok,
    ).toBe(false);
    expect(() => submit(game, 8)).toThrow();
    submit(game, 7);
    expect(game.state.decision).toMatchObject({
      playerId: q.id,
      die: { index: 1, rolled: 1, current: 1, count: 2 },
    });
    const restored = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    for (const g of [game, restored]) {
      submit(g, 0);
      g.resolveStackUntilChoice();
      expect(g.state.objects[id]?.counters.preparation).toBe(7);
      expect(g.state.random).toEqual({ seed: 44, cursor: 2 });
      const rolls = g.state.eventHistory.filter(
        (e) => e.type === "random-state-changed" && e.result?.kind === "die-roll",
      );
      expect(rolls).toMatchObject([
        { actorId: p.id, result: { sides: 6, rolled: [6, 1], results: [7, 0], total: 7 } },
      ]);
    }
  });
  for (const change of [0, 1]) {
    it(`matches each individual modified value once (original rolls [3,3], increase=${change})`, () => {
      const { game, id } = adjustmentGame(27);
      submit(game, 3 + change);
      submit(game, 3 + change);
      const d = game.state.decision;
      if (d?.kind === "order-triggered-abilities") submit(game, d.pendingTriggerIds);
      game.resolveStackUntilChoice();
      expect(game.state.objects[id]?.counters.preparation).toBe(6 + 2 * change);
      expect(game.state.objects[id]?.counters.buff ?? 0).toBe(change * 2);
    });
  }
  it("counts the two equal dice as separate occurrences in a single event", () => {
    const { game, id } = adjustmentGame(27, false, true);
    submit(game, 4);
    submit(game, 4);
    game.resolveStackUntilChoice();
    expect(game.state.objects[id]?.counters.buff).toBe(1);
  });
  it("does not trigger on an original 4 after it becomes 5", () => {
    const { game, id } = adjustmentGame(10);
    submit(game, 5);
    submit(game, 5);
    game.resolveStackUntilChoice();
    expect(game.state.objects[id]?.counters.buff).toBeUndefined();
  });
  it("lets the roller choose the order independently for each die and gives each controller their own adjustment", () => {
    const { game, p, q, id, modifier } = adjustmentGame(27, true);
    for (const actor of [q, p]) {
      const d = game.state.decision;
      if (d?.kind !== "resolve-effect-choice" || d.selection.candidates.kind !== "option")
        throw new Error("Expected order choice");
      expect(d.playerId).toBe(p.id);
      submit(
        game,
        d.selection.candidates.options.find((key) =>
          key.includes(`:${actor.card(modifier).objectId}:`),
        ),
      );
      expect(game.state.decision).toMatchObject({ playerId: actor.id, die: { current: 3 } });
      submit(game, 4);
      expect(game.state.decision).toMatchObject({
        playerId: actor === q ? p.id : q.id,
        die: { current: 4 },
      });
      submit(game, 5);
    }
    game.resolveStackUntilChoice();
    expect(game.state.objects[id]?.counters.preparation).toBe(10);
    expect(game.state.objects[id]?.counters.buff).toBeUndefined();
  });
});
