import type { Scenario } from "./types";
import {
  c,
  cardScenario,
  CyberpunkTestEngine,
  fullGigArea,
  P1,
  P2,
  powerThreeMockUnit,
  scenarioSeed,
  skipGainGig,
} from "./shared";

export const unitScenarios: Scenario[] = [
  cardScenario({
    id: "unitAnimalsWrecker",
    group: "unit-vanilla",
    label: "Animals Wrecker · printed power",
    description:
      "Play Animals Wrecker with exactly 6 Eddies. Check that the Unit enters with 10 power and no Play prompt.",
    player: { hand: [c.welcomeToNightCityRetailAnimalsWrecker], eddies: 6 },
  }),
  cardScenario({
    id: "unitHackedCorpo",
    group: "unit-play-trigger",
    label: "Hacked Corpo · recover a Program",
    description:
      "Play Hacked Corpo to trash three cards. Floor It is the only Program you can add to your hand.",
    player: {
      hand: [c.welcomeToNightCityRetailHackedCorpo],
      eddies: 4,
      deck: [
        c.welcomeToNightCityRetailFloorIt,
        c.welcomeToNightCityRetailSwordwiseHuscle,
        c.welcomeToNightCityRetailFieldOperator,
        c.welcomeToNightCityRetailMoxInciters,
      ],
    },
  }),
  cardScenario({
    id: "unitJapantownJonin",
    group: "unit-play-trigger",
    label: "Japantown Jonin · power bonus",
    description:
      "Play Japantown Jonin and give Swordwise Huscle +2 power. Attack with the 5-power Huscle to draw a card.",
    player: {
      hand: [c.welcomeToNightCityRetailJapantownJonin],
      eddies: 2,
      field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, hasLag: false }],
    },
    rival: { gigArea: [{ dieType: "d6", faceValue: 2 }] },
  }),
  cardScenario({
    id: "unitJohnnySilverhandCorpoFight",
    group: "unit-fight-trigger",
    label: "Johnny Silverhand · fight a CORPO",
    description:
      "Attack the spent 9-power Yorinobu with Johnny. Johnny wins despite the power difference and readies after his first win.",
    player: {
      field: [{ card: c.welcomeToNightCityRetailJohnnySilverhandNeverStopFighting, hasLag: false }],
    },
    rival: { field: [{ card: c.welcomeToNightCityRetailYorinobuArasakaSteelDragon, spent: true }] },
  }),
  cardScenario({
    id: "unitMaxtacHeavy",
    group: "unit-play-trigger",
    label: "MaxTac Heavy · rival Unit discount",
    description:
      "Two rival Units reduce the cost from 7 to 5. Play MaxTac Heavy with exactly 5 Eddies.",
    player: { hand: [c.welcomeToNightCityRetailMaxtacHeavy], eddies: 5 },
    rival: {
      field: [c.welcomeToNightCityRetailFieldOperator, c.welcomeToNightCityRetailSwordwiseHuscle],
    },
  }),
  {
    id: "unitMaxtacSquadron",
    group: "unit-turn-trigger",
    label: "MaxTac Squadron · ready a Legend",
    description:
      "End your turn with MaxTac Squadron spent. Choose the spent face-up Goro Takemura to ready him.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          field: [{ card: c.welcomeToNightCityRetailMaxtacSquadron, spent: true, hasLag: false }],
          legendArea: [
            { card: c.welcomeToNightCityRetailGoroTakemuraVengefulBodyguard, faceDown: false },
          ],
        },
        { legendArea: [] },
        { seed: scenarioSeed("unitMaxtacSquadron"), autoGainGig: false },
      );
      // The opening refresh readies Legends before the first Main Phase.
      engine.judgeSpendCard(c.welcomeToNightCityRetailGoroTakemuraVengefulBodyguard, { as: P1 });
      return engine;
    },
  },
  cardScenario({
    id: "unitRitaWheelerFirstSpend",
    group: "unit-attack-trigger",
    label: "Rita Wheeler · first spend",
    description:
      "Attack with Rita to spend her for the first time this turn. Draw Floor It and choose one of the two cards to discard.",
    player: {
      field: [{ card: c.welcomeToNightCityRetailRitaWheelerNoStupidQuestions, hasLag: false }],
      hand: [c.welcomeToNightCityRetailFieldOperator],
      deck: [c.welcomeToNightCityRetailFloorIt, c.welcomeToNightCityRetailSwordwiseHuscle],
    },
    rival: { gigArea: [{ dieType: "d6", faceValue: 2 }] },
  }),
  cardScenario({
    id: "unitRocknRockerboy",
    group: "unit-vanilla",
    label: "Rockn' Rockerboy · printed power",
    description:
      "Play Rockn' Rockerboy with exactly 5 Eddies. Check that the Unit enters with 8 power and no Play prompt.",
    player: { hand: [c.welcomeToNightCityRetailRocknRockerboy], eddies: 5 },
  }),
  cardScenario({
    id: "unitTygersWhisper",
    group: "unit-play-trigger",
    label: "Tyger's Whisper · free Call",
    description:
      "Spend your last 2 Eddies to play Tyger's Whisper. Accept the free Call and choose the face-down Legend.",
    player: {
      hand: [c.welcomeToNightCityRetailTygerSWhisper],
      eddies: 2,
      legendArea: [
        { card: c.welcomeToNightCityRetailGoroTakemuraVengefulBodyguard, faceDown: true },
      ],
    },
  }),
  cardScenario({
    id: "unitValentinoStreetRacer",
    group: "unit-rush",
    label: "Valentino Street Racer · Adrenaline",
    description:
      "Play Valentino Street Racer. Give Adrenaline to the lagged Swordwise Huscle and attack this turn. Animals Wrecker costs too much to qualify.",
    player: {
      hand: [c.welcomeToNightCityRetailValentinoStreetRacer],
      eddies: 3,
      field: [
        { card: c.welcomeToNightCityRetailSwordwiseHuscle, hasLag: true },
        { card: c.welcomeToNightCityRetailAnimalsWrecker, hasLag: true },
      ],
    },
    rival: { gigArea: [{ dieType: "d6", faceValue: 2 }] },
  }),
  cardScenario({
    id: "unitWestbrookNetrunner",
    group: "unit-gig-prevention",
    label: "Westbrook Netrunner · protect small Gigs",
    description:
      "Play Westbrook Netrunner. On the rival turn, attack with the 6-power Legend. Choose the 3 to see the theft fail. Reset and choose the 7 to steal it.",
    player: {
      hand: [c.welcomeToNightCityRetailWestbrookNetrunner],
      eddies: 4,
      gigArea: [
        { dieType: "d6", faceValue: 3 },
        { dieType: "d8", faceValue: 7 },
      ],
    },
    rival: { field: [{ card: c.welcomeToNightCityRetailVStreetkid, hasLag: false }] },
  }),
  {
    id: "pepeReadyLegendsPrompt",
    group: "unit-play-trigger",
    label: "Pepe · ready MERC Legends prompt",
    description:
      "Stops at Pepe's optional ready choice with two spent MERC Legends and a Gig value-pair. Reload to reset the same choice.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          field: [
            {
              card: c.welcomeToNightCityRetailPepeNajarroWorkingDoubles,
              spent: false,
              hasLag: false,
            },
          ],
          legendArea: [
            { card: c.welcomeToNightCityRetailVStreetkid, spent: true, faceDown: false },
            {
              card: c.welcomeToNightCityRetailAltCunninghamSoulkillerArchitect,
              spent: true,
              faceDown: false,
            },
          ],
          gigArea: [
            { dieType: "d8", faceValue: 5 },
            { dieType: "d6", faceValue: 5 },
          ],
        },
        { field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }] },
        { seed: scenarioSeed("pepeReadyLegendsPrompt"), autoGainGig: false },
      );
      // The opening refresh readies Legends; spend them after fixture initialization.
      engine.judgeSpendCard(c.welcomeToNightCityRetailVStreetkid, { as: P1 });
      engine.judgeSpendCard(c.welcomeToNightCityRetailAltCunninghamSoulkillerArchitect, { as: P1 });
      engine.attackUnit(
        c.welcomeToNightCityRetailPepeNajarroWorkingDoubles,
        c.welcomeToNightCityRetailCorpoSecurity,
        { as: P1 },
      );
      const choice = engine.getState().G.turnMetadata.pendingChoice;
      if (choice?.type !== "chooseTarget" || choice.payload.eligibleIds?.length !== 2) {
        throw new Error("Pepe prompt fixture must offer two spent MERC Legends.");
      }
      return engine;
    },
  },
  {
    id: "unitOctantRetail",
    group: "unit-gig-condition",
    label: "Octant (Retail) · 8+ Gig cost reduction",
    description:
      "Stat-overlay review: P1 has a powered Unit on the field and holds Octant with two friendly 8+ Gigs, reducing its 7 €$ cost to 5 €$.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailOctant],
          field: [
            {
              card: c.welcomeToNightCityRetailCorpoSecurity,
              spent: false,
              hasLag: false,
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 5,
          gigArea: [
            { dieType: "d8", faceValue: 8 },
            { dieType: "d10", faceValue: 9 },
            { dieType: "d6", faceValue: 4 },
          ],
        },
        {
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
        },
        { seed: scenarioSeed("unitOctantRetail"), autoGainGig: false },
      ),
  },
  {
    id: "retailNewCardAbilities",
    group: "unit-play-trigger",
    label: "Retail new cards · ability review board",
    description:
      "Manual QA board for the July retail release: Appetite for Destruction is playable from hand; Hanako is face-up with friendly/rival Gigs; Pepe and Rita are ready on the field; spent Merc Legends and a friendly Gig value-pair make their effects inspectable. The board is intentionally deterministic and has AI disabled via ?ai=off.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailFieldOperator,
            c.welcomeToNightCityRetailIndustrialAssembly,
            c.welcomeToNightCityRetailOverTheEdge,
            c.welcomeToNightCityRetailViktorVektorYouMightFeelALittlePinch,
            c.welcomeToNightCityRetailAppetiteForDestruction,
          ],
          deck: [c.welcomeToNightCityRetailMoxInciters, c.welcomeToNightCityRetailSwordwiseHuscle],
          field: [
            {
              card: c.embracingPowerRetailStarterDeckGoroTakemuraLosingHisWay,
              spent: false,
              hasLag: false,
            },
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false, hasLag: false },
            {
              card: c.welcomeToNightCityRetailPepeNajarroWorkingDoubles,
              spent: false,
              hasLag: false,
            },
            {
              card: c.welcomeToNightCityRetailRitaWheelerNoStupidQuestions,
              spent: false,
              hasLag: false,
            },
          ],
          trash: [c.welcomeToNightCityRetailMantisBlades],
          legendArea: [
            {
              card: c.embracingPowerRetailStarterDeckYorinobuArasakaEmbracingDestruction,
              faceDown: false,
            },
            {
              card: c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch,
              faceDown: false,
            },
            {
              card: c.welcomeToNightCityRetailHanakoArasakaDaughterOfTheEmperor,
              faceDown: false,
              spent: false,
            },
            {
              card: c.welcomeToNightCityRetailVStreetkid,
              faceDown: false,
              spent: true,
            },
            {
              card: c.welcomeToNightCityRetailAltCunninghamSoulkillerArchitect,
              faceDown: false,
              spent: true,
            },
          ],
          eddies: 8,
          gigArea: fullGigArea({ d4: 1, d6: 5, d8: 5, d10: 2, d12: 4, d20: 3 }),
        },
        {
          hand: [c.welcomeToNightCityRetailRebootOptics],
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [
            { dieType: "d6", faceValue: 4 },
            { dieType: "d4", faceValue: 2 },
          ],
        },
        { seed: scenarioSeed("retailNewCardAbilities"), autoGainGig: false },
      ),
  },
  {
    id: "unitTheHeistDexterDeshawnOneLastChance",
    group: "unit-play-trigger",
    label: "Dexter DeShawn (The Heist) · PLAY adjusts a Gig",
    description:
      "P1 holds Dexter DeShawn with a friendly d6 Gig at 2. PLAY should prompt for a Gig target and adjust it by up to 1.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.theHeistRetailStarterDeckDexterDeshawnOneLastChance],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d8", faceValue: 4 }],
        },
        { seed: scenarioSeed("unitTheHeistDexterDeshawnOneLastChance"), autoGainGig: false },
      ),
  },
  {
    id: "unitWelcomeToNightCityRetailMoxIncitersMustAttack",
    group: "unit-play-trigger",
    label: "Mox Inciters · rival Unit must attack next turn",
    description:
      "P1 can play Mox Inciters and choose a rival Unit. The target gains mustAttack until P1's next turn.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("unitWelcomeToNightCityRetailMoxIncitersMustAttack"),
          autoGainGig: false,
        },
      ),
  },
  {
    id: "unitTheHeistMt0d12Flathead",
    group: "unit-street-cred",
    label: "MT0D12 Flathead (The Heist) · can't be blocked at lower Street Cred",
    description:
      "P1 has lower Street Cred than P2, so the The Heist Flathead should gain cantBeBlocked.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            {
              card: c.theHeistRetailStarterDeckMt0d12Flathead,
              spent: false,
              hasLag: false,
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 1 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false, hasLag: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d8", faceValue: 7 }],
        },
        { seed: scenarioSeed("unitTheHeistMt0d12Flathead"), autoGainGig: false },
      ),
  },
  {
    id: "unitEmbracingGoroTakemuraLosingHisWay",
    group: "unit-attack-trigger",
    label: "Goro Takemura (Embracing Power) · all face-up Legends attack bonus",
    description:
      "P1 has Goro Takemura and all friendly Legends face-up. ATTACK should grant +5 power this turn.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            {
              card: c.embracingPowerRetailStarterDeckGoroTakemuraLosingHisWay,
              spent: false,
              hasLag: false,
            },
          ],
          legendArea: [
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
            { card: c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe, faceDown: false },
          ],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitEmbracingGoroTakemuraLosingHisWay"), autoGainGig: false },
      ),
  },
  {
    id: "unitEmbracingMinotaur",
    group: "unit-play-trigger",
    label: "Minotaur (Embracing Power) · higher Street Cred defeats low-power Unit",
    description:
      "P1 has higher Street Cred and plays Minotaur. PLAY should target and defeat a rival Unit with power 5 or less.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.embracingPowerRetailStarterDeckMinotaur],
          eddies: 7,
          gigArea: [{ dieType: "d8", faceValue: 6 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        { seed: scenarioSeed("unitEmbracingMinotaur"), autoGainGig: false },
      ),
  },

  // ── Unit: BLOCKER + can't attack (Secondhand Bombus, Corpo Security) ────
  {
    id: "unitSecondhandBombus",
    group: "unit-blocker",
    label: "Secondhand Bombus · BLOCKER, can't attack",
    description:
      "P1 has Secondhand Bombus (yellow, cost 2, power 2) on the field. It has BLOCKER but can't attack. Rival is attacking with Armored Minotaur — Bombus should be available to redirect the attack. Tests BLOCKER keyword + cantAttack static rule.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          field: [
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: false },
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitSecondhandBombus"), autoGainGig: false },
      );
      if (engine.getState().G.turnMetadata.activePlayerId === P1) {
        engine.completeTurn({ as: P1 });
        skipGainGig(engine);
      }
      engine.attackRival(c.embracingPowerRetailStarterDeckMinotaur, { as: P2 });
      engine.resolveAttack({ as: P2 });
      return engine;
    },
  },
  {
    id: "unitCorpoSecurity",
    group: "unit-blocker",
    label: "Corpo Security · BLOCKER, can't attack",
    description:
      "P2 has Corpo Security (green, cost 2, power 2) on the field. It has BLOCKER but can't attack. Tests the same BLOCKER + cantAttack pattern from the opposing side perspective.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitCorpoSecurity"), autoGainGig: false },
      ),
  },

  // ── Unit: Vanilla attackers (Delamain, Emergency Atlus, Swordwise, T-Bug)
  {
    id: "unitDelamainCab",
    group: "unit-vanilla",
    label: "Delamain Cab · 7-power vanilla Vehicle",
    description:
      "P1 has Delamain Cab ready and lag-free on the field. Tests that the vanilla Vehicle renders at printed power and can start a direct attack.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [{ card: c.welcomeToNightCityRetailDelamainCab, spent: false, hasLag: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitDelamainCab"), autoGainGig: false },
      ),
  },
  {
    id: "unitEmergencyAtlus",
    group: "unit-vanilla",
    label: "Emergency Atlus · 7-power vanilla Vehicle Corpo",
    description:
      "P1 has Emergency Atlus ready and lag-free on the field. Tests that the vanilla Vehicle Corpo renders at printed power and can start a direct attack.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [{ card: c.welcomeToNightCityRetailEmergencyAtlus, spent: false, hasLag: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitEmergencyAtlus"), autoGainGig: false },
      ),
  },
  {
    id: "unitSwordwiseHuscle",
    group: "unit-vanilla",
    label: "Swordwise Huscle · 5-power vanilla Arasaka Merc",
    description:
      "P1 has Swordwise Huscle ready and lag-free on the field. Tests that the vanilla Arasaka Merc renders at printed power and can start a direct attack.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            {
              card: c.welcomeToNightCityRetailSwordwiseHuscle,
              spent: false,
              hasLag: false,
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitSwordwiseHuscle"), autoGainGig: false },
      ),
  },
  {
    id: "unitTBugAmateurPhilosopher",
    group: "unit-vanilla",
    label: "T-Bug · Amateur Philosopher · 5-power vanilla Netrunner Merc",
    description:
      "P1 has T-Bug - Amateur Philosopher ready and lag-free on the field. Tests that the vanilla Netrunner Merc renders at printed power and can start a direct attack.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            {
              card: c.welcomeToNightCityRetailTBugAmateurPhilosopher,
              spent: false,
              hasLag: false,
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitTBugAmateurPhilosopher"), autoGainGig: false },
      ),
  },

  // ── Unit: Gig stolen triggers (Ruthless Lowlife, Evelyn Parker) ─────────
  {
    id: "unitRuthlessLowlife",
    group: "unit-gig-stolen",
    label: "Ruthless Lowlife · sets stolen gigs to value 1",
    description:
      "P1 has Ruthless Lowlife (red, cost 2, power 1) spent on the field. When a rival steals friendly gigs, the stolen gigs' values become 1. Tests the onGigStolen trigger with cardState condition (spent).",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [
            { card: c.welcomeToNightCityRetailMoxInciters, spent: true },
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [
            { dieType: "d4", faceValue: 4 },
            { dieType: "d8", faceValue: 7 },
          ],
        },
        {
          field: [{ card: c.embracingPowerRetailStarterDeckMinotaur, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitRuthlessLowlife"), autoGainGig: false },
      );
      engine.completeTurn({ as: P1 });
      skipGainGig(engine);
      engine.passPhase({ as: P2 });
      return engine;
    },
  },
  {
    id: "unitEvelynParkerSchemingSiren",
    group: "unit-gig-stolen",
    label: "Evelyn Parker · Scheming Siren · draw when gigs stolen while spent",
    description:
      "P1 has Evelyn Parker - Scheming Siren (blue, cost 2, power 1) spent on the field. When a rival steals friendly gigs while she is spent, draw 1 card. Tests onGigStolen trigger with cardState condition.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [
            { card: c.welcomeToNightCityRetailEvelynParkerSchemingSiren, spent: true },
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [
            { dieType: "d4", faceValue: 4 },
            { dieType: "d8", faceValue: 7 },
          ],
        },
        {
          field: [{ card: c.embracingPowerRetailStarterDeckMinotaur, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitEvelynParkerSchemingSiren"), autoGainGig: false },
      );
      engine.completeTurn({ as: P1 });
      skipGainGig(engine);
      engine.passPhase({ as: P2 });
      return engine;
    },
  },

  // ── Unit: Static power scaling (Jackie Welles, Goro Takemura) ───────────
  {
    id: "unitJackieWellesRideOrDieChoom",
    group: "unit-power-scaling",
    label: "Jackie Welles · +2 power per friendly gig",
    description:
      "P1 has Jackie Welles - Ride Or Die Choom (yellow, cost 6, power 6). P1 has 3 gigs — Jackie gets +6 power (total 12). Tests the perCount power scaling based on gig count.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.welcomeToNightCityRetailJackieWellesRideOrDieChoom, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [
            { dieType: "d4", faceValue: 3 },
            { dieType: "d6", faceValue: 5 },
            { dieType: "d8", faceValue: 2 },
          ],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: true },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitJackieWellesRideOrDieChoom"), autoGainGig: false },
      );
      return engine;
    },
  },
  {
    id: "unitGoroTakemuraLosingHisWay",
    group: "unit-power-scaling",
    label: "Goro Takemura · +1 power per face-up legend on your turn",
    description:
      "P1 has Goro Takemura - Losing His Way (green, cost 4, power 5). P1 has 2 face-up legends — Goro gets +2 during P1's turn (total 7). Tests perCount power scaling with face-up legend condition + friendly turn condition.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [
            { card: c.embracingPowerRetailStarterDeckGoroTakemuraLosingHisWay, spent: false },
          ],
          legendArea: [
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
            {
              card: c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch,
              faceDown: false,
            },
          ],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: true },
          ],
          legendArea: [],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitGoroTakemuraLosingHisWay"), autoGainGig: false },
      );
      return engine;
    },
  },

  // ── Unit: Street Cred conditions (MT0D12 Flathead, Armored Minotaur) ────
  {
    id: "unitMt0d12Flathead",
    group: "unit-street-cred",
    label: "MT0D12 Flathead · 7+ Street Cred → can't be blocked",
    description:
      "P1 has MT0D12 Flathead (blue, cost 5, power 5). P1 has 8 Street Cred (d4=3 + d6=5) — above the 7 threshold. Tests the cantBeBlocked static rule conditioned on Street Cred.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.theHeistRetailStarterDeckMt0d12Flathead, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [
            { dieType: "d4", faceValue: 3 },
            { dieType: "d6", faceValue: 5 },
          ],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d8", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitMt0d12Flathead"), autoGainGig: false },
      ),
  },
  {
    id: "unitArmoredMinotaur",
    group: "unit-street-cred",
    label: "Armored Minotaur · 12+ Street Cred → defeat rival on play",
    description:
      "P1 holds Armored Minotaur (red, cost 6, power 9). P1 has 14 Street Cred (d4=4 + d6=6 + d8=4) — above the 12 threshold. Rival has Corpo Security (power 2) and Swordwise Huscle (power 5). PLAY trigger should let P1 defeat a rival unit with power ≤ 5.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.embracingPowerRetailStarterDeckMinotaur],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 7,
          gigArea: [
            { dieType: "d4", faceValue: 4 },
            { dieType: "d6", faceValue: 6 },
            { dieType: "d8", faceValue: 4 },
          ],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d10", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitArmoredMinotaur"), autoGainGig: false },
      ),
  },

  // ── Unit: On Play triggers (Hanako Arasaka, Placide, Adam Smasher) ──────
  {
    id: "unitHanakoArasakaInAGildedCage",
    group: "unit-play-trigger",
    label: "Hanako Arasaka · PLAY reveals top 4, adds matching cost to hand",
    description:
      "P1 holds Hanako Arasaka (yellow, cost 3, power 0). P1 has a gig d4 at face value 3. PLAY trigger: reveal top 4 cards of deck, add cards with cost equal to gig value (3) to hand, trash the rest. Tests cost-matching deck search bound to gig value.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailHanakoArasakaInAGildedCage],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          deck: [
            c.welcomeToNightCityRetailSwordwiseHuscle,
            c.welcomeToNightCityRetailCorpoSecurity,
            c.welcomeToNightCityRetailFloorIt,
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailSecondhandBombus,
          ],
          gigArea: [{ dieType: "d4", faceValue: 3 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("unitHanakoArasakaInAGildedCage"),
          autoGainGig: false,
          preserveDeckOrder: true,
        },
      );
      return engine;
    },
  },
  {
    id: "unitGildedMaton",
    group: "unit-play-trigger",
    label: "Gilded Maton · defeat friendly Gear to defeat low-cost rival Unit",
    description:
      "P1 holds Gilded Maton (yellow, cost 4, power 3). P1 has a friendly Gear attached to Swordwise Huscle, and rival has both low-cost and high-cost Units. Visual fixture for the release card's if-you-do play trigger.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailGildedMaton],
          field: [
            {
              card: c.welcomeToNightCityRetailSwordwiseHuscle,
              spent: false,
              attachedGears: [c.welcomeToNightCityRetailKiroshiOptics],
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 5,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitGildedMaton"), autoGainGig: false },
      ),
  },
  {
    id: "unitMamanBrigitte",
    group: "unit-play-trigger",
    label: "Maman Brigitte · discard two Programs to bottom-deck unequipped Unit",
    description:
      "P1 holds Maman Brigitte (blue, cost 5, power 3) plus two Programs and a non-Program card. Rival has one unequipped Unit and one equipped Unit. Visual fixture for the release card's filtered discard and target-selection flow.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailMamanBrigitteSpiritOfDeath,
            c.welcomeToNightCityRetailRebootOptics,
            c.welcomeToNightCityRetailCorporateSurveillance,
            c.welcomeToNightCityRetailKiroshiOptics,
          ],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 6,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
            {
              card: c.welcomeToNightCityRetailSwordwiseHuscle,
              spent: false,
              attachedGears: [c.welcomeToNightCityRetailKiroshiOptics],
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitMamanBrigitte"), autoGainGig: false },
      ),
  },
  {
    id: "unitPlacideVoodooSentinel",
    group: "unit-play-trigger",
    label: "Placide · PLAY discard program → bottom-deck rival unit",
    description:
      "P1 holds Placide - Voodoo Sentinel (blue, cost 8, power 10). P1 hand also has Corporate Surveillance (program). PLAY: may discard a program to bottom-deck a rival unit. Same ability also triggers on ATTACK. Tests the ifYouDo pattern on both timings.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailPlacideVoodooSentinel,
            c.welcomeToNightCityRetailCorporateSurveillance,
          ],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 9,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: true },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitPlacideVoodooSentinel"), autoGainGig: false },
      ),
  },
  {
    id: "unitAdamSmasherMetalOverMeat",
    group: "unit-play-trigger",
    label: "Adam Smasher · PLAY defeats all other units",
    description:
      "P1 holds Adam Smasher - Metal Over Meat (yellow, cost 9, power 15). Both fields have multiple units. PLAY trigger defeats ALL other units on both sides. Tests the board-wipe effect with excludeSelf.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailAdamSmasherMetalOverMeat],
          field: [
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 10,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: true },
            { card: c.welcomeToNightCityRetailJackieWellesRideOrDieChoom, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitAdamSmasherMetalOverMeat"), autoGainGig: false },
      ),
  },

  // ── Unit: Attack triggers (El Sombreron) ────────────────────────────────
  {
    id: "unitElSombreronLaVenganzaLenta",
    group: "unit-attack-trigger",
    label: "El Sombreron · ATTACK doubles power in a fight",
    description:
      "P1 has El Sombreron - La Venganza Lenta (red, cost 4, power 4). ATTACK trigger while fighting a rival unit: double this unit's power. Rival has Corpo Security (power 2, spent). Tests power multiplication during fight (power goes to 8).",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.welcomeToNightCityRetailElSombreronLaVenganzaLenta, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitElSombreronLaVenganzaLenta"), autoGainGig: false },
      ),
  },

  // ── Unit: Defeated trigger (Caliber) ────────────────────────────────────
  {
    id: "unitCaliberTotentanzSTopDog",
    group: "unit-defeated",
    label: "Caliber · DEFEATED → rival discards, bonus if cost matches gig",
    description:
      "P1 has Caliber - Totentanz's Top Dog (yellow, cost 5, power 6) on the field. P1 has a d6 gig at face value 5. DEFEATED trigger: rival discards 1. If the discarded card's cost matches a friendly gig value, rival discards 1 more.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [
            { card: c.welcomeToNightCityRetailCaliberTotentanzSTopDog, spent: false },
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 5 }],
        },
        {
          hand: [
            c.theHeistRetailStarterDeckMt0d12Flathead,
            c.welcomeToNightCityRetailCorpoSecurity,
            c.welcomeToNightCityRetailMoxInciters,
          ],
          field: [{ card: c.embracingPowerRetailStarterDeckMinotaur, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitCaliberTotentanzSTopDog"), autoGainGig: false },
      ),
  },

  // ── Unit: Gig value conditions (Meredith Stout, Kerry Eurodyne) ─────────
  {
    id: "unitMeredithStoutStoneColdCorpo",
    group: "unit-gig-condition",
    label: "Meredith Stout · rival decreases gig → recover card from trash",
    description:
      "P1 has Meredith Stout - Stone Cold Corpo (red, cost 4, power 3) on the field. P1 trash has a card. When a rival decreases the value of a friendly gig, may recover a card from trash. Tests the gigValueChanged event trigger with decrease direction.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.welcomeToNightCityRetailMeredithStoutStoneColdCorpo, spent: false }],
          trash: [c.welcomeToNightCityRetailKiroshiOptics, c.welcomeToNightCityRetailMoxInciters],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [
            { dieType: "d4", faceValue: 3 },
            { dieType: "d6", faceValue: 5 },
          ],
        },
        {
          hand: [c.welcomeToNightCityRetailAfterpartyAtLizzieS],
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.welcomeToNightCityRetailEvelynParkerBeautifulEnigma],
          eddies: 5,
          gigArea: [{ dieType: "d8", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitMeredithStoutStoneColdCorpo"), autoGainGig: false },
      );
      if (engine.getState().G.turnMetadata.activePlayerId === P1) {
        engine.completeTurn({ as: P1 });
        skipGainGig(engine);
      }
      return engine;
    },
  },
  {
    id: "unitKerryEurodyneTheLastRockerboy",
    group: "unit-gig-condition",
    label: "Kerry Eurodyne · spend to draw 2 if gig at max value",
    description:
      "P1 has Kerry Eurodyne - The Last Rockerboy (red, cost 4, power 3) on the field. P1 has a d4 gig at face value 4 (max). Spend Kerry: if you have a gig at max value, draw 2 cards. Tests activated ability with hasGigAtMaxValue condition.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [{ card: c.welcomeToNightCityRetailKerryEurodyneTheLastRockerboy, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [
            { dieType: "d4", faceValue: 4 },
            { dieType: "d6", faceValue: 2 },
          ],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d8", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitKerryEurodyneTheLastRockerboy"), autoGainGig: false },
      ),
  },

  // ── Unit: Rush / can attack on played turn (Riding Nomad) ───────────────
  {
    id: "unitRidingNomad",
    group: "unit-rush",
    label: "Riding Nomad · can attack spent units the turn it's played",
    description:
      "P1 holds Riding Nomad (green, cost 6, power 6). When played, it can attack spent rival units that same turn (overrides normal Lag). Rival has Corpo Security (spent). Tests the canAttackOnPlayedTurnAgainstUnits rule.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailRidingNomad],
          field: [],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 7,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitRidingNomad"), autoGainGig: false },
      ),
  },

  // ── Unit: Street-Cred-gated defeat (Royce, Don't Call Me Simon) ─────────
  {
    id: "unitRoyceDonTCallMeSimonHighCred",
    group: "unit-street-cred",
    label: "Royce DCMS · Street Cred > rival's (defeat ≤ 3 power)",
    description:
      "P1 holds Royce - Don't Call Me Simon (red, cost 5, power 4). P1 Street Cred = 10 (d10=10); P2 Street Cred = 1. PLAY lets P1 defeat a rival unit with power ≤ 3 (the higher-threshold branch). Rival field includes Corpo Security (power 2, eligible), a scenario-only Power-3 Mock Unit (eligible), and Armored Minotaur (power 9, not eligible).",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailRoyceDonTCallMeSimon],
          field: [],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 6,
          gigArea: [{ dieType: "d10", faceValue: 10 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: powerThreeMockUnit, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 1 }],
        },
        { seed: scenarioSeed("unitRoyceDonTCallMeSimonHighCred"), autoGainGig: false },
      ),
  },
  {
    id: "unitRoyceDonTCallMeSimonLowCred",
    group: "unit-street-cred",
    label: "Royce DCMS · Street Cred ≤ rival's (defeat ≤ 2 power only)",
    description:
      "P1 holds Royce - Don't Call Me Simon. P1 Street Cred = 2 (d4=2); P2 Street Cred = 6 (d6=6). PLAY falls back to the lower-threshold branch — only rival units with power ≤ 2 are eligible. Rival has Ruthless Lowlife (power 1, eligible) and Swordwise Huscle (power 5, not eligible).",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailRoyceDonTCallMeSimon],
          field: [],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 6,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 6 }],
        },
        { seed: scenarioSeed("unitRoyceDonTCallMeSimonLowCred"), autoGainGig: false },
      ),
  },

  // ── Unit: Gig-pair-scaled spend + rush (Sandayu Oda) ────────────────────
  {
    id: "unitSandayuOdaHanakoSGuardian",
    group: "unit-rush",
    label:
      "Sandayu Oda · spend per friendly value-pair + can attack rival units the turn it's played",
    description:
      "P1 holds Sandayu Oda - Hanako's Guardian (green, cost 7, power 8). P1 has d6/d8 at face 5 and d4/d10 at face 3 — two value-pairs. PLAY: spend a rival unit per friendly value-pair. Static: this unit can attack rival units on the played turn. Rival has Corpo Security and Armored Minotaur both ready as spend candidates.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailSandayuOdaHanakoSGuardian,
            c.welcomeToNightCityRetailPeaceOffering,
          ],
          field: [],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 8,
          gigArea: [
            { dieType: "d6", faceValue: 5 },
            { dieType: "d8", faceValue: 5 },
            { dieType: "d4", faceValue: 3 },
            { dieType: "d10", faceValue: 3 },
          ],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitSandayuOdaHanakoSGuardian"), autoGainGig: false },
      ),
  },

  // ── Program: Cost reducer + cross-power defeat (Carnage At The Colosseum)
  {
    id: "progCarnageAtTheColosseumCostReduction",
    group: "program-cost-modifier",
    label: "Carnage At The Colosseum · -1 €$ per friendly Gig at 8+ value",
    description:
      "P1 holds Carnage At The Colosseum (red, cost 6, Braindance/Extreme). P1 has two friendly Gigs at value 8+ (d10=10, d12=8) — cost reduces from 6 to 4 €$, floored at 1. P1 also has Armored Minotaur (power 9) on field. Rival has Ruthless Lowlife (power 1, eligible) and Swordwise Huscle (power 5, eligible) — both weaker than Minotaur. Tests perTargetCount cost modifier and powerLessThanAnyOf defeat targeting.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailCarnageAtTheColosseum],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: [
            { dieType: "d10", faceValue: 10 },
            { dieType: "d12", faceValue: 8 },
            { dieType: "d4", faceValue: 3, source: "rival" },
          ],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("progCarnageAtTheColosseumCostReduction"),
          autoGainGig: false,
          activePlayerId: P1,
        },
      ),
  },

  // ── Retail Unit: On Play triggers (Hanako Arasaka, Gilded Maton, Maman Brigitte, Placide, Adam Smasher) ──
  {
    id: "unitHanakoArasakaInAGildedCageRetail",
    group: "unit-play-trigger",
    label: "Hanako Arasaka (Retail) · PLAY reveals top 4, adds matching cost to hand",
    description:
      "P1 holds Hanako Arasaka - In A Gilded Cage (Retail) (yellow, cost 3, power 0). P1 has a gig d4 at face value 3. PLAY trigger: reveal top 4 cards of deck, add cards with cost equal to gig value (3) to hand, trash the rest.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailHanakoArasakaInAGildedCage],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          deck: [
            c.welcomeToNightCityRetailSwordwiseHuscle,
            c.welcomeToNightCityRetailCorpoSecurity,
            c.welcomeToNightCityRetailFloorIt,
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailSecondhandBombus,
          ],
          gigArea: [{ dieType: "d4", faceValue: 3 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("unitHanakoArasakaInAGildedCageRetail"),
          autoGainGig: false,
          preserveDeckOrder: true,
        },
      );
      return engine;
    },
  },
  {
    id: "unitGildedMatonRetail",
    group: "unit-play-trigger",
    label: "Gilded Maton (Retail) · defeat friendly Gear to defeat low-cost rival Unit",
    description:
      "P1 holds Gilded Maton (Retail) (yellow, cost 4, power 3). P1 has a friendly Gear attached to Swordwise Huscle, and rival has both low-cost and high-cost Units.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailGildedMaton],
          field: [
            {
              card: c.welcomeToNightCityRetailSwordwiseHuscle,
              spent: false,
              attachedGears: [c.welcomeToNightCityRetailKiroshiOptics],
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 5,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitGildedMatonRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitMamanBrigitteRetail",
    group: "unit-play-trigger",
    label: "Maman Brigitte (Retail) · discard two Programs to bottom-deck unequipped Unit",
    description:
      "P1 holds Maman Brigitte - Spirit Of Death (Retail) (blue, cost 5, power 3) plus two Programs and a non-Program card. Rival has one unequipped Unit and one equipped Unit.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailMamanBrigitteSpiritOfDeath,
            c.welcomeToNightCityRetailRebootOptics,
            c.welcomeToNightCityRetailCorporateSurveillance,
            c.welcomeToNightCityRetailKiroshiOptics,
          ],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 6,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
            {
              card: c.welcomeToNightCityRetailSwordwiseHuscle,
              spent: false,
              attachedGears: [c.welcomeToNightCityRetailKiroshiOptics],
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitMamanBrigitteRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitPlacideVoodooSentinelRetail",
    group: "unit-play-trigger",
    label: "Placide (Retail) · PLAY discard program → bottom-deck rival unit",
    description:
      "P1 holds Placide - Voodoo Sentinel (Retail) (blue, cost 8, power 10). P1 hand also has Corporate Surveillance (program). PLAY: may discard a program to bottom-deck a rival unit.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailPlacideVoodooSentinel,
            c.welcomeToNightCityRetailCorporateSurveillance,
          ],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 9,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: true },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitPlacideVoodooSentinelRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitAdamSmasherMetalOverMeatRetail",
    group: "unit-play-trigger",
    label: "Adam Smasher (Retail) · PLAY defeats all other units",
    description:
      "P1 holds Adam Smasher - Metal Over Meat (Retail) (yellow, cost 9, power 15). Both fields have multiple units. PLAY trigger defeats ALL other units on both sides.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailAdamSmasherMetalOverMeat],
          field: [
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 10,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: true },
            { card: c.welcomeToNightCityRetailJackieWellesRideOrDieChoom, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitAdamSmasherMetalOverMeatRetail"), autoGainGig: false },
      ),
  },

  // ── Retail Unit: Attack triggers (El Sombreron) ──────────────────────────
  {
    id: "unitElSombreronLaVenganzaLentaRetail",
    group: "unit-attack-trigger",
    label: "El Sombreron (Retail) · ATTACK doubles power in a fight",
    description:
      "P1 has El Sombreron - La Venganza Lenta (Retail) (red, cost 4, power 4). ATTACK trigger while fighting a rival unit: double this unit's power.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailHanakoArasakaInAGildedCage,
            c.welcomeToNightCityRetailAdamSmasherMetalOverMeat,
            c.welcomeToNightCityRetailRidingNomad,
            c.welcomeToNightCityRetailNadiaFightingThroughGrief,
          ],
          field: [
            c.welcomeToNightCityRetailSketchyRipper,
            { card: c.welcomeToNightCityRetailElSombreronLaVenganzaLenta, spent: false },
            c.welcomeToNightCityRetailScrewLovelornFool,
            c.theHeistRetailStarterDeckDexterDeshawnOneLastChance,
            c.welcomeToNightCityRetailCaliberTotentanzSTopDog,
            c.embracingPowerRetailStarterDeckGoroTakemuraLosingHisWay,
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          trash: [c.welcomeToNightCityRetail6thStreetRecruits],
          deck: [
            c.welcomeToNightCityRetailOverwatchPanamSGift,
            c.welcomeToNightCityRetailPanamPalmerNomadCavalry,
            c.welcomeToNightCityRetailSandevistan,
          ],
          eddies: 9,
          gigArea: [
            { dieType: "d4", faceValue: 4 },
            { dieType: "d12", faceValue: 12 },
          ],
        },
        {
          hand: [
            c.welcomeToNightCityRetailHanakoArasakaInAGildedCage,
            c.welcomeToNightCityRetailOffdutyMalfini,
          ],
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: true },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [
            { dieType: "d6", faceValue: 3 },
            { dieType: "d4", faceValue: 1 },
            { dieType: "d12", faceValue: 3 },
          ],
        },
        { seed: scenarioSeed("unitElSombreronLaVenganzaLentaRetail"), autoGainGig: false },
      ),
  },

  // ── Retail Unit: Defeated trigger (Caliber) ──────────────────────────────
  {
    id: "unitCaliberTotentanzSTopDogRetail",
    group: "unit-defeated",
    label: "Caliber (Retail) · DEFEATED → rival discards, bonus if cost matches gig",
    description:
      "P1 has Caliber - Totentanz's Top Dog (Retail) (yellow, cost 5, power 6) on the field. P1 has a d6 gig at face value 5. DEFEATED trigger: rival discards 1. If the discarded card's cost matches a friendly gig value, rival discards 1 more.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [
            { card: c.welcomeToNightCityRetailCaliberTotentanzSTopDog, spent: false },
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 5 }],
        },
        {
          hand: [
            c.theHeistRetailStarterDeckMt0d12Flathead,
            c.welcomeToNightCityRetailCorpoSecurity,
            c.welcomeToNightCityRetailMoxInciters,
          ],
          field: [{ card: c.embracingPowerRetailStarterDeckMinotaur, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitCaliberTotentanzSTopDogRetail"), autoGainGig: false },
      ),
  },

  // ── Retail Unit: Gig value conditions (Meredith Stout, Kerry Eurodyne) ──
  {
    id: "unitMeredithStoutStoneColdCorpoRetail",
    group: "unit-gig-condition",
    label: "Meredith Stout (Retail) · rival decreases gig → recover card from trash",
    description:
      "P1 has Meredith Stout - Stone Cold Corpo (Retail) (red, cost 4, power 3) on the field. P1 trash has a card. When a rival decreases the value of a friendly gig, may recover a card from trash.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.welcomeToNightCityRetailMeredithStoutStoneColdCorpo, spent: false }],
          trash: [c.welcomeToNightCityRetailKiroshiOptics, c.welcomeToNightCityRetailMoxInciters],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [
            { dieType: "d4", faceValue: 3 },
            { dieType: "d6", faceValue: 5 },
          ],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.welcomeToNightCityRetailEvelynParkerBeautifulEnigma],
          eddies: 5,
          gigArea: [{ dieType: "d8", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitMeredithStoutStoneColdCorpoRetail"), autoGainGig: false },
      );
      if (engine.getState().G.turnMetadata.activePlayerId === P1) {
        engine.completeTurn({ as: P1 });
        skipGainGig(engine);
      }
      return engine;
    },
  },
  {
    id: "unitKerryEurodyneTheLastRockerboyRetail",
    group: "unit-gig-condition",
    label: "Kerry Eurodyne (Retail) · spend to draw 2 if gig at max value",
    description:
      "P1 has Kerry Eurodyne - The Last Rockerboy (Retail) (red, cost 4, power 5) on the field. P1 has a d8 gig at face value 8. Spend Kerry: if you have a Gig with 8+ value, draw 2 cards.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [{ card: c.welcomeToNightCityRetailKerryEurodyneTheLastRockerboy, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [
            { dieType: "d8", faceValue: 8 },
            { dieType: "d6", faceValue: 2 },
          ],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d8", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitKerryEurodyneTheLastRockerboyRetail"), autoGainGig: false },
      ),
  },

  // ── Retail Unit: Rush / can attack on played turn (Riding Nomad, Modded Kusanagi) ──
  {
    id: "unitRidingNomadRetail",
    group: "unit-rush",
    label: "Riding Nomad (Retail) · can attack spent units the turn it's played",
    description:
      "P1 holds Riding Nomad (Retail) (green, cost 6, power 6). When played, it can attack spent rival units that same turn.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailRidingNomad],
          field: [],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 7,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitRidingNomadRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitModdedKusanagiRetail",
    group: "unit-rush",
    label: "Modded Kusanagi (Retail) · ADRENALINE, returns to hand at end of turn",
    description:
      "P1 holds Modded Kusanagi (Retail) (green, cost 6, power 6 Vehicle). ADRENALINE: can attack on the played turn. At end of its controller's turn, returns to hand.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailModdedKusanagi],
          field: [],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 7,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitModdedKusanagiRetail"), autoGainGig: false },
      ),
  },

  // ── Retail Unit: Street-Cred-gated defeat (Royce) ────────────────────────
  {
    id: "unitRoyceDonTCallMeSimonHighCredRetail",
    group: "unit-street-cred",
    label: "Royce DCMS (Retail) · Street Cred > rival's (defeat ≤ 3 power)",
    description:
      "P1 holds Royce - Don't Call Me Simon (Retail) (red, cost 5, power 4). P1 Street Cred = 10 (d10=10); P2 Street Cred = 1. PLAY lets P1 defeat a rival unit with power ≤ 3.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailRoyceDonTCallMeSimon],
          field: [],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 6,
          gigArea: [{ dieType: "d10", faceValue: 10 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: powerThreeMockUnit, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 1 }],
        },
        { seed: scenarioSeed("unitRoyceDonTCallMeSimonHighCredRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitRoyceDonTCallMeSimonLowCredRetail",
    group: "unit-street-cred",
    label: "Royce DCMS (Retail) · Street Cred ≤ rival's (defeat ≤ 2 power only)",
    description:
      "P1 holds Royce - Don't Call Me Simon (Retail). P1 Street Cred = 2 (d4=2); P2 Street Cred = 6 (d6=6). PLAY falls back to the lower-threshold branch.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailRoyceDonTCallMeSimon],
          field: [],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 6,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 6 }],
        },
        { seed: scenarioSeed("unitRoyceDonTCallMeSimonLowCredRetail"), autoGainGig: false },
      ),
  },

  // ── Retail Unit: Gig-pair-scaled spend + rush (Sandayu Oda) ──────────────
  {
    id: "unitSandayuOdaHanakoSGuardianRetail",
    group: "unit-rush",
    label:
      "Sandayu Oda (Retail) · spend per friendly value-pair + can attack rival units the turn it's played",
    description:
      "P1 holds Sandayu Oda - Hanako's Guardian (Retail) (green, cost 7, power 8). P1 has d6/d8 at face 5 and d4/d10 at face 3 — two value-pairs. PLAY: spend a rival unit per friendly value-pair.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailSandayuOdaHanakoSGuardian,
            c.welcomeToNightCityRetailPeaceOffering,
            c.welcomeToNightCityRetailRebootOptics,
            c.welcomeToNightCityRetailLizzyWizzyDelicateWeapon,
            c.welcomeToNightCityRetailModdedKusanagi,
            c.welcomeToNightCityRetailPlacideVoodooSentinel,
          ],
          field: [
            c.welcomeToNightCityRetailSketchyRipper,
            c.welcomeToNightCityRetailEvelynParkerSchemingSiren,
            c.welcomeToNightCityRetailDelamainCab,
          ],
          trash: [c.welcomeToNightCityRetailRebootOptics, c.welcomeToNightCityRetailPeaceOffering],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 8,
          gigArea: [
            { dieType: "d6", faceValue: 5 },
            { dieType: "d8", faceValue: 5 },
            { dieType: "d4", faceValue: 3 },
            { dieType: "d10", faceValue: 3 },
          ],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitSandayuOdaHanakoSGuardianRetail"), autoGainGig: false },
      ),
  },

  // ── Retail Unit: Gig steal + ready (Wraith Marauders) ────────────────────
  {
    id: "unitWraithMaraudersRetail",
    group: "unit-gig-stolen",
    label: "Wraith Marauders (Retail) · steal gig then ready matching-power unit",
    description:
      "P1 has Wraith Marauders (Retail) (green, cost 5, power 4) on the field with two friendly spent units (Swordwise Huscle power 3, Armored Minotaur power 9). When it attacks and steals a gig, may ready a friendly spent unit whose power equals the stolen gig's value.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            {
              card: c.welcomeToNightCityRetailWraithMarauders,
              spent: false,
              hasLag: false,
            },
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: true, hasLag: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: true, hasLag: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          // Stolen gig face 3 matches Swordwise Huscle's power so the ready
          // trigger has exactly one legal target (Minotaur's 9 must not match).
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitWraithMaraudersRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unit6thStreetRecruitsRetail",
    group: "unit-gig-stolen",
    label: "6th Street Recruits · d6 stolen Gig boost",
    description:
      "P1 has 6th Street Recruits and a direct attacker ready. Rival controls a d6 Gig so stealing it can trigger the up-to-6 friendly Gig increase.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            { card: c.welcomeToNightCityRetail6thStreetRecruits, spent: false },
            { card: c.welcomeToNightCityRetailTBugAmateurPhilosopher, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 5,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 4 }],
        },
        { seed: scenarioSeed("unit6thStreetRecruitsRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitAugmentedNegotiatorsRetail",
    group: "unit-blocker",
    label: "Augmented Negotiators · BLOCKER discard trigger",
    description:
      "P1 has Augmented Negotiators ready while rival has an attacker and cards in hand. This exposes the Blocker redirect plus rival discard trigger.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            { card: c.welcomeToNightCityRetailAugmentedNegotiators, spent: false },
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          hand: [c.welcomeToNightCityRetailMoxInciters, c.welcomeToNightCityRetailFloorIt],
          field: [{ card: c.embracingPowerRetailStarterDeckMinotaur, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitAugmentedNegotiatorsRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitJackedInVoodooBoyRetail",
    group: "unit-rush",
    label: "Jacked-In Voodoo Boy · requires Program played this turn",
    description:
      "P1 has Jacked-In Voodoo Boy ready with a Program in hand and another Program in trash. Use to validate the attack restriction and played-program workflow.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailRebootOptics],
          field: [
            {
              card: c.welcomeToNightCityRetailJackedInVoodooBoy,
              spent: false,
              hasLag: false,
            },
          ],
          trash: [c.welcomeToNightCityRetailCorporateSurveillance],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 5,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitJackedInVoodooBoyRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitLaLloronaGhostOfThePastRetail",
    group: "unit-blocker",
    label: "La Llorona · BLOCKER Gig increase",
    description:
      "P1 has La Llorona ready with a friendly Gig to increase after she uses Blocker against a rival attack.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            { card: c.welcomeToNightCityRetailLaLloronaGhostOfThePast, spent: false },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 2 }],
        },
        {
          field: [{ card: c.embracingPowerRetailStarterDeckMinotaur, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d8", faceValue: 4 }],
        },
        { seed: scenarioSeed("unitLaLloronaGhostOfThePastRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitLizzyWizzyDelicateWeaponRetail",
    group: "unit-play-trigger",
    label: "Lizzy Wizzy · free low-cost Program from hand or trash",
    description:
      "P1 holds Lizzy Wizzy with low-cost Programs in hand and trash, plus a rival target, to validate her PLAY Program selection and Blocker keyword.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailLizzyWizzyDelicateWeapon,
            c.welcomeToNightCityRetailOverTheEdge,
          ],
          trash: [c.welcomeToNightCityRetailRebootOptics],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 6,
          gigArea: fullGigArea({ d20: 7 }),
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitLizzyWizzyDelicateWeaponRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitRogueReadyEddiesAfterSteal",
    group: "unit-gig-condition",
    label: "Rogue Amendiares · ready Eddies after steal",
    description:
      "P1 has Rogue and a ready attacker, three spent Eddie cards, and a rival Gig below the attacker's power. Steal the Gig to ready two cards and change the counter from 0/3 to 2/3.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          field: [
            { card: c.welcomeToNightCityRetailRogueAmendiaresQueenOfTheAfterlife, hasLag: false },
            { card: c.welcomeToNightCityRetailFieldOperator, hasLag: false },
          ],
          hand: [
            c.welcomeToNightCityRetailOffdutyMalfini,
            c.welcomeToNightCityRetailCorpoSecurity,
            c.welcomeToNightCityRetailMoxInciters,
          ],
          legendArea: [],
          eddies: 0,
        },
        { gigArea: [{ dieType: "d4", faceValue: 1 }], legendArea: [] },
        { seed: scenarioSeed("unitRogueReadyEddiesAfterSteal"), autoGainGig: false },
      );
      const eddieIds = engine.getCardsInZone("hand", P1).map((card) => card.instanceId);
      for (const cardId of eddieIds) {
        const moved = engine.executeMove(
          "manualMoveCard",
          { args: { cardId, toZone: "eddieArea" } },
          P1,
        );
        const spent = engine.executeMove("manualExertCard", { args: { cardId } }, P1);
        if (!moved.success || !spent.success) {
          throw new Error("Rogue ready-Eddies fixture must start with three spent Eddie cards.");
        }
      }
      return engine;
    },
  },
  {
    id: "unitMistyOlszewskiMenderOfBrokenSpiritsRetail",
    group: "unit-gig-condition",
    label: "Misty Olszewski · end-turn card-type reveal",
    description:
      "P1 has Misty on field with ordered Unit, Gear, and Program deck cards plus spent eddies to ready when the chosen type matches.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          deck: [
            c.welcomeToNightCityRetailMantisBlades,
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailFloorIt,
          ],
          field: [
            {
              card: c.welcomeToNightCityRetailMistyOlszewskiMenderOfBrokenSpirits,
              spent: false,
              hasLag: false,
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("unitMistyOlszewskiMenderOfBrokenSpiritsRetail"),
          autoGainGig: false,
          preserveDeckOrder: true,
        },
      ),
  },
  {
    id: "unitNadiaFightingThroughGriefRetail",
    group: "unit-gig-condition",
    label: "Nadia · rival controls more Gigs",
    description:
      "P1 just played Nadia while rival controls more Gigs. The board exposes her conditional ability to attack the rival Gig area on the played turn.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            {
              card: c.welcomeToNightCityRetailNadiaFightingThroughGrief,
              spent: false,
              hasLag: true,
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [
            { dieType: "d6", faceValue: 3 },
            { dieType: "d8", faceValue: 5 },
          ],
        },
        { seed: scenarioSeed("unitNadiaFightingThroughGriefRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitOffdutyMalfiniRetail",
    group: "unit-play-trigger",
    label: "Offduty Malfini · PLAY spends both Units",
    description:
      "P1 holds Offduty Malfini and rival has ready Units. PLAY should spend Malfini and one chosen rival Unit.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailOffdutyMalfini],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 5,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitOffdutyMalfiniRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitSaulBrightStormriderRetail",
    group: "unit-attack-trigger",
    label: "Saul Bright · attack power aura and end-turn ready",
    description:
      "P1 has Saul with other friendly Units, including spent Units, so QA can validate both the attack aura and ready-up-to-3 end-turn board.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            { card: c.welcomeToNightCityRetailSaulBrightStormrider, spent: false },
            // Three spent Units so the "ready up to 3" cap is the binding limit.
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: true },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: true },
            { card: c.welcomeToNightCityRetailTBugAmateurPhilosopher, spent: true },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 8,
          gigArea: [{ dieType: "d10", faceValue: 7 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitSaulBrightStormriderRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitScrewLovelornFoolRetail",
    group: "unit-defeated",
    label: "Screw · Lovelorn Fool · defeated Unit recovery",
    description:
      "P1 has Screw on field and another Unit in trash. If Screw is defeated, the recovery choice has a valid Unit target.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            {
              card: c.welcomeToNightCityRetailScrewLovelornFool,
              spent: false,
              hasLag: false,
            },
          ],
          trash: [c.welcomeToNightCityRetailMoxInciters, c.welcomeToNightCityRetailRebootOptics],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 5,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.embracingPowerRetailStarterDeckMinotaur, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitScrewLovelornFoolRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitSketchyRipperRetail",
    group: "unit-attack-trigger",
    label: "Sketchy Ripper · top-3 Gear search",
    description:
      "P1 has Sketchy Ripper ready with an ordered top deck containing Gear among non-Gear cards, exposing the attack-trigger search choice.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          deck: [
            c.welcomeToNightCityRetailMantisBlades,
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailFloorIt,
          ],
          field: [
            {
              card: c.welcomeToNightCityRetailSketchyRipper,
              spent: false,
              hasLag: false,
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("unitSketchyRipperRetail"),
          autoGainGig: false,
          preserveDeckOrder: true,
        },
      ),
  },
  {
    id: "unitYorinobuArasakaSteelDragonRetail",
    group: "unit-play-trigger",
    label: "Yorinobu Arasaka · free low-cost Unit and Arasaka defeat draw",
    description:
      "P1 holds Yorinobu with low-cost Units in hand and trash plus an Arasaka Unit on board for the first-defeated draw trigger.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailYorinobuArasakaSteelDragon,
            c.welcomeToNightCityRetailCorpoSecurity,
          ],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          trash: [c.welcomeToNightCityRetailMoxInciters],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 8,
          gigArea: [{ dieType: "d10", faceValue: 7 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitYorinobuArasakaSteelDragonRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitFieldOperatorRetail",
    group: "unit-play-trigger",
    label: "Field Operator · even Street Cred draw",
    description:
      "P1 holds Field Operator with even Street Cred. PLAY should satisfy the even-Street-Cred condition and draw 1.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailFieldOperator],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: [
            { dieType: "d4", faceValue: 2 },
            { dieType: "d6", faceValue: 4 },
          ],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitFieldOperatorRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitMoxIncitersRetail",
    group: "unit-play-trigger",
    label: "Mox Inciters · must-attack target plus BLOCKER",
    description:
      "P1 holds Mox Inciters while rival has multiple ready Units. PLAY can mark a rival Unit that must attack next turn and the card also exposes BLOCKER.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [{ card: c.welcomeToNightCityRetailSecondhandBombus, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitMoxIncitersRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitPsychoSquadRetail",
    group: "unit-vanilla",
    label: "Psycho Squad · 6-power vanilla NCPD",
    description:
      "P1 has Psycho Squad ready and lag-free on field. This validates the no-ability NCPD body in a simple attack board.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            {
              card: c.welcomeToNightCityRetailPsychoSquad,
              spent: false,
              hasLag: false,
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitPsychoSquadRetail"), autoGainGig: false },
      ),
  },
  {
    id: "unitViktorVektorYouMightFeelALittlePinchRetail",
    group: "unit-play-trigger",
    label: "Viktor Vektor · trash Cyberware equip",
    description:
      "P1 holds Viktor with low-cost Cyberware in trash and another friendly Unit on field, exposing the PLAY attach target restrictions.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailViktorVektorYouMightFeelALittlePinch],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          trash: [
            c.welcomeToNightCityRetailKiroshiOptics,
            c.welcomeToNightCityRetailOverwatchPanamSGift,
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("unitViktorVektorYouMightFeelALittlePinchRetail"),
          autoGainGig: false,
        },
      ),
  },

  // ── Unit: Gig prevention (Alt Cunningham — Mother of Daemons) ────────────
  {
    id: "unitAltCunninghamMotherOfDaemons",
    group: "unit-gig-prevention",
    label: "Alt Cunningham — Mother of Daemons · spend trigger draw + Gig theft prevention",
    description:
      "P1 has Alt Cunningham equipped on field. Rival can attack with Delamain Cab (steals Gigs). Tests the spend trigger (draw when equipped ally spent) and the Gig theft prevention reaction.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailCorpoSecurity],
          trash: [c.welcomeToNightCityRetailCorporateSurveillance],
          field: [
            {
              card: c.welcomeToNightCityRetailAltCunninghamMotherOfDaemons,
              spent: false,
              attachedGears: [c.welcomeToNightCityRetailKiroshiOptics],
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 8,
          gigArea: [
            { dieType: "d4", faceValue: 2 },
            { dieType: "d6", faceValue: 5 },
          ],
        },
        {
          hand: [c.welcomeToNightCityRetailBonnieAndClyde],
          trash: [c.welcomeToNightCityRetailCorporateSurveillance],
          field: [{ card: c.welcomeToNightCityRetailDelamainCab, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("unitAltCunninghamMotherOfDaemons"), autoGainGig: false },
      ),
  },

  // ── Unit: Fight trigger (Maelstrom Zealots) ──────────────────────────────
  {
    id: "unitMaelstromZealots",
    group: "unit-fight-trigger",
    label: "Maelstrom Zealots · loses fight but defeats the opposing Unit",
    description:
      "P1 has Maelstrom Zealots (power 0) on field. Rival attacks with Corpo Security (power 2) — Maelstrom loses the fight but its trigger defeats the attacker. Tests fight participant trigger and power-0 Gig steal prevention.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            { card: c.welcomeToNightCityRetailMaelstromZealots, spent: false, hasLag: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false, hasLag: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d8", faceValue: 7 }],
        },
        { seed: scenarioSeed("unitMaelstromZealots"), autoGainGig: false },
      ),
  },

  // ── Combined QA: all 4 new cards on one board ────────────────────────────
  {
    id: "cyberpunkAllFourCards",
    group: "unit-play-trigger",
    label: "All 4 New Cards · Trust No One, Judy, Alt Cunningham, Maelstrom Zealots",
    description:
      "P1 (active) has all four new cards present: Trust No One in hand (playable BRAINDANCE to trigger Judy), Judy Álvarez face-up in legend area, Alt Cunningham (equipped) and Maelstrom Zealots on field. Trash has CorporateSurveillance (BRAINDANCE) for Judy's spend-to-recover. P2 has Delamain Cab and Corpo Security as attackers to test Alt's gig prevention and Maelstrom's fight-loser-defeats-opponent.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailTrustNoOne],
          field: [
            {
              card: c.welcomeToNightCityRetailAltCunninghamMotherOfDaemons,
              spent: false,
              attachedGears: [c.welcomeToNightCityRetailKiroshiOptics],
            },
            { card: c.welcomeToNightCityRetailMaelstromZealots, spent: false },
          ],
          legendArea: [
            { card: c.welcomeToNightCityRetailJudyAlvarezBraindanceMaestro, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          trash: [c.welcomeToNightCityRetailCorporateSurveillance],
          eddies: 10,
          gigArea: [{ dieType: "d8", faceValue: 5 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailDelamainCab, spent: false },
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: true },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("cyberpunkAllFourCards"), autoGainGig: false },
      ),
  },

  // ── Aug 2026 release: all 8 new cards (visual QA) ────────────────────────
  {
    id: "retailReleaseAug2026AllCards",
    group: "unit-play-trigger",
    label: "Aug 2026 release · all 8 new cards (visual)",
    description:
      "Single board with every new retail card rendered: Johnny (face-up legend), Jackie Mama's Favorite as GO SOLO on field, Judy / MaxTac / Pacifica / Valentino on field, The Relic equipped on Judy, Pyramid Song in hand. Even Street Cred (6) and a ready rival Blocker make labels inspectable. Open with ?ai=off.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailPyramidSong],
          field: [
            {
              card: c.welcomeToNightCityRetailJackieWellesMamaSFavorite,
              spent: false,
              hasLag: false,
              faceDown: false,
            },
            {
              card: c.welcomeToNightCityRetailJudyAlvarezNothingToDoubt,
              spent: false,
              hasLag: false,
              attachedGears: [c.welcomeToNightCityRetailTheRelicExperimentalBiochip],
            },
            {
              card: c.welcomeToNightCityRetailMaxtacSuppressionTeam,
              spent: false,
              hasLag: false,
            },
            {
              card: c.welcomeToNightCityRetailPacificaNetrunner,
              spent: false,
              hasLag: false,
            },
            {
              card: c.welcomeToNightCityRetailValentinoGuerrera,
              spent: false,
              hasLag: false,
            },
          ],
          legendArea: [
            {
              card: c.welcomeToNightCityRetailJohnnySilverhandRockingRenegade,
              faceDown: false,
              spent: false,
            },
            {
              card: c.welcomeToNightCityRetailJudyAlvarezBraindanceMaestro,
              faceDown: false,
              spent: false,
            },
          ],
          deck: [
            c.welcomeToNightCityRetailCorpoSecurity,
            c.welcomeToNightCityRetailFieldOperator,
            c.welcomeToNightCityRetailMoxInciters,
          ],
          trash: [c.welcomeToNightCityRetailSwordwiseHuscle],
          eddies: 12,
          gigArea: [
            { dieType: "d6", faceValue: 2 },
            { dieType: "d8", faceValue: 4 },
          ],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false, hasLag: false },
            { card: c.welcomeToNightCityRetailDelamainCab, spent: true, hasLag: false },
            { card: c.welcomeToNightCityRetailFieldOperator, spent: false, hasLag: true },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          hand: [c.welcomeToNightCityRetailRidingNomad],
          eddies: 6,
          gigArea: [
            { dieType: "d4", faceValue: 1 },
            { dieType: "d10", faceValue: 3 },
          ],
        },
        {
          seed: scenarioSeed("retailReleaseAug2026AllCards"),
          autoGainGig: false,
        },
      ),
  },
  {
    id: "retailReleaseAug2026PlayBench",
    group: "unit-play-trigger",
    label: "Aug 2026 release · ability play bench",
    description:
      "Interactive board for the 8 new cards: Pyramid Song + Pacifica + Relic in hand (eddies for plays); Johnny face-up to activate onto a Rocker; Jackie face-up for GO SOLO; Judy ready to spend-scry; MaxTac + Valentino ready; rival has a power-0 unit, a Blocker, and a unit in hand for MaxTac's play lock. Friendly d4 is min Gig for Pyramid Song's both-modes path. Open with ?ai=off.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailPyramidSong,
            c.welcomeToNightCityRetailPacificaNetrunner,
            c.welcomeToNightCityRetailTheRelicExperimentalBiochip,
          ],
          field: [
            {
              card: c.welcomeToNightCityRetailKerryEurodyneTheLastRockerboy,
              spent: false,
              hasLag: true,
            },
            {
              card: c.welcomeToNightCityRetailJudyAlvarezNothingToDoubt,
              spent: false,
              hasLag: false,
            },
            {
              card: c.welcomeToNightCityRetailMaxtacSuppressionTeam,
              spent: false,
              hasLag: false,
            },
            {
              card: c.welcomeToNightCityRetailValentinoGuerrera,
              spent: false,
              hasLag: false,
            },
          ],
          legendArea: [
            {
              card: c.welcomeToNightCityRetailJohnnySilverhandRockingRenegade,
              faceDown: false,
              spent: false,
            },
            {
              card: c.welcomeToNightCityRetailJackieWellesMamaSFavorite,
              faceDown: false,
              spent: false,
            },
          ],
          deck: [
            c.welcomeToNightCityRetailFieldOperator,
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailCorpoSecurity,
            c.welcomeToNightCityRetailSwordwiseHuscle,
          ],
          trash: [
            c.welcomeToNightCityRetailSwordwiseHuscle,
            c.welcomeToNightCityRetailEmergencyAtlus,
          ],
          eddies: 14,
          gigArea: [
            // even Street Cred (1+3+4+8=16) for Pacifica; min d4 for Pyramid Song dual mode
            { dieType: "d4", faceValue: 1 },
            { dieType: "d6", faceValue: 3 },
            { dieType: "d8", faceValue: 4 },
            { dieType: "d10", faceValue: 8 },
          ],
        },
        {
          hand: [c.welcomeToNightCityRetailRidingNomad, c.welcomeToNightCityRetailFieldOperator],
          field: [
            // power-0 target for Pyramid Song bottom-deck line
            {
              card: c.welcomeToNightCityRetailMaelstromZealots,
              spent: true,
              hasLag: false,
            },
            // ready Blocker for Valentino rule-text context
            {
              card: c.welcomeToNightCityRetailCorpoSecurity,
              spent: false,
              hasLag: false,
            },
            // high-power unit for Pyramid Song -5 line
            {
              card: c.welcomeToNightCityRetailDelamainCab,
              spent: true,
              hasLag: false,
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [
            { dieType: "d6", faceValue: 3 },
            { dieType: "d12", faceValue: 5 },
          ],
        },
        {
          seed: scenarioSeed("retailReleaseAug2026PlayBench"),
          autoGainGig: false,
          preserveDeckOrder: true,
        },
      ),
  },
  {
    id: "retailScrapedReleaseAug2026Qa",
    group: "unit-play-trigger",
    label: "Aug 2026 scraped release · six-card QA board",
    description:
      "Human QA fixture for the newly scraped release. Animals Wrecker, Rockn' Rockerboy, and V — Roamer of the Badlands are ready; Les Élémens, Unlikely Bond, and Wild in the Streets are playable. Try Unlikely Bond to choose a ready friendly Unit, then a spent rival Unit. The companion V steal fixture begins after the defender passes the reaction window.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailLesElemens,
            c.welcomeToNightCityRetailUnlikelyBond,
            c.welcomeToNightCityRetailWildInTheStreets,
          ],
          deck: 20,
          field: [
            { card: c.welcomeToNightCityRetailAnimalsWrecker, spent: false, hasLag: false },
            { card: c.welcomeToNightCityRetailRocknRockerboy, spent: false, hasLag: false },
            {
              card: c.welcomeToNightCityRetailVRoamerOfTheBadlands,
              spent: false,
              hasLag: false,
            },
          ],
          eddies: 14,
          gigArea: [
            { dieType: "d8", faceValue: 8 },
            { dieType: "d10", faceValue: 8 },
          ],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true, hasLag: false },
            { card: c.welcomeToNightCityRetailFieldOperator, spent: true, hasLag: false },
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: true, hasLag: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d8", faceValue: 2 }],
        },
        {
          seed: scenarioSeed("retailScrapedReleaseAug2026Qa"),
          autoGainGig: false,
        },
      ),
  },
  {
    id: "retailScrapedReleaseAug2026VStealQa",
    group: "unit-play-trigger",
    label: "Aug 2026 scraped release · V Gig-steal QA",
    description:
      "Human QA continuation for V — Roamer of the Badlands. The direct attack has connected and the defender has passed reactions. Choose the rival d8 Gig, then use V's prompted control to increase that stolen Gig by up to 5.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          field: [
            {
              card: c.welcomeToNightCityRetailVRoamerOfTheBadlands,
              spent: false,
              hasLag: false,
            },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 9,
          gigArea: [{ dieType: "d10", faceValue: 8 }],
        },
        {
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d8", faceValue: 2 }],
        },
        {
          seed: scenarioSeed("retailScrapedReleaseAug2026VStealQa"),
          autoGainGig: false,
        },
      );
      engine.attackRival(c.welcomeToNightCityRetailVRoamerOfTheBadlands, { as: P1 });
      engine.resolveAttack({ as: P1 });
      engine.resolveAttack({ as: P2, pass: true });
      return engine;
    },
  },
];
