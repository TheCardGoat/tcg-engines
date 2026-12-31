import type { District } from "../types";
import { HubworldTestEngine } from "./test-engine";

/** Keep optional decisions explicit even when the tested card has no reaction. */
export function passReactions(game: HubworldTestEngine) {
  while (game.playerOne.view.phase === "reaction") game.passWindow();
}

export function approach(game: HubworldTestEngine, district: District = "network") {
  game.playerOne.delve(district);
  for (let i = 0; i < 3; i++) {
    passReactions(game);
    game.passWindow();
    passReactions(game);
    game.playerOne.choose("continue");
  }
}

export function engage(game: HubworldTestEngine, forged = true) {
  game.playerOne.delve("archives");
  passReactions(game);
  game.passWindow();
  game.playerOne.choose(forged ? "confront" : "discover");
  passReactions(game);
}
