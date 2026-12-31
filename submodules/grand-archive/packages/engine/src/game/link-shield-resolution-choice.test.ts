import { expect, it } from "vitest";
import {
  aquatechShield,
  spiritOfWater,
  woodlandSquirrels,
  giantTortoise,
} from "@tcg/grand-archive-cards";
import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveCard,
  GrandArchiveEffect,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";
import { grandArchiveMaximumSacrificeGroupSize } from "./link.ts";

function settle(game: GrandArchiveTestEngine) {
  for (let i = 0; i < 30 && game.state.stack.length && !game.state.decision; i++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    game.player(wait.playerId).pass();
  }
}
function fixture(
  other = true,
  wrapper: "direct" | "sequence" | "attempt" = "direct",
  anyNumber = false,
  optional = false,
) {
  if (aquatechShield.layout.kind !== "single-faced") throw new Error("Expected face");
  const sacrifice: GrandArchiveEffect = {
    kind: "sacrifice",
    subject: { kind: "bound", binding: "chosen" },
  };
  const nested: GrandArchiveEffect =
    wrapper === "direct"
      ? sacrifice
      : wrapper === "sequence"
        ? { kind: "sequence", effects: [sacrifice, { kind: "no-op" }] }
        : { kind: "attempt", bindSucceededAs: "paid", effect: sacrifice };
  let source: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
    canonicalId: "shield-resolution-action",
    slug: "shield-resolution-action",
    definitionKind: "card",
    layout: {
      kind: "single-faced",
      face: {
        id: "shield-resolution-action:face:default",
        catalogId: "shield-resolution-action",
        name: "Shield resolution action",
        cost: { kind: "reserve", amount: 0 },
        elements: ["NORM"],
        stats: {},
        speed: "fast",
        typeLine: { supertypes: [], types: ["ACTION"], classes: ["MAGE"], subtypes: ["SPELL"] },
        rulesText: "Choose objects to sacrifice.",
        abilities: [
          {
            id: "shieldResolution-a1",
            kind: "card-resolution",
            text: "Choose objects to sacrifice.",
            effect: {
              kind: "choose",
              selection: {
                id: "chosen",
                kind: "choice",
                declared: "resolution",
                chooser: "controller",
                count: anyNumber ? { kind: "any-number" } : { kind: "exactly", amount: 2 },
                candidates: {
                  kind: "object",
                  zones: ["field"],
                  player: "controller",
                  filter: { kind: "type", oneOf: ["ALLY", "ITEM"] },
                },
              },
              effect: nested,
            },
          },
        ],
      },
    },
  };
  if (optional) {
    if (source.layout.kind !== "single-faced") throw new Error("Expected face");
    const original = source.layout.face.abilities[0];
    if (original?.kind !== "card-resolution" || !original.effect)
      throw new Error("Expected effect");
    source = {
      ...source,
      layout: {
        kind: "single-faced",
        face: {
          ...source.layout.face,
          abilities: [
            {
              ...original,
              effect: {
                kind: "optional",
                player: "controller",
                allOrNothing: true,
                effect: original.effect,
              },
            },
          ],
        },
      },
    };
  }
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
  p.activate(aquatechShield, {
    targets: { "intrinsic-link-target": [host] },
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((card) => ({ kind: "card", cardId: card.objectId })),
  });
  settle(game);
  p.activate(source);
  settle(game);
  return { game, host, shield };
}
function restored(game: GrandArchiveTestEngine) {
  return GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
}

it.each(["direct", "sequence", "attempt"] as const)(
  "rejects both pair orders and accepts an unrelated second object: %s",
  (wrapper) => {
    const { game, host, shield } = fixture(true, wrapper);
    const copy = restored(game);
    for (const branch of [game, copy]) {
      const p = branch.player("p1"),
        decision = branch.state.decision;
      if (decision?.kind !== "resolve-effect-choice") throw new Error("Expected choice");
      expect(decision.selection.sacrificeGroup).toBe(true);
      const before = structuredClone(branch.state);
      for (const answer of [
        [host, shield],
        [shield, host],
      ]) {
        const result = p.expectFailure({
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer,
        });
        expect(result.message).toMatch(/Link Shield/);
        expect(branch.state).toEqual(before);
      }
      const other = p.card(giantTortoise).objectId;
      p.execute({
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: [host, other],
      });
      settle(branch);
      expect(branch.state.decision).toBeNull();
      expect(branch.state.stack).toHaveLength(0);
      expect(branch.state.objects[host]?.zone).toBe("field");
      expect(branch.state.objects[shield]?.zone).toBe("graveyard");
      expect(branch.state.objects[other]?.zone).toBe("graveyard");
    }
    expect(game.state).toEqual(copy.state);
  },
);

it.each(["host", "shield"] as const)(
  "requires one legal sacrifice when only the protected pair exists: %s",
  (chosen) => {
    const { game, host, shield } = fixture(false);
    for (const branch of [game, restored(game)]) {
      const decision = branch.state.decision;
      if (decision?.kind !== "resolve-effect-choice") throw new Error("Expected shortfall choice");
      expect(decision.selection.count).toEqual({ kind: "exactly", amount: 1 });
      const p = branch.player("p1");
      for (const answer of [[], [host, shield]])
        p.expectFailure({
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer,
        });
      p.execute({
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: [chosen === "host" ? host : shield],
      });
      settle(branch);
      expect(branch.state.decision).toBeNull();
      expect(branch.state.stack).toHaveLength(0);
      expect(branch.state.objects[host]?.zone).toBe("field");
      expect(branch.state.objects[shield]?.zone).toBe("graveyard");
    }
  },
);

it("can decline an any-number sacrifice without losing the shield or host", () => {
  const { game, host, shield } = fixture(false, "direct", true);
  const decision = game.state.decision;
  if (decision?.kind !== "resolve-effect-choice") throw new Error("Expected choice");
  expect(decision.selection.count).toEqual({ kind: "between", minimum: 0, maximum: 1 });
  game.player("p1").execute({
    move: "answer-decision",
    decisionId: decision.id,
    stateVersion: decision.stateVersion,
    answer: [],
  });
  settle(game);
  expect(game.state.stack).toHaveLength(0);
  expect(game.state.objects[host]?.zone).toBe("field");
  expect(game.state.objects[shield]?.zone).toBe("field");
});

it("cannot partially fulfill an optional two-object sacrifice with a protected pair", () => {
  const { game, host, shield } = fixture(false, "direct", false, true);
  const decision = game.state.decision;
  if (decision) {
    expect(decision.kind).toBe("resolve-optional-effect");
    const before = structuredClone(game.state);
    game
      .player("p1")
      .expectFailure({
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: true,
      });
    expect(game.state).toEqual(before);
    game
      .player("p1")
      .execute({
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: false,
      });
  }
  settle(game);
  expect(game.state.stack).toHaveLength(0);
  expect(game.state.objects[host]?.zone).toBe("field");
  expect(game.state.objects[shield]?.zone).toBe("field");
});

it("computes sacrifice capacity for chains, stars, cycles and mixed components", () => {
  if (aquatechShield.layout.kind !== "single-faced") throw new Error("Expected face");
  const unit: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
    ...aquatechShield,
    layout: {
      kind: "single-faced",
      face: {
        ...aquatechShield.layout.face,
        typeLine: { supertypes: [], types: ["ALLY"], classes: ["WARRIOR"], subtypes: [] },
        stats: { life: 10, power: 0 },
      },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfWater,
      zones: { field: Array.from({ length: 6 }, () => unit) },
    },
    playerTwo: { id: "p2", champion: spiritOfWater },
  });
  const ids = game
    .player("p1")
    .cards(unit)
    .map((card) => card.objectId);
  const graphs = [
    [-1, 0, 1, 2, 3, 4],
    [-1, 0, 0, 0, 0, 0],
    [1, 2, 0, -1, -1, -1],
    [1, 2, 3, 0, -1, -1],
    [1, 2, 0, 2, 3, -1],
  ];
  let seed = 9183;
  for (let n = 0; n < 50; n++)
    graphs.push(
      ids.map((_, index) => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const host = (seed % 7) - 1;
        return host === index ? -1 : host;
      }),
    );
  for (const hosts of graphs) {
    const state = { ...game.state, objects: { ...game.state.objects } };
    for (let i = 0; i < ids.length; i++) {
      const host = hosts[i]!;
      state.objects[ids[i]!] = {
        ...state.objects[ids[i]!]!,
        ...(host >= 0 ? { hostId: ids[host]! } : {}),
      };
    }
    let expected = 0;
    for (let mask = 0; mask < 1 << ids.length; mask++) {
      if (hosts.some((host, i) => host >= 0 && mask & (1 << i) && mask & (1 << host))) continue;
      expected = Math.max(expected, ids.filter((_, i) => mask & (1 << i)).length);
    }
    expect(
      grandArchiveMaximumSacrificeGroupSize(game.program, state, ids),
      JSON.stringify(hosts),
    ).toBe(expected);
  }
});
