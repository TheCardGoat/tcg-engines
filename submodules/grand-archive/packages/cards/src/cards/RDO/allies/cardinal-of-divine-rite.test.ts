import { playImbueEntry } from "../../../testing/imbued-entry.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { aetherialProjection } from "../../PTM/phantasias/aetherial-projection.ts";
import { stardustOracle } from "../../PTM/allies/stardust-oracle.ts";
import { angelAttendant } from "./angel-attendant.ts";
import { cardinalOfDivineRite } from "./cardinal-of-divine-rite.ts";
import { it, expect } from "vitest";

/** @covers UilIL2xYxb-a1 */
for (const owner of ["mine", "theirs", "absent"])
  for (const angel of [true, false])
    it(`prevents Angels on either side from becoming imbued, Cardinal=${owner}, Angel=${angel}`, () => {
      const { game, p, source, imbued, object } = playImbueEntry(
        angel ? angelAttendant : stardustOracle,
        aetherialProjection,
        2,
        2,
        true,
        {
          zones: { field: owner === "mine" ? [cardinalOfDivineRite] : [] },
          opponent: { field: owner === "theirs" ? [cardinalOfDivineRite] : [] },
        },
      );
      expect(imbued).toBe(!angel || owner === "absent");
      expect(object(source).activationStates.has("imbued")).toBe(imbued);
      expect(
        grandArchiveObjectActiveKeywords(game.program, game.state, object(source)).some(
          (k) => k.name === (angel ? "intercept" : "stealth"),
        ),
      ).toBe(imbued);
      expect(p.zone("memory")).toHaveLength(2);
    });
