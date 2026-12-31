import {
  welcomeToNightCityRetailCorpoSecurity,
  welcomeToNightCityRetailFloorIt,
  welcomeToNightCityRetailMoxInciters,
  welcomeToNightCityRetailSecondhandBombus,
  welcomeToNightCityRetailSwordwiseHuscle,
  welcomeToNightCityRetailHanakoArasakaInAGildedCage,
} from "@tcg/cyberpunk-cards";

import { CYBERPUNK_P1 } from "../cyberpunk-simulator-pom";
import { expectEqual, type CyberpunkFixtureBehavior } from "./cyberpunk-fixture-behavior";
import {
  expectExcludes,
  expectIncludes,
  getZoneDefinitionIds,
} from "./cyberpunk-unit-fixture-helpers";

export const unitHanakoArasakaInAGildedCageBehavior: CyberpunkFixtureBehavior = {
  scenarioId: "unitHanakoArasakaInAGildedCage",
  label: "Hanako Arasaka - play trigger keeps top-deck cost matches",
  references: [
    "packages/engine/src/cards/units/hanako-arasaka-in-a-gilded-cage.test.ts",
    "apps/multi-game-simulator/src/games/cyberpunk/engine/fixtures/scenarios/units.ts",
  ],
  async run(pom) {
    const hanako = await pom.getCardInZoneByDefinitionId(
      "hand",
      CYBERPUNK_P1,
      welcomeToNightCityRetailHanakoArasakaInAGildedCage.id,
    );

    expectEqual("Hanako initial deck size", await pom.getDeckSize(CYBERPUNK_P1), 40);
    await pom.playCardFromHand(hanako.instanceId, CYBERPUNK_P1);

    await pom.expectPendingChoiceType(CYBERPUNK_P1, "scry");
    const revealed = await pom.getSearchDeckRevealedCardIds(CYBERPUNK_P1);
    expectEqual("Hanako revealed count", revealed.length, 4);
    const definitions = await Promise.all(revealed.map((id) => pom.getCardDefinitionId(id)));
    const matches = revealed.filter(
      (_, i) =>
        definitions[i] === welcomeToNightCityRetailSwordwiseHuscle.id ||
        definitions[i] === welcomeToNightCityRetailMoxInciters.id,
    );
    expectEqual("Hanako cost matches", matches.length, 2);
    await pom.resolveScry(matches, CYBERPUNK_P1);
    await pom.expectPendingChoiceType(CYBERPUNK_P1, null);
    await pom.expectFieldSize(CYBERPUNK_P1, 2);
    await pom.expectHandSize(CYBERPUNK_P1, 2);
    await pom.expectTrashSize(CYBERPUNK_P1, 0);
    expectEqual("Hanako deck after search", await pom.getDeckSize(CYBERPUNK_P1), 38);
    await pom.expectEddies(CYBERPUNK_P1, 0);

    const handDefinitions = await getZoneDefinitionIds(pom, "hand", CYBERPUNK_P1);
    expectIncludes(
      "Hanako hand definitions",
      handDefinitions,
      welcomeToNightCityRetailSwordwiseHuscle.id,
    );
    expectIncludes(
      "Hanako hand definitions",
      handDefinitions,
      welcomeToNightCityRetailMoxInciters.id,
    );
    expectExcludes(
      "Hanako hand definitions",
      handDefinitions,
      welcomeToNightCityRetailSecondhandBombus.id,
    );

    expectExcludes("Hanako hand definitions", handDefinitions, welcomeToNightCityRetailFloorIt.id);
    expectExcludes(
      "Hanako hand definitions",
      handDefinitions,
      welcomeToNightCityRetailCorpoSecurity.id,
    );
  },
};
