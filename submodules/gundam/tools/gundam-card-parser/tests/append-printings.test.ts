import { expect, test } from "vite-plus/test";
import { appendPrintings } from "../src/append-printings.ts";

const source = [
  "export const token = {",
  "  printings: [",
  "    {",
  '      id: "T-002-p1",',
  '      artId: "T-002_p1",',
  "    },",
  "  ],",
  '  selectedPrintingId: "T-002-p1",',
  "  effects: [authored()],",
  "};",
].join("\n");

test("repeats an import before formatting without changing hand-authored code or alternate IDs", () => {
  const metadata = {
    id: "T-002",
    printings: [
      { id: "T-002_p1", artId: "T-002_p1" },
      { id: "T-002_p2", artId: "T-002_p2", set: { code: "BETA" } },
    ],
  };
  const first = appendPrintings(source, metadata);
  expect(first).toContain('reprints: ["T-002-p1","T-002_p2"]');
  expect(first).toContain("effects: [authored()]");
  expect(first).toContain('selectedPrintingId: "T-002-p1"');
  expect(appendPrintings(first, metadata)).toBe(first);
  const extended = {
    ...metadata,
    printings: [...metadata.printings, { id: "T-002_p3", artId: "T-002_p3" }],
  };
  const second = appendPrintings(first, extended);
  expect(second).toContain('reprints: ["T-002-p1","T-002_p2","T-002_p3"]');
  expect(appendPrintings(second, extended)).toBe(second);
});

test("rejects a collision with the existing ID or two new variants for one art ID", () => {
  const change = { id: "T-002-p1", artId: "T-002_p3" };
  expect(() => appendPrintings(source, { id: "T-002", printings: [change] })).toThrow("Ambiguous");
  expect(() =>
    appendPrintings(source, {
      id: "T-002",
      printings: [
        { ...change, id: "A" },
        { ...change, id: "B" },
      ],
    }),
  ).toThrow("Ambiguous");
});
