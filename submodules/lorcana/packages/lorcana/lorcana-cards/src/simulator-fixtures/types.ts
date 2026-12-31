import type { TimeControlConfig } from "@tcg/lorcana-engine";
import type { TestInitialState } from "@tcg/lorcana-engine/testing";

export interface LorcanaBoardFixture {
  id: string;
  name: string;
  description: string;
  playerOne: TestInitialState;
  playerTwo: TestInitialState;
  seed?: string;
  skipPreGame?: boolean;
  timeControl?: TimeControlConfig;
}
