import { describe, it, expect } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  decodeGrandArchiveCommand,
  previewGrandArchiveMaterialization,
} from "@tcg/grand-archive-engine/simulator";
import { bandOfBurningVerdict } from "./cards/P25/items/band-of-burning-verdict.ts";
import { nippingKicker } from "./cards/RDO/actions/nipping-kicker.ts";
import { spiritOfFire } from "./cards/DOA/champions/spirit-of-fire.ts";
import { spiritOfWind } from "./cards/DOA/champions/spirit-of-wind.ts";
import { silvieWildsWhisperer } from "./cards/DOA/champions/silvie-wilds-whisperer.ts";
import { powercell } from "./cards/MRC/tokens/powercell.ts";
import { woodlandSquirrels } from "./cards/DOA/allies/woodland-squirrels.ts";
import { passEffectsStack } from "./testing/decisions.ts";
import {
  charredReminder,
  ramDroid,
  stirredSentiments,
  cognoidCycler,
  cognoidEnergizer,
  hyperramHydroid,
  ciriattoTurbineOverdroid,
} from "./testing/review-set.ts";

function fixture() {
  const game = GrandArchiveTestEngine.startFixture({
    phase: "materialize",
    playerOne: {
      champion: spiritOfFire,
      zones: {
        field: [ramDroid, charredReminder, woodlandSquirrels],
        "material-deck": [bandOfBurningVerdict, cognoidCycler],
        graveyard: [nippingKicker],
        memory: [woodlandSquirrels, woodlandSquirrels],
        "main-deck": [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
      },
    },
    playerTwo: { champion: spiritOfFire, zones: { field: [stirredSentiments] } },
  });
  const p = game.player("player-one");
  const active = p.card(ramDroid).objectId;
  const second = p.card(charredReminder).objectId;
  const floating = p.card(nippingKicker).objectId;
  const cmd = { move: "materialize" as const, cardId: p.card(bandOfBurningVerdict).objectId };
  const preview = (
    command: Parameters<typeof previewGrandArchiveMaterialization>[2]["command"] = cmd,
  ) =>
    previewGrandArchiveMaterialization(game.program, game.state, {
      playerId: p.id,
      expectedStateVersion: game.state.stateVersion,
      command,
    });
  return { game, p, active, second, floating, cmd, preview };
}

describe("Active Memory and the December Index cards", () => {
  it("offers one combined choice and pays both sources before any random selection", () => {
    const { game, p, cmd, active, second, floating, preview } = fixture();
    const before = structuredClone(game.state);
    expect(preview()).toMatchObject({
      status: "incomplete",
      paymentSteps: expect.arrayContaining([
        expect.objectContaining({ kind: "memory-source-payment", maximum: 2 }),
      ]),
    });
    const draft = { ...cmd, activeMemoryObjectIds: [active], floatingMemoryCardIds: [floating] };
    expect(preview(draft)).toMatchObject({
      status: "ready",
      paymentSteps: expect.arrayContaining([
        expect.objectContaining({
          activeCandidateIds: expect.arrayContaining([active, second]),
          candidateIds: expect.arrayContaining([active, second, floating]),
        }),
      ]),
    });
    expect(game.state).toEqual(before);
    const { move, ...payload } = draft;
    expect(decodeGrandArchiveCommand(move, payload)).toEqual(draft);
    expect(decodeGrandArchiveCommand(move, { ...payload, activeMemoryObjectIds: 3 })).toBeNull();
    game.execute(p.id, draft);
    expect(game.state.random).toEqual(before.random);
    expect(p.card(ramDroid, { zone: "graveyard" }).objectId).toBe(active);
    expect(p.card(nippingKicker, { zone: "banishment" }).objectId).toBe(floating);
    expect(p.zone("memory")).toHaveLength(2);
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(3); // RAM Droid died
    expect(p.zone("hand")).toHaveLength(1); // Band entered
  });
  it("refuses a second use, the wrong method, control, zone, keyword or excess payment without side effects", () => {
    const { game, p, cmd, active, second, floating, preview } = fixture();
    const enemy = game.player("player-two").card(stirredSentiments).objectId;
    const ordinary = p.card(woodlandSquirrels, { zone: "field" }).objectId;
    const before = structuredClone(game.state);
    for (const selection of [
      { activeMemoryObjectIds: [active, active] },
      { activeMemoryObjectIds: [ordinary] },
      { activeMemoryObjectIds: [floating] },
      { activeMemoryObjectIds: [enemy] },
      { floatingMemoryCardIds: [active] },
      { activeMemoryObjectIds: [active], floatingMemoryCardIds: [active] },
      { activeMemoryObjectIds: [active, second], floatingMemoryCardIds: [floating] },
    ]) {
      const draft = { ...cmd, ...selection };
      expect(preview(draft).status).toBe("invalid");
      expect(game.tryExecute(p.id, draft).ok).toBe(false);
      expect(game.state).toEqual(before);
    }
  });
  it("enforces Cognoid Cycler's Active Memory only clause with a full memory zone", () => {
    const { game, p, active, second, floating, cmd, preview } = fixture();
    const base = { ...cmd, cardId: p.card(cognoidCycler).objectId };
    for (const selection of [
      {},
      { activeMemoryObjectIds: [active] },
      { activeMemoryObjectIds: [active], floatingMemoryCardIds: [floating] },
    ]) {
      expect(game.tryExecute(p.id, { ...base, ...selection }).ok).toBe(false);
    }
    expect(preview(base)).toMatchObject({
      status: "incomplete",
      paymentSteps: expect.arrayContaining([
        expect.objectContaining({ candidateIds: expect.arrayContaining([active, second]) }),
      ]),
    });
    const draft = { ...base, activeMemoryObjectIds: [active, second] };
    expect(preview(draft).status).toBe("ready");
    const rng = game.state.random;
    game.execute(p.id, draft);
    expect(game.state.random).toEqual(rng);
    expect(p.zone("memory")).toHaveLength(2);
    expect(p.card(charredReminder, { zone: "graveyard" }).objectId).toBe(second);
    expect(p.card(ramDroid, { zone: "graveyard" }).objectId).toBe(active);
  });
  it("does not reuse HyperRAM Hydroid as Floating Memory in the cost for which it is sacrificed", () => {
    const game = GrandArchiveTestEngine.startFixture({
      phase: "materialize",
      playerOne: {
        champion: spiritOfFire,
        lineage: [silvieWildsWhisperer],
        zones: {
          field: [hyperramHydroid],
          "material-deck": [bandOfBurningVerdict],
          graveyard: [hyperramHydroid],
        },
      },
      playerTwo: { champion: spiritOfFire },
    });
    const p = game.player("player-one");
    const field = p.card(hyperramHydroid, { zone: "field" }).objectId;
    const grave = p.card(hyperramHydroid, { zone: "graveyard" }).objectId;
    const cmd = {
      move: "materialize" as const,
      cardId: p.card(bandOfBurningVerdict).objectId,
      activeMemoryObjectIds: [field],
    };
    expect(game.tryExecute(p.id, { ...cmd, floatingMemoryCardIds: [field] }).ok).toBe(false);
    game.execute(p.id, { ...cmd, floatingMemoryCardIds: [grave] });
    expect(p.card(hyperramHydroid, { zone: "graveyard" }).objectId).toBe(field);
    expect(p.card(hyperramHydroid, { zone: "banishment" }).objectId).toBe(grave);
  });
  for (const bonus of [false, true]) {
    it(`checks Ciriatto's class before granting the Powercell payment (bonus=${bonus})`, () => {
      const game = GrandArchiveTestEngine.startFixture({
        definitions: [powercell],
        phase: "materialize",
        playerOne: {
          champion: spiritOfWind,
          lineage: bonus ? [silvieWildsWhisperer] : [],
          zones: {
            field: [powercell, ciriattoTurbineOverdroid, stirredSentiments],
            "material-deck": [cognoidEnergizer],
          },
        },
        playerTwo: { champion: spiritOfWind },
      });
      const p = game.player("player-one");
      const cell = p.card(powercell).objectId;
      const cmd = {
        move: "materialize" as const,
        cardId: p.card(cognoidEnergizer).objectId,
        activeMemoryObjectIds: [cell, p.card(stirredSentiments).objectId],
      };
      if (!bonus) {
        expect(game.tryExecute(p.id, cmd).ok).toBe(false);
        expect(p.card(powercell, { zone: "field" }).objectId).toBe(cell);
        return;
      }
      game.execute(p.id, cmd);
      passEffectsStack(game);
      const newCell = p.card(powercell, { zone: "field" }).objectId;
      expect(newCell).not.toBe(cell);
      expect(game.state.objects[newCell]?.states.has("rested")).toBe(true);
      expect(p.cards(cognoidEnergizer, { zone: "field" })).toHaveLength(1);
    });
  }
});
