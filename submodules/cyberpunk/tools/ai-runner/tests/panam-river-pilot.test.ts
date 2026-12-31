import { expect, test } from "vite-plus/test";
import {
  welcomeToNightCityRetailCorpoSecurity as corpo,
  welcomeToNightCityRetailOverwatchPanamSGift as overwatch,
  welcomeToNightCityRetailPanamPalmerNomadCavalry as panam,
  welcomeToNightCityRetailRiverWardDetectiveOnTheHunt as river,
  welcomeToNightCityRetailSandevistan as sandevistan,
  welcomeToNightCityRetailZetatechFaceplate as faceplate,
} from "@tcg/cyberpunk-cards";
import { AIPlayer, buildDecisionContext } from "@tcg/cyberpunk-engine";
import { CyberpunkTestEngine, P1 } from "../../../packages/engine/src/testing/index.ts";
import { panamRiverPilots } from "../src/panam-river-pilot.ts";

test.each([
  { gear: overwatch, host: panam },
  { gear: sandevistan, host: panam },
  { gear: faceplate, host: river },
])("equips $gear.name to $host.name", ({ gear, host }) => {
  const engine = CyberpunkTestEngine.createWithFixture({
    hand: [gear],
    field: [{ card: corpo, spent: true, hasLag: false }],
    legendArea: [
      { card: panam, faceDown: false, spent: true },
      { card: river, faceDown: false, spent: true },
    ],
    eddies: 5,
    deck: [corpo, corpo, corpo, corpo, corpo],
  });
  const local = engine.getLocalEngine();
  const isolated = panamRiverPilots.get(
    gear === faceplate ? "river-faceplate-play" : "panam-gear-placement",
  );
  if (!isolated) throw new Error("Missing isolated pilot");
  const player = new AIPlayer(local, P1, isolated);
  const opening = buildDecisionContext(local, P1, () => 0.5);
  if (gear === faceplate) {
    expect(isolated.decideAction(opening)).toMatchObject({
      kind: "command",
      move: "activateAbility",
    });
  }
  // River's free play can require more than one decision to resolve.
  for (let step = 0; step < 5; step++) {
    expect(player.step().kind).toBe("acted");
    const legends = local.getFilteredView(P1).players[P1]?.zones.legendArea;
    if (!Array.isArray(legends)) throw new Error("Missing Legends");
    const carrier = legends.find((card) => card.attachedGearIds.length > 0);
    if (carrier) {
      expect(carrier.cardName).toBe(host.name);
      return;
    }
  }
  throw new Error(`The pilot did not equip ${gear.name}`);
});
