/** Pick each seat independently. Mirror matches are valid. */
export function pickDemoDeck<T>(decks: readonly T[], random: () => number = Math.random): T {
  const deck = decks[Math.floor(random() * decks.length)];
  if (deck === undefined) throw new Error("No supported demo decks are available.");
  return deck;
}
