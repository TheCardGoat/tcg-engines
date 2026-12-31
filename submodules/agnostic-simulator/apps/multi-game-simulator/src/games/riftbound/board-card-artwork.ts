import { riftboundArtworkSource } from "./card-art";
import { joinedArtworkAspect, type ArtworkCrop } from "@tcg/simulator-presentation/artwork-crop";

// Board-only default: preserve the printed frame, cost, art and name.
// Exact printing profiles override this geometry when their frame differs.
// The lower rules area is omitted. Tokens have a taller art/name section.
const standard: ArtworkCrop = { x: 0, y: 0, width: 1, height: 0.64 };
const tokenNameCrop: ArtworkCrop = { ...standard, height: 0.77 };
interface BoardArtworkProfile {
  crop: ArtworkCrop;
  footer?: ArtworkCrop;
  gearTitle?: ArtworkCrop;
}
const defaultProfile: BoardArtworkProfile = { crop: standard };
const profiles: Record<string, BoardArtworkProfile> = {
  // Long Sword, Spiritforged 022. The rectangle contains the complete printed name.
  "48d798bf93afd1ef139dcafc6cd8705742b93169": {
    crop: standard,
    gearTitle: { x: 0.112, y: 0.576, width: 0.335, height: 0.052 },
  },
  // Unleashed Baron Nashor: standard and alternate, reviewed with their original footer.
  "59946969e8d21869c3ffe801a3ffbdd8165a873f": { crop: standard },
  "97d0f7aa81f67bf8f4a19099c648a23a2df169ae": { crop: standard },
  ec19eeaee85c7e5669387a3f6ccb7718f5a0f570: { crop: standard },
  "6bcff5c718cfcff1c2466bf5e1a2a1ea9a9cf09b": { crop: standard },
  "08b9ccf225fc2ae9eb9b5668e5361b09789210ee": {
    crop: tokenNameCrop,
  },
  a3ddb00a2a872eaceb96469739531414aa27455d: { crop: standard },
  "9b5cfe757b6067994e17e284eba46433880a1461": { crop: standard },
  ec0be8d2a79196b689fccf9ee42ce8baa7e9c35e: { crop: standard },
  fabbcc2f83f397cf07299236a702db05a151053b: { crop: standard },
  "933f5d58cc0e27d017982306b9ae0f581c9c8d27": { crop: standard },
  "608f786c30a7e80db87d3c2d45bc0c26b0840c5e": { crop: standard },
};
function boardProfile(url: string | undefined) {
  const artId = riftboundArtworkSource(url)?.match(/\/([a-f0-9]{40})-\d+x\d+\./)?.[1];
  return (artId ? profiles[artId] : undefined) ?? defaultProfile;
}
export function boardGearTitleCrop(url: string | undefined) {
  return boardProfile(url).gearTitle;
}

export function boardArtworkCrop(url: string | undefined, token = false) {
  return token ? tokenNameCrop : boardProfile(url).crop;
}

/** Native lower border, including the center rarity ornament, before the credits. */
const footer: ArtworkCrop = { x: 0, y: 0.925, width: 1, height: 0.035 };
export function boardArtworkFooter(url: string | undefined) {
  const profile = boardProfile(url);
  return profile.footer ?? footer;
}

/** Join image regions at the same pixel scale, rather than stretching either one. */
export function boardCardAspect(
  url: string | undefined,
  fullAspect: number,
  concealed = false,
  token = false,
) {
  const crop = concealed ? undefined : boardArtworkCrop(url, token);
  return crop ? joinedArtworkAspect(fullAspect, [crop, boardArtworkFooter(url)]) : fullAspect;
}
