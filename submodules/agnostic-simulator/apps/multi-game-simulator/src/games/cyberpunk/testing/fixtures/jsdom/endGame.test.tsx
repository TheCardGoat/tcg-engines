import { test, vi } from "vite-plus/test";

vi.mock("../../../animation", async () => {
  const actual = await vi.importActual<typeof import("../../../animation")>("../../../animation");
  return { ...actual, SoundPlayer: () => null };
});

import { endGameBehavior } from "../../fixture-behaviors/endGame";
import { runCyberpunkFixtureBehaviorInJsdom } from "../../fixture-behaviors/run-cyberpunk-fixture-behavior-jsdom";

test(endGameBehavior.label, () => runCyberpunkFixtureBehaviorInJsdom(endGameBehavior));
