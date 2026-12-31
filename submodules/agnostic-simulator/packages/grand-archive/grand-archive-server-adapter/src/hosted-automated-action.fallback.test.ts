import { describe, expect, it, vi } from "vitest";
import { grandArchiveCards } from "@tcg/grand-archive-cards";
import {
  createGrandArchiveMatchInitialState,
  createGrandArchiveMatchProgram,
} from "@tcg/grand-archive-engine/runtime";
import { GrandArchiveMatchRuntime } from "@tcg/grand-archive-engine/simulator";
import { resolveGrandArchiveTextDeck } from "@tcg/grand-archive-engine/automation";
import { GrandArchiveServerEngine } from "./server-engine.ts";
import { grandArchivePracticeDecks } from "./practice.ts";

/**
 * Forces the first strategy choice to carry a stale state version so the
 * commit is rejected and the pass-only fallback has to run.
 */
const sabotage = vi.hoisted(() => ({ remaining: 0 }));

vi.mock("@tcg/grand-archive-engine/automation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tcg/grand-archive-engine/automation")>();
  return {
    ...actual,
    chooseGrandArchiveAutomatedAction: (
      ...args: Parameters<typeof actual.chooseGrandArchiveAutomatedAction>
    ) => {
      const chosen = actual.chooseGrandArchiveAutomatedAction(...args);
      if (chosen && sabotage.remaining > 0) {
        sabotage.remaining -= 1;
        return { ...chosen, stateVersion: chosen.stateVersion - 1 };
      }
      return chosen;
    },
  };
});

const context = { gameId: "ga-hosted-bot-fallback", sourceAuthority: "server" as const };

function hostedEngine(seed: number): GrandArchiveServerEngine {
  const program = createGrandArchiveMatchProgram(grandArchiveCards);
  const deck = resolveGrandArchiveTextDeck(program, grandArchivePracticeDecks[0]!.deck);
  const opponent = resolveGrandArchiveTextDeck(program, grandArchivePracticeDecks[1]!.deck);
  const initialState = createGrandArchiveMatchInitialState(program, {
    mode: "standard",
    players: [
      { id: "bot_1", name: "bot_1", ...deck },
      { id: "bot_2", name: "bot_2", ...opponent },
    ],
    firstPlayerId: "bot_1",
    randomSeed: seed,
  });
  return new GrandArchiveServerEngine(program, new GrandArchiveMatchRuntime(program, initialState));
}

describe("Grand Archive hosted bot fallback", () => {
  it(
    "commits the pass-only fallback and reports it when the chosen command is rejected",
    { timeout: 300_000 },
    () => {
      sabotage.remaining = 1;
      const engine = hostedEngine(7);
      const before = engine.getStateID();
      const actor = engine.getActivePlayerId();
      expect(actor).toBeDefined();

      const result = engine.takeAutomatedAction({}, context);

      expect(sabotage.remaining).toBe(0);
      expect(result.finalResult.success).toBe(true);
      expect(result.strategyId).toBe("champion-profile");
      expect(result.fallbackTaken).toBe("pass-only");
      expect(result.selectedCandidate?.family).toBe(
        engine.replayJournal.commands.at(-1)?.command.move,
      );
      expect(engine.getStateID()).toBeGreaterThan(before);
      expect(engine.replayJournal.commands.at(-1)?.actorId).toBe(actor);
    },
  );
});
