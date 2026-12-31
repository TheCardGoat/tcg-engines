import { lazy, Suspense } from "react";
import type { GameSlug } from "@tcg/simulator-contract";
import { GAMES } from "../../simulator/games";
import ProductionBoardPreview from "./ProductionBoardPreview";

// Hubworld runs on a local practice route outside the hosted game registry.
export const catalogGames = [
  ...GAMES,
  { slug: "hubworld-aidalon", name: "Hubworld: Aidalon" } as const,
];

// These catalogues mount a Workbench with a game-owned renderer for shared examples.
const workbenches = {
  "one-piece": lazy(() => import("./OnePieceCatalog")),
  gundam: lazy(() => import("./GundamCatalog")),
  riftbound: lazy(() => import("./RiftboundCatalog")),
  "flesh-and-blood": lazy(() => import("./FabCatalog")),
  "grand-archive": lazy(() => import("./GrandArchiveCatalog")),
  naruto: lazy(() => import("./NarutoCatalog")),
};
export const supportsWorkbench = (game: string) => Object.hasOwn(workbenches, game);

const catalogs = {
  ...workbenches,
  "alpha-clash": lazy(() => import("./AlphaClashCatalog")),
  cyberpunk: lazy(() => import("../../games/cyberpunk/components/BoardV2/ComponentCatalog")),
};

const boardRoutes = {
  lorcana: { game: "Lorcana", href: "/lorcana/simulator/fixtures/card-states" },
  "hubworld-aidalon": { game: "Hubworld: Aidalon", href: "/hubworld-aidalon/simulator/practice" },
};

export default function GameCatalog({
  game,
  category,
}: {
  game: GameSlug | "hubworld-aidalon";
  category: string;
}) {
  if (game === "platform") return null;
  if (game === "hubworld-aidalon" || game === "lorcana") {
    return category === "Dice" ? (
      <p>No dedicated dice preview is registered for this game.</p>
    ) : (
      <ProductionBoardPreview {...boardRoutes[game]} />
    );
  }
  const Catalog = catalogs[game];
  return (
    <Suspense fallback={<p role="status">Loading {game} components…</p>}>
      <Catalog category={category} />
    </Suspense>
  );
}
