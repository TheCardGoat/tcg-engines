import { findRecipe } from "./find-recipe.ts";
import { speedPotion } from "../items/speed-potion.ts";
import { cooktechKnife } from "../../PRD/items/cooktech-knife.ts";
import { proveScavengeToHand } from "../../../testing/scavenge-to-hand.ts";

/** @covers NyJZ7Eys2b-a1 */
proveScavengeToHand(findRecipe, 6, speedPotion, cooktechKnife);
