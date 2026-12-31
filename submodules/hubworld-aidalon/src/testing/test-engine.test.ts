import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../testing/test-engine";

test("named actions reject ambiguous cards and cannot act for the other seat", () => {
  const game = HubworldTestEngine.create({ council: ["Barbican Gate", "Barbican Gate"] });
  const { playerOne, playerTwo } = game;
  const before = playerOne.view;
  expect(() => playerOne.stage("Barbican Gate", 4)).toThrow("Ambiguous");
  expect(() => playerTwo.gainShard()).toThrow("Unavailable");
  expect(playerOne.view).toEqual(before);
  const second = playerOne.board.council[1];
  playerOne.stage(second, 4);
  expect(playerOne.board.grid[4]?.id).toBe(second.id);
  expect(playerTwo.view.players[0].grid[4]?.definition).toBeNull();
  game.passWindow();
  expect(playerOne.view.phase).toBe("instant");
  game.passWindow();
  expect(playerTwo.view.phase).toBe("action");
  expect(() => game.passWindow()).toThrow("Expected an instant or reaction window");
});
