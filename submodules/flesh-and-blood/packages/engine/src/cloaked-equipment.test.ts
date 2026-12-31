import { describe, expect, it } from "vitest";
import { dash } from "../../cards/src/cards/heroes/dash.ts";
import { enigma } from "../../cards/src/cards/heroes/enigma.ts";
import { enigmaNewMoon } from "../../cards/src/cards/heroes/enigma-new-moon.ts";
import { skybodyKeikoi } from "../../cards/src/cards/equipment/skybody-keikoi.ts";
import { ironrotHelm } from "../../cards/src/cards/equipment/ironrot-helm.ts";
import { createFabMatchInitialState } from "./initialize.ts";
import { presentFabEquipment, type FabPregameCardPool } from "./pregame.ts";
import { FabTestEngine } from "./testing/test-engine.ts";
import { FAB_FACE_DOWN, projectFabViewerResources, projectFabViewerState } from "./view.ts";

function seat(hero: typeof enigma) {
  const equipment = { head: ironrotHelm.canonicalId, chest: skybodyKeikoi.canonicalId };
  const cards = [hero, dash, ironrotHelm, skybodyKeikoi];
  const pool: FabPregameCardPool = {
    format: "blitz",
    heroId: hero.canonicalId,
    entries: [ironrotHelm, skybodyKeikoi].map(({ canonicalId }) => ({
      canonicalId,
      source: "equipment",
      quantity: 1,
    })),
    cardDefinitions: Object.fromEntries(cards.map((c) => [c.canonicalId, c])),
  };
  const state = createFabMatchInitialState({
    player1Id: "p1",
    player2Id: "p2",
    seed: "cloak",
    heroes: { p1: hero.canonicalId, p2: dash.canonicalId },
    cardDefinitions: pool.cardDefinitions,
    publicCardIdentities: [],
    cardsMaps: {
      canonicalIdsByInstance: {
        first: hero.canonicalId,
        second: dash.canonicalId,
        helm: equipment.head,
        keikoi: equipment.chest,
      },
      owners: { p1: ["first", "helm", "keikoi"], p2: ["second"] },
    },
    deckInstanceIds: { p1: [], p2: [] },
    startingArena: { p1: { head: ["helm"], chest: ["keikoi"] } },
  });
  return { state, equipment, pool };
}

describe("Cloaked equipment (CR 4.1.5, 8.3.36, TRP 5.1)", () => {
  it("announces only the occupied slot for cloaked equipment before choosing decks", () => {
    const { pool, equipment } = seat(enigma);
    expect(presentFabEquipment(pool, equipment)).toEqual([
      { slot: "head", canonicalId: ironrotHelm.canonicalId, name: "Ironrot Helm" },
      { slot: "chest", faceDown: true },
    ]);
  });
  it("seats a cloaked card face down in production and protects the card even on reconnect", () => {
    const { state } = seat(enigma);
    const owner = { role: "player", actorId: "p1" } as const;
    expect(projectFabViewerState(state, owner).players.p1?.zones.chest).toEqual(["keikoi"]);
    expect(projectFabViewerResources(state, owner).cardInstances.keikoi).toBe(
      skybodyKeikoi.canonicalId,
    );
    expect(projectFabViewerState(state, owner).faceDownInstanceIds).toContain("keikoi");
    for (const viewer of [
      { role: "player", actorId: "p2" },
      { role: "spectator" },
      { role: "replay" },
    ] as const) {
      const shown = projectFabViewerState(state, viewer);
      const resources = projectFabViewerResources(state, viewer);
      expect(shown.players.p1?.zones.head).toEqual(["helm"]);
      expect(shown.players.p1?.zones.chest).toEqual([FAB_FACE_DOWN]);
      expect(resources.cardInstances.helm).toBe(ironrotHelm.canonicalId);
      expect(JSON.stringify({ shown, resources })).not.toContain("keikoi");
      expect(JSON.stringify(resources)).not.toContain(skybodyKeikoi.canonicalId);
    }
  });
  it("honors the hero's grant during setup without concealing ordinary equipment on the other hero", () => {
    const { state, pool, equipment } = seat(enigmaNewMoon);
    expect(presentFabEquipment(pool, equipment)).toEqual([
      { slot: "head", faceDown: true },
      { slot: "chest", faceDown: true },
    ]);
    const opponent = { role: "player", actorId: "p2" } as const;
    expect(projectFabViewerState(state, opponent).players.p1?.zones.head).toEqual([FAB_FACE_DOWN]);
    const game = FabTestEngine.start(
      { hero: enigmaNewMoon, head: [ironrotHelm], deck: 6 },
      { hero: dash, head: [ironrotHelm], deck: 6 },
    );
    const first = game.as(enigmaNewMoon);
    const second = game.as(dash);
    expect(
      game.getView({ role: "player", actorId: second.id }).players[first.id]?.zones.head,
    ).toEqual([FAB_FACE_DOWN]);
    expect(
      game.getView({ role: "player", actorId: first.id }).players[second.id]?.zones.head,
    ).not.toContain(FAB_FACE_DOWN);
  });
  it("publishes the name only after the cloaked equipment is activated and destroyed", () => {
    const game = FabTestEngine.start(
      { hero: enigma, chest: [skybodyKeikoi], hand: [], deck: 6 },
      { hero: dash, hand: [], deck: 6 },
    );
    const viewer = { role: "player", actorId: game.as(dash).id } as const;
    const owner = game.as(enigma);
    const id = owner.findCardInZone("chest", skybodyKeikoi);
    expect(id).toBeTruthy();
    expect(game.getView(viewer).players[owner.id]?.zones.chest).toEqual([FAB_FACE_DOWN]);
    expect(
      Object.values(projectFabViewerResources(game.getState(), viewer).cardInstances),
    ).not.toContain(skybodyKeikoi.canonicalId);
    owner.activate(skybodyKeikoi);
    game.untilIdle();
    expect(game.getView(viewer).players[owner.id]?.zones.graveyard).toContain(id);
    expect(
      Object.values(projectFabViewerResources(game.getState(), viewer).cardInstances),
    ).toContain(skybodyKeikoi.canonicalId);
  });
});
