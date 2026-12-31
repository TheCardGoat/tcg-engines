import { pickDemoDeck } from "../../simulator/random-demo-deck";
import { deckIssues, tournamentDecks, type DeckList, type GameConfig } from "@tcg/riftbound-engine";

export const practiceDecks = [
  { id: "manila-evelynn", label: "Evelynn · Manila #1", deck: tournamentDecks["manila-evelynn"]! },
  { id: "manila-kennen", label: "Kennen · Manila #3", deck: tournamentDecks["manila-kennen"]! },
  { id: "manila-riven", label: "Riven · Manila #4", deck: tournamentDecks["manila-riven"]! },
  { id: "manila-vex", label: "Vex · Manila #5", deck: tournamentDecks["manila-vex"]! },
  { id: "manila-akali", label: "Akali · Manila #6", deck: tournamentDecks["manila-akali"]! },
  { id: "budapest-ornn", label: "Ornn · Budapest #1", deck: tournamentDecks["budapest-ornn"]! },
  {
    id: "budapest-irelia",
    label: "Irelia · Budapest #2",
    deck: tournamentDecks["budapest-irelia"]!,
  },
  {
    id: "budapest-master-yi",
    label: "Master Yi · Budapest #3",
    deck: tournamentDecks["budapest-master-yi"]!,
  },
  {
    id: "budapest-lillia",
    label: "Lillia · Budapest #5",
    deck: tournamentDecks["budapest-lillia"]!,
  },
  { id: "budapest-nasus", label: "Nasus · Budapest #6", deck: tournamentDecks["budapest-nasus"]! },
  { id: "budapest-kaisa", label: "Kai'Sa · Budapest #8", deck: tournamentDecks["budapest-kaisa"]! },
  { id: "meta-kennen", label: "Kennen · Pre-ban", deck: tournamentDecks["meta-kennen"]! },
  { id: "meta-riven", label: "Riven · Pre-ban", deck: tournamentDecks["meta-riven"]! },
  { id: "meta-kaisa", label: "Kai'Sa · Pre-ban", deck: tournamentDecks["meta-kaisa"]! },
  { id: "meta-sett", label: "Sett · Pre-ban", deck: tournamentDecks["meta-sett"]! },
  { id: "gorica-akali", label: "Akali · Gorica", deck: tournamentDecks["gorica-akali"]! },
  {
    id: "ekpilot-master-yi",
    label: "Master Yi · Ekpilot",
    deck: tournamentDecks["ekpilot-master-yi"]!,
  },
].map((entry) => ({ ...entry, issues: deckIssues(entry.deck) }));

export interface CustomPracticeDeck {
  kind: "custom";
  savedId?: string;
  label: string;
  deck: DeckList;
}
export type PracticeDeckChoice = string | CustomPracticeDeck;
export type PracticeDeckSelection = readonly [PracticeDeckChoice, PracticeDeckChoice];
export const DEFAULT_PRACTICE_DECKS: PracticeDeckSelection = ["budapest-ornn", "budapest-irelia"];

export function selectedPracticeDeck(id: PracticeDeckChoice) {
  if (typeof id !== "string")
    return { ...id, id: id.savedId ?? "custom", issues: deckIssues(id.deck) };
  const entry = practiceDecks.find((deck) => deck.id === id);
  if (!entry) throw new Error("Select an available practice deck.");
  return entry;
}

export function resolvePracticeDecks(ids: PracticeDeckSelection): GameConfig["players"] {
  const first = selectedPracticeDeck(ids[0]);
  const second = selectedPracticeDeck(ids[1]);
  for (const entry of [first, second]) {
    const issues = deckIssues(entry.deck);
    if (issues.length) throw new Error(`${entry.label}: ${issues.join("; ")}`);
  }
  return [first.deck, second.deck];
}

const demoDecks = practiceDecks.filter(
  ({ deck }) => deckIssues(deck, true, "standard").length === 0,
);

export function randomDemoPracticeDecks(random: () => number = Math.random): PracticeDeckSelection {
  return [pickDemoDeck(demoDecks, random).id, pickDemoDeck(demoDecks, random).id];
}
