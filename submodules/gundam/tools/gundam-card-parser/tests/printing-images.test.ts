import { expect, it } from "vite-plus/test";
import { syncPrintingImages } from "../src/printing-images.ts";

const sourceURL = "https://www.gundam-gcg.com/en/images/cards/card/T-002_p1.webp";
const base = "https://cdn.tcg.online/public/gundam/cards/t/T-002.webp";
const alt = "https://cdn.tcg.online/public/gundam/cards/t/T-002_p1.webp";
const source = `export const card: UnitCard = {
  cardNumber:"T-002",
  printings:[
    { id:"T-002", artId:"T-002", imageUrl:"${base}" },
    { "id":"T-002-p1", "artId":"T-002_p1", "imageUrl":"${sourceURL}", "sourceImageUrl":"${sourceURL}" },
  ],
  selectedPrintingId:"T-002-p1",
  imageUrl:"${sourceURL}",
  sourceImageUrl:"${sourceURL}",
  effects:[authored()],
};`;
const metadata = (url: string) => ({
  id: "T-002",
  printings: [{ artId: "T-002_p1", imageUrl: url }],
});

it("keeps the publisher reference without trying to display it or a different printing", () => {
  const pending = syncPrintingImages(source, metadata(""));
  expect(pending).toBe(
    source
      .replaceAll(`imageUrl":"${sourceURL}"`, 'imageUrl":""')
      .replace(`imageUrl:"${sourceURL}"`, 'imageUrl:""'),
  );
  expect(syncPrintingImages(pending, metadata(""))).toBe(pending);
  const delivered = syncPrintingImages(pending, metadata(alt));
  expect(delivered).toBe(pending.replaceAll(':""', `:"${alt}"`));
  expect(syncPrintingImages(delivered, metadata(alt))).toBe(delivered);
  // A partial inventory cannot erase an approved file.
  expect(syncPrintingImages(delivered, metadata(""))).toBe(delivered);
});

it("refuses an image for a different art ID", () => {
  expect(() => syncPrintingImages(source, metadata(base))).toThrow(/T-002_p1/);
});

it("does not turn a source URL into a display URL", () => {
  expect(() => syncPrintingImages(source, metadata(sourceURL))).toThrow(/T-002_p1/);
});
