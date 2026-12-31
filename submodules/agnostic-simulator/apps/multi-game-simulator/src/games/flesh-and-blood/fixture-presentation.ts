import type { FabPresentationDefinition } from "./cardArt";
import { isFabFixtureArtPlaceholder } from "./fixture-art-placeholders";

/** Pin synthetic fixture IDs to reviewed card identities even when display names coincide. */
const FIXTURE_PRESENTATION_REFERENCES: Readonly<Record<string, string>> = {
  "viz-blue-action": "cQD9DmppBQNGqb9CdqCRc", // Nimblism, blue
  "fixture-victor-goldmane": "fc8jMwTprwnhRbPKDmF9J", // Victor Goldmane, High and Mighty
  "fixture-titans-fist": "cTRhTc7kkHWQrwpRgtrM9", // Titan's Fist
  "fixture-aurum-aegis": "qMpdhqQqktTKQHcQJ8f6B", // Aurum Aegis
  "fixture-tectonic-plating": "TN6DmN7GK9DtMKd9pnmwF", // Tectonic Plating
  "fixture-crater-fist": "DbpdPtLqk9zqfp6bdQTP6", // Crater Fist
  "fixture-craterhoof": "8LDQbNHPK7NC9Lg8phzrk", // Craterhoof
  "fixture-azalea-ace-in-the-hole": "PTFnJCdhWD9cFgMMNPqQj", // Azalea, Ace in the Hole
  "fixture-death-dealer": "Nnmtz6GrR6MWMcptb6wD7", // Death Dealer
  "fixture-new-horizon": "BqJ76BGQWgFpPddRMQrQc", // New Horizon
  "fixture-trench-of-sunken-treasure": "rmTKDcDNJrDFRMdKrRmdH", // Trench of Sunken Treasure
  "fixture-bulls-eye-bracers": "FLfrm7mBczWhFLBTKmBgJ", // Bull's Eye Bracers
  "fixture-perch-grapplers": "8CLhBWj6dbMgg9gfPCQjH", // Perch Grapplers
  "fixture-red-in-the-ledger": "FLHmj9MjCgFPBzgFGKRFW", // Red in the Ledger, red
  "fixture-searing-shot": "GWJzpmmcLCPm6bbfM8zR9", // Searing Shot, red
  "viz-herald": "QD7K9HmH9g9CLWRPcz87n", // Herald of Triumph, red
  "viz-hyper-driver": "FwwCqJKcNDNMjJn9mTCgg", // Hyper Driver, token
  "viz-hero-dorinthea": "Djhg6DMpCpFHD9rcPNFrN", // Dorinthea Ironsong
  "viz-hero-melody": "npDPz98H6BnJGDzHBmdGk", // Melody, Sing-along
  "viz-hero-zyggy": "pnwGDgknLbHc96Ghg8f67", // Zyggy Starlight
  // Hero-special fixtures. Load these by ID so an unrelated card with the same name cannot change the image.
  "viz-aether-ashwing": "pLwDDWbJgbKkQCpzDrc7Q", // Aether Ashwing
  "viz-arrow": "FLHmj9MjCgFPBzgFGKRFW", // Red in the Ledger
  "viz-ash": "G6CnbFqjfGgKqqqmnCbMh", // Ash
  "viz-azvolai": "wBNMRCQPNBjPcfJwgrf9j", // Azvolai
  "viz-blood-debt-attack": "wHLwWJFBzB7DwgjKqzcq7", // Shadow of Blasmophet
  "viz-bow": "Nnmtz6GrR6MWMcptb6wD7", // Death Dealer
  "viz-cintari-sellsword": "CcGMKpDNfnzz8mKDqmqnc", // Cintari Sellsword
  "viz-combo": "pGDD7t8RQzK7gdJkjdhdQ", // Hundred Winds
  "viz-confidence": "WBFjTCfmbwHCr8WNmz8RQ", // Confidence
  "viz-copper": "gzDGmdfm6gHWctgrcgfKf", // Copper
  "viz-corrupted-corpse": "qmC78MP6bjTHcDChc6RMJ", // Corrupted Corpse
  "viz-cracked-bauble": "Dbhn6rRcrbdRnKbqdPdwh", // Cracked Bauble
  "viz-crouching-tiger": "fw9LtHDQTMHgTrdcK9gP6", // Crouching Tiger
  "viz-dawnblade": "NDjHqNJrckK6pjK7LwfMW", // Dawnblade
  "viz-embodiment-earth": "jrcdWNnMQCtrjQqKjd9Fw", // Embodiment of Earth
  "viz-embodiment-lightning": "QBwTWNc9FMGQfwHRTTdHj", // Embodiment of Lightning
  "viz-equip-arms": "gGmbgrQrzhKpFdtcRTF9h", // Snapdragon Scalers
  "viz-fealty": "n9FtLHDg97rfrTNJDMBG6", // Fealty
  "viz-figment-tenacity": "9FTLChcm8Jkpnhmhh8CPK", // Metis, Archangel of Tenacity
  "viz-figment-triumph": "zcGjRmHTgMkN7Fwzhkkp6", // Figment of Triumph
  "viz-frostbite": "GHG6KkBzPkHDnMf7hL7K7", // Frostbite
  "viz-gate": "JtkWt6Kzpgz9qpPLPp8Ff", // Gate to i'Arathael
  "viz-gold": "8qdmprPg7kckn8ktMTKQh", // Gold
  "viz-golden-cog": "H6nDPCh7gTgWLfzGdhHB7", // Golden Cog
  "viz-goldkiss-rum": "9KpmmRGnpbdND9Q8GJnT6", // Goldkiss Rum
  "viz-hero-arakni-chaos": "rzm9GQbbBrrDzLQRcB6kK", // Arakni, Marionette
  "viz-hero-arakni-huntsman": "CKtFCgnGdwMDBh7dzDqqz", // Arakni, Huntsman
  "viz-hero-arakni-stealth": "jkwfjdcDbhRnDrPWDnwT9", // Arakni, Solitary Confinement
  "viz-hero-aurora-classic": "mHBtPppktRTkWpnf69dHj", // Aurora, Shooting Star
  "viz-hero-aurora-flow": "WDhGzj9m8MWhkkfRMB7Jg", // Aurora, Legacy of Tempest
  "viz-hero-azalea": "PTFnJCdhWD9cFgMMNPqQj", // Azalea, Ace in the Hole
  "viz-hero-baalghor": "FmWWpM8FLJCCzQLKBwwKk", // Baalghor, Omen of the End
  "viz-hero-betsy": "m7WjNjrtmfKdLfqPLWDHw", // Betsy, Skin in the Game
  "viz-hero-blaze": "hJdWJJWrBzNBBFz9BCJDw", // Blaze, Firemind
  "viz-hero-boltyn": "QrKGJL7bHCFKbr9N9MNpm", // Ser Boltyn, Breaker of Dawn
  "viz-hero-brevant": "jBtHRMcRntDhhGzKtzKFB", // Brevant, Civic Protector
  "viz-hero-briar": "cjDzkKdjNrGqL9tnDc7zd", // Briar, Warden of Thorns
  "viz-hero-chane": "MhBTRHCCft7RbrMmkwwGw", // Chane, Bound by Shadow
  "viz-hero-cindra": "HRtHpngjPbHNKCFMbJw7m", // Cindra, Dracai of Retribution
  "viz-hero-crix": "JzRH98DmhDN98PnGR8bcg", // Groundbreaker Crix
  "viz-hero-dash": "LkqQpr7QL8KpnqMh7dHpR", // Dash I/O
  "viz-hero-data-doll": "kbdzm8R7MHCpWC79RdTGH", // Data Doll MKII
  "viz-hero-dromai": "PrJkWBKNgtNdzhqhWLGFw", // Dromai, Ash Artist
  "viz-hero-enigma": "tJhRRN9kkMCnGQdQJ8TWg", // Enigma, Ledger of Ancestry
  "viz-hero-fai": "RjNJbgTJn7bJrjJHBdfC8", // Fai, Rising Rebellion
  "viz-hero-fang": "P9DWCqqTwtKLnhNzLHnnp", // Fang, Dracai of Blades
  "viz-hero-fightmaster-kox": "rd8gCbPjLCWcPLdqbMRWm", // Fightmaster Kox
  "viz-hero-florian": "hjMQGwKgDTh8LzFdnk8Rg", // Florian, Rotwood Harbinger
  "viz-hero-frankie": "qJdwq7GGjFb96CzLDqCdk", // Frankie, Make Ends Meat
  "viz-hero-genis": "Mqj9K8NgJ7LFBwMKWk6L7", // Genis Wotchuneed
  "viz-hero-gravy-bones": "wbjNnhBq6cMwDfwdtrkhn", // Gravy Bones, Shipwrecked Looter
  "viz-hero-hala": "FQFkLFgp9pJqdd8mQkJTQ", // Hala, Bladesaint of the Vow
  "viz-hero-iyslander": "8KRCDf6drqhFMKK7hJhbM", // Iyslander, Stormbind
  "viz-hero-jarl": "9QL68DDb9hCqhWWhgnQgR", // Jarl Vetreiði
  "viz-hero-kano": "kRPqHdCckKBKfRwjbfzNT", // Kano, Dracai of Aether
  "viz-hero-kassai-cintari": "wWmP8RJRq7MWk7kBh9q7w", // Kassai, Cintari Sellsword
  "viz-hero-kassai-golden": "ffKGNQcWnLkfQD7w66MRL", // Kassai of the Golden Sand
  "viz-hero-katsu": "nM8BHGHd9qLGTPgwtWzkJ", // Katsu, the Wanderer
  "viz-hero-kavdaen": "rgq8FqBMdhn9khbwjDK6Q", // Kavdaen, Trader of Skins
  "viz-hero-kayo-hvy": "qdLHRPTdGkw6TjpMjPTW7", // Kayo, Armed and Dangerous
  "viz-hero-kayo-runt": "NcQMQ79gb9P7CTMfWfBz8", // Kayo, Berserker Runt
  "viz-hero-kayo-sup": "fMDbBJHTPL7dcMMFNkCCm", // Kayo, Underhanded Cheat
  "viz-hero-levia": "KCwnGqDJtnmJfth7fn8Qq", // Levia, Shadowborn Abomination
  "viz-hero-lexi": "PFmgFK9dFr8q6PrpJFpPG", // Lexi, Livewire
  "viz-hero-librarian": "MkgbKjT77G7hCnBdpdqKH", // The Librarian, Magister of History
  "viz-hero-lyath": "MgKprw8PQjNKC7JDmppHh", // Lyath Goldmane, Vile Savant
  "viz-hero-malice": "cz8FPm7Rjjndfgb8jQBcT", // Malice, Domina of the Dead
  "viz-hero-marlynn": "rTNChdmHbjN7HPNJJLzCt", // Marlynn, Treasure Hunter
  "viz-hero-maxx": "tqBKqzRbFHWtBLQ7hhDgW", // Maxx 'The Hype' Nitro
  "viz-hero-nuu": "MghLPDjq8CfBJ8RzNc7Ft", // Nuu, Alluring Desire
  "viz-hero-olympia": "9JqrM7dbgfG87L6tPghrM", // Olympia, Prized Fighter
  "viz-hero-opponent": "NtLDgPBR7HqDqhDzJMHmk", // Bravo, Showstopper
  "viz-hero-oscilio-classic": "Bd8JQMtjbmwQ7W6GLt7KL", // Oscilio, Constella Intelligence
  "viz-hero-oscilio-flow": "nqbttmdCrgTbFBjJBzLtz", // Oscilio, Forked Continuum
  "viz-hero-pleiades": "JhgRJb6nfctWkndbzrgnj", // Pleiades, Superstar
  "viz-hero-prism-awakener": "jrQcdHwPDPTt8PWTdNLqk", // Prism, Awakener of Sol
  "viz-hero-prism-sculptor": "F7rQpTDjHFWPgQhcGg7RT", // Prism, Sculptor of Arc Light
  "viz-hero-puffin": "DghbPmFhwLkT9whJJjL9f", // Puffin, Hightail
  "viz-hero-reya": "KnwNm8LC9DNpT8wMzDnFn", // Reya, the Unyielding
  "viz-hero-rhinar": "wr9wBtTWwRrPrdhCRHCdN", // Rhinar, Reckless Rampage
  "viz-hero-riptide": "RNfgGmc8wHgBrmC6gkqBd", // Riptide, Lurker of the Deep
  "viz-hero-scurv": "gKgfQDwNnGH8GtfL9RkPG", // Scurv, Stowaway
  "viz-hero-squizzy": "czfMfgfthg6qKLtKBMQjD", // Squizzy & Floof
  "viz-hero-taylor": "PkD89rQPqTmdPjzH6GMhf", // Taylor
  "viz-hero-teklovossen": "ndKnMFtcDt8JmPFD6bfbk", // Teklovossen, Esteemed Magnate
  "viz-hero-terra": "JbQPwq8DkLpDdjHCP9www", // Terra
  "viz-hero-tuffnut": "wqmMJj8PqzNHg7Q7LMqTR", // Tuffnut, Bumbling Hulkster
  "viz-hero-uzuri": "rNhtnPWtDDBzBp7mNdQtT", // Uzuri, Switchblade
  "viz-hero-valda": "bjLbTMgMm6QRWBRrw8chQ", // Valda, Seismic Impact
  "viz-hero-victor": "fc8jMwTprwnhRbPKDmF9J", // Victor Goldmane, High and Mighty
  "viz-hero-viserai": "TKbRWjjBLJThMmLkTFb6q", // Viserai, Rune Blood
  "viz-hero-viserai-forsaken": "RLJggjWTcq6NK9PD9zQGh", // Viserai, the Forsaken
  "viz-hero-viserai-usurper": "QMGnHJqg6fhcKLfmpRQLz", // Viserai, Usurper
  "viz-hero-vynnset": "9CwWmnzhhfLbJgc6q7Hm7", // Vynnset, Iron Maiden
  "viz-hero-yorick": "nrMg9kDMg9KwBPPtJLJph", // Yorick, Weaver of Tales
  "viz-hero-zen": "GDbCgdDrFKCWWthrgD6h6", // Zen, Tamer of Purpose
  "viz-item-mech": "DgWtHJjggBQdwKWNpMKLz", // Teklo Pounder
  "viz-lightning-flow": "NzHWJJzD6JwJ88LmRTTGQ", // Lightning Flow
  "viz-might": "6gqTwGnmHjkCLDqKPWt8c", // Might
  "viz-phoenix-flame": "kCbPmp8tjpdK8BFq9z9wQ", // Phoenix Flame
  "viz-ponder": "HpWqFJW8ftTDdzCLK9RkD", // Ponder
  "viz-runechant": "zfrHQjbPkpBmdQGrWcTMB", // Runechant
  "viz-seismic-surge": "Rf8CHpzmhJNppCtDDKWDm", // Seismic Surge
  "viz-silver": "TNJz9fCgqmhhLz9rP9tkt", // Silver
  "viz-soul-shackle": "9F6H6kTdQdcHrDrRCDmLP", // Soul Shackle
  "viz-spectral-shield": "NwwnMqBg9tdRBp9NWHpgf", // Spectral Shield
  "viz-sword": "PpwQBBjqmBbgBrKMPbbBr", // Cintari Saber
  "viz-tome": "MJFjT8CfpnpjtWTPgjPQ9", // Tome of Firebrand
  "viz-toughness": "Cn8tK9KRm7d9KbcQk6Pqm", // Toughness
  "viz-vigor": "DBhPCQqjnj6qqd9DtBB7W", // Vigor
};
export function fixturePresentationCanonicalId(canonicalId: string): string | undefined {
  return FIXTURE_PRESENTATION_REFERENCES[canonicalId];
}

export function fixturePresentationDefinitions(
  definitions: readonly FabPresentationDefinition[],
): readonly FabPresentationDefinition[] {
  return definitions
    .filter((definition) => !isFabFixtureArtPlaceholder(definition.canonicalId))
    .map((definition) => {
      const presentationReference = FIXTURE_PRESENTATION_REFERENCES[definition.canonicalId];
      return presentationReference ? { ...definition, presentationReference } : definition;
    });
}
