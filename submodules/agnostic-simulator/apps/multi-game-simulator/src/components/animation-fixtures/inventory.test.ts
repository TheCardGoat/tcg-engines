import { expect, test } from "vite-plus/test";
import { matchPath } from "react-router";
import { AnimationStepV2Schema, SimulatorAudioCueIdSchema } from "@tcg/protocol/animations";
import { isKnownLorcanaFixtureId } from "@tcg/lorcana-cards/fixture-catalog";
import { GAMES } from "../../simulator/games";
import routes from "../../routes";
import { alphaClashVisualFixtures } from "../../games/alpha-clash/visual-fixtures";
import { listScenarios } from "../../games/cyberpunk/engine/fixtures/scenarios/index";
import { FAB_FIXTURE_CATALOG } from "../../games/flesh-and-blood/fixtures";
import { GRAND_ARCHIVE_VISUAL_FIXTURES } from "../../games/grand-archive/fixtures";
import { FIXTURES as gundamFixtures } from "../../games/gundam/src/game/fixtures";
import { NARUTO_FIXTURES } from "../../games/naruto/stories/fixtures";
import manualCases from "../../games/riftbound/fixtures/manual-action-cases.json";
import {
  ANIMATION_FIXTURE_GAMES,
  ANIMATION_SEQUENCE_FIXTURES,
  ANIMATION_STEP_INVENTORY,
  AUDIO_CUE_FIXTURES,
  FAB_MOTION_SURFACE_FIXTURES,
  FAB_TRANSFER_FIXTURES,
  GAME_PLAYGROUND_LINKS,
  type AnimationFixtureGameId,
  type GameFixtureCase,
} from "./inventory";

const games = ANIMATION_FIXTURE_GAMES.map(({ id }) => id);

test("each simulator has a full primitive inventory and at least one sequence and audio example", () => {
  // Hubworld runs on a dedicated local practice route outside the gateway game list.
  expect(games.toSorted()).toEqual(
    [...GAMES.map(({ slug }) => slug), "hubworld-aidalon"].toSorted(),
  );
  expect(ANIMATION_STEP_INVENTORY.map((row) => row.stepType).toSorted()).toEqual(
    AnimationStepV2Schema.options.map((option) => option.shape.type.value).toSorted(),
  );
  for (const row of ANIMATION_STEP_INVENTORY) {
    expect(Object.keys(row.games).sort()).toEqual(games.toSorted());
  }
  expect(AUDIO_CUE_FIXTURES.map((row) => row.cue)).toEqual(SimulatorAudioCueIdSchema.options);
  for (const game of games) {
    expect(
      ANIMATION_SEQUENCE_FIXTURES.some((s) => s.games[game]?.route),
      game,
    ).toBe(true);
    expect(
      AUDIO_CUE_FIXTURES.some((s) => s.games[game]?.route),
      game,
    ).toBe(true);
    expect(
      GAME_PLAYGROUND_LINKS.some((link) => link.game === game),
      game,
    ).toBe(true);
  }
  const ids = ANIMATION_SEQUENCE_FIXTURES.map((s) => s.id);
  expect(new Set(ids).size).toBe(ids.length);
  const links = GAME_PLAYGROUND_LINKS.map((link) => link.path);
  expect(new Set(links).size).toBe(links.length);
});

test("distinguishes compiled playback from native previews and unsupported steps", () => {
  const cases = (step: (typeof ANIMATION_STEP_INVENTORY)[number]["stepType"]) =>
    ANIMATION_STEP_INVENTORY.find((item) => item.stepType === step)!.games;
  expect(cases("phaseChange")["flesh-and-blood"].status).toBe("ready");
  expect(cases("randomization").gundam.route).toContain("mulligan-animation-demo");
  expect(cases("emphasize").gundam.status).toBe("missing");
  expect(cases("effect").cyberpunk.status).toBe("ready");
  expect(cases("hold").cyberpunk.status).toBe("missing");
  expect(cases("entityTransfer").riftbound.status).toBe("partial");
  expect(cases("gameResult").riftbound.status).toBe("partial");
  expect(cases("effect")["one-piece"].route).toBe("/one-piece/simulator/play/practice");
  expect(cases("comparison")["flesh-and-blood"].status).toBe("disabled");
});

function collectLinks() {
  const paths = new Map<string, AnimationFixtureGameId>();
  function add(game: AnimationFixtureGameId, item: GameFixtureCase) {
    expect(Boolean(item.route), item.fixture).toBe(["ready", "partial"].includes(item.status));
    if (item.status === "partial") expect(item.caveat, item.fixture).toBeTruthy();
    if (item.route) paths.set(item.route, game);
  }
  for (const entry of [
    ...ANIMATION_STEP_INVENTORY,
    ...ANIMATION_SEQUENCE_FIXTURES,
    ...AUDIO_CUE_FIXTURES,
  ]) {
    for (const game of games) {
      const fixture = entry.games[game];
      if (fixture) add(game, fixture);
    }
  }
  for (const fixture of [...FAB_TRANSFER_FIXTURES, ...FAB_MOTION_SURFACE_FIXTURES])
    add("flesh-and-blood", fixture);
  for (const link of GAME_PLAYGROUND_LINKS) paths.set(link.path, link.game);
  return paths;
}

test("all fixture links resolve through the router and the owning scenario catalog", () => {
  const catalogs: Partial<Record<AnimationFixtureGameId, readonly { id: string }[]>> = {
    "alpha-clash": alphaClashVisualFixtures,
    cyberpunk: listScenarios(),
    "flesh-and-blood": FAB_FIXTURE_CATALOG,
    "grand-archive": GRAND_ARCHIVE_VISUAL_FIXTURES,
    naruto: NARUTO_FIXTURES,
  };
  for (const [path, game] of collectLinks()) {
    expect(path, path).toMatch(new RegExp(`^/${game}/simulator/`));
    const { pathname, searchParams } = new URL(path, "https://fixture.invalid");
    const route = routes.find(({ path }) => path && path !== "*" && matchPath(path, pathname));
    expect(route, path).toBeDefined();
    const id = pathname.split("/").at(-1)!;
    if (route?.file === "routes/simulator-test-fixture.tsx") {
      if (game === "riftbound") {
        expect(id).toBe("manual-actions");
        const selected = searchParams.get("case");
        if (selected && selected !== "post-game")
          expect(
            manualCases.some((c) => c.id === selected),
            path,
          ).toBe(true);
      } else {
        expect(
          catalogs[game]?.some((s) => s.id === id),
          path,
        ).toBe(true);
      }
    }
    if (route?.file === "routes/opening-preview.tsx")
      expect(["alpha-clash", "grand-archive"]).toContain(game);
    if (game === "lorcana" && pathname.includes("/fixtures/"))
      expect(isKnownLorcanaFixtureId(id), path).toBe(true);
    if (game === "gundam") {
      if (searchParams.has("deck")) {
        expect(pathname).toBe("/gundam/simulator/vs-ai");
        expect(searchParams.get("start")).toBe("1");
      } else expect(Object.keys(gundamFixtures), path).toContain(searchParams.get("fixture"));
    }
    if (game === "riftbound" && id === "tests") {
      expect(
        [
          "baron",
          "decision-scenes",
          "hosted-presentation",
          "playmat",
          "projected-opening",
          "showdown",
        ],
        path,
      ).toContain(searchParams.get("fixture"));
    }
  }
});
