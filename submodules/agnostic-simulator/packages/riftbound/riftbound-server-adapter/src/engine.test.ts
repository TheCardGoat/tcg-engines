import { describe, expect, it, vi } from "vitest";
import type { CardsMaps } from "@tcg/shared/game-adapter";
import {
  RiftboundServerEngine,
  createRiftboundServerEngine,
  restoreRiftboundServerEngine,
  riftboundSnapshotFromClientAuthorityState,
  serializeRiftboundServerEngine,
} from "./engine";

const maps: CardsMaps = {
  cardInstances: { "p1-0": "legend", "p1-1": "unit", "p2-0": "unit" },
  owners: { p1: ["p1-0", "p1-1"], p2: ["p2-0"] },
};
const context = { gameId: "riftbound-undo", sourceAuthority: "server" as const };

function engine(): RiftboundServerEngine {
  return createRiftboundServerEngine(
    {
      gameSlug: "riftbound",
      seed: "test",
      player1Id: "p1",
      player2Id: "p2",
      cardsMaps: maps,
    },
    {
      legend: { name: "Legend", cardType: "legend", domains: [] },
      unit: { name: "Unit", cardType: "unit", domains: [] },
    },
  );
}

describe("Riftbound hosted tabletop undo", () => {
  it("restores safe actions and the turn marker across snapshots", async () => {
    const game = engine();
    expect(game.dispatch("start_turn", "p1", {}, context).success).toBe(true);
    const turnStart = structuredClone(game.state);
    expect(game.dispatch("rotate", "p1", { cardId: "p1-0", rotation: 90 }, context).success).toBe(
      true,
    );
    expect(
      game.dispatch("set_counter", "p1", { cardId: "p1-0", counter: "test", value: 1 }, context)
        .success,
    ).toBe(true);
    expect(game.canUndo("p1")).toBe(true);
    expect(game.canUndoToTurnStart("p1")).toBe(true);
    const saved = serializeRiftboundServerEngine(game, maps);
    const restored = await restoreRiftboundServerEngine(saved, {
      gameSlug: "riftbound",
      seed: "test",
      player1Id: "p1",
      player2Id: "p2",
    });
    if (!(restored instanceof RiftboundServerEngine)) throw new Error("Wrong restored engine.");
    const priorVersion = restored.getStateID();
    expect(restored.dispatch("undo", "p2", {}, context).success).toBe(false);
    expect(restored.dispatch("undo", "p1", {}, context).success).toBe(true);
    expect(restored.getStateID()).toBe(priorVersion + 1);
    expect(restored.state.cards["p1-0"]?.counters.test).toBeUndefined();
    expect(restored.dispatch("undoToTurnStart", "p1", {}, context).success).toBe(true);
    expect(restored.state.manual?.branchId).not.toBe(turnStart.manual?.branchId);
    expect({
      ...restored.state,
      manual: { ...restored.state.manual, branchId: turnStart.manual?.branchId },
    }).toEqual(turnStart);
    expect(restored.canUndo("p1")).toBe(false);
  });

  it("keeps private cards hidden while retaining consent-based turn recovery after a draw", () => {
    const game = engine();
    game.dispatch("start_turn", "p1", {}, context);
    const playerView = game.getViewerState({ role: "player", actorId: "p1" }) as {
      cards: Record<string, { cardId: string }>;
    };
    expect(JSON.stringify(playerView)).not.toContain('"cardId":"unit","ownerId":"p2"');
    expect(playerView.cards["p1-1"]).toBeUndefined();
    expect(Object.keys(playerView.cards).some((id) => id.startsWith("pile@"))).toBe(true);
    expect(playerView.cards["p1-0"]?.cardId).toBe("legend");
    expect(game.dispatch("draw", "p1", { ownerId: "p1", count: 1 }, context).success).toBe(true);
    const drawn = game.getViewerState({ role: "player", actorId: "p1" }) as {
      cards: Record<string, { cardId: string; zone: string }>;
    };
    expect(drawn.cards["p1-1"]).toMatchObject({ cardId: "unit", zone: "hand" });
    expect(game.dispatch("rotate", "p1", { cardId: "p1-0", rotation: 90 }, context).success).toBe(
      true,
    );
    expect(game.canUndo("p1")).toBe(true);
    expect(game.canUndoToTurnStart("p1")).toBe(true);
  });

  it("keeps turn undo after the last-move window is capped", () => {
    const game = engine();
    expect(game.dispatch("start_turn", "p1", {}, context).success).toBe(true);
    const rotations = [90, 180, 270, 0] as const;
    for (let step = 0; step < 26; step += 1) {
      expect(
        game.dispatch(
          "rotate",
          "p1",
          {
            cardId: "p1-0",
            rotation: rotations[step % rotations.length],
          },
          context,
        ).success,
      ).toBe(true);
    }
    expect(game.getUndoState().checkpoints).toHaveLength(25);
    expect(game.canUndoToTurnStart("p1")).toBe(true);
    expect(game.dispatch("undoToTurnStart", "p1", {}, context).success).toBe(true);
    expect(game.state.cards["p1-0"]?.rotation).toBe(0);
  });

  it("keeps undo available after a public statement", () => {
    const game = engine();
    expect(game.dispatch("start_turn", "p1", {}, context).success).toBe(true);
    expect(game.dispatch("rotate", "p1", { cardId: "p1-0", rotation: 90 }, context).success).toBe(
      true,
    );
    expect(
      game.dispatch(
        "publish_statement",
        "p1",
        {
          statementId: "talk-1",
          text: "That rotate was a misclick.",
        },
        context,
      ).success,
    ).toBe(true);
    expect(game.canUndo("p1")).toBe(true);
    expect(game.canUndoToTurnStart("p1")).toBe(true);
  });

  it("restores a pre-turn client snapshot at the stored Redis version", async () => {
    const game = engine();
    const saved = serializeRiftboundServerEngine(game, maps);
    const legacy = saved.state as { turn?: unknown; stateVersion?: unknown };
    delete legacy.turn;
    delete legacy.stateVersion;
    const adopted = riftboundSnapshotFromClientAuthorityState(
      JSON.stringify({
        state: legacy,
        cardsMaps: maps,
      }),
      4,
      { player1Id: "p1", player2Id: "p2" },
    );
    if (!adopted) throw new Error("Expected the client snapshot to adopt.");
    const restored = await restoreRiftboundServerEngine(adopted, {
      gameSlug: "riftbound",
      seed: "test",
      player1Id: "p1",
      player2Id: "p2",
    });
    if (!(restored instanceof RiftboundServerEngine)) throw new Error("Wrong restored engine.");
    expect(restored.getStateID()).toBe(4);
    expect(restored.state.turn).toEqual({ number: 0, actorId: null, startedAt: null });
    expect(
      restored.dispatch("rotate", "p1", { cardId: "p1-0", rotation: 90 }, context).success,
    ).toBe(true);
  });
});

describe("Riftbound rune actions at the server boundary", () => {
  function runeEngine() {
    return createRiftboundServerEngine(
      {
        gameSlug: "riftbound",
        seed: "runes",
        player1Id: "p1",
        player2Id: "p2",
        cardsMaps: {
          cardInstances: { r1: "body", r2: "body", r3: "body", enemy: "body" },
          owners: { p1: ["r1", "r2", "r3"], p2: ["enemy"] },
        },
      },
      { body: { name: "Body Rune", cardType: "Rune", domains: ["Body"] } },
    );
  }
  it("validates commands, projects public runes/pools and hides both rune decks", () => {
    const game = runeEngine();
    expect(game.dispatch("channel_runes", "p1", { count: -1 }, context).success).toBe(false);
    expect(
      game.dispatch("channel_runes", "p1", { count: 2, exhausted: "no" }, context).success,
    ).toBe(false);
    expect(game.dispatch("channel_runes", "p1", { count: 2 }, context).success).toBe(true);
    expect(
      game.dispatch("use_rune", "p2", { cardId: "r3", resource: "energy" }, context).success,
    ).toBe(false);
    expect(
      game.dispatch("use_rune", "p1", { cardId: "r3", resource: "energy" }, context).success,
    ).toBe(true);
    expect(
      game.dispatch("use_rune", "p1", { cardId: "r3", resource: "power" }, context).success,
    ).toBe(true);
    for (const viewer of [{ role: "player", actorId: "p1" }, { role: "spectator" }] as const) {
      const view = game.getViewerState(viewer) as typeof game.state;
      expect(view.cards.r3).toBeUndefined();
      expect(view.cards.r1).toBeUndefined();
      expect(view.cards.enemy).toBeUndefined();
      expect(
        Object.values(view.cards)
          .filter((c) => c.zone === "runeDeck")
          .every((c) => c.cardId === "hidden" && c.id.startsWith("pile@")),
      ).toBe(true);
      expect(view.cards.r2?.cardId).toBe("body");
      expect(view.runePools?.p1).toEqual({ energy: 1, power: { Body: 1 } });
    }
    expect(
      game.dispatch("spend_rune_resources", "p1", { energy: 1, power: { Body: 2 } }, context)
        .success,
    ).toBe(false);
    expect(game.state.runePools?.p1?.energy).toBe(1);
    expect(
      game.dispatch("spend_rune_resources", "p1", { energy: 1, power: { Body: 1 } }, context)
        .success,
    ).toBe(true);
    expect(game.dispatch("clear_rune_pool", "p1", {}, context).success).toBe(true);
  });
  it("parses effect additions and Universal spending with atomic validation", () => {
    const game = runeEngine();
    expect(
      game.dispatch(
        "add_rune_resources",
        "p1",
        { energy: 2, power: { Universal: 2, Mind: 1 } },
        context,
      ).success,
    ).toBe(true);
    expect(game.state.runePools?.p1).toEqual({ energy: 2, power: { Universal: 2, Mind: 1 } });
    expect(
      game.dispatch("add_rune_resources", "p1", { energy: -1, power: {} }, context).success,
    ).toBe(false);
    expect(
      game.dispatch("add_rune_resources", "p1", { energy: 1, power: { Unknown: 1 } }, context)
        .success,
    ).toBe(false);
    expect(
      game.dispatch("spend_rune_resources", "p2", { energy: 0, power: { Universal: 1 } }, context)
        .success,
    ).toBe(false);
    expect(
      game.dispatch("spend_rune_resources", "p1", { energy: 1, power: { Universal: 1 } }, context)
        .success,
    ).toBe(true);
    expect(game.state.runePools?.p1).toEqual({ energy: 1, power: { Universal: 1, Mind: 1 } });
    expect(game.state.runePools?.p2).toBeUndefined();
  });
  it("retains private authoritative checkpoints across rune channeling for approved recovery", () => {
    const game = runeEngine();
    game.dispatch("start_turn", "p1", {}, context);
    game.dispatch("channel_runes", "p1", { count: 2 }, context);
    expect(game.canUndo("p1")).toBe(true);
    expect(game.canUndoToTurnStart("p1")).toBe(true);
    game.dispatch("use_rune", "p1", { cardId: "r3", resource: "energy" }, context);
    expect(game.canUndo("p1")).toBe(true);
    game.dispatch("undo", "p1", {}, context);
    expect(game.state.cards.r3?.rotation).toBe(0);
    expect(game.state.runePools?.p1?.energy).toBe(0);
  });
});

it("accepts annotations and attachments and projects hidden identities only to their owner", () => {
  const game = createRiftboundServerEngine(
    {
      gameSlug: "riftbound",
      seed: "annotations",
      player1Id: "p1",
      player2Id: "p2",
      cardsMaps: {
        cardInstances: { u: "unit", g: "gear", h: "spell" },
        owners: { p1: ["u", "g", "h"], p2: [] },
      },
    },
    {
      unit: { name: "Unit", cardType: "unit", domains: [], might: 4 },
      gear: { name: "Gear", cardType: "gear", domains: [], mightBonus: 2 },
      spell: { name: "Secret spell", cardType: "spell", domains: [] },
    },
  );
  for (const cardId of ["u", "g"])
    expect(game.dispatch("move_card", "p1", { cardId, zone: "base" }, context).success).toBe(true);
  for (const cardId of ["u", "g"])
    expect(game.dispatch("set_face", "p1", { cardId, face: "up" }, context).success).toBe(true);
  expect(game.dispatch("attach_card", "p1", { cardId: "g", hostId: "u" }, context).success).toBe(
    true,
  );
  expect(game.state.cards.g?.attachedTo).toBe("u");
  expect(
    game.dispatch("set_counter", "p1", { cardId: "u", counter: "damage", value: 2 }, context)
      .success,
  ).toBe(true);
  expect(game.dispatch("clear_markers", "p1", { scope: "damage" }, context).success).toBe(true);
  expect(game.state.cards.u?.counters.damage).toBeUndefined();
  expect(game.dispatch("move_card", "p1", { cardId: "h", zone: "hand" }, context).success).toBe(
    true,
  );
  expect(
    game.dispatch("hide_card", "p1", { cardId: "h", battlefield: "play" }, context).success,
  ).toBe(true);
  const owner = game.getViewerState({ role: "player", actorId: "p1" }) as typeof game.state;
  const rival = game.getViewerState({ role: "player", actorId: "p2" }) as typeof game.state;
  expect(owner.cards.h?.cardId).toBe("spell");
  expect(rival.cards.h?.cardId).toBe("hidden");
  expect(rival.cards.h?.hiddenAt).toBe("play");
  expect(rival.cardDefinitions.spell).toBeUndefined();
  expect(game.dispatch("clear_markers", "p1", { scope: "invalid" }, context).success).toBe(false);
});

describe("manual batches and semantic recovery", () => {
  const batch = (
    game: RiftboundServerEngine,
    operations: unknown[],
    actionId: string = crypto.randomUUID(),
  ) => ({
    actionId,
    expectedRevision: game.state.manual?.revision ?? 0,
    branchId: game.state.manual?.branchId ?? "initial",
    operations,
  });
  it("deduplicates an accepted operation identity and rejects changed retry input", () => {
    const game = engine();
    const payload = batch(game, [{ kind: "score", playerId: "p1", value: 10 }], "stable");
    const result = game.dispatch("tabletop", "p1", payload, context),
      version = game.getStateID();
    expect(result.success).toBe(true);
    expect(game.dispatch("tabletop", "p1", payload, context)).toMatchObject({
      success: false,
      errorCode: "already_accepted",
    });
    expect(game.getStateID()).toBe(version);
    expect(
      game.dispatch(
        "tabletop",
        "p1",
        { ...payload, operations: [{ kind: "score", playerId: "p1", value: 11 }] },
        context,
      ).success,
    ).toBe(false);
    expect(game.state.scores?.p1).toBe(10);
  });
  it("restores a private inspection and Forward across an authoritative snapshot with a new branch", async () => {
    const game = engine();
    expect(
      game.dispatch(
        "tabletop",
        "p1",
        batch(game, [{ kind: "inspect", id: "look", zone: "deck", edge: "top", count: 1 }]),
        context,
      ).success,
    ).toBe(true);
    const accepted = structuredClone(game.state),
      oldBranch = game.state.manual?.branchId;
    expect(game.dispatch("undo", "p1", {}, context).success).toBe(true);
    expect(game.canForward("p1")).toBe(true);
    expect(game.canForward("p2")).toBe(false);
    const restored = await restoreRiftboundServerEngine(
      serializeRiftboundServerEngine(game, maps),
      { gameSlug: "riftbound", seed: "test", player1Id: "p1", player2Id: "p2" },
    );
    expect(restored.dispatch("forward", "p2", {}, context).success).toBe(false);
    expect(restored.dispatch("forward", "p1", {}, context).success).toBe(true);
    const state = restored.getState();
    expect(state).toMatchObject({ manual: { inspections: accepted.manual?.inspections } });
    if (!(restored instanceof RiftboundServerEngine)) throw new Error("Unexpected engine");
    expect(restored.state.manual?.branchId).not.toBe(oldBranch);
    expect(restored.getViewerState({ role: "player", actorId: "p2" })).toMatchObject({
      manual: { inspections: {} },
    });
  });
  it.each(["undo", "forward", "undoToTurnStart"])(
    "replays %s and its following helper batch with the accepted branch identity",
    async (move) => {
      // Compare branch recovery independently of the wall-clock audit timestamp.
      const now = vi.spyOn(Date, "now").mockReturnValue(42);
      try {
        const game = engine();
        if (move === "undoToTurnStart")
          expect(game.dispatch("start_turn", "p1", {}, context).success).toBe(true);
        expect(
          game.dispatch(
            "tabletop",
            "p1",
            batch(game, [{ kind: "score", playerId: "p1", value: 4 }]),
            context,
          ).success,
        ).toBe(true);
        if (move === "forward") expect(game.dispatch("undo", "p1", {}, context).success).toBe(true);
        const restored = await restoreRiftboundServerEngine(
          serializeRiftboundServerEngine(game, maps),
          { gameSlug: "riftbound", seed: "test", player1Id: "p1", player2Id: "p2" },
        );
        expect(game.dispatch(move, "p1", {}, context).success).toBe(true);
        const helper = { ...batch(game, [{ kind: "score", playerId: "p1", value: 6 }]), at: 42 };
        expect(game.dispatch("tabletop", "p1", helper, context).success).toBe(true);
        expect(restored.dispatch(move, "p1", {}, context).success).toBe(true);
        expect(restored.dispatch("tabletop", "p1", helper, context).success).toBe(true);
        expect(restored.getState()).toEqual(game.getState());
      } finally {
        now.mockRestore();
      }
    },
  );
  it("rejects stale preview revision and invalidates Forward after a new durable edit", () => {
    const game = engine(),
      stale = batch(game, [{ kind: "score", playerId: "p1", value: 5 }]);
    expect(game.dispatch("tabletop", "p1", stale, context).success).toBe(true);
    expect(game.dispatch("tabletop", "p1", { ...stale, actionId: "stale" }, context).success).toBe(
      false,
    );
    game.dispatch("undo", "p1", {}, context);
    expect(
      game.dispatch(
        "tabletop",
        "p1",
        batch(game, [
          { kind: "annotate", cardId: "p1-0", might: 0, buff: 0, damage: 0, labels: [] },
        ]),
        context,
      ).success,
    ).toBe(true);
    expect(game.dispatch("forward", "p1", {}, context).success).toBe(false);
  });
});

it("resolves current private handles and recovers retry identities after restart", async () => {
  const game = engine(),
    view = game.getViewerState({ role: "player", actorId: "p1" }),
    top = view.zoneOrder["p1:deck"]!.at(-1)!;
  const payload = {
    actionId: "take-once",
    expectedRevision: game.state.manual?.revision ?? 0,
    branchId: game.state.manual?.branchId ?? "initial",
    operations: [
      {
        kind: "move",
        sources: [{ id: top, zone: "deck", locationId: "p1" }],
        zone: "hand",
        locationId: "p1",
        placement: "top",
        ready: true,
        hidden: false,
        keepAnnotations: false,
      },
    ],
  };
  expect(top.startsWith("pile@")).toBe(true);
  expect(game.dispatch("tabletop", "p1", payload, context).success).toBe(true);
  expect(game.state.cards["p1-1"]?.zone).toBe("hand");
  const restored = await restoreRiftboundServerEngine(serializeRiftboundServerEngine(game, maps), {
    gameSlug: "riftbound",
    seed: "test",
    player1Id: "p1",
    player2Id: "p2",
  });
  expect(restored.dispatch("tabletop", "p1", payload, context)).toMatchObject({
    success: false,
    errorCode: "already_accepted",
  });
  expect(restored.getStateID()).toBe(game.getStateID());
  expect(
    restored.dispatch("tabletop", "p1", { ...payload, actionId: "stale-handle" }, context).success,
  ).toBe(false);
});

it("accepts configured four-seat teams and rejects restoring them through a two-seat context", async () => {
  const participants = [
    { actorId: "p1", teamId: "Dawn" },
    { actorId: "p2", teamId: "Dusk" },
    { actorId: "p3", teamId: "Dawn" },
    { actorId: "p4", teamId: "Dusk" },
  ];
  const game = createRiftboundServerEngine(
    {
      gameSlug: "riftbound",
      seed: "teams",
      player1Id: "p1",
      player2Id: "p2",
      participants,
      cardsMaps: maps,
    },
    {
      legend: { name: "Legend", cardType: "Legend", domains: [] },
      unit: { name: "Unit", cardType: "Unit", domains: [] },
    },
  );
  expect(game.getInteractionActorIds()).toEqual(["p1", "p2", "p3", "p4"]);
  expect(game.state.teams).toEqual({ p1: "Dawn", p2: "Dusk", p3: "Dawn", p4: "Dusk" });
  expect(game.dispatch("set_score", "p3", { value: 1 }, context).success).toBe(true);
  expect(game.dispatch("set_score", "uninvited", { value: 1 }, context).success).toBe(false);
  const saved = serializeRiftboundServerEngine(game, maps);
  await expect(
    restoreRiftboundServerEngine(saved, {
      gameSlug: "riftbound",
      seed: "teams",
      player1Id: "p1",
      player2Id: "p2",
    }),
  ).rejects.toThrow("seats");
  const restored = await restoreRiftboundServerEngine(saved, {
    gameSlug: "riftbound",
    seed: "teams",
    player1Id: "p1",
    player2Id: "p2",
    participants,
  });
  expect(restored.getInteractionActorIds?.()).toEqual(["p1", "p2", "p3", "p4"]);
});

it("keeps freeform decks unrestricted without Standard preparation or opening locks", () => {
  const game = engine();
  expect(Object.keys(game.state.cards)).toHaveLength(3);
  expect(game.state.standardOpening).toBeUndefined();
  expect(game.dispatch("draw", "p1", { ownerId: "p1", count: 1 }, context).success).toBe(true);
  expect(game.dispatch("move_card", "p1", { cardId: "p1-1", zone: "base" }, context).success).toBe(
    true,
  );
  expect(game.dispatch("start_turn", "p2", {}, context).success).toBe(true);
  expect(game.state.standardOpening).toBeUndefined();
});
