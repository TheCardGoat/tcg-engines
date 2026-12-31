import { resolve } from "node:path";
import { expect, test } from "vite-plus/test";
import {
  welcomeToNightCityRetailCorpoSecurity as corpo,
  welcomeToNightCityRetailEmergencyAtlus as atlus,
  welcomeToNightCityRetailFoolOnTheHill as fool,
  welcomeToNightCityRetailOverwatchPanamSGift as overwatch,
  welcomeToNightCityRetailPanamPalmerNomadCavalry as panam,
  welcomeToNightCityRetailRiverWardDetectiveOnTheHunt as river,
} from "@tcg/cyberpunk-cards";
import { AIPlayer, buildDecisionContext } from "@tcg/cyberpunk-engine";
import { CyberpunkTestEngine, P1 } from "../../../packages/engine/src/testing/index.ts";
import {
  createSubmittedTraumaOverwatchDeck,
  createTraumaOverwatchDeck,
  traumaOverwatchGearPilot,
  traumaOverwatchPilot,
  traumaOverwatchPilotVariants,
} from "../src/trauma-overwatch-pilot.ts";

test("loads the submitted list with its printed card counts and RAM limits", () => {
  const deck = createSubmittedTraumaOverwatchDeck();
  expect(deck.legends).toHaveLength(3);
  expect(deck.mainDeck).toHaveLength(40);
  expect(deck.mainDeck.filter((slug) => slug === "trauma-team-operatives")).toHaveLength(3);
  expect(deck.mainDeck.filter((slug) => slug === "mandibular-upgrade")).toHaveLength(1);
});

test("the historical Gear pilot equips Overwatch to Panam's Legend", () => {
  const engine = CyberpunkTestEngine.createWithFixture({
    hand: [overwatch],
    field: [{ card: corpo, spent: true, hasLag: false }],
    legendArea: [
      { card: panam, faceDown: false, spent: true },
      { card: river, faceDown: false, spent: true },
    ],
    eddies: 5,
    deck: [corpo, corpo, corpo, corpo, corpo],
  }).getLocalEngine();
  const player = new AIPlayer(engine, P1, traumaOverwatchGearPilot);
  for (let step = 0; step < 5; step++) {
    expect(player.step().kind).toBe("acted");
    const legends = engine.getFilteredView(P1).players[P1]?.zones.legendArea;
    if (!Array.isArray(legends)) throw new Error("Missing Legends");
    const carrier = legends.find((card) => card.attachedGearIds.length > 0);
    if (carrier) {
      expect(carrier.cardName).toBe(panam.name);
      return;
    }
  }
  throw new Error("Overwatch was not equipped");
});

test("the opening pilot sells a spare Program when it unlocks a cheap Unit", () => {
  const fixture = CyberpunkTestEngine.createWithFixture({
    hand: [corpo, fool],
    eddies: 1,
    deck: [corpo, corpo, corpo],
  });
  fixture.spendAllLegends();
  const engine = fixture.getLocalEngine();
  const pilot = traumaOverwatchPilotVariants.get("trauma-curve-unlock");
  if (!pilot) throw new Error("Missing curve pilot");
  const ctx = buildDecisionContext(engine, P1, () => 0.5);
  const hand = ctx.view.players[P1]?.zones.hand;
  if (!Array.isArray(hand)) throw new Error("Missing hand");
  expect(ctx.view.players[P1]?.availableEddies).toBe(1);
  expect(pilot.decideAction(ctx)).toMatchObject({
    kind: "command",
    move: "sellCard",
    args: { cardId: hand.find((card) => card.cardName === fool.name)?.instanceId },
  });
  expect(new AIPlayer(engine, P1, pilot).step().kind).toBe("acted");
  const afterSale = buildDecisionContext(engine, P1, () => 0.5);
  expect(afterSale.view.players[P1]?.availableEddies).toBe(2);
  expect(afterSale.prompt.availableMoves).toContainEqual({
    moveId: "playCard",
    inputSpec: {
      type: "playCard",
      candidates: [{ cardId: hand.find((card) => card.cardName === corpo.name)?.instanceId }],
    },
  });
});

test("the body-first pilot deploys its first cheap Unit before Gear", () => {
  const fixture = CyberpunkTestEngine.createWithFixture({
    hand: [corpo, overwatch],
    legendArea: [{ card: panam, faceDown: false }, river],
    eddies: 5,
    deck: [corpo, corpo, corpo],
  });
  const engine = fixture.getLocalEngine();
  const pilot = traumaOverwatchPilotVariants.get("trauma-curve-body-first");
  if (!pilot) throw new Error("Missing body-first pilot");
  expect(new AIPlayer(engine, P1, pilot).step().kind).toBe("acted");
  const field = engine.getFilteredView(P1).players[P1]?.zones.field;
  expect(field).toEqual([expect.objectContaining({ cardName: corpo.name })]);
});

test("the default specialist uses the exact confirmed deck and pilot", async () => {
  const { readFile } = await import("node:fs/promises");
  const manifest = JSON.parse(
    await readFile(
      resolve(
        import.meta.dirname,
        "../../../reports/trauma-overwatch/unit-power-confirmation-manifest.json",
      ),
      "utf8",
    ),
  );
  const confirmed = manifest.candidates[0];
  expect(createTraumaOverwatchDeck()).toMatchObject({
    legends: confirmed.legends,
    mainDeck: confirmed.mainDeck,
  });
  expect(traumaOverwatchPilotVariants.get(confirmed.pilotId)).toBe(traumaOverwatchPilot);

  const fixture = CyberpunkTestEngine.createWithFixture({
    hand: [corpo, atlus, overwatch],
    eddies: 5,
    deck: [corpo, corpo, corpo],
  });
  const engine = fixture.getLocalEngine();
  expect(new AIPlayer(engine, P1, traumaOverwatchPilot).step().kind).toBe("acted");
  expect(engine.getFilteredView(P1).players[P1]?.zones.field).toEqual([
    expect.objectContaining({ cardName: atlus.name }),
  ]);
});
