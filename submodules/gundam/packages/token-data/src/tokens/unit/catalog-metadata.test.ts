import { describe, expect, it } from "vite-plus/test";
import { tCharsZakuIi006 } from "./006-chars-zaku-ii.ts";
import { tZakuIi007 } from "./007-zaku-ii.ts";

describe("official token printing product metadata", () => {
  it("keeps the Edition Beta parallel printing distinct from the original ST03 token", () => {
    expect(tCharsZakuIi006.printings.map((printing) => printing.id)).toEqual(["T-006", "T-006_p1"]);
    expect(tCharsZakuIi006.printings[1]).toMatchObject({
      id: "T-006_p1",
      artId: "T-006_p1",
      cardNumber: "T-006",
      setCode: "BETA",
      set: { code: "BETA", name: "Edition Beta", packageId: "616000" },
      finish: "parallel",
    });
    expect(tZakuIi007.printings.map((printing) => printing.id)).toEqual(["T-007"]);
  });

  it.each([tCharsZakuIi006, tZakuIi007])(
    "keeps $cardNumber in the ST03 physical product while retaining its token identity",
    (token) => {
      expect(token.printings[0]).toMatchObject({
        id: token.cardNumber,
        cardNumber: token.cardNumber,
        setCode: "ST03",
        set: {
          code: "ST03",
          name: "Zeon's Rush [ST03]",
          packageId: "616003",
        },
      });
      expect(token.type).toBe("unit");
      expect(token.level).toBe(0);
      expect(token.cost).toBe(0);
    },
  );
});
