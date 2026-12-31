import { expect, it, vi } from "vitest";
import { createRecordedAutomatedMatch } from "./bot-match";
import { timedExpertDecision } from "./timed-expert-decision";
import * as practice from "./practice";

it("measures computation without changing the selected action or input", () => {
  const state = createRecordedAutomatedMatch("human-vs-bot", 17).session.state;
  const preserved = structuredClone(state);
  const action = practice.decideRiftboundBot(state);
  const decide = vi.spyOn(practice, "decideRiftboundExpertBot").mockReturnValue(action);
  const now = vi.spyOn(performance, "now").mockReturnValueOnce(12).mockReturnValueOnce(37);
  try {
    expect(timedExpertDecision(state)).toEqual({ action, durationMs: 25 });
    expect(decide).toHaveBeenCalledExactlyOnceWith(state);
    expect(state).toEqual(preserved);
  } finally {
    now.mockRestore();
    decide.mockRestore();
  }
});
