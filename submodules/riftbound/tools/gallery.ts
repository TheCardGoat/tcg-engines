// https://playriftbound.com/en-us/news/announcements/products-and-sets-into-2027/
export const legacy = {
  id: "LGC",
  name: "Legacy",
  collectorNumberMax: 239,
  preRift: "2027-01-22T00:00:00Z",
} as const;

/** R01, T01, SP1 and 001a can share collectorNumber 1 with a base 001. */
export function galleryBaseCode(set: string, number: number, maximum: number) {
  return set + "-" + String(number).padStart(3, "0") + "/" + String(maximum).padStart(3, "0");
}
