import { expect, test } from "vite-plus/test";
import {
  createAutomatedMatchFixture,
  createDefaultAutomatedMatchConfig,
} from "@tcg/lorcana-bot-lab";
import { LorcanaMultiplayerTestEngine } from "@tcg/lorcana-engine/testing";
import { getLorcanaServerAuthoritativeSnapshot } from "@tcg/lorcana-engine";
import { practiceHistoryCursor, practiceWrite, restoreSavedPractice } from "./saved-practice";

test("the shared driver resumes a classic practice checkpoint with its original cards and actor IDs", async () => {
  const config = createDefaultAutomatedMatchConfig();
  const fixture = await createAutomatedMatchFixture({ ...config, seed: "classic-practice-resume" });
  const classic = LorcanaMultiplayerTestEngine.createWithFixture(
    fixture.playerOne,
    fixture.playerTwo,
    { seed: fixture.seed, skipPreGame: false, capturePatches: false, validateSync: false },
  );
  try {
    const server = classic.asServer();
    const [one, two] = server.getState().ctx.playerIds;
    expect(server.dispatch("chooseWhoGoesFirst", one, { playerId: one }).success).toBe(true);
    const old = getLorcanaServerAuthoritativeSnapshot(server, classic.getCardsMaps());
    const session = restoreSavedPractice(JSON.parse(JSON.stringify(old.state)), old.cardsMaps);
    try {
      expect(session.server.getState()).toEqual(old.state);
      const cursor = practiceHistoryCursor(session);
      expect(
        session.server.dispatch("alterHand", one, { playerId: one, cardsToMulligan: [] }).success,
      ).toBe(true);
      const write = practiceWrite(
        session,
        "saved-game",
        ["host-profile", "bot-profile"],
        cursor,
        14,
        "alterHand",
      );
      expect(write).toMatchObject({
        expectedVersion: 14,
        version: 15,
        actorId: "host-profile",
        acceptedMoves: [{ moveId: "alterHand", stateVersion: 15, actorId: "host-profile" }],
      });
      expect(write.cardsMaps).toEqual(old.cardsMaps);
      const nextCursor = practiceHistoryCursor(session);
      expect(
        session.server.dispatch("alterHand", two, { playerId: two, cardsToMulligan: [] }).success,
      ).toBe(true);
      expect(
        practiceWrite(
          session,
          "saved-game",
          ["host-profile", "bot-profile"],
          nextCursor,
          15,
          "alterHand",
        ).acceptedMoves,
      ).toMatchObject([{ actorId: "bot-profile", stateVersion: 16 }]);
    } finally {
      session.dispose();
    }
  } finally {
    await classic.dispose();
  }
});
