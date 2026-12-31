import type { SimulatorEntity, SimulatorTable } from "@tcg/simulator-contract";
import LayoutFixtures from "./LayoutFixtures";
import { DragFixtures, InspectionFixtures, TargetingFixtures } from "./InputFixtures";
import MatchPanelFixtures from "./MatchPanelFixtures";
import AccessibilityFixtures from "./AccessibilityFixtures";
import MobileBoardFixtures from "./MobileBoardFixtures";
import TabletopControlFixtures from "./TabletopControlFixtures";
import type { SharedFamily } from "./fixture-registry";
import classes from "./LiveFixtures.module.css";

const fixtures = {
  "Hands and layouts": LayoutFixtures,
  "Inspection and choices": InspectionFixtures,
  Targeting: TargetingFixtures,
  "Drag and drop": DragFixtures,
  "Tabletop controls": TabletopControlFixtures,
  "Mobile board": MobileBoardFixtures,
  "Match panels": MatchPanelFixtures,
  Accessibility: AccessibilityFixtures,
} satisfies Record<SharedFamily, unknown>;

export default function SharedLibraryFixtures({
  category,
  entities,
  table,
}: {
  category: SharedFamily;
  entities: readonly SimulatorEntity[];
  table?: SimulatorTable;
}) {
  const Preview = fixtures[category];
  return (
    <section className={classes.library} aria-label="Shared component fixtures">
      <h3>{category}</h3>
      <p>
        These controls use local preview state and the selected game's public card data. Check
        Inventory for direct use in a game.
      </p>
      <Preview entities={entities} table={table} />
    </section>
  );
}
