import { expect, test } from "vite-plus/test";
import { appendPrintings } from "../src/append-printings.ts";

test("adds printings after helpers without changing behavior or a different definition", () => {
  const source = `const old = {canonicalId: "ST01-002", printings: [{id:"ST01-002"}]};
const card = {canonicalId: "ST01-001", printings: [printing("ST01-001", "C")], effects: [{id: "other"}]};`;
  const result = appendPrintings(source, "ST01-001", '    { id: "ST01-001_p2" },');
  expect(result).toBe(
    source.replace(
      '[printing("ST01-001", "C")]',
      `[
    printing("ST01-001", "C"),
    { id: "ST01-001_p2" },
  ]`,
    ),
  );
  expect(appendPrintings(result, "ST01-001", '    { id: "ST01-001_p3" },')).toContain(
    '    { id: "ST01-001_p2" },\n    { id: "ST01-001_p3" },',
  );
});

test("rejects ambiguous or computed lists before changes", () => {
  const card = 'const card = {canonicalId: "X", printings: [a]};';
  for (const source of [
    card + card,
    card.replace("[a]", "generate()"),
    card.replace("[a]", "[a, // comment\n]"),
  ]) {
    expect(() => appendPrintings(source, "X", "    b,")).toThrow();
  }
});
