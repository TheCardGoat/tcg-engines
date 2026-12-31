import ProductionBoardPreview from "./ProductionBoardPreview";
import { AlphaClashCounterIconsPreview } from "./AlphaClashCounterIconsPreview";
import { AlphaClashZoneOverflowPreview } from "./AlphaClashZoneOverflowPreview";
import { AlphaClashIndicatorsPreview } from "./AlphaClashIndicatorsPreview";
import { AlphaClashTurnHudPreview } from "./AlphaClashTurnHudPreview";

/** HUD candidates are isolated from the live native-engine board. */
export default function AlphaClashCatalog({ category }: { category: string }) {
  return (
    <section aria-label={`Alpha Clash ${category}`}>
      {["All components", "Counters", "Zones"].includes(category) && (
        <AlphaClashCounterIconsPreview />
      )}
      {["All components", "Zones"].includes(category) && <AlphaClashZoneOverflowPreview />}
      {["All components", "Controls", "Counters", "Zones"].includes(category) && (
        <AlphaClashIndicatorsPreview />
      )}
      {(category === "All components" || category === "Controls") && <AlphaClashTurnHudPreview />}
      {category !== "Controls" && (
        <ProductionBoardPreview game="Alpha Clash" href="/alpha-clash/simulator/tests/arena" />
      )}
    </section>
  );
}
