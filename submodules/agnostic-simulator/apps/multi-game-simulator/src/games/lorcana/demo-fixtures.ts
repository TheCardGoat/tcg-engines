/** Each seat is selected separately; mirrors are valid demo matchups. */
export function pickDemoFixtures<T>(fixtures: readonly T[], random: () => number = Math.random) {
  const pick = () => {
    const fixture = fixtures[Math.floor(random() * fixtures.length)];
    if (fixture === undefined) throw new Error("No demo decks are available.");
    return fixture;
  };
  return { player: pick(), opponent: pick() };
}
