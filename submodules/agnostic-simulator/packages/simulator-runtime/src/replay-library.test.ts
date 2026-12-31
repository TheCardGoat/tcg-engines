import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReplayPlaybackV1 } from "@tcg/game-page-contract";
import { materializeReplayFrameAtCursor } from "@tcg/game-page-contract/replay-materializer";
import {
  createReplayArchive,
  loadReplayWithSource,
  parseReplayArchive,
  replayArchiveFilename,
} from "./replay-library";

const playback: ReplayPlaybackV1 = {
  schemaVersion: 1,
  trust: "server_authoritative",
  publishedAt: "2026-09-07T12:00:00.000Z",
  resources: { cards: { card1: { name: "Test card" } } },
  presentation: {
    schemaVersion: 1,
    manifestId: "a".repeat(64),
    catalog: { revision: "b".repeat(64), url: "https://assets.example/catalog.json" },
    records: {},
    aliases: {},
  },
  presentationBindings: { printingIdByInstanceId: {} },
  replay: {
    version: 3,
    gameId: "game-1",
    matchId: "match-1",
    gameType: "flesh-and-blood",
    seed: "seed",
    participants: [
      { id: "p1", seat: 1, displayName: "One" },
      { id: "p2", seat: 2, displayName: "Two" },
    ],
    initialState: { turn: 1 },
    checkpoints: [],
    steps: [],
    metadata: {
      totalMoves: 0,
      totalTurns: 1,
      createdAt: "2026-09-07T11:00:00.000Z",
      completedAt: "2026-09-07T12:00:00.000Z",
    },
  },
};

describe("canonical replay archive", () => {
  it("round trips the complete canonical payload and marks imports unverified", async () => {
    const archive = createReplayArchive(playback);
    const imported = await parseReplayArchive(
      new File([archive], replayArchiveFilename(playback), { type: archive.type }),
      "flesh-and-blood",
    );
    expect(imported.trust).toBe("player_authored_unverified");
    expect(imported.resources).toEqual(playback.resources);
    expect(imported.presentation).toEqual(playback.presentation);
    expect(imported.presentationBindings).toEqual(playback.presentationBindings);
    expect(imported.replay).toEqual(playback.replay);
  });

  it("materializes a card reveal from the archive without a server request", async () => {
    const recorded: ReplayPlaybackV1 = {
      ...playback,
      resources: {
        cardInstances: { hero: "hero-definition" },
        cardDefinitions: { "hero-definition": { name: "Hero" } },
      },
      replay: {
        ...playback.replay,
        initialState: { visibleCardIds: ["hero"] },
        steps: [
          {
            acceptedMove: {
              stateVersion: 1,
              turnNumber: 1,
              actorId: "p1",
              moveId: "reveal",
              timestamp: 1,
            },
            patches: [{ op: "add", path: "/visibleCardIds/-", value: "attack" }],
            resourcePatches: [
              { op: "add", path: "/cardInstances/attack", value: "attack-definition" },
              {
                op: "add",
                path: "/cardDefinitions/attack-definition",
                value: { name: "Attack" },
              },
            ],
            logs: [],
          },
        ],
      },
    };
    const archive = createReplayArchive(recorded);
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("Network unavailable"));
    let imported: ReplayPlaybackV1;
    try {
      imported = await parseReplayArchive(new File([archive], "fab.replay.zip"), "flesh-and-blood");
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }

    expect(materializeReplayFrameAtCursor(imported, 0).resources).toEqual(recorded.resources);
    expect(materializeReplayFrameAtCursor(imported, 1)).toMatchObject({
      state: { visibleCardIds: ["hero", "attack"] },
      resources: {
        cardInstances: { hero: "hero-definition", attack: "attack-definition" },
        cardDefinitions: {
          "hero-definition": { name: "Hero" },
          "attack-definition": { name: "Attack" },
        },
      },
    });
  });

  it("rejects a valid replay imported into the wrong game", async () => {
    const archive = createReplayArchive(playback);
    await expect(
      parseReplayArchive(new File([archive], "test.replay.zip"), "cyberpunk"),
    ).rejects.toThrow("Replay belongs to flesh-and-blood, not cyberpunk");
  });

  it("rejects an archive whose manifest identity was altered", async () => {
    const bytes = new Uint8Array(await createReplayArchive(playback).arrayBuffer());
    const needle = new TextEncoder().encode("game-1");
    const replacement = new TextEncoder().encode("game-x");
    const offset = bytes.findIndex((_, index) =>
      needle.every((value, needleIndex) => bytes[index + needleIndex] === value),
    );
    bytes.set(replacement, offset);

    await expect(parseReplayArchive(new File([bytes], "tampered.replay.zip"))).rejects.toThrow(
      "Replay manifest does not match replay.json",
    );
  });
});

async function compress(data: Uint8Array, format: CompressionFormat): Promise<Uint8Array> {
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream(format));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** A one-entry ZIP whose directory reports `claimedSize` for the entry. */
function zipEntry(name: string, method: number, data: Uint8Array, claimedSize: number): Uint8Array {
  const nameBytes = new TextEncoder().encode(name);
  const local = new Uint8Array(30 + nameBytes.length + data.length);
  const localView = new DataView(local.buffer);
  localView.setUint32(0, 0x04034b50, true);
  localView.setUint16(8, method, true);
  localView.setUint32(18, data.length, true);
  localView.setUint32(22, claimedSize, true);
  localView.setUint16(26, nameBytes.length, true);
  local.set(nameBytes, 30);
  local.set(data, 30 + nameBytes.length);

  const central = new Uint8Array(46 + nameBytes.length);
  const centralView = new DataView(central.buffer);
  centralView.setUint32(0, 0x02014b50, true);
  centralView.setUint16(10, method, true);
  centralView.setUint32(20, data.length, true);
  centralView.setUint32(24, claimedSize, true);
  centralView.setUint16(28, nameBytes.length, true);
  central.set(nameBytes, 46);

  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, 1, true);
  endView.setUint16(10, 1, true);
  endView.setUint32(12, central.length, true);
  endView.setUint32(16, local.length, true);
  return new Uint8Array([...local, ...central, ...end]);
}

describe("replay archive size limits", () => {
  it("rejects a deflated entry that expands past the limit although the directory understates it", async () => {
    const bomb = await compress(new Uint8Array(26 * 1024 * 1024), "deflate-raw");
    const archive = zipEntry("replay.json", 8, bomb, 16);

    await expect(parseReplayArchive(new File([archive], "bomb.replay.zip"))).rejects.toThrow(
      "Replay ZIP expands beyond the allowed size.",
    );
  });

  it("stops inflating a gzip replay once it passes the limit", async () => {
    // Use a single member. DecompressionStream can reject concatenated members
    // as trailing data before the reader reaches the 25 MiB limit.
    const bomb = await compress(new Uint8Array(26 * 1024 * 1024), "gzip");
    const cancelSpy = vi.spyOn(ReadableStreamDefaultReader.prototype, "cancel");

    try {
      await expect(parseReplayArchive(new File([bomb], "bomb.replay.json.gz"))).rejects.toThrow(
        "Replay JSON is missing or too large.",
      );
      expect(cancelSpy).toHaveBeenCalledTimes(1);
    } finally {
      cancelSpy.mockRestore();
    }
  });

  it("still imports a deflated entry that stays within the limit", async () => {
    const json = new TextEncoder().encode(JSON.stringify(playback));
    const archive = zipEntry("replay.json", 8, await compress(json, "deflate-raw"), json.length);

    const imported = await parseReplayArchive(
      new File([archive], "fab.replay.zip"),
      "flesh-and-blood",
    );
    expect(imported.replay).toEqual(playback.replay);
  });
});

describe("loadReplayWithSource", () => {
  it("plays the cloud replay when this browser has no saved copy", async () => {
    vi.stubGlobal("indexedDB", {
      open: () => {
        const request = {
          result: null,
          error: new DOMException("storage unavailable"),
          onsuccess: null as null | (() => void),
          onerror: null as null | (() => void),
          onupgradeneeded: null as null | (() => void),
        };
        queueMicrotask(() => request.onerror?.());
        return request;
      },
    });
    const fetcher = vi.fn(async (url: string) => {
      if (url.endsWith("/chat")) return new Response("no", { status: 404 });
      return Response.json({
        ...playback,
        chatMessages: [
          {
            id: "baked",
            senderPlayerId: "p2",
            senderSeat: 2,
            kind: "text",
            text: "secret",
            timestamp: 1,
          },
        ],
      });
    });

    try {
      const loaded = await loadReplayWithSource({
        gameSlug: "cyberpunk",
        gameId: "missing-on-device",
        cloudUrl: "https://api.example/replays/missing-on-device",
        preferredSource: "device",
        fetcher,
      });
      expect(loaded.source).toBe("cloud");
      expect(loaded.playback.replay.gameId).toBe("game-1");
      expect(loaded.playback.chatMessages).toBeUndefined();
      expect(fetcher).toHaveBeenCalledTimes(2);
      expect(fetcher).toHaveBeenCalledWith(
        "https://api.example/replays/missing-on-device/chat",
        expect.objectContaining({ credentials: "include" }),
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("attaches participant chat and ignores chat baked into the public document", async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url.endsWith("/chat")) {
        return Response.json({
          object: "replay_chat",
          data: [
            {
              id: "chat-1",
              senderPlayerId: "p1",
              senderSeat: 1,
              kind: "text",
              text: "hello",
              timestamp: 10,
            },
          ],
        });
      }
      return Response.json({
        ...playback,
        chatMessages: [
          {
            id: "baked",
            senderPlayerId: "p2",
            senderSeat: 2,
            kind: "text",
            text: "secret",
            timestamp: 1,
          },
        ],
      });
    });

    const loaded = await loadReplayWithSource({
      gameSlug: "cyberpunk",
      gameId: "game-1",
      cloudUrl: "https://api.example/replays/game-1",
      fetcher,
    });

    expect(loaded.playback.chatMessages).toEqual([
      {
        id: "chat-1",
        senderPlayerId: "p1",
        senderSeat: 1,
        kind: "text",
        text: "hello",
        timestamp: 10,
      },
    ]);
  });
});

describe("classic Lorcana device archives", () => {
  const position = { stateVersion: 1, turnNumber: 1, actorId: "p1", timestamp: 100 };
  const old = {
    version: 2,
    gameType: "lorcana",
    gameId: "game1",
    matchId: "match1",
    seed: "test",
    playerIds: ["p1", "p2"],
    cardsMaps: { cardInstances: { card: "definition" }, owners: { p1: ["card"] } },
    initialState: JSON.stringify({ state: { G: { "lore/p1": 0 }, ctx: {} }, historyLength: 0 }),
    metadata: { ...playback.replay.metadata, players: [{ id: "p1", displayName: "Alice" }] },
    steps: [
      {
        acceptedMove: { ...position, moveId: "quest", input: { card: "card" } },
        patches: [{ op: "replace", path: ["G", "lore/p1"], value: 1 }],
        logs: [],
      },
      {
        acceptedMove: null,
        reversal: { ...position, stateVersion: 2 },
        patches: [{ op: "replace", path: ["G", "lore/p1"], value: 0 }],
        logs: [],
      },
    ],
  };
  it("preserves participants, card maps, escaped patch paths and reversals", async () => {
    const replay = await parseReplayArchive(
      new File([JSON.stringify(old)], "replay.json"),
      "lorcana",
    );
    expect(replay.trust).toBe("player_authored_unverified");
    expect(replay.replay.participants[0]?.displayName).toBe("Alice");
    expect(replay.resources).toEqual({ cardsMaps: old.cardsMaps });
    expect(replay.replay.steps[0]?.acceptedMove?.payload).toEqual({ card: "card" });
    expect(materializeReplayFrameAtCursor(replay, 1).state).toEqual({
      G: { "lore/p1": 1 },
      ctx: {},
    });
    expect(materializeReplayFrameAtCursor(replay, 2).state).toEqual(replay.replay.initialState);
  });
  it("rejects archives without card maps or with an unrelated initial state", async () => {
    for (const invalid of [
      { ...old, cardsMaps: null },
      { ...old, initialState: "{}" },
    ]) {
      await expect(
        parseReplayArchive(new File([JSON.stringify(invalid)], "replay.json")),
      ).rejects.toThrow();
    }
  });
});

describe("classic browser save migration", () => {
  type Store = { keyPath: IDBValidKeyPath; rows: Map<string, unknown> };
  const databases = new Map<string, { version: number; stores: Map<string, Store> }>();
  const keyFor = (store: Store, value: Record<string, unknown>) =>
    JSON.stringify(
      Array.isArray(store.keyPath)
        ? store.keyPath.map((key) => value[key as string])
        : value[store.keyPath as string],
    );
  const request = (result: unknown) => {
    const req = { result, onsuccess: null as null | (() => void), onerror: null };
    queueMicrotask(() => req.onsuccess?.());
    return req;
  };
  /** Only the IndexedDB surface the replay store uses. Each database keeps its stores and rows. */
  function installIndexedDb() {
    const api = {
      databases: async () => [...databases.keys()].map((name) => ({ name, version: 1 })),
      open: (name: string, version?: number) => {
        const db = databases.get(name) ?? { version: 0, stores: new Map() };
        const handle = {
          objectStoreNames: { contains: (store: string) => db.stores.has(store) },
          createObjectStore: (store: string, options: { keyPath: IDBValidKeyPath }) => {
            const created = { keyPath: options.keyPath, rows: new Map() };
            db.stores.set(store, created);
            return { createIndex: () => undefined };
          },
          createIndex: () => undefined,
          transaction: () => {
            const transaction = {
              oncomplete: null as null | (() => void),
              onerror: null,
              onabort: null,
              objectStore: (name: string) => {
                const store = db.stores.get(name)!;
                return {
                  getAll: () => request([...store.rows.values()]),
                  // Rows are keyed by the JSON form, but callers hand real keys back and forth.
                  getAllKeys: () =>
                    request(
                      [...store.rows.keys()].map((key) =>
                        typeof key === "string" ? JSON.parse(key) : key,
                      ),
                    ),
                  get: (key: IDBValidKey) =>
                    request(store.rows.get(JSON.stringify(key)) ?? undefined),
                  delete: (key: IDBValidKey) => {
                    store.rows.delete(JSON.stringify(key) as string);
                    return request(undefined);
                  },
                  put: (value: Record<string, unknown>) => {
                    store.rows.set(keyFor(store, value), value);
                    return request(keyFor(store, value));
                  },
                };
              },
            };
            queueMicrotask(() => transaction.oncomplete?.());
            return transaction;
          },
          close: () => undefined,
        };
        const req = {
          result: null as unknown,
          onsuccess: null as null | (() => void),
          onerror: null,
          onupgradeneeded: null as null | (() => void),
        };
        queueMicrotask(() => {
          const upgrade = version !== undefined && version > db.version;
          db.version = Math.max(db.version, version ?? 0);
          databases.set(name, db);
          req.result = handle;
          if (upgrade) req.onupgradeneeded?.();
          req.onsuccess?.();
        });
        return req;
      },
    };
    vi.stubGlobal("indexedDB", api);
  }
  const classic = (gameId: string) =>
    new TextEncoder().encode(
      JSON.stringify({
        version: 2,
        gameType: "lorcana",
        gameId,
        matchId: "match1",
        seed: "test",
        playerIds: ["p1", "p2"],
        cardsMaps: { cardInstances: { card: "definition" }, owners: { p1: ["card"] } },
        initialState: JSON.stringify({ state: { G: {}, ctx: {} }, historyLength: 0 }),
        metadata: playback.replay.metadata,
        steps: [],
      }),
    ).buffer as ArrayBuffer;
  const seedClassic = (...records: Array<{ gameId?: string }>) => {
    databases.set("lorcana-replays", {
      version: 1,
      stores: new Map([["replays", { keyPath: "gameId", rows: new Map() }]]),
    });
    const store = databases.get("lorcana-replays")!.stores.get("replays")!;
    for (const record of records)
      store.rows.set(
        keyFor(store, record as Record<string, unknown>),
        Object.assign(record, { data: classic(record.gameId ?? "keyless") }),
      );
  };
  /** A new page load: the migration is memoized per module instance. */
  const freshLoad = async () => {
    vi.resetModules();
    return import("./replay-library");
  };
  const stored = async (library: typeof import("./replay-library"), gameId: string) => {
    const value = await library.loadReplayFromDevice("lorcana", gameId);
    return value?.replay.metadata.totalMoves;
  };

  afterEach(() => {
    vi.unstubAllGlobals();
    databases.clear();
  });

  it("copies a classic save once and keeps the copy already shared", async () => {
    installIndexedDb();
    seedClassic({ gameId: "game-1" });
    const first = await freshLoad();
    await first.migrateLegacyBrowserReplays();
    expect(await stored(first, "game-1")).toBe(0);

    // The player saves the same game again from the cloud with a longer recording.
    await first.saveReplayOnDevice("lorcana", {
      ...playback,
      replay: {
        ...playback.replay,
        gameType: "lorcana",
        metadata: { ...playback.replay.metadata, totalMoves: 7 },
      },
    });
    const second = await freshLoad();
    await second.migrateLegacyBrowserReplays();
    expect(await stored(second, "game-1")).toBe(7);
  });

  it("still copies a classic save that lost its key field", async () => {
    installIndexedDb();
    seedClassic({});
    const library = await freshLoad();
    await library.migrateLegacyBrowserReplays();
    expect(await stored(library, "keyless")).toBe(0);
  });

  it("does not bring back a classic save the player deleted", async () => {
    installIndexedDb();
    seedClassic({ gameId: "game-1" });
    const first = await freshLoad();
    await first.migrateLegacyBrowserReplays();
    await first.deleteDeviceReplay("lorcana", "game-1");
    expect(await stored(first, "game-1")).toBeUndefined();

    const second = await freshLoad();
    await second.migrateLegacyBrowserReplays();
    expect(await stored(second, "game-1")).toBeUndefined();
  });

  it("removes a keyless classic save on delete as well", async () => {
    installIndexedDb();
    seedClassic({});
    const first = await freshLoad();
    await first.migrateLegacyBrowserReplays();
    await first.deleteDeviceReplay("lorcana", "keyless");

    const second = await freshLoad();
    await second.migrateLegacyBrowserReplays();
    expect(await stored(second, "keyless")).toBeUndefined();
  });

  it("removes the classic metadata row beside a deleted replay", async () => {
    installIndexedDb();
    databases.set("cyberpunk-replays", {
      version: 2,
      stores: new Map([
        ["replays", { keyPath: "gameId", rows: new Map() }],
        ["replayMeta", { keyPath: "gameId", rows: new Map() }],
      ]),
    });
    for (const name of ["replays", "replayMeta"]) {
      const store = databases.get("cyberpunk-replays")!.stores.get(name)!;
      store.rows.set(JSON.stringify("game-1"), {
        gameId: "game-1",
        data: classic("game-1"),
      });
    }
    const library = await freshLoad();
    await library.deleteDeviceReplay("cyberpunk", "game-1");
    for (const name of ["replays", "replayMeta"])
      expect(databases.get("cyberpunk-replays")!.stores.get(name)!.rows.size).toBe(0);
  });

  it("does not create a classic database that was never there", async () => {
    installIndexedDb();
    const library = await freshLoad();
    await library.deleteDeviceReplay("lorcana", "game-1");
    expect(databases.has("lorcana-replays")).toBe(false);
  });
});
