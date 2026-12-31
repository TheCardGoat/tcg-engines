import { describe, expect, test } from "bun:test";
import { splitCardText, alignPublisherTitles } from "../utils/structured-card-text";
import { buildEnglishI18nProperties } from "../embed-card-i18n";
import { collectCardFilePaths } from "../smoke-test/analysis";
import { getCardFilePath } from "../smoke-test/utils";
import { mickeyMouseDetectiveP1Promo } from "../../src/cards/001/characters/p1-008-mickey-mouse-detective-promo";
import { lefouBumbler } from "../../src/cards/001/characters/008-lefou-bumbler";

describe("named abilities", () => {
  for (const title of [
    "GET A CLUE",
    "HOW DO I GET IN?",
    "OK, WHERE AM I?",
    "DO SAY HELLO TO MR. ARROW",
    "FULL BREACH + COMBO",
    "RESEARCH & DEVELOPMENT",
    "SNAP! BOOM! TWANG!",
    "TAKE... YOUR... TIME",
    "ENCORE! ENCORE!",
    "OH, I HATE THIS!",
  ]) {
    test(title, () => {
      expect(splitCardText(title + " Draw a card.")).toEqual([
        { title, description: "Draw a card." },
      ]);
    });
  }

  test("keeps effect words, cost symbols and subsequent titles separate", () => {
    expect(
      splitCardText("GET A CLUE A character can quest. ENCORE! ENCORE! {E}, 1 {I} — Draw a card."),
    ).toEqual([
      { title: "GET A CLUE", description: "A character can quest." },
      { title: "ENCORE! ENCORE!", description: "{E}, 1 {I} — Draw a card." },
    ]);
    expect(splitCardText("\\Listen! Here!\\ Look at the top card.")).toEqual([
      { title: "Listen! Here!", description: "Look at the top card." },
    ]);
  });

  test("joins a list of choices to the effect, leaving costs and newlines intact", () => {
    const choices = "Choose one:\n- Gain 1 lore.\n- Draw a card.";
    expect(splitCardText("FIND A FRIEND " + choices)).toEqual([
      { title: "FIND A FRIEND", description: choices },
    ]);
    expect(splitCardText(choices)).toBe(choices);
  });

  test("uses delimited publisher headings and preserves symbols and effect wording", () => {
    expect(
      alignPublisherTitles(
        "OLD NAME {E}, 2 {I} — Draw a card.",
        "\\New Name\\ {E}, 2 {I} — Draw a card.",
      ),
    ).toBe("NEW NAME {E}, 2 {I} — Draw a card.");
    expect(
      alignPublisherTitles(
        "Boost 1 {I} NEW NAME This character gets +1 {L}.",
        "<Boost> 1 {I}\n\\New Name\\ This character gets +1 {L}.",
      ),
    ).toBe("Boost 1 {I}\nNEW NAME This character gets +1 {L}.");
  });

  test("leaves ambiguous pairings, reversed labels and bracket annotations alone", () => {
    const two = "FIRST Draw a card.\nSECOND Gain 1 lore.";
    for (const raw of [
      "\\New Name\\ Draw a card.",
      "\\Second\\ Draw a card.\n\\First\\ Gain 1 lore.",
      "\\[First]\\ Draw a card.\n\\Second\\ Gain 1 lore.",
    ]) {
      expect(alignPublisherTitles(two, raw)).toBe(two);
    }
    expect(alignPublisherTitles("Draw a card.", "\\Name\\ Draw a card.")).toBe("Draw a card.");
  });

  test("keeps a keyword apart from the following title and restores missing spacing", () => {
    expect(splitCardText("Evasive ON A ROLL When you play this character, draw a card.")).toEqual([
      { title: "Evasive" },
      { title: "ON A ROLL", description: "When you play this character, draw a card." },
    ]);
    expect(
      splitCardText("FIRST Draw one....NEXT Whenever this character quests, draw one."),
    ).toEqual([
      { title: "FIRST", description: "Draw one...." },
      { title: "NEXT", description: "Whenever this character quests, draw one." },
    ]);
  });

  test("repairs an older title split even if that makes fewer entries", () => {
    expect(
      buildEnglishI18nProperties({
        name: "Example",
        version: "",
        rulesText: "HELP! HELP! Draw a card.",
        i18n: {
          en: {
            name: "Example",
            text: [{ title: "HELP!" }, { title: "HELP!", description: "Draw a card." }],
          },
          es: { name: "Ejemplo" },
          fr: { name: "Exemple" },
          de: { name: "Beispiel" },
          it: { name: "Esempio" },
        },
      }).text,
    ).toEqual([{ title: "HELP! HELP!", description: "Draw a card." }]);
  });
});

test("promo and regular printings with matching set, type and number report their own source", () => {
  const paths = collectCardFilePaths();
  expect(getCardFilePath(mickeyMouseDetectiveP1Promo, paths)).toEndWith(
    "/p1-008-mickey-mouse-detective-promo.ts",
  );
  expect(getCardFilePath(lefouBumbler, paths)).toEndWith("/008-lefou-bumbler.ts");
});
