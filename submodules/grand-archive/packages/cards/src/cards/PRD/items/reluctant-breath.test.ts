import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { aethercloakSentinel } from "../../DTR/allies/aethercloak-sentinel.ts";
import { reluctantBreath } from "./reluctant-breath.ts";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";
import { lesserBoonOfDistance } from "../../PP1/boons/lesser-boon-of-distance.ts";
import { greaterBoonOfDetachment } from "../../PP1/boons/greater-boon-of-detachment.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";

/** @covers xfheZavYZm-a1 */
for (const actor of ["p1", "p2"])
  it(`${actor}: Hindered enters rested and wakes on its controller's next turn`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(reluctantBreath, false, "activation-discount"),
    );
    const deck = Array.from({ length: 5 }, () => woodlandSquirrels);
    const owner = { champion, zones: { "material-deck": [reluctantBreath], "main-deck": deck } };
    const foe = { champion, zones: { "main-deck": deck } };
    const game = GrandArchiveTestEngine.startFixture({
      phase: "materialize",
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor);
    const source = p.card(reluctantBreath);
    p.materialize(source);
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]!.zone).toBe("field");
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
    advanceToMain(game, actor, game.state.turn.number);
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(false);
  });

/** @covers xfheZavYZm-a2 */
for (const actor of ["p1", "p2"])
  for (const [ownCount, opposingCount] of [
    [0, 1],
    [0, 2],
    [2, 3],
    [2, 4],
  ] as const)
    it(`${actor}: ${opposingCount} opposing allies and ${ownCount} own allies`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(reluctantBreath, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: {
          field: [reluctantBreath, ...Array.from({ length: ownCount }, () => woodlandSquirrels)],
        },
      };
      const foe = {
        champion,
        zones: { field: Array.from({ length: opposingCount }, () => woodlandSquirrels) },
      };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor);
      const q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(reluctantBreath);
      const target = q.cards(woodlandSquirrels, { zone: "field" })[0]!;
      const command = () =>
        p.activateAbility(source, "xfheZavYZm-a2", { targets: { "target-1": [target.objectId] } });
      if (opposingCount < ownCount + 2) {
        const before = structuredClone(game.state);
        expect(command).toThrow();
        expect(game.state).toEqual(before);
        return;
      }
      if (ownCount) {
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(source, "xfheZavYZm-a2", {
            targets: { "target-1": [p.cards(woodlandSquirrels, { zone: "field" })[0]!.objectId] },
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      command();
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      expect(game.state.objects[target.objectId]!.zone).toBe("field");
      passEffectsStack(game);
      expect(game.state.objects[target.objectId]!.zone).toBe("memory");
      expect(q.zone("memory").map((card) => card.objectId)).toContain(target.objectId);
      expect(q.cards(woodlandSquirrels, { zone: "field" })).toHaveLength(opposingCount - 1);
    });

for (const actor of ["p1", "p2"])
  it(`${actor}: Spellshroud prevents choosing the protected ally`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(reluctantBreath, false, "activation-discount"),
    );
    const owner = { champion, zones: { field: [reluctantBreath] } };
    const foe = { champion, zones: { field: [aethercloakSentinel, woodlandSquirrels] } };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor);
    const q = game.player(actor === "p1" ? "p2" : "p1");
    const source = p.card(reluctantBreath);
    const protectedAlly = q.card(aethercloakSentinel);
    const before = structuredClone(game.state);
    expect(() =>
      p.activateAbility(source, "xfheZavYZm-a2", {
        targets: { "target-1": [protectedAlly.objectId] },
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    const legal = q.card(woodlandSquirrels);
    p.activateAbility(source, "xfheZavYZm-a2", { targets: { "target-1": [legal.objectId] } });
    passEffectsStack(game);
    expect(game.state.objects[legal.objectId]!.zone).toBe("memory");
    expect(game.state.objects[protectedAlly.objectId]!.zone).toBe("field");
  });

it("checks each opponent separately in a three-player game", () => {
  const base = enableAllTestElements(
    createClassBonusTestChampion(reluctantBreath, false, "activation-discount"),
  );
  const champion: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...requireSingleFace(base),
        abilities: [
          {
            id: "reluctant-setup-a1",
            kind: "activated",
            activation: "ability",
            text: "Synthetic setup.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "sequence",
              effects: [
                {
                  kind: "generate",
                  card: reluctantBreath.canonicalId,
                  player: "controller",
                  destination: { zone: "field" },
                },
                {
                  kind: "wake",
                  subject: {
                    kind: "each",
                    collection: {
                      zones: ["field"],
                      player: "controller",
                      filter: { kind: "name", value: "Reluctant Breath" },
                    },
                  },
                },
                {
                  kind: "for-each-player",
                  players: "each-opponent",
                  bindEachAs: "opponent",
                  effect: {
                    kind: "generate",
                    card: woodlandSquirrels.canonicalId,
                    player: { binding: "opponent" },
                    destination: { zone: "field" },
                  },
                },
              ],
            },
          },
          {
            id: "reluctant-setup-a2",
            kind: "activated",
            activation: "ability",
            text: "Synthetic setup.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "generate",
              card: woodlandSquirrels.canonicalId,
              player: "controller",
              destination: { zone: "field" },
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
    mainDeck: [{ definitionId: woodlandSquirrels.canonicalId, count: 15 }],
    materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
    pantheon: {
      lesserBoonDefinitionId: lesserBoonOfDistance.canonicalId,
      greaterBoonDefinitionId: greaterBoonOfDetachment.canonicalId,
      barrierDefinitionId: pantheonBarrier.canonicalId,
    },
  });
  const game = GrandArchiveTestEngine.start(
    [
      champion,
      reluctantBreath,
      woodlandSquirrels,
      lesserBoonOfDistance,
      greaterBoonOfDetachment,
      pantheonBarrier,
    ],
    {
      mode: "pantheon",
      randomSeed: 47,
      firstPlayerId: "p1",
      players: [setup("p1"), setup("p2"), setup("p3")],
    },
    { validateDeckConstruction: false, skipPregameForTests: true },
  );
  const p = game.player("p1"),
    q = game.player("p2"),
    r = game.player("p3");
  p.activateAbility(champion, "reluctant-setup-a1");
  passEffectsStack(game);
  const source = p.card(reluctantBreath);
  const target = r.card(woodlandSquirrels);
  const command = () =>
    p.activateAbility(source, "xfheZavYZm-a2", { targets: { "target-1": [target.objectId] } });
  const before = structuredClone(game.state);
  expect(command).toThrow();
  expect(game.state).toEqual(before);
  p.pass();
  q.activateAbility(champion, "reluctant-setup-a2");
  passEffectsStack(game);
  command();
  passEffectsStack(game);
  expect(game.state.objects[target.objectId]!.zone).toBe("memory");
  expect(q.cards(woodlandSquirrels, { zone: "field" })).toHaveLength(2);
});
