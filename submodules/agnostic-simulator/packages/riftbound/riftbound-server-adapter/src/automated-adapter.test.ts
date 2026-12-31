import { describe, expect, it } from "vitest";
import { tournamentDecks } from "@tcg/riftbound-engine";
import { automatedSnapshotSchema } from "./automated-codecs";
import { gameplayCards } from "@tcg/riftbound-cards/gameplay";
import { riftboundDeckCopyLimit } from "@tcg/riftbound-decks";
import { riftboundCatalog } from "@tcg/riftbound-cards";
import type { CardsMaps } from "@tcg/shared/game-adapter";
import {
  createRiftboundAutomatedGameAdapter,
  createRiftboundGameAdapter,
  RIFTBOUND_AUTOMATED_PROFILE,
} from "./index";
import { RiftboundAutomatedServerEngine } from "./automated-engine";
import {
  testAkaliDeck as first,
  testYiDeck as second,
  automatedRiftboundTestDeckEntries as entries,
  createAutomatedRiftboundTestInput as input,
} from "./testing/automated-fixtures";

const adapter = createRiftboundAutomatedGameAdapter(riftboundCatalog);
const context = { gameId: "official-game", sourceAuthority: "server" as const };

async function engine() {
  const game = await adapter.createServerEngine!(input());
  if (!(game instanceof RiftboundAutomatedServerEngine))
    throw new Error("Expected automated engine");
  return game;
}
function restoreContext() {
  return {
    gameSlug: "riftbound" as const,
    executionProfile: RIFTBOUND_AUTOMATED_PROFILE,
    player1Id: "alice",
    player2Id: "bob",
    seed: "official-seed",
  };
}

describe("rules-authoritative Riftbound adapter", () => {
  it("agrees with the gameplay definitions on registration copy limits for every printing", () => {
    for (const card of gameplayCards) {
      const limit = card.behavior?.keywords?.unique
        ? 1
        : card.behavior?.unlimitedDeckCopies
          ? Infinity
          : 3;
      expect(riftboundDeckCopyLimit(card.name), card.id).toBe(limit);
    }
  });
  it("starts and restores a Standard match with 39 Spiderlings and additional sideboard copies", async () => {
    const spiderDeck = {
      legend: "ogn-251-298",
      champion: "ogn-030-298",
      main: Array<string>(39).fill("ven-097-166"),
      runes: Array<string>(12).fill("ogn-166-298"),
      battlefields: ["ogn-278-298", "ogn-280-298", "ogn-297-298"],
      sideboard: ["ven-097-166"],
    };
    const create = input();
    create.cardsMaps = adapter.buildCardInstances([
      { owner: "alice", deck: entries(spiderDeck) },
      { owner: "bob", deck: entries(second) },
    ]);
    create.cardsMaps.deckDeclarationsByOwnerId = {
      alice: { chosenChampionId: spiderDeck.champion },
      bob: { chosenChampionId: second.champion },
    };
    create.seriesContext = {
      version: 1,
      battlefieldsByOwnerId: { alice: spiderDeck.battlefields[0], bob: second.battlefields[0] },
    };
    const game = await adapter.createServerEngine!(create);
    expect(game.getState()).toMatchObject({ phase: "mulligan" });
    const restored = await adapter.restoreEngine!(
      adapter.serializeEngine!(game, create.cardsMaps),
      restoreContext(),
    );
    expect(restored.getState()).toEqual(game.getState());
  });

  it("restores pre-ban Hourglass registrations while rejecting them for new Standard games", async () => {
    const previous = tournamentDecks["gorica-akali"]!;
    const create = input();
    create.cardsMaps = adapter.buildCardInstances(
      ["alice", "bob"].map((owner) => ({ owner, deck: entries(previous) })),
    );
    const seat = {
      champion: previous.champion,
      battlefield: previous.battlefields[0],
      usedBattlefields: [],
    };
    const context = { kind: "riftbound-standard-preparation", schemaVersion: 1 };
    const currentSeat = { ...seat, banList: "2026-11-23" };
    await expect(
      adapter.createServerEngine!({
        ...create,
        seriesContext: { ...context, seats: { alice: currentSeat, bob: currentSeat } },
      }),
    ).rejects.toThrow("Zhonya's Hourglass");
    const original = await adapter.createServerEngine!({
      ...create,
      seriesContext: { ...context, seats: { alice: seat, bob: seat } },
    });
    const snapshot = adapter.serializeEngine!(original, create.cardsMaps);
    const saved = automatedSnapshotSchema.parse(snapshot.state);
    delete saved.config.banList;
    const legacySnapshot = { ...snapshot, state: saved };
    expect(adapter.extractCardsMapsFromSnapshot!(legacySnapshot)).toEqual(snapshot.cardsMaps);
    const restored = await adapter.restoreEngine!(legacySnapshot, restoreContext());
    expect(restored.getState()).toEqual(original.getState());
    expect(
      automatedSnapshotSchema.parse(adapter.serializeEngine!(restored, create.cardsMaps).state)
        .config.banList,
    ).toBe("2026-09-18");
  });

  it("verifies the production replay checksum after a pre-ban resource payment", async () => {
    const [alice, bob] = [tournamentDecks["gorica-akali"]!, tournamentDecks["ekpilot-master-yi"]!];
    const create = input();
    create.cardsMaps = adapter.buildCardInstances([
      { owner: "alice", deck: entries(alice) },
      { owner: "bob", deck: entries(bob) },
    ]);
    create.seriesContext = {
      kind: "riftbound-standard-preparation",
      schemaVersion: 1,
      seats: {
        alice: {
          champion: alice.champion,
          battlefield: alice.battlefields[0],
          usedBattlefields: [],
        },
        bob: { champion: bob.champion, battlefield: bob.battlefields[0], usedBattlefields: [] },
      },
    };
    const game = await adapter.createServerEngine!(create);
    const snapshot = adapter.serializeEngine!(game, create.cardsMaps);
    const saved = automatedSnapshotSchema.parse(snapshot.state);
    delete saved.config.banList;
    // Recorded with the production adapter at e6d81886 before payment events were added.
    saved.actions = [
      { player: "p1", action: { type: "mulligan", cards: [] } },
      { player: "p2", action: { type: "mulligan", cards: [] } },
      { player: "p1", action: { type: "rune", card: "card:49", mode: "energy" } },
      { player: "p1", action: { type: "rune", card: "card:53", mode: "energy" } },
      { player: "p1", action: { type: "endTurn" } },
      { player: "p2", action: { type: "rune", card: "card:102", mode: "energy" } },
      { player: "p2", action: { type: "rune", card: "card:103", mode: "energy" } },
      { player: "p2", action: { type: "rune", card: "card:104", mode: "energy" } },
      {
        player: "p2",
        action: {
          type: "play",
          card: "card:69",
          costs: [],
          targets: [],
          destinations: [],
          location: "p2:base",
          payAdditional: false,
        },
      },
    ];
    saved.stateID = saved.stateVersion = saved.actions.length;
    saved.stateHash = "c75e34fd961dd2f23db1230e4305ddedac7e60432f7a8ee8813085a012fb7d86";
    const retained = { ...snapshot, state: saved, historyLength: saved.actions.length };
    const restored = await adapter.restoreEngine!(retained, restoreContext());
    expect(restored.getState()).toMatchObject({
      standardPolicy: { banList: "2026-09-18" },
      cards: { "card:69": { zone: "board", location: "p2:base" } },
      events: expect.arrayContaining([expect.objectContaining({ type: "resourcesSpent" })]),
    });
    const rewritten = adapter.serializeEngine!(restored, create.cardsMaps);
    expect(automatedSnapshotSchema.parse(rewritten.state).config.banList).toBe("2026-09-18");
    const recovered = await adapter.restoreEngine!(rewritten, restoreContext());
    expect(recovered.getState()).toEqual(restored.getState());
    saved.stateHash = "0".repeat(64);
    await expect(adapter.restoreEngine!(retained, restoreContext())).rejects.toThrow(
      "Riftbound retained state does not match replay",
    );
  });

  it("accepts waiting-seat priority controls, rejects stale and foreign requests, and restores private holds", async () => {
    const game = await engine();
    const waiting = game.getActivePlayerId() === "alice" ? "bob" : "alice";
    const view = game.getInteractionView(waiting)!;
    const hold = view.actions.find((action) => action.id === "priority:hold")!;
    const submission = {
      protocolVersion: view.protocolVersion,
      stateVersion: view.stateVersion,
      actionId: hold.id,
      requestId: hold.requestId,
      values: {},
    };
    const before = game.serialize();
    expect(
      game.submitInteraction(waiting === "alice" ? "bob" : "alice", submission, context).success,
    ).toBe(false);
    expect(game.serialize()).toEqual(before);
    expect(game.submitInteraction(waiting, submission, context).success).toBe(true);
    expect(game.submitInteraction(waiting, submission, context).success).toBe(false);
    const own = game.getViewerState({ role: "player", actorId: waiting });
    const other = game.getViewerState({
      role: "player",
      actorId: waiting === "alice" ? "bob" : "alice",
    });
    expect(own.game.priorityPreferences?.holdNext).toBe(true);
    expect(other.game.priorityPreferences?.holdNext).toBe(false);
    expect(game.getViewerState({ role: "spectator" }).game.priorityPreferences).toBeUndefined();
    const restored = await adapter.restoreEngine!(game.serialize(), restoreContext());
    expect(restored.getState()).toEqual(game.getState());
  });
  it("preserves manual play as a separate factory and disables client state adoption", () => {
    expect(createRiftboundGameAdapter(riftboundCatalog).adoptClientAuthoritySnapshot).toBeTypeOf(
      "function",
    );
    expect(adapter.adoptClientAuthoritySnapshot).toBeUndefined();
    expect(adapter.executionProfile).toEqual(RIFTBOUND_AUTOMATED_PROFILE);
    expect(adapter.persistBeforeReply).toBe(true);
  });

  it("does not expose opponent choices or private state through interaction forms and errors", async () => {
    const game = await engine();
    const actor = game.getActivePlayerId()!;
    const other = actor === "alice" ? "bob" : "alice";
    const state = game.getState();
    const native = actor === "alice" ? "p1" : "p2";
    const opponent = native === "p1" ? "p2" : "p1";
    const own = game.getInteractionView(actor)!;
    const choice = own.actions.find((item) => item.text.params?.label === "mulligan")!;
    const request = {
      protocolVersion: 2 as const,
      stateVersion: 0,
      actionId: choice.id,
      values: { cards: [] },
    };
    const otherView = game.getInteractionView(other)!;
    expect(
      otherView.actions
        .filter((item) => !item.id.startsWith("priority:"))
        .map((item) => item.intent),
    ).toEqual(["concede"]);
    expect(otherView.actions.filter((item) => item.id.startsWith("priority:"))).toHaveLength(4);
    expect(game.getInteractionView("spectator")).toBeUndefined();
    expect(game.previewInteraction("spectator", request).status).toBe("unavailable");
    expect(game.previewInteraction(other, request).status).toBe("unavailable");
    expect(game.previewInteraction(actor, { ...request, stateVersion: 1 }).status).toBe(
      "unavailable",
    );
    const forged = game.previewInteraction(actor, {
      ...request,
      values: { cards: [state.players[opponent].hand[0]!] },
    });
    expect(forged.status).toBe("incomplete");
    const serialized = JSON.stringify({ own, otherView, forged });
    for (const id of [...state.players[opponent].hand, ...state.players[opponent].deck])
      expect(JSON.stringify(own)).not.toContain(id);
    expect(serialized).not.toContain('"rng"');
    expect(serialized).not.toContain('"resolution"');
  });

  it("commits native plans atomically and restores their complete action history", async () => {
    const game = await engine();
    const actor = game.getActivePlayerId()!;
    const before = game.serialize();
    const rejected = game.dispatch(
      "execute_plan",
      actor,
      {
        actions: [
          { type: "mulligan", cards: [] },
          { type: "play", card: "missing" },
        ],
      },
      context,
    );
    expect(rejected.success).toBe(false);
    expect(game.serialize()).toEqual(before);
    const accepted = game.dispatch(
      "execute_plan",
      actor,
      { actions: [{ type: "mulligan", cards: [] }, { type: "concede" }] },
      context,
    );
    expect(accepted.success).toBe(true);
    expect(game.getStateID()).toBe(2);
    if (!accepted.success) throw new Error(accepted.error);
    expect(accepted.acceptedMoveRecord?.moveId).toBe("execute_plan");
    const restored = await adapter.restoreEngine!(game.serialize(), restoreContext());
    expect(restored.getState()).toEqual(game.getState());
    expect(restored.getStateID()).toBe(2);
  });

  it("requires both prepared battlefield selections and declared champion", async () => {
    await expect(
      adapter.createServerEngine!({ ...input(), seriesContext: undefined }),
    ).rejects.toThrow();
    const noChampion = input();
    delete noChampion.cardsMaps.deckDeclarationsByOwnerId;
    await expect(adapter.createServerEngine!(noChampion)).rejects.toThrow();
    const badBattlefield = input();
    badBattlefield.seriesContext = {
      version: 1,
      battlefieldsByOwnerId: { alice: second.battlefields[0], bob: second.battlefields[0] },
    };
    await expect(adapter.createServerEngine!(badBattlefield)).rejects.toThrow("registered deck");
    await expect(
      adapter.createServerEngine!({
        ...input(),
        firstTurnPlayerId: undefined,
        firstPlayerChooserId: "alice",
      }),
    ).rejects.toThrow("selected first player");
  });

  it("rejects unknown/unsupported cards, duplicate ownership and unsectioned decks at admission", async () => {
    const missing = input();
    missing.cardsMaps.cardInstances[missing.cardsMaps.owners.alice![1]!] = "unknown-card";
    await expect(adapter.createServerEngine!(missing)).rejects.toThrow();
    const overlap = input();
    overlap.cardsMaps.owners.bob!.push(overlap.cardsMaps.owners.alice![0]!);
    await expect(adapter.createServerEngine!(overlap)).rejects.toThrow();
    const unsectioned = input();
    delete unsectioned.cardsMaps.instanceSections;
    await expect(adapter.createServerEngine!(unsectioned)).rejects.toThrow();
    const unsupportedId = "catalog-only-admission-fixture";
    const catalogOnly = createRiftboundAutomatedGameAdapter({
      ...riftboundCatalog,
      cards: [
        ...riftboundCatalog.cards,
        {
          ...riftboundCatalog.cards[0]!,
          canonicalId: unsupportedId,
          printings: [{ ...riftboundCatalog.cards[0]!.printings[0]!, id: unsupportedId }],
        },
      ],
    });
    const result = catalogOnly.validateDeckForFormat(
      "standard",
      [
        ...entries(first).map(({ cardId, qty, sectionId }) => ({
          cardId,
          quantity: qty,
          sectionId,
        })),
        { cardId: unsupportedId, quantity: 1, sectionId: "side" },
      ],
      { declarations: { chosenChampionId: first.champion } },
    );
    expect(result.valid).toBe(false);
    expect(result.rules.some((rule) => rule.message.includes("Unsupported"))).toBe(true);
  });

  it("uses trusted seats and native legality; never accepts a manually supplied winner", async () => {
    const game = await engine();
    const before = game.getState();
    for (const [move, actor, payload] of [
      ["end_game", "alice", { winnerId: "alice" }],
      ["set_counter", "alice", { counter: "points", value: 8 }],
      ["concede", "mallory", {}],
      ["mulligan", "bob", { cards: [] }],
      ["mulligan", "alice", { cards: 3 }],
    ] as const)
      expect(game.dispatch(move, actor, payload, context).success).toBe(false);
    expect(
      game.dispatch("concede", "alice", {}, { ...context, sourceAuthority: "client" }).success,
    ).toBe(false);
    expect(game.getState()).toEqual(before);
    expect(game.getStateID()).toBe(0);
    expect(game.getGameEndResult()).toBeUndefined();
    const accepted = game.dispatch("mulligan", "alice", { cards: [] }, context);
    expect(accepted.success).toBe(true);
    expect(accepted).toMatchObject({
      commandVisibility: "actor",
      acceptedMoveRecord: { sourceAuthority: "server", visibility: "actor", actorId: "alice" },
    });
    expect(game.getActivePlayerId()).toBe("bob");
  });

  it("projects private hands only to the owner and never exposes RNG, maps or full deck lists", async () => {
    const game = await engine();
    const own = game.getViewerState({ role: "player", actorId: "alice" });
    const rival = game.getViewerState({ role: "player", actorId: "bob" });
    const publicView = game.getViewerState({ role: "spectator" });
    expect(own.actorIdsByPlayer).toEqual({ p1: "alice", p2: "bob" });
    expect(own.game.players.p1!.hand).toHaveLength(4);
    expect(own.game.players.p2!.hand).toBeUndefined();
    expect(rival.game.players.p1!.hand).toBeUndefined();
    expect(publicView.game.players.p1!.hand).toBeUndefined();
    for (const view of [own, rival, publicView, game.getViewerState({ role: "replay" })]) {
      expect(view.game).not.toHaveProperty("rng");
      expect(view.game).not.toHaveProperty("suspendedAction");
      expect(view.game.players.p1).not.toHaveProperty("deck");
      expect(view).not.toHaveProperty("cardsMaps");
    }
    expect(() => game.getViewerState({ role: "player", actorId: "mallory" })).toThrow("not seated");
    own.game.players.p1!.hand!.splice(0);
    expect(
      game.getViewerState({ role: "player", actorId: "alice" }).game.players.p1!.hand,
    ).toHaveLength(4);
  });

  it("retains full registered pools with native IDs but exposes only viewer-visible resources", async () => {
    const source = input();
    const firstMain = source.cardsMaps.owners.alice!.find(
      (id) => source.cardsMaps.instanceSections![id] === "main",
    )!;
    source.cardsMaps.presentation = {
      printingIdByInstanceId: { [firstMain]: "chosen-cosmetic-printing" },
    };
    const game = await adapter.createServerEngine!(source);
    if (!(game instanceof RiftboundAutomatedServerEngine)) throw new Error("Wrong engine");
    const state = game.getState();
    const maps = game.serialize().cardsMaps!;
    expect(Object.keys(maps.cardInstances)).toHaveLength(
      Object.keys(source.cardsMaps.cardInstances).length,
    );
    for (const card of Object.values(state.cards))
      expect(maps.cardInstances[card.id]).toBe(card.cardId);
    expect(maps.cardInstances["battlefield:0"]).toBe(first.battlefields[0]);
    expect(
      maps.owners.alice!.filter((id) => maps.instanceSections![id] === "battlefield"),
    ).toHaveLength(3);
    expect(maps.presentation?.printingIdByInstanceId[state.players.p1.chosenChampion!]).toBe(
      "chosen-cosmetic-printing",
    );
    const publicResources = game.getViewerResources({ role: "spectator" });
    const ownResources = game.getViewerResources({ role: "player", actorId: "alice" });
    for (const id of [...state.players.p1.deck, ...state.players.p1.hand, ...state.players.p2.hand])
      expect(publicResources.cardInstances[id]).toBeUndefined();
    for (const id of state.players.p1.hand)
      expect(ownResources.cardInstances[id]).toBe(state.cards[id]!.cardId);
    expect(
      Object.keys(publicResources.cardInstances).some((id) => id.startsWith("inventory:")),
    ).toBe(false);
    const restored = await adapter.restoreEngine!(game.serialize(), restoreContext());
    expect(restored.getState()).toEqual(state);
  });

  it("records explicit concessions separately from normal engine victories", async () => {
    const game = await engine();
    expect(game.hasGameEnded()).toBe(false);
    expect(game.dispatch("concede", "bob", {}, context).success).toBe(true);
    expect(game.hasGameEnded()).toBe(true);
    expect(game.getGameEndResult()).toEqual({ winnerId: "alice", reason: "concession" });
    expect(game.dispatch("concede", "alice", {}, context).success).toBe(false);
    expect(game.getStateID()).toBe(1);
  });

  it("supports the trusted explicit-forfeit hook without accepting arbitrary winners", async () => {
    const game = await engine();
    expect(game.forfeit("mallory", "forfeit", context).success).toBe(false);
    expect(game.forfeit("alice", "forfeit", context).success).toBe(true);
    expect(game.getGameEndResult()).toEqual({ winnerId: "alice", reason: "concession" });
  });

  it("derives a terminal winner through legal public actions without a result command", async () => {
    const game = await engine();
    expect(game.dispatch("mulligan", "alice", { cards: [] }, context).success).toBe(true);
    expect(game.dispatch("mulligan", "bob", { cards: [] }, context).success).toBe(true);
    // Both players pass their turns; the native draw/burnout rules resolve the result.
    for (let turn = 0; turn < 100 && !game.hasGameEnded(); turn++) {
      const actor = game.getActivePlayerId();
      if (!actor) throw new Error("Expected a seated active player");
      expect(game.dispatch("endTurn", actor, {}, context)).toMatchObject({ success: true });
    }
    expect(game.hasGameEnded()).toBe(true);
    expect(game.getGameEndResult()).toEqual({ winnerId: "bob", reason: "rules" });
    expect(game.getState().players.p2.points).toBeGreaterThanOrEqual(8);
  });

  it("restores deterministic state and future actions from a parsed versioned snapshot", async () => {
    const game = await engine();
    expect(
      game.dispatch("mulligan", "alice", { cards: [game.getState().players.p1.hand[0]!] }, context)
        .success,
    ).toBe(true);
    const snapshot = adapter.serializeEngine!(game, input().cardsMaps);
    expect(snapshot).toMatchObject({
      executionProfile: RIFTBOUND_AUTOMATED_PROFILE,
      snapshotSchemaVersion: 1,
      historyLength: 1,
      state: { stateID: 1 },
    });
    const restored = await adapter.restoreEngine!(
      JSON.parse(JSON.stringify(snapshot)),
      restoreContext(),
    );
    expect(restored.getStateID()).toBe(1);
    expect(restored.getState()).toEqual(game.getState());
    expect(restored.dispatch("mulligan", "bob", { cards: [] }, context).success).toBe(true);
    expect(game.dispatch("mulligan", "bob", { cards: [] }, context).success).toBe(true);
    expect(restored.getState()).toEqual(game.getState());
  });

  it("fails closed on profile, seat, sequence, deck or retained-action corruption", async () => {
    const game = await engine();
    game.dispatch("mulligan", "alice", { cards: [] }, context);
    const snapshot = game.serialize();
    await expect(
      adapter.restoreEngine!({ ...snapshot, snapshotSchemaVersion: 2 }, restoreContext()),
    ).rejects.toThrow();
    await expect(
      adapter.restoreEngine!({ ...snapshot, executionProfile: undefined }, restoreContext()),
    ).rejects.toThrow();
    await expect(
      adapter.restoreEngine!({ ...snapshot, historyLength: 7 }, restoreContext()),
    ).rejects.toThrow("history/version");
    await expect(
      adapter.restoreEngine!(snapshot, { ...restoreContext(), player1Id: "mallory" }),
    ).rejects.toThrow("seats");
    await expect(
      adapter.restoreEngine!(snapshot, { ...restoreContext(), seed: "changed" }),
    ).rejects.toThrow("seed");
    const data = JSON.parse(JSON.stringify(snapshot));
    const hashMismatch = JSON.parse(JSON.stringify(snapshot));
    hashMismatch.state.stateHash = "0".repeat(64);
    await expect(adapter.restoreEngine!(hashMismatch, restoreContext())).rejects.toThrow(
      "does not match replay",
    );
    data.state.actions[0].action = { type: "end_game", winnerId: "alice" };
    await expect(adapter.restoreEngine!(data, restoreContext())).rejects.toThrow();
    data.state.actions[0].action = { type: "mulligan", cards: ["not-owned"] };
    await expect(adapter.restoreEngine!(data, restoreContext())).rejects.toThrow("retained action");
    const maps: CardsMaps = structuredClone(snapshot.cardsMaps!);
    maps.deckDeclarationsByOwnerId!.alice!.chosenChampionId = second.champion;
    await expect(
      adapter.restoreEngine!({ ...snapshot, cardsMaps: maps }, restoreContext()),
    ).rejects.toThrow();
  });
});

it("gates corrections on server permission, pauses native play, and restores accepted corrections", async () => {
  const game = await engine();
  expect(game.dispatch("mulligan", "alice", { cards: [] }, context).success).toBe(true);
  expect(game.dispatch("mulligan", "bob", { cards: [] }, context).success).toBe(true);
  const before = game.serialize();
  const command = { kind: "score", player: "p2", value: 3 };
  expect(game.dispatch("manualCorrection", "alice", { command }, context).success).toBe(false);
  expect(
    game.dispatch(
      "execute_plan",
      "alice",
      { actions: [{ type: "manualCorrection", command }] },
      context,
    ).success,
  ).toBe(false);
  expect(game.serialize()).toEqual(before);
  const allowed = { ...context, correctionModeEnabled: true };
  expect(game.dispatch("endTurn", "alice", {}, allowed).success).toBe(false);
  expect(
    game.dispatch("manualCorrection", "alice", { command: { ...command, value: -1 } }, allowed)
      .success,
  ).toBe(false);
  expect(game.dispatch("manualCorrection", "alice", { command }, allowed).success).toBe(true);
  expect(game.getState().players.p2.points).toBe(3);
  expect(
    game.getViewerState({ role: "player", actorId: "alice" }).game.players.p2.hand,
  ).toBeUndefined();
  const restored = await adapter.restoreEngine!(game.serialize(), restoreContext());
  expect(restored.getState()).toEqual(game.getState());
  expect(adapter.correctionModePolicy).toEqual({
    moveTypes: ["manualCorrection"],
    pauseNormalPlay: true,
  });
});

it("decodes and replays every correction tool without exposing opponent private cards", async () => {
  const game = await engine();
  game.dispatch("mulligan", "alice", { cards: [] }, context);
  game.dispatch("mulligan", "bob", { cards: [] }, context);
  const allowed = { ...context, correctionModeEnabled: true };
  const kinds = new Set<string>();
  const correct = (command: import("@tcg/riftbound-engine").RiftboundCorrection) => {
    const result = game.dispatch("manualCorrection", "alice", { command }, allowed);
    expect(result, command.kind).toMatchObject({ success: true });
    kinds.add(command.kind);
  };
  const card = game.getState().players.p1.chosenChampion!;
  expect(card).toBeTruthy();
  correct({ kind: "move", card, zone: "board", position: "bottom", location: "p1:base" });
  correct({ kind: "token", cardId: "token:bomb", player: "p1", location: "p1:base" });
  const gear = Object.values(game.getState().cards).find((c) => c.cardId === "token:bomb")!.id;
  correct({ kind: "score", player: "p1", value: 3 });
  correct({ kind: "xp", player: "p1", value: 2 });
  for (const pool of ["energy", "spellEnergy", "unitEnergy", "showdownEnergy"] as const)
    correct({ kind: "energy", player: "p1", pool, value: 2 });
  for (const pool of ["power", "spellPower", "gearPower", "permanentPlayPower"] as const)
    correct({ kind: "power", player: "p1", pool, domain: "universal", value: 2 });
  correct({ kind: "clearResources", player: "p1" });
  correct({
    kind: "card",
    card,
    damage: 2,
    buff: 1,
    ready: false,
    stunned: true,
    empowermentCount: 2,
  });
  expect(game.getState().cards[card]).toMatchObject({
    damage: 2,
    buff: 1,
    ready: false,
    stunned: true,
    empowermentCount: 2,
    empowered: true,
  });
  correct({ kind: "might", card, value: -1 });
  correct({ kind: "readyAll", player: "p1" });
  correct({ kind: "resetUsage", card });
  correct({ kind: "resetPlayerUsage", player: "p1" });
  correct({ kind: "attach", card: gear, host: card });
  correct({ kind: "location", card, location: "battlefield:0" });
  correct({ kind: "control", card, player: "p2" });
  expect(game.getState().cards[gear].controller).toBe("p2");
  correct({ kind: "control", card, player: "p1" });
  correct({ kind: "detach", card: gear });
  correct({ kind: "face", card, hidden: true, location: "battlefield:0" });
  expect(game.getViewerState({ role: "player", actorId: "bob" }).game.hidden[0]).not.toHaveProperty(
    "cardId",
  );
  correct({ kind: "face", card, hidden: false, location: "battlefield:0" });
  correct({ kind: "battlefield", location: "battlefield:0", player: "p1" });
  correct({ kind: "draw", player: "p1", value: 1 });
  correct({ kind: "channel", player: "p2", value: 1 });
  correct({ kind: "shuffle", player: "p1", zone: "deck" });
  correct({ kind: "clearCardEffects", card });
  correct({ kind: "clearPlayerEffects", player: "p1" });
  correct({ kind: "removeToken", card: gear });
  correct({ kind: "clearResolution" });
  correct({ kind: "turn", player: "p1", priority: "p1", value: 3 });
  expect(kinds.size).toBe(26);
  const restored = await adapter.restoreEngine!(
    JSON.parse(JSON.stringify(game.serialize())),
    restoreContext(),
  );
  expect(restored.getState()).toEqual(game.getState());
  expect(restored.getViewerState!({ role: "player", actorId: "bob" })).toEqual(
    game.getViewerState({ role: "player", actorId: "bob" }),
  );
  expect(game.dispatch("endTurn", "alice", {}, context).success).toBe(true);
});
