import { proveBorrowedAllyReturn } from "../../../testing/return-ally-action.ts";
import { escapeTheWreckage } from "./escape-the-wreckage.ts";

/** @covers q2svd53zc9-a1 */
proveBorrowedAllyReturn(escapeTheWreckage, 3, "memory", true, true);
