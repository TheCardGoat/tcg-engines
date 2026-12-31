export const tokenFaceFiles: ReadonlyMap<string, string> = new Map([
  ["Sand Soldier", "sfd-t02.webp"],
  ["Mech", "sfd-t01.webp"],
  ["Tentacle", "ven-t06.webp"],
  ["Shadow Clone", "ven-t05.webp"],
  ["Bomb", "rad-t02.webp"],
  ["Gold", "e878c39b562a4e870e93b819c6d85cdf3fdc5238-744x1039.png"],
  ["Recruit", "08b9ccf225fc2ae9eb9b5668e5361b09789210ee-744x1039.png"],
  ["Sprite", "055892752559d2d3d32e76f491a7a0b540e1a669-744x1039.png"],
  ["Bird", "949a2e43263a9fe0d957595325c7e2ebe06bf85f-744x1039.png"],
  ["Reflection", "80327b196c59841a67a65327974a93223a3c541a-744x1039.png"],
]);

export function tokenArtwork(name: string) {
  const asset = tokenFaceFiles.get(name);
  return asset ? `https://cdn.tcg.online/public/riftbound/cards/v1/${asset}` : undefined;
}
