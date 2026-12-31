import { planRunePayment, type Action, type GameState, type PlayerId } from "@tcg/riftbound-engine";
export interface PaymentRequest {
  state: GameState;
  viewerId?: PlayerId;
  action: Extract<Action, { type: "play" | "activate" | "hide" }>;
}
export const prepareHumanPayment = ({ state, action, viewerId = "p1" }: PaymentRequest) =>
  planRunePayment(state, viewerId, action);
