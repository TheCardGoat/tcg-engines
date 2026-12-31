/**
 * Single source of truth for hero-bound strategies.
 *
 * In Flesh and Blood, a hero-specific strategy is meaningful only when seated
 * with that hero (and that hero's card pool). Each binding pairs a hero
 * identity matcher ({@link FabHeroMatcher}) with the strategy that compiles
 * its guide lines. The public strategy registry derives its hero entries from
 * this table, and the `hero-profile` dispatcher iterates it in order — so the
 * "which heroes have a profile" question has exactly one answer, here.
 *
 * This is a FAB-local concept; other games model their automated seats
 * differently and should not share this abstraction.
 */
import type { FabBotStrategy } from "../../bot-strategies.ts";
import { arakniStrategy } from "./arakni.ts";
import { auroraStrategy } from "./aurora.ts";
import { gravyStrategy } from "./gravy.ts";
import { kayoStrategy } from "./kayo.ts";
import { lyathStrategy } from "./lyath.ts";
import { maliceStrategy } from "./malice.ts";
import { marlynnStrategy } from "./marlynn.ts";
import { oscilioStrategy } from "./oscilio.ts";
import { pleiadesStrategy } from "./pleiades.ts";
import { puffinStrategy } from "./puffin.ts";
import { rhinarStrategy } from "./rhinar.ts";
import { teklovossenStrategy } from "./teklovossen.ts";
import { tuffnutStrategy } from "./tuffnut.ts";
import { valdaStrategy } from "./valda.ts";
import { viseraiForsakenStrategy } from "./viserai-the-forsaken.ts";
import { zyggyStrategy } from "./zyggy.ts";
import { FAB_HERO_PROFILE_METADATA, type FabHeroProfileMetadata } from "./hero-profile-metadata.ts";
export type { FabHeroIdentity, FabHeroMatcher } from "./hero-profile-metadata.ts";
export interface FabHeroProfileBinding extends FabHeroProfileMetadata {
  readonly strategy: FabBotStrategy;
}
const strategies: Record<string, FabBotStrategy> = {
  tuffnut: tuffnutStrategy,
  rhinar: rhinarStrategy,
  teklovossen: teklovossenStrategy,
  arakni: arakniStrategy,
  valda: valdaStrategy,
  aurora: auroraStrategy,
  oscilio: oscilioStrategy,
  zyggy: zyggyStrategy,
  gravy: gravyStrategy,
  marlynn: marlynnStrategy,
  puffin: puffinStrategy,
  pleiades: pleiadesStrategy,
  kayo: kayoStrategy,
  lyath: lyathStrategy,
  malice: maliceStrategy,
  "viserai-the-forsaken": viseraiForsakenStrategy,
};
export const FAB_HERO_PROFILE_BINDINGS: readonly FabHeroProfileBinding[] =
  FAB_HERO_PROFILE_METADATA.map((metadata) => {
    const strategy = strategies[metadata.id];
    if (!strategy) throw new Error(`Missing FAB hero strategy: ${metadata.id}`);
    return { ...metadata, strategy };
  });
