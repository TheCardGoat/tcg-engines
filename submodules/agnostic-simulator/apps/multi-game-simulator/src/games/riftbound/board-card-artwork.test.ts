import { expect, test } from "vitest";
import {
  boardArtworkCrop,
  boardArtworkFooter,
  boardCardAspect,
  boardGearTitleCrop,
} from "./board-card-artwork";

const standard = "https://example.com/fabbcc2f83f397cf07299236a702db05a151053b-744x1039.png";
const token = "https://example.com/08b9ccf225fc2ae9eb9b5668e5361b09789210ee-744x1039.png";

test("only the reviewed Long Sword printing magnifies the scanned title", () => {
  const art = "48d798bf93afd1ef139dcafc6cd8705742b93169";
  expect(boardGearTitleCrop(`https://example.com/${art}-744x1039.png`)).toBeDefined();
  expect(boardGearTitleCrop(`https://example.com/${art}-1488x2078.png`)).toEqual(
    boardGearTitleCrop(`https://example.com/${art}-744x1039.png`),
  );
  expect(boardGearTitleCrop(standard)).toBeUndefined();
  expect(boardGearTitleCrop(undefined)).toBeUndefined();
});

test("unknown board artwork uses the compact default; concealed cards keep full proportions", () => {
  const unknown = "https://example.com/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa-744x1039.png";
  expect(boardArtworkCrop(unknown)).toEqual(boardArtworkCrop(standard));
  expect(boardArtworkCrop(undefined)).toEqual(boardArtworkCrop(standard));
  expect(boardArtworkFooter(unknown)).toEqual(boardArtworkFooter(standard));
  expect(boardCardAspect(unknown, 744 / 1039)).toBeCloseTo(744 / (1039 * 0.675));
  expect(boardCardAspect(standard, 5 / 7, true)).toBe(5 / 7);
});

test("reviewed frames keep their full width and derive proportions from the source region", () => {
  for (const url of [standard, token]) {
    const crop = boardArtworkCrop(url)!;
    expect(crop.x).toBe(0);
    expect(crop.width).toBe(1);
    expect(boardCardAspect(url, 744 / 1039)).toBeCloseTo(
      744 / (1039 * (crop.height + boardArtworkFooter(url)!.height)),
    );
  }
  expect(boardArtworkCrop(token)!.height).toBeGreaterThan(boardArtworkCrop(standard)!.height);
});

test("alternate and showcase profiles are independent of image resolution", () => {
  for (const art of [
    "59946969e8d21869c3ffe801a3ffbdd8165a873f",
    "97d0f7aa81f67bf8f4a19099c648a23a2df169ae",
    "933f5d58cc0e27d017982306b9ae0f581c9c8d27",
    "608f786c30a7e80db87d3c2d45bc0c26b0840c5e",
  ]) {
    const crop = boardArtworkCrop(`https://example.com/${art}-744x1039.png`);
    expect(crop).toBeDefined();
    expect(boardArtworkCrop(`https://example.com/${art}-1488x2078.png`)).toEqual(crop);
  }
});
