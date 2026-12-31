import { describe, expect, test } from "bun:test";
import {
  generateI18nFileContent,
  extractI18nRecordFromExistingFile,
  preserveExistingSpanish,
} from "../generators/file-generator";
import { readTranslationModule } from "../utils/card-translation";
import { readTranslationResponse } from "../translate-spanish-card-i18n";
import { csvValue } from "../generate-spanish-translation-inventory";

test("inventory cells keep quotes, blank lines, indentation and collector numbers", () => {
  expect(csvValue('A  "quote" \r\n  next\t\n\nlast')).toBe('"A  ""quote""\n  next\n\nlast"');
  expect(csvValue("001a")).toBe('"001a"');
  expect(csvValue("one\rtwo")).toBe('"one\ntwo"');
});

describe("existing card translations", () => {
  const en = { name: "Duo", text: [{ title: "Test }", description: "Cost {I}" }] };
  const es = {
    name: "Dúo",
    text: [{ title: "Prueba }", description: "Coste {I}" }],
    optionTexts: ["Uno", "Dos"],
  };
  const source = { en, es, de: en, fr: en, it: en };
  const generated = generateI18nFileContent("twoNames", source);
  const wrapped = generated.replace("= {", "=\n  {");

  test("reads a wrapped assignment with unmatched braces in the text", () => {
    expect(extractI18nRecordFromExistingFile(wrapped)).toEqual(source);
    expect(extractI18nRecordFromExistingFile(generated)).toEqual(source);
    expect(preserveExistingSpanish({ ...source, es: en }, wrapped).es).toEqual(es);
  });

  test("finds the complete assignment before the first translation is inserted", () => {
    const input = 'export const exampleI18n =\n  { en: { name: "Text }" } };';
    const { start, end, value } = readTranslationModule(input);
    expect(input.slice(start, end)).toBe('{ en: { name: "Text }" } }');
    expect(value).toEqual({ en: { name: "Text }" } });
  });

  test("keeps Spanish only when an English title repair preserves all words and options", () => {
    const repaired = { name: "Duo", text: [{ title: "Test } Cost", description: "{I}" }] };
    const updated = { ...source, en: repaired, es: repaired };
    expect(preserveExistingSpanish(updated, wrapped).es).toEqual(es);
    for (const changed of [
      { ...repaired, text: [{ title: "Test } Cost", description: "{E}" }] },
      { ...repaired, optionTexts: ["One", "Two"] },
    ]) {
      expect(preserveExistingSpanish({ ...updated, en: changed, es: changed }, wrapped).es).toEqual(
        changed,
      );
    }
  });

  test("flags a changed English source for translation", () => {
    const changed = { ...en, name: "New name" };
    expect(preserveExistingSpanish({ ...source, en: changed, es: changed }, wrapped).es).toEqual(
      changed,
    );
  });

  test("rejects executable or malformed locale data before overwriting it", () => {
    const expression = generated.replace('"Dúo"', 'String("Dúo")');
    expect(extractI18nRecordFromExistingFile(expression)).toBeUndefined();
    expect(extractI18nRecordFromExistingFile(generated.replace('"Dúo"', "[]"))).toBeUndefined();
    expect(extractI18nRecordFromExistingFile(generated.slice(0, -4))).toBeUndefined();
    expect(() => preserveExistingSpanish({ ...source, es: en }, expression)).toThrow();
  });
});

test("invalid responses cannot silently drop part of a translation", () => {
  expect(readTranslationResponse([[["Uno "], ["dos"]]])).toBe("Uno dos");
  expect(() => readTranslationResponse([[["Uno "], null]])).toThrow();
  expect(() => readTranslationResponse({})).toThrow();
});
