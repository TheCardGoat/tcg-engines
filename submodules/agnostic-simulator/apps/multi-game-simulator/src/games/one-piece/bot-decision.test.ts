import { expect, test } from "vite-plus/test";
import { projectStateForSeat, resolveBotPromptCommand } from "@tcg/op-engine";
import * as onePiece from "@tcg/op-engine/practice-st01";
import { decideOnePieceBot, practiceDecisionSeat } from "./bot-decision";

// Drive the same setup, worker handoff and accepted engine commands as practice.
test("practice places Life once and returns control after the bot answers its own prompts", () => {
  let state = onePiece.createMatch(
    onePiece.createSt01MirrorPracticeConfig({ firstPlayer: "north", seed: "probe-1" }),
  );
  let answered = 0;
  let opponentResponses = 0;
  let checkedStart = false;
  for (let step = 0; step < 32; step++) {
    const prompt = state.promptQueue.find((candidate) => candidate.status === "pending");
    const setup = state.status === "setup";
    const seat = practiceDecisionSeat(state);
    if (prompt) expect(seat).toBe(prompt.seat);
    if (
      setup &&
      state.setup.openingHandsDrawn &&
      !state.setup.mulliganDecided[state.config.firstPlayer]
    ) {
      expect(seat).toBe(state.config.firstPlayer);
    }
    if (seat === "judge") throw new Error("Unexpected judge choice in the starter game");
    const legal = onePiece.getLegalCommands(state, seat);
    const expected = prompt
      ? resolveBotPromptCommand(state, prompt)
      : setup || seat === "south"
        ? onePiece.passOnlyStrategy(state, seat, legal)
        : onePiece.greedyStrategy(state, seat, legal);
    if (!expected) throw new Error("Missing practice command");
    const bot = decideOnePieceBot(structuredClone({ state }));
    if (seat === "north") {
      expect(bot.command).toEqual(expected);
      if (prompt) answered++;
    } else if (prompt) {
      expect(bot.command).toBeNull();
      opponentResponses++;
    }
    const command = seat === "north" && bot.command ? bot.command : expected;
    if (command.type === "startGame") {
      const before = projectStateForSeat(state, "south");
      expect(before.players.south.lifeCount).toBe(0);
      expect(before.players.north.lifeCount).toBe(0);
    }
    const outcome = onePiece.applyCommand(state, command);
    expect(outcome.accepted, outcome.reason ?? command.type).toBe(true);
    state = outcome.state;
    if (command.type === "startGame") {
      // CR 5-2-1-6 to 5-2-1-8. Both starting hands precede Life placement.
      const after = projectStateForSeat(state, "south");
      expect(after.players.south.lifeCount).toBe(5);
      expect(after.players.north.lifeCount).toBe(5);
      expect(after.players.south.deckCount).toBe(40);
      expect(after.players.north.deckCount).toBe(40);
      checkedStart = true;
    }
    if (opponentResponses && answered && state.activeSeat === "south") break;
  }
  expect(checkedStart).toBe(true);
  expect(answered).toBeGreaterThan(0);
  expect(opponentResponses).toBeGreaterThan(0);
  expect(state.activeSeat).toBe("south");
});
