import type { BaseCard } from "@tcg/gundam-types";
import { tAxis037 } from "./037-axis.ts";

export { tAxis037, gd06Axis037 } from "./037-axis.ts";

export const BASE_TOKEN_PRINTINGS: Readonly<Partial<Record<string, BaseCard>>> = {
  [tAxis037.cardNumber]: tAxis037,
};
