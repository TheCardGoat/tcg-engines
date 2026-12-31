import type { AuthoredBotLabDeckSpec } from "@tcg/cyberpunk-utils";
import {
  authoredBotLabDeckSpecs,
  resolveAuthoredBotLabDeck,
  validateDeck,
  type ResolvedAuthoredBotLabDeck,
} from "@tcg/cyberpunk-utils";
import type { CardCatalog, DeckList } from "@tcg/cyberpunk-engine";
import type { CardDefinition } from "@tcg/cyberpunk-types";

/**
 * The three named lists used for the first OpenSpiel training/tests, transcribed
 * from the user-supplied tournament lists. Kept in the bridge tool (not the
 * shared practice catalog) so publishing them stays a training-infra decision.
 *
 * Card names use catalog display names (`Name: Subtitle`); legends sit outside
 * the 40-card main deck. Each list validates against `validateDeck` with the
 * real catalog: exactly 3 legends, 40-card main deck, ≤3 copies per card, and
 * every main-deck color inside the legends' RAM budget — which is what the
 * "4X/2Y" titles encode (e.g. 4 Yellow + 2 Red RAM).
 */
export const cyberpunkBridgeDeckSpecs = [
  {
    id: "openspiel-4y2r-smasher-tempo",
    title: "4 Yellow / 2 Red — Smasher tempo",
    legends: [
      "Adam Smasher: Ender of Legends",
      "River Ward: Detective on the Hunt",
      "Viktor Vektor: Sit Down and Relax",
    ],
    mainDeck: {
      "6th Street Recruits": 2,
      "Augmented Negotiators": 1,
      "Dexter DeShawn: One Last Chance": 1,
      "Johnny Silverhand: Never Stop Fighting": 3,
      "MaxTac Suppression Team": 1,
      "Meredith Stout: Stone Cold Corpo": 2,
      "Rockn' Rockerboy": 1,
      "Secondhand Bombus": 2,
      "Sketchy Ripper": 2,
      "Adrenaline Converter": 3,
      "Gorilla Arms": 1,
      "Mandibular Upgrade": 2,
      "Mantis Blades": 3,
      "Satori: Sword of Saburo": 3,
      "Zetatech Faceplate": 3,
      "Bootleg Black Sapphire Show": 3,
      Detonate: 2,
      "Live with the Aftermath": 3,
      "Over the Edge": 1,
      "Safety Override": 1,
    },
  },
  {
    id: "openspiel-4b2g-towerfall-control",
    title: "4 Blue / 2 Green — Towerfall control",
    legends: [
      "Alt Cunningham: Soulkiller Architect",
      "Hanako Arasaka: Daughter of the Emperor",
      "Jackie Welles: Pour One Out For Me",
    ],
    mainDeck: {
      "Jacked-In Voodoo Boy": 3,
      "Lizzy Wizzy: Delicate Weapon": 2,
      "Maman Brigitte: Spirit of Death": 2,
      "Pepe Najarro: Working Doubles": 2,
      "Placide: Voodoo Sentinel": 1,
      "Psycho Squad": 1,
      "Valentino Street Racer": 1,
      "Riot Shield": 1,
      "Chrome Reverie": 3,
      "Floor It": 1,
      "Les Élémens": 3,
      "Memory Relapse": 1,
      "Nocturne OP55 N1": 3,
      "Peace Offering": 3,
      "Pyramid Song": 3,
      "Take Control": 1,
      "Three Mouths, One Desire": 3,
      Towerfall: 3,
      "Trust No One": 3,
    },
  },
  {
    id: "openspiel-4r2g-smasher-steel-dragon",
    title: "4 Red / 2 Green — Smasher Steel Dragon",
    legends: ["Adam Smasher: Ender of Legends", "Padre: Man of the Cross", "V: Streetkid"],
    mainDeck: {
      "6th Street Recruits": 2,
      "Animals Wrecker": 2,
      "Field Operator": 1,
      "Maelstrom Zealots": 1,
      "MaxTac AV": 1,
      "Meredith Stout: Stone Cold Corpo": 2,
      "Pepe Najarro: Working Doubles": 3,
      "Valentino Street Racer": 1,
      "Yorinobu Arasaka: Steel Dragon": 3,
      "Mantis Blades": 3,
      "Riot Shield": 1,
      "Satori: Sword of Saburo": 3,
      "Bonnie and Clyde": 2,
      "Carnage at the Colosseum": 3,
      Detonate: 2,
      "Industrial Assembly": 2,
      "Memory Relapse": 3,
      "Over the Edge": 1,
      "Peace Offering": 2,
      "Synapse Burnout": 2,
    },
  },
] as const satisfies readonly AuthoredBotLabDeckSpec[];

export type CyberpunkBridgeDeckId = (typeof cyberpunkBridgeDeckSpecs)[number]["id"];

/**
 * Every deck a request may name by id: the three bridge lists and the shared
 * authored bot-lab pool. The pool's three `meta-*` lists repeat the bridge
 * lists, so a training or evaluation pool names each deck once.
 */
export const namedDeckSpecs: readonly AuthoredBotLabDeckSpec[] = [
  ...cyberpunkBridgeDeckSpecs,
  ...authoredBotLabDeckSpecs,
];

const resolveCache = new Map<string, ResolvedAuthoredBotLabDeck>();

/** The named deck that an id, or an exact title, refers to. */
export function findNamedDeck(name: string): AuthoredBotLabDeckSpec {
  const spec = namedDeckSpecs.find((candidate) => candidate.id === name || candidate.title === name);
  if (!spec) {
    throw new Error(`Unknown deck "${name}"; available: ${namedDeckSpecs.map((d) => d.id).join(", ")}`);
  }
  return spec;
}

/** Resolve a named deck against the structured catalog (memoized). */
export function resolveNamedDeck(id: string): ResolvedAuthoredBotLabDeck {
  const cached = resolveCache.get(id);
  if (cached) return cached;
  const resolved = resolveAuthoredBotLabDeck(findNamedDeck(id));
  resolveCache.set(id, resolved);
  return resolved;
}

/** DeckList with slugs for one seat, ready for `createMatchState`. */
export function namedDeckList(name: string, playerId: string): DeckList {
  const resolved = resolveNamedDeck(findNamedDeck(name).id);
  return {
    playerId,
    playerName: `Player ${playerId}`,
    legends: resolved.legends.map((card) => card.slug),
    mainDeck: resolved.mainDeck.map((card) => card.slug),
  };
}

/** Validate a slug-based DeckList against the catalog (throws on any issue). */
export function assertDeckLegal(deck: DeckList, catalog: CardCatalog): void {
  const lookup = (slug: string): CardDefinition => {
    const card = catalog.get(slug);
    if (!card) throw new Error(`Unknown card id "${slug}" in deck ${deck.playerId}`);
    return card;
  };
  const issues = validateDeck(deck.legends.map(lookup), deck.mainDeck.map(lookup));
  if (issues.length) {
    throw new Error(
      `Deck ${deck.playerId} invalid: ${issues.map((issue) => issue.message).join("; ")}`,
    );
  }
}
