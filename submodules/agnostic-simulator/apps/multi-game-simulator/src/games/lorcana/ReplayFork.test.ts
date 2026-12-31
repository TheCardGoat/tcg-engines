import { expect, it } from "vite-plus/test";
import { forkErrorMessage } from "./ReplayFork.page";

const signIn = "Sign in as a match participant and select a saved position before the game ends.";

it("shows the server's reason when a fork request is refused", () => {
  expect(
    forkErrorMessage(400, {
      object: "error",
      code: "replay_fork_position_invalid",
      message: "Choose a replay position before the game ends.",
    }),
  ).toBe("Choose a replay position before the game ends.");
});

it("keeps the sign-in hint for every not-found answer", () => {
  // Signed-out and non-participant viewers are answered like a missing continuation.
  expect(forkErrorMessage(404, { code: "replay_fork_unavailable", message: "hidden" })).toBe(
    signIn,
  );
  expect(forkErrorMessage(403, null)).toBe(signIn);
});

it("does not blame sign-in for a server failure", () => {
  expect(forkErrorMessage(502, null)).toBe("The checkpoint could not be loaded. Try again.");
  expect(forkErrorMessage(500, "<html>")).toBe("The checkpoint could not be loaded. Try again.");
});
