import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { cooktechMixer } from "./cooktech-mixer.ts";

/** @covers yZBIpXIDIo-a2 */
for (const actor of ["p1", "p2"])
  it(`${actor}: sacrifice the Mixer and a Powercell, damage each champion and draw into memory`, () => {
    const champion = createClassBonusTestChampion(cooktechMixer, false, "activation-discount");
    const owner = {
      champion,
      zones: {
        field: [cooktechMixer, powercell],
        "main-deck": [woodlandSquirrels, woodlandSquirrels],
      },
    };
    const foe = { champion, zones: { field: [powercell], "main-deck": [woodlandSquirrels] } };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      source = p.card(cooktechMixer),
      cell = p.card(powercell),
      top = p.zone("main-deck")[0]!;
    const before = structuredClone(game.state);
    for (const choices of [
      [],
      [source.objectId],
      [q.card(powercell).objectId],
      [cell.objectId, cell.objectId],
    ]) {
      expect(() =>
        p.activateAbility(source, "yZBIpXIDIo-a2", { costSelections: [choices] }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    p.activateAbility(source, "yZBIpXIDIo-a2", { costSelections: [[cell.objectId]] });
    expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
    expect(game.state.objects[cell.objectId]?.zone).not.toBe("field");
    expect(game.markedDamage(p.card(champion).objectId)).toBe(0);
    passEffectsStack(game);
    expect(game.markedDamage(p.card(champion).objectId)).toBe(3);
    expect(game.markedDamage(q.card(champion).objectId)).toBe(3);
    expect(p.zone("memory").map((c) => c.objectId)).toContain(top.objectId);
    expect(q.cards(powercell, { zone: "field" })).toHaveLength(1);
  });

import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain } from "../../../testing/decisions.ts";
import { hotCake } from "./hot-cake.ts";

/** @covers yZBIpXIDIo-a1 */
for (const actor of ["p1", "p2"])
  for (const expired of [false, true])
    it(`${actor}: the next Food activation discount expires=${expired}`, () => {
      const champion = enableAllTestElements(
          createClassBonusTestChampion(cooktechMixer, false, "activation-discount"),
        ),
        deck = Array.from({ length: 8 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [cooktechMixer],
          hand: [hotCake, hotCake, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
          "main-deck": deck,
        },
      };
      const foe = { champion, zones: { "main-deck": deck } };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        source = p.card(cooktechMixer),
        pay = (n: number) =>
          p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      p.activateAbility(source, "yZBIpXIDIo-a1");
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      passEffectsStack(game);
      if (expired) advanceToMain(game, actor, game.state.turn.number);
      p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
      passEffectsStack(game);
      const first = p.cards(hotCake, { zone: "hand" })[0]!,
        price = expired ? 3 : 1,
        before = structuredClone(game.state);
      expect(() => p.activate(first, { reservePayment: pay(price - 1) })).toThrow();
      expect(game.state).toEqual(before);
      p.activate(first, { reservePayment: pay(price) });
      passEffectsStack(game);
      const second = p.card(hotCake, { zone: "hand" }),
        after = structuredClone(game.state);
      expect(() => p.activate(second, { reservePayment: pay(1) })).toThrow();
      expect(game.state).toEqual(after);
      p.activate(second, { reservePayment: pay(3) });
      passEffectsStack(game);
      expect(p.zone("memory")).toHaveLength(price + 3);
    });

import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";
import { lesserBoonOfApollo } from "../../PP1/boons/lesser-boon-of-apollo.ts";
import { greaterBoonOfHorses } from "../../PP1/boons/greater-boon-of-horses.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";

it("damages every champion and draws in a three-player game", () => {
  const base = createClassBonusTestChampion(cooktechMixer, false, "activation-discount");
  const champion: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...requireSingleFace(base),
        abilities: [
          {
            id: "mixer-multiplayer-setup-a1",
            kind: "activated",
            activation: "ability",
            text: "Set up the Mixer and Powercell.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "sequence",
              effects: [
                {
                  kind: "generate",
                  card: cooktechMixer.canonicalId,
                  player: "controller",
                  destination: { zone: "field" },
                },
                { kind: "summon", object: "Powercell", controller: "controller" },
              ],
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
    mainDeck: [{ definitionId: woodlandSquirrels.canonicalId, count: 10 }],
    materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
    pantheon: {
      lesserBoonDefinitionId: lesserBoonOfApollo.canonicalId,
      greaterBoonDefinitionId: greaterBoonOfHorses.canonicalId,
      barrierDefinitionId: pantheonBarrier.canonicalId,
    },
  });
  const game = GrandArchiveTestEngine.start(
    [
      champion,
      woodlandSquirrels,
      cooktechMixer,
      powercell,
      lesserBoonOfApollo,
      greaterBoonOfHorses,
      pantheonBarrier,
    ],
    {
      mode: "pantheon",
      firstPlayerId: "p1",
      randomSeed: 3,
      players: [setup("p1"), setup("p2"), setup("p3")],
    },
    { validateDeckConstruction: false, skipPregameForTests: true },
  );
  const p = game.player("p1"),
    q = game.player("p2"),
    r = game.player("p3");
  p.activateAbility(p.card(champion), "mixer-multiplayer-setup-a1");
  passEffectsStack(game);
  const top = p.zone("main-deck")[0]!,
    source = p.card(cooktechMixer),
    cell = p.card(powercell);
  p.activateAbility(source, "yZBIpXIDIo-a2", { costSelections: [[cell.objectId]] });
  passEffectsStack(game);
  expect(game.state.objects[source.objectId]?.zone).not.toBe("field");
  expect(game.state.objects[cell.objectId]?.zone).not.toBe("field");
  for (const player of [p, q, r])
    expect(game.state.objects[player.card(pantheonBarrier).objectId]!.counters.durability).toBe(3);
  expect(p.zone("memory").map((c) => c.objectId)).toContain(top.objectId);
});
