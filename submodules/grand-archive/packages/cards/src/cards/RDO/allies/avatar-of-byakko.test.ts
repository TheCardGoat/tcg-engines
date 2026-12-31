import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { lavasoulTiger } from "../../AMB/allies/lavasoul-tiger.ts";
import { liturgyOfCorruption } from "../actions/liturgy-of-corruption.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { blazingDirewolf } from "../../DOA/allies/blazing-direwolf.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { describe, it, expect } from "vitest";
import { avatarOfByakko } from "./avatar-of-byakko.ts";
import { fabledEmeraldFatestone } from "../../HVN/items/fabled-emerald-fatestone.ts";
import { fabledSapphireFatestone } from "../../HVN/items/fabled-sapphire-fatestone.ts";
import { proveAvatarFatestone } from "../../../testing/avatar-fatestone.ts";

/** @covers TjiH4U35bv-a2 */
describe("Avatar of byakko — sacrifice", () =>
  proveAvatarFatestone(avatarOfByakko, fabledEmeraldFatestone, fabledSapphireFatestone));

/** @covers TjiH4U35bv-a1 */
for (const name of ["Guo Jia", "Other"])
  for (const beasts of [[], [grayWolf], [grayWolf, blazingDirewolf]])
    it(`uses the highest friendly Beast base power, ${name}, ${beasts.length} Beasts`, () => {
      const { p, game, stat, pay } = cardScenario(avatarOfByakko, {
        name,
        reserve: 2,
        zones: { field: [avatarOfByakko, blitzMage, ...beasts], hand: [liturgyOfCorruption] },
        opponent: { field: [lavasoulTiger] },
      });
      const avatar = p.card(avatarOfByakko),
        expected = name === "Other" ? 1 : [1, 2, 4][beasts.length];
      expect(stat(avatar, "power")).toBe(expected);
      if (beasts.length) {
        const wolf = p.card(grayWolf);
        p.activate(liturgyOfCorruption, {
          reservePayment: pay(2),
          targets: { "target-1": [wolf.objectId] },
        });
        passEffectsStack(game);
        expect(stat(wolf, "power")).toBe(3);
        expect(stat(avatar, "power")).toBe(expected);
      }
    });
