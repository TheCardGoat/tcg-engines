import { redirect, type LoaderFunctionArgs } from "react-router";
import { pickDemoDeck } from "../simulator/random-demo-deck";

/** Public entry points launch local engines with both decks and the opponent ready. */
export const DEMO_DESTINATIONS: Readonly<Record<string, string>> = {
  cyberpunk: "/cyberpunk/simulator/tests/demo",
  gundam:
    "/gundam/simulator/vs-ai?start=1&deck=ef-starter&opponent=seed-aggro&strategy=combat-aware",
  "alpha-clash":
    "/alpha-clash/simulator/practice?playerDeck=clarity-hyper-aggro&opponentDeck=absence-makati&mode=bot",
  "grand-archive":
    "/grand-archive/simulator/practice?playerDeck=lorraine-pnp-1-4&opponentDeck=rai-pnp-1-4&strategy=champion-profile&mode=bot&demo=1",
  "flesh-and-blood": "/flesh-and-blood/simulator/practice?demo=1&mode=bot",
  "one-piece": "/one-piece/simulator/practice?mode=bot",
  naruto: "/naruto/simulator/practice?start=1&mode=bot",
  riftbound: "/riftbound/simulator/practice?mode=bot&demo=1",
};

export async function demoDestination(gameSlug: string, random: () => number = Math.random) {
  if (!Object.hasOwn(DEMO_DESTINATIONS, gameSlug)) return undefined;
  const target = new URL(DEMO_DESTINATIONS[gameSlug]!, "https://tcg.online");
  // Preserve demo identity after redirects so crawlers see the same preview.
  target.searchParams.set("demo", "1");
  const choose = <T,>(pool: readonly T[]) => pickDemoDeck(pool, random);
  if (gameSlug === "gundam") {
    // Player-facing starters only; exclude diagnostic coverage fixtures.
    const starters = ["ef-starter", "seed-aggro", "gd01-mixed"];
    target.searchParams.set("deck", choose(starters));
    target.searchParams.set("opponent", choose(starters));
  } else if (gameSlug === "alpha-clash") {
    const { alphaClashPracticeDecks } = await import("@tcg/alpha-clash-server-adapter/practice");
    target.searchParams.set("playerDeck", choose(alphaClashPracticeDecks).id);
    target.searchParams.set("opponentDeck", choose(alphaClashPracticeDecks).id);
    target.searchParams.set("seed", crypto.randomUUID());
  } else if (gameSlug === "grand-archive") {
    const { grandArchivePracticeDecks } =
      await import("@tcg/grand-archive-server-adapter/practice");
    target.searchParams.set("playerDeck", choose(grandArchivePracticeDecks).id);
    target.searchParams.set("opponentDeck", choose(grandArchivePracticeDecks).id);
  } else if (gameSlug === "naruto") {
    const { PREVIEW_DECKS } = await import("@tcg-engines/naruto-engine");
    target.searchParams.set("deckKey", choose(PREVIEW_DECKS).key);
    target.searchParams.set("opponentDeckKey", choose(PREVIEW_DECKS).key);
    target.searchParams.set("seed", String(Math.floor(random() * 2147483646) + 1));
  }
  return target.pathname + target.search;
}

export async function loader({ params, request }: Pick<LoaderFunctionArgs, "params" | "request">) {
  const destination = params.gameSlug ? await demoDestination(params.gameSlug) : undefined;
  if (!destination) throw new Response("Demo not available", { status: 404 });
  if (params.gameSlug === "riftbound") {
    const lang = new URL(request.url).searchParams.get("lang");
    if (lang) {
      const target = new URL(destination, request.url);
      target.searchParams.set("lang", lang);
      return redirect(target.pathname + target.search);
    }
  }
  return redirect(destination);
}
