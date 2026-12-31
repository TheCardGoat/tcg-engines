import { describe, expect, it } from "vitest";
import { getFleshAndBloodCard } from "@tcg/flesh-and-blood-cards/catalog";
import { dashDatabase } from "../../cards/src/cards/heroes/dash-database.ts";
import { unstablePlasmaPistol } from "../../cards/src/cards/weapons/unstable-plasma-pistol.ts";
import { recklessSwingBlue } from "../../cards/src/cards/defense-reactions/reckless-swing.ts";
import { rhinar } from "../../cards/src/cards/heroes/rhinar.ts";
import { minGenius } from "../../cards/src/cards/heroes/min-genius.ts";
import { aetherFlare } from "../../cards/src/cards/actions/aether-flare.ts";
import { crucibleOfAetherweave } from "../../cards/src/cards/weapons/crucible-of-aetherweave.ts";
import { stormStriders } from "../../cards/src/cards/equipment/storm-striders.ts";
import { bondsOfAncestry } from "../../cards/src/cards/actions/bonds-of-ancestry.ts";
import { deadwoodDirge } from "../../cards/src/cards/actions/deadwood-dirge.ts";
import { countYourBlessings } from "../../cards/src/cards/instants/count-your-blessings.ts";
import { openTheFloodGates } from "../../cards/src/cards/actions/open-the-flood-gates.ts";
import { electromagneticSomersault } from "../../cards/src/cards/instants/electromagnetic-somersault.ts";
import { sinkBelow } from "../../cards/src/cards/defense-reactions/sink-below.ts";
import { katsuTheWanderer } from "../../cards/src/cards/heroes/katsu-the-wanderer.ts";
import { absorbInAether } from "../../cards/src/cards/defense-reactions/absorb-in-aether.ts";
import { entwineLightning } from "../../cards/src/cards/actions/entwine-lightning.ts";
import { orbWeaverSpinneret } from "../../cards/src/cards/actions/orb-weaver-spinneret.ts";
import { traverseTheUniverse } from "../../cards/src/cards/equipment/traverse-the-universe.ts";
import { kano } from "../../cards/src/cards/heroes/kano.ts";
import { dashIO } from "../../cards/src/cards/heroes/dash-i-o.ts";
import { dorintheaIronsong } from "../../cards/src/cards/heroes/dorinthea-ironsong.ts";
import { serBoltynBreakerOfDawn } from "../../cards/src/cards/heroes/ser-boltyn-breaker-of-dawn.ts";
import { shiyanaDiamondGemini } from "../../cards/src/cards/heroes/shiyana-diamond-gemini.ts";
import { puffinHightail } from "../../cards/src/cards/heroes/puffin-hightail.ts";
import { riptideLurkerOfTheDeep } from "../../cards/src/cards/heroes/riptide-lurker-of-the-deep.ts";
import { azaleaAceInTheHole } from "../../cards/src/cards/heroes/azalea-ace-in-the-hole.ts";
import { bravoShowstopper } from "../../cards/src/cards/heroes/bravo-showstopper.ts";
import { iraCrimsonHaze } from "../../cards/src/cards/heroes/ira-crimson-haze.ts";
import { sparkOfGeniusYellow } from "../../cards/src/cards/actions/spark-of-genius.ts";
import { steelbladeSupremacyRed } from "../../cards/src/cards/actions/steelblade-supremacy.ts";
import { luminaAscensionYellow } from "../../cards/src/cards/actions/lumina-ascension.ts";
import { copperCogBlue } from "../../cards/src/cards/actions/copper-cog.ts";
import { cripplingCrushRed } from "../../cards/src/cards/actions/crippling-crush.ts";
import { deathmatchArena } from "../../cards/src/cards/actions/deathmatch-arena.ts";
import { pollyCranka } from "../../cards/src/cards/companions/polly-cranka.ts";
import { adaptiveAlphaMold } from "../../cards/src/cards/equipment/adaptive-alpha-mold.ts";
import { driftwoodQuiver } from "../../cards/src/cards/equipment/driftwood-quiver.ts";
import { quiverOfAbyssalDepths } from "../../cards/src/cards/equipment/quiver-of-abyssal-depths.ts";
import { steelbraidBuckler } from "../../cards/src/cards/equipment/steelbraid-buckler.ts";
import { fyendalSSpringTunic } from "../../cards/src/cards/equipment/fyendal-s-spring-tunic.ts";
import { deathDealer } from "../../cards/src/cards/weapons/death-dealer.ts";
import { anothos } from "../../cards/src/cards/weapons/anothos.ts";
import { hanabiBlaster } from "../../cards/src/cards/weapons/hanabi-blaster.ts";
import { gavelOfNaturalOrder } from "../../cards/src/cards/weapons/gavel-of-natural-order.ts";
import { brutusSummaRudis } from "../../cards/src/cards/heroes/brutus-summa-rudis.ts";
import { createFabValidationCard } from "./deck-validation-card.ts";
import {
  fabHeroMatchesMoniker,
  validateFabDeckConstruction,
  type FabValidationCard,
  type FabValidationSelection,
} from "./deck-validation.ts";
import type { FabCardDefinitionInput } from "./cards.ts";

// Owns the public deck-validation contract, using unmodified authored cards.
function card(definition: FabCardDefinitionInput): FabValidationCard {
  const projected = createFabValidationCard(definition);
  const metadata = getFleshAndBloodCard(projected.canonicalId);
  if (!metadata) throw new Error(`Missing catalog card ${projected.canonicalId}`);
  return createFabValidationCard(definition, metadata);
}
function selection(
  hero: FabCardDefinitionInput,
  pool: readonly FabCardDefinitionInput[],
  equipment: readonly (readonly [
    keyof FabValidationSelection["equipment"],
    FabCardDefinitionInput,
  ])[] = [],
) {
  const heroCard = card(hero);
  const entries = pool.map((definition) => ({
    canonicalId: card(definition).canonicalId,
    quantity: 1,
  }));
  const cards = Object.fromEntries(
    [heroCard, ...pool.map(card)].map((value) => [value.canonicalId, value]),
  );
  return validateFabDeckConstruction({
    mode: "selection",
    format: "ll",
    heroId: heroCard.canonicalId,
    entries,
    cards,
    relaxDeckSize: true,
    selection: {
      deck: [],
      equipment: Object.fromEntries(
        equipment.map(([slot, definition]) => [slot, card(definition).canonicalId]),
      ),
    },
  });
}
describe("FAB unified deck validation", () => {
  it.each([1, 2, 3])(
    "applies a format restriction independently of Legendary: %i copies",
    (quantity) => {
      const hero = card(bravoShowstopper),
        crush = card(cripplingCrushRed);
      for (const format of ["cc", "ll"] as const) {
        const result = validateFabDeckConstruction({
          mode: "registered",
          format,
          heroId: hero.canonicalId,
          cards: { [hero.canonicalId]: hero, [crush.canonicalId]: crush },
          entries: [{ canonicalId: crush.canonicalId, quantity }],
        });
        expect(result.issues.some((issue) => issue.code === "copy_limit")).toBe(
          format === "ll" && quantity > 1,
        );
        expect(result.issues.some((issue) => issue.code === "legendary")).toBe(false);
      }
    },
  );
  it.each([
    [dashIO, sparkOfGeniusYellow],
    [dorintheaIronsong, steelbladeSupremacyRed],
    [serBoltynBreakerOfDawn, luminaAscensionYellow],
    [shiyanaDiamondGemini, sparkOfGeniusYellow],
  ])("accepts matching monikers and Shiyana's explicit exception", (hero, specialization) => {
    expect(selection(hero, [specialization]).issues).toEqual([]);
  });
  it("rejects another hero's specialization", () => {
    expect(
      selection(dashIO, [steelbladeSupremacyRed]).issues.some(
        (issue) => issue.code === "specialization",
      ),
    ).toBe(true);
  });
  it("does not confuse a substring with a moniker", () => {
    expect(fabHeroMatchesMoniker(["Dash I/O"], "Ash")).toBe(false);
    expect(fabHeroMatchesMoniker(["Data Doll MKII"], "Data Doll")).toBe(true);
  });
  it("accepts a bow and quiver in either selection order", () => {
    for (const equipment of [
      [
        ["weapon1", deathDealer],
        ["weapon2", driftwoodQuiver],
      ],
      [
        ["weapon1", driftwoodQuiver],
        ["weapon2", deathDealer],
      ],
    ] as const)
      expect(
        selection(riptideLurkerOfTheDeep, [deathDealer, driftwoodQuiver], equipment).valid,
      ).toBe(true);
  });
  it("rejects a two-handed weapon plus an ordinary off-hand", () => {
    expect(
      selection(
        bravoShowstopper,
        [anothos, steelbraidBuckler],
        [
          ["weapon1", anothos],
          ["weapon2", steelbraidBuckler],
        ],
      ).issues.some((issue) => issue.code === "weapon-combination"),
    ).toBe(true);
  });
  it("rejects two quivers", () => {
    expect(
      selection(
        riptideLurkerOfTheDeep,
        [driftwoodQuiver, quiverOfAbyssalDepths],
        [
          ["weapon1", driftwoodQuiver],
          ["weapon2", quiverOfAbyssalDepths],
        ],
      ).issues.some((issue) => issue.code === "weapon-combination"),
    ).toBe(true);
  });
  it("rejects two off-hands", () => {
    expect(
      selection(
        bravoShowstopper,
        [steelbraidBuckler, steelbraidBuckler],
        [
          ["weapon1", steelbraidBuckler],
          ["weapon2", steelbraidBuckler],
        ],
      ).issues.some((issue) => issue.code === "weapon-combination"),
    ).toBe(true);
  });
  it("does not extend the quiver exception to a non-bow", () => {
    expect(
      selection(
        bravoShowstopper,
        [anothos, quiverOfAbyssalDepths],
        [
          ["weapon1", anothos],
          ["weapon2", quiverOfAbyssalDepths],
        ],
      ).issues.some((issue) => issue.code === "weapon-combination"),
    ).toBe(true);
  });
  it("checks Pairs on simultaneous equipment selection, not mere pool membership", () => {
    const pool = [gavelOfNaturalOrder, steelbraidBuckler];
    const alone = selection(brutusSummaRudis, pool, [["weapon1", gavelOfNaturalOrder]]);
    expect(alone.issues.some((issue) => issue.code === "pairs")).toBe(true);
    const paired = selection(brutusSummaRudis, pool, [
      ["weapon1", gavelOfNaturalOrder],
      ["weapon2", steelbraidBuckler],
    ]);
    expect(paired.issues.some((issue) => issue.code === "pairs")).toBe(false);
  });
  it("honors Perched alongside a non-bow two-hander", () => {
    expect(
      selection(
        puffinHightail,
        [hanabiBlaster, pollyCranka],
        [
          ["weapon1", hanabiBlaster],
          ["weapon2", pollyCranka],
        ],
      ).valid,
    ).toBe(true);
  });
  it("rejects a companion with the wrong hero metatype, including in inventory", () => {
    expect(
      selection(dashIO, [pollyCranka]).issues.some((issue) => issue.code === "hero-metatype"),
    ).toBe(true);
  });
  it.each(["head", "chest", "arms", "legs"] as const)("allows Modular in %s", (slot) => {
    expect(selection(dashIO, [adaptiveAlphaMold], [[slot, adaptiveAlphaMold]]).valid).toBe(true);
  });
  it("does not allow Modular in a weapon zone", () => {
    expect(
      selection(dashIO, [adaptiveAlphaMold], [["weapon1", adaptiveAlphaMold]]).issues.some(
        (issue) => issue.code === "wrong-equipment-slot",
      ),
    ).toBe(true);
  });
  it.each([1, 2])("counts Legendary across all registered entries: %i copies", (quantity) => {
    const hero = card(bravoShowstopper),
      legendary = card(deathmatchArena);
    const result = validateFabDeckConstruction({
      mode: "registered",
      format: "cc",
      heroId: hero.canonicalId,
      cards: { [hero.canonicalId]: hero, [legendary.canonicalId]: legendary },
      entries: Array.from({ length: quantity }, () => ({
        canonicalId: legendary.canonicalId,
        quantity: 1,
      })),
    });
    expect(result.issues.some((issue) => issue.code === "legendary")).toBe(quantity === 2);
  });
  it("does not treat Legendary rarity as the keyword", () => {
    const hero = card(bravoShowstopper),
      tunic = card(fyendalSSpringTunic);
    expect(tunic.rarities).toContain("L");
    const result = validateFabDeckConstruction({
      mode: "registered",
      format: "cc",
      heroId: hero.canonicalId,
      cards: { [hero.canonicalId]: hero, [tunic.canonicalId]: tunic },
      entries: [{ canonicalId: tunic.canonicalId, quantity: 2 }],
    });
    expect(
      result.issues.filter((issue) => issue.code === "legendary" || issue.code === "copy_limit"),
    ).toEqual([]);
  });
  it("accepts a complete 60-card Unlimited pool but rejects an undersized pool", () => {
    const hero = card(dashIO),
      cog = card(copperCogBlue);
    for (const quantity of [59, 60]) {
      const result = validateFabDeckConstruction({
        mode: "registered",
        format: "cc",
        heroId: hero.canonicalId,
        cards: { [hero.canonicalId]: hero, [cog.canonicalId]: cog },
        entries: [{ canonicalId: cog.canonicalId, quantity }],
      });
      expect(
        result.issues.filter((issue) => issue.code !== "format_legal").map((issue) => issue.code),
      ).toEqual(quantity === 59 ? ["cc_minimum"] : []);
    }
  });
  it("applies the October bans independently of class, pitch and Living Legend status", () => {
    const cards = [
      traverseTheUniverse,
      ...Object.values(entwineLightning.cards),
      ...Object.values(orbWeaverSpinneret.cards),
    ].map(card);
    const hero = card(bravoShowstopper);
    for (const format of ["cc", "ll"] as const) {
      // Only check the format list here. The hero, talent and pool-size
      // checks are independent of whether a card is on the banned list.
      const result = validateFabDeckConstruction({
        mode: "registered",
        format,
        heroId: hero.canonicalId,
        cards: Object.fromEntries([hero, ...cards].map((c) => [c.canonicalId, c])),
        entries: cards.map(({ canonicalId }) => ({ canonicalId, quantity: 1 })),
      });
      expect(
        result.issues
          .filter((issue) => issue.code === "format_legal")
          .map((issue) => issue.canonicalId),
      ).toEqual(format === "cc" ? [card(traverseTheUniverse).canonicalId] : []);
    }
  });

  it("permits each pitch of Absorb in Aether in Silver Age", () => {
    const hero = card(kano);
    const reactions = Object.values(absorbInAether.cards).map(card);
    expect(reactions).toHaveLength(3);
    const result = validateFabDeckConstruction({
      mode: "registered",
      format: "silverAge",
      heroId: hero.canonicalId,
      cards: Object.fromEntries([hero, ...reactions].map((c) => [c.canonicalId, c])),
      entries: reactions.map(({ canonicalId }) => ({ canonicalId, quantity: 1 })),
    });
    expect(result.issues.map((issue) => issue.code)).toEqual(["cc_minimum"]);
  });

  it("allows returning Blitz heroes, weapons and spells but keeps singleton and age checks", () => {
    const spells = Object.values(aetherFlare.cards).map(card);
    const pool = [card(crucibleOfAetherweave), card(stormStriders), ...spells];
    const register = (hero: FabValidationCard, repeat = false) =>
      validateFabDeckConstruction({
        mode: "registered",
        format: "blitz",
        heroId: hero.canonicalId,
        cards: Object.fromEntries([hero, ...pool].map((c) => [c.canonicalId, c])),
        entries: pool.map(({ canonicalId }) => ({
          canonicalId,
          quantity: repeat && canonicalId === spells[0]?.canonicalId ? 2 : 1,
        })),
      }).issues.map((issue) => issue.code);
    expect(spells).toHaveLength(3);
    expect(register(card(kano))).toEqual(["cc_minimum"]);
    expect(register(card(kano), true)).toEqual(["copy_limit", "cc_minimum"]);
    expect(register(card(bravoShowstopper))).toContain("blitz_young_hero");
  });

  it("counts a restricted Living Legend name across pitches and leaves ordinary colors distinct", () => {
    const hero = card(katsuTheWanderer);
    const copies = (pool: FabValidationCard[], format: "cc" | "ll") =>
      validateFabDeckConstruction({
        mode: "registered",
        format,
        heroId: hero.canonicalId,
        cards: Object.fromEntries([hero, ...pool].map((c) => [c.canonicalId, c])),
        entries: pool.map(({ canonicalId }) => ({ canonicalId, quantity: 1 })),
      }).issues.filter((issue) => issue.code === "copy_limit");

    for (const family of [
      bondsOfAncestry,
      countYourBlessings,
      deadwoodDirge,
      electromagneticSomersault,
      openTheFloodGates,
    ]) {
      const colors = Object.values(family.cards).map(card);
      expect(colors).toHaveLength(3);
      for (const color of colors) expect(copies([color], "ll")).toEqual([]);
      expect(copies(colors.slice(0, 2), "ll"), colors[0]?.name).toHaveLength(1);
      expect(copies(colors, "cc")).toEqual([]);
    }
    expect(copies(Object.values(sinkBelow.cards).map(card), "ll")).toEqual([]);
  });

  it("rotates Living Legend heroes and signature weapons out of the format that flagged them", () => {
    const azalea = card(azaleaAceInTheHole);
    const dealer = card(deathDealer);
    const dash = card(dashIO);
    const ira = card(iraCrimsonHaze);

    expect(azalea.legalFormats).toContain("ll");
    expect(azalea.legalFormats).not.toContain("cc");
    expect(dealer.legalFormats).toContain("ll");
    expect(dealer.legalFormats).not.toContain("cc");
    expect(dash.legalFormats).toContain("ll");
    expect(dash.legalFormats).not.toContain("cc");
    expect(ira.legalFormats).toContain("blitz");

    const classic = validateFabDeckConstruction({
      mode: "registered",
      format: "cc",
      heroId: azalea.canonicalId,
      cards: { [azalea.canonicalId]: azalea, [dealer.canonicalId]: dealer },
      entries: [{ canonicalId: dealer.canonicalId, quantity: 1 }],
    });
    const rejected = classic.issues
      .filter((issue) => issue.code === "format_legal")
      .map((issue) => issue.canonicalId);
    expect(rejected).toHaveLength(2);
    expect(rejected).toEqual(expect.arrayContaining([azalea.canonicalId, dealer.canonicalId]));

    const livingLegend = validateFabDeckConstruction({
      mode: "registered",
      format: "ll",
      heroId: azalea.canonicalId,
      cards: { [azalea.canonicalId]: azalea, [dealer.canonicalId]: dealer },
      entries: [{ canonicalId: dealer.canonicalId, quantity: 1 }],
    });
    expect(livingLegend.issues.some((issue) => issue.code === "format_legal")).toBe(false);

    const bravo = card(bravoShowstopper);
    const currentClassic = validateFabDeckConstruction({
      mode: "registered",
      format: "cc",
      heroId: bravo.canonicalId,
      cards: { [bravo.canonicalId]: bravo },
      entries: [],
    });
    expect(currentClassic.issues.some((issue) => issue.code === "format_legal")).toBe(false);
  });
  it("accepts an older Basic printing marked T for a young Silver Age hero", () => {
    const hero = card(dashDatabase);
    const cog = card(copperCogBlue);
    expect(hero.rarities).toContain("T");
    expect(hero.rarities.filter((rarity) => ["B", "C", "R"].includes(rarity))).toEqual([]);
    const result = validateFabDeckConstruction({
      mode: "registered",
      format: "silverAge",
      heroId: hero.canonicalId,
      cards: { [hero.canonicalId]: hero, [cog.canonicalId]: cog },
      entries: [{ canonicalId: cog.canonicalId, quantity: 40 }],
    });
    expect(result.issues).toEqual([]);
  });

  it("keeps a Super Rare outside Silver Age and preserves an existing Brute reprint", () => {
    const hero = card(rhinar);
    const reaction = card(recklessSwingBlue);
    const result = validateFabDeckConstruction({
      mode: "registered",
      format: "silverAge",
      heroId: hero.canonicalId,
      cards: { [hero.canonicalId]: hero, [reaction.canonicalId]: reaction },
      entries: [{ canonicalId: reaction.canonicalId, quantity: 1 }],
    });
    expect(result.issues.filter((issue) => issue.canonicalId === hero.canonicalId)).toEqual([]);
    expect(
      result.issues
        .filter((issue) => issue.canonicalId === reaction.canonicalId)
        .map((issue) => issue.code),
    ).toEqual(["format_legal", "silver_age_rarity"]);
  });

  it("rejects registration of Min and her weapon while their first product is in preview", () => {
    const hero = card(minGenius);
    const weapon = card(unstablePlasmaPistol);
    const result = validateFabDeckConstruction({
      mode: "registered",
      format: "cc",
      heroId: hero.canonicalId,
      cards: { [hero.canonicalId]: hero, [weapon.canonicalId]: weapon },
      entries: [{ canonicalId: weapon.canonicalId, quantity: 1 }],
    });
    expect(
      result.issues
        .filter((issue) => issue.code === "format_legal")
        .map((issue) => issue.canonicalId),
    ).toEqual([hero.canonicalId, weapon.canonicalId]);
  });

  it("checks hero age and rarity through the same format entrypoint", () => {
    const hero = card(dashIO),
      cog = card(copperCogBlue);
    const result = validateFabDeckConstruction({
      mode: "registered",
      format: "silverAge",
      heroId: hero.canonicalId,
      cards: { [hero.canonicalId]: hero, [cog.canonicalId]: cog },
      entries: [{ canonicalId: cog.canonicalId, quantity: 40 }],
    });
    expect(result.issues.some((issue) => issue.code === "blitz_young_hero")).toBe(true);
  });
});
