import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { avatarOfGenbu } from "./avatar-of-genbu.ts";
import { fabledSapphireFatestone } from "../../HVN/items/fabled-sapphire-fatestone.ts";
import { fabledRubyFatestone } from "../../HVN/items/fabled-ruby-fatestone.ts";
import { proveAvatarFatestone } from "../../../testing/avatar-fatestone.ts";

/** @covers 67CIhG8hmG-a2 */
describe("Avatar of genbu — sacrifice", () =>
  proveAvatarFatestone(avatarOfGenbu, fabledSapphireFatestone, fabledRubyFatestone));

/** @covers 67CIhG8hmG-a1 */
for (const name of ["Guo Jia", "Other"])
  for (const water of [11, 12, 13])
    it(`checks the controller's water cards and lineage for all four bonuses, ${name}, ${water}`, () => {
      const { p, game, stat, object } = cardScenario(avatarOfGenbu, {
        name,
        zones: { field: [avatarOfGenbu], graveyard: [...copies(water, giantTortoise), blitzMage] },
        opponent: { graveyard: [giantTortoise] },
      });
      const avatar = p.card(avatarOfGenbu),
        active = water >= 12 && name === "Guo Jia";
      expect([stat(avatar, "power"), stat(avatar, "life")]).toEqual(active ? [3, 6] : [1, 4]);
      expect(
        grandArchiveObjectActiveKeywords(game.program, game.state, object(avatar))
          .map((k) => k.name)
          .sort(),
      ).toEqual(active ? ["taunt", "vigor"] : []);
    });
