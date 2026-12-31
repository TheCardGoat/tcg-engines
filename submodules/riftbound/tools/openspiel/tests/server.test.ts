import { PassThrough } from "node:stream";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { serve } from "../src/server.ts";
import { riftboundAdapter } from "../src/riftbound-adapter.ts";
import { OBSERVATION_SIZE } from "../src/features.ts";
import { tinyDeck, tinyDeckUniqueSide } from "./fixtures.ts";
import type { BridgeRequest, BridgeResponse, CreateData } from "../src/protocol.ts";

async function waitFor(predicate: () => boolean, timeoutMs = 5000): Promise<void> {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error("Timed out waiting for response");
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
}

describe("bridge server protocol", () => {
  let input: PassThrough;
  let output: PassThrough;
  let responses: BridgeResponse[];
  let leftover: string;
  let running: Promise<void>;

  /** Send and expect success; mirrors the Python client's strictness. */
  const send = async <Op extends string>(
    request: BridgeRequest,
  ): Promise<Extract<BridgeResponse, { op: Op }> & { ok: true }> => {
    const response = await sendRaw(request);
    if (!response.ok) throw new Error(`${request.op} failed: ${response.error}`);
    return response as never;
  };

  const sendRaw = async (request: Record<string, unknown>): Promise<BridgeResponse> => {
    const before = responses.length;
    input.write(`${JSON.stringify(request)}\n`);
    await waitFor(() => responses.length > before);
    return responses[before];
  };

  beforeEach(() => {
    input = new PassThrough();
    output = new PassThrough();
    responses = [];
    leftover = "";
    output.on("data", (chunk: Buffer) => {
      leftover += chunk.toString("utf8");
      let newline = leftover.indexOf("\n");
      while (newline >= 0) {
        const line = leftover.slice(0, newline);
        leftover = leftover.slice(newline + 1);
        if (line.trim()) responses.push(JSON.parse(line) as BridgeResponse);
        newline = leftover.indexOf("\n");
      }
    });
    running = serve(riftboundAdapter(), input, output);
  });

  afterEach(() => {
    input.end();
    return running;
  });

  const playOut = async (session: string, maxSteps: number) => {
    let steps = 0;
    while (steps < maxSteps) {
      const legal = await send<"legal">({ op: "legal", session });
      if (!legal.legal.length) break;
      const apply = await send<"apply">({ op: "apply", session, slot: legal.legal[0].slot });
      if (apply.terminal) return { steps, apply };
      steps++;
    }
    return { steps, apply: undefined };
  };

  it("answers ping and info", async () => {
    const ping = await send<"ping">({ op: "ping" });
    expect(ping.version).toBe("1");
    const info = await send<"info">({ op: "info" });
    expect(info.numPlayers).toBe(2);
    expect(info.observationShape).toEqual([OBSERVATION_SIZE]);
    expect(info.actionSpaceSize).toBeGreaterThan(1000);
    expect(info.defaultDecks.length).toBeGreaterThan(0);
  });

  it("creates a session and reports resolved setup", async () => {
    const created = (await send<"create">({
      op: "create",
      session: "duel",
      params: { decks: [tinyDeck], test: true, seed: 17 },
    })) satisfies BridgeResponse as CreateData;
    expect(created.seed).toBe(17);
    expect(["p1", "p2"]).toContain(created.firstPlayer);
    expect(created.terminal).toBe(false);
  });

  it("drives a full tiny duel and reports terminal returns", async () => {
    await send<"create">({
      op: "create",
      session: "duel2",
      params: { decks: [tinyDeck], test: true, seed: 17 },
    });
    const { apply } = await playOut("duel2", 600);
    if (apply) {
      expect(apply.returns).toEqual(apply.rewards);
      expect(apply.returns[0] + apply.returns[1]).toBe(0);
    }
    const legal = await send<"legal">({ op: "legal", session: "duel2" });
    expect(legal.legal.length).toBe(0);
    const illegal = await sendRaw({ op: "apply", session: "duel2", slot: 0 });
    expect(illegal.ok).toBe(false);
  });

  it("clones sessions and keeps determinism", async () => {
    await send<"create">({
      op: "create",
      session: "orig",
      params: { decks: [tinyDeck], test: true, seed: 21 },
    });
    for (let step = 0; step < 25; step++) {
      const legal = await send<"legal">({ op: "legal", session: "orig" });
      if (!legal.legal.length) break;
      const applied = await send<"apply">({
        op: "apply",
        session: "orig",
        slot: legal.legal[0].slot,
      });
      if (applied.terminal) break;
    }
    const cloned = await send<"clone">({ op: "clone", session: "orig", newSession: "copy" });
    expect(cloned.session).toBe("copy");

    const origLegal = await send<"legal">({ op: "legal", session: "orig" });
    const copyLegal = await send<"legal">({ op: "legal", session: "copy" });
    expect(copyLegal.legal.map((entry) => entry.slot)).toEqual(
      origLegal.legal.map((entry) => entry.slot),
    );
    expect(copyLegal.legal.map((entry) => entry.canonical)).toEqual(
      origLegal.legal.map((entry) => entry.canonical),
    );

    const first = await playOut("orig", 200);
    const second = await playOut("copy", 200);
    expect(second.steps).toBe(first.steps);
    if (first.apply && second.apply) {
      expect(second.apply.terminal).toBe(first.apply.terminal);
      if (first.apply.terminal) expect(second.apply.returns).toEqual(first.apply.returns);
    }
  });

  it("seeds decide games: equal seeds repeat, different seeds diverge", async () => {
    for (const session of ["a1", "a2", "b1"]) {
      await send<"create">({
        op: "create",
        session,
        params: { decks: [tinyDeck], test: true, seed: session.startsWith("a") ? 33 : 34 },
      });
    }
    const drive = async (session: string) => {
      const path: string[] = [];
      for (let step = 0; step < 30; step++) {
        const legal = await send<"legal">({ op: "legal", session });
        if (!legal.legal.length) break;
        path.push(...legal.legal.map((entry) => entry.canonical));
        await send<"apply">({ op: "apply", session, slot: legal.legal[0].slot });
      }
      return path;
    };
    expect(await drive("a1")).toEqual(await drive("a2"));
    expect(await drive("b1")).not.toEqual(await drive("a1"));
  });

  it("returns per-player observations and policy suggestions", async () => {
    await send<"create">({
      op: "create",
      session: "obs",
      params: { decks: [tinyDeckUniqueSide, tinyDeck], test: true, seed: 5 },
    });
    const obsP1 = await send<"obs">({ op: "obs", session: "obs", player: "p1" });
    const obsP2 = await send<"obs">({ op: "obs", session: "obs", player: "p2" });
    expect(obsP1.tensor).toHaveLength(obsP1.shape[0]);
    expect(obsP1.string).not.toBe(obsP2.string);
    for (const policy of ["first", "random", "expert"] as const) {
      const suggestion = await send<"suggest">({ op: "suggest", session: "obs", policy });
      const legal = await send<"legal">({ op: "legal", session: "obs" });
      expect(legal.legal.some((entry) => entry.slot === suggestion.slot)).toBe(true);
      if (policy === "expert" && suggestion.fallback)
        throw new Error(`expert fallback: ${suggestion.fallback}`);
      // Consume one step so the next policy sees a different state.
      await send<"apply">({ op: "apply", session: "obs", slot: suggestion.slot });
    }
  });

  it("rejects unknown sessions and unknown ops", async () => {
    const missing = await sendRaw({ op: "legal", session: "nope" });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error).toMatch(/Unknown session/);
    const unknown = await sendRaw({ op: "frobnicate" });
    expect(unknown.ok).toBe(false);
  });
});
