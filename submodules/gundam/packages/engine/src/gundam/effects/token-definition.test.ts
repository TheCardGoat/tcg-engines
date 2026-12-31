import { describe, expect, it } from "vite-plus/test";
import type { TokenSpec } from "@tcg/gundam-types";
import { TOKEN_PRINTINGS } from "@tcg/gundam-token-data";
import { buildTokenUnitDefinition } from "./token-definition.ts";

describe("buildTokenUnitDefinition", () => {
  it("never gives a token a color, even when presentation metadata has one", () => {
    const token: TokenSpec = {
      name: "Aile Strike Gundam",
      traits: ["earth alliance"],
      ap: 3,
      hp: 3,
      deployState: "active",
      printedCardNumber: "T-008",
      keywordEffects: [{ keyword: "Blocker" }],
    };
    const printed = { ...TOKEN_PRINTINGS["T-008"]!, color: "white" as const };

    expect(buildTokenUnitDefinition(token, "token-1", printed).color).toBeUndefined();
  });
});

describe("printed Unit tokens with inline specifications", () => {
  const token: TokenSpec = {
    name: "Gundam Aerial Rebuild",
    traits: ["quiet zero"],
    ap: 3,
    hp: 5,
    deployState: "active",
    keywordEffects: [{ keyword: "Breach", value: 3 }],
  };
  it("uses the matching printing for a token deployed active or rested", () => {
    for (const deployState of ["active", "rested"] as const) {
      const def = buildTokenUnitDefinition({ ...token, deployState }, "token-1");
      expect(def.cardNumber).toBe("T-036");
      expect(def.printings[0]).toMatchObject({
        cardNumber: "T-036",
        artId: TOKEN_PRINTINGS["T-036"]!.printings[0]!.artId,
      });
      expect(def.color).toBeUndefined();
    }
  });
  it.each<Partial<TokenSpec>>([
    { name: "Other" },
    { traits: ["other"] },
    { ap: 2 },
    { hp: 4 },
    { keywordEffects: [] },
    { keywordEffects: [{ keyword: "Breach", value: 2 }] },
    { cantTargetPlayer: true },
    { restrictions: ["cannotAttack"] },
  ])("keeps a different specification synthetic (%j)", (change) => {
    expect(buildTokenUnitDefinition({ ...token, ...change }, "token-1").cardNumber).toBe("token-1");
  });
  it("does not override an explicit printing reference", () => {
    expect(
      buildTokenUnitDefinition({ ...token, printedCardNumber: "T-999" }, "token-1").cardNumber,
    ).toBe("T-999");
  });
});
