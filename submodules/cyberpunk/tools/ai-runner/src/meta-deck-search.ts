import { createHash } from "node:crypto";
import { structuredCards } from "@tcg/cyberpunk-cards";
import type { CardDefinition } from "@tcg/cyberpunk-types";
import { assertGeneratedDeckIsStrictlyLegal, createAuthoredBotLabDecks } from "./legal-decks.ts";
import { type Candidate, type Cell, type Pilot, runGauntlet } from "./meta-deck-eval.ts";

export const gauntletIds = {
  RRY: "authored-rry-detonate-gear-curve",
  BBG: "meta-4b2g-towerfall-control",
  RRG: "meta-4r2g-smasher-steel-dragon",
} as const;

export function rngFor(seed: string): () => number {
  let state = createHash("sha256").update(seed).digest().readUInt32LE() || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x100000000;
  };
}

function pick<T>(items: readonly T[], rng: () => number): T | undefined {
  return items[Math.floor(rng() * items.length)];
}

const cards = structuredCards.filter((card) => card.legality === "legal");
const bySlug = new Map(cards.map((card) => [card.slug, card]));

function requiredCard(slug: string): CardDefinition {
  const card = bySlug.get(slug);
  if (!card) throw new Error(`Unknown legal catalog card: ${slug}`);
  return card;
}

export function deckKey(deck: Candidate): string {
  return JSON.stringify([deck.legends.toSorted(), deck.mainDeck.toSorted()]);
}

export function mutate(parent: Candidate, rng: () => number): Candidate | undefined {
  const legends = [...parent.legends];
  const mainDeck = [...parent.mainDeck];
  // Most moves change a small card package. Some replace a Legend and retain
  // the main deck so the pilot and card ratios stay fixed for the comparison.
  if (rng() < 0.16) {
    const index = Math.floor(rng() * legends.length);
    const current = requiredCard(legends[index]!);
    const replacement = pick(
      cards.filter(
        (card) =>
          card.type === "legend" &&
          card.color === current.color &&
          (card.ram ?? 0) >= (current.ram ?? 0) &&
          !legends.some((slug) => requiredCard(slug).name === card.name),
      ),
      rng,
    );
    if (!replacement) return undefined;
    legends[index] = replacement.slug;
  } else {
    const ram = new Map<string, number>();
    for (const slug of legends) {
      const card = requiredCard(slug);
      ram.set(card.color, (ram.get(card.color) ?? 0) + (card.ram ?? 0));
    }
    const removed = requiredCard(pick(mainDeck, rng)!);
    const keepType = rng() < 0.72;
    const count = (slug: string) => mainDeck.filter((entry) => entry === slug).length;
    const added = pick(
      cards.filter(
        (card) =>
          card.type !== "legend" &&
          card.slug !== removed.slug &&
          ram.has(card.color) &&
          ram.get(card.color)! >= (card.ram ?? 0) &&
          (!keepType || card.type === removed.type) &&
          count(card.slug) < 3,
      ),
      rng,
    );
    if (!added) return undefined;
    const maxCopies = Math.min(count(removed.slug), 3 - count(added.slug));
    const copies = rng() < 0.65 ? maxCopies : 1;
    for (let i = 0; i < copies; i++) mainDeck[mainDeck.indexOf(removed.slug)] = added.slug;
  }

  const draft = { ...parent, legends: legends.sort(), mainDeck: mainDeck.sort() };
  const hash = createHash("sha256").update(deckKey(draft)).digest("hex").slice(0, 12);
  const candidate = {
    ...draft,
    id: `brew-${hash}`,
    title: `Brew ${hash}`,
    coveredSlugs: [...new Set(mainDeck)].sort(),
  };
  assertGeneratedDeckIsStrictlyLegal(candidate);
  return candidate;
}

export function summarizeCells(cells: Cell[]) {
  const matchup = cells.map((cell) => {
    const games = cell.results.flatMap((pair) => [pair.first, pair.second]);
    return {
      rival: cell.rival,
      wins: games.filter((result) => result === "win").length,
      games: games.length,
      invalid: games.filter((result) => result === "invalid").length,
      winsFirst: cell.results.filter((pair) => pair.first === "win").length,
      winsSecond: cell.results.filter((pair) => pair.second === "win").length,
    };
  });
  return {
    // Use all scheduled games as the denominator. Invalid games are never wins.
    score: matchup.reduce((total, cell) => total + cell.wins / cell.games, 0) / matchup.length,
    worst: Math.min(...matchup.map((cell) => cell.wins / cell.games)),
    invalid: matchup.reduce((total, cell) => total + cell.invalid, 0),
    matchup,
  };
}

/** Resample complete seed pairs within each rival, keeping rivals equally weighted. */
export function pairedDifference(challenger: Cell[], baseline: Cell[], seed: string) {
  const winCount = (pair: Cell["results"][number]) =>
    Number(pair.first === "win") + Number(pair.second === "win");
  const differences = challenger.map((cell) => {
    const other = baseline.find((entry) => entry.rival === cell.rival);
    if (!other || other.results.length !== cell.results.length) {
      throw new Error(`Unpaired results for ${cell.rival}`);
    }
    return cell.results.map((pair, i) => (winCount(pair) - winCount(other.results[i]!)) / 2);
  });
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const rng = rngFor(seed);
  const samples = Array.from({ length: 4000 }, () =>
    mean(differences.map((group) => mean(group.map(() => pick(group, rng)!)))),
  ).sort((a, b) => a - b);
  return {
    lift: mean(differences.map(mean)),
    low: samples[Math.floor(samples.length * 0.025)]!,
    high: samples[Math.floor(samples.length * 0.975)]!,
  };
}

interface SearchOptions {
  seed: string;
  workers: number;
  generations: number;
  children: number;
  discoveryPilot: Pilot;
  tacticalPilot: Exclude<Pilot, "greedy">;
  discoveryPairs: number;
  selectionPairs: number;
  tacticalSelectionPairs: number;
  holdoutPairs: number;
  tacticalHoldoutPairs: number;
}

export async function searchMeta(options: SearchOptions, checkpoint: (stage: unknown) => void) {
  const authored = createAuthoredBotLabDecks().map((deck): Candidate => ({
    ...deck,
    legends: deck.legends.toSorted(),
    mainDeck: deck.mainDeck.toSorted(),
    pilotId: deck.id,
  }));
  const rivals = Object.values(gauntletIds).map((id) => {
    const deck = authored.find((entry) => entry.id === id);
    if (!deck) throw new Error(`Missing authored gauntlet deck: ${id}`);
    return deck;
  });
  const seen = new Set(authored.map(deckKey));
  const lineage: Record<string, string> = {};
  const rng = rngFor(options.seed + "/mutation");
  const stages: Record<string, { pilot: Pilot; pairs: number; cells: Cell[] }> = {};

  async function evaluate(name: string, decks: Candidate[], pairs: number, pilot: Pilot) {
    const cells = await runGauntlet({
      candidates: decks,
      rivals,
      pairs: rivals.map(() => pairs),
      pilot,
      seed: `${options.seed}/${name}`,
      workers: options.workers,
    });
    stages[name] = { pilot, pairs, cells };
    const ranks = decks
      .map((deck) => ({
        deck,
        ...summarizeCells(cells.filter((cell) => cell.candidate === deck.id)),
      }))
      .sort((a, b) => b.score - a.score || b.worst - a.worst || a.deck.id.localeCompare(b.deck.id));
    checkpoint({
      name,
      pilot,
      games: cells.length * pairs * 2,
      invalid: ranks.reduce((sum, rank) => sum + rank.invalid, 0),
      leaders: ranks.slice(0, 5).map(({ deck, score, worst }) => ({ id: deck.id, score, worst })),
    });
    return ranks;
  }

  const original = await evaluate(
    "authored",
    authored,
    options.discoveryPairs,
    options.discoveryPilot,
  );
  let leaders = original.slice(0, 4).map((entry) => entry.deck);
  const archive = new Map(authored.map((deck) => [deck.id, deck]));
  for (let gen = 1; gen <= options.generations; gen++) {
    const children: Candidate[] = [];
    for (let i = 0; i < options.children * 30 && children.length < options.children; i++) {
      const parent = leaders[i % leaders.length]!;
      const child = mutate(parent, rng);
      if (!child || seen.has(deckKey(child))) continue;
      seen.add(deckKey(child));
      lineage[child.id] = parent.id;
      children.push(child);
      archive.set(child.id, child);
    }
    const rank = await evaluate(
      `generation-${gen}`,
      [...leaders, ...children],
      options.discoveryPairs,
      options.discoveryPilot,
    );
    // Preserve distinct starting strategies while there is evidence to test them.
    const diverse = new Map<string, Candidate>();
    for (const { deck } of rank) if (!diverse.has(deck.pilotId)) diverse.set(deck.pilotId, deck);
    leaders = [...diverse.values()].slice(0, 2);
    for (const { deck } of rank) {
      if (leaders.length >= 4) break;
      if (!leaders.includes(deck)) leaders.push(deck);
    }
  }

  const stock = original.slice(0, 5).map((entry) => entry.deck);
  const shortlist = [...new Map([...leaders, ...stock].map((deck) => [deck.id, deck])).values()];
  const selection = await evaluate("selection-greedy", shortlist, options.selectionPairs, "greedy");
  const tactical = await evaluate(
    "selection-tactical",
    selection.slice(0, 5).map((entry) => entry.deck),
    options.tacticalSelectionPairs,
    options.tacticalPilot,
  );
  const combined = tactical
    .map((entry) => ({
      deck: entry.deck,
      score: (entry.score + selection.find((other) => other.deck.id === entry.deck.id)!.score) / 2,
    }))
    .sort((a, b) => b.score - a.score || a.deck.id.localeCompare(b.deck.id));
  const selected = combined[0]!.deck;
  const control =
    combined.find((entry) => !lineage[entry.deck.id] && entry.deck.id !== selected.id)?.deck ??
    selection.find((entry) => !lineage[entry.deck.id] && entry.deck.id !== selected.id)!.deck;
  const parentId = lineage[selected.id];
  const finalists = [selected, control];
  const parent = parentId && archive.get(parentId);
  if (parent && !finalists.includes(parent)) finalists.push(parent);
  checkpoint({ name: "locked", candidate: selected.id, control: control.id, parent: parentId });

  const holdouts = [];
  for (const [name, pilot, pairs] of [
    ["holdout-greedy", "greedy", options.holdoutPairs],
    ["holdout-tactical", options.tacticalPilot, options.tacticalHoldoutPairs],
  ] as const) {
    const ranks = await evaluate(name, finalists, pairs, pilot);
    const cells = stages[name]!.cells;
    const selectedCells = cells.filter((cell) => cell.candidate === selected.id);
    const comparisons = finalists.slice(1).map((deck) => ({
      baseline: deck.id,
      ...pairedDifference(
        selectedCells,
        cells.filter((cell) => cell.candidate === deck.id),
        name,
      ),
    }));
    holdouts.push({ pilot, ranks, comparisons });
  }
  return {
    options,
    rivals,
    selected,
    control,
    lineage,
    decks: [...archive.values()],
    stages,
    holdouts,
  };
}
