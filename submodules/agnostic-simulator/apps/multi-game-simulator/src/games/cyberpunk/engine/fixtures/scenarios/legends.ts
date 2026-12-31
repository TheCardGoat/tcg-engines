import type { Scenario } from "./types";
import {
  c,
  cardScenario,
  CyberpunkTestEngine,
  P1,
  P2,
  scenarioSeed,
  setPlayerDeckToDefinitions,
  skipGainGig,
} from "./shared";

export const legendScenarios: Scenario[] = [
  cardScenario({
    id: "legendHanakoSwapGigs",
    group: "legend-qa",
    label: "Hanako Arasaka · swap Gigs",
    description:
      "Spend Hanako to swap your 2 for the rival 5. This creates a pair for the draw at the start of your next turn.",
    player: {
      legendArea: [
        { card: c.welcomeToNightCityRetailHanakoArasakaDaughterOfTheEmperor, faceDown: false },
      ],
      gigArea: [
        { dieType: "d6", faceValue: 2 },
        { dieType: "d8", faceValue: 5 },
      ],
    },
    rival: { gigArea: [{ dieType: "d10", faceValue: 5 }] },
  }),
  {
    id: "legendLucynaKushinada",
    group: "legend-passive",
    label: "Lucyna Kushinada · promo legend",
    description:
      "P1 has Lucyna Kushinada in the legend area. Tests that the promo legend hydrates and renders as a zero-power no-ability card.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          legendArea: [
            { card: c.promoLucynaKushinada, faceDown: true },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
            { card: c.welcomeToNightCityRetailVStreetkid, faceDown: false },
          ],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendLucynaKushinada"), autoGainGig: false },
      ),
  },
  {
    id: "legendRebeccaHavingAMomentPrm01",
    group: "legend-passive",
    label: "Rebecca · Having a Moment (PRM01) · base Legend call",
    description:
      "P1 has Rebecca - Having a Moment face-down in the Legend area. Tests normal Legend call behavior for the no-text promo.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          legendArea: [
            { card: c.prm01RebeccaHavingAMoment, faceDown: true },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 2,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendRebeccaHavingAMomentPrm01"), autoGainGig: false },
      ),
  },

  cardScenario({
    id: "legendDavidBuiltDifferentPrm01",
    group: "legend-passive",
    label: "David Martinez · Built Different (PRM01)",
    description: "Call David for one Eddie. Rebecca stays face-down.",
    player: {
      legendArea: [
        { card: c.prm01DavidMartinezBuiltDifferent, faceDown: true },
        { card: c.prm01RebeccaHavingAMoment, faceDown: true },
      ],
      eddies: 1,
      gigArea: [{ dieType: "d4", faceValue: 2 }],
    },
  }),
  ...([1, 2] as const).map((count) =>
    cardScenario({
      id: count === 1 ? "legendLucynaFreshBeginningsOneMin" : "legendLucynaFreshBeginningsTwoMin",
      group: "legend-call-trigger",
      label: `Lucyna Kushinada · Fresh Beginnings (PRM01) · ${count === 1 ? "one min Gig" : "two min Gigs"}`,
      description:
        count === 1
          ? "Call Lucyna with one min Gig to draw one card."
          : "Call Lucyna with two min Gigs to draw two cards instead of one.",
      player: {
        legendArea: [{ card: c.prm01LucynaKushinadaFreshBeginnings, faceDown: true }],
        eddies: 1,
        deck: [
          c.welcomeToNightCityRetailMoxInciters,
          c.welcomeToNightCityRetailFloorIt,
          c.welcomeToNightCityRetailCorpoSecurity,
        ],
        gigArea: [
          { dieType: "d4", faceValue: 1 },
          { dieType: "d6", faceValue: count === 1 ? 2 : 1 },
        ],
      },
    }),
  ),

  // ── Legend: GO SOLO (V - Corporate Exile) ────────────────────────────────
  {
    id: "legendVCorporateExile",
    group: "legend-go-solo",
    label: "V · Corporate Exile · revealed, can Go Solo",
    description:
      "P1 has V - Corporate Exile (blue, cost 5, power 8, GO SOLO) revealed face-up in legend area with 6 eddies. Tests the Go Solo action to play V as a ready unit with 8 power that can attack this turn.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
            {
              card: c.embracingPowerRetailStarterDeckYorinobuArasakaEmbracingDestruction,
              faceDown: false,
            },
            { card: c.embracingPowerRetailStarterDeckGoroTakemuraHandsUnclean, faceDown: false },
          ],
          eddies: 6,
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
        { seed: scenarioSeed("legendVCorporateExile"), autoGainGig: false },
      ),
  },

  // ── Legend: equipped power projection (V - Streetkid) ───────────────
  {
    id: "legendVStreetkidEquippedPower",
    group: "legend-go-solo",
    label: "V · Streetkid · Dying Night power",
    description:
      "Visual regression fixture: V - Streetkid has printed power 6 and Dying Night - V's Pistol equipped for +2, so the power badge must show 8 and list one +2 Gear contribution.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            {
              card: c.welcomeToNightCityRetailVStreetkid,
              spent: false,
              faceDown: false,
              hasLag: false,
              attachedGears: [c.welcomeToNightCityRetailDyingNightVSPistol],
            },
          ],
          legendArea: [{ card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false }],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendVStreetkidEquippedPower"), autoGainGig: false },
      ),
  },

  // ── Legend: GO SOLO + BLOCKER (Goro Takemura - Hands Unclean) ───────────
  {
    id: "legendGoroTakemuraHandsUnclean",
    group: "legend-go-solo",
    label: "Goro Takemura · Hands Unclean · GO SOLO + BLOCKER",
    description:
      "P1 has Goro Takemura (green, cost 5, power 7, GO SOLO + BLOCKER) revealed. With 6 eddies, can Go Solo as a 7-power unit with BLOCKER. Rival is attacking — tests both Go Solo and subsequent BLOCKER capability.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.embracingPowerRetailStarterDeckGoroTakemuraHandsUnclean, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
            {
              card: c.embracingPowerRetailStarterDeckYorinobuArasakaEmbracingDestruction,
              faceDown: false,
            },
          ],
          eddies: 6,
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
        { seed: scenarioSeed("legendGoroTakemuraHandsUnclean"), autoGainGig: false },
      ),
  },

  // ── Legend: GO SOLO + DEFEATED trigger (V - Streetkid) ──────────────────
  {
    id: "legendVStreetkid",
    group: "legend-defeated",
    label: "V · Streetkid · CALL and GO SOLO",
    description:
      "P1 can Call V to trash three cards and recover a Braindance Program, then use V’s Sell Tag and four Eddies for GO SOLO.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.welcomeToNightCityRetailVStreetkid, faceDown: true },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          trash: [
            c.welcomeToNightCityRetailAfterpartyAtLizzieS,
            c.welcomeToNightCityRetailCorporateSurveillance,
          ],
          eddies: 5,
          deck: 8,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendVStreetkid"), autoGainGig: false },
      ),
  },

  // ── Legend: GO SOLO + gear-scaling power (Royce - Psycho on the Edge) ───
  {
    id: "legendRoycePsychoOnTheEdge",
    group: "legend-go-solo",
    label: "Royce · Psycho on the Edge · gear-scaled power",
    description:
      "P1 has Royce (red, cost 6, power 6, GO SOLO) revealed. Royce has +2 power per equipped gear. Tests static power boost during friendly turn. With 8 eddies, can Go Solo as a unit.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            {
              card: c.welcomeToNightCityRetailRoycePsychoOnTheEdge,
              faceDown: false,
              attachedGears: [
                c.welcomeToNightCityRetailMantisBlades,
                c.welcomeToNightCityRetailKiroshiOptics,
              ],
            },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 8,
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
        { seed: scenarioSeed("legendRoycePsychoOnTheEdge"), autoGainGig: false },
      ),
  },

  {
    id: "legendCallEquippedSelfPay",
    group: "legend-go-solo",
    label: "Royce · Call while equipped · self-payment",
    description:
      "P1 has a ready, face-down Royce with two equipped Gear and no Eddie tokens. Calling Royce spends that same Legend, flips it face-up without changing zones, and keeps both Gear attached and visible.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          legendArea: [
            {
              card: c.welcomeToNightCityRetailRoycePsychoOnTheEdge,
              faceDown: true,
              spent: false,
              attachedGears: [
                c.welcomeToNightCityRetailMantisBlades,
                c.welcomeToNightCityRetailKiroshiOptics,
              ],
            },
          ],
          eddies: 0,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 2,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendCallEquippedSelfPay"), autoGainGig: false },
      ),
  },

  // ── Legend: GO SOLO + gig steal removal (Alt Cunningham) ─────────────────
  {
    id: "legendAltCunninghamSoulkillerArchitect",
    group: "legend-go-solo",
    label: "Alt Cunningham · gig steal → remove + replay program",
    description:
      "P1 has Alt Cunningham (blue, cost 6, power 4, GO SOLO) on the field. Trash has Corporate Surveillance. When Alt steals a Gig, she may be removed from game to replay that program from trash for free against the rival Corpo Security.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [
            {
              card: c.welcomeToNightCityRetailAltCunninghamSoulkillerArchitect,
              spent: false,
              faceDown: false,
              attachedGears: [],
            },
          ],
          legendArea: [
            { card: c.welcomeToNightCityRetailAltCunninghamSoulkillerArchitect, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          trash: [c.welcomeToNightCityRetailCorporateSurveillance],
          eddies: 8,
          gigArea: [
            { dieType: "d4", faceValue: 2 },
            { dieType: "d8", faceValue: 4 },
          ],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 2 }],
        },
        { seed: scenarioSeed("legendAltCunninghamSoulkillerArchitect"), autoGainGig: false },
      ),
  },

  // ── Legend: Passive +1 power to Arasaka attackers (Saburo Arasaka) ──────
  {
    id: "legendSaburoArasakaStubbornPatriach",
    group: "legend-passive",
    label: "Saburo Arasaka · Arasaka units gain +1 power attacking",
    description:
      "P1 has Saburo Arasaka (green) revealed. P1 field has Armored Minotaur (Arasaka, base power 9) and Ruthless Lowlife. Tests passive +1 power while an Arasaka unit attacks.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
          ],
          legendArea: [
            {
              card: c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch,
              faceDown: false,
            },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: true },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendSaburoArasakaStubbornPatriach"), autoGainGig: false },
      ),
  },

  // ── Legend: Attack trigger draw + conditional discard (Yorinobu Arasaka) ─
  {
    id: "legendYorinobuArasakaEmbracingDestruction",
    group: "legend-attack-trigger",
    label: "Yorinobu · first Arasaka attack draws, then conditional discard",
    description:
      "P1 has Yorinobu (red) revealed. P1 has Armored Minotaur (Arasaka) ready. Street Cred is 4 (below 20). First Arasaka attack each turn draws 1 card, then discards 1 if Street Cred < 20.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters, c.welcomeToNightCityRetailFloorIt],
          field: [
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
          ],
          legendArea: [
            {
              card: c.embracingPowerRetailStarterDeckYorinobuArasakaEmbracingDestruction,
              faceDown: false,
            },
            {
              card: c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch,
              faceDown: false,
            },
          ],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 4 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendYorinobuArasakaEmbracingDestruction"), autoGainGig: false },
      ),
  },

  // ── Legend: Blue card played → gig increase (Jackie Welles) ─────────────
  {
    id: "legendJackieWellesPourOneOutForMe",
    group: "legend-attack-trigger",
    label: "Jackie Welles · blue card triggers gig increase",
    description:
      "P1 has Jackie Welles (blue) revealed. P1 holds Dying Night - V's Pistol (blue gear) and has a gig at face value 2 (d4 max=4). First blue unit or gear played each turn: may increase a friendly gig by 2. If it hits max value, draw a card.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailFloorIt, c.welcomeToNightCityRetailDyingNightVSPistol],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendJackieWellesPourOneOutForMe"), autoGainGig: false },
      ),
  },

  // ── Legend: FLIP search deck for gear (Viktor Vektor) ────────────────────
  {
    id: "legendViktorVektorSitDownAndRelax",
    group: "legend-call-trigger",
    label: "Viktor Vektor · FLIP searches deck for low-cost gear",
    description:
      "P1 can call Viktor Vektor (yellow). On FLIP (call), searches top 5 cards for up to 2 gear with cost ≤ 2. The top deck contains Kiroshi Optics and Mantis Blades as valid low-cost Gear hits. P1 can then play the retail Viktor unit to choose Mandibular Upgrade from trash and attach it to another friendly Unit.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailViktorVektorYouMightFeelALittlePinch,
          ],
          field: [
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: false },
          ],
          trash: [c.welcomeToNightCityRetailMandibularUpgrade],
          deck: [
            c.welcomeToNightCityRetailKiroshiOptics,
            c.welcomeToNightCityRetailMantisBlades,
            c.welcomeToNightCityRetailSandevistan,
            c.welcomeToNightCityRetailFloorIt,
            c.welcomeToNightCityRetailDyingNightVSPistol,
          ],
          legendArea: [
            { card: c.theHeistRetailStarterDeckViktorVektorSitDownAndRelax, faceDown: true },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendViktorVektorSitDownAndRelax"), autoGainGig: false },
      );
      setPlayerDeckToDefinitions(engine, P1, [
        c.welcomeToNightCityRetailKiroshiOptics,
        c.welcomeToNightCityRetailMantisBlades,
        c.welcomeToNightCityRetailSandevistan,
        c.welcomeToNightCityRetailFloorIt,
        c.welcomeToNightCityRetailDyingNightVSPistol,
      ]);
      return engine;
    },
  },
  {
    id: "legendViktorOpponentPrivateSearch",
    group: "legend-call-trigger",
    label: "Viktor Vektor · opponent private deck search",
    description:
      "P2 has called Viktor Vektor and is choosing from the top 5 cards of their deck. P1 should only see that the opponent is choosing, not the revealed search candidates.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          hand: [c.welcomeToNightCityRetailCorpoSecurity],
          deck: [
            c.welcomeToNightCityRetailKiroshiOptics,
            c.welcomeToNightCityRetailMantisBlades,
            c.welcomeToNightCityRetailSandevistan,
            c.welcomeToNightCityRetailFloorIt,
            c.welcomeToNightCityRetailDyingNightVSPistol,
          ],
          field: [{ card: c.embracingPowerRetailStarterDeckMinotaur, spent: false }],
          legendArea: [
            { card: c.theHeistRetailStarterDeckViktorVektorSitDownAndRelax, faceDown: true },
            { card: c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe, faceDown: false },
          ],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("legendViktorOpponentPrivateSearch"),
          activePlayerId: P2,
          autoGainGig: false,
        },
      );
      setPlayerDeckToDefinitions(engine, P2, [
        c.welcomeToNightCityRetailKiroshiOptics,
        c.welcomeToNightCityRetailMantisBlades,
        c.welcomeToNightCityRetailSandevistan,
        c.welcomeToNightCityRetailFloorIt,
        c.welcomeToNightCityRetailDyingNightVSPistol,
      ]);
      engine.callLegend(c.theHeistRetailStarterDeckViktorVektorSitDownAndRelax, { as: P2 });
      return engine;
    },
  },

  // ── Legend: CALL decrease rival gig + spend search (Evelyn Parker) ───────
  {
    id: "legendEvelynParkerBeautifulEnigma",
    group: "legend-call-trigger",
    label: "Evelyn Parker · CALL decreases rival gig, spend searches",
    description:
      "P1 has Evelyn Parker (blue) revealed. CALL: decrease a rival gig by 3. Spend-activated: search top 3 for a Braindance program. The top deck contains Afterparty at Lizzie's as a valid Braindance hit.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          deck: [
            c.welcomeToNightCityRetailAfterpartyAtLizzieS,
            c.welcomeToNightCityRetailFloorIt,
            c.welcomeToNightCityRetailDyingNightVSPistol,
          ],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.welcomeToNightCityRetailEvelynParkerBeautifulEnigma, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 5 }],
        },
        { seed: scenarioSeed("legendEvelynParkerBeautifulEnigma"), autoGainGig: false },
      );
      setPlayerDeckToDefinitions(engine, P1, [
        c.welcomeToNightCityRetailAfterpartyAtLizzieS,
        c.welcomeToNightCityRetailFloorIt,
        c.welcomeToNightCityRetailDyingNightVSPistol,
      ]);
      return engine;
    },
  },

  // ── Legend: CALL choose-one-effect modal (Dexter DeShawn) ────────────────
  {
    id: "legendDexterDeshawnOffTheGrid",
    group: "legend-call-trigger",
    label: "Dexter DeShawn · CALL Choose one effect modal",
    description:
      "P1 has Dexter DeShawn: Off the Grid face-down and a friendly Unit on the field. Calling the Legend must open the Choose one effect modal (+2 power buff / Draw 1); the buff then asks for a friendly Unit target.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          legendArea: [
            { card: c.welcomeToNightCityRetailDexterDeshawnOffTheGrid, faceDown: true },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          field: [{ card: c.welcomeToNightCityRetailFieldOperator, spent: false }],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendDexterDeshawnOffTheGrid"), autoGainGig: false },
      ),
  },

  // ── Legend: CALL draw + spend to free-equip gear (River Ward) ────────────
  {
    id: "legendRiverWardDetectiveOnTheHunt",
    group: "legend-call-trigger",
    label: "River Ward · CALL draws, spend equips gear for free",
    description:
      "P1 has River Ward (yellow) revealed. CALL: draw 1. When a unit attacks, may spend River to equip a gear (cost ≤ 2) from hand to a yellow unit with no gear. P1 has T-Bug (yellow) and holds Kiroshi Optics (cost 1).",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailKiroshiOptics, c.welcomeToNightCityRetailMantisBlades],
          field: [
            { card: c.welcomeToNightCityRetailTBugAmateurPhilosopher, spent: false },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: false },
          ],
          legendArea: [
            { card: c.welcomeToNightCityRetailRiverWardDetectiveOnTheHunt, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 4,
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
        { seed: scenarioSeed("legendRiverWardDetectiveOnTheHunt"), autoGainGig: false },
      ),
  },

  // ── Legend: CALL defeat gear for draw (Dum Dum) ─────────────────────────
  {
    id: "legendDumDumMaelstromTriggerman",
    group: "legend-call-trigger",
    label: "Dum Dum · CALL defeat gear → draw 4, else draw 1",
    description:
      "P1 can call Dum Dum (yellow). P1 has T-Bug equipped with Kiroshi Optics and Mantis Blades. CALL: may defeat a friendly Gear to draw 4, or draw 1. Tests the ifYouDo branching.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [
            {
              card: c.welcomeToNightCityRetailTBugAmateurPhilosopher,
              spent: false,
              attachedGears: [
                c.welcomeToNightCityRetailKiroshiOptics,
                c.welcomeToNightCityRetailMantisBlades,
              ],
            },
          ],
          legendArea: [
            { card: c.welcomeToNightCityRetailDumDumMaelstromTriggerman, faceDown: true },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendDumDumMaelstromTriggerman"), autoGainGig: false },
      ),
  },

  // ── Legend: CALL ready + spend to transfer gear & ready (Panam Palmer) ───
  {
    id: "legendPanamPalmerNomadCavalry",
    group: "legend-call-trigger",
    label: "Panam Palmer · CALL ready, spend transfers gear + readies unit",
    description:
      "P1 has Panam Palmer (green) revealed with Mantis Blades attached. Field has Swordwise Huscle ready to attack. CALL: ready Panam. When a friendly unit attacks, spend Panam to move her gear to the attacker and ready it.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: false },
          ],
          legendArea: [
            {
              card: c.welcomeToNightCityRetailPanamPalmerNomadCavalry,
              faceDown: false,
              attachedGears: [c.welcomeToNightCityRetailMantisBlades],
            },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 3,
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
        { seed: scenarioSeed("legendPanamPalmerNomadCavalry"), autoGainGig: false },
      ),
  },

  // ── Legend: CALL ready + spend grants BLOCKER (Goro Takemura - Vengeful) ─
  {
    id: "legendGoroTakemuraVengefulBodyguard",
    group: "legend-call-trigger",
    label: "Goro Takemura · Vengeful Bodyguard · grants BLOCKER",
    description:
      "P1 has Goro Takemura - Vengeful Bodyguard (green) revealed. CALL: ready this Legend. When a rival unit attacks, spend to give a friendly unit (cost ≤ 4) +1 power and BLOCKER if you have a sided-pair of Gigs. P1 has d6=3 and d8=3. Rival is attacking with Armored Minotaur.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
          ],
          legendArea: [
            { card: c.welcomeToNightCityRetailGoroTakemuraVengefulBodyguard, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 3,
          gigArea: [
            { dieType: "d6", faceValue: 3 },
            { dieType: "d8", faceValue: 3 },
          ],
        },
        {
          field: [
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
            { card: c.welcomeToNightCityRetailJackieWellesRideOrDieChoom, spent: true },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d8", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendGoroTakemuraVengefulBodyguard"), autoGainGig: false },
      );
      if (engine.getState().G.turnMetadata.activePlayerId === P1) {
        engine.completeTurn({ as: P1 });
        skipGainGig(engine);
      }
      engine.attackRival(c.embracingPowerRetailStarterDeckMinotaur, { as: P2 });
      return engine;
    },
  },

  // ── Legend: Royce — Psycho on the Edge (Retail) ──────────────────────────
  {
    id: "legendRoycePsychoOnTheEdgeRetail",
    group: "legend-go-solo",
    label: "Royce · Psycho on the Edge (Retail) · gear-scaled power",
    description:
      "P1 has Royce (red, cost 6, power 6, GO SOLO) revealed. Royce has +2 power per equipped gear. Tests static power boost during friendly turn. With 8 eddies, can Go Solo as a unit.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            {
              card: c.welcomeToNightCityRetailRoycePsychoOnTheEdge,
              faceDown: false,
              attachedGears: [
                c.welcomeToNightCityRetailMantisBlades,
                c.welcomeToNightCityRetailKiroshiOptics,
              ],
            },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 8,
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
        { seed: scenarioSeed("legendRoycePsychoOnTheEdgeRetail"), autoGainGig: false },
      ),
  },

  // ── Legend: V — Streetkid (Retail) ───────────────────────────────────────
  {
    id: "legendVStreetkidRetail",
    group: "legend-go-solo",
    label: "V · Streetkid (Retail) · CALL trashes 3 and recovers Braindance",
    description:
      "P1 has V - Streetkid (red, cost 5, power 6, GO SOLO) face-down. Trash has Afterparty at Lizzie's (Braindance). CALL flips V face-up, trashes top 3 deck cards, and adds the Braindance to hand.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.welcomeToNightCityRetailVStreetkid, faceDown: true },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          trash: [
            c.welcomeToNightCityRetailAfterpartyAtLizzieS,
            c.welcomeToNightCityRetailCorporateSurveillance,
          ],
          eddies: 5,
          deck: 8,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendVStreetkidRetail"), autoGainGig: false },
      ),
  },

  // ── Legend: Alt Cunningham — Soulkiller Architect (Retail) ───────────────
  {
    id: "legendAltCunninghamSoulkillerArchitectRetail",
    group: "legend-call-trigger",
    label: "Alt Cunningham · play Program from trash",
    description:
      "P1 has Alt Cunningham (blue) revealed. Trash has Floor It and Corporate Surveillance. SPEND Alt to play a Program from trash for its cost.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.welcomeToNightCityRetailAltCunninghamSoulkillerArchitect, faceDown: false },
          ],
          trash: [
            c.welcomeToNightCityRetailFloorIt,
            c.welcomeToNightCityRetailCorporateSurveillance,
          ],
          eddies: 8,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendAltCunninghamSoulkillerArchitectRetail"), autoGainGig: false },
      ),
  },

  {
    id: "legendAltCunninghamUnaffordableTrashPlay",
    group: "legend-call-trigger",
    label: "Alt Cunningham · cancel unaffordable trash Program",
    description:
      "P1 has Alt revealed and 2 Eddies. Trash has Floor It (1) and Corporate Surveillance (2). After paying Alt, Corporate Surveillance cannot be paid; the player can cancel and continue.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.welcomeToNightCityRetailAltCunninghamSoulkillerArchitect, faceDown: false },
          ],
          trash: [
            c.welcomeToNightCityRetailFloorIt,
            c.welcomeToNightCityRetailCorporateSurveillance,
          ],
          eddies: 2,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendAltCunninghamUnaffordableTrashPlay"), autoGainGig: false },
      ),
  },

  // ── Legend: Dum Dum — Maelstrom Triggerman (Retail) ──────────────────────
  {
    id: "legendDumDumMaelstromTriggermanRetail",
    group: "legend-call-trigger",
    label: "Dum Dum · defeat gear to draw 2",
    description:
      "P1 can call Dum Dum (yellow). P1 has T-Bug equipped with Kiroshi Optics. CALL: may defeat the gear to draw 2. Tests the if-you-do branching.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [
            {
              card: c.welcomeToNightCityRetailTBugAmateurPhilosopher,
              spent: false,
              attachedGears: [c.welcomeToNightCityRetailKiroshiOptics],
            },
          ],
          legendArea: [
            { card: c.welcomeToNightCityRetailDumDumMaelstromTriggerman, faceDown: true },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendDumDumMaelstromTriggermanRetail"), autoGainGig: false },
      ),
  },

  {
    id: "legendDumDumDuplicateGearRetail",
    group: "legend-call-trigger",
    label: "Dum Dum · same Gear on two Units",
    description:
      "P1 can call Dum Dum. Two friendly Units each have Kiroshi Optics attached. CALL should highlight both Gears on the board so the player can click the copy they mean, not a nameless modal tile.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [
            {
              card: c.welcomeToNightCityRetailTBugAmateurPhilosopher,
              spent: false,
              attachedGears: [c.welcomeToNightCityRetailKiroshiOptics],
            },
            {
              card: c.welcomeToNightCityRetailSwordwiseHuscle,
              spent: false,
              attachedGears: [c.welcomeToNightCityRetailKiroshiOptics],
            },
          ],
          legendArea: [
            { card: c.welcomeToNightCityRetailDumDumMaelstromTriggerman, faceDown: true },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendDumDumDuplicateGearRetail"), autoGainGig: false },
      ),
  },

  {
    id: "legendDumDumLegendGearRetail",
    group: "legend-call-trigger",
    label: "Dum Dum · Gear on Unit and Legend",
    description:
      "P1 can call Dum Dum. T-Bug and face-up V each have Kiroshi Optics. CALL should leave both Gears clickable on the board, including a large peek under the equipped Legend.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [
            {
              card: c.welcomeToNightCityRetailTBugAmateurPhilosopher,
              spent: false,
              attachedGears: [c.welcomeToNightCityRetailKiroshiOptics],
            },
          ],
          legendArea: [
            { card: c.welcomeToNightCityRetailDumDumMaelstromTriggerman, faceDown: true },
            {
              card: c.theHeistRetailStarterDeckVCorporateExile,
              faceDown: false,
              attachedGears: [c.welcomeToNightCityRetailKiroshiOptics],
            },
          ],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendDumDumLegendGearRetail"), autoGainGig: false },
      ),
  },

  // ── Legend: Evelyn Parker — Beautiful Enigma (Retail) ────────────────────
  {
    id: "legendEvelynParkerBeautifulEnigmaRetail",
    group: "legend-passive",
    label: "Evelyn Parker · renders in legend area",
    description:
      "P1 has Evelyn Parker (blue) revealed. Tests that the retail legend hydrates and renders correctly. Abilities are currently structural-only in the engine.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.welcomeToNightCityRetailEvelynParkerBeautifulEnigma, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendEvelynParkerBeautifulEnigmaRetail"), autoGainGig: false },
      ),
  },

  // ── Legend: Goro Takemura — Vengeful Bodyguard (Retail) ──────────────────
  {
    id: "legendGoroTakemuraVengefulBodyguardRetail",
    group: "legend-call-trigger",
    label: "Goro Takemura · grants BLOCKER and +1 power with gig pair",
    description:
      "P1 has Goro Takemura (green) revealed. P1 has a friendly unit with cost ≤ 4 and a value-pair of Gigs. SPEND Goro to grant BLOCKER and +1 power.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.welcomeToNightCityRetailGoroTakemuraVengefulBodyguard, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 5,
          gigArea: [
            { dieType: "d6", faceValue: 3 },
            { dieType: "d8", faceValue: 3 },
          ],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendGoroTakemuraVengefulBodyguardRetail"), autoGainGig: false },
      ),
  },

  // ── Legend: Panam Palmer — Nomad Cavalry (Retail) ─────────────────────────
  {
    id: "legendPanamPalmerNomadCavalryRetail",
    group: "legend-call-trigger",
    label: "Panam Palmer · move gear to unit and ready",
    description:
      "P1 has Panam Palmer (green) revealed with a Gear attached. Field has an unequipped friendly Unit. SPEND Panam to move the gear to the unit and ready it.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            {
              card: c.welcomeToNightCityRetailPanamPalmerNomadCavalry,
              faceDown: false,
              attachedGears: [c.welcomeToNightCityRetailKiroshiOptics],
            },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 5,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendPanamPalmerNomadCavalryRetail"), autoGainGig: false },
      ),
  },

  // ── Legend: River Ward — Detective on the Hunt (Retail) ───────────────────
  {
    id: "legendRiverWardDetectiveOnTheHuntRetail",
    group: "legend-call-trigger",
    label: "River Ward · play gear from hand for free",
    description:
      "P1 has River Ward (yellow) revealed. Hand has a Gear with cost ≤ 2. SPEND River to play the Gear from hand for free.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailKiroshiOptics],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.welcomeToNightCityRetailRiverWardDetectiveOnTheHunt, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 5,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendRiverWardDetectiveOnTheHuntRetail"), autoGainGig: false },
      ),
  },

  // ── Retail Legend: GO SOLO (V - Corporate Exile) ─────────────────────────
  {
    id: "legendVCorporateExileRetail",
    group: "legend-go-solo",
    label: "V · Corporate Exile (Retail) · revealed, can Go Solo",
    description:
      "P1 has V - Corporate Exile (Retail) (blue, cost 5, power 8, GO SOLO) revealed face-up in legend area with 6 eddies.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
            {
              card: c.embracingPowerRetailStarterDeckYorinobuArasakaEmbracingDestruction,
              faceDown: false,
            },
            { card: c.embracingPowerRetailStarterDeckGoroTakemuraHandsUnclean, faceDown: false },
          ],
          eddies: 6,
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
        { seed: scenarioSeed("legendVCorporateExileRetail"), autoGainGig: false },
      ),
  },

  // ── Retail Legend: GO SOLO + BLOCKER (Goro Takemura - Hands Unclean) ─────
  {
    id: "legendGoroTakemuraHandsUncleanRetail",
    group: "legend-go-solo",
    label: "Goro Takemura · Hands Unclean (Retail) · GO SOLO + BLOCKER",
    description:
      "P1 has Goro Takemura (Retail) (green, cost 5, power 7, GO SOLO + BLOCKER) revealed.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.embracingPowerRetailStarterDeckGoroTakemuraHandsUnclean, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
            {
              card: c.embracingPowerRetailStarterDeckYorinobuArasakaEmbracingDestruction,
              faceDown: false,
            },
          ],
          eddies: 6,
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
        { seed: scenarioSeed("legendGoroTakemuraHandsUncleanRetail"), autoGainGig: false },
      ),
  },

  // ── Retail Legend: Passive +1 power to Arasaka attackers (Saburo Arasaka) ─
  {
    id: "legendSaburoArasakaStubbornPatriachRetail",
    group: "legend-passive",
    label: "Saburo Arasaka (Retail) · Arasaka units gain +1 power attacking",
    description:
      "P1 has Saburo Arasaka (Retail) (green) revealed. P1 field has Armored Minotaur (Arasaka, base power 9) and Ruthless Lowlife.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
          ],
          legendArea: [
            {
              card: c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch,
              faceDown: false,
            },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: true },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendSaburoArasakaStubbornPatriachRetail"), autoGainGig: false },
      ),
  },

  // ── Retail Legend: Attack trigger draw + conditional discard (Yorinobu) ───
  {
    id: "legendYorinobuArasakaEmbracingDestructionRetail",
    group: "legend-attack-trigger",
    label: "Yorinobu (Retail) · first Arasaka attack draws, then conditional discard",
    description:
      "P1 has Yorinobu (Retail) (red) revealed. P1 has Armored Minotaur (Arasaka) ready.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters, c.welcomeToNightCityRetailFloorIt],
          field: [
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
          ],
          legendArea: [
            {
              card: c.embracingPowerRetailStarterDeckYorinobuArasakaEmbracingDestruction,
              faceDown: false,
            },
            {
              card: c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch,
              faceDown: false,
            },
          ],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 4 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("legendYorinobuArasakaEmbracingDestructionRetail"),
          autoGainGig: false,
        },
      ),
  },

  // ── Retail Legend: Blue card played → gig increase (Jackie Welles) ────────
  {
    id: "legendJackieWellesPourOneOutForMeRetail",
    group: "legend-attack-trigger",
    label: "Jackie Welles (Retail) · blue card triggers gig increase",
    description:
      "P1 has Jackie Welles (Retail) (blue) revealed. P1 holds Dying Night - V's Pistol (blue gear) and has a gig at face value 2.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailFloorIt, c.welcomeToNightCityRetailDyingNightVSPistol],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendJackieWellesPourOneOutForMeRetail"), autoGainGig: false },
      ),
  },

  // ── Retail Legend: FLIP search deck for gear (Viktor Vektor) ──────────────
  {
    id: "legendViktorVektorSitDownAndRelaxRetail",
    group: "legend-call-trigger",
    label: "Viktor Vektor (Retail) · FLIP searches deck for low-cost gear",
    description:
      "P1 can call Viktor Vektor (Retail) (yellow). On FLIP (call), searches top 5 cards for up to 2 gear with cost ≤ 2.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          deck: [
            c.welcomeToNightCityRetailKiroshiOptics,
            c.welcomeToNightCityRetailMantisBlades,
            c.welcomeToNightCityRetailSandevistan,
            c.welcomeToNightCityRetailFloorIt,
            c.welcomeToNightCityRetailDyingNightVSPistol,
          ],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.theHeistRetailStarterDeckViktorVektorSitDownAndRelax, faceDown: true },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("legendViktorVektorSitDownAndRelaxRetail"),
          autoGainGig: false,
          preserveDeckOrder: true,
        },
      );
      return engine;
    },
  },
  {
    id: "legendTheHeistVCorporateExile",
    group: "legend-go-solo",
    label: "V · Corporate Exile (The Heist) · GO SOLO",
    description:
      "P1 has the The Heist starter V - Corporate Exile revealed with enough eddies to Go Solo and attack.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
            {
              card: c.embracingPowerRetailStarterDeckYorinobuArasakaEmbracingDestruction,
              faceDown: false,
            },
          ],
          eddies: 6,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendTheHeistVCorporateExile"), autoGainGig: false },
      ),
  },
  {
    id: "legendTheHeistJackieWellesPourOneOutForMe",
    group: "legend-passive",
    label: "Jackie Welles (The Heist) · blue gear decreases a Gig",
    description:
      "P1 has the The Heist starter Jackie Welles revealed. Playing a blue Gear should prompt to decrease a friendly Gig and draw if it reaches minimum.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailFloorIt, c.welcomeToNightCityRetailDyingNightVSPistol],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendTheHeistJackieWellesPourOneOutForMe"), autoGainGig: false },
      ),
  },
  {
    id: "legendEmbracingGoroTakemuraHandsUnclean",
    group: "legend-go-solo",
    label: "Goro Takemura (Embracing Power) · GO SOLO + BLOCKER",
    description:
      "P1 has the Embracing Power starter Goro Takemura revealed with enough eddies to Go Solo.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.embracingPowerRetailStarterDeckGoroTakemuraHandsUnclean, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 6,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendEmbracingGoroTakemuraHandsUnclean"), autoGainGig: false },
      ),
  },
  {
    id: "legendEmbracingSaburoArasakaStubbornPatriarch",
    group: "legend-passive",
    label: "Saburo Arasaka (Embracing Power) · Arasaka attacker power",
    description:
      "P1 has the Embracing Power starter Saburo Arasaka revealed. Friendly Arasaka Units gain +1 power only while attacking.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          field: [
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
          ],
          legendArea: [
            {
              card: c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch,
              faceDown: false,
            },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("legendEmbracingSaburoArasakaStubbornPatriarch"),
          autoGainGig: false,
        },
      ),
  },
  {
    id: "legendEmbracingYorinobuArasakaEmbracingDestruction",
    group: "legend-attack-trigger",
    label: "Yorinobu Arasaka (Embracing Power) · first Arasaka attack",
    description:
      "P1 has the Embracing Power starter Yorinobu revealed. The first friendly Arasaka attack draws, then discards below 20 Street Cred.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters, c.welcomeToNightCityRetailFloorIt],
          field: [{ card: c.embracingPowerRetailStarterDeckMinotaur, spent: false }],
          legendArea: [
            {
              card: c.embracingPowerRetailStarterDeckYorinobuArasakaEmbracingDestruction,
              faceDown: false,
            },
            {
              card: c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch,
              faceDown: false,
            },
          ],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 4 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("legendEmbracingYorinobuArasakaEmbracingDestruction"),
          autoGainGig: false,
        },
      ),
  },
  {
    id: "legendAdamSmasherEnderOfLegendsRetail",
    group: "legend-go-solo",
    label: "Adam Smasher · Ender of Legends · GO SOLO play trigger",
    description:
      "P1 has Adam Smasher revealed with enough eddies to Go Solo. Rival has two Units on field so the PLAY trigger can defeat a rival Unit.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          legendArea: [
            { card: c.welcomeToNightCityRetailAdamSmasherEnderOfLegends, faceDown: false },
            { card: c.welcomeToNightCityRetailVStreetkid, faceDown: false },
          ],
          eddies: 10,
          gigArea: [
            { dieType: "d10", faceValue: 8 },
            { dieType: "d6", faceValue: 4 },
          ],
        },
        {
          hand: [c.welcomeToNightCityRetailMoxInciters],
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendAdamSmasherEnderOfLegendsRetail"), autoGainGig: false },
      ),
  },
  {
    id: "legendKerryEurodyneAxeAttitudeAudienceRetail",
    group: "legend-passive",
    label: "Kerry Eurodyne · Axe, Attitude, Audience · Gig roll triggers",
    description:
      "P1 has Kerry revealed after rolling the maximum on a d4. The optional reroll decision and mandatory draw are pending together for timing and mobile prompt validation.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          deck: [
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailFloorIt,
            c.welcomeToNightCityRetailSwordwiseHuscle,
          ],
          field: [{ card: c.welcomeToNightCityRetailTBugAmateurPhilosopher, spent: false }],
          legendArea: [
            { card: c.welcomeToNightCityRetailKerryEurodyneAxeAttitudeAudience, faceDown: false },
            { card: c.welcomeToNightCityRetailVStreetkid, faceDown: false },
          ],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 4 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("legendKerryEurodyneAxeAttitudeAudienceRetail"),
          activePlayerId: P2,
          autoGainGig: false,
        },
      );
      engine.completeTurn({ as: P2 });
      const gainChoice = engine.getState().G.turnMetadata.pendingChoice;
      if (gainChoice?.type === "gainGig") {
        const dieId = gainChoice.payload.allowedDieIds[0];
        if (!dieId) throw new Error("Expected a Gig in Kerry's fixer area.");
        engine.gainGig(dieId, { as: P1 });
      }
      if (engine.getState().G.turnMetadata.pendingChoice?.type !== "chooseTarget") {
        throw new Error(
          `Expected Kerry's single Gig reroll decision in the visual fixture; got ${engine.getState().G.turnMetadata.pendingChoice?.type ?? "none"}.`,
        );
      }
      return engine;
    },
  },
  {
    id: "legendSashaYakovlevaWonTLetYouDownRetail",
    group: "legend-attack-trigger",
    label: "Sasha Yakovleva · Won't Let You Down · attack reveal",
    description:
      "P1 has Sasha on field as a GO SOLO Unit, with a known top-deck card for her ATTACK power boost and rival hand cards for her DEFEATED discard trigger.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          deck: [
            c.welcomeToNightCityRetailOverwatchPanamSGift,
            c.welcomeToNightCityRetailMoxInciters,
          ],
          field: [
            {
              card: c.welcomeToNightCityRetailSashaYakovlevaWonTLetYouDown,
              spent: false,
              hasLag: false,
            },
          ],
          legendArea: [
            { card: c.welcomeToNightCityRetailSashaYakovlevaWonTLetYouDown, faceDown: false },
            { card: c.welcomeToNightCityRetailVStreetkid, faceDown: false },
          ],
          eddies: 6,
          gigArea: [{ dieType: "d8", faceValue: 5 }],
        },
        {
          hand: [c.welcomeToNightCityRetailCorpoSecurity, c.welcomeToNightCityRetailRebootOptics],
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("legendSashaYakovlevaWonTLetYouDownRetail"),
          autoGainGig: false,
          preserveDeckOrder: true,
        },
      ),
  },
  {
    id: "legendQaPromosAndV",
    group: "legend-qa",
    label: "Legend QA 1 · Lucyna, Rebecca, V",
    description:
      "Three-Legend QA board. Happy path: call Lucyna or Rebecca as no-text promo Legends, then Go Solo with V - Corporate Exile and attack a spent rival Unit. Edge case: the uncalled face-down promo should stay hidden and should not expose any ability prompt.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailFloorIt,
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailFloorIt,
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailFloorIt,
          ],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.promoLucynaKushinada, faceDown: true },
            { card: c.prm01RebeccaHavingAMoment, faceDown: true },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 7,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: true },
          ],
          legendArea: [
            { card: c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe, faceDown: false },
            { card: c.theHeistRetailStarterDeckViktorVektorSitDownAndRelax, faceDown: true },
            {
              card: c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch,
              faceDown: false,
            },
          ],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendQaPromosAndV"), autoGainGig: false },
      ),
  },
  {
    id: "legendQaArasakaPressure",
    group: "legend-qa",
    label: "Legend QA 2 · Goro, Saburo, Yorinobu",
    description:
      "Three-Legend QA board. Happy path: attack with Armored Minotaur to validate Saburo's Arasaka power boost and Yorinobu's first-Arasaka-attack draw/discard trigger; Go Solo with Goro as a ready BLOCKER threat. Edge case: attack with Mox Inciters second to confirm non-Arasaka units do not retrigger Yorinobu.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters, c.welcomeToNightCityRetailFloorIt],
          field: [
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
          ],
          legendArea: [
            { card: c.embracingPowerRetailStarterDeckGoroTakemuraHandsUnclean, faceDown: false },
            {
              card: c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch,
              faceDown: false,
            },
            {
              card: c.embracingPowerRetailStarterDeckYorinobuArasakaEmbracingDestruction,
              faceDown: false,
            },
          ],
          eddies: 7,
          gigArea: [
            { dieType: "d4", faceValue: 4 },
            { dieType: "d8", faceValue: 6 },
          ],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: true },
          ],
          legendArea: [
            { card: c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
            { card: c.theHeistRetailStarterDeckViktorVektorSitDownAndRelax, faceDown: true },
          ],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendQaArasakaPressure"), autoGainGig: false },
      ),
  },
  {
    id: "legendQaBlueSetup",
    group: "legend-qa",
    label: "Legend QA 3 · Jackie, Viktor, Alt",
    description:
      "Three-Legend QA board. Happy path: play Dying Night to trigger Jackie, call Viktor to search top-deck low-cost Gear, and spend Alt to replay Corporate Surveillance from trash. Edge case: Floor It is a blue Program, so it should not satisfy Jackie's Unit/Gear trigger.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailEvelynParkerSchemingSiren,
            c.welcomeToNightCityRetailFloorIt,
            c.welcomeToNightCityRetailDyingNightVSPistol,
            c.welcomeToNightCityRetailRebootOptics,
          ],
          deck: [
            c.welcomeToNightCityRetailKiroshiOptics,
            c.welcomeToNightCityRetailMantisBlades,
            c.welcomeToNightCityRetailSandevistan,
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailSwordwiseHuscle,
          ],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          trash: [
            c.welcomeToNightCityRetailCorporateSurveillance,
            c.welcomeToNightCityRetailChromeReverie,
          ],
          legendArea: [
            { card: c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe, faceDown: false },
            { card: c.theHeistRetailStarterDeckViktorVektorSitDownAndRelax, faceDown: true },
            { card: c.welcomeToNightCityRetailAltCunninghamSoulkillerArchitect, faceDown: false },
          ],
          eddies: 8,
          gigArea: [
            { dieType: "d4", faceValue: 2 },
            { dieType: "d6", faceValue: 1 },
          ],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [
            { card: c.embracingPowerRetailStarterDeckGoroTakemuraHandsUnclean, faceDown: false },
            {
              card: c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch,
              faceDown: false,
            },
            {
              card: c.embracingPowerRetailStarterDeckYorinobuArasakaEmbracingDestruction,
              faceDown: false,
            },
          ],
          eddies: 5,
          gigArea: [{ dieType: "d8", faceValue: 4 }],
        },
        {
          seed: scenarioSeed("legendQaBlueSetup"),
          autoGainGig: false,
          preserveDeckOrder: true,
        },
      ),
  },
  {
    id: "legendQaReactionTools",
    group: "legend-qa",
    label: "Legend QA 4 · Dum Dum, Evelyn, Goro",
    description:
      "Three-Legend QA board. Happy path: call Dum Dum and choose whether to defeat Kiroshi Optics, spend Evelyn to force a rival Unit to attack, and use Goro to grant BLOCKER with a value-pair bonus. Edge case: Goro's +1 power should rely on the paired 3-value Gigs; without that pair, only BLOCKER should matter.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters, c.welcomeToNightCityRetailRebootOptics],
          field: [
            {
              card: c.welcomeToNightCityRetailTBugAmateurPhilosopher,
              spent: false,
              attachedGears: [c.welcomeToNightCityRetailKiroshiOptics],
            },
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            c.welcomeToNightCityRetailMoxInciters,
          ],
          legendArea: [
            { card: c.welcomeToNightCityRetailDumDumMaelstromTriggerman, faceDown: true },
            { card: c.welcomeToNightCityRetailEvelynParkerBeautifulEnigma, faceDown: false },
            { card: c.welcomeToNightCityRetailGoroTakemuraVengefulBodyguard, faceDown: false },
          ],
          eddies: 6,
          gigArea: [
            { dieType: "d6", faceValue: 3 },
            { dieType: "d8", faceValue: 3 },
          ],
        },
        {
          field: [
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
            { card: c.welcomeToNightCityRetailJackieWellesRideOrDieChoom, spent: true },
          ],
          legendArea: [
            { card: c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
            { card: c.theHeistRetailStarterDeckViktorVektorSitDownAndRelax, faceDown: true },
          ],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 5 }],
        },
        { seed: scenarioSeed("legendQaReactionTools"), autoGainGig: false },
      ),
  },
  {
    id: "legendQaGearTempo",
    group: "legend-qa",
    label: "Legend QA 5 · Panam, River, Royce",
    description:
      "Three-Legend QA board. Happy path: move Panam's attached Gear to a friendly Unit and ready it, use River to equip a low-cost Gear from hand for free, and Go Solo with Royce after checking gear-scaled power. Edge case: the already-equipped T-Bug should not be the clean River target when Swordwise Huscle is unequipped.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailKiroshiOptics, c.welcomeToNightCityRetailMantisBlades],
          field: [
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: true },
            {
              card: c.welcomeToNightCityRetailTBugAmateurPhilosopher,
              spent: false,
              attachedGears: [c.welcomeToNightCityRetailSandevistan],
            },
          ],
          legendArea: [
            {
              card: c.welcomeToNightCityRetailPanamPalmerNomadCavalry,
              faceDown: false,
              attachedGears: [c.welcomeToNightCityRetailOverwatchPanamSGift],
            },
            { card: c.welcomeToNightCityRetailRiverWardDetectiveOnTheHunt, faceDown: false },
            {
              card: c.welcomeToNightCityRetailRoycePsychoOnTheEdge,
              faceDown: false,
              attachedGears: [c.welcomeToNightCityRetailGorillaArms],
            },
          ],
          eddies: 9,
          gigArea: [{ dieType: "d8", faceValue: 5 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: true },
          ],
          legendArea: [
            { card: c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
            { card: c.theHeistRetailStarterDeckViktorVektorSitDownAndRelax, faceDown: true },
          ],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 4 }],
        },
        { seed: scenarioSeed("legendQaGearTempo"), autoGainGig: false },
      ),
  },
  {
    id: "legendQaLateGameThreats",
    group: "legend-qa",
    label: "Legend QA 6 · Adam, Sasha, Kerry",
    description:
      "Three-Legend QA board. Happy path: Go Solo with Adam to defeat a rival Unit, attack with Sasha to reveal Overwatch for a power boost, and use Kerry's min/max Gig setup to validate roll-trigger visibility. Edge case: Sasha's known top-deck reveal should stay deterministic for repeat QA runs.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          deck: [
            c.welcomeToNightCityRetailOverwatchPanamSGift,
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailFloorIt,
          ],
          field: [
            {
              card: c.welcomeToNightCityRetailSashaYakovlevaWonTLetYouDown,
              spent: false,
              hasLag: false,
            },
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
          ],
          legendArea: [
            { card: c.welcomeToNightCityRetailAdamSmasherEnderOfLegends, faceDown: false },
            { card: c.welcomeToNightCityRetailSashaYakovlevaWonTLetYouDown, faceDown: false },
            { card: c.welcomeToNightCityRetailKerryEurodyneAxeAttitudeAudience, faceDown: false },
          ],
          eddies: 11,
          gigArea: [
            { dieType: "d4", faceValue: 1 },
            { dieType: "d8", faceValue: 8 },
            { dieType: "d12", faceValue: 12 },
          ],
        },
        {
          hand: [c.welcomeToNightCityRetailCorpoSecurity, c.welcomeToNightCityRetailRebootOptics],
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [
            { card: c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
            { card: c.theHeistRetailStarterDeckViktorVektorSitDownAndRelax, faceDown: true },
          ],
          eddies: 6,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("legendQaLateGameThreats"),
          autoGainGig: false,
          preserveDeckOrder: true,
        },
      ),
  },
  {
    id: "legendQaVStreetkidAndPrintParity",
    group: "legend-qa",
    label: "Legend QA 7 · V StreetKid, V Corporate Exile, Jackie",
    description:
      "Three-Legend QA board for the remaining V StreetKid line. Happy path: call V StreetKid to trash 3 and recover Afterparty at Lizzie's, Go Solo with V - Corporate Exile, and play Dying Night to validate Jackie Welles. Edge case: the two V Legends are different names and should remain distinct cards in the Legend area.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailDyingNightVSPistol, c.welcomeToNightCityRetailFloorIt],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          trash: [
            c.welcomeToNightCityRetailAfterpartyAtLizzieS,
            c.welcomeToNightCityRetailCorporateSurveillance,
            c.welcomeToNightCityRetailIndustrialAssembly,
          ],
          deck: [
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailSwordwiseHuscle,
            c.welcomeToNightCityRetailRebootOptics,
            c.welcomeToNightCityRetailKiroshiOptics,
          ],
          legendArea: [
            { card: c.welcomeToNightCityRetailVStreetkid, faceDown: true },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
            { card: c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe, faceDown: false },
          ],
          eddies: 8,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: true },
          ],
          legendArea: [
            { card: c.embracingPowerRetailStarterDeckGoroTakemuraHandsUnclean, faceDown: false },
            {
              card: c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch,
              faceDown: false,
            },
            {
              card: c.embracingPowerRetailStarterDeckYorinobuArasakaEmbracingDestruction,
              faceDown: false,
            },
          ],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("legendQaVStreetkidAndPrintParity"),
          autoGainGig: false,
          preserveDeckOrder: true,
        },
      ),
  },
  {
    id: "legendQaEmbracingPowerPrints",
    group: "legend-qa",
    label: "Legend QA 8 · Embracing Power Goro, Saburo, Yorinobu",
    description:
      "Three-Legend QA board for the Embracing Power print trio. Happy path: Go Solo with Goro as a ready BLOCKER, attack with Armored Minotaur to validate Saburo's Arasaka power boost, and confirm Yorinobu only triggers on the first friendly Arasaka attack. Edge case: Mox Inciters is not Arasaka and should not receive the Arasaka-only benefits.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailMoxInciters, c.welcomeToNightCityRetailFloorIt],
          field: [
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
          ],
          legendArea: [
            { card: c.embracingPowerRetailStarterDeckGoroTakemuraHandsUnclean, faceDown: false },
            {
              card: c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch,
              faceDown: false,
            },
            {
              card: c.embracingPowerRetailStarterDeckYorinobuArasakaEmbracingDestruction,
              faceDown: false,
            },
          ],
          eddies: 7,
          gigArea: [
            { dieType: "d4", faceValue: 4 },
            { dieType: "d8", faceValue: 6 },
          ],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: true },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: true },
          ],
          legendArea: [
            { card: c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
            { card: c.theHeistRetailStarterDeckViktorVektorSitDownAndRelax, faceDown: true },
          ],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendQaEmbracingPowerPrints"), autoGainGig: false },
      ),
  },

  // ── Legend: Passive + activated (Judy Álvarez — Braindance Maestro) ──────
  {
    id: "legendJudyAlvarezBraindanceMaestro",
    group: "legend-passive",
    label: "Judy Álvarez — Braindance Maestro · BRAINDANCE play trigger + Spend trash-recover",
    description:
      "P1 has Judy Álvarez face-up. P1 holds Trust No One (BRAINDANCE Program) to trigger the +1 power buff. Tests the passive trigger and Spend ability.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailTrustNoOne],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.welcomeToNightCityRetailJudyAlvarezBraindanceMaestro, faceDown: false },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("legendJudyAlvarezBraindanceMaestro"), autoGainGig: false },
      ),
  },
];
