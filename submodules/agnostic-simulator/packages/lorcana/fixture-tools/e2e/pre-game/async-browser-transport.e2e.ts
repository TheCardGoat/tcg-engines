import { expect, test, PLAYER_ONE, LorcanaSimulatorPom } from "../support/lorcana-test.js";

test("async browser transport predicts locally and delivers the result to the other seat after a round trip", async ({
  page,
}) => {
  const pom = new LorcanaSimulatorPom(page);
  await pom.goto({
    fixtureId: "pre-game",
    view: "playerOne",
    transport: "async",
    latencyMs: 250,
    latencyModel: "rtt",
  });

  const now = new Date();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));

  const readSeats = () =>
    page.evaluate(async () => {
      const harness = window.__lorcanaTestHarness!;
      return Promise.all([
        harness.getStatus("playerOne"),
        harness.getStatus("authoritative"),
        harness.getStatus("playerTwo"),
      ]);
    });
  const [initial] = await readSeats();
  const result = await page.evaluate(async (playerId) => {
    return window.__lorcanaTestHarness!.execute("playerOne", "chooseWhoGoesFirst", {
      playerId,
      side: "playerOne",
    });
  }, PLAYER_ONE);
  expect(result.success).toBe(true);
  const [predicted, beforeDelivery, remote] = await readSeats();
  expect(predicted.stateID).toBeGreaterThan(initial.stateID);
  expect(beforeDelivery.stateID).toBe(initial.stateID);
  expect(remote.stateID).toBe(initial.stateID);

  await page.clock.runFor(150);
  const [, delivered, beforeReply] = await readSeats();
  expect(delivered.stateID).toBe(predicted.stateID);
  expect(beforeReply.stateID).toBe(initial.stateID);

  await page.clock.runFor(150);
  const [confirmed, server, otherSeat] = await readSeats();
  expect(confirmed.stateID).toBe(server.stateID);
  expect(otherSeat.stateID).toBe(server.stateID);
  expect(otherSeat.openingTurnPlayer).toBe(PLAYER_ONE);
});
