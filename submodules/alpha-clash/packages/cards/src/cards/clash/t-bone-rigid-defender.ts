//
// T-Bone, Rigid Defender (ac-ac4-105) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/t-bone-rigid-defender.generated.ts";

export const TBoneRigidDefender = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: 'Put one Turf Counter on target Clashground.\nClashgrounds with one or more Turf Counters get, "When a Clashground is played, remove one Turf Counter from this Clashground. Then return the Clashground being played to its owner\'s hand. This Clashground is not sent to Oblivion."',
    },
  ],
});
