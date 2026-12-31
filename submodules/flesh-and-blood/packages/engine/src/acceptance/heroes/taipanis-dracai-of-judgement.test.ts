import { expect, it } from "vite-plus/test";
import { dash } from "../../../../cards/src/cards/heroes/dash.ts";
import { taipanisDracaiOfJudgement as taipanis } from "../../../../cards/src/cards/heroes/taipanis-dracai-of-judgement.ts";
import { frostingRed } from "../../../../cards/src/cards/actions/frosting.ts";
import { markOfTheBlackWidowRed } from "../../../../cards/src/cards/actions/mark-of-the-black-widow.ts";
import { cintariSellsword } from "../../../../cards/src/cards/tokens/cintari-sellsword.ts";
import { might } from "../../../../cards/src/cards/tokens/might.ts";
import {
  createFabMatchContext,
  restoreFabMatchSnapshot,
  serializeFabMatchSnapshot,
} from "../../snapshot/match-context.ts";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "../../testing/index.ts";

function reload(game: FabTestEngine) {
  const state = game.getState();
  const context = createFabMatchContext(state.cardDefinitions, state.publicCardIdentities);
  const snapshot = serializeFabMatchSnapshot(state);
  const restored = restoreFabMatchSnapshot(JSON.parse(JSON.stringify(snapshot)), context);
  expect(restored.decision).toEqual(snapshot.decision);
  return FabTestEngine.fromState(restored);
}

it("CR 1.8.5f keeps the exact spell and its legal alternatives across a save and reload", () => {
  const game = FabTestEngine.start(
    { hero: taipanis, hand: [frostingRed, markOfTheBlackWidowRed], life: 15, deck: 8 },
    { hero: dash, arena: [cintariSellsword, might], hand: [], life: 3, deck: 8 },
    FAB_MANUAL_HARNESS,
  );
  game.as(taipanis).play(frostingRed, { target: game.as(dash).id });
  game.untilIdle({ optionals: "accept", entityTargets: "pause" });
  const resumed = reload(game);
  const Taipanis = resumed.as(taipanis);
  const Dash = resumed.as(dash);
  expect(() => Taipanis.targetRequired(Dash)).toThrow(/not a legal target/i);
  expect(() => Taipanis.targetRequired(Dash.ref(might))).toThrow(/not a legal target/i);
  Taipanis.targetRequired(Dash.ref(cintariSellsword));

  const finished = reload(resumed);
  finished.untilIdle({ optionals: "throw", entityTargets: "throw" });
  expectFabPlayer(finished.as(taipanis)).toHaveLife(15);
  expectFabPlayer(finished.as(dash)).toHaveLife(3);
  expectFabCard(finished.as(taipanis), markOfTheBlackWidowRed).toBeIn("graveyard");
  expectFabCard(finished.as(taipanis), frostingRed).toBeIn("graveyard");
  expect(finished.as(dash).zone("arena")).not.toContain(cintariSellsword.canonicalId);
  expectFabCard(finished.as(dash), might).toBeIn("arena");
});
