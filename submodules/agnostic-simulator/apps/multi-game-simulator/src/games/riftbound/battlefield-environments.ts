import type { RiftboundBoardProfile } from "./board-layout";
import type { BoardArtworkSource } from "@tcg/simulator-presentation/board-artwork";
// Location aliases from assets/previews/riftbound-battlefields/manifest.json.
// Profile dimensions match the published battlefield profile-v1.json manifest.
// Explicit catalog aliases keep alternate printings independent of display-name changes.
export interface BattlefieldEnvironment {
  readonly slug: string;
  readonly name: string;
  readonly version: "profile-v1";
  readonly cardIds: readonly string[];
  /** Versioned resolutions of one composition, with actual image dimensions. */
  readonly artwork: Readonly<
    Record<RiftboundBoardProfile["id"], readonly [BoardArtworkSource, ...BoardArtworkSource[]]>
  >;
}
const battlefieldDefinitions = [
  { slug: "altar-to-unity", name: "Altar to Unity", cardIds: ["ogn-275-298"] },
  { slug: "aspirants-climb", name: "Aspirant's Climb", cardIds: ["ogn-276-298"] },
  { slug: "back-alley-bar", name: "Back-Alley Bar", cardIds: ["ogn-277-298"] },
  { slug: "bandle-tree", name: "Bandle Tree", cardIds: ["ogn-278-298"] },
  {
    slug: "fortified-position",
    name: "Fortified Position",
    cardIds: ["ogn-279-298"],
  },
  {
    slug: "grove-of-the-god-willow",
    name: "Grove of the God-Willow",
    cardIds: ["ogn-280-298"],
  },
  { slug: "hallowed-tomb", name: "Hallowed Tomb", cardIds: ["ogn-281-298"] },
  {
    slug: "monastery-of-hirana",
    name: "Monastery of Hirana",
    cardIds: ["ogn-282-298"],
  },
  {
    slug: "navori-fighting-pit",
    name: "Navori Fighting Pit",
    cardIds: ["ogn-283-298"],
  },
  { slug: "obelisk-of-power", name: "Obelisk of Power", cardIds: ["ogn-284-298"] },
  { slug: "reavers-row", name: "Reaver's Row", cardIds: ["ogn-285-298"] },
  { slug: "reckoners-arena", name: "Reckoner's Arena", cardIds: ["ogn-286-298"] },
  {
    slug: "sigil-of-the-storm",
    name: "Sigil of the Storm",
    cardIds: ["ogn-287-298"],
  },
  { slug: "startipped-peak", name: "Startipped Peak", cardIds: ["ogn-288-298"] },
  { slug: "targons-peak", name: "Targon's Peak", cardIds: ["ogn-289-298"] },
  {
    slug: "the-arenas-greatest",
    name: "The Arena's Greatest",
    cardIds: ["ogn-290-298"],
  },
  {
    slug: "the-candlelit-sanctum",
    name: "The Candlelit Sanctum",
    cardIds: ["ogn-291-298"],
  },
  { slug: "the-dreaming-tree", name: "The Dreaming Tree", cardIds: ["ogn-292-298"] },
  { slug: "the-grand-plaza", name: "The Grand Plaza", cardIds: ["ogn-293-298"] },
  {
    slug: "trifarian-war-camp",
    name: "Trifarian War Camp",
    cardIds: ["ogn-294-298"],
  },
  { slug: "vilemaws-lair", name: "Vilemaw's Lair", cardIds: ["ogn-295-298"] },
  { slug: "void-gate", name: "Void Gate", cardIds: ["ogn-296-298"] },
  {
    slug: "windswept-hillock",
    name: "Windswept Hillock",
    cardIds: ["ogn-297-298"],
  },
  { slug: "zaun-warrens", name: "Zaun Warrens", cardIds: ["ogn-298-298"] },
  {
    slug: "bandle-scouts-academy",
    name: "Bandle Scouts' Academy",
    cardIds: ["rad-157-167"],
  },
  { slug: "black-market", name: "Black Market", cardIds: ["rad-158-167"] },
  {
    slug: "black-rose-sanctum",
    name: "Black Rose Sanctum",
    cardIds: ["rad-159-167"],
  },
  { slug: "cosmic-vista", name: "Cosmic Vista", cardIds: ["rad-160-167"] },
  { slug: "durand-memorial", name: "Durand Memorial", cardIds: ["rad-161-167"] },
  {
    slug: "firelights-hideout",
    name: "Firelights' Hideout",
    cardIds: ["rad-162-167"],
  },
  { slug: "hunters-circle", name: "Hunters' Circle", cardIds: ["rad-163-167"] },
  {
    slug: "packed-amphitheater",
    name: "Packed Amphitheater",
    cardIds: ["rad-164-167", "rad-184-167"],
  },
  { slug: "rakelstake", name: "Rakelstake", cardIds: ["rad-165-167"] },
  { slug: "ruined-monastery", name: "Ruined Monastery", cardIds: ["rad-166-167"] },
  { slug: "emperors-dais", name: "Emperor's Dais", cardIds: ["sfd-207-221"] },
  {
    slug: "forge-of-the-fluft",
    name: "Forge of the Fluft",
    cardIds: ["sfd-208-221"],
  },
  {
    slug: "forgotten-monument",
    name: "Forgotten Monument",
    cardIds: ["sfd-209-221"],
  },
  { slug: "hall-of-legends", name: "Hall of Legends", cardIds: ["sfd-210-221"] },
  { slug: "marai-spire", name: "Marai Spire", cardIds: ["sfd-211-221"] },
  { slug: "minefield", name: "Minefield", cardIds: ["sfd-212-221"] },
  { slug: "ornns-forge", name: "Ornn's Forge", cardIds: ["sfd-213-221"] },
  { slug: "power-nexus", name: "Power Nexus", cardIds: ["sfd-214-221"] },
  {
    slug: "ravenbloom-conservatory",
    name: "Ravenbloom Conservatory",
    cardIds: ["sfd-215-221"],
  },
  { slug: "rockfall-path", name: "Rockfall Path", cardIds: ["sfd-216-221"] },
  { slug: "seat-of-power", name: "Seat of Power", cardIds: ["sfd-217-221"] },
  { slug: "sunken-temple", name: "Sunken Temple", cardIds: ["sfd-218-221"] },
  { slug: "the-papertree", name: "The Papertree", cardIds: ["sfd-219-221"] },
  { slug: "treasure-hoard", name: "Treasure Hoard", cardIds: ["sfd-220-221"] },
  { slug: "veiled-temple", name: "Veiled Temple", cardIds: ["sfd-221-221"] },
  { slug: "abandoned-hall", name: "Abandoned Hall", cardIds: ["unl-205-219"] },
  { slug: "altar-of-blood", name: "Altar of Blood", cardIds: ["unl-206-219"] },
  { slug: "amateur-recital", name: "Amateur Recital", cardIds: ["unl-207-219"] },
  { slug: "black-flame-altar", name: "Black Flame Altar", cardIds: ["unl-208-219"] },
  { slug: "dusk-rose-lab", name: "Dusk Rose Lab", cardIds: ["unl-209-219"] },
  { slug: "forbidding-waste", name: "Forbidding Waste", cardIds: ["unl-210-219"] },
  { slug: "forgotten-library", name: "Forgotten Library", cardIds: ["unl-211-219"] },
  { slug: "frozen-fortress", name: "Frozen Fortress", cardIds: ["unl-212-219"] },
  {
    slug: "gardens-of-becoming",
    name: "Gardens of Becoming",
    cardIds: ["unl-213-219"],
  },
  { slug: "rippers-bay", name: "Ripper's Bay", cardIds: ["unl-214-219"] },
  { slug: "star-spring", name: "Star Spring", cardIds: ["unl-215-219"] },
  { slug: "the-academy", name: "The Academy", cardIds: ["unl-216-219"] },
  { slug: "trapping-grounds", name: "Trapping Grounds", cardIds: ["unl-217-219"] },
  { slug: "valley-of-idols", name: "Valley of Idols", cardIds: ["unl-218-219"] },
  { slug: "vaults-of-helia", name: "Vaults of Helia", cardIds: ["unl-219-219"] },
  { slug: "baron-pit", name: "Baron Pit", cardIds: ["unl-t01"] },
  { slug: "brush", name: "Brush", cardIds: ["unl-t03"] },
  { slug: "dragon-roost", name: "Dragon Roost", cardIds: ["ven-157-166"] },
  {
    slug: "heisho-shell-of-the-world",
    name: "Heisho, Shell of the World",
    cardIds: ["ven-158-166"],
  },
  { slug: "kinkou-temple", name: "Kinkou Temple", cardIds: ["ven-159-166"] },
  { slug: "mystic-vortex", name: "Mystic Vortex", cardIds: ["ven-160-166"] },
  { slug: "piltovan-forge", name: "Piltovan Forge", cardIds: ["ven-161-166"] },
  { slug: "protective-sands", name: "Protective Sands", cardIds: ["ven-162-166"] },
  { slug: "risen-altar", name: "Risen Altar", cardIds: ["ven-163-166"] },
  { slug: "sandswept-tomb", name: "Sandswept Tomb", cardIds: ["ven-164-166"] },
  { slug: "shadow-temple", name: "Shadow Temple", cardIds: ["ven-165-166"] },
  {
    slug: "threshold-of-the-gray",
    name: "Threshold of the Gray",
    cardIds: ["ven-166-166"],
  },
] as const;

const artworkRoot = "https://cdn.tcg.online/public/riftbound/simulator/battlefields";
function profileArtwork(slug: string): BattlefieldEnvironment["artwork"] {
  const source = (
    profile: RiftboundBoardProfile["id"],
    width: number,
    height: number,
  ): BoardArtworkSource => ({
    src: `${artworkRoot}/${slug}/profile-v1/${profile}-${width}.webp`,
    width,
    height,
  });
  return {
    wide: [source("wide", 768, 384), source("wide", 1774, 887)],
    balanced: [source("balanced", 512, 512), source("balanced", 1254, 1254)],
    portrait: [source("portrait", 384, 576), source("portrait", 1024, 1536)],
  };
}
export const battlefieldEnvironments: readonly BattlefieldEnvironment[] =
  battlefieldDefinitions.map((environment) => ({
    ...environment,
    version: "profile-v1",
    artwork: profileArtwork(environment.slug),
  }));
const byCardId = new Map<string, BattlefieldEnvironment>(
  battlefieldEnvironments.flatMap((environment) =>
    environment.cardIds.map((id) => [id, environment] as const),
  ),
);
export function battlefieldEnvironment(cardId: string): BattlefieldEnvironment | undefined {
  return byCardId.get(cardId);
}
