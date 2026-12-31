import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../testing/test-engine";

// Quickstart, Setup. Rulebook p.13. Rules Hub, Game Setup.
test("p13 · both players finish their mulligans before receiving starting tokens", () => {
  const { playerOne, playerTwo } = HubworldTestEngine.start({ firstPlayer: 1 });
  expect(playerTwo.board.networkCount).toBe(31);
  expect(playerTwo.board.council).toHaveLength(5);
  for (const player of [playerOne, playerTwo]) {
    expect(player.board).toMatchObject({ actions: 0, shards: 0, heat: 0 });
  }
  playerTwo.keepOpeningHand();
  expect(playerOne.board.actions).toBe(0);
  playerOne.keepOpeningHand();
  for (const player of [playerOne, playerTwo]) {
    expect(player.board).toMatchObject({ actions: 3, shards: 5, heat: 0 });
  }
  expect(playerTwo.view).toMatchObject({ phase: "instant", actor: 1 });
});

test("pp8–13 · each seeker starts faceup outside an empty grid and only its owner sees the opening Council", () => {
  const { playerOne, playerTwo } = HubworldTestEngine.start();
  for (const [owner, rival] of [
    [playerOne, playerTwo],
    [playerTwo, playerOne],
  ] as const) {
    const board = owner.board;
    const seen = rival.view.players[owner.seat];
    expect(board.grid).toEqual(Array(9).fill(null));
    expect(seen.seeker.definition?.type).toBe("seeker");
    expect(seen.seeker.id).toBe(board.seeker.id);
    expect(board.council.every((card) => card.definition !== null)).toBe(true);
    expect(seen.council.map((card) => card.definition)).toEqual(Array(5).fill(null));
    expect(seen.networkCount).toBe(31);
    expect([seen.archives, seen.scrap, seen.score]).toEqual([[], [], []]);
  }
});

for (const count of [0, 2, 5]) {
  test(`p13 · replacing ${count} cards keeps the rest and excludes the set-aside cards from the replacement draw`, () => {
    const { playerOne, playerTwo } = HubworldTestEngine.start({ seed: 230 });
    const opening = playerOne.board.council.map((card) => card.id);
    for (const id of opening.slice(0, count)) playerOne.choose(`mulligan:${id}`);
    playerOne.choose("mulliganConfirm");
    const result = playerOne.board.council.map((card) => card.id);
    expect(result).toHaveLength(5);
    expect(result.filter((id) => opening.includes(id)).sort()).toEqual(opening.slice(count).sort());
    expect(playerOne.board.networkCount).toBe(31);
    expect(playerOne.view.moves).toHaveLength(0);
    playerTwo.keepOpeningHand();
    expect(() => playerOne.choose("mulliganConfirm")).toThrow();
  });
}

for (const [forged, agent, destination] of [
  [false, true, "archives"],
  [true, false, "scrap"],
  [true, true, "score"],
] as const) {
  test(`pp7–12,16 · staging over a ${forged ? "forged" : "hidden"} ${agent ? "agent" : "source"} sends it to ${destination}`, () => {
    const old = agent ? "Rory & Bug" : "Shardwinner";
    const { playerOne, playerTwo } = HubworldTestEngine.create(
      {
        grid: { 3: { card: old, forged, exhausted: true } },
        council: ["Barbican Gate", "Cooling Off"],
      },
      { score: ["Sergeant Cole", "Ulin Marr"] },
    );
    expect(() => playerOne.stage("Cooling Off", 3)).toThrow();
    expect(() => playerOne.stage("Abnus Orzo", 3)).toThrow();
    playerOne.stage("Barbican Gate", 3);
    const rivalView = playerTwo.view.players[0];
    if (destination === "score") {
      expect(playerTwo.board.score.at(-1)?.definition?.name).toBe(old);
      expect(playerTwo.view.winner).toBe(1);
      expect(playerOne.view.moves).toHaveLength(0);
      expect(playerTwo.view.moves).toHaveLength(0);
    } else {
      expect(playerOne.board[destination][0].definition?.name).toBe(old);
      expect(rivalView[destination][0].definition?.name).toBe(
        destination === "archives" ? undefined : old,
      );
      expect(playerOne.board.grid[3]).toMatchObject({
        forged: false,
        exhausted: false,
        definition: { name: "Barbican Gate" },
      });
      expect(rivalView.grid[3]?.definition).toBeNull();
      expect(playerOne.board.actions).toBe(2);
      expect(playerOne.board.shards).toBe(5);
    }
  });
}
