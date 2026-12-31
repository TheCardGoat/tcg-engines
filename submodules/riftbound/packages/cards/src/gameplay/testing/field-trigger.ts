import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

/** Hold a field through normal turn transitions. */
export function hold(game: RiftboundTestEngine): void {
  game.playerOne.endTurn();
  game.playerTwo.endTurn();
  game.resolveChain();
}

/** Move to an open field and complete its showdown. */
export function conquer(game: RiftboundTestEngine, unit: string): void {
  game.playerOne.move([unit], "battlefield:0");
  game.pass();
  game.pass();
  game.resolveChain();
}
