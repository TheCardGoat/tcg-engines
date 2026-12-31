/** Options used for paired tournament games and for checking the recorded pilot. */
export function postBanProfile(profile: "quick" | "review") {
  return profile === "quick"
    ? { maxNodes: 40 }
    : {
        maxNodes: 768,
        depth: 6,
        beamWidth: 3,
        candidatesPerNode: 24,
        reviewSafety: true,
        equipmentDevelopment: true,
      };
}
