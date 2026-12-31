import { expect, it } from "vitest";
import {
  aquatechShield,
  spiritOfWater,
  woodlandSquirrels,
  giantTortoise,
} from "@tcg/grand-archive-cards";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";
import { previewGrandArchiveAbilityActivation } from "../commands/ability-activation-preview.ts";

const source: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
  canonicalId: "shield-group-source",
  slug: "shield-group-source",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "shield-group-source:face:default",
      catalogId: "shield-group-source",
      name: "Shield group source",
      cost: { kind: "reserve", amount: 0 },
      elements: ["NORM"],
      stats: {},
      typeLine: { supertypes: [], types: ["ITEM"], classes: ["MAGE"], subtypes: [] },
      rulesText: "Test sacrifice requirements.",
      abilities: [
        {
          id: "shieldGroup-a1",
          kind: "activated",
          activation: "ability",
          text: "Sacrifice two objects: Gain a counter.",
          cost: {
            kind: "select-and-sacrifice",
            player: "controller",
            count: { kind: "exactly", amount: 2 },
          },
          effect: {
            kind: "add-counter",
            subject: { kind: "source" },
            counter: { named: "paid" },
            amount: 1,
          },
        },
        {
          id: "shieldGroup-a2",
          kind: "activated",
          activation: "ability",
          text: "Sacrifice two declared objects: Gain a counter.",
          targets: [
            {
              id: "objects",
              kind: "target",
              declared: "announcement",
              chooser: "controller",
              count: { kind: "exactly", amount: 2 },
              candidates: { kind: "object", zones: ["field"], player: "controller" },
            },
          ],
          cost: { kind: "sacrifice", subject: { kind: "bound", binding: "objects" } },
          effect: {
            kind: "add-counter",
            subject: { kind: "source" },
            counter: { named: "paid" },
            amount: 1,
          },
        },
      ],
    },
  },
};

function settle(game: GrandArchiveTestEngine) {
  for (let i = 0; i < 30 && game.state.stack.length && !game.state.decision; i++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    game.player(wait.playerId).pass();
  }
}
function fixture(plainLink = false) {
  if (aquatechShield.layout.kind !== "single-faced") throw new Error("Expected face");
  const shieldCard: GrandArchiveCard<GrandArchiveAbilityDefinition> = plainLink
    ? {
        ...aquatechShield,
        layout: {
          kind: "single-faced",
          face: {
            ...aquatechShield.layout.face,
            abilities: aquatechShield.layout.face.abilities.filter(
              (ability) => ability.id !== "C89p0c3Sqb-a2",
            ),
          },
        },
      }
    : aquatechShield;
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfWater,
      zones: {
        field: [source, woodlandSquirrels, giantTortoise],
        hand: [shieldCard, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
      },
    },
    playerTwo: { id: "p2", champion: spiritOfWater },
  });
  const p = game.player("p1");
  const host = p.card(woodlandSquirrels, { zone: "field" }).objectId;
  const shield = p.card(shieldCard).objectId;
  p.activate(shieldCard, {
    targets: { "intrinsic-link-target": [host] },
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .map((card) => ({ kind: "card", cardId: card.objectId })),
  });
  settle(game);
  expect(game.state.objects[shield]?.hostId).toBe(host);
  return {
    game,
    p,
    host,
    shield,
    other: p.card(giantTortoise).objectId,
    sourceId: p.card(source).objectId,
  };
}

it.each([
  { reversed: false, bound: false },
  { reversed: true, bound: false },
  { reversed: false, bound: true },
  { reversed: true, bound: true },
])("cannot pay a two-object sacrifice with the shield and its host: %o", ({ reversed, bound }) => {
  const { game, p, host, shield, sourceId } = fixture();
  const ids = reversed ? [shield, host] : [host, shield];
  const command = {
    move: "activate-ability",
    sourceId,
    abilityId: bound ? "shieldGroup-a2" : "shieldGroup-a1",
    ...(bound ? { targets: { objects: ids } } : { costSelections: [ids] }),
  } as const;
  const restored = GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(
      game.program,
      JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
    ),
  );
  for (const branch of [game, restored]) {
    const before = structuredClone(branch.state);
    expect(
      previewGrandArchiveAbilityActivation(branch.program, branch.state, {
        playerId: p.id,
        expectedStateVersion: branch.state.stateVersion,
        command,
      }).status,
    ).toBe("invalid");
    const result = branch.player(p.id).tryExecute(command);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("Expected invalid group");
    expect(result.message).toMatch(/Link Shield/);
    expect(branch.state).toEqual(before);
  }
});

it("can sacrifice the protected host and an unrelated object", () => {
  const { game, p, host, shield, other, sourceId } = fixture();
  p.activateAbility(source, "shieldGroup-a1", { costSelections: [[host, other]] });
  expect(game.state.objects[host]?.zone).toBe("field");
  expect(game.state.objects[shield]?.zone).toBe("graveyard");
  expect(game.state.objects[other]?.zone).toBe("graveyard");
  settle(game);
  expect(game.state.objects[sourceId]?.counters["named:paid"]).toBe(1);
});

it("can sacrifice the shield and an unrelated object without sacrificing the host", () => {
  const { game, p, host, shield, other, sourceId } = fixture();
  p.activateAbility(source, "shieldGroup-a1", { costSelections: [[shield, other]] });
  expect(game.state.objects[host]?.zone).toBe("field");
  expect(game.state.objects[shield]?.zone).toBe("graveyard");
  expect(game.state.objects[other]?.zone).toBe("graveyard");
  settle(game);
  expect(game.state.objects[sourceId]?.counters["named:paid"]).toBe(1);
});

it("does not forbid paying with an ordinary Link and its host", () => {
  const { game, p, host, shield, sourceId } = fixture(true);
  p.activateAbility(source, "shieldGroup-a1", { costSelections: [[shield, host]] });
  expect(game.state.objects[host]?.zone).toBe("graveyard");
  expect(game.state.objects[shield]?.zone).toBe("graveyard");
  settle(game);
  expect(game.state.objects[sourceId]?.counters["named:paid"]).toBe(1);
});
