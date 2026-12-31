import { describe } from "vitest";
import { goldenGambit } from "./golden-gambit.ts";
import { pawnPiece } from "../../PTM/tokens/pawn-piece.ts";
import { proveAdditionalPaymentDraw } from "../../../testing/additional-payment-draw.ts";
import { proveChampionBonusFastActivation } from "../../../testing/champion-bonus-fast-activation.ts";

/** @covers B1EbF6jcYF-a1 */
describe("Golden Gambit Alice Bonus timing", () => {
  proveChampionBonusFastActivation({
    card: goldenGambit,
    name: "Alice",
    reserveCost: 3,
    sacrifice: pawnPiece,
  });
});

/** @covers B1EbF6jcYF-a2
 * @covers B1EbF6jcYF-a3
 */
describe("goldenGambit payment and draw", () => {
  proveAdditionalPaymentDraw({ card: goldenGambit, paymentCard: pawnPiece });
});
