import { proveNegateUnlessPaid } from "../../../testing/negate-unless-paid.ts";
import { frostbind } from "./frostbind.ts";

/** @covers z0fgm3pal7-a1 */
proveNegateUnlessPaid(frostbind, 2, 2, true);
