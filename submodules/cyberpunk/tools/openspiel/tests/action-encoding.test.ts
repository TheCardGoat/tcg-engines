import {
  createGigDieId,
  createMatchState,
  createPlayerId,
  LocalEngine,
} from "@tcg/cyberpunk-engine";
import type { GigDie, MatchState } from "@tcg/cyberpunk-engine";
import { PassThrough } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";
import { assignSlots, canonicalAction, canonicalSlot, gigIdent } from "@tcg/cyberpunk-engine";
import { createBridgeCatalog, cyberpunkAdapter } from "../src/cyberpunk-adapter.ts";
import { ACTION_SPACE_SIZE } from "@tcg/cyberpunk-engine";
import { cyberpunkBridgeDeckSpecs, namedDeckList } from "../src/decks.ts";
import { OBSERVATION_SIZE } from "@tcg/cyberpunk-engine";
import type { ActionEncodingVersion } from "../src/protocol.ts";
import { serve } from "../src/server.ts";

const P1 = createPlayerId("p1");
const P2 = createPlayerId("p2");
const DECK_A = cyberpunkBridgeDeckSpecs[0].id;
const DECK_B = cyberpunkBridgeDeckSpecs[1].id;

function state(seed: string): MatchState {
  return createMatchState({
    players: [
      { id: P1, name: "One" },
      { id: P2, name: "Two" },
    ],
    catalog: createBridgeCatalog(),
    deckLists: [namedDeckList(DECK_A, "p1"), namedDeckList(DECK_B, "p2")],
    seed,
  });
}

function dieOf(game: MatchState, owner = P1, type: GigDie["dieType"] = "d20"): GigDie {
  const die = Object.values(game.G.gigDice).find(
    (entry) => entry.ownerId === owner && entry.dieType === type,
  );
  if (!die) throw new Error("Missing fixture die");
  return die;
}

function preferredGigWeights(): string {
  // One positive hidden feature makes the stable d12 output dominant whenever
  // that choice is legal, so this checks inference rather than uniform sampling.
  const weights = new Float32Array(OBSERVATION_SIZE + ACTION_SPACE_SIZE);
  weights.fill(1, 0, OBSERVATION_SIZE);
  const slot = canonicalSlot("gainGig;die=gig:self@fixerArea:d12:0", ACTION_SPACE_SIZE);
  weights[OBSERVATION_SIZE + slot] = 1000;
  return Buffer.from(weights.buffer).toString("base64");
}

function isArgs(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

afterEach(() => vi.restoreAllMocks());

describe("versioned gig action encoding", () => {
  it("reuses semantic outputs across seeds and seat swaps while retaining legacy keys", () => {
    const first = state("encoding-first");
    const second = state("encoding-second");
    const a = dieOf(first);
    const b = dieOf(second, P2);
    expect(a.id).not.toBe(b.id);
    for (const move of ["gainGig", "resolveAdjustGig", "resolveStealGigs", "resolveEffectTarget"]) {
      const args = (dieId: string) => ({
        dieId,
        dieIds: [dieId],
        targetIds: [dieId],
        kind: "set",
        value: 4,
      });
      const legacy = canonicalAction(first, move, args(a.id));
      expect(canonicalAction(first, move, args(a.id), 1, P1)).toBe(legacy);
      expect(canonicalAction(second, move, args(b.id), 1, P2)).not.toBe(legacy);
      const encoded = canonicalAction(first, move, args(a.id), 2, P1);
      expect(canonicalAction(second, move, args(b.id), 2, P2)).toBe(encoded);
      expect(canonicalSlot(encoded, ACTION_SPACE_SIZE)).toBe(
        canonicalSlot(canonicalAction(second, move, args(b.id), 2, P2), ACTION_SPACE_SIZE),
      );
      expect(encoded).not.toContain(a.id);
      expect(encoded).not.toContain(b.id);
    }
  });

  it("keeps side, type, location, and current value distinct, with selection multiplicity", () => {
    const game = state("encoding-distinct");
    const own = dieOf(game);
    const rival = dieOf(game, P2);
    expect(gigIdent(game, own.id, P1)).not.toBe(gigIdent(game, rival.id, P1));
    expect(gigIdent(game, own.id, P1)).not.toBe(gigIdent(game, dieOf(game, P1, "d12").id, P1));
    const original = gigIdent(game, own.id, P1);
    own.location = "gigArea";
    expect(gigIdent(game, own.id, P1)).not.toBe(original);
    const inGigArea = gigIdent(game, own.id, P1);
    own.faceValue = 5;
    expect(gigIdent(game, own.id, P1)).not.toBe(inGigArea);
    const copy = { ...own, id: createGigDieId("renamed-equal-die") };
    game.G.gigDice[copy.id] = copy;
    const single = canonicalAction(game, "resolveStealGigs", { dieIds: [own.id] }, 2, P1);
    const equivalent = canonicalAction(game, "resolveStealGigs", { dieIds: [copy.id] }, 2, P1);
    expect(single).toBe(equivalent);
    expect(assignSlots([single, equivalent], ACTION_SPACE_SIZE).byCanonical.size).toBe(1);
    const both = canonicalAction(game, "resolveStealGigs", { dieIds: [own.id, copy.id] }, 2, P1);
    expect(both).not.toBe(single);
    expect(both.split(gigIdent(game, own.id, P1))).toHaveLength(3);
  });

  it("preserves ordinary card keys and reserves their legacy slots before new gig collisions", () => {
    const game = state("encoding-cards");
    const cardId = game.G.players[P1]!.zones.deck[0]!;
    expect(cardId).toBeDefined();
    for (const move of ["playCard", "resolveEffectTarget"]) {
      const args = { cardId, targetIds: [cardId] };
      expect(canonicalAction(game, move, args, 2, P1)).toBe(canonicalAction(game, move, args));
    }
    const space = 8;
    const card = "playCard;card=stable@hand";
    const legacySlot = canonicalSlot(card, space);
    let suffix = 0;
    let newGig = `new-gig-${suffix}`;
    while (canonicalSlot(newGig, space) !== legacySlot) newGig = `new-gig-${++suffix}`;
    const assigned = assignSlots([newGig, card], space, new Map([[card, legacySlot]]));
    expect(assigned.slots[1]).toBe(legacySlot);
    expect(assigned.slots[0]).not.toBe(legacySlot);
  });

  it.each([0, 1] as const)(
    "records and applies the acting model's slots in mixed games (v2 seat %i)",
    (v2Seat) => {
      const adapter = cyberpunkAdapter();
      const payload = preferredGigWeights();
      const legacy = adapter.loadPolicy(payload, OBSERVATION_SIZE, 1, "base64", 1).policyId;
      const semantic = adapter.loadPolicy(payload, OBSERVATION_SIZE, 1, "base64", 2).policyId;
      const applied: {
        seat: 0 | 1;
        version: ActionEncodingVersion;
        canonical: string;
        dieType?: string;
        hadPreferredDie: boolean;
      }[] = [];
      // Capture the original implementation before installing the spy. Each seat uses its own engine context.
      const processCommand = Reflect.get(LocalEngine.prototype, "processCommand");
      vi.spyOn(LocalEngine.prototype, "processCommand").mockImplementation(function (
        this: LocalEngine,
        command,
        actor,
      ) {
        const game = this.getState();
        const seat = actor === P1 ? 0 : 1;
        const version = seat === v2Seat ? 2 : 1;
        const args = isArgs(command.input?.args) ? command.input.args : undefined;
        const dieId = typeof args?.dieId === "string" ? args.dieId : undefined;
        applied.push({
          seat,
          version,
          canonical: canonicalAction(game, command.move, args, version, actor),
          dieType: dieId ? game.G.gigDice[dieId]?.dieType : undefined,
          hadPreferredDie:
            command.move === "gainGig" &&
            game.G.players[actor]!.fixerArea.some(
              (id) => game.G.gigDice[id]!.dieType === "d12" && game.G.gigDice[id]!.faceValue === 0,
            ),
        });
        return processCommand.call(this, command, actor);
      });
      const result = adapter.bulkSelfPlay({
        decks: [DECK_A, DECK_B],
        games: 1,
        seed: `mixed-encoding-${v2Seat}`,
        maxSteps: 400,
        seatPolicies:
          v2Seat === 0
            ? [{ linear: semantic }, { linear: legacy }]
            : [{ linear: legacy }, { linear: semantic }],
        trajectories: true,
      });
      const outcome = result.outcomes[0]!;
      expect(outcome.terminationReason).toBe("natural");
      expect(applied).toHaveLength(outcome.steps);
      let semanticGigChoices = 0;
      for (const [index, step] of outcome.trajectory!.entries()) {
        const command = applied[index]!;
        expect(step.p).toBe(command.seat);
        expect(step.actionEncodingVersion).toBe(command.version);
        expect(step.l).toContain(step.a);
        if (command.canonical.startsWith("gainGig;") && command.version === 2) {
          semanticGigChoices += 1;
          expect(step.a).toBe(canonicalSlot(command.canonical, ACTION_SPACE_SIZE));
          if (command.hadPreferredDie) expect(command.dieType).toBe("d12");
        }
      }
      expect(semanticGigChoices).toBeGreaterThan(0);
    },
  );

  it("keeps default and explicit legacy checkpoints decision-for-decision identical", () => {
    const adapter = cyberpunkAdapter();
    const payload = preferredGigWeights();
    const implicit = adapter.loadPolicy(payload, OBSERVATION_SIZE, 1).policyId;
    const explicit = adapter.loadPolicy(payload, OBSERVATION_SIZE, 1, "base64", 1).policyId;
    const play = (id: string) =>
      adapter.bulkSelfPlay({
        decks: [DECK_A, DECK_B],
        games: 1,
        seed: "legacy-encoding-parity",
        maxSteps: 400,
        seatPolicies: [{ linear: id }, { linear: id }],
        trajectories: true,
      });
    expect(play(implicit)).toEqual(play(explicit));
  });

  it("rejects version 2 search before starting games", () => {
    const adapter = cyberpunkAdapter();
    const { policyId } = adapter.loadPolicy(
      preferredGigWeights(),
      OBSERVATION_SIZE,
      1,
      "base64",
      2,
    );
    expect(() =>
      adapter.bulkSelfPlay({
        games: 1,
        seatPolicies: [{ search: { linear: policyId } }, "random"],
      }),
    ).toThrow("search supports only action encoding version 1");
  });

  it("passes explicit versions through the wire and rejects unknown versions", async () => {
    const adapter = cyberpunkAdapter();
    const load = vi.spyOn(adapter, "loadPolicy");
    const input = new PassThrough();
    const output = new PassThrough();
    let text = "";
    output.on("data", (chunk) => {
      text += String(chunk);
    });
    const serving = serve(adapter, input, output);
    const request = {
      op: "loadPolicy",
      weights: preferredGigWeights(),
      obsSize: OBSERVATION_SIZE,
      hidden: 1,
    };
    input.end(
      [
        JSON.stringify({ ...request, actionEncodingVersion: 2 }),
        JSON.stringify({ ...request, actionEncodingVersion: 3 }),
      ].join("\n") + "\n",
    );
    await serving;
    const responses = text
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(responses[0].ok).toBe(true);
    expect(load.mock.calls[0]![4]).toBe(2);
    expect(responses[1]).toEqual({ ok: false, error: "Unsupported action encoding version: 3" });
  });
});
