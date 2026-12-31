import { describe } from "vitest";
import { lesserBoonOfEnchantment } from "./lesser-boon-of-enchantment.ts";
import { proveBoonScavenge } from "../../../testing/boon-scavenge.ts";
import { chasingShadows } from "../../RDO/phantasias/chasing-shadows.ts";
import { perishingFlorets } from "../../RDO/phantasias/perishing-florets.ts";
/** @covers 56ZA1DHSBp-a1 */
describe("Lesser Boon of Enchantment — scavenge", () =>
  proveBoonScavenge(lesserBoonOfEnchantment, [chasingShadows, perishingFlorets]));
