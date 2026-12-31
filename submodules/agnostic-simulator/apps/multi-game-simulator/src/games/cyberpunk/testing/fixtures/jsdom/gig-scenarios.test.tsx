// @vitest-environment jsdom
import { test } from "vite-plus/test";
import { runCyberpunkFixtureBehaviorInJsdom } from "../../fixture-behaviors/run-cyberpunk-fixture-behavior-jsdom";
import { legendYorinobuArasakaEmbracingDestructionBehavior } from "../../fixture-behaviors/legendYorinobuArasakaEmbracingDestruction";
import { progCorporateSurveillanceBehavior } from "../../fixture-behaviors/progCorporateSurveillance";

for (const behavior of [
  legendYorinobuArasakaEmbracingDestructionBehavior,
  progCorporateSurveillanceBehavior,
]) {
  test(behavior.label, () => runCyberpunkFixtureBehaviorInJsdom(behavior));
}
