import { createFixture } from "./fixture-factory.js";
import type { LorcanaBoardFixture as LorcanaSimulatorFixture } from "@tcg/lorcana-cards/simulator-fixtures";

export const emptyBoardFixture: LorcanaSimulatorFixture = createFixture({
  id: "empty-board",
  name: "Empty Board",
  description: "Empty board with no cards in play.",
  playerOne: {},
  playerTwo: {},
  seed: "",
});
