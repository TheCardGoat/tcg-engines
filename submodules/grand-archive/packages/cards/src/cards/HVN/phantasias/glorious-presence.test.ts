import { describe } from "vitest";
import { gloriousPresence } from "./glorious-presence.ts";
import {
  proveOpposingActivationTax,
  provePantheonOpposingTax,
} from "../../../testing/opposing-activation-tax.ts";
/** @covers 5s2aumgjzn-a1 */
describe("Glorious Presence — advanced element tax while controlling Shenju", () => {
  proveOpposingActivationTax(gloriousPresence, "shenju");
});

describe("gloriousPresence — all Pantheon opponents", () => {
  provePantheonOpposingTax(gloriousPresence, "shenju");
});
