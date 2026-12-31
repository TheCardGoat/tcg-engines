import { lazy, Suspense, useEffect, useState } from "react";
import GameCatalog, { catalogGames, supportsWorkbench } from "./component-catalog/GameCatalog";
import { isSharedFamily, libraryFamilies } from "./component-catalog/fixture-registry";
import { buildMountedHref } from "../routes/router-paths";
import classes from "./ComponentCatalogPage.module.css";

// Keep the generated inventory and the WebGL preview out of unrelated views.
const ComponentInventory = lazy(() => import("./component-catalog/ComponentInventory"));
const SharedCountersPreview = lazy(() => import("./component-catalog/SharedCountersPreview"));

const gameFamilies = [
  "All components",
  "Cards",
  "Dice",
  "Counters",
  "Zones",
  "Controls",
  "Inventory",
  "Production board",
] as const;
const categories = [...gameFamilies, ...libraryFamilies];
type Category = (typeof categories)[number];
function initialGame() {
  const game = new URLSearchParams(window.location.search).get("game");
  return game === "all" || (game && catalogGames.some((item) => item.slug === game))
    ? game
    : "cyberpunk";
}

export default function ComponentCatalogPage() {
  const [mounted, setMounted] = useState(false);
  const [game, setGame] = useState("cyberpunk");
  const [category, setCategory] = useState<Category>("All components");
  useEffect(() => {
    setMounted(true);
    setGame(initialGame());
    const family = new URLSearchParams(location.search).get("family");
    setCategory(categories.find((item) => item === family) ?? "All components");
    document.title = "Tabletop component catalog";
  }, []);
  function selectFamily(family: Category) {
    setCategory(family);
    const url = new URL(window.location.href);
    url.searchParams.set("family", family);
    window.history.replaceState({}, "", url);
  }
  function selectGame(next: string) {
    setGame(next);
    const url = new URL(window.location.href);
    url.searchParams.set("game", next);
    window.history.replaceState({}, "", url);
  }
  const shared = isSharedFamily(category);
  const choices = shared
    ? catalogGames.filter((item) => supportsWorkbench(item.slug))
    : catalogGames;
  const selected = shared && !supportsWorkbench(game) ? "one-piece" : game;
  const games = choices.filter((item) => selected === "all" || item.slug === selected);
  return (
    <main className={classes.page}>
      <header className={classes.header}>
        <p className={classes.eyebrow}>Simulator library</p>
        <h1>Tabletop component catalog</h1>
        <p>Inspect production components in local fixtures and practice boards.</p>
        <nav className={classes.links} aria-label="Fixture routes">
          <a href={buildMountedHref("/simulator-ui-fixtures")}>All fixtures</a>
          <a href={buildMountedHref("/simulator-ui-fixtures/connection-clocks")}>
            Connection and clocks
          </a>
          <a href={buildMountedHref("/simulator-ui-fixtures/interaction-prompt")}>
            Interactive prompts
          </a>
          <a href={buildMountedHref("/simulator-ui-fixtures/interactions")}>
            Interaction test inventory
          </a>
          <a href={buildMountedHref("/animation-fixtures")}>Animations</a>
        </nav>
      </header>
      <div className={classes.filters}>
        <label>
          {shared ? "Preview card set" : "Game"}
          <select value={selected} onChange={(event) => selectGame(event.target.value)}>
            {!shared && <option value="all">All games · compare</option>}
            {choices.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Component family
          <select
            value={shared ? "Shared library" : category}
            onChange={(event) => {
              const next =
                event.target.value === "Shared library"
                  ? "Hands and layouts"
                  : gameFamilies.find((item) => item === event.target.value);
              if (next) selectFamily(next);
            }}
          >
            {gameFamilies.map((item) => (
              <option key={item}>{item}</option>
            ))}
            <option>Shared library</option>
          </select>
        </label>
        {shared ? (
          <label>
            Shared example
            <select
              value={category}
              onChange={(event) => {
                const next = event.target.value;
                if (isSharedFamily(next)) selectFamily(next);
              }}
            >
              {libraryFamilies.map((family) => (
                <option key={family}>{family}</option>
              ))}
            </select>
          </label>
        ) : (
          <p>
            {games.length} {games.length === 1 ? "game" : "games"} · production component views
          </p>
        )}
      </div>
      {category === "Inventory" && (
        <Suspense fallback={<p role="status">Loading component inventory…</p>}>
          <ComponentInventory
            key={game}
            game={game}
            onPreview={(nextGame, nextFamily) => {
              const next = categories.find((item) => item === nextFamily);
              if (next) selectFamily(next);
              selectGame(nextGame);
            }}
          />
        </Suspense>
      )}
      {mounted && (category === "All components" || category === "Counters") && (
        <Suspense fallback={<p role="status">Loading shared counters…</p>}>
          <SharedCountersPreview />
        </Suspense>
      )}
      {category !== "Inventory" && (
        <div className={classes.catalog}>
          {games.map((item) => (
            <section
              key={item.slug}
              data-game={item.slug}
              className={classes.game}
              data-production={shared ? undefined : true}
              aria-label={
                shared ? `Shared components with ${item.name} samples` : `${item.name} components`
              }
            >
              <header className={classes.gameHeader}>
                <h2>{shared ? "Shared library" : item.name}</h2>
                <span>
                  {shared
                    ? `${item.name} samples`
                    : item.slug === "cyberpunk"
                      ? "Production V1 / V2 components"
                      : "Production components"}
                </span>
              </header>
              {mounted && <GameCatalog game={item.slug} category={category} />}
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
