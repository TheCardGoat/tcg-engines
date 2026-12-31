import { proveNegateUnlessPaid } from "../../../testing/negate-unless-paid.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { dissonantFractal } from "../../HVN/phantasias/dissonant-fractal.ts";
import { glimmeringRefusal } from "./glimmering-refusal.ts";

/** @covers fp773yotth-a1 */
for (const amount of [0, 1, 3])
  proveNegateUnlessPaid(glimmeringRefusal, 2, amount, true, copies(amount, dissonantFractal));
