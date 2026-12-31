import type { Scenario } from "./types";
import { c, cardScenario, CyberpunkTestEngine, fullGigArea, P1, scenarioSeed } from "./shared";

export const programScenarios: Scenario[] = [
  cardScenario({
    id: "progAppetiteForDestruction",
    group: "program-gig",
    label: "Appetite for Destruction · steal after a win",
    description:
      "Play the Program, then attack the spent Corpo Security with Offduty Malfini. Win by exactly 3 power to steal a Gig.",
    player: {
      hand: [c.welcomeToNightCityRetailAppetiteForDestruction],
      eddies: 3,
      field: [{ card: c.welcomeToNightCityRetailOffdutyMalfini, hasLag: false }],
    },
    rival: {
      field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
      gigArea: [{ dieType: "d6", faceValue: 3 }],
    },
  }),
  cardScenario({
    id: "progLesElemens",
    group: "program-bounce",
    label: "Les Élémens · lowest power tie",
    description:
      "Play Les Élémens. Choose between the two 2-power Units. The 3-power Swordwise Huscle must stay on the field.",
    player: { hand: [c.welcomeToNightCityRetailLesElemens], eddies: 5 },
    rival: {
      field: [
        c.welcomeToNightCityRetailFieldOperator,
        c.welcomeToNightCityRetailCorpoSecurity,
        c.welcomeToNightCityRetailSwordwiseHuscle,
      ],
    },
  }),
  cardScenario({
    id: "progMemoryRelapse",
    group: "program-spend",
    label: "Memory Relapse · even Street Cred",
    description:
      "Play Memory Relapse with 4 Street Cred. Spend the rival Unit and draw one card. Check that the Unit stays spent during the rival refresh.",
    player: {
      hand: [c.welcomeToNightCityRetailMemoryRelapse],
      eddies: 4,
      gigArea: [{ dieType: "d6", faceValue: 4 }],
    },
    rival: { field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, hasLag: false }] },
  }),
  cardScenario({
    id: "progUnlikelyBond",
    group: "program-bounce",
    label: "Unlikely Bond · ready and spent targets",
    description:
      "Bottom-deck your ready Swordwise Huscle and then the spent rival Field Operator. The ready rival Unit is ineligible.",
    player: {
      hand: [c.welcomeToNightCityRetailUnlikelyBond],
      eddies: 4,
      field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, hasLag: false }],
    },
    rival: {
      field: [
        { card: c.welcomeToNightCityRetailFieldOperator, spent: true },
        c.welcomeToNightCityRetailCorpoSecurity,
      ],
    },
  }),
  {
    id: "progLiveWithTheAftermathRetail",
    group: "program-spend",
    label: "Live with the Aftermath (Retail) · each player defeats a Unit",
    description:
      "P1 plays Live with the Aftermath, selects a friendly Unit, then P2 selects one of their own Units.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailLiveWithTheAftermath],
          field: [{ card: c.welcomeToNightCityRetailMoxInciters, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
        },
        { seed: scenarioSeed("progLiveWithTheAftermathRetail"), autoGainGig: false },
      ),
  },
  {
    id: "progLiveWithTheAftermathActiveOnlyRetail",
    group: "program-spend",
    label: "Live with the Aftermath (Retail) · only the active player has a Unit",
    description:
      "P1 selects and defeats their Unit. P2 has no legal choice, so that part of the effect is skipped.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailLiveWithTheAftermath],
          field: [{ card: c.welcomeToNightCityRetailMoxInciters, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
        },
        {
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
        },
        {
          seed: scenarioSeed("progLiveWithTheAftermathActiveOnlyRetail"),
          autoGainGig: false,
        },
      ),
  },
  {
    id: "progLiveWithTheAftermathRivalOnlyRetail",
    group: "program-spend",
    label: "Live with the Aftermath (Retail) · only the rival has a Unit",
    description:
      "P1 has no legal choice, so their part is skipped. P2 then selects and defeats their own Unit.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailLiveWithTheAftermath],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
        },
        {
          seed: scenarioSeed("progLiveWithTheAftermathRivalOnlyRetail"),
          autoGainGig: false,
        },
      ),
  },
  {
    id: "progLiveWithTheAftermathNoUnitsRetail",
    group: "program-spend",
    label: "Live with the Aftermath (Retail) · neither player has a Unit",
    description:
      "Neither player has a legal choice, so both parts are skipped and the Program finishes resolving.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailLiveWithTheAftermath],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
        },
        {
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
        },
        {
          seed: scenarioSeed("progLiveWithTheAftermathNoUnitsRetail"),
          autoGainGig: false,
        },
      ),
  },
  // ── Program: Spend (Corporate Surveillance) ─────────────────────────────
  {
    id: "progCorporateSurveillance",
    group: "program-spend",
    label: "Corporate Surveillance · rival field has targets",
    description:
      "P1 holds Corporate Surveillance (cost 2, green). Either copy of Corpo Security (cost 2) is a valid target. The spent Jackie Welles (cost 6) is ineligible.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailCorporateSurveillance,
            c.welcomeToNightCityRetailCorporateSurveillance,
            c.welcomeToNightCityRetailAllIsLost,
            c.welcomeToNightCityRetailIndustrialAssembly,
            c.welcomeToNightCityRetailOverTheEdge,
          ],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: fullGigArea({ d4: 2, d20: 8 }),
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.welcomeToNightCityRetailJackieWellesRideOrDieChoom, spent: true },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [
            { dieType: "d6", faceValue: 3 },
            { dieType: "d8", faceValue: 7 },
          ],
        },
        { seed: scenarioSeed("progCorporateSurveillance"), autoGainGig: false },
      ),
  },
  {
    id: "progCorporateSurveillanceNoTargets",
    group: "program-spend",
    label: "Corporate Surveillance · no valid targets",
    description:
      "P1 holds Corporate Surveillance (cost 2). Rival field only has Armored Minotaur (cost 6) — exceeds the cost-3 threshold. Tests fizzle / no-valid-target behaviour.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailCorporateSurveillance],
          field: [{ card: c.welcomeToNightCityRetailSecondhandBombus, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 1 }],
        },
        {
          field: [{ card: c.embracingPowerRetailStarterDeckMinotaur, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 4 }],
        },
        { seed: scenarioSeed("progCorporateSurveillanceNoTargets"), autoGainGig: false },
      ),
  },

  // ── Program: Bounce (Floor It) ──────────────────────────────────────────
  {
    id: "progFloorIt",
    group: "program-bounce",
    label: "Floor It · spent units to bounce",
    description:
      "P1 holds Floor It (cost 3, blue). Both fields have spent units with cost ≤ 4: opponent has a spent Corpo Security (cost 2). Tests target selection for bouncing a spent unit.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailFloorIt],
          field: [
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: true },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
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
        { seed: scenarioSeed("progFloorIt"), autoGainGig: false },
      ),
  },
  {
    id: "progFloorItNoTargets",
    group: "program-bounce",
    label: "Floor It · no spent low-cost units",
    description:
      "P1 holds Floor It. All units on both fields are either ready or cost > 4 (spent Jackie Welles at cost 6). Tests no-valid-target edge case.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailFloorIt],
          field: [{ card: c.welcomeToNightCityRetailSecondhandBombus, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 1 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailJackieWellesRideOrDieChoom, spent: true }],
          legendArea: [c.embracingPowerRetailStarterDeckSaburoArasakaStubbornPatriarch],
          eddies: 5,
          gigArea: [{ dieType: "d6", faceValue: 4 }],
        },
        { seed: scenarioSeed("progFloorItNoTargets"), autoGainGig: false },
      ),
  },

  // ── Program: Gig manipulation (Industrial Assembly) ─────────────────────
  {
    id: "progIndustrialAssembly",
    group: "program-gig",
    label: "Industrial Assembly · low Street Cred",
    description:
      "P1 holds Industrial Assembly (cost 2, red). P1 has 1 Gig (face value 3) for Street Cred 3 — below the 7 threshold. Tests gig increase without the bonus draw.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailIndustrialAssembly],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 3 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 2 }],
        },
        { seed: scenarioSeed("progIndustrialAssembly"), autoGainGig: true },
      ),
  },
  {
    id: "progIndustrialAssemblyHighCred",
    group: "program-gig",
    label: "Industrial Assembly · 7+ Street Cred triggers draw",
    description:
      "P1 holds Industrial Assembly. P1 has 3 Gigs (face values 4+4+1 = 9 Street Cred). After the +4 gig increase, the Street Cred condition is met and a bonus card is drawn.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailIndustrialAssembly],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [
            { dieType: "d4", faceValue: 4 },
            { dieType: "d6", faceValue: 4 },
            { dieType: "d8", faceValue: 1 },
          ],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [
            { dieType: "d10", faceValue: 5 },
            { dieType: "d6", faceValue: 2 },
            { dieType: "d4", faceValue: 1 },
          ],
        },
        { seed: scenarioSeed("progIndustrialAssemblyHighCred"), autoGainGig: false },
      ),
  },

  // ── Program: Power buff (Reboot Optics) ─────────────────────────────────
  {
    id: "progRebootOptics",
    group: "program-power",
    label: "Reboot Optics · friendly units on field",
    description:
      "P1 holds Reboot Optics (cost 2, yellow). P1 has Swordwise Huscle (ready) on the field. Tests +4 power buff with end-of-turn defeat.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailRebootOptics],
          field: [
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: true },
          ],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("progRebootOptics"), autoGainGig: false },
      ),
  },
  {
    id: "progRebootOpticsEmptyField",
    group: "program-power",
    label: "Reboot Optics · no friendly units",
    description:
      "P1 holds Reboot Optics but has no units on the field. Tests the no-valid-target edge case for the power buff.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailRebootOptics],
          field: [],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 1 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 2 }],
        },
        { seed: scenarioSeed("progRebootOpticsEmptyField"), autoGainGig: false },
      ),
  },

  // ── Program: Rival gig manipulation (Afterparty at Lizzie's) ────────────
  {
    id: "progAfterpartyAtLizzies",
    group: "program-gig-manipulation",
    label: "Afterparty at Lizzie's · rival gig to adjust",
    description:
      "P1 holds Afterparty at Lizzie's (cost 2, yellow). Rival has a d6 at face 4 and a d12 at face 10. P1 has a d6 at face 4 — matching the rival's d6 allows the bonus draw. Tests gig adjustment and value-matching draw.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailAfterpartyAtLizzieS],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [
            { dieType: "d6", faceValue: 4 },
            { dieType: "d4", faceValue: 2 },
          ],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [
            { dieType: "d6", faceValue: 4 },
            { dieType: "d12", faceValue: 10 },
          ],
        },
        { seed: scenarioSeed("progAfterpartyAtLizzies"), autoGainGig: false },
      ),
  },
  {
    id: "progFoolOnTheHill",
    group: "program-gig-manipulation",
    label: "Fool on the Hill · rival reveal destination choice",
    description:
      "P1 holds Fool on the Hill with two known cards on top of deck. Rival chooses whether the revealed cards go to hand or trash; trashing them draws 2.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailFoolOnTheHill],
          deck: [
            c.welcomeToNightCityRetailFieldOperator,
            c.welcomeToNightCityRetailDelamainCab,
            c.welcomeToNightCityRetailCorpoSecurity,
            c.welcomeToNightCityRetailSecondhandBombus,
          ],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("progFoolOnTheHill"), preserveDeckOrder: true, autoGainGig: false },
      ),
  },
  {
    id: "revealDestinationFoolOnTheHillPrompt",
    group: "release-qa",
    label: "Reveal destination prompt · Fool on the Hill",
    description:
      "Stops with two public cards revealed so the Rival can compare the hand and trash destinations.",
    build: () => {
      const engine = CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailFoolOnTheHill],
          deck: [
            c.welcomeToNightCityRetailSketchyRipper,
            c.welcomeToNightCityRetailIndustrialAssembly,
            c.welcomeToNightCityRetailPeaceOffering,
          ],
          eddies: 2,
        },
        undefined,
        {
          seed: scenarioSeed("revealDestinationFoolOnTheHillPrompt"),
          preserveDeckOrder: true,
          autoGainGig: false,
        },
      );
      engine.playCard(c.welcomeToNightCityRetailFoolOnTheHill, { as: P1 });
      return engine;
    },
  },

  // ── Program: Attack-triggered buff (Cyberpsychosis) ─────────────────────
  {
    id: "progCyberpsychosis",
    group: "program-power",
    label: "Cyberpsychosis · equipped unit on field",
    description:
      "P1 holds Cyberpsychosis (cost 2, yellow). P1 has T-Bug (equipped with 2 gear cards) on the field. Tests +2 power per gear (total +4) with end-of-turn defeat. Also requires a friendly unit or face-up Legend to spend as additional cost.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailCyberpsychosis],
          field: [
            {
              card: c.welcomeToNightCityRetailTBugAmateurPhilosopher,
              spent: false,
              attachedGears: [
                c.welcomeToNightCityRetailKiroshiOptics,
                c.welcomeToNightCityRetailDyingNightVSPistol,
              ],
            },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: false },
          ],
          legendArea: [{ card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false }],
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
        { seed: scenarioSeed("progCyberpsychosis"), autoGainGig: false },
      ),
  },
  {
    id: "progChromeReverie",
    group: "program-legend-call",
    label: "Chrome Reverie · min Gig can call a Legend for free",
    description:
      "P1 holds Chrome Reverie (blue, cost 3). P1 controls a min-value d4 and has a face-down Legend. Rival has a ready Unit that can be targeted with can't-attack. Visual fixture for the release card's two-step targeting state.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailChromeReverie],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.welcomeToNightCityRetailRiverWardDetectiveOnTheHunt, faceDown: true },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 4,
          gigArea: [
            { dieType: "d4", faceValue: 1 },
            { dieType: "d6", faceValue: 3 },
          ],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d8", faceValue: 5 }],
        },
        { seed: scenarioSeed("progChromeReverie"), autoGainGig: false },
      ),
  },
  {
    id: "progPeaceOffering",
    group: "program-gig-manipulation",
    label: "Peace Offering · copy Gig value and draw from a pair",
    description:
      "P1 holds Peace Offering and has two friendly Gigs. Tests the two-Gig choice that can create a value-pair and draw a card.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailPeaceOffering],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 2,
          gigArea: [
            { dieType: "d4", faceValue: 3 },
            { dieType: "d6", faceValue: 6 },
          ],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [],
        },
        { seed: scenarioSeed("progPeaceOffering"), autoGainGig: false },
      ),
  },
  {
    id: "progPeaceOfferingInvalidCopyStillDraws",
    group: "program-gig-manipulation",
    label: "Peace Offering · invalid set still draws",
    description:
      "P1 has a d6 showing 6, a d4 showing 2, and a friendly 2 value-pair. Select d6 then d4: the d4 cannot show 6, so the set fails, but Peace Offering still draws 1 from the existing pair.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailPeaceOffering],
          deck: [c.welcomeToNightCityRetailCorpoSecurity],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 1,
          gigArea: [
            { dieType: "d6", faceValue: 6 },
            { dieType: "d4", faceValue: 2 },
            { dieType: "d8", faceValue: 2 },
          ],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
        },
        {
          seed: scenarioSeed("progPeaceOfferingInvalidCopyStillDraws"),
          autoGainGig: false,
          preserveDeckOrder: true,
        },
      ),
  },
  {
    id: "progCarnageAtTheColosseum",
    group: "program-cost-modifier",
    label: "Carnage At The Colosseum · defeat weaker rival Unit",
    description:
      "P1 holds Carnage At The Colosseum with enough eddies and a stronger friendly Unit. Rival has one weak and one strong Unit; only the weaker Unit is a valid defeat target.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailCarnageAtTheColosseum],
          field: [{ card: c.embracingPowerRetailStarterDeckMinotaur, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: [
            { dieType: "d8", faceValue: 8 },
            { dieType: "d10", faceValue: 8 },
            { dieType: "d6", faceValue: 5 },
          ],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("progCarnageAtTheColosseum"), autoGainGig: false },
      ),
  },

  // ── Program: Bootleg Black Sapphire Show (Retail) ───────────────────────
  {
    id: "progBootlegBlackSapphireShowRetail",
    group: "program-gig-manipulation",
    label: "Bootleg Black Sapphire Show (Retail) · two sales in one turn",
    description:
      "P1 can play two copies of Bootleg Black Sapphire Show in one turn. Each copy sells a top deck card face-down into the Eddie area.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [
            c.welcomeToNightCityRetailBootlegBlackSapphireShow,
            c.welcomeToNightCityRetailBootlegBlackSapphireShow,
          ],
          deck: [
            c.welcomeToNightCityRetailCorpoSecurity,
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailSwordwiseHuscle,
            c.welcomeToNightCityRetailFieldOperator,
            c.welcomeToNightCityRetailFloorIt,
            c.welcomeToNightCityRetailMoxInciters,
          ],
          field: [{ card: c.welcomeToNightCityRetailSecondhandBombus, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 10,
          gigArea: [
            { dieType: "d4", faceValue: 2 },
            { dieType: "d6", faceValue: 3 },
          ],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [],
        },
        {
          seed: scenarioSeed("progBootlegBlackSapphireShowRetail"),
          autoGainGig: false,
          preserveDeckOrder: true,
        },
      ),
  },

  // ── Program: Carnage At The Colosseum (Retail) ───────────────────────────
  {
    id: "progCarnageAtTheColosseumRetail",
    group: "program-cost-modifier",
    label: "Carnage At The Colosseum (Retail) · defeat weaker rival Unit",
    description:
      "P1 holds Carnage At The Colosseum retail with enough eddies and a stronger friendly Unit. Rival has one weak and one strong Unit; only the weaker Unit is a valid defeat target.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailCarnageAtTheColosseum],
          field: [{ card: c.embracingPowerRetailStarterDeckMinotaur, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: [
            { dieType: "d8", faceValue: 8 },
            { dieType: "d10", faceValue: 8 },
            { dieType: "d6", faceValue: 5 },
          ],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailMoxInciters, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("progCarnageAtTheColosseumRetail"), autoGainGig: false },
      ),
  },

  // ── Program: Chrome Reverie (Retail) ─────────────────────────────────────
  {
    id: "progChromeReverieRetail",
    group: "program-legend-call",
    label: "Chrome Reverie (Retail) · min Gig can call a Legend for free",
    description:
      "P1 holds Chrome Reverie retail (blue, cost 3). P1 controls a min-value d4 and has a face-down Legend. Rival has a ready Unit that can be targeted with can't-attack.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailChromeReverie],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [
            { card: c.welcomeToNightCityRetailRiverWardDetectiveOnTheHunt, faceDown: true },
            { card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false },
          ],
          eddies: 4,
          gigArea: [
            { dieType: "d4", faceValue: 1 },
            { dieType: "d6", faceValue: 3 },
          ],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d8", faceValue: 5 }],
        },
        { seed: scenarioSeed("progChromeReverieRetail"), autoGainGig: false },
      ),
  },

  // ── Program: Cyberpsychosis (Retail) ─────────────────────────────────────
  {
    id: "progCyberpsychosisRetail",
    group: "program-power",
    label: "Cyberpsychosis (Retail) · equipped unit on field",
    description:
      "P1 holds Cyberpsychosis retail (cost 3, yellow). P1 has Swordwise Huscle (equipped with 2 gear cards) on the field. Tests structural setup for the quick-cast buff.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailCyberpsychosis],
          field: [
            {
              card: c.welcomeToNightCityRetailSwordwiseHuscle,
              spent: false,
              attachedGears: [
                c.welcomeToNightCityRetailKiroshiOptics,
                c.welcomeToNightCityRetailMantisBlades,
              ],
            },
            { card: c.welcomeToNightCityRetailSecondhandBombus, spent: false },
          ],
          legendArea: [{ card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false }],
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
        { seed: scenarioSeed("progCyberpsychosisRetail"), autoGainGig: false },
      ),
  },

  // ── Program: Peace Offering (Retail) ─────────────────────────────────────
  {
    id: "progPeaceOfferingRetail",
    group: "program-gig-manipulation",
    label: "Peace Offering (Retail) · copy Gig value and draw from a pair",
    description:
      "P1 holds Peace Offering retail and has two friendly Gigs. Tests the two-Gig choice that can create a value-pair and draw a card.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailPeaceOffering],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 2,
          gigArea: [
            { dieType: "d4", faceValue: 3 },
            { dieType: "d6", faceValue: 6 },
          ],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [],
        },
        {
          seed: scenarioSeed("progPeaceOfferingRetail"),
          autoGainGig: false,
          preserveDeckOrder: true,
        },
      ),
  },
  {
    id: "progAllIsLostRetail",
    group: "program-spend",
    label: "All is Lost · trash 3 and recover Unit",
    description:
      "P1 holds All is Lost with an ordered top deck containing Units and non-Units so the trash-3 recovery choice is visible.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailAllIsLost],
          deck: [
            c.welcomeToNightCityRetailMoxInciters,
            c.welcomeToNightCityRetailRebootOptics,
            c.welcomeToNightCityRetailMantisBlades,
            c.welcomeToNightCityRetailSwordwiseHuscle,
          ],
          field: [{ card: c.welcomeToNightCityRetailSecondhandBombus, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 2,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        {
          seed: scenarioSeed("progAllIsLostRetail"),
          autoGainGig: false,
          preserveDeckOrder: true,
        },
      ),
  },
  {
    id: "progOverTheEdgeRetail",
    group: "program-spend",
    label: "Over the Edge · friendly d20 power threshold",
    description:
      "P1 holds Over the Edge and controls a d20 showing 7. Field has Units above and below that power threshold for the defeat target picker.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailOverTheEdge],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: fullGigArea({ d20: 7 }),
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
        { seed: scenarioSeed("progOverTheEdgeRetail"), autoGainGig: false },
      ),
  },
  {
    id: "progTakeControlRetail",
    group: "program-spend",
    label: "Take Control · Quick attacker mitigation",
    description:
      "P1 holds Take Control while rival has Vehicle/Drone-style attackers. Use this board to validate the quick play reaction, steals-one-fewer-Gig rule, and AI/Drone/Vehicle draw condition.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailTakeControl],
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailDelamainCab, spent: false },
            { card: c.welcomeToNightCityRetailEmergencyAtlus, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("progTakeControlRetail"), autoGainGig: false },
      ),
  },

  // ── Program: Bonnie and Clyde (Retail) ───────────────────────────────────
  {
    id: "progBonnieAndClyde",
    group: "program-spend",
    label: "Bonnie and Clyde · gig differential allows 2 defeats",
    description:
      "P1 holds Bonnie and Clyde (cost 3). Rival controls 2 more Gigs than P1, so the condition is met and up to 2 rival Units with power ≤ 4 can be defeated. Rival field has two eligible targets (Corpo Security and Wraith Marauders).",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailBonnieAndClyde],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 5,
          gigArea: [],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.welcomeToNightCityRetailWraithMarauders, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [
            { dieType: "d4", faceValue: 1 },
            { dieType: "d6", faceValue: 1 },
          ],
        },
        { seed: scenarioSeed("progBonnieAndClyde"), autoGainGig: false },
      ),
  },
  {
    id: "progBonnieAndClydeSingleTarget",
    group: "program-spend",
    label: "Bonnie and Clyde · gig differential not met, single target",
    description:
      "P1 holds Bonnie and Clyde. Gig counts are equal so only 1 target may be defeated. Rival field has one eligible target (Corpo Security, power 2) and one ineligible target (Psycho Squad, power 6).",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailBonnieAndClyde],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 5,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.welcomeToNightCityRetailPsychoSquad, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 4,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("progBonnieAndClydeSingleTarget"), autoGainGig: false },
      ),
  },

  // ── Program: The Heist (Retail) ──────────────────────────────────────────
  {
    id: "progTheHeist",
    group: "program-spend",
    label: "The Heist · trash 4 and recover a Gear",
    description:
      "P1 holds The Heist (cost 2). Deck top contains a Gear (Kiroshi Optics) among 4 cards. No friendly Gig matches the Gear cost, so it goes to hand. Tests trash-from-deck and Gear selection.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailTheHeist],
          deck: [
            c.welcomeToNightCityRetailKiroshiOptics,
            c.welcomeToNightCityRetailCorpoSecurity,
            c.welcomeToNightCityRetailSwordwiseHuscle,
            c.welcomeToNightCityRetailMantisBlades,
          ],
          field: [{ card: c.welcomeToNightCityRetailSecondhandBombus, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("progTheHeist"), autoGainGig: false, preserveDeckOrder: true },
      ),
  },
  // ── Program: Gig manipulation (Trust No One) ────────────────────────────
  {
    id: "progTrustNoOne",
    group: "program-gig",
    label: "Trust No One · min Gig can keep its value for an up-to decrease",
    description:
      "P1 holds Trust No One (cost 1, blue). P1 has a min d4 Gig at face 1 and enough eddies. Tests completing the up-to decrease without changing the Gig, then drawing for the min Gig.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailTrustNoOne],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 2,
          gigArea: [{ dieType: "d4", faceValue: 1 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        { seed: scenarioSeed("progTrustNoOne"), autoGainGig: false },
      ),
  },
  {
    id: "progTheHeistFreePlay",
    group: "program-spend",
    label: "The Heist · Gear cost matches friendly Gig for free play",
    description:
      "P1 holds The Heist. Deck top contains Mantis Blades (cost 1). P1 controls a d4 showing 1 — matching the Gear cost — so the free-play prompt should appear.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailTheHeist],
          deck: [
            c.welcomeToNightCityRetailMantisBlades,
            c.welcomeToNightCityRetailCorpoSecurity,
            c.welcomeToNightCityRetailSwordwiseHuscle,
            c.welcomeToNightCityRetailKiroshiOptics,
          ],
          field: [{ card: c.welcomeToNightCityRetailSecondhandBombus, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 1 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("progTheHeistFreePlay"), autoGainGig: false, preserveDeckOrder: true },
      ),
  },

  // ── Program: Nocturne OP55 N1 (Retail) ───────────────────────────────────
  {
    id: "progNocturneOp55N1",
    group: "program-choose-effect",
    label: "Nocturne OP55 N1 · choose-effect resolution",
    description:
      "P1 plays Nocturne OP55 N1 and picks one of its three effects. Visual fixture for the choose-effect program flow.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailNocturneOp55N1],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 5,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("progNocturneOp55N1"), autoGainGig: false },
      ),
  },

  // ── Program: Synapse Burnout (Retail) ────────────────────────────────────
  {
    id: "progSynapseBurnout",
    group: "program-power",
    label: "Synapse Burnout · friendly Unit power buff",
    description:
      "P1 plays Synapse Burnout and picks its friendly Unit; face-up Legends scale the fighting power bonus.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailSynapseBurnout],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [{ card: c.theHeistRetailStarterDeckVCorporateExile, faceDown: false }],
          eddies: 3,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("progSynapseBurnout"), autoGainGig: false },
      ),
  },

  // ── Program: Towerfall (Retail) ──────────────────────────────────────────
  {
    id: "progTowerfall",
    group: "program-choose-effect",
    label: "Towerfall · less Street Cred unlocks both effects",
    description:
      "P1 holds Towerfall with 1 Street Cred against the rival's 7, so both effects apply: rival Units get -5 power, then power-0 rival Units bottom-deck.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailTowerfall],
          field: [{ card: c.welcomeToNightCityRetailSecondhandBombus, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 8,
          gigArea: [{ dieType: "d4", faceValue: 1 }],
        },
        {
          field: [
            { card: c.welcomeToNightCityRetailCorpoSecurity, spent: false },
            { card: c.embracingPowerRetailStarterDeckMinotaur, spent: false },
          ],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 5,
          gigArea: [
            { dieType: "d6", faceValue: 3 },
            { dieType: "d8", faceValue: 4 },
          ],
        },
        { seed: scenarioSeed("progTowerfall"), autoGainGig: false },
      ),
  },

  // ── Program: We Gotta Live Together (Retail) ─────────────────────────────
  {
    id: "progWeGottaLiveTogether",
    group: "program-free-play",
    label: "We Gotta Live Together · free-play Units from trash",
    description:
      "P1 plays We Gotta Live Together with two cheap Units in the trash, exercising the free-play-from-trash choices.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailWeGottaLiveTogether],
          trash: [c.welcomeToNightCityRetailCorpoSecurity, c.welcomeToNightCityRetailFieldOperator],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 12,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [],
        },
        { seed: scenarioSeed("progWeGottaLiveTogether"), autoGainGig: false },
      ),
  },

  // ── Program: Safety Override (Retail) ────────────────────────────────────
  {
    id: "progSafetyOverride",
    group: "program-spend",
    label: "Safety Override · next friendly fight loss defeats the rival Unit",
    description:
      "P1 plays Safety Override with ready Units on both fields, arming the fight-loss defeat trigger.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailSafetyOverride],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 4,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("progSafetyOverride"), autoGainGig: false },
      ),
  },

  // ── Program: Wild in the Streets (Retail) ────────────────────────────────
  {
    id: "progWildInTheStreets",
    group: "program-spend",
    label: "Wild in the Streets · defeat a spent rival Unit",
    description:
      "P1 plays Wild in the Streets with a spent rival Unit on the field, exercising the defeat-target choice from hand.",
    build: () =>
      CyberpunkTestEngine.createWithFixture(
        {
          hand: [c.welcomeToNightCityRetailWildInTheStreets],
          field: [{ card: c.welcomeToNightCityRetailSwordwiseHuscle, spent: false }],
          legendArea: [c.theHeistRetailStarterDeckVCorporateExile],
          eddies: 7,
          gigArea: [{ dieType: "d4", faceValue: 2 }],
        },
        {
          field: [{ card: c.welcomeToNightCityRetailCorpoSecurity, spent: true }],
          legendArea: [c.theHeistRetailStarterDeckJackieWellesPourOneOutForMe],
          eddies: 3,
          gigArea: [{ dieType: "d6", faceValue: 3 }],
        },
        { seed: scenarioSeed("progWildInTheStreets"), autoGainGig: false },
      ),
  },
];
