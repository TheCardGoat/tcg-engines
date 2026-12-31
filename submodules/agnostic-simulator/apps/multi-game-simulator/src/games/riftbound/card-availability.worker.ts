import { installDecisionWorker } from "../../simulator/bot/decision-worker";
import type { GameState } from "@tcg/riftbound-engine";
import { cardAvailability } from "./card-availability";
installDecisionWorker(
  (_: null) => (state: GameState) => cardAvailability(state, undefined, state.priority),
);
