import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { chromium, expect } from "@playwright/test";
import { Decoder, Encoder } from "socket.io-msgpack-parser";

const origin = process.env.E2E_BASE_URL ?? "http://localhost:8080";
const api = process.env.E2E_API_URL ?? "http://localhost:3000";
const navigation = { waitUntil: "domcontentloaded", timeout: 45000 };
const decks = ["amber-steel-lilo-rapunzel", "steel-amethyst-basil-genie"];

async function post(context, path, data) {
  const response = await context.request.post(api + path, { data, headers: { Origin: origin } });
  assert.ok(response.ok(), `POST ${path} returned ${response.status()}`);
  return response.json();
}

async function provision(context, seat) {
  const { user } = await post(context, "/api/auth/sign-up/email", {
    name: `Lorcana viewer ${seat + 1}`,
    email: `lorcana-${randomUUID()}@tcg.localhost`,
    password: randomUUID(),
  });
  if (seat === 2) return;
  const path = "/v1/users/me/games/lorcana";
  const profile = await post(context, path + "/onboard", {
    termsAccepted: true,
    displayName: `Lorcana player ${seat + 1}`,
  });
  const gameProfileId = profile.activeGameProfileId ?? profile.profiles[0].gameProfileId;
  const deckUrl = new URL(
    `../../../../../lorcana/packages/lorcana/lorcana-cards/src/practice-decks/${decks[seat]}.json`,
    import.meta.url,
  );
  const deck = JSON.parse(await readFile(deckUrl, "utf8"));
  const { deckId, activeDeckListId, activeDeckVersionId } = await post(
    context,
    path + `/profiles/${gameProfileId}/decks/import`,
    {
      deckName: deck.name,
      deckText: deck.cards,
      visibility: "private",
    },
  );
  return {
    gameProfileId,
    deckId,
    timedSeat: {
      userId: user.id,
      gameProfileId,
      deckListId: activeDeckListId,
      deckVersionId: activeDeckVersionId,
    },
  };
}

// Track the real gateway transport. Keep only the facts needed for assertions.
async function watch(context, gameId, actorId, repeatFirstJoin = false) {
  await context.addInitScript((repeatJoin) => {
    const NativeSocket = window.WebSocket;
    window.hostedTestSockets = new Set();
    window.WebSocket = class extends NativeSocket {
      constructor(...args) {
        super(...args);
        if (new URL(this.url).pathname.includes("/socket.io/")) {
          window.hostedTestSockets.add(this);
          if (repeatJoin) {
            const repeat = (event) => {
              if (
                !(event.data instanceof ArrayBuffer) ||
                !new TextDecoder().decode(event.data).includes("game_joined")
              )
                return;
              this.removeEventListener("message", repeat);
              queueMicrotask(() =>
                this.dispatchEvent(new MessageEvent("message", { data: event.data })),
              );
            };
            this.addEventListener("message", repeat);
          }
          this.addEventListener("close", () => window.hostedTestSockets.delete(this), {
            once: true,
          });
        }
      }
    };
  }, repeatFirstJoin);
  const page = await context.newPage();
  const wire = {
    version: -1,
    roles: [],
    writes: 0,
    initialSaves: 0,
    exposedHand: false,
    privateActions: false,
    documents: 0,
  };
  page.on("domcontentloaded", () => {
    wire.documents++;
  });
  page.on("websocket", (socket) => {
    if (!new URL(socket.url()).pathname.includes("/socket.io/")) return;
    for (const direction of ["framesent", "framereceived"]) {
      const decoder = new Decoder();
      decoder.on("decoded", (packet) => {
        if (packet.type !== 2 || !Array.isArray(packet.data)) return;
        const [event, data] = packet.data;
        if (data?.gameId !== gameId) return;
        if (direction === "framesent") {
          if (event === "submit_interaction") wire.writes++;
          if (event === "push_state" && data.version === 0) wire.initialSaves++;
          return;
        }
        if (event === "game_joined") wire.roles.push(data.role);
        if (data.interactionView) wire.privateActions = true;
        if (data.state && Number.isInteger(data.stateVersion)) {
          wire.version = data.stateVersion;
          wire.clockPlayer = data.state.ctx.time?.activePlayerID;
          wire.lore = data.state.G.lore;
          wire.inkDrops = data.state.G.inkDrops;
          const zones = data.state.ctx.zones.private?.zoneCards ?? {};
          if (
            Object.entries(zones).some(
              ([id, cards]) =>
                id.startsWith("hand:") && id !== "hand:" + actorId && cards.length > 0,
            )
          )
            wire.exposedHand = true;
        }
      });
      socket.on(direction, ({ payload }) => {
        if (Buffer.isBuffer(payload)) decoder.add(payload);
      });
    }
  });
  return {
    context,
    actorId,
    page,
    wire,
    button: (name) => page.getByRole("button", { name, exact: true }).first(),
  };
}

const poll = (callback) => expect.poll(callback, { timeout: 60000 });
async function endTurn(player, version) {
  const priorWrites = player.wire.writes;
  await player.button("End turn").click();
  try {
    await poll(() => player.wire.version).toBeGreaterThan(version);
  } catch (error) {
    const status = await player.page.getByRole("status").allTextContents();
    const alerts = await player.page.getByRole("alert").allTextContents();
    throw new Error(
      `End turn did not advance version ${version}. Sent ${player.wire.writes - priorWrites} actions. Status ${status.join(", ")}. ${alerts.join(" ")}`,
      { cause: error },
    );
  }
}
// Replace one outgoing command with the correlated error the dispatcher sends on failure.
async function rejectNextEndTurn(player) {
  const message = "The server could not complete this request. Try again.";
  await player.page.exposeFunction("hostedCommandError", (bytes) => {
    const decoder = new Decoder();
    let reply;
    decoder.on("decoded", ({ nsp, data }) => {
      assert.equal(data[0], "submit_interaction");
      assert.ok(data[1].correlationId);
      reply = new Encoder().encode({
        type: 2,
        nsp,
        data: [
          "error",
          {
            code: "game_operation_failed",
            message,
            correlationId: data[1].correlationId,
          },
        ],
      })[0];
    });
    decoder.add(Buffer.from(bytes));
    return Array.from(reply);
  });
  await player.page.evaluate(() => {
    const restores = [];
    for (const socket of window.hostedTestSockets) {
      const send = socket.send;
      restores.push(() => {
        socket.send = send;
      });
      socket.send = function (data) {
        if (
          typeof data === "string" ||
          !new TextDecoder().decode(data).includes("submit_interaction")
        )
          return send.call(this, data);
        for (const restore of restores) restore();
        window
          .hostedCommandError(Array.from(new Uint8Array(data)))
          .then((bytes) =>
            socket.dispatchEvent(
              new MessageEvent("message", { data: Uint8Array.from(bytes).buffer }),
            ),
          );
      };
    }
  });
  const version = player.wire.version;
  await player.button("End turn").click();
  await expect(player.page.getByRole("alert").filter({ hasText: message }).first()).toBeVisible();
  await expect(player.button("End turn")).toBeEnabled();
  assert.equal(player.wire.version, version);
}

async function disconnect({ context, page }, status = "Connecting") {
  assert.ok(
    await page.evaluate(() =>
      [...window.hostedTestSockets].some((s) => s.readyState === WebSocket.OPEN),
    ),
    "Expected a connected gateway",
  );
  await context.setOffline(true);
  await page.evaluate(() => {
    for (const socket of window.hostedTestSockets)
      if (socket.readyState === WebSocket.OPEN) socket.close();
  });
  await expect(page.getByText(status, { exact: true }).first()).toBeVisible({
    timeout: 20000,
  });
}
async function reconnect({ context, page, wire }, role, version) {
  const joins = wire.roles.length;
  await context.setOffline(false);
  await poll(() => wire.roles.length).toBeGreaterThan(joins);
  assert.equal(wire.roles.at(-1), role);
  await poll(() => wire.version).toBe(version);
  await expect(
    page.getByText(role === "player" ? "Connected" : "Spectating", { exact: true }).first(),
  ).toBeVisible();
}

async function verifyHands(clients) {
  for (const [index, { page }] of clients.entries()) {
    for (const side of ["top", "bottom"]) {
      const hand = page.locator(`[data-side="${side}"] [data-zone-id^="hand:"]`);
      await expect(hand).toHaveAttribute("aria-label", /^Hand, [1-9]\d*$/);
      const faces = hand.locator('button[aria-label]:not([aria-label="Face-down card"])');
      if (index < 2 && side === "bottom") await expect(faces.first()).toBeVisible();
      else await expect(faces).toHaveCount(0);
    }
  }
  await expect(clients[2].button("End turn")).toHaveCount(0);
  assert.equal(clients[2].wire.privateActions, false);
}

async function startMatch(contexts, seats) {
  // Public rooms are untimed. The private match-management API also creates timed games.
  if (process.env.E2E_MATCH_MANAGEMENT_KEY) {
    const response = await contexts[0].request.post(
      api + "/v1/internal/games/lorcana/match-management/matches",
      {
        headers: { "X-API-Key": process.env.E2E_MATCH_MANAGEMENT_KEY },
        data: {
          gameType: "lorcana",
          bestOf: 3,
          matchType: "private",
          lobbyVisibility: "public",
          timeControl: { mode: "chess", initialReserveMs: 600000 },
          seat1: seats[0].timedSeat,
          seat2: seats[1].timedSeat,
        },
      },
    );
    assert.equal(response.status(), 201);
    return response.json();
  }
  const rooms = "/v1/games/lorcana/play/lobby/rooms";
  const roomSeat = ({ gameProfileId, deckId }) => ({ gameProfileId, deckId });
  const room = await post(contexts[0], rooms, {
    ...roomSeat(seats[0]),
    bestOf: 3,
    visibility: "public",
  });
  const roomPath = rooms + "/" + (room.roomCode ?? room.room.roomCode);
  await post(contexts[1], roomPath + "/join", roomSeat(seats[1]));
  return post(contexts[0], roomPath + "/start");
}

async function verifyClocks(clients) {
  for (const { page, wire } of clients) {
    const timers = page.getByRole("timer");
    if (!process.env.E2E_MATCH_MANAGEMENT_KEY) {
      await expect(timers).toHaveCount(0);
      continue;
    }
    await expect(timers).toHaveCount(2);
    const active = page.locator('[role="timer"][data-active="true"]:visible');
    await expect(active).toHaveCount(1);
    const initial = await active.textContent();
    await expect(active).not.toHaveText(initial);
    const seat = wire.clockPlayer;
    const playerName = seat === clients[0].actorId ? "Lorcana player 1" : "Lorcana player 2";
    assert.ok(seat);
    await expect(active).toHaveAttribute("aria-label", new RegExp(playerName));
  }
}

test(
  "hosted Lorcana keeps both seats and the spectator in sync after a transport loss",
  { timeout: 420000 },
  async () => {
    for (const url of [origin, api])
      assert.ok(
        ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname),
        "Local Docker hosts required",
      );
    const browser = await chromium.launch({
      channel: process.env.E2E_BROWSER_CHANNEL ?? "chrome",
      args: ["--enable-unsafe-swiftshader"],
    });
    try {
      const contexts = await Promise.all(
        [0, 1, 2].map(() => browser.newContext({ viewport: { width: 1360, height: 850 } })),
      );
      const seats = [];
      for (const [i, ctx] of contexts.entries()) seats.push(await provision(ctx, i));
      const { matchId, gameId } = await startMatch(contexts, seats);
      const clients = await Promise.all(
        contexts.map((ctx, i) => watch(ctx, gameId, seats[i]?.gameProfileId)),
      );
      const landing = origin + "/lorcana/simulator/matches/" + matchId;
      const game = landing + "/games/" + gameId;
      const matchAlias = origin + "/lorcana/simulator/match/" + gameId;
      const spectatorAlias = origin + "/lorcana/simulator/spectate/" + gameId;
      const entries = [landing, matchAlias, spectatorAlias];
      await Promise.all(
        clients.map(async ({ page, wire }, i) => {
          await page.goto(entries[i], {
            waitUntil: "domcontentloaded",
            timeout: 180000,
          });
          await expect(page.getByRole("region", { name: "Lorcana table" })).toBeVisible({
            timeout: 180000,
          });
          await poll(() => wire.roles.at(-1)).toBe(i === 2 ? "spectator" : "player");
          assert.equal(page.url(), game);
        }),
      );
      const players = clients.slice(0, 2);
      const spectator = clients[2];
      await poll(
        async () =>
          (await Promise.all(players.map((c) => c.button("You").isVisible()))).filter(Boolean)
            .length,
      ).toBe(1);
      const first = (await players[0].button("You").isVisible()) ? players[0] : players[1];
      const second = players.find((c) => c !== first);
      await first.button("You").click();
      for (const player of [first, second])
        await player.button("Keep hand").click({ timeout: 45000 });
      await expect(first.button("End turn")).toBeVisible();
      await verifyHands(clients);
      for (const player of players)
        await player.page.getByText("Match tools", { exact: true }).first().click();
      await verifyClocks(clients);
      // The shuffled deck can yield an uninkable hand. Exercise undo whenever the opening seat can ink.
      if (await first.button("Ink a card").isVisible()) {
        const version = first.wire.version;
        await first.button("Ink a card").click();
        await first.page
          .getByRole("dialog")
          .getByRole("button", { name: /^Select / })
          .first()
          .click();
        await poll(() => first.wire.version).toBeGreaterThan(version);
        await first.button("Request undo move").click();
        await poll(() => first.wire.version).toBeGreaterThan(version + 1);
        await expect(
          first.page.locator('[data-side="bottom"] [data-zone-id^="inkwell:"]').first(),
        ).toHaveAttribute("aria-label", "Inkwell, 0 cards");
      }
      await spectator.page.getByText("Match chat", { exact: true }).first().click();
      const noSpectatorTools = async () => {
        await expect(spectator.page.getByText("Match tools", { exact: true })).toHaveCount(0);
        await expect(spectator.page.getByTestId("chat-quick")).toHaveCount(0);
        await expect(spectator.page.getByLabel("Chat message", { exact: true })).toHaveCount(0);
        await expect(spectator.button("Request correction")).toHaveCount(0);
      };
      await noSpectatorTools();
      const log = (player) => player.page.getByRole("log", { name: "Chat messages" }).first();
      const preset = first.page.getByTestId("chat-quick").first();
      const presetText = await preset.textContent();
      await preset.click();
      await expect(log(second)).toContainText(presetText);
      await first.button("Request free text").click();
      await second.button("Decline free text").click();
      await expect(first.button("Request free text")).toBeEnabled();
      await second.button("Request free text").click();
      await first.button("Accept free text").click();
      await first.page.getByLabel("Chat message", { exact: true }).first().fill("Tools check");
      await first.button("Send").click();
      await expect(log(second)).toContainText("Tools check");
      await expect(log(spectator)).toContainText("Tools check");
      await first.button("Request correction").click();
      await expect(second.button("Accept correction")).toBeVisible();
      await disconnect(second);
      await reconnect(second, "player", first.wire.version);
      await second.button("Accept correction").click();
      await expect(first.button("Apply correction")).toBeEnabled();
      await expect(second.button("Apply correction")).toBeEnabled();
      const v = first.wire.version;
      await first.page.getByLabel("Amount", { exact: true }).first().fill("3");
      await first.button("Apply correction").click();
      for (const c of clients) await poll(() => c.wire.version).toBeGreaterThan(v);
      for (const c of clients) assert.equal(c.wire.lore[first.actorId], 3);
      const chooseTool = (player, move) =>
        player.page.getByLabel("Correction", { exact: true }).first().selectOption(move);
      async function applyEdit(player) {
        const previous = player.wire.version;
        await player.button("Apply correction").click();
        for (const c of clients) await poll(() => c.wire.version).toBeGreaterThan(previous);
      }
      await chooseTool(second, "manualSetInkDrops");
      await second.page.getByLabel("Amount", { exact: true }).first().fill("2");
      await applyEdit(second);
      for (const c of clients) assert.equal(c.wire.inkDrops[second.actorId], 2);
      await chooseTool(first, "manualMoveCard");
      const cardSelect = first.page.getByLabel("Card", { exact: true }).first();
      const cardId = await cardSelect
        .locator("option")
        .filter({ hasText: " · Hand · " })
        .first()
        .getAttribute("value");
      assert.ok(cardId);
      await cardSelect.selectOption(cardId);
      await first.page.getByLabel("Destination").first().selectOption("play");
      await applyEdit(first);
      await chooseTool(second, "manualSetDamage");
      await second.page.getByLabel("Card", { exact: true }).first().selectOption(cardId);
      await second.page.getByLabel("Amount", { exact: true }).first().fill("0");
      await applyEdit(second);
      await disconnect(first);
      await reconnect(first, "player", second.wire.version);
      await expect(first.button("Exit correction")).toBeEnabled();
      await second.button("Exit correction").click();
      await expect(first.button("End turn")).toBeEnabled();
      const documents = clients.map((c) => c.wire.documents);
      await rejectNextEndTurn(first);
      await disconnect(second);
      const initial = second.wire.version;
      await first.page
        .getByLabel("Chat message", { exact: true })
        .first()
        .fill("While disconnected");
      await first.button("Send").click();
      await expect(log(first)).toContainText("While disconnected");
      const passedTurns = (client) =>
        client.page
          .getByRole("region", { name: "Event log and card actions" })
          .getByText(/Passed the turn\./)
          .filter({ visible: true });
      await endTurn(first, initial);
      await expect(passedTurns(spectator)).toHaveCount(1);
      await poll(() => spectator.wire.version).toBe(first.wire.version);
      assert.equal(second.wire.version, initial);
      await reconnect(second, "player", first.wire.version);
      await expect(log(second)).toContainText("While disconnected");
      await disconnect(spectator);
      const before = spectator.wire.version;
      await endTurn(second, before);
      await poll(() => first.wire.version).toBe(second.wire.version);
      assert.equal(spectator.wire.version, before);
      await reconnect(spectator, "spectator", second.wire.version);
      for (const client of clients) await expect(passedTurns(client)).toHaveCount(2);
      await verifyHands(clients);
      await second.page.getByLabel("Chat message", { exact: true }).first().fill("Welcome back");
      await second.button("Send").click();
      await expect(log(spectator)).toContainText("Welcome back");
      await noSpectatorTools();
      await verifyClocks(clients);
      assert.deepEqual(
        clients.map((c) => c.wire.documents),
        documents,
      );
      assert.equal(spectator.wire.writes, 0);
      for (const client of clients) assert.equal(client.wire.exposedHand, false);
      assert.ok(players.every((c) => c.wire.writes > 0));
      await first.button("Concede").click();
      for (const { page } of clients)
        await expect(page.getByText("Game over", { exact: true }).first()).toBeVisible({
          timeout: 15000,
        });
      for (const { page } of clients)
        await expect(
          page
            .getByText((first === players[0] ? "Lorcana player 2" : "Lorcana player 1") + " wins", {
              exact: true,
            })
            .first(),
        ).toBeVisible();
      for (const { page } of clients) {
        const next = page.getByRole("link", { name: "Continue to next game" }).first();
        await expect(next).toBeVisible();
        await expect(page.getByRole("link", { name: "Replay game 1" })).toHaveCount(0);
        const href = await next.getAttribute("href");
        await next.click();
        await expect(page).toHaveURL(origin + href);
        await expect(page.getByRole("region", { name: "Lorcana table" })).toBeVisible();
      }
      await poll(
        async () =>
          (await Promise.all(players.map((c) => c.button("You").isVisible()))).filter(Boolean)
            .length,
      ).toBe(1);
      const chooser = (await first.button("You").isVisible()) ? first : second;
      await chooser.button(chooser === first ? "You" : "Opponent").click();
      for (const player of [first, second]) await player.button("Keep hand").click();
      await first.button("Concede").click();
      for (const { page } of clients) {
        const result = page.getByRole("region", { name: "Game result" }).first();
        await expect(result.getByText(/^Match winner/)).toBeVisible();
        await expect(result.getByRole("link", { name: "Continue to next game" })).toHaveCount(0);
      }
      const archive = api + "/v1/games/lorcana/play/replays/" + gameId;
      await poll(async () => (await contexts[0].request.get(archive)).status()).toBe(200);
      const playback = await (await contexts[0].request.get(archive)).json();
      const last = playback.replay.steps.length;
      // Reopen the original match URL after the game is complete.
      for (const client of clients) {
        await client.page.goto(game + (client === spectator ? "?classic=1" : ""), navigation);
        await expect(
          client.page.getByRole("region", { name: "Game result" }).first(),
        ).toBeVisible();
        assert.equal(new URL(client.page.url()).pathname, new URL(game).pathname);
        await expect(client.page.getByText(/^Match score ·/).first()).toBeVisible();
      }
      const note = first.page.getByLabel("Private match note").first();
      await note.fill("Revisit the opening ink choice.");
      await Promise.all([
        first.page.waitForResponse(
          (r) => r.url().endsWith("/notes") && r.request().method() === "PUT" && r.ok(),
        ),
        first.button("Save note").click(),
      ]);
      await expect(first.button("Save note")).toBeDisabled();
      await first.page.reload(navigation);
      await expect(note).toHaveValue("Revisit the opening ink choice.");
      await expect(second.page.getByLabel("Private match note").first()).toHaveValue("");
      await expect(spectator.page.getByLabel("Private match note")).toHaveCount(0);
      await first.button("Save replay on device").click();
      await expect(first.button("Replay saved")).toBeVisible();
      await first.page.getByRole("link", { name: "Replay game 1" }).first().click();
      await first.page.goto(
        origin + "/lorcana/simulator/replay/" + gameId + "?step=" + last,
        navigation,
      );
      await expect(first.page.getByLabel("Private match note").first()).toHaveValue(
        "Revisit the opening ink choice.",
      );
      await expect(passedTurns(first)).toHaveCount(2);
      const firstPass = playback.replay.steps.findIndex(
        (step) => step.acceptedMove?.moveId === "passTurn",
      );
      assert.ok(firstPass > 0 && firstPass + 1 < last);
      const forkPath = origin + "/lorcana/simulator/replay/" + gameId + "/fork";
      const chosenStep = 3;
      assert.equal(
        (await contexts[2].request.get(archive + "/fork?step=" + chosenStep)).status(),
        404,
      );
      for (const [index, player] of players.entries()) {
        const step = player === first ? chosenStep : firstPass + 1;
        const checkpoint = await contexts[index].request.get(archive + "/fork?step=" + step);
        assert.equal(
          checkpoint.status(),
          200,
          "The participant can restore the selected checkpoint",
        );
        const side = index === 0 ? "playerOne" : "playerTwo";
        await player.page.goto(forkPath + "?step=" + step + "&side=" + side, navigation);
        const endTurn = player.page.getByRole("button", { name: "End turn", exact: true }).first();
        await expect(endTurn).toBeEnabled({ timeout: 15000 });
        await endTurn.click();
        await expect(player.page.getByText("Opponent is thinking…")).toBeVisible();
      }
    } finally {
      await browser.close();
    }
  },
);

for (const guest of [false, true])
  test(
    `hosted Lorcana ${guest ? "guest" : "member"} practice resumes after a bot turn and a spectator reconnect`,
    { timeout: 180000 },
    async () => {
      for (const url of [origin, api])
        assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname));
      const browser = await chromium.launch({
        channel: process.env.E2E_BROWSER_CHANNEL ?? "chrome",
      });
      try {
        const owner = await browser.newContext();
        const observer = await browser.newContext();
        if (!guest) await provision(owner, 0);
        await provision(observer, 2);
        const quick = origin + "/lorcana/simulator/sandbox/simulator/vs-ai/quick";
        const params = new URLSearchParams({
          playerFixtureId: decks[0],
          opponentFixtureId: decks[1],
          returnTo: "/lorcana/matchmaking",
        });
        let bookmark;
        if (guest) {
          const entry = await owner.newPage();
          const opened = entry.waitForRequest(
            (r) => r.isNavigationRequest() && r.url().startsWith(quick + "/play/"),
          );
          await entry.goto(quick + "?" + params, navigation);
          bookmark = new URL((await opened).url());
          await entry.close();
        } else {
          const launch = await owner.request.get(quick, { params, maxRedirects: 0 });
          assert.equal(launch.status(), 303);
          bookmark = new URL(launch.headers().location, origin);
        }
        const gameId = bookmark.pathname.split("/").pop();
        assert.ok(gameId && gameId !== "play");
        const config = await owner.request.get(
          api + "/v1/games/lorcana/play/quick-match/" + gameId,
        );
        assert.ok(config.ok());
        const { matchId, playerId } = await config.json();
        const canonical = origin + "/lorcana/simulator/matches/" + matchId + "/games/" + gameId;
        const player = await watch(owner, gameId, playerId);
        const spectator = await watch(observer, gameId);
        await Promise.all([
          player.page.goto(bookmark.href, navigation),
          spectator.page.goto(canonical, navigation),
        ]);
        await poll(() => player.wire.roles.at(-1)).toBe("player");
        await poll(() => spectator.wire.roles.at(-1)).toBe("spectator");
        const choose = player.button("You");
        const keep = player.button("Keep hand");
        await expect(choose.or(keep).first()).toBeVisible({ timeout: 30000 });
        if (await choose.isVisible()) await choose.click();
        await keep.click({ timeout: 30000 });
        const end = player.button("End turn");
        await expect(end).toBeEnabled({ timeout: 30000 });
        await disconnect(spectator);
        const before = player.wire.version;
        await endTurn(player, before);
        await poll(() => player.wire.version).toBeGreaterThan(before + 1);
        await expect(end).toBeEnabled({ timeout: 30000 });
        const afterBot = player.wire.version;
        await reconnect(spectator, "spectator", afterBot);
        await player.page.goto(bookmark.href, navigation);
        await expect(end).toBeEnabled({ timeout: 30000 });
        assert.equal(player.wire.version, afterBot);
        assert.equal(player.page.url(), canonical + "?returnTo=%2Florcana%2Fmatchmaking");
        const saved = await player.page.evaluate(() =>
          JSON.parse(localStorage.getItem("lorcana.simulator.practiceMatch.session")),
        );
        assert.equal(saved.gameId, gameId);
        assert.equal(saved.gameProfileId, playerId);
        const writes = player.wire.writes;
        await endTurn(player, afterBot);
        assert.equal(player.wire.writes, writes + 1);
        assert.equal(spectator.wire.writes, 0);
        assert.equal(spectator.wire.exposedHand, false);
        await expect(spectator.button("End turn")).toHaveCount(0);
        assert.equal((await owner.request.get(quick + "/play/" + randomUUID())).status(), 404);
      } finally {
        await browser.close();
      }
    },
  );

test(
  "classic client-owned practice saves resume on the shared board",
  { timeout: 140000 },
  async () => {
    for (const url of [origin, api])
      assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname));
    const browser = await chromium.launch({ channel: process.env.E2E_BROWSER_CHANNEL ?? "chrome" });
    try {
      const owner = await browser.newContext();
      const member = await provision(owner, 0);
      const lists = await Promise.all(
        decks.map(
          async (id) =>
            JSON.parse(
              await readFile(
                new URL(
                  `../../../../../lorcana/packages/lorcana/lorcana-cards/src/practice-decks/${id}.json`,
                  import.meta.url,
                ),
                "utf8",
              ),
            ).cards,
        ),
      );
      const { gameId, matchId } = await post(owner, "/v1/games/lorcana/play/quick-match", {
        gameType: "lorcana",
        authority: "client",
        playerDeckText: lists[0],
        botDeckText: lists[1],
      });
      const sessionUrl = api + `/v1/games/lorcana/play/matches/${matchId}/games/${gameId}/session`;
      const snapshot = async () => {
        const r = await owner.request.get(sessionUrl, { maxRetries: 2 });
        assert.equal(r.status(), 200);
        return (await r.json()).game;
      };
      const initial = await snapshot();
      assert.equal(initial.authority, "client");
      const player = await watch(owner, gameId, member.gameProfileId, true);
      const { page, wire } = player;
      const game = origin + `/lorcana/simulator/matches/${matchId}/games/${gameId}`;
      await page.goto(game + "?classic=practice", navigation);
      const btn = (name) => page.getByRole("button", { name, exact: true }).first();
      await expect(btn("You")).toBeEnabled({ timeout: 30000 });
      assert.equal(wire.initialSaves, 1);
      await btn("You").click();
      await btn("Keep hand").click({ timeout: 30000 });
      const end = btn("End turn");
      await expect(end).toBeEnabled({ timeout: 30000 });
      const first = await snapshot();
      assert.ok(first.stateVersion >= 3);
      await page.evaluate(() => localStorage.removeItem("lorcana.simulator.practiceMatch.session"));
      await page.reload(navigation);
      await expect(end).toBeEnabled({ timeout: 30000 });
      const restored = await snapshot();
      assert.equal(restored.stateVersion, first.stateVersion);
      assert.deepEqual(restored.view, first.view);
      const joins = wire.roles.length;
      const documents = wire.documents;
      await disconnect(player, "Synchronizing saved game…");
      await owner.setOffline(false);
      await poll(() => wire.roles.length).toBeGreaterThan(joins);
      await expect(end).toBeEnabled({ timeout: 30000 });
      assert.equal(wire.documents, documents);
      assert.equal(wire.version, first.stateVersion);
      await end.click();
      await poll(async () => (await snapshot()).stateVersion).toBeGreaterThan(
        first.stateVersion + 1,
      );
      await expect(end).toBeEnabled({ timeout: 30000 });
      await btn("Concede").click();
      await expect(page.getByRole("region", { name: "Game result" }).first()).toBeVisible({
        timeout: 30000,
      });
      const playback = await owner.request.get(api + "/v1/games/lorcana/play/replays/" + gameId);
      assert.equal(playback.status(), 200);
      const archive = await playback.json();
      assert.ok(archive.replay.steps.some((step) => step.acceptedMove?.moveId === "passTurn"));
      assert.ok(archive.replay.steps.some((step) => step.acceptedMove?.moveId === "concede"));
    } finally {
      await browser.close();
    }
  },
);
